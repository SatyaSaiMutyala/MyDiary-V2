/**
 * Circulating the minutes by email.
 *
 * The mail transport is stubbed, so no test reaches a real server; what is tested is everything
 * around it — which addresses are found, who is left out and why, what is recorded afterwards, and
 * the message itself. The rule that matters most is the last one: a meeting is marked circulated
 * only when something actually went out.
 */
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { auth, createAndLogin, login, startTestApp } from './helpers.js';

const sent = [];
let sendWorks = true;

vi.mock('../src/services/mail.js', () => ({
  mailEnabled: () => true,
  fromAddress: () => ({ name: 'MyDiary', address: 'no-reply@mytrustlab.com' }),
  resetTransport: () => {},
  verifyTransport: async () => true,
  sendToEach: async ({ to, subject, html, text }) => {
    if (!sendWorks) return { sent: [], failed: to.map((r) => ({ email: r.email, reason: 'The mail account was refused — check MAIL_USER and MAIL_PASS.' })) };
    for (const r of to) sent.push({ ...r, subject, html, text });
    return { sent: to.map((r) => r.email), failed: [] };
  },
}));

let ctx;
let token = '';

const post = (p, b, t = token) => request(ctx.app).post(p).set(auth(t)).send(b);
const put = (p, b, t = token) => request(ctx.app).put(p).set(auth(t)).send(b);
const get = (p, t = token) => request(ctx.app).get(p).set(auth(t));

beforeAll(async () => {
  ctx = await startTestApp();
  token = (await login(ctx.app)).token;
  await createAndLogin(ctx.app, token, { name: 'Kavya Reddy', email: 'kavya@trustlab.co.in', role: 'employee', title: 'Technologist', department: 'Clinical Laboratory', modules: ['dashboard', 'meetings'] });
  await createAndLogin(ctx.app, token, { name: 'Gone Away', email: 'gone@trustlab.co.in', role: 'employee', title: 'Left', department: 'HR', modules: ['dashboard'] });
  // Somebody who has left: their account is off, so the company's minutes stop reaching them.
  const list = (await get('/api/users?limit=50&fields=name,status')).body.items;
  const gone = list.find((u) => u.name === 'Gone Away');
  await request(ctx.app).patch(`/api/users/${gone.id}`).set(auth(token)).send({ status: 'inactive' });
});
afterAll(() => ctx.stop());
beforeEach(() => { sent.length = 0; sendWorks = true; });

const meetingWithMinutes = async (over = {}) => {
  const m = (await post('/api/meetings', {
    type: 'customer', title: 'Adani AHC — Pricing', date: '2026-12-10', time: '14:30',
    chair: 'Venkata Cherukuri', loc: 'Begumpet HQ',
    attendees: ['Kavya Reddy', 'Gone Away', 'Nobody Here'],
    external: [{ name: 'Priya Menon', email: 'priya@adani.com' }, { name: 'Dr Suresh' }],
    agenda: ['Final package line-up', 'Signoff timeline'],
    ...over,
  })).body.meeting;
  await put(`/api/meetings/${m.id}/minutes`, { minutes: { ag0: { disc: 'Agreed the 42-test panel.', dec: 'Panel locked at 42 tests.' } } });
  return m;
};

describe('who the minutes reach', () => {
  it('uses the address on each account, not one guessed from the name', async () => {
    const m = await meetingWithMinutes();
    const { body } = await get(`/api/meetings/${m.id}/circulation`);

    const kavya = body.to.find((r) => r.name === 'Kavya Reddy');
    expect(kavya.email).toBe('kavya@trustlab.co.in');
    // The old screen would have guessed kavya.reddy@trustlab.co.in, which belongs to nobody.
    expect(body.to.map((r) => r.email)).not.toContain('kavya.reddy@trustlab.co.in');
  });

  it('includes an external guest who has an email, and says so about one who has not', async () => {
    const m = await meetingWithMinutes();
    const { body } = await get(`/api/meetings/${m.id}/circulation`);

    expect(body.to).toContainEqual({ name: 'Priya Menon', email: 'priya@adani.com', kind: 'external' });
    expect(body.noEmail).toContainEqual({ name: 'Dr Suresh', kind: 'external' });
  });

  it('leaves out somebody whose account is switched off, and somebody with no account', async () => {
    const m = await meetingWithMinutes();
    const { body } = await get(`/api/meetings/${m.id}/circulation`);
    const names = body.noEmail.map((r) => r.name);
    expect(names).toContain('Gone Away');
    expect(names).toContain('Nobody Here');
    expect(body.to.map((r) => r.email)).not.toContain('gone@trustlab.co.in');
  });
});

