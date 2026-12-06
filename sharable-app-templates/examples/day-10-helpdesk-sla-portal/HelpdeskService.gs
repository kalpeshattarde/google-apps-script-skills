/**
 * HelpdeskService.gs
 * Pure Business Logic Engine for Customer Support SLA & Ticket Management.
 * Zero external dependencies. Fully deterministic and unit-testable.
 */
var HelpdeskService = (function () {
  'use strict';

  var DEFAULT_CONFIG = {
    startHour: 9,      // 09:00 AM
    endHour: 18,       // 06:00 PM (9 business hours per day)
    workDays: [1, 2, 3, 4, 5] // Monday through Friday (0 = Sunday, 6 = Saturday)
  };

  var PRIORITY_TARGETS = {
    P1: { label: 'P1 - Critical', responseHours: 1, resolutionHours: 4 },
    P2: { label: 'P2 - High', responseHours: 2, resolutionHours: 8 },
    P3: { label: 'P3 - Medium', responseHours: 4, resolutionHours: 24 },
    P4: { label: 'P4 - Low', responseHours: 8, resolutionHours: 48 }
  };

  /**
   * Helper to check if a Date is on an active business day.
   */
  function isWorkDay(date, workDays) {
    return workDays.indexOf(date.getDay()) !== -1;
  }

  /**
   * Advances a Date to 09:00 AM of the next available business day.
   */
  function advanceToNextWorkDayStart(date, config) {
    var d = new Date(date.getTime());
    d.setDate(d.getDate() + 1);
    d.setHours(config.startHour, 0, 0, 0);
    while (!isWorkDay(d, config.workDays)) {
      d.setDate(d.getDate() + 1);
    }
    return d;
  }

  /**
   * Snaps a timestamp forward into valid business hours.
   */
  function snapToBusinessHours(date, config) {
    var d = new Date(date.getTime());
    d.setSeconds(0, 0);

    // If on weekend, advance to next Monday morning
    while (!isWorkDay(d, config.workDays)) {
      d.setDate(d.getDate() + 1);
      d.setHours(config.startHour, 0, 0, 0);
    }

    var h = d.getHours();
    var m = d.getMinutes();

    // Before business start
    if (h < config.startHour) {
      d.setHours(config.startHour, 0, 0, 0);
      return d;
    }

    // After business close -> rolls over to next business day start
    if (h > config.endHour || (h === config.endHour && m > 0)) {
      return advanceToNextWorkDayStart(d, config);
    }

    return d;
  }

  /**
   * Calculates exact SLA deadline string in ISO format taking business hours & weekends into account.
   * @param {string|Date} createdTime - ISO date or Date object
   * @param {number} targetHours - SLA duration in business hours
   * @param {Object} [customConfig] - optional overrides for startHour, endHour, workDays
   * @returns {string} ISO deadline string
   */
  function calculateSlaDeadline(createdTime, targetHours, customConfig) {
    var config = Object.assign({}, DEFAULT_CONFIG, customConfig || {});
    var current = snapToBusinessHours(new Date(createdTime), config);
    var remainingMinutes = Math.round(targetHours * 60);

    while (remainingMinutes > 0) {
      var currentHour = current.getHours();
      var currentMinute = current.getMinutes();
      var minutesLeftToday = (config.endHour * 60) - (currentHour * 60 + currentMinute);

      if (minutesLeftToday <= 0) {
        current = advanceToNextWorkDayStart(current, config);
        continue;
      }

      if (remainingMinutes <= minutesLeftToday) {
        current.setMinutes(current.getMinutes() + remainingMinutes);
        remainingMinutes = 0;
      } else {
        remainingMinutes -= minutesLeftToday;
        current = advanceToNextWorkDayStart(current, config);
      }
    }

    return current.toISOString();
  }

  /**
   * Checks if an SLA deadline is breached.
   * @param {string} deadlineIso
   * @param {string|Date} [nowTime]
   * @returns {boolean}
   */
  function isBreached(deadlineIso, nowTime) {
    if (!deadlineIso) return false;
    var deadline = new Date(deadlineIso).getTime();
    var now = nowTime ? new Date(nowTime).getTime() : Date.now();
    return now > deadline;
  }

  /**
   * Returns remaining minutes or breached minutes with human-readable label.
   */
  function timeRemaining(deadlineIso, nowTime) {
    if (!deadlineIso) return { minutes: 0, isBreached: false, label: 'No SLA' };
    var deadline = new Date(deadlineIso).getTime();
    var now = nowTime ? new Date(nowTime).getTime() : Date.now();
    var diffMinutes = Math.round((deadline - now) / (60 * 1000));

    if (diffMinutes >= 0) {
      var h = Math.floor(diffMinutes / 60);
      var m = diffMinutes % 60;
      var label = h > 0 ? (h + 'h ' + m + 'm remaining') : (m + 'm remaining');
      return { minutes: diffMinutes, isBreached: false, label: label };
    } else {
      var over = Math.abs(diffMinutes);
      var oh = Math.floor(over / 60);
      var om = over % 60;
      var olabel = oh > 0 ? ('Breached by ' + oh + 'h ' + om + 'm') : ('Breached by ' + om + 'm');
      return { minutes: diffMinutes, isBreached: true, label: olabel };
    }
  }

  /**
   * Generates sequential ticket ID.
   * e.g. TKT-2026-0042
   */
  function generateTicketNumber(year, sequenceNumber) {
    var y = year || new Date().getFullYear();
    var seq = String(sequenceNumber || 1);
    while (seq.length < 4) seq = '0' + seq;
    return 'TKT-' + y + '-' + seq;
  }

  /**
   * Returns targets for a priority level.
   */
  function getPriorityTargets(priority) {
    return PRIORITY_TARGETS[priority] || PRIORITY_TARGETS.P3;
  }

  return {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    PRIORITY_TARGETS: PRIORITY_TARGETS,
    calculateSlaDeadline: calculateSlaDeadline,
    isBreached: isBreached,
    timeRemaining: timeRemaining,
    generateTicketNumber: generateTicketNumber,
    getPriorityTargets: getPriorityTargets
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HelpdeskService;
}
