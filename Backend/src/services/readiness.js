import { READINESS_SEED } from '../data/readiness.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { cleanName, todayStr } from './people.js';

/**
 * The takeoff checklist on a project: who may change what, and the changes themselves.
 *
 * Three roles, which the checklist derives from the project rather than from a field of its own:
 *   manage  — an admin, the project's owner, or whoever created it. Adds and removes departments
 *             and activities, and may assign anybody.
 *   assign  — the above, plus a department's in-charge, for that department's activities.
 *   status  — the above, plus the person responsible for an activity, for that activity alone.
 * Clearing the project for takeoff is an admin's alone.
 */

const same = (a, b) => cleanName(a ?? '').toLowerCase() === cleanName(b ?? '').toLowerCase();

/** @param {any} p @param {any} me */
export function canManage(p, me) {
  if (me.role === 'admin') return true;
  if (same(p.owner, me.name)) return true;
  return Boolean(p.createdBy?.id && String(p.createdBy.id) === String(me._id));
}

/** The in-charge of the department an activity sits under. @param {any} p @param {any} deptId @param {any} me */
export function isDeptLead(p, deptId, me) {
  const d = p.readiness?.depts?.id(deptId);
  return Boolean(d?.lead && same(d.lead, me.name));
}

/** @param {any} p @param {any} act @param {any} me */
export const canAssign = (p, act, me) => canManage(p, me) || isDeptLead(p, act.dept, me);

/** @param {any} p @param {any} act @param {any} me */
export const canSetStatus = (p, act, me) => canAssign(p, act, me) || (Boolean(act.owner) && same(act.owner, me.name));

/** Everything but reading needs one of the three; this is the one message they all share. */
const refuse = (what) => forbidden(`Only an admin or the project owner can ${what}.`);

/** @param {any} p */
const readiness = (p) => {
  if (!p.readiness) p.readiness = { depts: [], acts: [], cleared: { by: '', at: '' } };
  return p.readiness;
};

/** @param {any} p @param {string} id */
function deptOr404(p, id) {
  const d = readiness(p).depts.id(id);
  if (!d) throw notFound('That department is not on this checklist.');
  return d;
}

/** @param {any} p @param {string} id */
function actOr404(p, id) {
  const a = readiness(p).acts.id(id);
  if (!a) throw notFound('That activity is not on this checklist.');
  return a;
}

/**
 * A clearance only stands while every gate is still Ready. Reopening one withdraws it, which is the
 * point of the gate: the project cannot quietly go back to "cleared" with work outstanding.
 * @param {any} p @returns {boolean} whether a clearance was withdrawn
 */
export function reviewClearance(p) {
  const r = readiness(p);
  if (!r.cleared?.at) return false;
  const gates = r.acts.filter((a) => a.gate);
  if (gates.length && gates.every((a) => a.status === 'ready')) return false;
  r.cleared = { by: '', at: '' };
  return true;
}

/** Loads the Northstar checklist into a project that has none. @param {any} p @param {any} me */
export function loadSeed(p, me) {
  if (!canManage(p, me)) throw refuse('load the checklist');
  const r = readiness(p);
  if (r.depts.length || r.acts.length) {
    throw badRequest('This project already has a readiness checklist. Remove it first if you want to start again.');
  }
  for (const d of READINESS_SEED.departments) r.depts.push({ name: d.name, head: d.head, lead: '' });
  for (const a of READINESS_SEED.activities) {
    r.acts.push({
      dept: r.depts[a.dept]._id,
      title: a.title,
      evidence: a.evidence,
      gate: a.gate,
      week: a.week,
      remarks: a.remarks,
      owner: '',
      status: 'not-started',
    });
  }
  return { departments: r.depts.length, activities: r.acts.length };
}

/**
 * Copies another project's checklist: the departments and the activities, and nothing that was done
 * to them. Statuses, people and remarks start empty, because they belong to the other project.
 * @param {any} p @param {any} src @param {any} me
 */
export function copyFrom(p, src, me) {
  if (!canManage(p, me)) throw refuse('copy a checklist');
  const r = readiness(p);
  if (r.depts.length || r.acts.length) throw badRequest('This project already has a readiness checklist.');
  const from = src.readiness ?? { depts: [], acts: [] };
  if (!from.depts.length) throw badRequest('That project has no readiness checklist to copy.');
  const map = new Map();
  for (const d of from.depts) {
    r.depts.push({ name: d.name, head: d.head ?? '', lead: '' });
    map.set(String(d._id), r.depts[r.depts.length - 1]._id);
  }
  for (const a of from.acts) {
    r.acts.push({
      dept: map.get(String(a.dept)),
      title: a.title,
      evidence: a.evidence ?? '',
      gate: a.gate !== false,
      week: a.week ?? 1,
      remarks: '',
      owner: '',
      status: 'not-started',
    });
  }
  return { departments: r.depts.length, activities: r.acts.length };
}

/** @param {any} p @param {{ name: string, head?: string, lead?: string }} input @param {any} me */
export function addDept(p, input, me) {
  if (!canManage(p, me)) throw refuse('add a department');
  const r = readiness(p);
  if (r.depts.some((d) => same(d.name, input.name))) throw badRequest(`${input.name} is already on this checklist.`);
  r.depts.push({ name: input.name, head: input.head ?? '', lead: input.lead ?? '' });
  return r.depts[r.depts.length - 1];
}

