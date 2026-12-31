/* assets/other-devices.js: after a password change, sign out every other device of this account. This device stays signed in.
     ATSOtherDevices.signOut(sb) -> true when it is done, false when it could not be done (the password is changed either way)
   Never throws and answers within 15 seconds. Used by account.html and reset-password.html: every page that sets a password needs it. */
(function (root) {
  'use strict';
  async function work(auth) {
    var out = await auth.signOut({ scope: 'others' });
    if (out && out.error) return false;
    // supabase-js also calls it fine when the server refused this device's own sign-in: then nothing was signed out. So ask once whether it still counts.
    var me = await auth.getUser();
    return !!(me && !me.error && me.data && me.data.user);
  }
  root.ATSOtherDevices = {
    signOut: function (sb) {
      var timer, late = new Promise(function (yes) { timer = setTimeout(function () { yes(false); }, 15000); });
      return Promise.race([work(sb.auth).catch(function () { return false; }), late]).then(function (ok) { clearTimeout(timer); return ok; });
    },
    DONE: 'Password changed. Your other devices will be signed out within an hour.',
    NOT: 'Password changed. Your other devices could not be signed out.'
  };
})(window);
