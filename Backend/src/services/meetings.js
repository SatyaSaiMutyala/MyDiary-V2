import mongoose from 'mongoose';
import { ActionItem, serializeAction } from '../models/ActionItem.js';
import { Decision } from '../models/Decision.js';
import { Meeting, PRESENCE, serializeMeeting } from '../models/Meeting.js';
import { User } from '../models/User.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { listResponse, pickFields } from '../utils/paginate.js';
import { createAction } from './actionItems.js';
import { createDecision } from './decisions.js';
import { notify } from './notifications.js';
import { mailEnabled, sendToEach } from './mail.js';
import { buildMinutesEmail } from './minutesEmail.js';
import { nameClause, plusDays, sameName, short } from './people.js';
import { html } from '../utils/html.js';

/**
 * Everything this person may read: the meetings they chair, the ones they were put on, and the ones
 * they scheduled themselves. An admin sees all of them, as "can see all data" did in v1.
 *
 * Without this a meeting was listed to the whole company — a board meeting, a salary discussion or a
 * supplier dispute was one page away from anybody with the meetings module. The apps asked for
 * `mine=true` in some places and not others, which is a default, not a rule; this is the rule.
 *
 * @param {any} me a User document
 */
export function visibleClause(me) {
  if (me.role === 'admin') return {};
  return { $or: [nameClause('chair', me.name), nameClause('attendees', me.name), { 'createdBy.id': me._id }] };
}

/**
 * The meeting behind an id, or 404 — and 404 rather than 403 for one this person may not read, so
 * the id of a meeting they are not on tells them nothing about whether it exists.
 *
 * @param {string} id @param {any} [me] the viewer; omitted only where the caller has already checked
 */
export async function findMeetingOr404(id, me) {
  if (!mongoose.isValidObjectId(id)) throw notFound('That meeting does not exist.');
  const m = await Meeting.findById(id);
  if (!m) throw notFound('That meeting does not exist.');
  if (me && !canRead(m, me)) throw notFound('That meeting does not exist.');
  return m;
}

/** The same rule as `visibleClause`, applied to a meeting already in hand. @param {any} m @param {any} me */
export function canRead(m, me) {
  if (me.role === 'admin') return true;
  if (sameName(m.chair, me.name)) return true;
  if ((m.attendees ?? []).some((a) => sameName(a, me.name))) return true;
  return Boolean(m.createdBy?.id && String(m.createdBy.id) === String(me._id));
}

/** `attendee=` filter: the name is in `attendees` (with or without a "(role)" suffix). @param {string} name */
export const attendeeClause = (name) => nameClause('attendees', name);

/** `mine=true`: meetings I chair or attend. @param {string} name */
export const mineClause = (name) => ({ $or: [nameClause('chair', name), nameClause('attendees', name)] });

/**
 * presence / preRead derived from the attendee list, keeping what is already known for people who stay.
 * @param {string[]} attendees
 * @param {{ presence?: Record<string, string>, preRead?: { name: string, opened: boolean }[] }} [existing]
 */
export function peopleDefaults(attendees, existing = {}) {
  const presence = {};
  for (const a of attendees) presence[a] = existing.presence?.[a] ?? 'tbd';
  const opened = new Map((existing.preRead ?? []).map((p) => [p.name, !!p.opened]));
  const preRead = attendees.map((a) => ({ name: a, opened: opened.get(a) ?? false }));
  return { presence, preRead };
}

/** Pads / trims agendaTimes to the agenda length with the web's default '10m'. @param {string[]} agenda @param {string[] | undefined} times */
export const alignAgendaTimes = (agenda, times) => agenda.map((_, i) => times?.[i] || '10m');

/**
 * The same for the per-item notes, which default to empty: a note is optional, and an agenda item
 * added without one must not borrow the note of whatever used to sit at that position.
 * @param {string[]} agenda @param {string[] | undefined} notes
 */
export const alignAgendaNotes = (agenda, notes) => agenda.map((_, i) => notes?.[i] ?? '');

/**
 * Normalises an incoming external list; entries whose name is already on the meeting keep their RSVP unless the
 * request sets one.
 * @param {any[]} incoming @param {any[]} [existing]
 */
function mergeExternal(incoming, existing = []) {
  return incoming.map((e) => {
    const prev = existing.find((x) => sameName(x.name, e.name));
    const rsvp = e.rsvp ?? prev?.rsvp ?? 'pending';
    return {
      name: e.name,
      email: e.email ?? prev?.email ?? '',
      rsvp,
      respondedAt: e.respondedAt !== undefined ? e.respondedAt : rsvp === prev?.rsvp ? (prev?.respondedAt ?? null) : null,
      respondedNote: e.respondedNote ?? (rsvp === prev?.rsvp ? (prev?.respondedNote ?? '') : ''),
    };
  });
}