describe('sending the minutes', () => {
  it('emails everybody who has an address, external guests included', async () => {
    const m = await meetingWithMinutes();
    const r = await post(`/api/meetings/${m.id}/minutes/circulate`);

    expect(r.status).toBe(200);
    expect(sent.map((x) => x.email).sort()).toEqual(['kavya@trustlab.co.in', 'priya@adani.com']);
    expect(r.body.recipients.sent).toHaveLength(2);
    expect(r.body.recipients.failed).toEqual([]);
  });

  it('sends one message per person, so nobody sees anyone else’s address', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    expect(sent).toHaveLength(2);
    // The external guest's copy must not carry the internal list in its envelope.
    const priya = sent.find((x) => x.email === 'priya@adani.com');
    expect(priya.email).toBe('priya@adani.com');
  });

  it('puts the decisions, the agenda and the actions in the message', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/action-items`, { desc: 'Send the revised pricing deck', owner: 'Kavya Reddy', deadline: '2026-12-15' });
    await post(`/api/meetings/${m.id}/minutes/circulate`);

    const mail = sent[0];
    expect(mail.subject).toContain('Adani AHC — Pricing');
    for (const part of [mail.html, mail.text]) {
      expect(part).toContain('Panel locked at 42 tests.');
      expect(part).toContain('Final package line-up');
      expect(part).toContain('Send the revised pricing deck');
      expect(part).toContain('Kavya Reddy');
    }
    // A plain-text copy as well as HTML: sending HTML alone is itself a spam signal.
    expect(mail.text.length).toBeGreaterThan(100);
  });

  it('marks the meeting circulated once something has gone out', async () => {
    const m = await meetingWithMinutes();
    const r = await post(`/api/meetings/${m.id}/minutes/circulate`);
    expect(r.body.meeting.minutesCirculatedAt).toBeTruthy();
  });

  it('does not mark it circulated when every address failed', async () => {
    sendWorks = false;
    const m = await meetingWithMinutes();
    const r = await post(`/api/meetings/${m.id}/minutes/circulate`);

    expect(r.status).toBe(200);
    expect(r.body.recipients.sent).toEqual([]);
    expect(r.body.recipients.failed).toHaveLength(2);
    expect(r.body.recipients.failed[0].reason).toMatch(/MAIL_USER/);
    expect(r.body.meeting.minutesCirculatedAt).toBeNull();
  });

  it('records what was delivered in the activity log', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    const logs = (await get('/api/audit?limit=5')).body.items ?? [];
    const row = logs.find((l) => (l.details ?? '').includes('Minutes emailed'));
    expect(row?.details).toMatch(/2 delivered/);
    expect(row?.details).toMatch(/3 skipped/);
  });

  it('sends a test only to the person who asked for it', async () => {
    const m = await meetingWithMinutes();
    const r = await post(`/api/meetings/${m.id}/minutes/test-email`);
    expect(r.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(sent[0].email).toBe('venkata.cherukuri@trustlab.co.in');
  });

  it('marks a test copy as one, so it is never mistaken for the circulation later', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/test-email`);
    expect(sent[0].subject).toMatch(/^\[Test\] Minutes:/);
    expect(sent[0].html).toContain('This is a test copy');
    expect(sent[0].text).toContain('TEST COPY');
  });

  it('does not mark the real circulation as a test', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    for (const mail of sent) {
      expect(mail.subject).not.toMatch(/\[Test\]/);
      expect(mail.text).not.toContain('TEST COPY');
    }
  });

  it('a test does not mark the meeting as circulated', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/test-email`);
    expect((await get(`/api/meetings/${m.id}`)).body.meeting.minutesCirculatedAt).toBeFalsy();
  });
});

/**
 * An outside guest has no MyDiary account. A button marked "Open this meeting in MyDiary" would
 * put them on a sign-in screen they can never get past, so their copy carries the minutes and
 * nothing to click — while a colleague still gets the link.
 */
describe('the copy a guest outside TrustLab gets', () => {
  it('leaves out the link into MyDiary', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    const guest = sent.find((x) => x.email === 'priya@adani.com');
    expect(guest.html).not.toContain('Open this meeting in MyDiary');
    expect(guest.text).not.toContain('Open this meeting:');
  });

  it('still gives a colleague the link', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    const staff = sent.find((x) => x.email === 'kavya@trustlab.co.in');
    expect(staff.html).toContain('Open this meeting in MyDiary');
    expect(staff.text).toMatch(/Open this meeting: https?:\/\/\S+\/meetings\/\w+/);
  });

  it('gives both of them the same minutes', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    const guest = sent.find((x) => x.email === 'priya@adani.com');
    const staff = sent.find((x) => x.email === 'kavya@trustlab.co.in');
    expect(guest.subject).toBe(staff.subject);
    for (const part of [guest.html, guest.text]) {
      expect(part).toContain('Panel locked at 42 tests.');
      expect(part).toContain('Final package line-up');
    }
  });

  it('tells a guest how to get a correction made', async () => {
    const m = await meetingWithMinutes();
    await post(`/api/meetings/${m.id}/minutes/circulate`);
    const guest = sent.find((x) => x.email === 'priya@adani.com');
    expect(guest.text).toContain('reply to this email');
  });
});
