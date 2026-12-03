import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { Btn, Card, Icon, Pill, TextLink } from '../../../components';
import { tokens, fonts } from '../../../theme/tokens';
import { useAuth } from '../../../auth/AuthContext';
import { useListProjectsQuery } from '../../../store/api/projectsApi';
import { usePeopleOptions } from '../../../data/people';
import { useDialog } from '../../../components/Dialogs';
import { errorMessage } from '../../../store/api/baseApi';
import { formatDate, parseDate } from '../../../utils/dates';
import { STATUS, STATUSES, byPerson, download, isLate, statusCsv, statusReport, weekEnd } from '../readiness';
import {
  useAddReadinessActMutation, useAddReadinessDeptMutation, useClearForTakeoffMutation,
  useLoadReadinessSeedMutation, useRemoveReadinessActMutation, useRemoveReadinessDeptMutation,
  useCopyReadinessMutation, useUpdateReadinessActMutation, useUpdateReadinessDeptMutation, useWithdrawTakeoffMutation,
} from '../../../store/api/projectsApi';
import ReadinessDeptModal from '../modals/ReadinessDeptModal';
import ReadinessActModal from '../modals/ReadinessActModal';

const FILTERS = [
  ['all', 'All'], ['gate', 'Takeoff gates'], ['open', 'Not yet ready'],
  ['blocked', 'Blocked'], ['late', 'Overdue'], ['unassigned', 'Unassigned'], ['mine', 'Mine'],
];

const mono = (extra = {}) => ({ fontFamily: fonts.mono, fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: tokens.slate, fontWeight: 700, ...extra });

/**
 * Readiness — the takeoff checklist on a project.
 *
 * The departments a project depends on, what each must finish in Month 1, and whether the project
 * may take off at all. An activity marked as a takeoff gate holds the project back until it is
 * Ready; a supporting one does not. Only an admin clears the project, and reopening any gate takes
 * that clearance away again — which is the whole point of the tab, so it says so on the page.
 */
