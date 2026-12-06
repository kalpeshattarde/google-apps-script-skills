// tests/test-property-math.mjs - Unit verification for PropertyService calculations and stages
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const code = fs.readFileSync(path.join(__dirname, '..', 'PropertyService.gs'), 'utf8');

const sandbox = { module: { exports: {} } };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const PropertyService = sandbox.PropertyService || sandbox.module.exports;

test('PropertyService: commission calculation from property value and rate', () => {
  // 2% on 1 Crore (10,000,000 in integer subunits = 1000000000)
  const comm = PropertyService.calculateCommission(1000000000, 2.0);
  assert.equal(comm, 20000000);

  // 1.5% on 50 Lakhs (500000000)
  const comm2 = PropertyService.calculateCommission(500000000, 1.5);
  assert.equal(comm2, 7500000);

  // Zero handling
  assert.equal(PropertyService.calculateCommission(0, 2.0), 0);
  assert.equal(PropertyService.calculateCommission(500000000, 0), 0);
});

test('PropertyService: remaining balance deduction after token earnest deposit', () => {
  const balance = PropertyService.calculateRemainingBalance(1000000000, 50000000);
  assert.equal(balance, 950000000);

  // Token exceeds price fallback to 0
  assert.equal(PropertyService.calculateRemainingBalance(50000000, 60000000), 0);
});

test('PropertyService: pipeline lifecycle stages validation', () => {
  assert.equal(PropertyService.isValidStage('New Inquiry'), true);
  assert.equal(PropertyService.isValidStage('Site Visit Scheduled'), true);
  assert.equal(PropertyService.isValidStage('Token Received'), true);
  assert.equal(PropertyService.isValidStage('NonExistentStage'), false);
});

test('PropertyService: sequential ids (the counter is kept by Code.gs under the script lock)', () => {
  assert.equal(PropertyService.formatId('LEAD', 7), 'LEAD-0007');
  assert.equal(PropertyService.formatId('TOK', 12345), 'TOK-12345');
});
