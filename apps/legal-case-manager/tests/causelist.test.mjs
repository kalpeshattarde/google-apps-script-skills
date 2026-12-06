// Court diary rules of AKcelerateHQ Legal Practice & Case Hearing Manager (src/Code.gs, LegalModule) on in-memory
// fakes, through the same api() entry point the page uses. Local verification, not a live deployment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGs } from './lib/load-gs.mjs';

const J = JSON.stringify;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function practice() {
  const env = loadGs(['src/Code.gs'], { activeUser: () => 'owner@example.com' });
  env.run('setupDatabase()');
  const api = (action, payload) => JSON.parse(J(env.run(`api(${J(action)}, ${J(payload || {})})`)));
  const ok = (action, payload) => {
    const r = api(action, payload);
    assert.equal(r.ok, true, action + ' failed: ' + J(r.error));
    return r.data;
  };
  const today = env.run("Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd')");
  const day = (n) => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  let n = 0;
  const matter = (o) => ok('matters.create', Object.assign({ clientName: 'Sample Client ' + (++n), clientPhone: '+91 55500 05' + String(100 + n), caseNumber: 'TEST/' + n + '/2026', caseTitle: 'Sample v. Sample ' + n, courtForum: 'High Court', caseType: 'Civil Suit' }, o));
  const hearing = (m, o) => ok('hearings.create', Object.assign({ matterId: m.id, hearingDate: today, courtroom: 'Court 5', benchJudge: 'Bench A', attendanceCounsel: 'Adv. Sample', purpose: 'Arguments' }, o));
  return { env, api, ok, today, day, matter, hearing };
}

test('next date: an outcome with a next date puts that hearing in the diary, once; a date not after the hearing is refused', () => {
  const p = practice();
  const m = p.matter();
  const h = p.hearing(m, { hearingTime: '11:00 AM' });
  const r = p.ok('hearings.recordOutcome', { id: h.id, outcomeNotes: 'Adjourned at the request of the respondent', nextHearingDate: p.day(7), status: 'Adjourned', nextPurpose: 'Final arguments' });
  assert.ok(r.nextHearing, 'the next hearing was created');
  assert.deepEqual([r.nextHearing.hearingDate, r.nextHearing.courtroom, r.nextHearing.benchJudge, r.nextHearing.attendanceCounsel, r.nextHearing.hearingTime, r.nextHearing.purpose, r.nextHearing.status],
    [p.day(7), 'Court 5', 'Bench A', 'Adv. Sample', '11:00 AM', 'Final arguments', 'Scheduled']);
  assert.equal(p.ok('hearings.list', { matterId: m.id }).length, 2, 'before, only the matter knew the date');
  p.ok('hearings.recordOutcome', { id: h.id, outcomeNotes: 'Corrected note', nextHearingDate: p.day(7), status: 'Adjourned' });
  assert.equal(p.ok('hearings.list', { matterId: m.id }).length, 2, 'the same date again does not add a second hearing');
  const bad = p.api('hearings.recordOutcome', { id: h.id, outcomeNotes: 'x', nextHearingDate: p.today, status: 'Adjourned' });
  assert.deepEqual([bad.ok, bad.error.code], [false, 'VALIDATION']);
  assert.match(bad.error.message, /must be after this hearing/);
  assert.equal(p.ok('matters.get', { id: m.id }).matter.nextHearingDate, p.day(7));
});

test('cause list: the next court day by default, by court then item number, with the limitation deadlines of those matters', () => {
  const p = practice();
  const a = p.matter({ caseTitle: 'Alpha Traders v. State', opposingParty: 'State of Maharashtra' });
  const b = p.matter();
  const c = p.matter();
  const listed = p.day(3);
  p.hearing(a, { hearingDate: listed, courtroom: 'Court 7', causeListSerial: 'Item 12' });
  p.hearing(b, { hearingDate: listed, courtroom: 'Court 2', causeListSerial: 'Item 40' });
  p.hearing(c, { hearingDate: listed, courtroom: 'Court 2', causeListSerial: 'Item 3' });
  p.ok('limitations.create', { matterId: a.id, filingType: 'Written Statement', limitationExpiryDate: p.day(10) });
  p.ok('limitations.create', { matterId: b.id, filingType: 'Appeal', limitationExpiryDate: p.day(40) });

  const cl = p.ok('causeList.get', { date: listed });
  assert.equal(cl.date, listed);
  assert.deepEqual(cl.hearings.map((h) => [h.courtroom, h.causeListSerial, h.caseNumber]),
    [['Court 2', 'Item 3', c.caseNumber], ['Court 2', 'Item 40', b.caseNumber], ['Court 7', 'Item 12', a.caseNumber]], 'Item 3 before Item 40: numbers, not text');
  const alpha = cl.hearings.find((h) => h.matterId === a.id);
  assert.deepEqual([alpha.caseTitle, alpha.opposingParty], ['Alpha Traders v. State', 'State of Maharashtra']);
  assert.deepEqual(cl.limitations.map((l) => [l.caseNumber, l.daysRemaining]), [[a.caseNumber, 10]], 'only deadlines within 15 days');

  // With no date: tomorrow, or Monday when tomorrow is a Sunday.
  const t = new Date(p.today + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + 1);
  if (t.getUTCDay() === 0) t.setUTCDate(t.getUTCDate() + 1);
  assert.equal(p.ok('causeList.get').date, t.toISOString().slice(0, 10));
});

test('matters without a next date: the last hearing has passed and nothing is listed: shown until the date is logged', () => {
  const p = practice();
  const m = p.matter();
  const past = p.hearing(m, { hearingDate: p.day(-3) });
  const fine = p.matter();
  p.hearing(fine, { hearingDate: p.day(-5) });
  p.hearing(fine, { hearingDate: p.day(4) });
  let cl = p.ok('causeList.get', { date: p.today });
  assert.deepEqual(cl.noNextDate.map((x) => [x.caseNumber, x.lastHearingDate, x.daysSince]), [[m.caseNumber, p.day(-3), 3]]);
  p.ok('hearings.recordOutcome', { id: past.id, outcomeNotes: 'Next date taken from the registry', nextHearingDate: p.day(9), status: 'Adjourned' });
  cl = p.ok('causeList.get', { date: p.today });
  assert.deepEqual(cl.noNextDate, [], 'logged: the date is in the diary now');
});

test('dates leave the server as days, never as timestamps (a timestamp read a day early in India)', () => {
  const p = practice();
  const m = p.matter();
  p.hearing(m, { hearingDate: p.day(1) });
  p.ok('limitations.create', { matterId: m.id, filingType: 'Appeal', limitationExpiryDate: p.day(6) });
  const lim = p.ok('limitations.list')[0];
  assert.equal(lim.limitationExpiryDate, p.day(6));
  assert.match(p.ok('hearings.list')[0].hearingDate, DAY);
  const dash = p.ok('dashboard.get');
  dash.limitationRadar.forEach((l) => assert.match(l.limitationExpiryDate, DAY));
  dash.tomorrowHearings.forEach((h) => assert.match(h.hearingDate, DAY));
});
