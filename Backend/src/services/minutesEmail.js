import { config } from '../config.js';
import { html as esc } from '../utils/html.js';

/**
 * The minutes, as an email.
 *
 * Built as a readable message rather than a PDF attachment: most of these are read on a phone,
 * where an attachment means a download before you can see whether it matters, and a first
 * attachment from a new sender is what puts a domain in the spam folder. Everything is inline
 * styled and table-free where it can be, because Outlook ignores stylesheets.
 *
 * Both parts are built: `html` for most people and `text` for whoever has images and HTML off.
 * Sending only HTML is itself a spam signal.
 */

const BRAND = '#0F766E';
const INK = '#16211B';
const MUTED = '#5B6A61';
const LINE = '#D9E0DB';

/** 'YYYY-MM-DD' → "Tuesday, 24 Nov 2026". Kept here so the email does not depend on the web's dates. */
function longDate(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-').map(Number);
  if (!y || !m || !d) return String(iso);
  const dt = new Date(y, m - 1, d);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[dt.getDay()]}, ${d} ${months[m - 1]} ${y}`;
}

/** "14:30" → "2:30 PM". */
function clock(t) {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  if (Number.isNaN(h)) return String(t);
  const am = h < 12;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m ?? 0).padStart(2, '0')} ${am ? 'AM' : 'PM'}`;
}

/** Keeps the line breaks somebody typed into a minutes box. @param {string} s */
const para = (s) => esc`${s}`.toString().replace(/\n/g, '<br>');

/**
 * @param {any} m a Meeting document
 * @param {{ name: string }} sender who pressed Circulate
 * @param {{ test?: boolean, external?: boolean }} [opts]
 *   `test` — a copy that goes to the sender alone and says so, so a preview is never mistaken
 *   afterwards for the circulation itself.
 *   `external` — the copy for a guest outside TrustLab. They have no MyDiary account, so the
 *   "Open this meeting" button would put them on a sign-in screen they can never get past; their
 *   copy carries the minutes and nothing to click.
 * @returns {{ subject: string, html: string, text: string }}
 */
export function buildMinutesEmail(m, sender, { test = false, external = false } = {}) {
  const when = [longDate(m.date), clock(m.time)].filter(Boolean).join(' · ');
  const subject = `${test ? '[Test] ' : ''}Minutes: ${m.title}${m.date ? ` — ${longDate(m.date)}` : ''}`;
  const link = `${config.mail.appUrl.replace(/\/$/, '')}/meetings/${m._id}`;

  // ---------- the agenda, with whatever was minuted against each item ----------
  const items = (m.agenda ?? []).map((title, i) => {
    const mins = m.minutes?.[`ag${i}`] ?? {};
    const note = (m.agendaNotes ?? [])[i];
    return { n: i + 1, title, note, disc: mins.disc ?? '', dec: mins.dec ?? '' };
  });
  const general = m.minutes?.general?.disc ?? '';

  const actions = (m.actions ?? []).map((a) => ({
    desc: a.desc ?? '',
    owner: a.owner ?? 'Unassigned',
    deadline: a.deadline ?? '',
    status: a.status ?? 'open',
  }));

  const decisions = items.filter((x) => x.dec.trim());

  const htmlBody = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc`${subject}`}</title></head>