/** @param {any} p @param {string} id @param {Record<string, any>} patch @param {any} me */
export function patchDept(p, id, patch, me) {
  const d = deptOr404(p, id);
  // The in-charge may name their own replacement; everything else about the department is managed.
  const onlyLead = Object.keys(patch).every((k) => k === 'lead');
  if (!canManage(p, me) && !(onlyLead && isDeptLead(p, d._id, me))) throw refuse('change a department');
  if (patch.name !== undefined) {
    if (readiness(p).depts.some((x) => !x._id.equals(d._id) && same(x.name, patch.name))) {
      throw badRequest(`${patch.name} is already on this checklist.`);
    }
    d.name = patch.name;
  }
  if (patch.head !== undefined) d.head = patch.head;
  if (patch.lead !== undefined) d.lead = patch.lead;
  return d;
}

/** @param {any} p @param {string} id @param {any} me */
export function removeDept(p, id, me) {
  if (!canManage(p, me)) throw refuse('remove a department');
  const d = deptOr404(p, id);
  const r = readiness(p);
  const gone = r.acts.filter((a) => a.dept.equals(d._id)).length;
  r.acts = r.acts.filter((a) => !a.dept.equals(d._id));
  r.depts.pull(d._id);
  return { name: d.name, activities: gone };
}

/** @param {any} p @param {Record<string, any>} input @param {any} me */
export function addAct(p, input, me) {
  if (!canManage(p, me)) throw refuse('add an activity');
  const d = deptOr404(p, input.dept);
  const r = readiness(p);
  r.acts.push({
    dept: d._id,
    title: input.title,
    evidence: input.evidence ?? '',
    gate: input.gate !== false,
    week: input.week ?? 1,
    owner: input.owner ?? '',
    remarks: input.remarks ?? '',
    status: 'not-started',
  });
  return r.acts[r.acts.length - 1];
}

/**
 * Changes one activity. What may be changed depends on who is asking, which is why this is one
 * call rather than three: the screen shows the same form to everyone and disables the rest.
 * @param {any} p @param {string} id @param {Record<string, any>} patch @param {any} me
 */
export function patchAct(p, id, patch, me) {
  const a = actOr404(p, id);
  const manage = canManage(p, me);
  const assign = canAssign(p, a, me);
  const status = canSetStatus(p, a, me);

  const touchesDetail = ['title', 'evidence', 'gate', 'week', 'dept'].some((k) => patch[k] !== undefined);
  if (touchesDetail && !manage) throw refuse('change what an activity is');
  if (patch.owner !== undefined && !assign) throw forbidden('Only an admin, the project owner or the department in-charge can say who is responsible.');
  if (patch.status !== undefined && !status) throw forbidden('Only the person responsible, their department in-charge, the project owner or an admin can move this activity.');
  if (patch.remarks !== undefined && !status) throw forbidden('Only the person responsible, their department in-charge, the project owner or an admin can add remarks.');

  if (patch.dept !== undefined) a.dept = deptOr404(p, patch.dept)._id;
  if (patch.title !== undefined) a.title = patch.title;
  if (patch.evidence !== undefined) a.evidence = patch.evidence;
  if (patch.gate !== undefined) a.gate = patch.gate;
  if (patch.week !== undefined) a.week = patch.week;
  if (patch.owner !== undefined) a.owner = patch.owner;
  if (patch.remarks !== undefined) a.remarks = patch.remarks;
  if (patch.status !== undefined && patch.status !== a.status) {
    // Nothing can be started, let alone finished, before somebody is responsible for it.
    if (!a.owner) throw badRequest('Give this activity a responsible person before moving it.');
    a.status = patch.status;
    if (patch.status === 'ready') { a.doneAt = todayStr(); a.doneBy = me.name; }
    else { a.doneAt = ''; a.doneBy = ''; }
  }
  return a;
}

/** @param {any} p @param {string} id @param {any} me */
export function removeAct(p, id, me) {
  if (!canManage(p, me)) throw refuse('delete an activity');
  const a = actOr404(p, id);
  const title = a.title;
  readiness(p).acts.pull(a._id);
  return { title };
}

/** @param {any} p @param {any} me */
export function clearForTakeoff(p, me) {
  if (me.role !== 'admin') throw forbidden('Only an admin can clear a project for takeoff.');
  const r = readiness(p);
  const gates = r.acts.filter((a) => a.gate);
  if (!gates.length) throw badRequest('There are no takeoff gates on this checklist yet.');
  const waiting = gates.filter((a) => a.status !== 'ready');
  if (waiting.length) {
    throw badRequest(`${waiting.length} takeoff gate${waiting.length === 1 ? ' is' : 's are'} still not Ready.`);
  }
  r.cleared = { by: me.name, at: todayStr() };
  return r.cleared;
}

/** @param {any} p @param {any} me */
export function withdrawClearance(p, me) {
  if (me.role !== 'admin') throw forbidden('Only an admin can withdraw a takeoff clearance.');
  const r = readiness(p);
  if (!r.cleared?.at) throw badRequest('This project is not cleared for takeoff.');
  r.cleared = { by: '', at: '' };
}
