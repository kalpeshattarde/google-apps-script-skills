// Unit test verifying invoice tax mathematics, LUT exports, TDS deductions, and numbering logic.
import test from 'node:test';
import assert from 'node:assert/strict';

function calculateInvoice(subtotal, taxMode, tdsRate) {
  let taxRate = 0;
  if (taxMode === '18_GST') taxRate = 18;
  else if (taxMode === '12_GST') taxRate = 12;
  else if (taxMode === '5_GST') taxRate = 5;
  else if (taxMode === '0_LUT' || taxMode === '0_NONE') taxRate = 0;

  const tax = subtotal * (taxRate / 100);
  const tds = subtotal * (Number(tdsRate || 0) / 100);
  const total = subtotal + tax - tds;

  return { subtotal, taxRate, tax, tdsRate, tds, total };
}

function formatInvoiceNumber(year, index) {
  const padded = String(index).padStart(3, '0');
  return `INV-${year}-${padded}`;
}

test('Standard 18% GST calculation (Domestic Invoice)', () => {
  const result = calculateInvoice(100000, '18_GST', 0);
  assert.equal(result.subtotal, 100000);
  assert.equal(result.tax, 18000);
  assert.equal(result.tds, 0);
  assert.equal(result.total, 118000);
});

test('18% GST with 10% TDS deduction (Section 194J)', () => {
  const result = calculateInvoice(100000, '18_GST', 10);
  assert.equal(result.subtotal, 100000);
  assert.equal(result.tax, 18000);
  assert.equal(result.tds, 10000);
  assert.equal(result.total, 108000);
});

test('Export under LUT mode (0% Zero-Rated Foreign Client)', () => {
  const result = calculateInvoice(2500, '0_LUT', 0);
  assert.equal(result.subtotal, 2500);
  assert.equal(result.tax, 0);
  assert.equal(result.tds, 0);
  assert.equal(result.total, 2500);
});

test('Sequential Invoice numbering format', () => {
  assert.equal(formatInvoiceNumber(2026, 1), 'INV-2026-001');
  assert.equal(formatInvoiceNumber(2026, 42), 'INV-2026-042');
  assert.equal(formatInvoiceNumber(2026, 1250), 'INV-2026-1250');
});

