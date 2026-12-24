/* One safe "go here after sign-in" rule for every page that reads ?next= (B-003, 12-24).
 * Same origin only. Refuses backslashes, tabs/newlines/control characters, "//", other schemes and anything that
 * resolves to another host, so /login.html?next=/\evil.example, /%09/evil.example and //evil.example all fall back. */
(function (root) {
  'use strict';
  function safeNext(raw, origin, fallback) {
    fallback = fallback || '/account.html';
    if (typeof raw !== 'string' || !raw) return fallback;
    if (/[\u0000-\u001f\u007f-\u009f\\]/.test(raw)) return fallback;
    if (/%(5c|09|0a|0d|00|2f)/i.test(raw.split('?')[0])) return fallback;
    if (raw.charAt(0) !== '/' || raw.charAt(1) === '/') return fallback;
    var base = origin || (root.location && root.location.origin) || 'https://www.atshack.com';
    try {
      var u = new URL(raw, base);
      if (u.origin !== new URL(base).origin || u.pathname.slice(0, 2) === '//') return fallback;
      return u.pathname + u.search + u.hash;
    } catch (e) { return fallback; }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { safeNext: safeNext };
  root.ATSSafeNext = safeNext;
})(typeof window !== 'undefined' ? window : globalThis);
