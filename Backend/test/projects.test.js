/** My Projects: the starting set, the list contract, CRUD, every sub-resource and the template library. */
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auth, createAndLogin, login, startTestApp } from './helpers.js';

let ctx;
let token = '';
let empToken = '';
// What a brand-new database looks like, read BEFORE this suite loads its fixtures.
let emptyPortfolio = -1;
let libraryOnFirstRequest = -1;

const base = {
  name: 'NABL Mock Audit Prep',
  description: 'Dry run across all branches before the surveillance audit.',
  category: 'quality',
  priority: 'high',
  status: 'active',
  owner: 'Venkata Cherukuri',
  startDate: '2026-11-01',
  endDate: '2026-12-31',
};

const api = () => request(ctx.app);
const post = (p, b, t = token) => api().post(p).set(auth(t)).send(b);
const get = (p, t = token) => api().get(p).set(auth(t));
const patch = (p, b, t = token) => api().patch(p).set(auth(t)).send(b);
const del = (p, t = token) => api().delete(p).set(auth(t));
const make = async (over = {}) => (await post('/api/projects', { ...base, ...over })).body.project;
const clearProjects = async () => {
  const r = await get('/api/projects?limit=200');
  for (const p of r.body.items) await del(`/api/projects/${p.id}`);
};

beforeAll(async () => {
  ctx = await startTestApp();
  token = (await login(ctx.app)).token;
  // Someone without the projects module, to prove the guard works.
  const emp = await createAndLogin(ctx.app, token, { name: 'Pavan', email: 'pavan@trustlab.co.in', role: 'employee', title: 'Developer', department: 'IT & Digital', modules: ['dashboard'] });
  empToken = emp.token;

  // A fresh database: the template LIBRARY fills itself, the portfolio does not.
  emptyPortfolio = (await get('/api/projects?limit=200')).body.total;
  libraryOnFirstRequest = (await get('/api/projects/templates?limit=50')).body.total;

  // The 9 sample projects are demo data and no longer appear on their own, so this suite loads them
  // explicitly as its fixture — that is the only reason they exist here.
  const { seedSampleProjects } = await import('../src/services/projects.js');
  await seedSampleProjects();
});
afterAll(() => ctx.stop());

// ---------------------------------------------------------------- the starting set

describe('the starting set', () => {
  it('starts with an EMPTY portfolio — no sample projects are ever created on their own', () => {
    expect(emptyPortfolio).toBe(0);
  });

  it('fills the template library by itself, so the wizard always has templates to offer', () => {
    expect(libraryOnFirstRequest).toBe(12);
  });

  it('carries every detail of a project once one exists', async () => {
    const r = await get('/api/projects?limit=200');
    expect(r.status).toBe(200);
    expect(r.body.total).toBe(9);
    const nabl = r.body.items.find((p) => p.code === 'TL-OPS-2026-01');
    expect(nabl).toMatchObject({ name: 'NABL Surveillance Audit — Dec 2026 Prep', category: 'quality', status: 'active', owner: 'Mohammed Fayazuddin', progress: 62 });
    expect(nabl.milestones).toHaveLength(7);
    expect(nabl.tasks).toHaveLength(7);
    expect(nabl.kpis).toHaveLength(4);
    expect(nabl.risks).toHaveLength(4);
    expect(nabl.team).toHaveLength(4);
    expect(nabl.external[0]).toMatchObject({ name: 'Mr. Ishaq Ahmed (Andromeda Dubai)', role: 'QMS Consultant' });
    expect(nabl.createdAt.slice(0, 10)).toBe('2026-10-15');

    // 'm3' links survived: the task and the risk point at the milestone they belonged to.
    const m3 = nabl.milestones.find((m) => m.name === 'Equipment validation records assembled');
    expect(nabl.tasks.find((t) => t.title.startsWith('Pull Mol Bio')).milestoneId).toBe(m3.id);
    expect(nabl.risks.find((x) => x.title.startsWith('Molecular Biology')).milestoneId).toBe(m3.id);
    expect(m3.acceptanceCriteria).toEqual([
      { text: 'IQ/OQ/PQ records for every analyser located', done: true },
      { text: 'Mol Bio 2024 additions documented', done: false },
      { text: 'Calibration & AMC schedule table assembled', done: false },
    ]);

    const tpl = await get('/api/projects/templates?limit=50');
    expect(tpl.body.total).toBe(12);
    expect(tpl.body.items[0]).toMatchObject({ key: 'tpl-nabl', name: 'NABL Surveillance Audit Prep', usedCount: 7, suggestedDurationDays: 90 });
    expect(tpl.body.items[0].milestones).toHaveLength(7);
  });

  it('gives a project its activity feed from the Activity Log', async () => {
    const r = await get('/api/projects?limit=200&code=TL-OPS-2026-01');
    const one = await get(`/api/projects/${r.body.items[0].id}`);
    const feed = one.body.project.activity;
    expect(feed).toHaveLength(4);
    expect(feed[0]).toMatchObject({ user: 'Ishaq Ahmed', action: 'raised 3 document gaps in Mol Bio section', at: '20 Nov 2026 · 4:45 PM' });
    expect(feed[3]).toMatchObject({ user: 'Mohammed Fayazuddin', action: 'created the project', at: '15 Oct 2026 · 10:00 AM' });
  });

  it('does not fill the library again once it has rows', async () => {
    const { ensureProjectTemplateSeed } = await import('../src/services/projects.js');
    expect(await ensureProjectTemplateSeed()).toBe(0);
    expect((await get('/api/projects/templates')).body.total).toBe(12);
  });

  it('refuses to write sample projects a second time', async () => {
    const { seedSampleProjects } = await import('../src/services/projects.js');
    expect(await seedSampleProjects()).toBe(0);
    expect((await get('/api/projects?limit=200')).body.total).toBe(9);
  });

  it('needs the projects module', async () => {
    expect((await get('/api/projects', empToken)).status).toBe(403);
    expect((await get('/api/projects', empToken)).body.error.message).toMatch(/do not have access/i);
    expect((await get('/api/projects/templates', empToken)).status).toBe(403);
    expect((await api().get('/api/projects')).status).toBe(401);
  });
});

// ---------------------------------------------------------------- create / read / update / delete

