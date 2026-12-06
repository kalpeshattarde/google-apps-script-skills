// tests/test-clinic-math.mjs - Unit verification for ClinicService clinical calculations
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const code = fs.readFileSync(path.join(__dirname, '..', 'ClinicService.gs'), 'utf8');

const sandbox = { module: { exports: {} } };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const ClinicService = sandbox.ClinicService || sandbox.module.exports;

test('ClinicService: BMI calculation and clinical categories', () => {
  const normal = ClinicService.calculateBmi(70, 175);
  assert.equal(normal.bmi, 22.9);
  assert.equal(normal.category, 'Normal');

  const under = ClinicService.calculateBmi(50, 175);
  assert.equal(under.bmi, 16.3);
  assert.equal(under.category, 'Underweight');

  const over = ClinicService.calculateBmi(90, 175);
  assert.equal(over.bmi, 29.4);
  assert.equal(over.category, 'Overweight');

  const obese = ClinicService.calculateBmi(110, 175);
  assert.equal(obese.bmi, 35.9);
  assert.equal(obese.category, 'Obese');
});

test('ClinicService: adult blood pressure categories (ACC/AHA as tabulated by CDC)', () => {
  assert.equal(ClinicService.classifyBloodPressure(115, 75), 'Normal');
  assert.equal(ClinicService.classifyBloodPressure(125, 75), 'Elevated');
  assert.equal(ClinicService.classifyBloodPressure(135, 85), 'Hypertension Stage 1');
  assert.equal(ClinicService.classifyBloodPressure(150, 95), 'Hypertension Stage 2');
  assert.equal(ClinicService.classifyBloodPressure(190, 125), 'Severe Hypertension');
  assert.equal(ClinicService.classifyBloodPressure(120, 79), 'Elevated');
  assert.equal(ClinicService.classifyBloodPressure(118, 80), 'Hypertension Stage 1', 'diastolic 80 alone is stage 1');
  assert.equal(ClinicService.classifyBloodPressure(181, 90), 'Severe Hypertension', 'systolic above 180 alone');
  assert.equal(ClinicService.classifyBloodPressure(80, 120), 'Check Reading', 'systolic must be above diastolic');
  assert.equal(ClinicService.classifyBloodPressure('', 80), 'Not Recorded');
});

test('ClinicService: total medicine units calculation from dosage signature', () => {
  assert.equal(ClinicService.calculateTotalQuantity('1-0-1', 5), 10);
  assert.equal(ClinicService.calculateTotalQuantity('1-1-1', 7), 21);
  assert.equal(ClinicService.calculateTotalQuantity('1-0-0', 14), 14);
  assert.equal(ClinicService.calculateTotalQuantity('1-1-1-1', 3), 12);
  assert.equal(ClinicService.calculateTotalQuantity('BD', 10), 20);
  assert.equal(ClinicService.calculateTotalQuantity('QID', 5), 20, 'QID is four times a day');
  assert.equal(ClinicService.calculateTotalQuantity('qds', 5), 20);
  assert.equal(ClinicService.calculateTotalQuantity('T.D.S.', 3), 9);
  assert.equal(ClinicService.calculateTotalQuantity('1/2-0-1/2', 5), 5);
  assert.equal(ClinicService.calculateTotalQuantity('1/2-0-0', 5), 3, 'half doses round up to whole units');
});

test('ClinicService: no quantity for codes it does not know, zero doses or bad durations', () => {
  for (const code of ['SOS', 'PRN', 'STAT', 'Q8H', 'weekly', '0-0-0', '2x', '', '1-0-1-0-1', '10-0-0']) {
    assert.equal(ClinicService.calculateTotalQuantity(code, 5), null, code);
  }
  for (const days of [0, -1, 2.5, 'abc', 400]) {
    assert.equal(ClinicService.calculateTotalQuantity('BD', days), null, String(days));
  }
});

test('ClinicService: sequential ids (the counter is kept by Code.gs under the script lock)', () => {
  assert.equal(ClinicService.formatId('PT', 42), 'PT-0042');
  assert.equal(ClinicService.formatId('RX', 12345), 'RX-12345');
});
