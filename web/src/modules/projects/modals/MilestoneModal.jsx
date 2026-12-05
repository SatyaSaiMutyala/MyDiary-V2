import { useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ModalShell, Btn, Field, TextInput, TextArea, SelectInput, PersonSelect, DateInput } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { usePeopleOptions } from '../../../data/people';

/**
 * A milestone: added or edited in one form.
 *
 * This replaces a chain of six typed prompts ("Due date (YYYY-MM-DD):"), where a date had to be
 * spelled out by hand and a typo was only found when the row rendered blank. Both dates are
 * pickers, and the form will not save a due date that falls before the start.
 */
export default function MilestoneModal({ project, milestone, onClose, onSave, onDelete }) {
  const { people, loading } = usePeopleOptions();
  const editing = Boolean(milestone);
  const [name, setName] = useState(milestone?.name ?? '');
  const [description, setDescription] = useState(milestone?.description ?? '');
  const [owner, setOwner] = useState(milestone?.owner ?? '');
  const [startDate, setStartDate] = useState(milestone?.startDate ?? '');
  const [dueDate, setDueDate] = useState(milestone?.dueDate ?? '');
  const [status, setStatus] = useState(milestone?.status ?? 'todo');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) { setProblem('Give the milestone a name.'); return; }
    if (startDate && dueDate && startDate > dueDate) { setProblem('The due date must be on or after the start date.'); return; }
    setProblem(''); setSaving(true);
    const ok = await onSave({ name: name.trim(), description: description.trim(), owner, startDate, dueDate, status });
    setSaving(false);
    if (ok === false) return;
    onClose();
  };

  return (
    <ModalShell open onClose={onClose} width={600}
      title={editing ? 'Edit milestone' : 'Add milestone'}
      sub={project?.name ? `On ${project.name}` : 'A point the project has to reach'}
      footer={<>
        <Box>{editing && onDelete ? <Btn variant="danger" onClick={onDelete}>Delete milestone</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add milestone'}</Btn>
        </Box>
      </>}>

      <Field label="Milestone" req>
        <TextInput value={name} onChange={(e) => { setName(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. Dry run complete across all 6 points"
          sx={Boolean(problem) && !name.trim() ? { borderColor: tokens.red } : undefined} />
      </Field>

      <Field label="What it means" hint="optional" sx={{ mt: '12px' }}>
        <TextArea value={description} onChange={(e) => setDescription(e.target.value)} minRows={2}
          placeholder="What has to be true for this milestone to count as reached" />
      </Field>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Field label="Start date" hint="when work on it begins">
            <DateInput value={startDate} onChange={(e) => { setStartDate(e.target.value); if (problem) setProblem(''); }} />
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <Field label="Due date" hint="when it must be reached">
            <DateInput value={dueDate} onChange={(e) => { setDueDate(e.target.value); if (problem) setProblem(''); }} min={startDate || undefined} />
          </Field>
        </Grid>
      </Grid>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 7 }}>
          <Field label="Owner" hint="who is answerable for it">
            <PersonSelect value={owner} onChange={setOwner} people={people} loading={loading} placeholder="Search the staff list…" />
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 5 }}>
          <Field label="Status">
            <SelectInput value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </SelectInput>
          </Field>
        </Grid>
      </Grid>

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
