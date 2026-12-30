/* assets/made-files.js (12-30): the PDF and Word files our server made for a saved resume, kept in this browser so opening a job again makes no new ones.
   Only the person's own files, on their own device. The key holds the resume's words, so an edited resume is always made anew. At most 12, for 7 days,
   gone at sign-out (assets/account-menu.js). Private windows without storage: it simply finds nothing.
   ATSMadeFiles.get(user, id, words) -> the files or null      .put(user, id, words, files)      .clear() */
(function (root) {
  'use strict';
  var NAME = 'atshack-files', STORE = 'f', MOST = 12, AGE = 7 * 86400000;
  function mark(t) { var a = 5381, b = 52711; t = String(t); for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); a = a * 33 ^ c; b = b * 31 ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36) + t.length; }
  function key(user, id, words) { return user + '|' + id + '|' + mark(words); }
  function open() { return new Promise(function (yes, no) { var r; try { r = root.indexedDB.open(NAME, 1); } catch (e) { return no(e); } r.onupgradeneeded = function () { r.result.createObjectStore(STORE); }; r.onsuccess = function () { yes(r.result); }; r.onerror = r.onblocked = function () { no(r.error); }; }); }
  function run(mode, f) { return open().then(function (db) { return new Promise(function (yes, no) { var t = db.transaction(STORE, mode), out = { v: null }; f(t.objectStore(STORE), out); t.oncomplete = function () { db.close(); yes(out.v); }; t.onerror = t.onabort = function () { db.close(); no(t.error); }; }); }); }
  root.ATSMadeFiles = {
    get: function (user, id, words) { return run('readonly', function (s, out) { var r = s.get(key(user, id, words)); r.onsuccess = function () { var v = r.result; if (v && Date.now() - v.at < AGE) out.v = v.files; }; }).catch(function () { return null; }); },
    put: function (user, id, words, files) {
      return run('readwrite', function (s) {
        var mine = key(user, id, words), rows = [], c = s.openCursor(); s.put({ at: Date.now(), files: files }, mine);
        // older words of this resume, old files, and more than twelve go
        c.onsuccess = function () { var r = c.result; if (r) { rows.push({ k: r.key, at: r.value.at }); return r.continue(); } rows.filter(function (x) { return x.k !== mine; }).sort(function (a, b) { return b.at - a.at; }).forEach(function (x, i) { if (i >= MOST - 1 || Date.now() - x.at > AGE || x.k.indexOf(user + '|' + id + '|') === 0) s.delete(x.k); }); };
      }).catch(function () {});
    },
    clear: function () { return new Promise(function (done) { try { var r = root.indexedDB.deleteDatabase(NAME); r.onsuccess = r.onerror = r.onblocked = done; } catch (e) { done(); } setTimeout(done, 800); }); }
  };
})(window);