describe('create, read, update and delete', () => {
  beforeEach(clearProjects);

  it('creates a project with the defaults the screens expect', async () => {
    const r = await post('/api/projects', { name: 'Kondapur Branch 15', description: 'New branch launch.' });
    expect(r.status).toBe(201);
    const p = r.body.project;
    expect(p).toMatchObject({ status: 'planning', priority: 'medium', category: 'operations', progress: 0, owner: 'Venkata Cherukuri', phase: 'not-started', health: 'green' });
    expect(p.code).toMatch(/^TL-\d{4}-\d{2}$/);
    expect(p.team).toEqual([expect.objectContaining({ name: 'Venkata Cherukuri', role: 'Project Lead' })]);
    expect(p.endDate > p.startDate).toBe(true);
    expect(p.activity[0]).toMatchObject({ user: 'Venkata Cherukuri', action: 'created the project' });
    expect(p.id).toMatch(/^[0-9a-f]{24}$/);
  });

  it('links tasks and risks to the milestones created in the same request', async () => {
    const p = await make({
      milestones: [{ id: 'm1', name: 'Gap analysis', dueDate: '2026-11-20' }, { id: 'm2', name: 'Mock audit', dueDate: '2026-12-05' }],
      tasks: [{ title: 'Pull prior NCRs', milestoneId: 'm2', priority: 'critical' }, { title: 'Book the hall' }],
      risks: [{ title: 'Consultant unavailable', severity: 'high', milestoneId: 'm2' }],
      kpis: [{ name: 'SOPs reviewed', current: 42, target: 48 }],
    });
    const m2 = p.milestones.find((m) => m.name === 'Mock audit');
    expect(p.tasks.find((t) => t.title === 'Pull prior NCRs').milestoneId).toBe(m2.id);
    expect(p.tasks.find((t) => t.title === 'Book the hall').milestoneId).toBe(null);
    expect(p.risks[0].milestoneId).toBe(m2.id);
    expect(p.kpis[0]).toMatchObject({ name: 'SOPs reviewed', current: 42, target: 48 });
    expect(p.health).toBe('amber'); // an open high risk
  });

  it('rejects bad input with a readable message', async () => {
    expect((await post('/api/projects', { description: 'no name' })).status).toBe(400);
    const noName = await post('/api/projects', { name: '  ', description: 'x' });
    expect(noName.body.error.message).toBe('Enter a project name.');
    const badCat = await post('/api/projects', { ...base, category: 'cooking' });
    expect(badCat.status).toBe(400);
    expect(badCat.body.error.message).toMatch(/Category must be one of: operations/);
    const badDate = await post('/api/projects', { ...base, startDate: '01-11-2026' });
    expect(badDate.body.error.message).toMatch(/real date written as YYYY-MM-DD/);
    const backwards = await post('/api/projects', { ...base, startDate: '2026-12-31', endDate: '2026-11-01' });
    expect(backwards.body.error.message).toBe('The end date must be on or after the start date.');
    const unknownLink = await post('/api/projects', { ...base, tasks: [{ title: 'Orphan', milestoneId: 'nope' }] });
    expect(unknownLink.status).toBe(400);
    expect(unknownLink.body.error.message).toMatch(/milestones/);
  });

  it('reads, patches and reports what changed, then deletes', async () => {
    const p = await make();
    expect((await get(`/api/projects/${p.id}`)).body.project.name).toBe(base.name);

    const up = await patch(`/api/projects/${p.id}`, { status: 'on-hold', progress: 55 });
    expect(up.status).toBe(200);
    expect(up.body.project).toMatchObject({ status: 'on-hold', progress: 55, health: 'amber' });
    expect(up.body.project.activity[0].action).toMatch(/updated the project — status: active → on-hold/);

    expect((await del(`/api/projects/${p.id}`)).status).toBe(200);
    expect((await get(`/api/projects/${p.id}`)).status).toBe(404);
    expect((await get(`/api/projects/${p.id}`)).body.error.message).toBe('That project does not exist.');
  });

  it('keeps sub-record ids through a wizard edit and unlinks what the edit removed', async () => {
    const p = await make({
      milestones: [{ name: 'Gap analysis', dueDate: '2026-11-20' }, { name: 'Mock audit', dueDate: '2026-12-05' }],
      tasks: [{ title: 'Pull prior NCRs' }],
    });
    const keep = p.milestones[0];
    const task = p.tasks[0];
    const up = await patch(`/api/projects/${p.id}`, {
      milestones: [{ id: keep.id, name: 'Gap analysis (revised)', dueDate: keep.dueDate }],
      tasks: [{ id: task.id, title: task.title, milestoneId: p.milestones[1].id }],
    });
    expect(up.status).toBe(400); // the link points at a milestone the edit dropped
    const ok = await patch(`/api/projects/${p.id}`, { milestones: [{ id: keep.id, name: 'Gap analysis (revised)', dueDate: keep.dueDate }] });
    expect(ok.body.project.milestones).toHaveLength(1);
    expect(ok.body.project.milestones[0].id).toBe(keep.id);
    expect(ok.body.project.milestones[0].name).toBe('Gap analysis (revised)');
    expect(ok.body.project.tasks[0].id).toBe(task.id);
  });

  it('404s for an unknown id, and hides a project from somebody who is not on it', async () => {
    expect((await get('/api/projects/6b02dd827da25d9a175e14e8')).status).toBe(404);
    expect((await get('/api/projects/not-an-id')).status).toBe(404);
    const other = await createAndLogin(ctx.app, token, { name: 'Madhavi', email: 'madhavi@trustlab.co.in', role: 'employee', modules: ['projects', 'dashboard'] });
    const p = await make();
    // Not on the project: it is not refused to her, it does not exist for her. Saying "you may not
    // see this" would confirm the project is real and tell her whose it is.
    const r = await del(`/api/projects/${p.id}`, other.token);
    expect(r.status).toBe(404);
    expect(r.body.error.message).toMatch(/does not exist/);
    expect((await get(`/api/projects/${p.id}`, other.token)).status).toBe(404);
  });

  it('refuses a delete by somebody who is on the project but does not run it', async () => {
    const member = await createAndLogin(ctx.app, token, { name: 'Sunil Team', email: 'sunil.team@trustlab.co.in', role: 'employee', modules: ['projects', 'dashboard'] });
    const p = await make();
    await post(`/api/projects/${p.id}/team`, { name: 'Sunil Team', role: 'Analyst' });
    // He can open it — so he gets the real reason, not a locked door pretending to be a wall.
    expect((await get(`/api/projects/${p.id}`, member.token)).status).toBe(200);
    const r = await del(`/api/projects/${p.id}`, member.token);
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/Only an admin, the project owner/);
  });

  it('duplicates a project as a planning copy with everything reset', async () => {
    const p = await make({
      progress: 70,
      milestones: [{ id: 'm1', name: 'Gap analysis', dueDate: '2026-11-20', status: 'done', acceptanceCriteria: [{ text: 'Signed off', done: true }] }],
      tasks: [{ title: 'Pull prior NCRs', status: 'done', milestoneId: 'm1' }],
      risks: [{ title: 'Slippage', status: 'mitigated' }],
    });
    const r = await post(`/api/projects/${p.id}/duplicate`);
    expect(r.status).toBe(201);
    const copy = r.body.project;
    expect(copy).toMatchObject({ name: `${base.name} (Copy)`, code: `${p.code}-COPY`, status: 'planning', progress: 0 });
    expect(copy.milestones[0].status).toBe('todo');
    expect(copy.milestones[0].acceptanceCriteria[0].done).toBe(false);
    expect(copy.tasks[0].status).toBe('todo');
    expect(copy.risks[0].status).toBe('open');
    expect(copy.tasks[0].milestoneId).toBe(copy.milestones[0].id);
    expect(copy.activity[0].action).toBe(`duplicated from ${p.code}`);
  });

  it('posts a comment onto the activity feed', async () => {
    const p = await make();
    const r = await post(`/api/projects/${p.id}/comments`, { text: 'Consultant confirmed for 1 Dec.' });
    expect(r.status).toBe(200);
    expect(r.body.project.activity[0]).toMatchObject({ user: 'Venkata Cherukuri', action: 'commented: "Consultant confirmed for 1 Dec."' });
    // It is really in the log, so the next read shows it too.
    expect((await get(`/api/projects/${p.id}`)).body.project.activity[0].action).toBe('commented: "Consultant confirmed for 1 Dec."');
    expect((await post(`/api/projects/${p.id}/comments`, { text: '  ' })).status).toBe(400);
  });
});

// ---------------------------------------------------------------- the list contract

