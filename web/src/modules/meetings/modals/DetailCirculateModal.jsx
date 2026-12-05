import { useState } from 'react';
import { Box } from '@mui/material';
import { Btn, ModalShell, Icon } from '../../../components';
import { tokens, fonts } from '../../../theme/tokens';
import { initials, ownerAvatarColor } from '../../../utils/people';
import { useCirculationPreviewQuery, useTestMinutesEmailMutation } from '../../../store/api/meetingsApi';

const Channel = ({ children }) => <Box component="span" sx={{ fontFamily: fonts.mono, fontSize: 9, p: '3px 7px', borderRadius: '8px', bgcolor: tokens.tealSoft, color: tokens.tealDark, fontWeight: 700, letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>{children}</Box>;
const GroupHead = ({ l, r }) => <Box sx={{ fontFamily: fonts.mono, fontSize: 10, color: tokens.slate, letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, mb: '10px', display: 'flex', justifyContent: 'space-between' }}><span>{l}</span><span>{r}</span></Box>;

function Recipient({ name, bg, email, missing, right }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', p: '10px 12px', bgcolor: tokens.cream, border: `1px solid ${tokens.line}`, borderRadius: '6px', mb: '5px', flexWrap: { xs: 'wrap', sm: 'nowrap' } }}>
      <Box sx={{ width: 28, height: 28, borderRadius: '50%', bgcolor: bg, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, flexShrink: 0 }}>{initials(name)}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Box sx={{ fontSize: 13, fontWeight: 600 }}>{name}</Box>
        <Box sx={{ fontFamily: fonts.mono, fontSize: 11, color: missing ? tokens.red : tokens.slate, fontStyle: missing ? 'italic' : 'normal', letterSpacing: '0.02em', mt: '2px', wordBreak: 'break-all' }}>{email}</Box>
      </Box>
      <Box sx={{ display: 'flex', gap: '4px', ml: 'auto', flexShrink: 0 }}>{right}</Box>
    </Box>
  );
}

/**
 * Who the minutes are about to go to, and at which address.
 *
 * The addresses come from the server, which reads them off each person's account. They used to be
 * guessed from the name here — "Kavya Reddy" became kavya.reddy@trustlab.co.in — which looks
 * convincing and may belong to nobody. A guess is worse than a gap, because a gap can be seen.
 *
 * onAddEmail(idx) closes, prompts for an external guest's email and re-opens.
 */
export default function DetailCirculateModal({ open, m, onClose, onConfirm, onAddEmail, sending = false }) {
  const { data, isLoading } = useCirculationPreviewQuery(m?.id, { skip: !open || !m?.id });
  const [testEmail, { isLoading: testing }] = useTestMinutesEmailMutation();
  // `ok` as well as the words: a refusal painted in the same teal as a success reads as a success.
  const [tested, setTested] = useState(/** @type {{ ok: boolean, msg: string } | null} */(null));
  if (!m) return null;

  const to = data?.to ?? [];
  const noEmail = data?.noEmail ?? [];
  const internals = to.filter(r => r.kind === 'internal');
  const externalsWithEmail = to.filter(r => r.kind === 'external');
  const missingInternal = noEmail.filter(r => r.kind === 'internal');
  const missingExternal = noEmail.filter(r => r.kind === 'external');
  const total = to.length;
  const mailOff = data && !data.emailEnabled;

  return (
    <ModalShell open={open} onClose={onClose} width={560} head="custom"
      headSlot={
        <Box sx={{ p: { xs: '16px 18px', md: '22px 26px' }, borderBottom: `1px solid ${tokens.line}`, display: 'flex', alignItems: 'center', gap: '14px', background: `linear-gradient(135deg, ${tokens.card}, ${tokens.creamWarm})` }}>
          <Box sx={{ width: 44, height: 44, borderRadius: '10px', bgcolor: tokens.tealSoft, color: tokens.tealDark, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 }}><Icon name="email" /></Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ fontSize: 17, fontWeight: 700, lineHeight: 1.2 }}>Circulate Minutes</Box>
            <Box sx={{ fontSize: 12, color: tokens.slate, mt: '3px' }}>{m.title}</Box>
          </Box>
          <Btn size="sm" onClick={onClose}>×</Btn>
        </Box>
      }
      footer={<>
        <Box sx={{ fontSize: 12, color: tokens.slate, '& strong': { color: tokens.ink } }}>
          {isLoading ? 'Checking who this reaches…'
            : <>Emailing <strong>{total}</strong> {total === 1 ? 'person' : 'people'}{noEmail.length > 0 ? <> · <Box component="span" sx={{ color: tokens.red }}><strong>{noEmail.length}</strong> skipped</Box></> : null}</>}
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Btn onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" onClick={onConfirm} disabled={sending || isLoading || !total || mailOff}
            title={mailOff ? 'Email is not set up on this server' : !total ? 'Nobody on this meeting has an email address' : ''}>
            {sending ? 'Sending…' : `Send to ${total} ${total === 1 ? 'person' : 'people'}`}
          </Btn>
        </Box>
      </>}>

      {mailOff && (
        <Box sx={{ p: '12px 14px', mb: '16px', bgcolor: tokens.redSoft, border: `1px solid ${tokens.red}`, borderRadius: '6px', fontSize: 12.5, color: '#991B1B', lineHeight: 1.5 }}>
          <strong>Email is not set up on this server.</strong> Nothing can be sent until the mail settings are added. The minutes stay here and can still be printed or downloaded.
        </Box>
      )}

      {internals.length > 0 && (
        <Box sx={{ mb: '18px' }}>
          <GroupHead l="Internal · TrustLab" r={internals.length} />
          {internals.map((r) => (
            <Recipient key={r.email} name={r.name} bg={ownerAvatarColor(r.name)} email={r.email}
              right={<><Channel>✉ Email</Channel><Channel><Icon name="bell" />In-app</Channel></>} />
          ))}
        </Box>
      )}

      {externalsWithEmail.length > 0 && (
        <Box sx={{ mb: '18px' }}>
          <GroupHead l="External" r={externalsWithEmail.length} />
          {externalsWithEmail.map((r) => (
            <Recipient key={r.email} name={r.name} bg="#2563EB" email={r.email} right={<Channel>✉ Email</Channel>} />
          ))}
        </Box>
      )}

      {/* Said plainly, because somebody missed off the list is the thing people notice afterwards. */}
      {noEmail.length > 0 && (
        <Box sx={{ mb: '18px' }}>
          <GroupHead l="Will not receive it" r={noEmail.length} />
          {missingExternal.map((r) => {
            const idx = (m.external || []).findIndex((e) => e.name === r.name);
            return (
              <Recipient key={`x-${r.name}`} name={r.name} bg="#2563EB" email="No email address" missing
                right={<Btn size="sm" onClick={() => onAddEmail(idx)}>+ Add email</Btn>} />
            );
          })}
          {missingInternal.map((r) => (
            <Recipient key={`i-${r.name}`} name={r.name} bg={ownerAvatarColor(r.name)} missing
              email="No active MyDiary account with an email address" />
          ))}
        </Box>
      )}

      {!isLoading && total === 0 && !mailOff && (
        <Box sx={{ p: '16px', textAlign: 'center', fontSize: 13, color: tokens.slate }}>
          Nobody on this meeting has an email address, so there is nothing to send.
        </Box>
      )}

      <Box sx={{ p: '12px 14px', bgcolor: tokens.tealSofter, borderRadius: '6px', fontSize: 12, color: tokens.slate, lineHeight: 1.5, '& strong': { color: tokens.tealDark } }}>
        <Icon name="email" /><strong>What they get:</strong> the minutes in the email itself — decisions, every agenda item and the action items. Nothing to download.<br />
        <Icon name="lock" /><strong>Each person is emailed separately</strong>, so nobody sees anyone else's address.
        {!mailOff && (
          <Box sx={{ mt: '10px', display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Btn size="sm" disabled={testing} onClick={async () => {
              try {
                const r = await testEmail(m.id).unwrap();
                setTested(r.sent?.length
                  ? { ok: true, msg: 'Sent to you — check your inbox (and Spam).' }
                  : { ok: false, msg: r.failed?.[0]?.reason ?? 'It did not send.' });
              } catch (err) { setTested({ ok: false, msg: err?.data?.error?.message ?? 'It did not send.' }); }
            }}>{testing ? 'Sending…' : 'Send me a test first'}</Btn>
            {tested ? (
              <Box component="span" sx={{ fontSize: 11.5, fontWeight: 700, color: tested.ok ? tokens.tealDark : '#991B1B' }}>
                {tested.ok ? '✓ ' : '⚠ '}{tested.msg}
              </Box>
            ) : null}
          </Box>
        )}
      </Box>
    </ModalShell>
  );
}
