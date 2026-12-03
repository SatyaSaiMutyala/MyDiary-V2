import { tokens } from '../../theme/tokens';
import { parseDate, toISO, today } from '../../utils/dates';

/** The four states an activity moves through, in the order the dropdown offers them. */
export const STATUSES = [
  { key: 'not-started', label: 'Not started', bg: tokens.greySoft, fg: tokens.slate },
  { key: 'in-progress', label: 'In progress', bg: tokens.blueSoft, fg: tokens.blue },
  { key: 'blocked', label: 'Blocked', bg: tokens.redSoft, fg: tokens.red },
  { key: 'ready', label: 'Ready', bg: tokens.okSoft ?? tokens.tealSoft, fg: tokens.ok ?? tokens.tealDark },
];
export const STATUS = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

/**
 * Month 1 runs from the project's start date to the day before the same date next month. Weeks 1–3
 * are seven days each; week 4 runs to the end of Month 1, however long that leaves.
 * @param {string} start 'YYYY-MM-DD' @param {number} w 1–4
 */
export function weekEnd(start, w) {
  if (!start) return '';
  const d = parseDate(start);
  if (w >= 4) { d.setMonth(d.getMonth() + 1); d.setDate(d.getDate() - 1); }
  else d.setDate(d.getDate() + 7 * w - 1);
  return toISO(d);
}

/** Past its week and still not Ready. @param {any} p @param {any} a */
export const isLate = (p, a) => a.status !== 'ready' && Boolean(p.startDate) && toISO(today()) > weekEnd(p.startDate, a.week);

/** "Information Technology" and "IT & Digital" are the same place to a person; this is how we tell. */
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const inDept = (person, deptName) => {
  const a = norm(person.department); const b = norm(deptName);
  return Boolean(a) && Boolean(b) && (a === b || a.startsWith(b) || b.startsWith(a));
};

/** How a status reads to a person, for the report and the spreadsheet. */
const LABEL = { 'not-started': 'Not started', 'in-progress': 'In progress', blocked: 'Blocked', ready: 'Ready' };

/**
 * Each person on the checklist, with what they carry: the departments they answer for, how many
 * activities are theirs, how many are done and how many are late.
 *
 * It is the one view that cuts across departments, which is how you find the person who has been
 * given eleven things in week 1 before week 1 arrives.
 * @param {any} p the project @param {any} r its readiness
 */
export function byPerson(p, r) {
  const rows = new Map();
  const row = (name) => {
    if (!rows.has(name)) rows.set(name, { name, leads: [], total: 0, ready: 0, late: 0 });
    return rows.get(name);
  };
  for (const d of r.depts) if (d.lead) row(d.lead).leads.push(d.name);
  for (const a of r.acts) {
    if (!a.owner) continue;
    const q = row(a.owner);
    q.total += 1;
    if (a.status === 'ready') q.ready += 1;
    if (isLate(p, a)) q.late += 1;
  }
  return [...rows.values()].sort((x, y) => y.late - x.late || y.total - x.total || x.name.localeCompare(y.name));
}

/** The checklist as text, for pasting into a message. @param {any} p @param {any} r */
export function statusReport(p, r) {
  const verdict = r.cleared ? 'CLEARED FOR TAKEOFF' : r.gates && r.gatesReady === r.gates ? 'READY — awaiting clearance' : 'HOLD';
  const late = r.acts.filter((a) => isLate(p, a)).length;
  const lines = [
    `${p.name} — takeoff checklist`,
    `Status: ${verdict} | Gates ready ${r.gatesReady} of ${r.gates} | All ready ${r.ready} of ${r.total} | Overdue ${late} | Blocked ${r.blocked}`,
  ];
  if (p.startDate) lines.push(`Month 1: ${p.startDate} to ${weekEnd(p.startDate, 4)}`);
  if (r.cleared) lines.push(`Cleared by ${r.cleared.by} on ${r.cleared.at}`);

  r.depts.forEach((d, i) => {
    const own = r.acts.filter((a) => a.dept === d.id);
    const ready = own.filter((a) => a.status === 'ready').length;
    lines.push('', `${i + 1}. ${d.name} (in-charge: ${d.lead || 'NOT ASSIGNED'}) — ${ready} of ${own.length} ready`);
    for (const a of own) {
      lines.push(`  [${LABEL[a.status]}]${a.gate ? ' [GATE]' : ''} W${a.week}${isLate(p, a) ? ' OVERDUE' : ''} ${a.title} | Responsible: ${a.owner || 'NOT ASSIGNED'}${a.remarks ? ` | ${a.remarks}` : ''}`);
    }
  });
  return lines.join('\n');
}

/** The checklist as a spreadsheet. @param {any} p @param {any} r */
export function statusCsv(p, r) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const head = ['Project', 'Department', 'Department in-charge', 'Activity', 'Ready when', 'Type', 'Week', 'Due by', 'Status', 'Overdue', 'Responsible', 'Remarks', 'Ready on', 'Marked by'];
  const rows = [head.map(q).join(',')];
  for (const d of r.depts) {
    for (const a of r.acts.filter((x) => x.dept === d.id)) {
      rows.push([
        p.name, d.name, d.lead, a.title, a.evidence, a.gate ? 'Takeoff gate' : 'Supporting',
        a.week, p.startDate ? weekEnd(p.startDate, a.week) : '', LABEL[a.status],
        isLate(p, a) ? 'Yes' : 'No', a.owner, a.remarks, a.doneAt, a.doneBy,
      ].map(q).join(','));
    }
  }
  return rows.join('\r\n');
}

/** Hands the browser a file to save. Used by the report and the CSV. */
export function download(filename, text, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
