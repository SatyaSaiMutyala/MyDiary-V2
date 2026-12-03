import { useMemo, useState } from 'react';
import { Box } from '@mui/material';
import { ModalShell, Btn, Field, TextInput, SelectInput } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { groupByDepartment } from '../../../data/people';
import { inDept } from '../readiness';


/**
 * A department on the takeoff checklist, and the one person who answers for it.
 *
 * The in-charge is offered from that department's own staff first, because that is who it should
 * be. Where the checklist names a department that is not in Department Master — the file this came
 * from has five of those — nobody matches, so the whole staff list is offered instead rather than
 * an empty dropdown nobody can get past.
 */
export default function ReadinessDeptModal({ dept, people = [], canDelete = false, onClose, onSave, onDelete }) {
  const [name, setName] = useState(dept?.name ?? '');
  const [lead, setLead] = useState(dept?.lead ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const { own, rest } = useMemo(() => {
    const o = name ? people.filter((x) => inDept(x, name)) : [];
    return { own: o, rest: people.filter((x) => !o.includes(x)) };
  }, [people, name]);

  const departments = useMemo(() => groupByDepartment(people).map((g) => g.group).filter((g) => g !== 'No department'), [people]);

  const submit = async () => {
    const n = name.trim();
    if (!n) { setProblem('Name the department.'); return; }
    if (!lead) { setProblem('Choose the person in charge of this department’s readiness.'); return; }
    setProblem(''); setSaving(true);
    await onSave({ name: n, lead });
    setSaving(false);
  };

  return (
    <ModalShell open onClose={onClose} width={560} title={dept ? 'Edit department' : 'Add department'}
      sub="One department of the takeoff checklist"
      footer={<>
        <Box>{canDelete ? <Btn variant="danger" onClick={onDelete}>Remove department</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Btn>
        </Box>
      </>}>
      <Field label="Department" req hint="pick one of yours, or type a name this checklist uses">
        <TextInput value={name} onChange={(e) => { setName(e.target.value); if (problem) setProblem(''); }}
          placeholder="e.g. Clinical Laboratory" inputProps={{ list: 'readiness-dept-list' }} />
        <Box component="datalist" id="readiness-dept-list">
          {departments.map((d) => <option key={d} value={d} />)}
        </Box>
      </Field>

      <Field label="Readiness in-charge" req hint="answers for this department being ready" sx={{ mt: '12px' }}>
        <SelectInput value={lead} onChange={(e) => { setLead(e.target.value); if (problem) setProblem(''); }}>
          <option value="">Choose a person</option>
          {own.length > 0 && (
            <optgroup label={name}>
              {own.map((x) => <option key={x.id} value={x.name}>{x.name}{x.role ? ` · ${x.role}` : ''}</option>)}
            </optgroup>
          )}
          <optgroup label={own.length ? 'Other departments' : 'All staff'}>
            {rest.map((x) => <option key={x.id} value={x.name}>{x.name}{x.department ? ` · ${x.department}` : ''}</option>)}
          </optgroup>
        </SelectInput>
      </Field>

      {name && own.length === 0 && people.length > 0 ? (
        <Box sx={{ fontSize: 11.5, color: tokens.slate, mt: '8px', lineHeight: 1.5 }}>
          Nobody is filed under “{name}” in Department Master, so every member of staff is offered. Add the department there if you want this narrowed down.
        </Box>
      ) : null}

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
