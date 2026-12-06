import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Pure calculation logic for penny-exact fee schedules
 */
function calculatePennyExactFees(total, count) {
  const totalAmount = Number(total) || 0;
  const numInstalments = Math.max(1, parseInt(count, 10) || 1);
  if (totalAmount <= 0) return { totalAmount: 0, instalments: [] };

  const base = Math.floor(totalAmount / numInstalments);
  const remainder = Math.round((totalAmount - (base * numInstalments)) * 100) / 100;

  const instalments = [];
  for (let i = 1; i <= numInstalments; i++) {
    const amount = (i === 1) ? (base + remainder) : base;
    instalments.push({
      instalmentNo: i,
      amount: amount
    });
  }

  return {
    totalAmount,
    numInstalments,
    base,
    remainder,
    instalments
  };
}

/**
 * Attendance summary calculator
 */
function summarizeAttendance(records) {
  const total = records.length;
  if (total === 0) return { total: 0, present: 0, absent: 0, percentage: 0 };
  const present = records.filter(r => r.status === 'Present').length;
  const absent = total - present;
  const percentage = Math.round((present / total) * 100);
  return { total, present, absent, percentage };
}

test('penny-exact fees: divides odd totals with zero remainder loss (₹55,000 / 3 parts)', () => {
  const res = calculatePennyExactFees(55000, 3);
  assert.equal(res.numInstalments, 3);
  assert.equal(res.base, 18333);
  assert.equal(res.remainder, 1);
  assert.deepEqual(res.instalments.map(i => i.amount), [18334, 18333, 18333]);

  const sum = res.instalments.reduce((acc, i) => acc + i.amount, 0);
  assert.equal(sum, 55000, 'Sum of instalments must equal total fee exactly');
});

test('penny-exact fees: divides ₹35,000 across 3 instalments with ₹2 remainder allocated to #1', () => {
  const res = calculatePennyExactFees(35000, 3);
  assert.equal(res.base, 11666);
  assert.equal(res.remainder, 2);
  assert.deepEqual(res.instalments.map(i => i.amount), [11668, 11666, 11666]);

  const sum = res.instalments.reduce((acc, i) => acc + i.amount, 0);
  assert.equal(sum, 35000);
});

test('penny-exact fees: handles clean multiples with zero remainder (₹45,000 / 3 parts)', () => {
  const res = calculatePennyExactFees(45000, 3);
  assert.equal(res.base, 15000);
  assert.equal(res.remainder, 0);
  assert.deepEqual(res.instalments.map(i => i.amount), [15000, 15000, 15000]);

  const sum = res.instalments.reduce((acc, i) => acc + i.amount, 0);
  assert.equal(sum, 45000);
});

test('penny-exact fees: handles 6 instalments for ₹100,000 with zero drift', () => {
  const res = calculatePennyExactFees(100000, 6);
  assert.equal(res.base, 16666);
  assert.equal(res.remainder, 4);
  assert.equal(res.instalments[0].amount, 16670);
  for (let i = 1; i < 6; i++) {
    assert.equal(res.instalments[i].amount, 16666);
  }

  const sum = res.instalments.reduce((acc, i) => acc + i.amount, 0);
  assert.equal(sum, 100000);
});

test('attendance summary: accurately computes attendance rate and headcount', () => {
  const roll = [
    { studentId: 'STU-101', status: 'Present' },
    { studentId: 'STU-102', status: 'Present' },
    { studentId: 'STU-103', status: 'Absent' },
    { studentId: 'STU-104', status: 'Present' }
  ];

  const summary = summarizeAttendance(roll);
  assert.equal(summary.total, 4);
  assert.equal(summary.present, 3);
  assert.equal(summary.absent, 1);
  assert.equal(summary.percentage, 75);
});
