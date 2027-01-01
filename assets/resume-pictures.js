/* resume-pictures.js (12-31): the first pages of the saved resumes, remembered in this browser (IndexedDB), so a card shows its real page at once on the next visit.
   var pics = ATSResumePictures.open(userId);      it never throws and never says anything: when the browser has no room or no IndexedDB, every page is simply drawn again.
     pics.ready([{ id, stamp }])  -> Promise: these are read and decoded, and may be taken
     pics.take(id, stamp)         -> a canvas, or null. stamp = the words and the page choice: other words never get the old picture
     pics.put(id, stamp, canvas)  keeps the finished page
     pics.only(ids)               the resumes there are now: the pictures of all others are deleted, and none is kept for them later
     pics.drop(id)                this one is out of date
     pics.clear()                 -> Promise. all of them
   The picture only, never the file or the words. At most 40, for 7 days. Another person signed in, or nobody: assets/so-attrib.js deletes all of it on the next page of any kind,
   and in every open tab at once; Sign out (assets/account-menu.js) waits for that. Checked by scripts/test-resume-pictures.mjs. */
(function (root) {
  var NAME = 'atshack-pictures', FLAG = 'atsPictures', TOKEN = 'sb-jjiizicwjldusuteffnb-auth-token', LOOK = 1, MOST = 40, OLD = 7 * 86400000;      // LOOK: one higher when all files get a new look
  function who() { try { var t = JSON.parse(localStorage.getItem(TOKEN)); t = t.currentSession || t; return t.access_token && t.user.id || ''; } catch (e) { return ''; } }
  function sum(s) {      // 53 bits and the length
    var a = 0xdeadbeef, b = 0x41c6ce57, i = 0, c; for (; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909);
    return LOOK + '.' + s.length + '.' + (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  function copy(from) { var c = document.createElement('canvas'); c.className = 'paper__page'; c.width = from.width; c.height = from.height; c.getContext('2d', { alpha: false }).drawImage(from, 0, 0); return c; }

  function open(user) {
    var db = null, now = {}, there = null, off = !user || !root.indexedDB;      // now: id -> { stamp, page }, what this page has at hand
    function mine() { return !off && who() === user; }
    function base() {
      return db = db || new Promise(function (yes, no) {
        var q = indexedDB.open(NAME, 1); q.onupgradeneeded = function () { q.result.createObjectStore('p', { keyPath: ['user', 'id'] }); };
        q.onerror = function () { db = null; no(q.error); };
        q.onsuccess = function () { var d = q.result; d.onclose = function () { db = null; }; d.onversionchange = function () { d.close(); db = null; now = {}; }; yes(d); };      // deleted from another tab or by Sign out: let go at once
      });
    }
    // one step in the store. work(store) runs only while this person is the one signed in
    function step(mode, work) {
      if (!mine()) return Promise.resolve();
      return base().then(function (d) {
        return new Promise(function (yes, no) {
          if (!mine()) return yes(); if (mode === 'readwrite') try { localStorage.setItem(FLAG, user); } catch (e) { return yes(); }      // without the mark nobody would know that there is something to delete
          var t = d.transaction('p', mode), out = work(t.objectStore('p')); t.oncomplete = function () { yes(out && out.result); }; t.onerror = t.onabort = function () { no(t.error); };
        });
      }).catch(function () {});
    }
    function tidy() {      // somebody else's, too old, of a deleted resume, more than 40: gone
      return step('readwrite', function (s) {
        var left = [], q = s.openCursor(); q.onsuccess = function () {
          var c = q.result, v = c && c.value; if (!c) { left.sort(function (a, b) { return b.at - a.at; }).slice(MOST).forEach(function (x) { s.delete(x.key); }); return; }
          if (v.user !== user || Date.now() - v.at > OLD || there && !there[v.id]) c.delete(); else left.push({ key: c.primaryKey, at: v.at }); c.continue();
        };
      });
    }
    return {
      ready: function (list) {
        return Promise.all(list.map(function (x) {
          var stamp = sum(x.stamp), had = now[x.id]; if (had && had.stamp === stamp) return;
          return step('readonly', function (s) { return s.get([user, x.id]); }).then(function (v) {
            if (!v || v.user !== user || v.stamp !== stamp || Date.now() - v.at > OLD) return;
            return createImageBitmap(new Blob([v.png], { type: 'image/png' })).then(function (b) { if (mine()) now[x.id] = { stamp: stamp, page: copy(b) }; b.close(); });
          }).catch(function () {});
        }));
      },
      take: function (id, stamp) { var x = now[id]; if (!x || !mine() || x.stamp !== sum(stamp)) return null; try { return copy(x.page); } catch (e) { return null; } },
      put: function (id, stamp, canvas) {
        if (!mine() || there && !there[id]) return; stamp = sum(stamp);
        try { var x = now[id] = { stamp: stamp, page: copy(canvas) }; x.page.toBlob(function (png) { if (!png) return; png.arrayBuffer().then(function (raw) {      // the bytes: a private window of Safari stores no Blob
          if (now[id] === x) return step('readwrite', function (s) { s.put({ user: user, id: id, stamp: stamp, at: Date.now(), png: raw }); }).then(tidy);
        }).catch(function () {}); }); } catch (e) {}
      },
      only: function (ids) { there = {}; ids.forEach(function (id) { there[id] = 1; }); Object.keys(now).forEach(function (id) { if (!there[id]) delete now[id]; }); tidy(); },
      drop: function (id) { delete now[id]; step('readwrite', function (s) { s.delete([user, id]); }); },
      clear: function () { now = {}; return step('readwrite', function (s) { s.clear(); }); }
    };
  }
  root.ATSResumePictures = { open: open };
})(window);
