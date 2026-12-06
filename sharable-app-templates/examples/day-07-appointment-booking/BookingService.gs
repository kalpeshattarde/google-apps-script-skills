/**
 * BookingService.gs - Core appointment scheduling & slot calculation engine.
 * Handles deterministic slot intervals, buffer time accounting, and overlap detection.
 */

var BookingService = (function () {
  'use strict';

  /**
   * Convert "HH:MM" (24-hour) string to minutes from midnight.
   * @param {string} timeStr - e.g. "09:30"
   * @return {number}
   */
  function timeToMinutes(timeStr) {
    if (!timeStr || typeof timeStr !== 'string') return 0;
    var parts = timeStr.split(':');
    var h = parseInt(parts[0], 10) || 0;
    var m = parseInt(parts[1], 10) || 0;
    return h * 60 + m;
  }

  /**
   * Convert minutes from midnight to "HH:MM" 24-hour string.
   * @param {number} totalMinutes
   * @return {string}
   */
  function minutesToTime(totalMinutes) {
    var h = Math.floor(totalMinutes / 60);
    var m = totalMinutes % 60;
    var hh = h < 10 ? '0' + h : String(h);
    var mm = m < 10 ? '0' + m : String(m);
    return hh + ':' + mm;
  }

  /**
   * Format "HH:MM" to human-readable "9:30 AM" display format.
   * @param {string} timeStr - "09:30"
   * @return {string}
   */
  function formatTimeDisplay(timeStr) {
    var min = timeToMinutes(timeStr);
    var h = Math.floor(min / 60);
    var m = min % 60;
    var ampm = h >= 12 ? 'PM' : 'AM';
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    var mm = m < 10 ? '0' + m : String(m);
    return h12 + ':' + mm + ' ' + ampm;
  }

  /**
   * Checks whether two time intervals overlap.
   * Open interval check: [startA, endA) and [startB, endB)
   */
  function intervalsOverlap(startA, endA, startB, endB) {
    return Math.max(startA, startB) < Math.min(endA, endB);
  }

  /**
   * Computes available slots for a given schedule window and busy blocks.
   * @param {Object} options
   * @param {string} options.workStart - e.g. "09:00"
   * @param {string} options.workEnd - e.g. "17:00"
   * @param {number} options.slotDuration - in minutes (e.g. 45)
   * @param {number} options.bufferMinutes - buffer between appointments (e.g. 15)
   * @param {Array<{start: string, end: string}>} options.busyIntervals - existing bookings
   * @param {number} [options.earliestStartMinutes] - no slot may start before this (e.g. now, for today)
   * @return {Array<{start: string, end: string, display: string}>}
   */
  function computeAvailableSlots(options) {
    var workStartMin = timeToMinutes(options.workStart || '09:00');
    var workEndMin = timeToMinutes(options.workEnd || '17:00');
    var duration = options.slotDuration || 30;
    var buffer = options.bufferMinutes || 0;
    var busy = options.busyIntervals || [];
    var earliest = options.earliestStartMinutes || 0;

    var busyRanges = busy.map(function (b) {
      return {
        start: timeToMinutes(b.start),
        // Add buffer after appointment so staff has prep time
        end: timeToMinutes(b.end) + buffer
      };
    });

    var available = [];
    var cursor = workStartMin;

    while (cursor + duration <= workEndMin) {
      var candidateEnd = cursor + duration;
      // Check if candidate slot plus buffer overlaps any existing busy range
      var candidateWithBufferEnd = candidateEnd + buffer;
      var hasConflict = false;

      for (var i = 0; i < busyRanges.length; i++) {
        var b = busyRanges[i];
        // If candidate [cursor, candidateWithBufferEnd) overlaps [b.start, b.end)
        if (intervalsOverlap(cursor, candidateWithBufferEnd, b.start, b.end)) {
          hasConflict = true;
          break;
        }
      }

      if (!hasConflict && cursor >= earliest) {
        var startStr = minutesToTime(cursor);
        var endStr = minutesToTime(candidateEnd);
        available.push({
          start: startStr,
          end: endStr,
          display: formatTimeDisplay(startStr) + ' - ' + formatTimeDisplay(endStr)
        });
      }

      // Advance by step: either slot duration + buffer, or fixed grid step (e.g. 15 or 30 min)
      // Standard booking systems advance by duration + buffer, or 30-min grid intervals
      cursor += duration + buffer;
    }

    return available;
  }

  /**
   * Generates a unique tracking Booking ID, e.g. "BK-20261113-A8F2C41D" (8 random hex digits:
   * about 4 billion per day, so two bookings practically never share one).
   * Randomness comes from Utilities.getUuid() (a random UUID), not Math.random.
   */
  function generateBookingId(dateStr) {
    var prefix = dateStr ? dateStr.replace(/-/g, '') : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd');
    return 'BK-' + prefix + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 8).toUpperCase();
  }

  /**
   * Generates a 32-character hex cancellation code from a random UUID. Whoever holds it can cancel
   * the booking, so it must not be guessable (Math.random is predictable).
   */
  function generateCancellationToken() {
    return Utilities.getUuid().replace(/-/g, '').toLowerCase();
  }

  return {
    timeToMinutes: timeToMinutes,
    minutesToTime: minutesToTime,
    formatTimeDisplay: formatTimeDisplay,
    intervalsOverlap: intervalsOverlap,
    computeAvailableSlots: computeAvailableSlots,
    generateBookingId: generateBookingId,
    generateCancellationToken: generateCancellationToken
  };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = BookingService;
}