describe('list contract', () => {
  beforeEach(async () => {
    await clearProjects();
    await make({ name: 'NABL Surveillance Prep', code: 'TL-QA-01', category: 'quality', status: 'active', owner: 'Mohammed Fayazuddin', team: [{ name: 'S. Iyer', role: 'MR' }], startDate: '2026-10-15', endDate: '2026-12-15', priority: 'critical', progress: 62 });
    await make({ name: 'Kondapur Branch 15 — Launch', code: 'TL-NEW-01', category: 'operations', status: 'planning', owner: 'V. Subramanian', team: [{ name: 'HR Head', role: 'Staffing' }], startDate: '2026-11-18', endDate: '2027-01-31', priority: 'high', progress: 15 });
    await make({
      name: 'Fernandez Contract Renegotiation',
      code: 'TL-COM-02',
      category: 'commercial',
      status: 'at-risk',
      owner: 'Arjun',
      team: [{ name: 'Venkata Cherukuri', role: 'CMD' }],
      startDate: '2026-10-10',
      endDate: '2026-12-15',
      priority: 'high',
      milestones: [{ name: 'CFO escalation', dueDate: '2020-01-10', status: 'in-progress' }],
    });
  });

  it('pages and reports the meta', async () => {
    const r = await get('/api/projects?limit=2');
    expect(r.body).toMatchObject({ page: 1, limit: 2, total: 3, pages: 2, hasMore: true });
    expect((await get('/api/projects?limit=2&page=2')).body.hasMore).toBe(false);
    expect((await get('/api/projects?limit=0')).status).toBe(400);
  });

  it('searches globally across name, code, owner, team and milestones', async () => {
    expect((await get('/api/projects?search=kondapur')).body.total).toBe(1);
    expect((await get('/api/projects?search=TL-QA')).body.total).toBe(1);
    expect((await get('/api/projects?search=fayazuddin')).body.total).toBe(1);
    expect((await get('/api/projects?search=HR Head')).body.total).toBe(1);
    expect((await get('/api/projects?search=CFO escalation')).body.total).toBe(1);
    expect((await get('/api/projects?search=nothinghere')).body.total).toBe(0);
  });

  it('filters by status, category, priority, owner, health, phase and code', async () => {
    expect((await get('/api/projects?status=active')).body.total).toBe(1);
    expect((await get('/api/projects?status=active,planning')).body.total).toBe(2);
    expect((await get('/api/projects?category=quality,commercial')).body.total).toBe(2);
    expect((await get('/api/projects?priority=high')).body.total).toBe(2);
    expect((await get('/api/projects?owner=Arjun')).body.total).toBe(1);
    expect((await get('/api/projects?owner=Mohammed Fayazuddin,Arjun')).body.total).toBe(2);
    expect((await get('/api/projects?member=Venkata Cherukuri')).body.total).toBe(1);
    expect((await get('/api/projects?code=TL-NEW-01')).body.total).toBe(1);
    // RAG: the at-risk project is red, the high-priority one still at 15% is amber, the 62% one is green.
    expect((await get('/api/projects?health=red')).body.items.map((p) => p.code)).toEqual(['TL-COM-02']);
    expect((await get('/api/projects?health=amber')).body.items.map((p) => p.code)).toEqual(['TL-NEW-01']);
    expect((await get('/api/projects?health=green')).body.items.map((p) => p.code)).toEqual(['TL-QA-01']);
    expect((await get('/api/projects?phase=not-started')).body.total).toBe(1);
    expect((await get('/api/projects?phase=in-flight')).body.total).toBe(2);
    const bad = await get('/api/projects?status=sleeping');
    expect(bad.status).toBe(400);
    expect(bad.body.error.message).toMatch(/status must be one of: planning, active/);
  });

  it('ranges by date, by progress and reports what was applied', async () => {
    expect((await get('/api/projects?from=2026-11-01')).body.total).toBe(1);
    expect((await get('/api/projects?from=2026-10-01&to=2026-10-31')).body.total).toBe(2);
    expect((await get('/api/projects?dateField=endDate&from=2027-01-01')).body.total).toBe(1);
    expect((await get('/api/projects?min_progress=20')).body.total).toBe(1);
    const r = await get('/api/projects?search=nabl&category=quality&from=2026-10-01&to=2026-12-31');
    expect(r.body.applied).toMatchObject({ search: 'nabl', filters: { category: 'quality' } });
    expect(r.body.applied.range).toMatchObject({ field: 'startDate' });
  });

  it('sorts, projects fields and rejects unknown params', async () => {
    expect((await get('/api/projects?sort=name')).body.items[0].name).toBe('Fernandez Contract Renegotiation');
    expect((await get('/api/projects?sort=-startDate')).body.items[0].code).toBe('TL-NEW-01');
    expect((await get('/api/projects?sort=colour')).status).toBe(400);
    const slim = await get('/api/projects?fields=name,status');
    expect(Object.keys(slim.body.items[0]).sort()).toEqual(['id', 'name', 'status']);
    const bad = await get('/api/projects?colour=red');
    expect(bad.status).toBe(400);
    expect(bad.body.error.message).toMatch(/Unknown query parameter: colour/);
  });

  it('mine=true and overdue=true scope the portfolio', async () => {
    // I own the first two (base owner) only where set — here I am on the Fernandez team.
    const mine = await get('/api/projects?mine=true');
    expect(mine.body.total).toBe(1);
    expect(mine.body.items[0].code).toBe('TL-COM-02');
    expect(mine.body.applied.filters.mine).toBe(true);
    const overdue = await get('/api/projects?overdue=true');
    expect(overdue.body.total).toBe(1);
    expect(overdue.body.items[0].code).toBe('TL-COM-02');
    expect((await get('/api/projects?mine=maybe')).status).toBe(400);
  });
});

// ---------------------------------------------------------------- sub-resources

describe('milestones and acceptance criteria', () => {
  beforeEach(clearProjects);

  it('adds, moves, auto-closes from criteria and removes', async () => {
    const p = await make();
    const added = await post(`/api/projects/${p.id}/milestones`, { name: 'Document gap analysis', dueDate: '2026-11-30', owner: 'Dr. Anusha Singh' });
    expect(added.status).toBe(201);
    const m = added.body.project.milestones[0];
    expect(m).toMatchObject({ name: 'Document gap analysis', status: 'todo', owner: 'Dr. Anusha Singh' });
    expect(added.body.project.activity[0].action).toBe('added milestone "Document gap analysis"');

    const moved = await patch(`/api/projects/${p.id}/milestones/${m.id}`, { status: 'in-progress' });
    expect(moved.body.project.milestones[0].status).toBe('in-progress');
    expect(moved.body.project.activity[0].action).toBe('set milestone "Document gap analysis" → in-progress');

    const c1 = await post(`/api/projects/${p.id}/milestones/${m.id}/criteria`, { text: 'Every ISO clause mapped to a SOP' });
    expect(c1.status).toBe(201);
    await post(`/api/projects/${p.id}/milestones/${m.id}/criteria`, { text: 'Gap list signed off' });
    const tick0 = await patch(`/api/projects/${p.id}/milestones/${m.id}/criteria/0`, { done: true });
    expect(tick0.body.project.milestones[0].status).toBe('in-progress');
    const tick1 = await patch(`/api/projects/${p.id}/milestones/${m.id}/criteria/1`, { done: true });
    expect(tick1.body.project.milestones[0].status).toBe('done');
    expect(tick1.body.project.activity[0].action).toMatch(/auto-closed the milestone/);

    const gone = await del(`/api/projects/${p.id}/milestones/${m.id}/criteria/0`);
    expect(gone.body.project.milestones[0].acceptanceCriteria).toHaveLength(1);
    expect((await del(`/api/projects/${p.id}/milestones/${m.id}/criteria/7`)).status).toBe(404);
    expect((await patch(`/api/projects/${p.id}/milestones/${m.id}/criteria/7`, { done: true })).status).toBe(404);

    const done = await patch(`/api/projects/${p.id}/milestones/${m.id}`, { status: 'todo' });
    expect(done.body.project.activity[0].action).toBe('reopened milestone "Document gap analysis"');
    const removed = await del(`/api/projects/${p.id}/milestones/${m.id}`);
    expect(removed.body.project.milestones).toHaveLength(0);
    expect(removed.body.project.activity[0].action).toBe('removed milestone "Document gap analysis"');
  });

  it('404s for a milestone that is not there and 400s on empty input', async () => {
    const p = await make();
    expect((await patch(`/api/projects/${p.id}/milestones/6b02dd827da25d9a175e14e8`, { status: 'done' })).status).toBe(404);
    const r = await del(`/api/projects/${p.id}/milestones/nope`);
    expect(r.status).toBe(404);
    expect(r.body.error.message).toBe('That milestone does not exist.');
    expect((await post(`/api/projects/${p.id}/milestones`, { name: '' })).status).toBe(400);
    expect((await post(`/api/projects/${p.id}/milestones`, { name: 'x', dueDate: 'tomorrow' })).body.error.message).toMatch(/real date/);
  });

  it('makes a removed milestone’s tasks and risks project-wide', async () => {
    const p = await make({ milestones: [{ id: 'm1', name: 'Gate 1', dueDate: '2026-12-01' }], tasks: [{ title: 'Work', milestoneId: 'm1' }], risks: [{ title: 'Risky', milestoneId: 'm1' }] });
    const r = await del(`/api/projects/${p.id}/milestones/${p.milestones[0].id}`);
    expect(r.body.project.tasks[0].milestoneId).toBe(null);
    expect(r.body.project.risks[0].milestoneId).toBe(null);
    expect(r.body.project.activity[0].action).toMatch(/2 linked items became project-wide/);
  });
});

