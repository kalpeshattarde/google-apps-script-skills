import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const serviceCode = fs.readFileSync(path.join(DIR, '../HelpdeskService.gs'), 'utf8');

function loadService() {
  const ctx = vm.createContext({});
  vm.runInContext(serviceCode, ctx);
  return ctx.HelpdeskService;
}

test('HelpdeskService: calculates same-day SLA deadline accurately within business hours', () => {
  const Svc = loadService();
  // Wednesday 10:00 AM (2026-11-18T10:00:00)
  const created = new Date(2026, 10, 18, 10, 0, 0);
  const deadlineIso = Svc.calculateSlaDeadline(created, 4);
  const deadline = new Date(deadlineIso);

  assert.equal(deadline.getFullYear(), 2026);
  assert.equal(deadline.getMonth(), 10);
  assert.equal(deadline.getDate(), 18);
  assert.equal(deadline.getHours(), 14); // 10:00 + 4 hours = 14:00
  assert.equal(deadline.getMinutes(), 0);
});

test('HelpdeskService: rolls over SLA deadline to next business day when crossing 18:00', () => {
  const Svc = loadService();
  // Wednesday 16:00 (4:00 PM). Target: 4 business hours.
  // 16:00 - 18:00 = 2 hours used on Wednesday. Remaining 2 hours on Thursday from 09:00 -> 11:00 AM.
  const created = new Date(2026, 10, 18, 16, 0, 0);
  const deadlineIso = Svc.calculateSlaDeadline(created, 4);
  const deadline = new Date(deadlineIso);

  assert.equal(deadline.getDate(), 19); // Thursday
  assert.equal(deadline.getHours(), 11);
  assert.equal(deadline.getMinutes(), 0);
});

test('HelpdeskService: correctly skips weekend (Friday afternoon -> Monday morning)', () => {
  const Svc = loadService();
  // Friday 16:00 (4:00 PM). 2026-11-20 is a Friday.
  const friday = new Date(2026, 10, 20, 16, 0, 0);
  assert.equal(friday.getDay(), 5, 'confirm November 20 2026 is Friday');

  // Target: 4 business hours.
  // 2 hours on Friday (16:00 - 18:00).
  // Saturday (21st) and Sunday (22nd) skipped.
  // Remaining 2 hours on Monday (23rd) from 09:00 -> 11:00 AM.
  const deadlineIso = Svc.calculateSlaDeadline(friday, 4);
  const deadline = new Date(deadlineIso);

  assert.equal(deadline.getDate(), 23); // Monday
  assert.equal(deadline.getDay(), 1, 'confirm November 23 2026 is Monday');
  assert.equal(deadline.getHours(), 11);
  assert.equal(deadline.getMinutes(), 0);
});

test('HelpdeskService: detects breach, calculates time remaining, and generates sequential ticket IDs', () => {
  const Svc = loadService();
  const pastDeadline = new Date(Date.now() - 3600000).toISOString(); // 1 hr ago
  const futureDeadline = new Date(Date.now() + 7200000).toISOString(); // 2 hrs future

  assert.equal(Svc.isBreached(pastDeadline), true);
  assert.equal(Svc.isBreached(futureDeadline), false);

  const remaining = Svc.timeRemaining(futureDeadline);
  assert.equal(remaining.isBreached, false);
  assert.match(remaining.label, /remaining/);

  const breached = Svc.timeRemaining(pastDeadline);
  assert.equal(breached.isBreached, true);
  assert.match(breached.label, /Breached/);

  const tkt1 = Svc.generateTicketNumber(2026, 7);
  assert.equal(tkt1, 'TKT-2026-0007');

  const tkt2 = Svc.generateTicketNumber(2026, 128);
  assert.equal(tkt2, 'TKT-2026-0128');

  const p1 = Svc.getPriorityTargets('P1');
  assert.equal(p1.responseHours, 1);
  assert.equal(p1.resolutionHours, 4);
});
