import { useState } from 'react';
import { Box } from '@mui/material';
import Grid from '@mui/material/Grid';
import { VSection, TextLink, Icon, Btn } from '../../../components';
import { tokens, fonts } from '../../../theme/tokens';
import { initials, ownerAvatarColor } from '../../../utils/people';
import TeamMemberModal from '../modals/TeamMemberModal';

/** renderTeamPane() */
export default function TeamPane({ p, actions, canManage = false }) {
  const ext = p.external || [];
  const team = p.team || [];
  // null = closed; otherwise { member, external } — member null means adding.
  const [editing, setEditing] = useState(null);

  const save = (body) => (editing.external
    ? actions.saveExternal(p.id, editing.member?.id, body)
    : actions.saveMember(p.id, editing.member?.id, body));
  const del = async () => {
    const ok = editing.external
      ? await actions.deleteExternal(p.id, editing.member.id, editing.member.name)
      : await actions.deleteMember(p.id, editing.member.id, editing.member.name);
    if (ok) setEditing(null);
  };

  /** The two buttons on a card, for whoever may use them. */
  const rowActions = (member, external) => (canManage ? (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: '4px', flexShrink: 0 }}>
      <Btn size="sm" sx={{ fontSize: 10 }} onClick={() => setEditing({ member, external })}>✎ Edit</Btn>
      <Btn size="sm" variant="danger" sx={{ fontSize: 10 }}
        onClick={() => (external ? actions.deleteExternal(p.id, member.id, member.name) : actions.deleteMember(p.id, member.id, member.name))}>Remove</Btn>
    </Box>
  ) : null);

  return (
    <>
      <VSection head="Internal Team" meta={`${team.length} members`}>
        {team.length === 0 && <Box sx={{ fontSize: 12, color: tokens.slate, fontStyle: 'italic', mb: '8px' }}>Nobody on the internal team yet.</Box>}
        <Grid container spacing="10px">
          {team.map((t, i) => (
            <Grid key={t.id ?? i} size={{ xs: 12, sm: 6, lg: 4 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', p: '12px 14px', bgcolor: tokens.cream, borderRadius: '6px', borderLeft: `3px solid ${tokens.teal}`, height: '100%' }}>
                <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: ownerAvatarColor(t.name), color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{initials(t.name)}</Box>
                <Box sx={{ flex: 1, minWidth: 0 }}><Box sx={{ fontSize: 13, fontWeight: 700 }}>{t.name}</Box><Box sx={{ fontSize: 11, color: tokens.slate, fontFamily: fonts.mono, letterSpacing: '0.04em' }}>{t.role || 'Team Member'}</Box></Box>
                {rowActions(t, false)}
              </Box>
            </Grid>
          ))}
        </Grid>
        {canManage ? <Box sx={{ mt: '12px' }}><TextLink onClick={() => setEditing({ member: null, external: false })}>+ Invite TDPL Member</TextLink></Box> : null}
      </VSection>
      {ext.length ? (
        <VSection head="External Collaborators" meta={ext.length}>
          <Grid container spacing="10px">
            {ext.map((e, i) => (
              <Grid key={e.id ?? i} size={{ xs: 12, sm: 6, lg: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', p: '12px 14px', bgcolor: tokens.blueSoft, borderRadius: '6px', borderLeft: `3px solid ${tokens.blue}`, height: '100%' }}>
                  <Box sx={{ width: 40, height: 40, borderRadius: '50%', bgcolor: tokens.blue, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{initials(e.name)}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ fontSize: 13, fontWeight: 700 }}>{e.name}</Box>
                    <Box sx={{ fontSize: 11, color: tokens.slate, fontFamily: fonts.mono, letterSpacing: '0.04em' }}>{e.role || 'External'}</Box>
                    <Box sx={{ fontSize: 10, color: tokens.blue, fontFamily: fonts.mono, letterSpacing: '0.02em', mt: '2px', overflowWrap: 'anywhere' }}><Icon name="email" />{e.email || 'No email address'}</Box>
                  </Box>
                  {rowActions(e, true)}
                </Box>
              </Grid>
            ))}
          </Grid>
          {canManage ? <Box sx={{ mt: '12px' }}><TextLink onClick={() => setEditing({ member: null, external: true })}>+ Invite External</TextLink></Box> : null}
        </VSection>
      ) : (
        <Box sx={{ mt: '12px', p: '12px 16px', bgcolor: tokens.creamWarm, border: `1px solid ${tokens.line}`, borderRadius: '6px', fontSize: 12, color: tokens.slate }}>
          <Icon name="tip" />No external collaborators on this project yet.
          {canManage ? <> <TextLink onClick={() => setEditing({ member: null, external: true })}>+ Invite External</TextLink></> : null}
        </Box>
      )}

      {editing ? (
        <TeamMemberModal project={p} member={editing.member} external={editing.external}
          onClose={() => setEditing(null)} onSave={save} onDelete={editing.member ? del : undefined} />
      ) : null}
    </>
  );
}