<body style="margin:0;padding:0;background:#F4F6F8;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc`${m.title}`} — ${esc`${when}`}. ${items.length} agenda item${items.length === 1 ? '' : 's'}, ${actions.length} action item${actions.length === 1 ? '' : 's'}.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F6F8;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#FFFFFF;border:1px solid ${LINE};border-radius:10px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;">

  <tr><td style="background:${BRAND};padding:22px 26px;">
    <div style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.78);">Minutes of meeting</div>
    <div style="font-size:21px;font-weight:700;color:#fff;margin-top:6px;line-height:1.25;">${esc`${m.title}`}</div>
    <div style="font-size:13px;color:rgba(255,255,255,.85);margin-top:6px;">${esc`${when}`}${m.loc ? ` · ${esc`${m.loc}`}` : ''}</div>
  </td></tr>

  ${test ? `<tr><td style="padding:16px 26px 0;">
    <div style="padding:11px 14px;background:#FEF3C7;border:1px solid #F59E0B;border-radius:6px;font-size:12.5px;color:#78350F;line-height:1.5;">
      <strong>This is a test copy.</strong> It went to you alone — nobody on the attendee list has received the minutes yet.
    </div>
  </td></tr>` : ''}

  <tr><td style="padding:20px 26px 4px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:13px;color:${INK};">
      ${m.chair ? `<tr><td style="padding:3px 0;color:${MUTED};width:92px;">Chair</td><td style="padding:3px 0;font-weight:600;">${esc`${m.chair}`}</td></tr>` : ''}
      ${(m.attendees ?? []).length ? `<tr><td style="padding:3px 0;color:${MUTED};vertical-align:top;">Present</td><td style="padding:3px 0;">${esc`${m.attendees.join(', ')}`}</td></tr>` : ''}
      ${(m.external ?? []).length ? `<tr><td style="padding:3px 0;color:${MUTED};vertical-align:top;">External</td><td style="padding:3px 0;">${esc`${m.external.map((e) => e.name).join(', ')}`}</td></tr>` : ''}
    </table>
  </td></tr>

  ${decisions.length ? `<tr><td style="padding:18px 26px 0;">
    <div style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${BRAND};font-weight:700;margin-bottom:8px;">Decisions</div>
    ${decisions.map((d) => `<div style="padding:10px 14px;background:#E6F2F1;border-left:3px solid ${BRAND};border-radius:4px;margin-bottom:6px;font-size:13.5px;line-height:1.55;color:${INK};">${para(d.dec)}</div>`).join('')}
  </td></tr>` : ''}

  <tr><td style="padding:18px 26px 0;">
    <div style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${MUTED};font-weight:700;margin-bottom:10px;">Agenda &amp; discussion</div>
    ${items.map((it) => `
      <div style="padding:12px 0;border-bottom:1px solid #EDF1F4;">
        <div style="font-size:14px;font-weight:700;color:${INK};">${String(it.n).padStart(2, '0')}. ${esc`${it.title}`}</div>
        ${it.note ? `<div style="font-size:12.5px;color:${MUTED};margin-top:4px;font-style:italic;">${para(it.note)}</div>` : ''}
        ${it.disc ? `<div style="font-size:13.5px;color:${INK};margin-top:7px;line-height:1.55;">${para(it.disc)}</div>` : ''}
        ${it.dec ? `<div style="font-size:13px;color:${BRAND};margin-top:7px;line-height:1.5;"><strong>Decision:</strong> ${para(it.dec)}</div>` : ''}
        ${!it.disc && !it.dec ? `<div style="font-size:12.5px;color:${MUTED};margin-top:6px;font-style:italic;">No notes recorded for this item.</div>` : ''}
      </div>`).join('')}
    ${general ? `<div style="padding:12px 0;"><div style="font-size:14px;font-weight:700;color:${INK};">Any other business</div><div style="font-size:13.5px;color:${INK};margin-top:7px;line-height:1.55;">${para(general)}</div></div>` : ''}
  </td></tr>

  ${actions.length ? `<tr><td style="padding:18px 26px 0;">
    <div style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:${MUTED};font-weight:700;margin-bottom:10px;">Action items · ${actions.length}</div>
    ${/* Stacked, not a three-column table: on a phone the owner and the date will not wrap, so a
          table squeezes the task itself down to one word per line and becomes unreadable. */ ''}
    ${actions.map((a) => `
      <div style="padding:10px 0;border-bottom:1px solid #EDF1F4;">
        <div style="font-size:13.5px;color:${INK};line-height:1.5;">${esc`${a.desc}`}</div>
        <div style="font-size:12px;color:${MUTED};margin-top:4px;">
          <strong style="color:${INK};font-weight:600;">${esc`${a.owner}`}</strong>${a.deadline ? ` · by ${esc`${longDate(a.deadline)}`}` : ''}
        </div>
      </div>`).join('')}
  </td></tr>` : ''}

  <tr><td style="padding:22px 26px 26px;">
    ${external ? '' : `<a href="${esc`${link}`}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;font-size:13.5px;font-weight:700;padding:11px 20px;border-radius:7px;">Open this meeting in MyDiary</a>`}
    <div style="font-size:11.5px;color:${MUTED};margin-top:${external ? '0' : '14px'};line-height:1.5;">
      Circulated by ${esc`${sender?.name ?? 'MyDiary'}`} · TrustLab Diagnostics.<br>
      If anything here is wrong, reply to this email and it will reach the organiser.
    </div>
  </td></tr>

</table>
</td></tr></table>
</body></html>`;

  // ---------- the plain-text copy ----------
  const lines = [
    ...(test ? ['[TEST COPY — sent to you alone; the attendees have not received this.]', ''] : []),
    m.title,
    when + (m.loc ? ` · ${m.loc}` : ''),
    m.chair ? `Chair: ${m.chair}` : '',
    (m.attendees ?? []).length ? `Present: ${m.attendees.join(', ')}` : '',
    (m.external ?? []).length ? `External: ${m.external.map((e) => e.name).join(', ')}` : '',
    '',
  ];
  if (decisions.length) {
    lines.push('DECISIONS');
    for (const d of decisions) lines.push(`  - ${d.dec}`);
    lines.push('');
  }
  lines.push('AGENDA & DISCUSSION');
  for (const it of items) {
    lines.push(`  ${String(it.n).padStart(2, '0')}. ${it.title}`);
    if (it.note) lines.push(`      (${it.note})`);
    if (it.disc) lines.push(`      ${it.disc.replace(/\n/g, '\n      ')}`);
    if (it.dec) lines.push(`      Decision: ${it.dec.replace(/\n/g, '\n      ')}`);
    if (!it.disc && !it.dec) lines.push('      No notes recorded for this item.');
  }
  if (general) { lines.push('', 'ANY OTHER BUSINESS', `  ${general}`); }
  if (actions.length) {
    lines.push('', `ACTION ITEMS (${actions.length})`);
    for (const a of actions) lines.push(`  - ${a.desc} — ${a.owner}${a.deadline ? ` — by ${longDate(a.deadline)}` : ''}`);
  }
  lines.push('');
  if (!external) lines.push(`Open this meeting: ${link}`);
  lines.push(`Circulated by ${sender?.name ?? 'MyDiary'} · TrustLab Diagnostics.`);
  lines.push('If anything here is wrong, reply to this email and it will reach the organiser.');

  return { subject, html: htmlBody, text: lines.filter((l) => l !== undefined).join('\n') };
}