/**
 * Creates a meeting with the web's saveNewMeeting() defaults.
 * @param {Record<string, any>} input validated body
 * @param {any} me
 */
export async function createMeeting(input, me) {
  const attendees = input.attendees?.length ? input.attendees : [me.name];
  const agenda = input.agenda?.length ? input.agenda : ['Discussion'];
  const m = await Meeting.create({
    type: input.type,
    title: input.title,
    date: input.date,
    time: input.time,
    dur: input.dur ?? '1h',
    status: input.status ?? 'upcoming',
    chair: input.chair ?? me.name,
    minuteTaker: input.minuteTaker ?? '',
    loc: input.loc ?? 'TBD',
    vlink: input.vlink ?? '',
    mode: input.mode ?? '📍 In-person',
    attendees,
    external: mergeExternal(input.external ?? []),
    agenda,
    agendaTimes: alignAgendaTimes(agenda, input.agendaTimes),
    agendaNotes: alignAgendaNotes(agenda, input.agendaNotes),
    subBadge: input.subBadge ?? '',
    cancelReason: input.status === 'cancelled' ? (input.cancelReason ?? '') : '',
    parkingLot: input.parkingLot ?? [],
    contributions: input.contributions ?? [],
    carriedOver: input.carriedOver ?? [],
    polls: input.polls ?? [],
    contextCard: input.contextCard ?? null,
    clientCode: input.clientCode ?? '',
    clientName: input.clientName ?? '',
    minutes: {},
    ...peopleDefaults(attendees),
    createdBy: { id: me._id, name: me.name },
  });
  await notifyInvited(m, attendees, me);
  return m;
}

/**
 * Tells the people put on a meeting that they are on it.
 *
 * Being added to someone else's meeting is not something you go looking for, so until this was sent
 * the only way to find out was to open My Meetings and notice a new row. The organiser is left out —
 * they already know — and so is anybody whose name is not an account, which an external guest's is
 * not.
 *
 * @param {any} m @param {string[]} names @param {any} me @param {boolean} [added] worded for an edit
 */
async function notifyInvited(m, names, me, added = false) {
  const others = names.filter((n) => !sameName(n, me.name));
  if (!others.length) return 0;
  const when = `${m.date} at ${m.time}`;
  return notify({
    userNames: others,
    type: 'meeting',
    icon: '📅',
    text: added
      ? html`<strong>${me.name}</strong> added you to <em>${m.title}</em> — ${when}.`
      : html`<strong>${me.name}</strong> has put you on <em>${m.title}</em> — ${when}. It is now in your meetings.`,
  });
}

export const MEETING_CHANGE_FIELDS = ['title', 'type', 'date', 'time', 'dur', 'chair', 'minuteTaker', 'loc', 'vlink', 'mode', 'attendees', 'external', 'agenda', 'agendaTimes', 'agendaNotes', 'subBadge', 'clientCode', 'clientName'];
/** @param {any} m */
export const meetingSnapshot = (m) => ({
  title: m.title,
  type: m.type,
  date: m.date,
  time: m.time,
  dur: m.dur,
  chair: m.chair,
  minuteTaker: m.minuteTaker,
  loc: m.loc,
  vlink: m.vlink,
  mode: m.mode,
  attendees: [...m.attendees],
  external: m.external.map((e) => e.name),
  agenda: [...m.agenda],
  agendaTimes: [...m.agendaTimes],
  agendaNotes: [...(m.agendaNotes ?? [])],
  subBadge: m.subBadge,
  clientCode: m.clientCode,
  clientName: m.clientName,
});

/**
 * Applies a partial update. Attendee changes re-derive presence / preRead (keeping known values), agenda changes
 * re-align agendaTimes, a title change is pushed to the meeting's action items and decisions.
 * @param {any} m @param {Record<string, any>} patch
 */
