/**
 * PropertyService.gs - Real estate lead qualification, site-visit management, and commission math.
 */

var PropertyService = (function () {
  'use strict';

  var VALID_STAGES = [
    'New Inquiry',
    'Site Visit Scheduled',
    'Visit Completed',
    'Token Received',
    'Sale Closed',
    'Lost'
  ];

  /**
   * Calculates broker commission in integer paise from property price and rate percentage.
   * @param {number} pricePaise
   * @param {number} ratePercent - e.g. 2.0 for 2%
   * @return {number}
   */
  function calculateCommission(pricePaise, ratePercent) {
    var price = Number(pricePaise) || 0;
    var rate = parseFloat(ratePercent) || 0;
    if (price <= 0 || rate <= 0) return 0;
    return Math.round((price * rate) / 100);
  }

  /**
   * Calculates remaining payable balance after earnest money token.
   * @param {number} pricePaise
   * @param {number} tokenPaise
   * @return {number}
   */
  function calculateRemainingBalance(pricePaise, tokenPaise) {
    var price = Number(pricePaise) || 0;
    var token = Number(tokenPaise) || 0;
    return Math.max(0, price - token);
  }

  /**
   * Validates whether a lead stage exists in the pipeline lifecycle.
   * @param {string} stage
   * @return {boolean}
   */
  function isValidStage(stage) {
    return VALID_STAGES.indexOf(stage) > -1;
  }

  /**
   * Sequential id with a prefix, e.g. formatId('LEAD', 7) → "LEAD-0007". The counter is kept by
   * Code.gs in Script Properties under the script lock (4 random hex digits repeat after a few
   * hundred records).
   */
  function formatId(prefix, n, width) {
    var s = String(Math.floor(n));
    while (s.length < (width || 4)) s = '0' + s;
    return prefix + '-' + s;
  }

  return {
    VALID_STAGES: VALID_STAGES,
    calculateCommission: calculateCommission,
    calculateRemainingBalance: calculateRemainingBalance,
    isValidStage: isValidStage,
    formatId: formatId
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PropertyService;
}
