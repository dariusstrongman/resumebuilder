/* assets/member-fetch.js (12-30): a request for the member's own data never goes out as nobody.
   When a page has been open for long and the sign-in cannot be renewed, supabase-js sends the public key instead. The row rules then match nothing, which is
   no error: a delete deletes nothing and answers "fine", a list comes back empty. The page said "is removed" and the job was back after a reload.
     createClient(url, key, { global: { fetch: ATSMemberFetch(key) } })      ATSMemberFetch.who(id) once the page knows whose page it is
   From then on such a request, or one of another member who signed in elsewhere, fails at once with "signed-out" (ATSFriendlyError has the words). */
(function (root) {
  'use strict';
  var member = '';
  function whose(token) { try { return JSON.parse(root.atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } }
  // No line is not "signed out": without one the sign-in could not be renewed either, so ask whether the server is there at all.
  function sayWhy(at, key, send) {
    var no = new TypeError('Failed to fetch'); if (root.navigator && root.navigator.onLine === false) return Promise.reject(no);
    return send.call(root, at.split('/rest/v1/')[0] + '/auth/v1/health', { headers: { apikey: key } }).then(function () { throw new Error('signed-out'); }, function () { throw no; });
  }
  function make(key, real) {
    return function (url, init) {
      var at = String(url && url.url || url), send = real || root.fetch;
      if (member && /\/rest\/v1\//.test(at)) {
        var token = ''; try { token = (new root.Headers(init && init.headers).get('Authorization') || '').replace(/^Bearer\s+/i, ''); } catch (e) {}
        if (!token || token === key || (whose(token) && whose(token) !== member)) return sayWhy(at, key, send);
      }
      return send.call(root, url, init);
    };
  }
  make.who = function (id) { member = id || ''; };
  root.ATSMemberFetch = make;
})(typeof window !== 'undefined' ? window : globalThis);
