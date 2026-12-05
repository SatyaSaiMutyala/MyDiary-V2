import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import { Btn, EmptyState, TabBar, Icon } from '../../components';
import { useAppStore } from '../../store/AppStore';
import { useCrumbs } from '../../store/CrumbsContext';
import { errorCode } from '../../store/api/baseApi';
import {
  useAddParkingMutation, useAppendTranscriptMutation, useApplyAiActionsMutation, useCirculateMinutesMutation, useClearTranscriptMutation,
  useCreateActionItemMutation, useCreateDecisionMutation, useCyclePresenceMutation, useDuplicateMeetingMutation,
  useExtractActionsMutation, useFinaliseMinutesMutation, useGetMeetingQuery, useLogAiDecisionsMutation,
  usePatchExternalMutation, usePutAiSummaryMutation, usePutMinutesMutation, useRemindOwnersMutation,
  useRemoveMeetingMutation, useRemoveParkingMutation, useReopenMinutesMutation, useRsvpMutation,
  useSetMeetingStatusMutation,
} from '../../store/api/meetingsApi';
import {
  useAddCommentMutation, useAddDependencyMutation, useAddSubtaskMutation,
  useRemoveActionItemMutation, useSetSubtaskMutation, useUpdateActionItemMutation,
} from '../../store/api/actionItemsApi';
import { useListDecisionsQuery } from '../../store/api/decisionsApi';
import { ApiError, Fetching, useToast } from '../settings/components/listUi';
import { AI_SUMMARY_DEMO } from '../../data/meetings';
import { useLiveTranscription } from './useLiveTranscription';
import { useTranscriptSink } from './useTranscriptSink';
import { TDPL_LOGO_FULL } from '../../data/logos';
import { parseDate, formatDateLong, formatTime } from '../../utils/dates';
import { normExt, tdplEmail } from '../../utils/people';
import DetailHead from './components/DetailHead';
import DetailAgendaPane from './components/DetailAgendaPane';
import DetailLivePane from './components/DetailLivePane';
import DetailAIPane from './components/DetailAIPane';
import DetailDecisionsPane from './components/DetailDecisionsPane';
import DetailMinutesPane from './components/DetailMinutesPane';
import DetailActionsPane from './components/DetailActionsPane';
import DetailCirculateModal from './modals/DetailCirculateModal';
import { previewMinutes } from './modals/detailPreviewMinutes';
import { exportMinutes, downloadTranscript } from './components/detailShared';
import { openRsvpPreview } from './rsvpPreview';
import { useDialog } from '../../components/Dialogs';
import { useAuth } from '../../auth/AuthContext';

const NO_CANDIDATES = 'No commitment-language sentences found in Decisions text. Try writing more explicit commitments (e.g. "CFO to send report by Friday").';
/** Fields the action table edits inline; text ones are written back after a pause, selects immediately. */
const ACTION_DEBOUNCE = { desc: 700, deadline: 0, priority: 0, status: 0, owner: 0, ownerType: 0 };

/** The web's extractActionsFromMinutes() preview — the same scan the server runs, used for the confirm box. */
function minutesCandidates(minutes) {
  const candidates = [];
  Object.values(minutes || {}).forEach(mins => {
    if (!mins || !mins.dec) return;
    mins.dec.split(/[.!?](\s|$)/).filter(s => s && s.trim().length > 10).forEach(s => {
      const txt = s.trim();
      if (/\b(to |will |should |must |by |owner|deadline|follow[- ]up)\b/i.test(txt)) candidates.push(txt);
    });
  });
  return candidates;
}

/** Meeting detail — port of renderDetail(), now reading GET /api/meetings/:id. Route: /meetings/:id */
export default function MeetingDetailPage() {
  const { id } = useParams();
  // key={id} remounts the view when navigating between meetings (openDetail() reset CURRENT_DETAIL_TAB etc.)
  return <MeetingDetail key={id} id={id} />;
}

