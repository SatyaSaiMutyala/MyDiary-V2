import { useState } from 'react';
import { Box } from '@mui/material';
import { ModalShell, Btn, Field, TextInput, PersonSelect } from '../../../components';
import { tokens } from '../../../theme/tokens';
import { usePeopleOptions } from '../../../data/people';

/**
 * Somebody on the project: a colleague picked from the staff list, or an outside collaborator
 * whose name and email are typed in because they have no account here.
 */
export default function TeamMemberModal({ project, member, external = false, onClose, onSave, onDelete }) {
  const { people, loading } = usePeopleOptions();
  const editing = Boolean(member);
  const [name, setName] = useState(member?.name ?? '');
  const [role, setRole] = useState(member?.role ?? '');
  const [email, setEmail] = useState(member?.email ?? '');
  const [problem, setProblem] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) { setProblem(external ? 'Give the collaborator a name.' : 'Choose a colleague.'); return; }
    setProblem(''); setSaving(true);
    const body = external ? { name: name.trim(), role: role.trim(), email: email.trim() } : { name: name.trim(), role: role.trim() };
    const ok = await onSave(body);
    setSaving(false);
    if (ok === false) return;
    onClose();
  };

  const what = external ? 'collaborator' : 'team member';
  return (
    <ModalShell open onClose={onClose} width={520}
      title={`${editing ? 'Edit' : 'Add'} ${external ? 'external collaborator' : 'team member'}`}
      sub={project?.name ? `On ${project.name}` : ''}
      footer={<>
        <Box>{editing && onDelete ? <Btn variant="danger" onClick={onDelete}>Remove {what}</Btn> : null}</Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={submit} disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Add'}</Btn>
        </Box>
      </>}>

      <Field label={external ? 'Name' : 'Colleague'} req>
        {external ? (
          <TextInput value={name} onChange={(e) => { setName(e.target.value); if (problem) setProblem(''); }}
            placeholder="e.g. Priya Menon (Adani HR Lead)"
            sx={Boolean(problem) && !name.trim() ? { borderColor: tokens.red } : undefined} />
        ) : (
          <PersonSelect value={name} onChange={(v) => { setName(v); if (problem) setProblem(''); }}
            people={people} loading={loading} invalid={Boolean(problem) && !name.trim()} placeholder="Search the staff list…" />
        )}
      </Field>

      {external ? (
        <Field label="Email" hint="so the minutes and updates can reach them" sx={{ mt: '12px' }}>
          <TextInput value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" />
        </Field>
      ) : null}

      <Field label="Role on this project" hint="optional" sx={{ mt: '12px' }}>
        <TextInput value={role} onChange={(e) => setRole(e.target.value)} placeholder={external ? 'Role / organisation' : 'e.g. Project Lead, Analyst'} />
      </Field>

      {problem ? (
        <Box sx={{ mt: '12px', p: '10px 14px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '8px', fontSize: 12.5, color: '#991B1B', fontWeight: 600 }}>{problem}</Box>
      ) : null}
    </ModalShell>
  );
}
