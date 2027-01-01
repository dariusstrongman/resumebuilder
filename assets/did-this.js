/* did-this.js (01-01): "I have done this", said once on a job, kept in the person's account (migrations/did_this.sql) until they remove it. Free on every plan.
   var did = ATSDidThis.make({ sb, user, first, say })   first: what ATSDidThis.first(sb, id) answered at page load
   did.ok   false: the table did not answer. Then nothing can be said and nothing is claimed      did.all() -> ['Cable management']      did.has(t)
   did.add(t), did.remove(t) -> Promise, refused when it was not saved      did.onChange(f)      did.card(host)   the list on the Resumes page      did.bring()   the notes an earlier version kept in this browser
   ATSDidThis.read()   the same list on a page without the dashboard (Tailor); [] when nobody could say
   ATSDidThis.asked(check, posting, things, resume)   the things this posting asks for that the resume does not show. check: ATSPosting.check (assets/posting-match.js), so other common names count
   ATSDidThis.put(resume, things)   the resume text that is sent: one line with their own confirmed skills. Never a job, a duty, a number or a date: where it belongs is decided by the engine
   A license, a certificate, a degree, years or a clearance is never claimed by a tap: PAPER here, the matcher's own kinds in core.mjs. */
(function (root) {
  'use strict';
  var TABLE = 'did_this', MOST = 120, MARK = 'Confirmed skills: ';
  var PAPER = /\b(licen[sc]\w*|certif\w*|certs?|degree|diploma|ged|bachelor\w*|master'?s|associate'?s|doctorate|ph\.?d|clearance|\d+\+? ?(?:years?|yrs?))\b/i;
  function low(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim(); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim().slice(0, MOST); }
  function first(sb, id) { return Promise.resolve(sb.from(TABLE).select('id, thing').eq('user_id', id).order('created_at', { ascending: false }).limit(200)); }

  function make(o) {
    var ok = !!o.first && !o.first.error && Array.isArray(o.first.data), rows = ok ? o.first.data.slice() : [], told = [], line = Promise.resolve();
    function changed() { told.forEach(function (f) { f(); }); }
    function at(t) { return rows.filter(function (r) { return low(r.thing) === low(t); }); }
    function inTurn(f) { var p = line.then(f); line = p.catch(function () {}); return p; }      // two quick presses are saved in the order they were made
    async function reload() { var was = JSON.stringify(rows), r = await first(o.sb, o.user.id).catch(function (e) { return { error: e }; }); if (r.error) return; rows = r.data || []; if (JSON.stringify(rows) !== was) changed(); }
    function add(t) {
      return inTurn(async function () {
        t = clean(t); if (!ok || !t) throw new Error('not saved'); if (at(t).length) return;
        var r = await o.sb.from(TABLE).insert({ user_id: o.user.id, thing: t }).select('id, thing'); if (r.error && r.error.code === '23505') return reload();      // said in another tab already
        if (r.error || !r.data || !r.data.length) throw r.error || new Error('not saved'); rows.unshift(r.data[0]); changed();
      });
    }
    function remove(t) {
      return inTurn(async function () {
        var ids = at(t).map(function (r) { return r.id; }); if (!ids.length) return;
        var r = await o.sb.from(TABLE).delete().eq('user_id', o.user.id).in('id', ids).select('id'); if (r.error) throw r.error; rows = rows.filter(function (x) { return ids.indexOf(x.id) < 0; }); changed();
      });
    }
    async function bring() {
      var K = 'atsJobOwn:', mine = K + o.user.id, old = {}; if (!ok) return;
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(K) === 0 && k !== mine) localStorage.removeItem(k); }); old = JSON.parse(localStorage.getItem(mine) || '{}') || {}; } catch (e) { return; }
      var list = Object.keys(old).filter(function (k) { return old[k] && old[k].text && !PAPER.test(k); });
      try { for (var i = 0; i < list.length; i++) await add(list[i].charAt(0).toUpperCase() + list[i].slice(1)); localStorage.removeItem(mine); } catch (e) {}      // not saved: they stay for the next visit
    }
    function card(host) {
      function draw(said) {
        host.hidden = !rows.length; if (!rows.length) return host.replaceChildren(); var ul = el('ul', 'did-list');
        rows.forEach(function (r) {
          var li = el('li', '', r.thing), b = el('button', 'did-x'); b.type = 'button'; b.setAttribute('aria-label', 'Remove ' + r.thing); b.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
          b.addEventListener('click', function () { b.disabled = true; var n = rows.indexOf(r); remove(r.thing).then(function () { var left = host.querySelectorAll('.did-x'); if (left.length) left[Math.min(n, left.length - 1)].focus(); o.say(r.thing + ' is removed.'); }, function () { b.disabled = false; o.say('It was not removed. Try again.'); }); });
          li.append(b); ul.append(li);
        });
        host.replaceChildren(el('h2', '', 'Things you told us you have done'), el('p', 'own-why', 'Jobs that ask for one count it as yours, and tailoring adds it.'), ul);
      }
      told.push(draw); draw();
    }
    document.addEventListener('visibilitychange', function () { if (ok && document.visibilityState === 'visible') reload(); });
    return { ok: ok, all: function () { return rows.map(function (r) { return r.thing; }); }, has: function (t) { return at(t).length > 0; }, add: add, remove: remove, bring: bring, card: card, onChange: function (f) { told.push(f); } };
  }

  // ---- Tailor: read once, with the sign-in that is in this browser
  async function read() {
    try {
      var s = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null'); s = s && (s.currentSession || s); if (!s || !s.access_token || !s.user || s.expires_at * 1000 < Date.now() + 5000) return [];
      var r = await fetch(root.SUPABASE_URL + '/rest/v1/' + TABLE + '?select=thing&order=created_at.desc&limit=200&user_id=eq.' + encodeURIComponent(s.user.id), { headers: { apikey: root.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + s.access_token } });
      return r.ok ? (await r.json()).map(function (x) { return x.thing; }) : [];
    } catch (e) { return []; }
  }

  function asked(check, posting, things, resume) {
    if (!things.length || String(posting || '').trim().length < 50) return []; var skill = function (s) { return !/^(paper|school|years)$/.test(s.kind); };
    var any = function (r, t) { return r.skills.filter(function (s) { return skill(s) && (s.status === 'have' || t.some(function (x) { return low(x) === low(s.label); })); }); }, all = any(check(posting, things.join('\n')), things); if (!all.length) return [];
    var shown = {}, out = [], got = {}; check(posting, resume || '').skills.forEach(function (s) { if (s.status === 'have') shown[s.label] = 1; });
    things.forEach(function (t) { any(check(posting, t), [t]).forEach(function (s) { if (shown[s.label] || got[s.label]) return; got[s.label] = 1; var word = low(s.label) === low(t) ? s.label : t; if (out.indexOf(word) < 0) out.push(word); }); });      // their own word for it, which is what they confirmed
    return out;
  }
  function put(text, things) {
    text = String(text || ''); if (!things.length) return text; var l = text.split('\n'), line = MARK + things.join(', ');
    var name = '(?:(?:core|key|technical|professional|relevant|additional|hard|other)\\s+)*(?:skills?|competenc(?:y|ies)|expertise|areas of expertise)(?:\\s*(?:&|and|,)\\s*[\\p{L}]+){0,3}', alone = new RegExp('^[\\s*#_]*' + name + '[\\s*#_:]*$', 'iu'), led = new RegExp('^[\\s*#_]*' + name + '[*_]*\\s*:[*_]*\\s*\\S', 'iu');
    for (var i = 0; i < l.length; i++) if (alone.test(l[i])) { l.splice(i + 1, 0, line); return l.join('\n'); }
    for (i = 0; i < l.length; i++) if (led.test(l[i])) { l.splice(i, 0, line); return l.join('\n'); }
    return text.replace(/\s+$/, '') + '\n\nSKILLS\n' + line;
  }
  root.ATSDidThis = { make: make, first: first, read: read, asked: asked, put: put, paper: function (t) { return PAPER.test(t) || String(t).length > MOST; }, low: low, MARK: MARK };
})(typeof window === 'undefined' ? globalThis : window);