export default function ReadinessPane({ p }) {
  const dlg = useDialog();
  const { user } = useAuth();
  const me = user?.name || '';
  const { people } = usePeopleOptions();
  // Memoised because the fallback is a fresh object every render, which would make everything
  // derived from it recompute on each keystroke elsewhere on the page.
  const r = useMemo(() => p.readiness ?? { depts: [], acts: [], cleared: null, gates: 0, gatesReady: 0, total: 0, ready: 0, blocked: 0 }, [p.readiness]);

  const [filter, setFilter] = useState('all');
  const [week, setWeek] = useState(0);
  const [deptModal, setDeptModal] = useState(null);   // { dept } | { dept: null }
  const [actModal, setActModal] = useState(null);     // { act } | { deptId }
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');

  const [loadSeed] = useLoadReadinessSeedMutation();
  const [addDept] = useAddReadinessDeptMutation();
  const [updateDept] = useUpdateReadinessDeptMutation();
  const [removeDept] = useRemoveReadinessDeptMutation();
  const [addAct] = useAddReadinessActMutation();
  const [updateAct] = useUpdateReadinessActMutation();
  const [removeAct] = useRemoveReadinessActMutation();
  const [clearTakeoff] = useClearForTakeoffMutation();
  const [withdraw] = useWithdrawTakeoffMutation();
  const [copyReadiness] = useCopyReadinessMutation();

  const isAdmin = user?.role === 'admin';
  const manages = isAdmin || p.owner === me || p.createdBy?.name === me;
  const leads = (deptId) => { const d = r.depts.find((x) => x.id === deptId); return Boolean(d?.lead && d.lead === me); };
  const canAssign = (a) => manages || leads(a.dept);
  const canMove = (a) => canAssign(a) || (Boolean(a.owner) && a.owner === me);

  const run = async (promise, okMsg) => {
    try { await promise.unwrap(); if (okMsg) return okMsg; return ''; }
    catch (err) { await dlg.alert(errorMessage(err)); return null; }
  };

  /** Other projects whose checklist this one could start from. */
  const { data: others } = useListProjectsQuery({ limit: 100, sort: 'name', fields: 'name,code,readiness' }, { skip: r.depts.length > 0 });
  const sources = (others?.items ?? []).filter((x) => x.id !== p.id && x.readiness?.depts?.length);

  /** Copies the whole checklist as text, for a message or an email. */
  const copyReport = async () => {
    const text = statusReport(p, r);
    try {
      await navigator.clipboard.writeText(text);
      setNote('Status report copied.');
      setTimeout(() => setNote(''), 4000);
    } catch {
      await dlg.alert('The browser would not let MyDiary reach the clipboard. The report is in the download instead.');
      download(`${(p.code || p.name).replace(/[^\w-]+/g, '_')}_readiness.txt`, text, 'text/plain');
    }
  };

  /** The spreadsheet. The BOM is what makes Excel read the ₹ and the names correctly. */
  const exportCsv = () => {
    download(`${(p.code || p.name).replace(/[^\w-]+/g, '_')}_readiness.csv`, `\ufeff${statusCsv(p, r)}`, 'text/csv');
    setNote('CSV downloaded.');
    setTimeout(() => setNote(''), 4000);
  };

  const people2 = useMemo(() => byPerson(p, r), [p, r]);

  const stats = useMemo(() => {
    const per = new Map();
    for (const d of r.depts) per.set(d.id, { all: 0, ready: 0, gate: 0, gateReady: 0 });
    for (const a of r.acts) {
      const s = per.get(a.dept); if (!s) continue;
      s.all += 1;
      if (a.status === 'ready') s.ready += 1;
      if (a.gate) { s.gate += 1; if (a.status === 'ready') s.gateReady += 1; }
    }
    return per;
  }, [r.depts, r.acts]);

  const late = r.acts.filter((a) => isLate(p, a)).length;
  const verdict = r.cleared ? ['CLEARED FOR TAKEOFF', tokens.ok ?? tokens.tealDark, tokens.okSoft ?? tokens.tealSoft]
    : r.gates && r.gatesReady === r.gates ? ['READY — AWAITING CLEARANCE', tokens.amber, tokens.yellowSoft]
      : ['HOLD', tokens.red, tokens.redSoft];

  const shows = (a) => {
    if (week && a.week !== week) return false;
    if (filter === 'gate') return a.gate;
    if (filter === 'open') return a.status !== 'ready';
    if (filter === 'blocked') return a.status === 'blocked';
    if (filter === 'late') return isLate(p, a);
    if (filter === 'unassigned') return !a.owner;
    if (filter === 'mine') return a.owner === me;
    return true;
  };

  // ---- empty: nothing has been set up yet ----
  if (!r.depts.length) {
    return (
      <Box>
        <Card num="R" title="Readiness" sub="The takeoff checklist — what every department must finish before this project starts">
          <Box sx={{ p: { xs: '20px 4px', md: '28px 8px' }, textAlign: 'center' }}>
            <Box sx={{ fontSize: 34, opacity: 0.4, mb: '10px' }}><Icon name="clipboard" /></Box>
            <Box sx={{ fontWeight: 700, fontSize: 15, mb: '6px' }}>No readiness checklist yet</Box>
            <Box sx={{ fontSize: 13, color: tokens.slate, maxWidth: 560, mx: 'auto', lineHeight: 1.6 }}>
              Add the departments this project depends on, then list what each must finish in Month 1 before it can take off.
            </Box>
            {manages ? (
              <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', mt: '18px', flexWrap: 'wrap' }}>
                <Btn variant="primary" onClick={() => setDeptModal({ dept: null })}>+ Add department</Btn>
                {sources.length > 0 && (
                  <Btn disabled={busy === 'copy'} onClick={async () => {
                    const pick = await dlg.prompt(`Copy a checklist from which project?\n\n${sources.map((x, i) => `${i + 1}. ${x.name} (${x.readiness.depts.length} departments, ${x.readiness.total} activities)`).join('\n')}\n\nType the number:`);
                    const n = Number(pick);
                    if (!n || n < 1 || n > sources.length) return;
                    setBusy('copy');
                    const msg = await run(copyReadiness({ id: p.id, from: sources[n - 1].id }), 'Checklist copied. Statuses and people start fresh.');
                    setBusy('');
                    if (msg) await dlg.alert(msg);
                  }}>{busy === 'copy' ? 'Copying…' : 'Copy from another project'}</Btn>
                )}
                <Btn disabled={busy === 'seed'} onClick={async () => {
                  if (!await dlg.confirm('Load the Northstar takeoff checklist?\n\n18 departments and 102 activities (55 of them takeoff gates) are added to this project. You can edit or delete any of them afterwards.')) return;
                  setBusy('seed');
                  const msg = await run(loadSeed({ id: p.id }), 'Checklist loaded — 18 departments, 102 activities.');
                  setBusy('');
                  if (msg) await dlg.alert(msg);
                }}>{busy === 'seed' ? 'Loading…' : 'Load the Northstar checklist'}</Btn>
              </Box>
            ) : (
              <Box sx={{ fontSize: 12, color: tokens.slate, mt: '14px', fontStyle: 'italic' }}>An admin or the project owner sets up the checklist.</Box>
            )}
          </Box>
        </Card>
        {deptModal && <ReadinessDeptModal dept={deptModal.dept} people={people} onClose={() => setDeptModal(null)}
          onSave={async (body) => { const ok = await run(addDept({ id: p.id, ...body })); if (ok !== null) setDeptModal(null); }} />}
      </Box>
    );
  }

  const monthOne = p.startDate ? `${formatDate(parseDate(p.startDate))} to ${formatDate(parseDate(weekEnd(p.startDate, 4)))}` : 'set the project start date to see the weeks';

  return (
    <Box>
      {/* What the whole tab is for, said once at the top. */}
      <Grid container spacing="12px" sx={{ mb: '16px' }}>
        <Grid size={{ xs: 12, md: 4.5 }}>
          <Box sx={{ p: '14px 16px', bgcolor: verdict[2], border: `1px solid ${verdict[1]}`, borderRadius: tokens.radius, height: '100%' }}>
            <Box sx={mono()}>Takeoff status</Box>
            <Box sx={{ fontSize: 17, fontWeight: 700, color: verdict[1], mt: '4px', lineHeight: 1.25 }}>{verdict[0]}</Box>
            {r.cleared && <Box sx={{ fontSize: 11.5, color: tokens.slate, mt: '3px' }}>By {r.cleared.by} on {formatDate(parseDate(r.cleared.at))}</Box>}
          </Box>
        </Grid>
        {[['Takeoff gates ready', `${r.gatesReady}`, `of ${r.gates}`], ['All activities ready', `${r.ready}`, `of ${r.total}`], ['Overdue · Blocked', `${late}`, `· ${r.blocked}`]].map(([k, v, sub]) => (
          <Grid key={k} size={{ xs: 4, md: 2.5 }}>
            <Box sx={{ p: '14px 16px', bgcolor: tokens.card, border: `1px solid ${tokens.line}`, borderRadius: tokens.radius, height: '100%' }}>
              <Box sx={mono()}>{k}</Box>
              <Box sx={{ fontSize: 24, fontWeight: 700, mt: '4px', fontFamily: fonts.serif }}>{v} <Box component="span" sx={{ fontSize: 13, color: tokens.slate, fontWeight: 400, fontFamily: fonts.sans }}>{sub}</Box></Box>
            </Box>
          </Grid>
        ))}
      </Grid>

      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: '12px 16px', mb: '16px', bgcolor: tokens.tealSofter, border: `1px solid ${tokens.tealSoft}`, borderRadius: tokens.radius, flexWrap: 'wrap' }}>
        <Icon name="tip" size={16} sx={{ color: tokens.teal, mt: '2px' }} />
        <Box sx={{ flex: 1, minWidth: 240, fontSize: 12.5, color: tokens.slate, lineHeight: 1.55 }}>
          <Box component="strong" sx={{ color: tokens.ink }}>The takeoff rule.</Box> The project takes off only when every <Box component="strong" sx={{ color: tokens.ink }}>takeoff-gate</Box> activity is Ready and an admin clears it. Each activity has one responsible person; each department has one in-charge who answers for it. Reopen a gate after clearance and the clearance is withdrawn.
          <Box sx={{ mt: '4px' }}>Month 1 runs {monthOne}.</Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          {note ? <Box sx={{ fontSize: 11.5, color: tokens.tealDark, fontWeight: 700 }}>{note}</Box> : null}
          <Btn size="sm" onClick={copyReport} title="Copy the whole checklist as text">Copy status report</Btn>
          <Btn size="sm" onClick={exportCsv} title="Download it as a spreadsheet">Export CSV</Btn>
        </Box>
        {isAdmin && (r.cleared
          ? <Btn variant="danger" size="sm" onClick={async () => {
            if (!await dlg.confirm('Withdraw the takeoff clearance?\n\nThe project goes back to awaiting clearance.')) return;
            await run(withdraw({ id: p.id }));
          }}>Withdraw clearance</Btn>
          : <Btn variant="primary" size="sm" disabled={!r.gates || r.gatesReady !== r.gates} title={!r.gates ? 'No takeoff gates on this checklist yet' : r.gatesReady !== r.gates ? `${r.gates - r.gatesReady} gates still to go` : 'Clear this project for takeoff'}
            onClick={async () => {
              if (!await dlg.confirm(`Clear "${p.name}" for takeoff?\n\nAll ${r.gates} takeoff gates are Ready. Your name and today's date are recorded against it.`)) return;
              const msg = await run(clearTakeoff({ id: p.id }), 'Cleared for takeoff. Everyone on the checklist has been told.');
              if (msg) await dlg.alert(msg);
            }}>Clear for takeoff</Btn>)}
      </Box>

      {/* Month 1, week by week */}
      {p.startDate ? (
        <Grid container spacing="12px" sx={{ mb: '18px' }}>
          {[1, 2, 3, 4].map((w) => {
            const acts = r.acts.filter((a) => a.week === w);
            const ready = acts.filter((a) => a.status === 'ready').length;
            const over = acts.filter((a) => isLate(p, a)).length;
            const pct = acts.length ? Math.round((100 * ready) / acts.length) : 0;
            const on = week === w;
            return (
              <Grid key={w} size={{ xs: 6, md: 3 }}>
                <Box component="button" type="button" onClick={() => setWeek(on ? 0 : w)}
                  sx={{ width: '100%', textAlign: 'left', p: '12px 14px', bgcolor: tokens.card, border: `1px solid ${on ? tokens.teal : tokens.line}`, boxShadow: on ? `inset 0 0 0 1px ${tokens.teal}` : 'none', borderRadius: tokens.radius, cursor: 'pointer', fontFamily: 'inherit', '&:hover': { borderColor: tokens.teal } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Box component="strong" sx={{ fontSize: 13 }}>Week {w}</Box>
                    {over ? <Pill sx={{ bgcolor: tokens.redSoft, color: tokens.red }}>{over} overdue</Pill> : null}
                  </Box>
                  <Box sx={{ fontSize: 11, color: tokens.slate, mt: '3px' }}>Due by {formatDate(parseDate(weekEnd(p.startDate, w)))}</Box>
                  <Box sx={{ height: 6, bgcolor: tokens.lineSoft, borderRadius: '3px', mt: '8px', overflow: 'hidden' }}><Box sx={{ height: '100%', width: `${pct}%`, bgcolor: tokens.teal }} /></Box>
                  <Box sx={{ fontSize: 11, color: tokens.slate, mt: '5px', fontFamily: fonts.mono }}>{ready} of {acts.length} ready</Box>
                </Box>
              </Grid>
            );
          })}
        </Grid>
      ) : null}

      {/* Departments */}
      <Card num="D" title="Departments involved" sub="Each answers for its own readiness"
        right={manages ? <Btn size="sm" sx={{ bgcolor: 'rgba(255,255,255,.12)', borderColor: 'rgba(255,255,255,.4)', color: '#fff' }} onClick={() => setDeptModal({ dept: null })}>+ Add department</Btn> : null}>
        <Box sx={{ overflowX: 'auto' }}>
          <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <Box component="thead"><Box component="tr">
              {['Department', 'Readiness in-charge', 'Gates', 'All ready', 'Verdict', ''].map((h, i) => (
                <Box component="th" key={h + i} sx={{ ...mono({ textAlign: i >= 2 && i <= 3 ? 'right' : 'left', fontSize: 9.5 }), p: '8px 10px', borderBottom: `1px solid ${tokens.line}`, whiteSpace: 'nowrap' }}>{h}</Box>
              ))}
            </Box></Box>
            <Box component="tbody">
              {r.depts.map((d) => {
                const s = stats.get(d.id) ?? { all: 0, ready: 0, gate: 0, gateReady: 0 };
                // A department with no gates at all has not "cleared" them — saying so would read as
                // progress where there is none to make.
                const v = !s.all ? ['No activities', tokens.slate]
                  : s.gateReady < s.gate ? ['Not ready', tokens.red]
                    : s.ready === s.all ? ['Ready', tokens.ok ?? tokens.tealDark]
                      : s.gate ? ['Gates cleared', tokens.amber] : ['No takeoff gates', tokens.slate];
                return (
                  <Box component="tr" key={d.id} sx={{ '&:hover': { bgcolor: tokens.cream } }}>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}` }}>
                      <Box sx={{ fontWeight: 600 }}>{d.name}</Box>
                      {d.head ? <Box sx={{ fontSize: 11, color: tokens.slate }}>{d.head}</Box> : null}
                    </Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}` }}>
                      {d.lead || <Pill sx={{ bgcolor: tokens.redSoft, color: tokens.red }}>Not assigned</Pill>}
                    </Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', fontFamily: fonts.mono }}>{s.gate ? `${s.gateReady} / ${s.gate}` : '—'}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', fontFamily: fonts.mono }}>{s.ready} / {s.all}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}` }}><Box component="span" sx={{ color: v[1], fontWeight: 700, fontSize: 12 }}>{v[0]}</Box></Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {(manages || leads(d.id)) && <Btn size="sm" onClick={() => setDeptModal({ dept: d })}>✎ Edit</Btn>}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Box>
      </Card>

      {/* Who is carrying what, across every department — where an overloaded week shows up. */}
      {people2.length > 0 && (
        <Card num="P" title="Responsibility by person" sub="What each person carries across the whole checklist" sx={{ mt: '18px' }}>
          <Box sx={{ overflowX: 'auto' }}>
            <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <Box component="thead"><Box component="tr">
                {['Person', 'In-charge of', 'Activities', 'Ready', 'Overdue'].map((h, i) => (
                  <Box component="th" key={h} sx={{ ...mono({ textAlign: i >= 2 ? 'right' : 'left', fontSize: 9.5 }), p: '8px 10px', borderBottom: `1px solid ${tokens.line}`, whiteSpace: 'nowrap' }}>{h}</Box>
                ))}
              </Box></Box>
              <Box component="tbody">
                {people2.map((q) => (
                  <Box component="tr" key={q.name} sx={{ '&:hover': { bgcolor: tokens.cream } }}>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, fontWeight: 700 }}>{q.name}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, color: tokens.slate, fontSize: 12.5 }}>{q.leads.length ? q.leads.join(', ') : '—'}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', fontFamily: fonts.mono }}>{q.total}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', fontFamily: fonts.mono }}>{q.ready}</Box>
                    <Box component="td" sx={{ p: '9px 10px', borderBottom: `1px solid ${tokens.lineSoft}`, textAlign: 'right', fontFamily: fonts.mono, color: q.late ? tokens.red : tokens.ink, fontWeight: q.late ? 700 : 400 }}>{q.late}</Box>
                  </Box>
                ))}
              </Box>
            </Box>
          </Box>
        </Card>
      )}

      {/* Activities, by department */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', justifyContent: 'space-between', mt: '18px', mb: '12px' }}>
        <Box sx={{ display: 'inline-flex', flexWrap: 'wrap', border: `1px solid ${tokens.line}`, borderRadius: '7px', overflow: 'hidden', bgcolor: tokens.card }}>
          {FILTERS.map(([k, label]) => (
            <Box component="button" type="button" key={k} onClick={() => setFilter(k)}
              sx={{ border: 0, borderRight: `1px solid ${tokens.line}`, p: '6px 12px', fontSize: 12.5, fontFamily: 'inherit', cursor: 'pointer', bgcolor: filter === k ? tokens.teal : 'transparent', color: filter === k ? '#fff' : tokens.ink, fontWeight: filter === k ? 700 : 400, '&:last-of-type': { borderRight: 0 } }}>{label}</Box>
          ))}
        </Box>
        {week ? <TextLink onClick={() => setWeek(0)}>Showing week {week} only · show every week</TextLink> : null}
      </Box>

      {r.depts.map((d, i) => {
        const rows = r.acts.filter((a) => a.dept === d.id && shows(a)).sort((a, b) => a.week - b.week || Number(b.gate) - Number(a.gate));
        const s = stats.get(d.id) ?? { all: 0, ready: 0 };
        return (
          <Box key={d.id} sx={{ mb: '14px' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: '8px' }}>
              <Box sx={{ fontSize: 15, fontWeight: 700 }}>{i + 1}. {d.name}</Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ fontSize: 11.5, color: tokens.slate, fontFamily: fonts.mono }}>In-charge: {d.lead || 'not assigned'} · {s.ready} of {s.all} ready</Box>
                {manages && <Btn size="sm" onClick={() => setActModal({ deptId: d.id })}>+ Add activity</Btn>}
              </Box>
            </Box>
            <Box sx={{ bgcolor: tokens.card, border: `1px solid ${tokens.line}`, borderRadius: tokens.radius, overflow: 'hidden' }}>
              {rows.length === 0 ? (
                <Box sx={{ p: '14px 16px', fontSize: 12.5, color: tokens.slate }}>{s.all ? 'No activities match this filter.' : 'No activities yet — add what this department must finish before takeoff.'}</Box>
              ) : rows.map((a) => {
                const over = isLate(p, a);
                const st = STATUS[a.status] ?? STATUS['not-started'];
                const edge = a.status === 'ready' ? (tokens.ok ?? tokens.tealDark) : over ? tokens.red : a.gate ? tokens.yellow : 'transparent';
                return (
                  <Box key={a.id} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0,1fr) 170px' }, gap: '8px 14px', p: '11px 14px', borderBottom: `1px solid ${tokens.lineSoft}`, borderLeft: `4px solid ${edge}`, '&:last-of-type': { borderBottom: 0 } }}>
                    <Box>
                      <Box sx={{ fontWeight: 600, fontSize: 13.5 }}>{a.title}</Box>
                      {a.evidence ? <Box sx={{ fontSize: 12.5, color: tokens.slate, mt: '3px' }}><Box component="strong" sx={mono({ fontSize: 9.5, color: tokens.ink, mr: '5px' })}>Ready when</Box>{a.evidence}</Box> : null}
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px', mt: '7px', alignItems: 'center' }}>
                        <Pill sx={a.gate ? { bgcolor: tokens.yellowSoft, color: tokens.amber } : { bgcolor: tokens.greySoft, color: tokens.slate }}>{a.gate ? 'Takeoff gate' : 'Supporting'}</Pill>
                        <Pill sx={over ? { bgcolor: tokens.redSoft, color: tokens.red } : { bgcolor: tokens.greySoft, color: tokens.slate }}>
                          Week {a.week}{p.startDate ? ` · ${over ? 'overdue since' : 'by'} ${formatDate(parseDate(weekEnd(p.startDate, a.week)))}` : ''}
                        </Pill>
                        {a.owner
                          ? <Pill sx={{ bgcolor: tokens.blueSoft, color: tokens.blue }}>{a.owner}</Pill>
                          : <Pill sx={{ bgcolor: tokens.redSoft, color: tokens.red }}>No responsible person</Pill>}
                        {a.status === 'ready' && a.doneAt ? <Box sx={{ fontSize: 11, color: tokens.slate }}>Ready on {formatDate(parseDate(a.doneAt))}{a.doneBy ? ` by ${a.doneBy}` : ''}</Box> : null}
                      </Box>
                      {a.remarks ? <Box sx={{ fontSize: 12, color: tokens.amber, mt: '6px' }}>{a.remarks}</Box> : null}
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <Box component="select" value={a.status} disabled={!canMove(a) || !a.owner}
                        title={!a.owner ? 'Give it a responsible person first' : !canMove(a) ? 'Only the responsible person, the department in-charge, the project owner or an admin can move this' : ''}
                        onChange={async (e) => { await run(updateAct({ id: p.id, actId: a.id, status: e.target.value })); }}
                        sx={{ width: '100%', p: '6px 8px', borderRadius: '6px', border: `1px solid ${tokens.line}`, bgcolor: st.bg, color: st.fg, fontWeight: 700, fontSize: 12.5, fontFamily: 'inherit', cursor: canMove(a) && a.owner ? 'pointer' : 'not-allowed' }}>
                        {STATUSES.map((s2) => <option key={s2.key} value={s2.key}>{s2.label}</option>)}
                      </Box>
                      {canMove(a) && (
                        <Btn size="sm" variant={canAssign(a) && !a.owner ? 'primary' : undefined} onClick={() => setActModal({ act: a })}>
                          {manages ? '✎ Edit' : canAssign(a) ? (a.owner ? 'Reassign' : 'Assign person') : 'Remarks'}
                        </Btn>
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        );
      })}

      {deptModal && (
        <ReadinessDeptModal dept={deptModal.dept} people={people} canDelete={manages && Boolean(deptModal.dept)}
          onClose={() => setDeptModal(null)}
          onSave={async (body) => {
            const ok = deptModal.dept
              ? await run(updateDept({ id: p.id, deptId: deptModal.dept.id, ...body }))
              : await run(addDept({ id: p.id, ...body }));
            if (ok !== null) setDeptModal(null);
          }}
          onDelete={async () => {
            const n = r.acts.filter((a) => a.dept === deptModal.dept.id).length;
            if (!await dlg.confirm(`Remove ${deptModal.dept.name} from the checklist?\n\nIts ${n} activit${n === 1 ? 'y goes' : 'ies go'} with it. This cannot be undone.`)) return;
            const ok = await run(removeDept({ id: p.id, deptId: deptModal.dept.id }));
            if (ok !== null) setDeptModal(null);
          }} />
      )}
      {actModal && (
        <ReadinessActModal act={actModal.act} deptId={actModal.deptId} depts={r.depts} people={people} project={p}
          manages={manages} canAssign={actModal.act ? canAssign(actModal.act) : manages} canDelete={manages && Boolean(actModal.act)}
          onClose={() => setActModal(null)}
          onSave={async (body) => {
            const ok = actModal.act
              ? await run(updateAct({ id: p.id, actId: actModal.act.id, ...body }))
              : await run(addAct({ id: p.id, ...body }));
            if (ok !== null) setActModal(null);
          }}
          onDelete={async () => {
            if (!await dlg.confirm('Delete this activity?\n\nThis cannot be undone.')) return;
            const ok = await run(removeAct({ id: p.id, actId: actModal.act.id }));
            if (ok !== null) setActModal(null);
          }} />
      )}
    </Box>
  );
}
