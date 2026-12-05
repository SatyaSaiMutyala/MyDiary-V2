import { useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { ModalShell, Btn, Field, TextInput } from '../../../components';
import { tokens } from '../../../theme/tokens';

/** One KPI on the project: its name, where it stands now, and what it is aiming at. */
export default function KpiModal({ project, kpi, onClose, onSave, onDelete }) {
  const editing = Boolean(kpi);
  const [name, setName] = useState(kpi?.name ?? '');
  const [current, setCurrent] = useState(kpi ? String(kpi.current ?? 0) : '0');
  const [target, setTarget] = useState(kpi ? String(kpi.target ?? 100) : '100');
  const [unit, setUnit] = useState(kpi?.unit ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) { setProblem('Give the KPI a name.'); return; }
    const c = Number.parseFloat(current);
    const t = Number.parseFloat(target);
    if (Number.isNaN(c) || Number.isNaN(t)) { setProblem('Current and target must be numbers.'); return; }
    setProblem(''); setSaving(true);
    const ok = await onSave({ name: name.trim(), current: c, target: t, unit: unit.trim() });
    setSaving(false);
    if (ok === false) return;
    onClose();
  };

  return (
    <ModalShell open onClose={onClose} width={520}
      title={editing ? 'Edit KPI' : 'Add KPI'}
      sub={project?.name ? `On ${project.name}` : 'A number this project is judged by'}
      footer={<>
        <Box>{editing && onDelete ? <Btn variant="danger" onClick={onDelete}>Delete KPI</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add KPI'}</Btn>
        </Box>
      </>}>

      <Field label="KPI" req>
        <TextInput value={name} onChange={(e) => { setName(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. SOPs reviewed"
          sx={Boolean(problem) && !name.trim() ? { borderColor: tokens.red } : undefined} />
      </Field>

      <Grid container spacing="12px" sx={{ mt: '2px' }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Where it stands"><TextInput value={current} onChange={(e) => { setCurrent(e.target.value); if (problem) setProblem(''); }} inputMode="decimal" /></Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Target"><TextInput value={target} onChange={(e) => { setTarget(e.target.value); if (problem) setProblem(''); }} inputMode="decimal" /></Field>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Field label="Unit" hint="%, days, blank"><TextInput value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="" /></Field>
        </Grid>
      </Grid>

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
