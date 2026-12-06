// tests/test-booking-math.mjs - Unit verification for BookingService slot math and intervals
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const code = fs.readFileSync(path.join(__dirname, '..', 'BookingService.gs'), 'utf8');

const sandbox = {
  Utilities: {
    formatDate: (d, tz, fmt) => '20261114',
    getUuid: () => crypto.randomUUID()
  },
  Session: { getScriptTimeZone: () => 'Asia/Kolkata' },
  module: { exports: {} }
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const BookingService = sandbox.BookingService || sandbox.module.exports;

test('BookingService: time conversions and display formatting', () => {
  assert.equal(BookingService.timeToMinutes('09:00'), 540);
  assert.equal(BookingService.timeToMinutes('14:30'), 870);
  assert.equal(BookingService.timeToMinutes('00:00'), 0);

  assert.equal(BookingService.minutesToTime(540), '09:00');
  assert.equal(BookingService.minutesToTime(870), '14:30');
  assert.equal(BookingService.minutesToTime(0), '00:00');

  assert.equal(BookingService.formatTimeDisplay('09:00'), '9:00 AM');
  assert.equal(BookingService.formatTimeDisplay('12:00'), '12:00 PM');
  assert.equal(BookingService.formatTimeDisplay('13:45'), '1:45 PM');
  assert.equal(BookingService.formatTimeDisplay('00:30'), '12:30 AM');
});

test('BookingService: interval overlap detection', () => {
  // Non-overlapping intervals
  assert.equal(BookingService.intervalsOverlap(540, 600, 600, 660), false, 'adjacent intervals do not overlap');
  assert.equal(BookingService.intervalsOverlap(540, 600, 660, 720), false, 'separated intervals do not overlap');

  // Overlapping intervals
  assert.equal(BookingService.intervalsOverlap(540, 630, 600, 660), true, 'partial overlap');
  assert.equal(BookingService.intervalsOverlap(540, 720, 600, 660), true, 'enclosing overlap');
  assert.equal(BookingService.intervalsOverlap(600, 660, 540, 720), true, 'enclosed overlap');
});

test('BookingService: available slot generation with duration and buffers', () => {
  // 09:00 to 12:00 (180 mins) with 45 min slot + 15 min buffer = 60 mins per slot
  // Expected slots: 09:00-09:45, 10:00-10:45, 11:00-11:45
  const slots = BookingService.computeAvailableSlots({
    workStart: '09:00',
    workEnd: '12:00',
    slotDuration: 45,
    bufferMinutes: 15,
    busyIntervals: []
  });

  assert.equal(slots.length, 3);
  assert.equal(slots[0].start, '09:00');
  assert.equal(slots[0].end, '09:45');
  assert.equal(slots[1].start, '10:00');
  assert.equal(slots[1].end, '10:45');
  assert.equal(slots[2].start, '11:00');
  assert.equal(slots[2].end, '11:45');

  // With a busy interval at 10:00-10:45: second slot must be eliminated
  const slotsWithBusy = BookingService.computeAvailableSlots({
    workStart: '09:00',
    workEnd: '12:00',
    slotDuration: 45,
    bufferMinutes: 15,
    busyIntervals: [{ start: '10:00', end: '10:45' }]
  });

  assert.equal(slotsWithBusy.length, 2);
  assert.equal(slotsWithBusy[0].start, '09:00');
  assert.equal(slotsWithBusy[1].start, '11:00');
});

test('BookingService: ID and token generators produce valid formats', () => {
  const id = BookingService.generateBookingId('2026-11-14');
  assert.match(id, /^BK-20261114-[0-9A-F]{8}$/);
  assert.notEqual(BookingService.generateBookingId('2026-11-14'), id, 'ids differ');

  const token = BookingService.generateCancellationToken();
  assert.match(token, /^[0-9a-f]{32}$/);
  assert.notEqual(BookingService.generateCancellationToken(), token, 'codes differ');
});

test('BookingService: no slot starts before the earliest allowed minute (today, now)', () => {
  const slots = BookingService.computeAvailableSlots({ workStart: '09:00', workEnd: '12:00', slotDuration: 30, bufferMinutes: 0, busyIntervals: [], earliestStartMinutes: 10 * 60 + 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(slots.map(s => s.start))), ['10:30', '11:00', '11:30']);
});
