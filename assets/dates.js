/* dates.js (12-10): the ONE helper for date-only values (applied date, follow-up date, any <input type="date">).
   A date-only value is a calendar day, not an instant. It is always read from its "yyyy-mm-dd" prefix and built
   as a LOCAL date, and always written back as local "yyyy-mm-dd". Never `new Date('yyyy-mm-dd')` (that is UTC
   midnight, the day before in the US) and never `toISOString().slice(0,10)` (that is the UTC day).
   Checked by scripts/check-dates.mjs; round trip tested by scripts/test-dates.mjs (TZ=America/Chicago). */
(function (root) {
  var DAY = /^(\d{4})-(\d{2})-(\d{2})/;
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  /* "2026-12-10", "2026-12-10T00:00:00+00:00" or a Date -> local Date at 00:00 of that calendar day (or null) */
  function parse(v) {
    if (!v) return null;
    if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
    var m = DAY.exec(String(v));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  /* Date (or date-only value) -> "yyyy-mm-dd" in local time */
  function format(v) {
    var d = v instanceof Date ? v : parse(v);
    if (!d || isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function today() { return format(new Date()); }
  var api = { parse: parse, format: format, today: today };
  root.ATSDate = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