function MeetingDetail({ id }) {
  const dlg = useDialog();
  const navigate = useNavigate();
  const { state, set } = useAppStore();
  const { toast, show } = useToast();
  const { user } = useAuth();
  // Who a captured sentence is recorded against until somebody says otherwise.
  const me = user?.name || state.viewer.name;

  const { data: m, error, isLoading, isFetching, refetch } = useGetMeetingQuery(id);
  const { data: decisionPage } = useListDecisionsQuery({ meetingId: id, limit: 200, sort: 'agendaIdx' }, { skip: !m });
  const myDecisions = decisionPage?.items || [];

  // Local UI state (CURRENT_DETAIL_TAB, EXPANDED_ACTION, ACTION_EXPAND_TAB, modals)
  const [tab, setTab] = useState('agenda');
  const [expandedId, setExpandedId] = useState(null);
  const [expandTab, setExpandTab] = useState('subtasks');
  const [aiLoading, setAiLoading] = useState(false);
  const [circOpen, setCircOpen] = useState(false);
  const [circulating, setCirculating] = useState(false);
  const [focusActionId, setFocusActionId] = useState(null);

  // Mutations
  const [setStatus] = useSetMeetingStatusMutation();
  const [duplicate] = useDuplicateMeetingMutation();
  const [removeMeeting] = useRemoveMeetingMutation();
  const [putMinutes] = usePutMinutesMutation();
  const [finalise] = useFinaliseMinutesMutation();
  const [reopen] = useReopenMinutesMutation();
  const [circulate] = useCirculateMinutesMutation();
  const [cyclePresenceApi] = useCyclePresenceMutation();
  const [addParkingApi] = useAddParkingMutation();
  const [removeParkingApi] = useRemoveParkingMutation();
  const [patchExternal] = usePatchExternalMutation();
  const [rsvpApi] = useRsvpMutation();
  const [appendTranscript] = useAppendTranscriptMutation();
  const [clearTranscript] = useClearTranscriptMutation();
  const [putAiSummary] = usePutAiSummaryMutation();
  const [applyAi] = useApplyAiActionsMutation();
  const [logAi] = useLogAiDecisionsMutation();
  const [extract] = useExtractActionsMutation();
  const [remind] = useRemindOwnersMutation();
  const [createAction] = useCreateActionItemMutation();
  const [createDecision] = useCreateDecisionMutation();
  const [updateActionItem] = useUpdateActionItemMutation();
  const [removeActionItem] = useRemoveActionItemMutation();
  const [addSubtaskApi] = useAddSubtaskMutation();
  const [setSubtaskApi] = useSetSubtaskMutation();
  const [addCommentApi] = useAddCommentMutation();
  const [addDependencyApi] = useAddDependencyMutation();

  useCrumbs([{ label: 'Meetings', to: '/' }, { label: 'My Meetings', to: '/meetings' }, { label: m ? m.title : 'Meeting' }]);

  // ---- minutes: typed into locally, written back with PUT after a short pause ("auto-saves as you type") ----
  const [minutesDraft, setMinutesDraft] = useState(null);
  const minutesTimer = useRef(null);
  const minutes = minutesDraft ?? m?.minutes ?? {};
  useEffect(() => () => clearTimeout(minutesTimer.current), []);

  // ---- action-item inline edits: optimistic drafts, dropped once the server has caught up ----
  const [drafts, setDrafts] = useState({});
  const actionTimers = useRef({});
  useEffect(() => () => Object.values(actionTimers.current).forEach(clearTimeout), []);
  useEffect(() => {
    if (!m) return;
    setDrafts(prev => {
      if (!Object.keys(prev).length) return prev;
      const next = {};
      Object.entries(prev).forEach(([aid, fields]) => {
        const server = (m.actions || []).find(a => a.id === aid);
        if (!server) return;
        const keep = {};
        Object.entries(fields).forEach(([f, v]) => { if (server[f] !== v) keep[f] = v; });
        if (Object.keys(keep).length) next[aid] = keep;
      });
      return JSON.stringify(next) === JSON.stringify(prev) ? prev : next;
    });
  }, [m]);

  // ============ LIVE TRANSCRIPTION — the browser's recogniser, on the real microphone ============
  const recording = state.recording;
  const recordingRef = useRef(recording);
  useEffect(() => { recordingRef.current = recording; }, [recording]);

  /**
   * Who the next sentence is attributed to. The browser cannot tell voices apart, so rather than
   * pretend to (the bar used to claim "speaker diarization · via Deepgram"), whoever is minuting
   * says who is speaking and it is recorded against them. It starts on the person at the keyboard.
   */
  const [speaker, setSpeaker] = useState('');
  const [lang, setLang] = useState('en-IN');
  const speakerRef = useRef('');
  useEffect(() => { speakerRef.current = speaker || me; }, [speaker, me]);

  /**
   * A stable colour per speaker, in the order they first talk.
   *
   * Read through a ref rather than the rendered meeting: a sentence arrives from the recogniser, not
   * from a render, and the callback that handles it is made once.
   */
  const transcriptRef = useRef([]);
  useEffect(() => { transcriptRef.current = m?.transcript ?? []; }, [m?.transcript]);
  const chipFor = (name) => {
    const seen = [];
    for (const line of transcriptRef.current) if (!seen.includes(line.speaker)) seen.push(line.speaker);
    const at = seen.indexOf(name);
    return `s${((at < 0 ? seen.length : at) % 5) + 1}`;
  };

  // Lines go into the sink, not straight at the server: a sentence that fails to save is kept and
  // tried again rather than lost, because it cannot be said twice.
  const sink = useTranscriptSink({
    send: useCallback((lines) => appendTranscript({ id, lines }).unwrap(), [id]), // eslint-disable-line react-hooks/exhaustive-deps
  });

  const onLine = useCallback((text) => {
    const r = recordingRef.current;
    const who = speakerRef.current || me;
    const elapsed = r.elapsed ?? 0;
    const stamp = `${String(Math.floor(elapsed / 3600)).padStart(2, '0')}:${String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
    sink.push({ speaker: who, chip: chipFor(who), time: stamp, text });
  }, [sink.push, me]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = useLiveTranscription({ onLine, lang });

  // The clock beside the bar; the recogniser keeps its own counsel about time.
  useEffect(() => {
    if (!recording.active || recording.meetingId !== id) return undefined;
    const t = setInterval(() => {
      const r = recordingRef.current;
      set('recording', { ...r, elapsed: (r.elapsed ?? 0) + 1 });
    }, 1000);
    return () => clearInterval(t);
  }, [recording.active, recording.meetingId, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A language change mid-meeting restarts the recogniser on the new one.
  useEffect(() => {
    if (!live.listening) return;
    live.stop();
    const t = setTimeout(() => live.start(), 60);
    return () => clearTimeout(t);
  }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && errorCode(error) === 'not_found') {
    return (
      <Box>
        <EmptyState icon={<Icon name="weekly" />} title="Meeting not found" desc={<>This meeting does not exist (or was removed).<Box sx={{ mt: 2 }}><Btn onClick={() => navigate('/meetings')}>← Back to My Meetings</Btn></Box></>} />
      </Box>
    );
  }
  if (!m) {
    return (
      <Box>
        <Fetching on={isLoading || isFetching} />
        <ApiError error={error} onRetry={refetch} sx={{ mb: 1.5 }} />
        {!error && <EmptyState icon={<Icon name="weekly" />} title="Loading meeting…" desc="Fetching the meeting from the server." />}
      </Box>
    );
  }

  const run = async (promise, okMsg) => {
    try { const r = await promise.unwrap(); if (okMsg) show(okMsg); return r; }
    catch (err) { show(err, 'error'); return null; }
  };

  const openActions = (m.actions || []).filter(a => a.status !== 'done').length;
  const totalActions = (m.actions || []).length;
  const transcriptLen = (m.transcript || []).length;

  // ============ HEAD BUTTONS ============
  // Opens the Schedule form pre-filled with this meeting; saving overwrites it rather than duplicating.
  const editMeeting = () => navigate(`/meetings/${id}/edit`);
  const duplicateMeeting = async () => {
    if (!await dlg.confirm('Duplicate "' + m.title + '" as a new upcoming meeting?')) return;
    const copy = await run(duplicate(m.id));
    if (!copy) return;
    await dlg.alert('✓ Duplicated. Opening the new meeting.');
    navigate('/meetings/' + copy.id);
  };
  const markCompleted = async () => { if (!await dlg.confirm('Mark this meeting as completed? You can still edit minutes and action items afterwards.')) return; run(setStatus({ id: m.id, status: 'completed' })); };
  const cancelMeeting = async () => { const reason = await dlg.prompt('Why is this meeting being cancelled?', 'Rescheduling to a later date'); if (reason === null) return; run(setStatus({ id: m.id, status: 'cancelled', cancelReason: reason })); };
  const restoreMeeting = async () => { if (!await dlg.confirm('Restore this meeting to upcoming?')) return; run(setStatus({ id: m.id, status: 'upcoming' })); };
  const deleteMeeting = async () => {
    if (!await dlg.confirm('Delete "' + m.title + '" permanently? Its action items and decisions go with it. This cannot be undone.')) return;
    const ok = await run(removeMeeting(m.id));
    if (ok) navigate('/meetings');
  };

  const editExternalEmail = async (idx) => {
    if (!m.external || !m.external[idx]) return;
    const cur = normExt(m.external[idx]);
    const newEmail = await dlg.prompt('Email for ' + cur.name + ' (so minutes reach them):', cur.email);
    if (newEmail === null) return;
    run(patchExternal({ id: m.id, index: idx, email: newEmail.trim() }));
  };

  const openRsvp = (idx) => {
    if (!m.external || !m.external[idx]) return;
    const invitee = normExt(m.external[idx]);
    const subject = m.title;
    openRsvpPreview({
      dlg,
      subject, dateStr: formatDateLong(parseDate(m.date)), timeStr: formatTime(m.time), dur: m.dur, location: m.loc, modeStr: m.mode,
      organizer: m.chair, orgEmail: tdplEmail(m.chair), invitee, agenda: m.agenda || [], notes: '', logoDataUrl: TDPL_LOGO_FULL,
      // POST /rsvp records the answer and notifies the chair.
      onRespond: (resp, note) => run(rsvpApi({ id: m.id, index: idx, rsvp: resp, note: note || '' })),
    });
  };

  // ============ AGENDA PANE ============
  const addParkingItem = (text) => run(addParkingApi({ id: m.id, text }));
  const rmParkingItem = (idx) => run(removeParkingApi({ id: m.id, index: idx }));
  const cyclePresence = (attendee) => run(cyclePresenceApi({ id: m.id, name: attendee }));

  // ============ LIVE ============
  const toggleRecording = async () => {
    if (recording.active) {
      live.stop();
      set('recording', { active: false, meetingId: null, elapsed: 0, feedIdx: 0 });
      if (sink.pending) {
        await dlg.alert(`Recording stopped. ${sink.pending} line${sink.pending === 1 ? '' : 's'} are still being saved — keep this page open until they are through.`);
        return;
      }
      await dlg.alert(transcriptLen
        ? `Recording stopped. ${transcriptLen} line${transcriptLen === 1 ? '' : 's'} captured. "Generate AI Summary" on the AI Summary tab turns them into minutes.`
        : 'Recording stopped. Nothing was captured — check the microphone is the one you are speaking into.');
      return;
    }
    // The microphone has to come up before the bar says it is recording, or a refused permission
    // leaves a red bar that is listening to nothing.
    if (!live.start()) return;
    setSpeaker((v) => v || me);
    set('recording', { active: true, meetingId: m.id, elapsed: 0, feedIdx: 0 });
  };

  /**
   * Throws the transcript away and keeps the meeting.
   *
   * Spoken words are the one thing on this page that cannot be recovered, so this asks twice over:
   * it says how many lines go, that nothing else about the meeting is touched, and it refuses while
   * the microphone is still running rather than deleting from under a recording.
   */
  const clearTheTranscript = async () => {
    if (recording.active && recording.meetingId === m.id) {
      await dlg.alert('Stop the recording first — the transcript cannot be cleared while it is still being written to.');
      return;
    }
    const n = transcriptLen;
    const ok = await dlg.confirm(
      `Delete all ${n} transcript line${n === 1 ? '' : 's'} of "${m.title}"?\n\nThe words are gone for good — there is no copy and no undo. The meeting, its minutes, actions and decisions are not touched.\n\nDownload the transcript first if you may want it.`,
    );
    if (!ok) return;
    await run(clearTranscript(m.id), `Transcript cleared — ${n} line${n === 1 ? '' : 's'} deleted. The meeting is untouched.`);
  };

  // ============ AI SUMMARY ============
  const generateAISummary = () => {
    setAiLoading(true);
    setTimeout(async () => {
      await run(putAiSummary({ id: m.id, aiSummary: JSON.parse(JSON.stringify(AI_SUMMARY_DEMO)) }));
      setAiLoading(false);
    }, 2200);
  };
  const logAllAIDecisions = async () => {
    if (!m.aiSummary) return;
    if (!await dlg.confirm('Log all ' + m.aiSummary.decisions.length + ' AI-detected decision(s) to the Decisions Registry?')) return;
    const res = await run(logAi(m.id));
    if (res) await dlg.alert('✓ ' + (res.created?.length ?? 0) + ' decisions logged to the registry.');
  };
  const applyAIActions = async () => {
    if (!m.aiSummary) return;
    const res = await run(applyAi(m.id));
    if (!res) return;
    await dlg.alert((res.created?.length ?? 0) + ' AI-extracted action items added to Action Items.');
    setTab('actions');
  };

  // ============ MINUTES ============
  const updateMinutes = (agendaKey, field, val) => {
    const next = { ...minutes, [agendaKey]: { ...(minutes[agendaKey] || {}), [field]: val } };
    setMinutesDraft(next);
    clearTimeout(minutesTimer.current);
    minutesTimer.current = setTimeout(async () => {
      try { await putMinutes({ id: m.id, minutes: next }).unwrap(); setMinutesDraft(null); }
      catch (err) { show(err, 'error'); }
    }, 700);
  };
  const addActionFromMinutes = async (agendaText) => {
    const a = await run(createAction({ id: m.id, desc: 'Follow-up from: ' + agendaText }));
    if (a) { setFocusActionId(a.id); setTab('actions'); }
  };
  const attachFile = () => dlg.alert('File picker would open here. In production: attach image, PDF, document to this agenda item. Stored with the meeting and re-opened on review.');
  const linkDecision = async (agendaIdx) => {
    const decText = await dlg.prompt('Enter the decision text to log in the Decisions Registry:');
    if (!decText || !decText.trim()) return;
    const dept = await dlg.prompt('Department (e.g. Accounts, Operations, Board):', 'Operations');
    if (dept === null) return;
    const d = await run(createDecision({ id: m.id, agendaIdx, text: decText.trim(), department: dept.trim() || 'General' }));
    if (d) await dlg.alert('✓ Decision logged to the registry.');
  };
  const finaliseMinutes = async () => {
    if (m.minutesFinalised) {
      if (!await dlg.confirm('Minutes are finalised and locked.\n\nRe-open them for editing?')) return;
      run(reopen(m.id), '✓ Minutes re-opened for editing.');
      return;
    }
    if (!await dlg.confirm('Finalise minutes and circulate?\n\nOnce finalised, edits require explicit re-open. Draft will be locked.')) return;
    const ok = await run(finalise(m.id));
    if (ok) setCircOpen(true);
  };
  /**
   * Reports what the server actually did, rather than announcing a success.
   *
   * It used to say "dispatched to N recipients · delivery receipts will post to Notifications",
   * which was untrue twice over: nothing was emailed at all, and there are no delivery receipts.
   */
  const confirmCirculate = async () => {
    setCirculating(true);
    const res = await run(circulate(m.id));
    setCirculating(false);
    if (!res) return;
    setCircOpen(false);
    const r = res.recipients ?? {};
    const sent = r.sent ?? [];
    const failed = r.failed ?? [];
    const skipped = r.noEmail ?? [];

    const lines = [];
    if (!r.emailEnabled) lines.push('Email is not set up on this server, so nothing was sent.');
    else if (!sent.length) lines.push('Nothing could be sent.');
    else lines.push(`✓ Minutes emailed to ${sent.length} ${sent.length === 1 ? 'person' : 'people'}.`);
    if (failed.length) {
      lines.push('', `Did not reach ${failed.length}:`);
      for (const f of failed.slice(0, 6)) lines.push(`  • ${f.name} — ${f.reason}`);
      if (failed.length > 6) lines.push(`  • …and ${failed.length - 6} more`);
    }
    if (skipped.length) {
      lines.push('', `No email address for ${skipped.length}:`);
      for (const n of skipped.slice(0, 6)) lines.push(`  • ${n.name}`);
      if (skipped.length > 6) lines.push(`  • …and ${skipped.length - 6} more`);
    }
    setTimeout(() => dlg.alert(lines.join('\n')), 150);
  };
  const circAddEmail = (idx) => { setCircOpen(false); editExternalEmail(idx); setTimeout(() => setCircOpen(true), 100); };

  // ============ ACTIONS ============
  const addAction = async () => {
    const a = await run(createAction({ id: m.id }));
    if (a) setFocusActionId(a.id);
  };
  const patchAction = (actionId, body) => updateActionItem({ id: actionId, meetingId: m.id, ...body }).unwrap().catch(err => show(err, 'error'));
  const updateAction = (actionId, field, val) => {
    setDrafts(d => ({ ...d, [actionId]: { ...(d[actionId] || {}), [field]: val } }));
    const key = actionId + ':' + field;
    clearTimeout(actionTimers.current[key]);
    actionTimers.current[key] = setTimeout(() => patchAction(actionId, { [field]: val }), ACTION_DEBOUNCE[field] ?? 0);
  };
  const deleteAction = (actionId) => { removeActionItem({ id: actionId, meetingId: m.id }).unwrap().catch(err => show(err, 'error')); };
  const selectOwner = (actionId, name, isExternal) => {
    setDrafts(d => ({ ...d, [actionId]: { ...(d[actionId] || {}), owner: name, ownerType: isExternal ? 'external' : 'internal' } }));
    patchAction(actionId, { owner: name, ownerType: isExternal ? 'external' : 'internal' });
  };
  const extractActionsFromMinutes = async () => {
    const candidates = minutesCandidates(minutes);
    if (candidates.length === 0) { await dlg.alert(NO_CANDIDATES); return; }
    if (!await dlg.confirm('Found ' + candidates.length + ' candidate action(s) in the minutes:\n\n' + candidates.slice(0, 5).map((c, i) => (i + 1) + '. ' + c.slice(0, 80)).join('\n') + (candidates.length > 5 ? '\n…and ' + (candidates.length - 5) + ' more.' : '') + '\n\nAdd them all to Action Items?')) return;
    const res = await run(extract(m.id));
    if (res && !res.count) await dlg.alert(res.message || NO_CANDIDATES);
  };
  const remindOwnersNow = async () => {
    const open = (m.actions || []).filter(a => a.status !== 'done' && a.owner);
    if (open.length === 0) { await dlg.alert('No open actions with assigned owners to remind.'); return; }
    if (!await dlg.confirm('Send immediate reminder to ' + open.length + ' owner(s) with open actions?\n\nChannels: Email + MyDiary notification + WhatsApp (if integration connected).')) return;
    const res = await run(remind(m.id));
    if (res) await dlg.alert('✓ Reminders dispatched to ' + (res.count ?? open.length) + ' owner(s).');
  };
  const toggleActionExpand = (actionId) => { if (expandedId === actionId) setExpandedId(null); else { setExpandedId(actionId); setExpandTab('subtasks'); } };
  const addSubtask = async (actionId) => {
    const text = await dlg.prompt('Sub-task description:');
    if (!text || !text.trim()) return;
    run(addSubtaskApi({ id: actionId, meetingId: m.id, text: text.trim() }));
  };
  const toggleSubtask = (actionId, idx) => {
    const a = (m.actions || []).find(x => x.id === actionId);
    const s = a && a.subtasks[idx];
    if (!s) return;
    run(setSubtaskApi({ id: actionId, meetingId: m.id, index: idx, done: !s.done }));
  };
  const addComment = (actionId, text) => run(addCommentApi({ id: actionId, meetingId: m.id, text }));
  const addDependency = async (actionId) => {
    const others = (m.actions || []).filter(a => a.id !== actionId);
    if (others.length === 0) { await dlg.alert('No other action items in this meeting to depend on. Create one first.'); return; }
    const pick = await dlg.prompt('Which action does this depend on? Enter the row number (1–' + others.length + '):\n\n' + others.map((a, i) => (i + 1) + '. ' + a.desc.slice(0, 60)).join('\n'));
    const idx = parseInt(pick, 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= others.length) return;
    run(addDependencyApi({ id: actionId, meetingId: m.id, dependsOn: others[idx].id }));
  };

  // The panes still read `m.minutes` and an `actionExtras` map keyed by action id — both are derived here
  // from the server record (the action item carries its own sub-tasks / comments / history).
  const view = { ...m, minutes, actions: (m.actions || []).map(a => ({ ...a, ...(drafts[a.id] || {}) })) };
  const actionExtras = {};
  (m.actions || []).forEach(a => { actionExtras[a.id] = { subtasks: a.subtasks || [], dependencies: a.dependencies || [], comments: a.comments || [], history: a.history || [] }; });

  const tabs = [
    { key: 'agenda', icon: '', label: 'Agenda', count: m.agenda.length },
    { key: 'live', icon: '', label: 'Live', count: transcriptLen ? transcriptLen : undefined },
    { key: 'minutes', icon: '', label: 'Minutes' },
    { key: 'ai', icon: '✨', label: 'AI Summary', count: m.aiSummary ? 'Ready' : undefined },
    { key: 'actions', icon: '✓', label: 'Actions', count: `${openActions}/${totalActions}` },
    { key: 'decisions', icon: '⚖️', label: 'Decisions', count: myDecisions.length ? myDecisions.length : undefined },
  ];

  return (
    <Box>
      <Fetching on={isFetching} />
      {error ? <ApiError error={error} onRetry={refetch} sx={{ mb: 1.5 }} /> : null}

      <DetailHead m={view} onEdit={editMeeting} onDuplicate={duplicateMeeting} onMarkCompleted={markCompleted} onCancel={cancelMeeting} onRestore={restoreMeeting} onDelete={deleteMeeting}
        onPreview={() => previewMinutes(view, myDecisions, dlg)} onExport={() => exportMinutes(view)} onCirculate={() => setCircOpen(true)} onOpenRsvp={openRsvp} onEditEmail={editExternalEmail} />

      <TabBar tabs={tabs} value={tab} onChange={setTab} sx={{ mb: '18px' }} />

      {tab === 'agenda' && <DetailAgendaPane m={view} onEdit={editMeeting} onAddParking={addParkingItem} onRmParking={rmParkingItem} onCyclePresence={cyclePresence} />}
      {tab === 'live' && <DetailLivePane m={view} recording={recording} live={live} sink={sink} speaker={speaker || me} onSpeaker={setSpeaker} lang={lang} onLang={setLang} onToggleRecording={toggleRecording} onDownload={() => downloadTranscript(view, dlg)} onClearTranscript={clearTheTranscript} onGenerateAI={() => { setTab('ai'); setTimeout(generateAISummary, 100); }} />}
      {tab === 'ai' && <DetailAIPane m={view} loading={aiLoading} onGoLive={() => setTab('live')} onGenerate={generateAISummary} onLogDecisions={logAllAIDecisions} onApplyActions={applyAIActions} />}
      {tab === 'decisions' && <DetailDecisionsPane m={view} decisions={myDecisions} onViewRegistry={() => navigate('/decisions')} />}
      {tab === 'minutes' && <DetailMinutesPane m={view} onUpdateMinutes={updateMinutes} onConvertToAction={addActionFromMinutes} onAttachFile={attachFile} onLinkDecision={linkDecision}
        onPreview={() => previewMinutes(view, myDecisions, dlg)} onExport={() => exportMinutes(view)} onFinalise={finaliseMinutes} />}
      {tab === 'actions' && <DetailActionsPane m={view} actionExtras={actionExtras} expandedId={expandedId} expandTab={expandTab} onToggleExpand={toggleActionExpand} onExpandTab={setExpandTab} focusActionId={focusActionId}
        onAdd={addAction} onUpdate={updateAction} onDelete={deleteAction} onSelectOwner={selectOwner} onExtract={extractActionsFromMinutes} onRemind={remindOwnersNow}
        onToggleSubtask={toggleSubtask} onAddSubtask={addSubtask} onAddDependency={addDependency} onAddComment={addComment} />}

      <DetailCirculateModal open={circOpen} m={view} sending={circulating} onClose={() => setCircOpen(false)} onConfirm={confirmCirculate} onAddEmail={circAddEmail} />
      {toast}
    </Box>
  );
}