export async function patchMeeting(m, patch, me) {
  const before = meetingSnapshot(m);
  /** @type {string[]} */
  let newlyInvited = [];
  for (const f of ['title', 'type', 'date', 'time', 'dur', 'chair', 'minuteTaker', 'loc', 'vlink', 'mode', 'subBadge', 'clientCode', 'clientName', 'parkingLot', 'contributions', 'carriedOver', 'polls', 'contextCard']) {
    if (patch[f] !== undefined) {
      m[f] = patch[f];
      if (['contributions', 'carriedOver', 'polls', 'contextCard'].includes(f)) m.markModified(f);
    }
  }
  if (patch.attendees !== undefined) {
    const attendees = patch.attendees.length ? patch.attendees : m.attendees;
    // Only the new names: everybody already on it was told when they were put on it.
    newlyInvited = attendees.filter((a) => !m.attendees.some((b) => sameName(a, b)));
    const { presence, preRead } = peopleDefaults(attendees, { presence: m.presence, preRead: m.preRead });
    m.attendees = attendees;
    m.presence = presence;
    m.markModified('presence');
    m.preRead = preRead;
  }
  if (patch.preRead !== undefined) m.preRead = patch.preRead;
  if (patch.external !== undefined) m.external = mergeExternal(patch.external, m.external);
  if (patch.agenda !== undefined || patch.agendaTimes !== undefined || patch.agendaNotes !== undefined) {
    const agenda = patch.agenda ?? m.agenda;
    m.agendaTimes = alignAgendaTimes(agenda, patch.agendaTimes ?? m.agendaTimes);
    m.agendaNotes = alignAgendaNotes(agenda, patch.agendaNotes ?? m.agendaNotes);
    m.agenda = agenda;
  }
  await m.save();
  if (me && newlyInvited.length) await notifyInvited(m, newlyInvited, me, true);
  if (before.title !== m.title) {
    await Promise.all([
      ActionItem.updateMany({ meetingId: m._id }, { $set: { meetingTitle: m.title } }),
      Decision.updateMany({ meetingId: m._id }, { $set: { meetingTitle: m.title } }),
    ]);
  }
  return before;
}

/** Action items of several meetings, grouped by meeting id. @param {any[]} meetingIds */
export async function actionsByMeeting(meetingIds) {
  const docs = await ActionItem.find({ meetingId: { $in: meetingIds } }).sort({ createdAt: 1, _id: 1 });
  /** @type {Map<string, any[]>} */
  const map = new Map();
  for (const a of docs) {
    const k = a.meetingId.toString();
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(serializeAction(a));
  }
  return map;
}

/** The meeting with its action items embedded. @param {any} m */
export async function withActions(m) {
  const map = await actionsByMeeting([m._id]);
  return serializeMeeting(m, map.get(m._id.toString()) ?? []);
}

/** GET /api/meetings: runs the list query and embeds each meeting's actions. @param {import('../utils/listQuery.js').ListQuery} lq */
export async function listMeetings(lq) {
  const [docs, total] = await Promise.all([Meeting.find(lq.filter).sort(lq.sort).skip(lq.skip).limit(lq.limit), Meeting.countDocuments(lq.filter)]);
  const map = await actionsByMeeting(docs.map((d) => d._id));
  const items = docs.map((d) => pickFields(serializeMeeting(d, map.get(d._id.toString()) ?? []), lq.fields));
  return listResponse(items, total, lq);
}

/**
 * upcoming ↔ completed / cancelled, and restore. Cancelling stores the reason; restoring clears it.
 * @param {any} m @param {'upcoming' | 'completed' | 'cancelled'} status @param {string} [cancelReason]
 */
export async function setStatus(m, status, cancelReason) {
  if (m.status === status) throw conflict(`This meeting is already ${status}.`);
  const from = m.status;
  m.status = status;
  m.cancelReason = status === 'cancelled' ? (cancelReason ?? '') : '';
  await m.save();
  return from;
}

/**
 * The web's duplicateMeeting(): a new upcoming copy "(Copy)" one week from today, with minutes, actions,
 * transcript, AI summary and cancel reason cleared.
 * @param {any} m @param {any} me
 */
export function duplicateMeeting(m, me) {
  const src = m.toObject();
  delete src._id;
  delete src.createdAt;
  delete src.updatedAt;
  return Meeting.create({
    ...src,
    title: `${m.title} (Copy)`,
    status: 'upcoming',
    date: plusDays(7),
    minutes: {},
    cancelReason: '',
    transcript: [],
    aiSummary: null,
    minutesFinalised: false,
    minutesCirculatedAt: null,
    fromRequest: null,
    external: m.external.map((e) => ({ name: e.name, email: e.email, rsvp: 'pending', respondedAt: null, respondedNote: '' })),
    ...peopleDefaults([...m.attendees]),
    createdBy: { id: me._id, name: me.name },
  });
}

/** Deletes a meeting with its action items and decisions. @param {any} m */
export async function deleteMeetingCascade(m) {
  await Promise.all([ActionItem.deleteMany({ meetingId: m._id }), Decision.deleteMany({ meetingId: m._id })]);
  await m.deleteOne();
}