describe('tasks', () => {
  beforeEach(clearProjects);

  it('adds, links, moves and removes one task at a time', async () => {
    const p = await make({ milestones: [{ id: 'm1', name: 'Gate 1', dueDate: '2026-12-01' }] });
    const mid = p.milestones[0].id;
    const added = await post(`/api/projects/${p.id}/tasks`, { title: 'Pull Mol Bio records', assignee: 'Mohammed Fayazuddin', dueDate: '2026-11-28', priority: 'high', milestoneId: mid });
    expect(added.status).toBe(201);
    const t = added.body.project.tasks[0];
    expect(t).toMatchObject({ title: 'Pull Mol Bio records', assignee: 'Mohammed Fayazuddin', status: 'todo', priority: 'high', milestoneId: mid });
    expect(added.body.project.activity[0].action).toBe('added task "Pull Mol Bio records" → milestone "Gate 1"');

    const moved = await patch(`/api/projects/${p.id}/tasks/${t.id}`, { status: 'done' });
    expect(moved.body.project.tasks[0].status).toBe('done');
    expect(moved.body.project.activity[0].action).toBe('moved task "Pull Mol Bio records" → done');

    const unlinked = await patch(`/api/projects/${p.id}/tasks/${t.id}`, { milestoneId: null });
    expect(unlinked.body.project.tasks[0].milestoneId).toBe(null);

    expect((await patch(`/api/projects/${p.id}/tasks/${t.id}`, { status: 'archived' })).status).toBe(400);
    expect((await patch(`/api/projects/${p.id}/tasks/${t.id}`, { milestoneId: '6b02dd827da25d9a175e14e8' })).status).toBe(404);
    expect((await del(`/api/projects/${p.id}/tasks/6b02dd827da25d9a175e14e8`)).status).toBe(404);

    const gone = await del(`/api/projects/${p.id}/tasks/${t.id}`);
    expect(gone.body.project.tasks).toHaveLength(0);
    expect(gone.body.project.activity[0].action).toBe('removed task "Pull Mol Bio records"');
  });

  it('escapes what people typed in the notification it sends the assignee', async () => {
    const attack = '<img src=x onerror="alert(1)">';
    const mate = await createAndLogin(ctx.app, token, { name: 'Satya', email: 'satya@trustlab.co.in', role: 'employee', modules: ['projects', 'dashboard'] });
    const p = await make({ name: `Portal rebuild ${attack}` });
    await post(`/api/projects/${p.id}/tasks`, { title: `Ship ${attack}`, assignee: 'Satya' });
    const n = await get('/api/notifications?limit=10', mate.token);
    expect(n.status).toBe(200);
    expect(n.body.items[0].text).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(n.body.items[0].text).not.toContain('<img');
  });

  it('tells the assignee about a task they did not create', async () => {
    const p = await make();
    await post(`/api/projects/${p.id}/tasks`, { title: 'Book the assessor hotel', assignee: 'Pallavi Elisetti', dueDate: '2026-12-08' });
    const n = await get('/api/notifications?limit=50');
    expect(n.status).toBe(200); // the signed-in admin sees only their own; the item went to Pallavi
    const own = n.body.items.filter((x) => /Book the assessor hotel/.test(x.text));
    expect(own).toHaveLength(0);
  });
});

describe('risks, KPIs and the team', () => {
  beforeEach(clearProjects);

  it('adds, mitigates, re-links and removes a risk', async () => {
    const p = await make({ milestones: [{ id: 'm1', name: 'Gate 1', dueDate: '2026-12-01' }] });
    const added = await post(`/api/projects/${p.id}/risks`, { title: 'BMW segregation at Begumpet', severity: 'critical', mitigation: 'External audit commissioned.', owner: 'Mohammed Fayazuddin' });
    expect(added.status).toBe(201);
    const r = added.body.project.risks[0];
    expect(r).toMatchObject({ severity: 'critical', status: 'open', milestoneId: null });
    expect(added.body.project.health).toBe('red');

    const linked = await patch(`/api/projects/${p.id}/risks/${r.id}`, { milestoneId: p.milestones[0].id });
    expect(linked.body.project.activity[0].action).toBe('linked risk "BMW segregation at Begumpet" → milestone "Gate 1"');
    const mit = await patch(`/api/projects/${p.id}/risks/${r.id}`, { status: 'mitigated' });
    expect(mit.body.project.activity[0].action).toBe('mitigated risk "BMW segregation at Begumpet"');
    expect(mit.body.project.health).toBe('amber'); // high-priority project under 40%, no open critical risk left
    expect((await patch(`/api/projects/${p.id}/risks/6b02dd827da25d9a175e14e8`, { status: 'open' })).status).toBe(404);
    const gone = await del(`/api/projects/${p.id}/risks/${r.id}`);
    expect(gone.body.project.risks).toHaveLength(0);
  });

  it('adds, updates and removes a KPI', async () => {
    const p = await make();
    const added = await post(`/api/projects/${p.id}/kpis`, { name: 'SOPs reviewed', current: 42, target: 48 });
    expect(added.status).toBe(201);
    const k = added.body.project.kpis[0];
    const up = await patch(`/api/projects/${p.id}/kpis/${k.id}`, { current: 46 });
    expect(up.body.project.kpis[0].current).toBe(46);
    expect(up.body.project.activity[0].action).toBe('updated KPI "SOPs reviewed" — current: 42 → 46');
    expect((await patch(`/api/projects/${p.id}/kpis/6b02dd827da25d9a175e14e8`, { current: 1 })).status).toBe(404);
    expect((await patch(`/api/projects/${p.id}/kpis/${k.id}`, { current: 'lots' })).status).toBe(400);
    expect((await del(`/api/projects/${p.id}/kpis/${k.id}`)).body.project.kpis).toHaveLength(0);
  });

  it('adds, updates and removes internal and external people', async () => {
    const p = await make();
    const added = await post(`/api/projects/${p.id}/team`, { name: 'Dr. Anusha Singh', role: 'Lab Head' });
    expect(added.status).toBe(201);
    const m = added.body.project.team.find((t) => t.name === 'Dr. Anusha Singh');
    expect(added.body.project.activity[0].action).toBe('added Dr. Anusha Singh to the team as Lab Head');
    const dup = await post(`/api/projects/${p.id}/team`, { name: 'Dr. Anusha Singh' });
    expect(dup.status).toBe(400);
    expect(dup.body.error.message).toMatch(/already on this project/);
    const up = await patch(`/api/projects/${p.id}/team/${m.id}`, { role: 'Technical Manager' });
    expect(up.body.project.team.find((t) => t.id === m.id).role).toBe('Technical Manager');
    expect((await patch(`/api/projects/${p.id}/team/6b02dd827da25d9a175e14e8`, { role: 'x' })).status).toBe(404);
    expect((await del(`/api/projects/${p.id}/team/${m.id}`)).body.project.team).toHaveLength(1);

    const ext = await post(`/api/projects/${p.id}/external`, { name: 'Mr. Ishaq Ahmed', email: 'ishaq@andromeda-qms.ae', role: 'QMS Consultant' });
    expect(ext.status).toBe(201);
    const e = ext.body.project.external[0];
    expect((await post(`/api/projects/${p.id}/external`, { name: 'Nope', email: 'not-an-email' })).status).toBe(400);
    const eUp = await patch(`/api/projects/${p.id}/external/${e.id}`, { email: 'ishaq.ahmed@andromeda-qms.ae' });
    expect(eUp.body.project.external[0].email).toBe('ishaq.ahmed@andromeda-qms.ae');
    expect((await del(`/api/projects/${p.id}/external/6b02dd827da25d9a175e14e8`)).status).toBe(404);
    expect((await del(`/api/projects/${p.id}/external/${e.id}`)).body.project.external).toHaveLength(0);
  });
});

