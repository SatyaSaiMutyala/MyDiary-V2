import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ModalShell, Btn, Field, TextInput, TextArea, SelectInput } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { formatDate, parseDate } from '../../../utils/dates';
import { inDept, weekEnd } from '../readiness';

/**
 * One activity of the takeoff checklist.
 *
 * The same form is shown to everybody and the parts a person may not change are disabled, rather
 * than three different forms: a department in-charge opening it sees what the activity is, greyed,
 * and the one field that is theirs — who is responsible for it.
 */
export default function ReadinessActModal({ act, deptId, depts = [], people = [], project, manages, canAssign, canDelete = false, onClose, onSave, onDelete }) {
  const [title, setTitle] = useState(act?.title ?? '');
  const [evidence, setEvidence] = useState(act?.evidence ?? '');
  const [dept, setDept] = useState(act?.dept ?? deptId ?? depts[0]?.id ?? '');
  const [gate, setGate] = useState(act ? (act.gate ? '1' : '0') : '1');
  const [week, setWeek] = useState(String(act?.week ?? 1));
  const [owner, setOwner] = useState(act?.owner ?? '');
  const [remarks, setRemarks] = useState(act?.remarks ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const deptName = depts.find((d) => d.id === dept)?.name ?? '';
  const { own, rest } = useMemo(() => {
    const o = deptName ? people.filter((x) => inDept(x, deptName)) : [];
    return { own: o, rest: people.filter((x) => !o.includes(x)) };
  }, [people, deptName]);

  const submit = async () => {
    if (manages && !title.trim()) { setProblem('Describe the activity.'); return; }
    if (canAssign && !owner) { setProblem('Choose the person responsible for this activity.'); return; }
    setProblem(''); setSaving(true);
    const body = {};
    if (manages) { body.title = title.trim(); body.evidence = evidence.trim(); body.dept = dept; body.gate = gate === '1'; body.week = Number(week); }
    if (canAssign) body.owner = owner;
    body.remarks = remarks.trim();
    await onSave(body);
    setSaving(false);
  };

  const dueBy = (w) => (project?.startDate ? ` — by ${formatDate(parseDate(weekEnd(project.startDate, w)))}` : '');

  return (
    <ModalShell open onClose={onClose} width={640}
      title={act ? (manages ? 'Edit activity' : canAssign ? 'Responsible person and remarks' : 'Remarks') : 'Add activity'}
      sub="Something this department must finish before the project can take off"
      footer={<>
        <Box>{canDelete ? <Btn variant="danger" onClick={onDelete}>Delete activity</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Btn>
        </Box>
      </>}>
      <Field label="Activity to finish before takeoff" req={manages}>
        <TextInput value={title} disabled={!manages} onChange={(e) => { setTitle(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. Dry run from all 6 points to the NRL" />
      </Field>

      <Field label="Ready when" hint="the evidence that proves it is done" sx={{ mt: '12px' }}>
        <TextArea value={evidence} disabled={!manages} onChange={(e) => setEvidence(e.target.value)} minRows={2}
          placeholder="e.g. Dry-run log: every point, sample received by cut-off, report within TAT" />
      </Field>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Department">
            <SelectInput value={dept} disabled={!manages} onChange={(e) => setDept(e.target.value)}>
              {depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </SelectInput>
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Type" hint="does it hold takeoff?">
            <SelectInput value={gate} disabled={!manages} onChange={(e) => setGate(e.target.value)}>
              <option value="1">Takeoff gate — must be Ready</option>
              <option value="0">Supporting — can close after</option>
            </SelectInput>
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Due in Month 1">
            <SelectInput value={week} disabled={!manages} onChange={(e) => setWeek(e.target.value)}>
              {[1, 2, 3, 4].map((w) => <option key={w} value={w}>Week {w}{dueBy(w)}</option>)}
            </SelectInput>
          </Field>
        </Grid>
      </Grid>

      <Field label="Responsible person" req={canAssign} hint="one person, who is told when it becomes theirs" sx={{ mt: '12px' }}>
        <SelectInput value={owner} disabled={!canAssign} onChange={(e) => { setOwner(e.target.value); if (problem) setProblem(''); }}>
          <option value="">Choose a person</option>
          {own.length > 0 && (
            <optgroup label={deptName}>
              {own.map((x) => <option key={x.id} value={x.name}>{x.name}{x.role ? ` · ${x.role}` : ''}</option>)}
            </optgroup>
          )}
          <optgroup label={own.length ? 'Other departments' : 'All staff'}>
            {rest.map((x) => <option key={x.id} value={x.name}>{x.name}{x.department ? ` · ${x.department}` : ''}</option>)}
          </optgroup>
        </SelectInput>
      </Field>

      <Field label="Remarks" hint="optional" sx={{ mt: '12px' }}>
        <TextArea value={remarks} onChange={(e) => setRemarks(e.target.value)} minRows={2} placeholder="Anything the room should know about this one" />
      </Field>

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