/** The stored attendee string for a name (exact first, then ignoring the "(role)" suffix), or 400. @param {any} m @param {string} name */
export function attendeeKey(m, name) {
  const key = m.attendees.find((a) => a === name) ?? m.attendees.find((a) => sameName(a, name));
  if (!key) throw badRequest(`${name} is not an attendee of this meeting.`, [{ field: 'name', message: 'Not an attendee.' }]);
  return key;
}

/** @param {any} m @param {string} name @param {string} status */
export async function setPresence(m, name, status) {
  const key = attendeeKey(m, name);
  const from = m.presence?.[key] ?? 'tbd';
  m.presence = { ...(m.presence ?? {}), [key]: status };
  m.markModified('presence');
  await m.save();
  return { name: key, from, to: status };
}

/** tbd → present → late → absent → tbd. @param {any} m @param {string} name */
export function cyclePresence(m, name) {
  const key = attendeeKey(m, name);
  const cur = m.presence?.[key] ?? 'tbd';
  return setPresence(m, key, PRESENCE[(PRESENCE.indexOf(cur) + 1) % PRESENCE.length]);
}

/** @param {any} m @param {number} index */
export function externalAt(m, index) {
  const e = m.external[index];
  if (!e) throw notFound('That external attendee does not exist.');
  return e;
}

/**
 * Updates one external attendee. A changed RSVP stamps respondedAt ('YYYY-MM-DDTHH:MM' like the web) and tells
 * the chair.
 * @param {any} m @param {number} index @param {{ email?: string, rsvp?: string, respondedNote?: string }} patch
 */
export async function patchExternal(m, index, patch) {
  const e = externalAt(m, index);
  const before = { email: e.email, rsvp: e.rsvp, respondedNote: e.respondedNote };
  if (patch.email !== undefined) e.email = patch.email;
  if (patch.respondedNote !== undefined) e.respondedNote = patch.respondedNote;
  const rsvpChanged = patch.rsvp !== undefined && patch.rsvp !== e.rsvp;
  if (rsvpChanged) {
    e.rsvp = patch.rsvp;
    e.respondedAt = new Date().toISOString().slice(0, 16);
  }
  await m.save();
  if (rsvpChanged && m.chair) {
    const respLabel = e.rsvp === 'accepted' ? 'accepted' : e.rsvp === 'declined' ? 'declined' : e.rsvp === 'tentative' ? 'tentatively accepted' : 'reset their response to';
    const icon = e.rsvp === 'accepted' ? '✓' : e.rsvp === 'declined' ? '✗' : '?';
    const note = e.respondedNote;
    await notify({
      userName: m.chair,
      type: 'meeting',
      icon,
      text: html`<strong>${e.name}</strong> has <strong>${respLabel}</strong> your invitation to <em>${m.title}</em>${note ? ` — "${short(note, 80)}"` : '.'}`,
    });
  }
  return { before, rsvpChanged, external: e };
}

/** Who the minutes go to (the web's DetailCirculateModal numbers). @param {any} m */
export function circulationSummary(m) {
  const withEmail = m.external.filter((e) => e.email).map((e) => e.name);
  const withoutEmail = m.external.filter((e) => !e.email).map((e) => e.name);
  return { total: m.attendees.length + withEmail.length, internal: m.attendees.length, externalWithEmail: withEmail, externalWithoutEmail: withoutEmail };
}

/**
 * Who the minutes can actually be emailed to.
 *
 * Internal attendees are stored as names — "N. Sharma (CFO)" — so the address has to come from
 * their account. The web used to guess it from the name, which produced a plausible address that
 * may belong to nobody; a guess is worse than a gap, because a gap is visible.
 *
 * External guests carry their own email on the meeting, which is the only place it exists.
 *
 * @param {any} m
 * @returns {Promise<{ to: { name: string, email: string, kind: 'internal'|'external' }[], noEmail: { name: string, kind: 'internal'|'external' }[] }>}
 */
export async function circulationRecipients(m) {
  const to = [];
  const noEmail = [];

  const names = [...new Set((m.attendees ?? []).filter(Boolean))];
  if (names.length) {
    const users = await User.find({ $or: names.map((n) => nameClause('name', n)) }).select('name email status');
    for (const n of names) {
      const u = users.find((x) => sameName(x.name, n));
      // An account that has been switched off should stop receiving the company's minutes.
      if (u?.email && u.status === 'active') to.push({ name: u.name, email: u.email, kind: 'internal' });
      else noEmail.push({ name: n, kind: 'internal' });
    }
  }

  for (const e of m.external ?? []) {
    if (e.email) to.push({ name: e.name, email: e.email, kind: 'external' });
    else noEmail.push({ name: e.name, kind: 'external' });
  }
  return { to, noEmail };
}