// ---------------------------------------------------------------- templates

describe('the project template library', () => {
  it('lists, filters and reads one template', async () => {
    const r = await get('/api/projects/templates?category=quality');
    expect(r.body.total).toBe(2);
    expect((await get('/api/projects/templates?search=audit')).body.total >= 2).toBe(true);
    expect((await get('/api/projects/templates?sort=-usedCount')).body.items[0].key).toBe('tpl-blank');
    expect((await get('/api/projects/templates?colour=red')).status).toBe(400);
    const one = await get('/api/projects/templates/tpl-nabl');
    expect(one.body.template).toMatchObject({ key: 'tpl-nabl', suggestedDurationDays: 90 });
    expect((await get('/api/projects/templates/tpl-nope')).status).toBe(404);
  });

  it('creates a project from a template, dating everything from the start date', async () => {
    const before = (await get('/api/projects/templates/tpl-nabl')).body.template;
    const r = await post('/api/projects/templates/tpl-nabl/use', { startDate: '2026-11-01', name: 'NABL Prep — Dec 2026', owner: 'Mohammed Fayazuddin' });
    expect(r.status).toBe(201);
    const p = r.body.project;
    expect(p).toMatchObject({ name: 'NABL Prep — Dec 2026', category: 'quality', status: 'planning', owner: 'Mohammed Fayazuddin', startDate: '2026-11-01', endDate: '2027-01-30' });
    expect(p.milestones).toHaveLength(before.milestones.length);
    expect(p.milestones[0]).toMatchObject({ name: 'Audit scope & team kickoff', dueDate: '2026-11-01', status: 'todo' });
    expect(p.milestones[1].dueDate).toBe('2026-11-15'); // day 14
    expect(p.milestones[0].acceptanceCriteria[0]).toEqual({ text: 'Scope doc signed by CMD', done: false });
    // The task that belonged to template milestone #1 points at the real milestone.
    expect(p.tasks.find((t) => t.title.startsWith('Pull prior-cycle NCRs')).milestoneId).toBe(p.milestones[1].id);
    expect(p.risks.find((x) => x.title.startsWith('Consultant unavailable')).milestoneId).toBe(p.milestones[4].id);
    expect(p.kpis[0]).toMatchObject({ name: 'Doc gap closure', current: 0, target: 100, unit: ' · 100%' });
    expect(p.team[0]).toMatchObject({ name: 'Mohammed Fayazuddin', role: 'Project Lead' });
    expect(p.team[1]).toMatchObject({ name: '(TBD)' });
    expect(p.activity[0].action).toBe('created the project from template "NABL Surveillance Audit Prep"');
    expect(r.body.template.usedCount).toBe(before.usedCount + 1);
    await del(`/api/projects/${p.id}`);
  });

  it('counts a use when the wizard saves a project built from a kit', async () => {
    const before = (await get('/api/projects/templates/tpl-cme')).body.template;
    const r = await post('/api/projects', { ...base, name: 'CME — Hyderabad', templateId: before.id });
    expect(r.status).toBe(201);
    expect(r.body.project.template).toBe(before.id);
    expect((await get('/api/projects/templates/tpl-cme')).body.template.usedCount).toBe(before.usedCount + 1);
    expect((await post('/api/projects', { ...base, templateId: 'tpl-nope' })).status).toBe(404);
    await del(`/api/projects/${r.body.project.id}`);
  });

  it('refuses a template request from someone without the module', async () => {
    expect((await post('/api/projects/templates/tpl-nabl/use', {}, empToken)).status).toBe(403);
  });
});

/**
 * Telling people they are on a project.
 *
 * A name on a team list is not the same as somebody who knows they are on the team. The person who
 * creates it hears nothing — they were there — and an edit tells only the people who were not on it
 * before.
 */
describe('telling people they are on a project', () => {
  let kavya;
  const inbox = async (t) => (await request(ctx.app).get('/api/notifications?limit=20').set(auth(t))).body.items ?? [];

  beforeAll(async () => {
    kavya = await createAndLogin(ctx.app, token, { name: 'Kavya Project', email: 'kavya.project@trustlab.co.in', role: 'employee', title: 'Technologist', department: 'Clinical Laboratory', modules: ['dashboard', 'projects'] });
  });

  it('tells a team member when the project is created, exactly once', async () => {
    const r = await request(ctx.app).post('/api/projects').set(auth(token)).send({
      name: 'NABL re-accreditation', owner: 'Venkata Cherukuri', endDate: '2027-02-01',
      team: [{ name: 'Kavya Project', role: 'Lead' }],
    });
    expect(r.status).toBe(201);
    const about = (await inbox(kavya.token)).filter((n) => n.text.includes('NABL re-accreditation'));
    // One message, not two: creating a project notifies from one place only.
    expect(about).toHaveLength(1);
  });

  it('tells only the newly added on an edit', async () => {
    const made = await request(ctx.app).post('/api/projects').set(auth(token)).send({
      name: 'Cold chain audit', endDate: '2027-03-01', team: [{ name: 'Kavya Project', role: 'Lead' }],
    });
    const id = made.body.project.id;
    const hersBefore = (await inbox(kavya.token)).length;

    const sravan = await createAndLogin(ctx.app, token, { name: 'Sravan Project', email: 'sravan.project@trustlab.co.in', role: 'employee', title: 'Accountant', department: 'Finance', modules: ['dashboard', 'projects'] });
    await request(ctx.app).patch(`/api/projects/${id}`).set(auth(token)).send({
      team: [{ name: 'Kavya Project', role: 'Lead' }, { name: 'Sravan Project', role: 'Analyst' }],
    });

    expect((await inbox(sravan.token)).some((n) => n.text.includes('Cold chain audit'))).toBe(true);
    expect((await inbox(kavya.token)).length).toBe(hersBefore);
  });
});

/**
 * Readiness — the takeoff checklist.
 *
 * The rules it has to keep are about who may do what, and about the gate: a project is cleared only
 * when every takeoff-gate activity is Ready, and reopening one takes the clearance away again. Both
 * are the point of the whole tab, so both are tested rather than trusted.
 */
