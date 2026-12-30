/* assets/made-files.js (12-30): the PDF and Word files our server made for a saved resume, kept only in this tab, so opening a job again makes no new ones.
   They are gone when the tab closes, at sign-out (assets/account-menu.js clears every "atshack:" entry), when the sign-in has expired, and when another person
   is signed in here (only() below). The key holds the resume's words, so an edited resume is made anew. At most 1.5 million characters in all, so the
   drafts that share this storage keep their room; a file set that does not fit is simply not kept.
   ATSMadeFiles.only(user or '')   .get(user, id, words) -> the files or null   .put(user, id, words, files) */
(function (root) {
  'use strict';
  var P = 'atshack:files:', ROOM = 1500000;
  function mark(t) { var a = 5381, b = 52711; t = String(t); for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = a * 33 ^ c; b = b * 31 ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length; }
  function mine() { return Object.keys(root.sessionStorage).filter(function (k) { return k.indexOf(P) === 0; }); }
  function safely(f, or) { try { return f(); } catch (e) { return or; } }
  root.ATSMadeFiles = {
    only: function (user) { safely(function () { mine().forEach(function (k) { if (!user || k.indexOf(P + user + ':') !== 0) root.sessionStorage.removeItem(k); }); }); },
    get: function (user, id, words) { return safely(function () { var v = user && root.sessionStorage.getItem(P + user + ':' + id + ':' + mark(words)); return v ? JSON.parse(v).files : null; }, null); },
    put: function (user, id, words, files) {
      safely(function () {
        var s = root.sessionStorage, text = JSON.stringify({ at: Date.now(), files: files }); if (!user || text.length > ROOM) return;
        mine().forEach(function (k) { if (k.indexOf(P + user + ':' + id + ':') === 0) s.removeItem(k); });      // the same resume with older words
        var old = mine().map(function (k) { return { k: k, n: s.getItem(k).length, at: safely(function () { return JSON.parse(s.getItem(k)).at; }, 0) }; }).sort(function (a, b) { return a.at - b.at; }), used = old.reduce(function (n, x) { return n + x.n; }, 0);
        while (old.length && used + text.length > ROOM) { var x = old.shift(); s.removeItem(x.k); used -= x.n; }
        s.setItem(P + user + ':' + id + ':' + mark(words), text);
      });
    }
  };
})(window);