/**
 * Sends the minutes to a given list and nothing else — no stamp, no notifications.
 *
 * Behind the "send me a test" button: somebody circulating minutes to a customer wants to see what
 * lands before twenty people get it, and there is no other way to look at the real message.
 *
 * @param {any} m @param {any} me @param {{ name: string, email: string }[]} to
 */
export async function sendMinutesTo(m, me, to, { test = false } = {}) {
  const withActions = await actionsByMeeting([m._id]);
  const forEmail = { ...m.toObject(), _id: m._id, actions: withActions.get(m._id.toString()) ?? [] };
  const built = buildMinutesEmail(forEmail, me, { test });
  const { sent, failed } = await sendToEach({ to, subject: built.subject, html: built.html, text: built.text });
  return { emailEnabled: mailEnabled(), sent, failed, subject: built.subject };
}

/**
 * Emails the minutes, then records that it happened.
 *
 * The stamp is written only once something has actually gone out. Marking a meeting "circulated"
 * when every address failed is the kind of lie that is found out a week later, by which time
 * nobody can tell whether the minutes were sent or not.
 *
 * @param {any} m @param {any} me the person circulating
 */
export async function circulateMinutes(m, me) {
  const { to, noEmail } = await circulationRecipients(m);
  const withActions = await actionsByMeeting([m._id]);
  // A plain object, not a cloned document: assigning onto a Mongoose prototype runs its setters
  // without the internal state behind them, which throws. The email only needs the values.
  const forEmail = { ...m.toObject(), _id: m._id, actions: withActions.get(m._id.toString()) ?? [] };

  // Two versions of the same minutes: colleagues get a link into MyDiary, guests do not, because
  // a button to a system they cannot sign into is worse than no button.
  const sent = [];
  const failed = [];
  for (const external of [false, true]) {
    const group = to.filter((r) => (r.kind === 'external') === external);
    if (!group.length) continue;
    const built = buildMinutesEmail(forEmail, me, { external });
    const r = await sendToEach({ to: group, subject: built.subject, html: built.html, text: built.text });
    sent.push(...r.sent);
    failed.push(...r.failed);
  }

  if (sent.length) {
    m.minutesCirculatedAt = new Date();
    await m.save();
  }

  // Only the people it reached are told, and only about what happened.
  const reached = to.filter((r) => sent.includes(r.email) && r.kind === 'internal').map((r) => r.name);
  if (reached.length) {
    await notify({
      userNames: reached,
      type: 'minutes',
      icon: '📧',
      text: html`<strong>Minutes circulated:</strong> "${m.title}" — ${me?.name ?? 'somebody'} has emailed you the minutes.`,
    });
  }

  return {
    ...circulationSummary(m),
    emailEnabled: mailEnabled(),
    sent: to.filter((r) => sent.includes(r.email)).map((r) => ({ name: r.name, email: r.email, kind: r.kind })),
    failed: failed.map((f) => ({ ...f, name: to.find((r) => r.email === f.email)?.name ?? f.email })),
    noEmail,
    circulatedAt: m.minutesCirculatedAt,
  };
}

/** @param {any} m */
export function requireAiSummary(m) {
  if (!m.aiSummary) throw badRequest('Generate (or save) an AI summary first.');
  return m.aiSummary;
}

/** The web's applyAIActions(): one action item per aiSummary.actions entry, deadline "+N days" from today. @param {any} m @param {any} me */
export async function applyAiActions(m, me) {
  const ai = requireAiSummary(m);
  const created = [];
  for (const sa of ai.actions ?? []) {
    const match = /\+(\d+)/.exec(String(sa.deadline ?? ''));
    const days = match ? Number.parseInt(match[1], 10) : 7;
    created.push(await createAction(m, { desc: sa.desc, owner: sa.owner ?? '', ownerType: 'internal', deadline: plusDays(days), priority: sa.priority ?? 'medium', status: 'open' }, me, 'created from the AI summary'));
  }
  return created;
}

/** The web's logAllAIDecisions(): every aiSummary.decisions entry into the registry. @param {any} m @param {any} me */
export async function logAiDecisions(m, me) {
  const ai = requireAiSummary(m);
  const created = [];
  for (const d of ai.decisions ?? []) {
    created.push(await createDecision(m, { agendaIdx: 0, text: d.text, tags: ['approved'], department: 'From AI', decidedBy: m.chair }, me));
  }
  return created;
}