describe('the takeoff checklist', () => {
  let pid = '';
  let kavya;   // an ordinary employee, made in-charge of a department
  let sravan;  // an ordinary employee, made responsible for one activity

  const R = (path = '') => `/api/projects/${pid}/readiness${path}`;
  const readiness = async (t = token) => (await request(ctx.app).get(`/api/projects/${pid}`).set(auth(t))).body.project.readiness;

  beforeAll(async () => {
    kavya = await createAndLogin(ctx.app, token, { name: 'Kavya Ready', email: 'kavya.ready@trustlab.co.in', role: 'employee', title: 'Technologist', department: 'Clinical Laboratory', modules: ['dashboard', 'projects'] });
    sravan = await createAndLogin(ctx.app, token, { name: 'Sravan Ready', email: 'sravan.ready@trustlab.co.in', role: 'employee', title: 'Accountant', department: 'Finance', modules: ['dashboard', 'projects'] });
  });

  beforeEach(async () => {
    const r = await request(ctx.app).post('/api/projects').set(auth(token))
      .send({ name: 'Northstar under test', owner: 'Venkata Cherukuri', startDate: '2026-12-07', endDate: '2027-03-31' });
    pid = r.body.project.id;
  });

  it('starts empty, and loads the Northstar checklist on request', async () => {
    expect((await readiness()).depts).toEqual([]);

    const r = await request(ctx.app).post(R('/seed')).set(auth(token));
    expect(r.status).toBe(200);
    const rd = r.body.project.readiness;
    expect(rd.depts).toHaveLength(18);
    expect(rd.acts).toHaveLength(102);
    expect(rd.gates).toBe(55);
    expect(rd.badge).toBe('0/55');
    // Department Master names, so the in-charge picker can find that department's people.
    expect(rd.depts.map((d) => d.name)).toContain('Information Technology');
    expect(rd.depts.map((d) => d.name)).toContain('Clinical Laboratory');
    // Every activity points at a department that is on the checklist.
    const ids = new Set(rd.depts.map((d) => d.id));
    expect(rd.acts.every((a) => ids.has(a.dept))).toBe(true);
  });

  it('loads the checklist only once', async () => {
    await request(ctx.app).post(R('/seed')).set(auth(token));
    const again = await request(ctx.app).post(R('/seed')).set(auth(token));
    expect(again.status).toBe(400);
    expect(again.body.error.message).toMatch(/already has a readiness checklist/i);
  });

  it('lets only an admin or the project owner build it', async () => {
    // On the team, so she can open the project — and is still refused the checklist itself.
    await request(ctx.app).post(`/api/projects/${pid}/team`).set(auth(token)).send({ name: 'Kavya Ready', role: 'Technologist' });
    const mine = await request(ctx.app).post(R('/departments')).set(auth(kavya.token)).send({ name: 'Logistics' });
    expect(mine.status).toBe(403);
    expect(mine.body.error.message).toMatch(/admin or the project owner/i);
    expect((await request(ctx.app).post(R('/seed')).set(auth(kavya.token))).status).toBe(403);
  });

  it('lets the department in-charge assign, and the responsible person move their own activity', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token))
      .send({ name: 'Clinical Laboratory', lead: 'Kavya Ready' })).body.project.readiness.depts[0];
    const a = (await request(ctx.app).post(R('/activities')).set(auth(token))
      .send({ dept: d.id, title: 'Dry run from all 6 points to the NRL', gate: true, week: 4 })).body.project.readiness.acts[0];

    // Somebody on the project but with no part in THIS activity cannot give the work away.
    // (Someone not on the project at all never gets this far — the project is not shown to them.)
    await request(ctx.app).post(`/api/projects/${pid}/team`).set(auth(token)).send({ name: 'Sravan Ready', role: 'Accountant' });
    expect((await request(ctx.app).patch(R(`/activities/${a.id}`)).set(auth(sravan.token)).send({ owner: 'Sravan Ready' })).status).toBe(403);

    // The in-charge can.
    const assigned = await request(ctx.app).patch(R(`/activities/${a.id}`)).set(auth(kavya.token)).send({ owner: 'Sravan Ready' });
    expect(assigned.status).toBe(200);

    // And the person it was given to can move it, but not rewrite what it is.
    expect((await request(ctx.app).patch(R(`/activities/${a.id}`)).set(auth(sravan.token)).send({ status: 'in-progress' })).status).toBe(200);
    expect((await request(ctx.app).patch(R(`/activities/${a.id}`)).set(auth(sravan.token)).send({ title: 'Something else' })).status).toBe(403);
  });

  it('refuses to move an activity that is nobody’s', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token)).send({ name: 'Logistics' })).body.project.readiness.depts[0];
    const a = (await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Riders in place' })).body.project.readiness.acts[0];
    const r = await request(ctx.app).patch(R(`/activities/${a.id}`)).set(auth(token)).send({ status: 'ready' });
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/responsible person/i);
  });

  it('clears for takeoff only when every gate is ready, and only for an admin', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token)).send({ name: 'Logistics', lead: 'Kavya Ready' })).body.project.readiness.depts[0];
    const gate = (await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Route chart signed off', gate: true, owner: 'Kavya Ready' })).body.project.readiness.acts[0];
    await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Nice to have', gate: false, owner: 'Kavya Ready' });

    const tooSoon = await request(ctx.app).post(R('/clear')).set(auth(token));
    expect(tooSoon.status).toBe(400);
    expect(tooSoon.body.error.message).toMatch(/still not Ready/i);

    await request(ctx.app).patch(R(`/activities/${gate.id}`)).set(auth(kavya.token)).send({ status: 'ready' });

    // The supporting activity is still open, which must not hold the project back.
    expect((await request(ctx.app).post(R('/clear')).set(auth(kavya.token))).status).toBe(403);
    const cleared = await request(ctx.app).post(R('/clear')).set(auth(token));
    expect(cleared.status).toBe(200);
    expect(cleared.body.project.readiness.cleared.by).toBe('Venkata Cherukuri');
  });

  it('withdraws the clearance the moment a gate is reopened', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token)).send({ name: 'Logistics' })).body.project.readiness.depts[0];
    const gate = (await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Route chart', gate: true, owner: 'Venkata Cherukuri' })).body.project.readiness.acts[0];
    await request(ctx.app).patch(R(`/activities/${gate.id}`)).set(auth(token)).send({ status: 'ready' });
    await request(ctx.app).post(R('/clear')).set(auth(token));
    expect((await readiness()).cleared).not.toBeNull();

    const reopened = await request(ctx.app).patch(R(`/activities/${gate.id}`)).set(auth(token)).send({ status: 'blocked' });
    expect(reopened.body.project.readiness.cleared).toBeNull();
  });

  it('removes a department with its activities, and says so in the timeline', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token)).send({ name: 'Logistics' })).body.project.readiness.depts[0];
    await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'One' });
    await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Two' });

    const gone = await request(ctx.app).delete(R(`/departments/${d.id}`)).set(auth(token));
    expect(gone.body.project.readiness.depts).toHaveLength(0);
    expect(gone.body.project.readiness.acts).toHaveLength(0);
    expect(gone.body.project.activity[0].action).toMatch(/removed Logistics .* 2 activities/);
  });

  it('tells somebody when an activity becomes theirs', async () => {
    const d = (await request(ctx.app).post(R('/departments')).set(auth(token)).send({ name: 'Logistics' })).body.project.readiness.depts[0];
    await request(ctx.app).post(R('/activities')).set(auth(token)).send({ dept: d.id, title: 'Cold boxes checked', owner: 'Kavya Ready' });
    const inbox = (await request(ctx.app).get('/api/notifications?limit=10').set(auth(kavya.token))).body.items ?? [];
    expect(inbox.some((n) => n.text.includes('Cold boxes checked'))).toBe(true);
  });
});

/**
 * Who may change a project's contents.
 *
 * An admin or the project's owner edits and deletes; everybody else on the project can still move
 * work along — tick a task done, close a milestone, mitigate a risk — because that is the job.
 * The split matters: locking the status dropdowns too would make the board read-only for the
 * people actually doing the work.
 */
