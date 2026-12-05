import { useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ModalShell, Btn, Field, TextInput, TextArea, SelectInput, PersonSelect } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { usePeopleOptions } from '../../../data/people';
import { sortedMilestones } from '../utils';

/** A risk on the project: added or edited in one form, instead of five typed prompts in a row. */
export default function RiskModal({ project, risk, onClose, onSave, onDelete }) {
  const { people, loading } = usePeopleOptions();
  const editing = Boolean(risk);
  const milestones = sortedMilestones(project ?? {});
  const [title, setTitle] = useState(risk?.title ?? '');
  const [severity, setSeverity] = useState(risk?.severity ?? 'medium');
  const [mitigation, setMitigation] = useState(risk?.mitigation ?? '');
  const [owner, setOwner] = useState(risk?.owner ?? '');
  const [status, setStatus] = useState(risk?.status ?? 'open');
  const [milestoneId, setMilestoneId] = useState(risk?.milestoneId ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!title.trim()) { setProblem('Say what could go wrong.'); return; }
    setProblem(''); setSaving(true);
    const ok = await onSave({ title: title.trim(), severity, mitigation: mitigation.trim(), owner, status, milestoneId: milestoneId || null });
    setSaving(false);
    if (ok === false) return;
    onClose();
  };

  return (
    <ModalShell open onClose={onClose} width={600}
      title={editing ? 'Edit risk' : 'Add risk'}
      sub={project?.name ? `On ${project.name}` : 'Something that could put the project off course'}
      footer={<>
        <Box>{editing && onDelete ? <Btn variant="danger" onClick={onDelete}>Delete risk</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add risk'}</Btn>
        </Box>
      </>}>

      <Field label="What could go wrong" req>
        <TextInput value={title} onChange={(e) => { setTitle(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. The courier may miss the evening cut-off"
          sx={Boolean(problem) && !title.trim() ? { borderColor: tokens.red } : undefined} />
      </Field>

      <Field label="Mitigation plan" hint="what is being done about it" sx={{ mt: '12px' }}>
        <TextArea value={mitigation} onChange={(e) => setMitigation(e.target.value)} minRows={2}
          placeholder="e.g. Second courier on standby; cut-off moved 30 min earlier" />
      </Field>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Severity">
            <SelectInput value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </SelectInput>
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Status">
            <SelectInput value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="open">Open</option>
              <option value="mitigated">Mitigated</option>
            </SelectInput>
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Threatens" hint="optional">
            <SelectInput value={milestoneId ?? ''} onChange={(e) => setMilestoneId(e.target.value)}>
              <option value="">The project as a whole</option>
              {milestones.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </SelectInput>
          </Field>
        </Grid>
      </Grid>

      <Field label="Risk owner" hint="who is watching it" sx={{ mt: '12px' }}>
        <PersonSelect value={owner} onChange={setOwner} people={people} loading={loading} placeholder="Search the staff list…" />
      </Field>

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
