import { useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ModalShell, Btn, Field, TextInput, SelectInput, PersonSelect, DateInput } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { usePeopleOptions } from '../../../data/people';
import { sortedMilestones } from '../utils';

/** A project task: added or edited in one form, with a real date picker and the staff list. */
export default function TaskModal({ project, task, presetMilestoneId, onClose, onSave, onDelete }) {
  const { people, loading } = usePeopleOptions();
  const editing = Boolean(task);
  const milestones = sortedMilestones(project ?? {});
  const [title, setTitle] = useState(task?.title ?? '');
  const [assignee, setAssignee] = useState(task?.assignee ?? '');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');
  const [priority, setPriority] = useState(task?.priority ?? 'medium');
  const [status, setStatus] = useState(task?.status ?? 'todo');
  const [milestoneId, setMilestoneId] = useState(task?.milestoneId ?? presetMilestoneId ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!title.trim()) { setProblem('Give the task a title.'); return; }
    setProblem(''); setSaving(true);
    const ok = await onSave({ title: title.trim(), assignee, dueDate, priority, status, milestoneId: milestoneId || null });
    setSaving(false);
    if (ok === false) return;
    onClose();
  };

  return (
    <ModalShell open onClose={onClose} width={600}
      title={editing ? 'Edit task' : 'Add task'}
      sub={project?.name ? `On ${project.name}` : 'A piece of work on this project'}
      footer={<>
        <Box>{editing && onDelete ? <Btn variant="danger" onClick={onDelete}>Delete task</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add task'}</Btn>
        </Box>
      </>}>

      <Field label="Task" req>
        <TextInput value={title} onChange={(e) => { setTitle(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. Book the board room for the dry run"
          sx={Boolean(problem) && !title.trim() ? { borderColor: tokens.red } : undefined} />
      </Field>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 7 }}>
          <Field label="Assignee" hint="they are told when it becomes theirs">
            <PersonSelect value={assignee} onChange={setAssignee} people={people} loading={loading} placeholder="Search the staff list…" />
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 5 }}>
          <Field label="Due date">
            <DateInput value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </Grid>
      </Grid>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Priority">
            <SelectInput value={priority} onChange={(e) => setPriority(e.target.value)}>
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
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="review">Review</option>
              <option value="done">Done</option>
            </SelectInput>
          </Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Milestone" hint="optional">
            <SelectInput value={milestoneId ?? ''} onChange={(e) => setMilestoneId(e.target.value)}>
              <option value="">Project-level work</option>
              {milestones.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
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