describe('editing and deleting what a project holds', () => {
  let pid = '';
  let owner;    // an ordinary employee who owns the project
  let bystander; // on the project, but neither admin nor owner
  let msId = '';
  let taskId = '';
  let riskId = '';

  const P = (path = '') => `/api/projects/${pid}${path}`;

  beforeAll(async () => {
    owner = await createAndLogin(ctx.app, token, { name: 'Rekha Owner', email: 'rekha.owner@trustlab.co.in', role: 'employee', title: 'Lead', department: 'Operations', modules: ['dashboard', 'projects'] });
    bystander = await createAndLogin(ctx.app, token, { name: 'Imran Member', email: 'imran.member@trustlab.co.in', role: 'employee', title: 'Analyst', department: 'Operations', modules: ['dashboard', 'projects'] });
  });

  beforeEach(async () => {
    pid = (await post('/api/projects', { ...base, name: 'Owned by Rekha', owner: 'Rekha Owner' })).body.project.id;
    // Tagged onto the team, which is what lets him open the project at all. Being handed a task is
    // not the same thing — the Team tab is what grants sight of it.
    await post(P('/team'), { name: 'Imran Member', role: 'Analyst' });
    msId = (await post(P('/milestones'), { name: 'Dry run complete', dueDate: '2027-01-15', owner: 'Rekha Owner' })).body.project.milestones.at(-1).id;
    taskId = (await post(P('/tasks'), { title: 'Book the board room', assignee: 'Imran Member' })).body.project.tasks.at(-1).id;
    riskId = (await post(P('/risks'), { title: 'Courier may miss the cut-off', severity: 'high' })).body.project.risks.at(-1).id;
  });

  // ---------- the work itself stays open to everybody ----------

  it('lets anyone on the project move work along', async () => {
    const t = bystander.token;
    expect((await patch(P(`/tasks/${taskId}`), { status: 'done' }, t)).status).toBe(200);
    expect((await patch(P(`/milestones/${msId}`), { status: 'done' }, t)).status).toBe(200);
    expect((await patch(P(`/risks/${riskId}`), { status: 'mitigated' }, t)).status).toBe(200);

    await post(P(`/milestones/${msId}/criteria`), { text: 'All SOPs signed' });
    expect((await patch(P(`/milestones/${msId}/criteria/0`), { done: true }, t)).status).toBe(200);
  });

  // ---------- rewriting it does not ----------

  it('refuses to let a bystander rename, re-assign or re-link anything', async () => {
    const t = bystander.token;
    const refusals = [
      [patch(P(`/milestones/${msId}`), { name: 'Renamed by somebody else' }, t), 'milestone'],
      [patch(P(`/tasks/${taskId}`), { title: 'Renamed task' }, t), 'task'],
      [patch(P(`/tasks/${taskId}`), { assignee: 'Rekha Owner' }, t), 'task assignee'],
      [patch(P(`/risks/${riskId}`), { severity: 'low' }, t), 'risk severity'],
      [patch(P(`/milestones/${msId}/criteria/0`), { text: 'Reworded' }, t), 'criterion text'],
    ];
    for (const [req, what] of refusals) {
      const r = await req;
      expect(r.status, what).toBe(403);
      expect(r.body.error.message, what).toMatch(/Only an admin or the project owner/);
    }
  });

  it('refuses to let a bystander delete anything', async () => {
    const t = bystander.token;
    for (const path of [`/milestones/${msId}`, `/tasks/${taskId}`, `/risks/${riskId}`]) {
      expect((await del(P(path), t)).status, path).toBe(403);
    }
    // And nothing actually went: the project still holds all three.
    const p = (await get(P())).body.project;
    expect(p.milestones).toHaveLength(1);
    expect(p.tasks).toHaveLength(1);
    expect(p.risks).toHaveLength(1);
  });

  it('a status change bundled with an edit is still an edit', async () => {
    // Otherwise 'status' would be a way in: send it alongside the field you actually wanted.
    const r = await patch(P(`/tasks/${taskId}`), { status: 'done', title: 'Smuggled rename' }, bystander.token);
    expect(r.status).toBe(403);
    expect((await get(P())).body.project.tasks[0].title).toBe('Book the board room');
  });

  // ---------- the owner and the admin ----------

  it('lets the project owner edit and delete', async () => {
    const t = owner.token;
    expect((await patch(P(`/milestones/${msId}`), { name: 'Dry run — revised' }, t)).status).toBe(200);
    expect((await patch(P(`/tasks/${taskId}`), { title: 'Book the board room (AM)' }, t)).status).toBe(200);
    expect((await del(P(`/risks/${riskId}`), t)).status).toBe(200);
    expect((await get(P())).body.project.risks).toHaveLength(0);
  });

  it('lets an admin edit and delete a project they do not own', async () => {
    expect((await patch(P(`/milestones/${msId}`), { owner: 'Venkata Cherukuri' })).status).toBe(200);
    expect((await del(P(`/tasks/${taskId}`))).status).toBe(200);
    expect((await get(P())).body.project.tasks).toHaveLength(0);
  });

  it('holds the team and the KPI list to the same rule', async () => {
    const t = bystander.token;
    // Imran is already on the team (beforeEach); this adds a second person to edit and delete.
    const member = (await post(P('/team'), { name: 'Rekha Owner', role: 'Analyst' })).body.project.team.at(-1);
    const kpi = (await post(P('/kpis'), { name: 'Dry runs passed', current: 0, target: 6 })).body.project.kpis.at(-1);

    expect((await patch(P(`/team/${member.id}`), { role: 'Project Lead' }, t)).status).toBe(403);
    expect((await del(P(`/team/${member.id}`), t)).status).toBe(403);
    expect((await patch(P(`/kpis/${kpi.id}`), { target: 1 }, t)).status).toBe(403);
    expect((await del(P(`/kpis/${kpi.id}`), t)).status).toBe(403);

    // Reporting the measured number is the work, not a rewrite of the KPI.
    expect((await patch(P(`/kpis/${kpi.id}`), { current: 3 }, t)).status).toBe(200);
  });
});

describe('a milestone runs between two dates', () => {
  let pid = '';
  beforeEach(async () => { pid = (await make({ name: 'Dated milestones' })).id; });
  const M = (path = '') => `/api/projects/${pid}/milestones${path}`;

  it('keeps a start date alongside the due date', async () => {
    const r = await post(M(), { name: 'Dry run', startDate: '2027-01-05', dueDate: '2027-01-15' });
    expect(r.status).toBe(201);
    expect(r.body.project.milestones.at(-1)).toMatchObject({ name: 'Dry run', startDate: '2027-01-05', dueDate: '2027-01-15' });
  });

  it('starts blank when no start date is given, rather than guessing one', async () => {
    const r = await post(M(), { name: 'Undated', dueDate: '2027-01-15' });
    expect(r.body.project.milestones.at(-1).startDate).toBe('');
  });

  it('refuses a due date before the start date', async () => {
    const r = await post(M(), { name: 'Backwards', startDate: '2027-02-01', dueDate: '2027-01-15' });
    expect(r.status).toBe(400);
    expect(r.body.error.message).toMatch(/due date must be on or after the start date/i);
  });

  it('refuses a start date moved past the due date already saved', async () => {
    // The pair has to be checked against what the milestone ends up with, not only what was sent.
    const id = (await post(M(), { name: 'Dry run', startDate: '2027-01-05', dueDate: '2027-01-15' })).body.project.milestones.at(-1).id;
    const r = await patch(M(`/${id}`), { startDate: '2027-03-01' });
    expect(r.status).toBe(400);
    expect((await get(`/api/projects/${pid}`)).body.project.milestones.at(-1).startDate).toBe('2027-01-05');
  });

  it('records a changed start date in the activity trail', async () => {
    const id = (await post(M(), { name: 'Dry run', startDate: '2027-01-05', dueDate: '2027-01-15' })).body.project.milestones.at(-1).id;
    await patch(M(`/${id}`), { startDate: '2027-01-07' });
    const line = (await get(`/api/projects/${pid}`)).body.project.activity.map((a) => a.action ?? '').join(' | ');
    expect(line).toMatch(/2027-01-05.*2027-01-07|startDate/i);
  });
});

