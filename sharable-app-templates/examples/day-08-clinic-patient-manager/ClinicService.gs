/**
 * ClinicService.gs - Clinical calculations: BMI, blood-pressure category, prescription quantity, ids.
 *
 * Screening aids for the clinician, not a diagnosis. Sources (checked 2026-11-14):
 * - BMI, adults 18+: WHO Global Health Observatory and the WHO obesity fact sheet — underweight below
 *   18.5, overweight 25 or more, obesity 30 or more. Children and teenagers use WHO growth references
 *   instead, so the caller leaves the category out for patients under 18.
 * - Blood pressure, adults: CDC "High Blood Pressure Facts" table of the ACC/AHA categories — normal
 *   below 120 and below 80; elevated 120–129 and below 80; stage 1 130–139 or 80–89; stage 2 140+ or 90+;
 *   severe hypertension above 180 and/or above 120 (an emergency when there are symptoms).
 * - Quantities are calculated only for frequency codes in FREQUENCIES and "morning-noon-night" patterns;
 *   anything else returns null so the clinician enters the quantity. Never guess a dose.
 */

var ClinicService = (function () {
  'use strict';

  /** Doses per day for common prescription abbreviations (upper case, no dots). */
  var FREQUENCIES = {
    OD: 1, QD: 1, 'ONCE DAILY': 1, HS: 1, QHS: 1,
    BD: 2, BID: 2, 'TWICE DAILY': 2,
    TDS: 3, TID: 3, 'THRICE DAILY': 3,
    QDS: 4, QID: 4
  };

  /**
   * Body Mass Index and the WHO adult category.
   * @param {number} weightKg
   * @param {number} heightCm
   * @return {{bmi: number, category: string}} bmi 0 and category 'Unknown' when the inputs are missing or implausible
   */
  function calculateBmi(weightKg, heightCm) {
    var w = parseFloat(weightKg);
    var h = parseFloat(heightCm);
    if (!(w >= 1 && w <= 500) || !(h >= 30 && h <= 280)) {
      return { bmi: 0, category: 'Unknown' };
    }

    var heightM = h / 100;
    var bmi = Math.round((w / (heightM * heightM)) * 10) / 10;

    var category;
    if (bmi < 18.5) category = 'Underweight';
    else if (bmi < 25.0) category = 'Normal';
    else if (bmi < 30.0) category = 'Overweight';
    else category = 'Obese';

    return { bmi: bmi, category: category };
  }

  /**
   * Adult blood-pressure category (ACC/AHA, as tabulated by CDC).
   * @param {number} systolic
   * @param {number} diastolic
   * @return {string} 'Not Recorded' when missing; 'Check Reading' when implausible
   */
  function classifyBloodPressure(systolic, diastolic) {
    var sys = parseInt(systolic, 10);
    var dia = parseInt(diastolic, 10);
    if (!sys || !dia) return 'Not Recorded';
    if (sys < 50 || sys > 300 || dia < 20 || dia > 200 || sys <= dia) return 'Check Reading';

    if (sys > 180 || dia > 120) return 'Severe Hypertension';
    if (sys >= 140 || dia >= 90) return 'Hypertension Stage 2';
    if (sys >= 130 || dia >= 80) return 'Hypertension Stage 1';
    if (sys >= 120) return 'Elevated';
    return 'Normal';
  }

  /**
   * Doses per day for a frequency, or null when it is not a code this calculator knows.
   * Accepts FREQUENCIES codes and patterns like "1-0-1", "1-1-1-1", "1/2-0-1/2", "0.5-0-0.5".
   * @param {string} frequency
   * @return {number|null}
   */
  function dosesPerDay(frequency) {
    var freq = String(frequency || '').trim().toUpperCase().replace(/\./g, '').replace(/\s+/g, ' ');
    if (!freq) return null;
    if (Object.prototype.hasOwnProperty.call(FREQUENCIES, freq)) return FREQUENCIES[freq];

    var parts = freq.split('-');
    if (parts.length < 2 || parts.length > 4) return null;
    var sum = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      var v;
      if (/^\d$/.test(p)) v = parseInt(p, 10);
      else if (p === '1/2' || p === '½') v = 0.5;
      else if (/^\d(\.5)?$/.test(p)) v = parseFloat(p);
      else return null;
      sum += v;
    }
    return sum > 0 ? sum : null;
  }

  /**
   * Units to dispense for a frequency over a number of days (half doses round up to whole units).
   * @param {string} frequency - e.g. "1-0-1", "BD", "QID"
   * @param {number} durationDays - whole days, 1–365
   * @return {number|null} null when the frequency is unknown or the duration invalid: ask the clinician
   */
  function calculateTotalQuantity(frequency, durationDays) {
    var days = Number(durationDays);
    if (!(days >= 1 && days <= 365) || Math.floor(days) !== days) return null;
    var perDay = dosesPerDay(frequency);
    if (perDay === null) return null;
    return Math.ceil(perDay * days);
  }

  /**
   * Sequential id with a prefix, e.g. formatId('PT', 42) → "PT-0042". The counter lives in the caller.
   */
  function formatId(prefix, n, width) {
    var s = String(Math.floor(n));
    while (s.length < (width || 4)) s = '0' + s;
    return prefix + '-' + s;
  }

  return {
    FREQUENCIES: FREQUENCIES,
    calculateBmi: calculateBmi,
    classifyBloodPressure: classifyBloodPressure,
    dosesPerDay: dosesPerDay,
    calculateTotalQuantity: calculateTotalQuantity,
    formatId: formatId
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = ClinicService;
}