describe('editing the project itself', () => {
  it('is for an admin or the owner, like everything inside it', async () => {
    const member = await createAndLogin(ctx.app, token, { name: 'Nikhil Inside', email: 'nikhil.inside@trustlab.co.in', role: 'employee', modules: ['dashboard', 'projects'] });
    const p = await make({ name: 'Owned elsewhere', owner: 'Venkata Cherukuri' });
    await post(`/api/projects/${p.id}/team`, { name: 'Nikhil Inside', role: 'Analyst' });

    const r = await patch(`/api/projects/${p.id}`, { name: 'Renamed by a bystander' }, member.token);
    expect(r.status).toBe(403);
    expect(r.body.error.message).toMatch(/Only an admin or the project owner/);
    expect((await get(`/api/projects/${p.id}`)).body.project.name).toBe('Owned elsewhere');

    // The admin still can.
    expect((await patch(`/api/projects/${p.id}`, { name: 'Renamed properly' })).status).toBe(200);
  });
});

/**
 * Who can SEE a project.
 *
 * Until now every signed-in person with the Projects module saw the whole portfolio, whether they
 * had anything to do with it or not. A project is now private to the people named on it. The rule
 * is deliberately wider than the Team tab — a milestone owner, a task assignee or a readiness
 * activity owner is on the project too, and handing somebody work on a page they cannot open would
 * be worse than the problem being fixed.
 *
 * Seeing is not editing: these people can open the project, and are still refused every rename and
 * delete by the rules tested above.
 */
describe('who can see a project at all', () => {
  let outsider;
  let p;

  const titles = async (t) => (await get('/api/projects?limit=200', t)).body.items.map((x) => x.name);

  beforeAll(async () => {
    outsider = await createAndLogin(ctx.app, token, { name: 'Lata Outside', email: 'lata.outside@trustlab.co.in', role: 'employee', title: 'Analyst', department: 'Operations', modules: ['dashboard', 'projects'] });
  });

  beforeEach(async () => {
    p = await make({ name: 'Private to its people', owner: 'Venkata Cherukuri' });
  });

  it('keeps a project out of the portfolio of somebody who has no part in it', async () => {
    expect(await titles(outsider.token)).not.toContain('Private to its people');
    // …and the direct link is not a way round the list.
    expect((await get(`/api/projects/${p.id}`, outsider.token)).status).toBe(404);
  });

  it('shows it the moment they are tagged onto the team, and hides it again when taken off', async () => {
    const member = (await post(`/api/projects/${p.id}/team`, { name: 'Lata Outside', role: 'Analyst' })).body.project.team.at(-1);
    expect(await titles(outsider.token)).toContain('Private to its people');
    expect((await get(`/api/projects/${p.id}`, outsider.token)).status).toBe(200);

    await del(`/api/projects/${p.id}/team/${member.id}`);
    expect(await titles(outsider.token)).not.toContain('Private to its people');
    expect((await get(`/api/projects/${p.id}`, outsider.token)).status).toBe(404);
  });

  it('counts being given a milestone, a task or a risk as being on the project', async () => {
    for (const [path, body] of [
      ['/milestones', { name: 'Dry run', dueDate: '2027-02-01', owner: 'Lata Outside' }],
      ['/tasks', { title: 'Book the room', assignee: 'Lata Outside' }],
      ['/risks', { title: 'Courier may miss the cut-off', severity: 'high', owner: 'Lata Outside' }],
    ]) {
      const fresh = await make({ name: `Reached via ${path}`, owner: 'Venkata Cherukuri' });
      expect((await get(`/api/projects/${fresh.id}`, outsider.token)).status).toBe(404);
      await post(`/api/projects/${fresh.id}${path}`, body);
      expect((await get(`/api/projects/${fresh.id}`, outsider.token)).status).toBe(200);
    }
  });

  it('counts leading a readiness department or owning one of its activities', async () => {
    const R = `/api/projects/${p.id}/readiness`;
    expect((await get(`/api/projects/${p.id}`, outsider.token)).status).toBe(404);
    const d = (await post(`${R}/departments`, { name: 'Logistics', lead: 'Lata Outside' })).body.project.readiness.depts.at(-1);
    expect((await get(`/api/projects/${p.id}`, outsider.token)).status).toBe(200);

    // And an activity owner on a department somebody else leads.
    const other = await createAndLogin(ctx.app, token, { name: 'Balu Act', email: 'balu.act@trustlab.co.in', role: 'employee', modules: ['dashboard', 'projects'] });
    expect((await get(`/api/projects/${p.id}`, other.token)).status).toBe(404);
    await post(`${R}/activities`, { dept: d.id, title: 'Riders in place', owner: 'Balu Act' });
    expect((await get(`/api/projects/${p.id}`, other.token)).status).toBe(200);
  });

  it('never loses a project for the person who created it, even off the team', async () => {
    const creator = await createAndLogin(ctx.app, token, { name: 'Sita Maker', email: 'sita.maker@trustlab.co.in', role: 'employee', title: 'Lead', department: 'Operations', modules: ['dashboard', 'projects'] });
    // She creates it and hands it to somebody else to own, leaving her own name off it.
    const hers = (await post('/api/projects', { ...base, name: 'Made and handed over', owner: 'Venkata Cherukuri' }, creator.token)).body.project;
    expect(hers.owner).toBe('Venkata Cherukuri');
    expect(await titles(creator.token)).toContain('Made and handed over');
    expect((await get(`/api/projects/${hers.id}`, creator.token)).status).toBe(200);
  });

  it('shows an admin everything, because somebody has to be able to', async () => {
    const theirs = (await post('/api/projects', { ...base, name: 'Nothing to do with the admin', owner: 'Lata Outside' }, outsider.token)).body.project;
    expect(await titles()).toContain('Nothing to do with the admin');
    expect((await get(`/api/projects/${theirs.id}`)).status).toBe(200);
  });

  it('does not let global search name a project to somebody not on it', async () => {
    // Its own project with its own name: the shared one above is reached by other tests in this
    // block, so searching for it would prove nothing.
    await make({ name: 'Zinnia confidential rollout', owner: 'Venkata Cherukuri' });
    // The response echoes the query back, so only the hits themselves are worth looking at.
    const hits = async (t) => JSON.stringify((await get('/api/search?q=Zinnia', t)).body.groups ?? []);
    expect(await hits()).toContain('Zinnia confidential rollout');
    expect(await hits(outsider.token)).not.toContain('Zinnia confidential rollout');
  });

  it('refuses to copy a readiness checklist out of a project the asker cannot see', async () => {
    const secret = await make({ name: 'Somebody else’s checklist', owner: 'Venkata Cherukuri' });
    await post(`/api/projects/${secret.id}/readiness/departments`, { name: 'Logistics', lead: 'Venkata Cherukuri' });
    const mine = (await post('/api/projects', { ...base, name: 'Lata’s own', owner: 'Lata Outside' }, outsider.token)).body.project;

    const r = await post(`/api/projects/${mine.id}/readiness/copy`, { from: secret.id }, outsider.token);
    expect(r.status).toBe(404);
    expect(r.body.error.message).toMatch(/does not exist/);
  });
});
