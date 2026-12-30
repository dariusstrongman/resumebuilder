/* assets/replies.js (12-30): "Did they get back to you?" One tap in the dashboard, no email to anybody. The apply server (GET/POST/DELETE replies) counts the days and says
 * when to ask; the page only looks at `ask`. A job has one status, its stage in My jobs: a tap moves the stage, and a stage changed by hand tells the server.
 * Silence is never written down as a no. While the server does not know these calls (404), nothing of this is on the page.
 *
 * ATSReplies.mount(o): o = { base, me: the account's id, token() -> Promise, store, say(text, actions), stand(id) -> { word } | null, before: the node the question stands above } */
(function (root) {
  'use strict';
  var FEW = 5, SAID = { interview: 'Saved: interview.', offer: 'Saved: offer.', no: 'Saved: they said no.' }, STAGE = { interview: { stage: 'interview', reason: '' }, offer: { stage: 'offer', reason: '' }, no: { stage: 'closed', reason: 'rejected' } };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', f); return b; }
  function day(v) { var d = /^\d{4}-\d\d-\d\d$/.test(v || '') ? new Date(v + 'T12:00:00') : new Date(v || NaN); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }

  function mount(o) {
    var store = o.store, on = false, off = false, closing = 0, news = {}, order = [], all = false, last = 0, was = {}, own = {}, wait = {}, said = {}, busy = {}, telling = {}, back = {}, slots = [], part = el('section', 'account-section part rp'), quick = root.ATSRepliesWait || 0;
    part.hidden = true; part.id = 'newsPart'; part.setAttribute('aria-labelledby', 'newsTitle'); o.before.before(part);

    // the server's answer, or { missing: true } when it does not know the call or the job
    async function call(method, path, body, last) {
      var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, last ? 25000 : 15000);      // a delete waits until a running application has stopped
      try {
        var r = await fetch(o.base + '/replies' + (path ? '/' + encodeURIComponent(path) : ''), { method: method, keepalive: !!last, signal: stop.signal, headers: Object.assign({ Authorization: 'Bearer ' + await o.token() }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
        if (r.status === 404) return { missing: true }; var a = r.ok ? await r.json() : null; if (a && a.ok === false && a.reason === 'gone') return { missing: true }; if (!a || a.ok !== true) throw new Error(a && a.reason === 'closing' ? 'closing' : 'server'); return a;
      } finally { clearTimeout(t); }
    }
    function put(r) { if (r && typeof r.id === 'string') news[r.id] = r; }
    function copy() { var m = {}; store.jobs().forEach(function (j) { m[j.id] = { stage: j.stage, reason: j.reason }; }); return m; }
    function good(a) { if (a.missing) throw new Error('server'); return a; }
    async function fresh() { var a = good(await call('GET', '')); news = {}; a.jobs.forEach(put); }
    async function look() {
      last = Date.now(); var a; try { a = await call('GET', ''); } catch (e) { return; }
      off = !!a.missing; if (off || !Array.isArray(a.jobs)) { on = false; paint(); return; }
      news = {}; a.jobs.forEach(put); a.jobs.forEach(function (r) { if (r.ask && order.indexOf(r.id) < 0) order.push(r.id); });
      if (!on) { was = copy(); on = true; Object.keys(leaving()).forEach(finish); } paint();
    }

    // ---- one answer: the server first, then the stage in My jobs. Undo puts both back
    async function know(j) { if (news[j.id]) return; var a = await call('POST', '', { id: j.id, title: j.title, company: j.company, place: j.place || '', appliedAt: new Date((j.applied || root.ATSDate.today()).slice(0, 10) + 'T12:00:00').getTime() }); put(good(a).job); }
    async function tap(id, status) {
      if (busy[id]) return; var j = store.get(id), old = j && { stage: j.stage, reason: j.reason }, asked = !!(news[id] && news[id].ask), same = !asked && !!news[id] && news[id].status === status; busy[id] = true; delete said[id]; paint();
      try {
        if (j) await know(j); var a = await call('POST', id, { status: status }); if (a.missing && j) { delete news[id]; await know(j); same = false; a = await call('POST', id, { status: status }); } put(good(a).job);
        said[id] = { words: SAID[status] || (asked && a.job && a.job.again === true ? 'OK, we\u2019ll ask again later.' : 'OK.'), old: STAGE[status] ? old : null, plain: same };      // the same answer again is no step, so there is nothing to undo
        if (j && STAGE[status]) await stage(id, STAGE[status]);
      } catch (e) { if (!said[id]) said[id] = { bad: 'Not saved. Try again in a minute.' }; }
      delete busy[id]; paint(id);
    }
    async function undo(id) {
      if (busy[id]) return; var s = said[id]; busy[id] = true; paint();
      try { put(good(await call('POST', id, { undo: true })).job); delete said[id]; if (s.old && store.get(id)) await stage(id, s.old); }
      catch (e) { if (said[id]) o.say('Not undone. Try again in a minute.'); }
      delete busy[id]; paint(id);
    }
    async function stage(id, to) {
      own[id] = true;
      try { await store.save(id, to); } catch (e) { o.say('Your answer is saved, but the job in My jobs was not changed. Change its stage there.'); }
      finally { var j = store.get(id); if (j) was[id] = { stage: j.stage, reason: j.reason }; delete own[id]; }
    }

    // ---- a stage changed by hand, here or in another tab
    function changed() {
      if (!on) return; var now = copy();
      Object.keys(now).forEach(function (id) { var a = was[id], b = now[id]; if (!own[id] && (!a || a.stage !== b.stage || a.reason !== b.reason)) later(id, 900); });
      paint();
    }
    // A job is removed: first here, on our server, then in My jobs. What was pressed is noted, so a tab closed too early finishes at the next visit
    var LEFT = 'atsRepliesLeaving';
    function leaving() { try { var a = JSON.parse(localStorage.getItem(LEFT) || 'null'); return a && a.user === o.me ? a.ids : {}; } catch (e) { return {}; } }
    function note(id, yes) { var ids = leaving(); if (yes) ids[id] = 1; else delete ids[id]; try { if (Object.keys(ids).length) localStorage.setItem(LEFT, JSON.stringify({ user: o.me, ids: ids })); else localStorage.removeItem(LEFT); } catch (e) {} }
    async function leave(id) {
      if (off) return; note(id, true); for (var k = 0; k < 160 && (telling[id] || busy[id]); k++) await new Promise(function (y) { setTimeout(y, 100); });      // an answer still on its way may not come after the delete
      telling[id] = true;
      try { var a = await call('DELETE', id, undefined, true); delete news[id]; delete was[id]; back[id] = true; note(id, false); return a; }
      catch (e) { if (Date.now() - closing > 5000) note(id, false); throw e; }      // the person is told, and the job stays. A closing tab is no answer: the note stays too
      finally { delete telling[id]; }
    }
    async function finish(id) {
      try { await call('DELETE', id, undefined, true); delete news[id]; note(id, false); if (store.get(id)) await store.drop(id); } catch (e) {}
    }
    function later(id, ms) { clearTimeout(wait[id]); wait[id] = setTimeout(function () { delete wait[id]; tell(id); }, quick || ms); }
    async function tell(id) {
      if (own[id] || busy[id] || telling[id]) return later(id, 900); if (store.isLeaving(id) || store.unsaved().indexOf(id) >= 0) return later(id, 2000);      // a change that is not saved yet may still be taken back
      var j = store.get(id), a = was[id], s = j && j.stage, why = j && j.reason; telling[id] = true;
      try {
        if (!j) return void delete was[id];
        if (a && a.stage === s && a.reason === why) return;
        delete said[id]; await fresh(); var r = news[id], stand = o.stand(id), open = stand && ['Filling in', 'Ready for you', 'Sending', 'Needs you'].indexOf(stand.word) >= 0, to = s === 'interview' ? 'interview' : s === 'offer' || s === 'closed' && why === 'accepted' ? 'offer' : s === 'closed' && why === 'rejected' ? 'no' : '';
        if (s === 'closed' && (why === 'ghosted' || why === 'withdrawn') || s === 'saved' && r && r.by === 'person') { if (r) { await call('DELETE', id); delete news[id]; } }      // silence is never sent as a no
        else if (to) { if (!r && back[id]) { await know(j); r = news[id]; } if (r && r.status !== to) put(good(await call('POST', id, { status: to })).job); }
        else if (s === 'applied' && !r) { if (!open) await know(j); }
        else if (s === 'applied') for (var k = 0; k < 10 && STAGE[r.status] && r.undo; k++) { put(good(await call('POST', id, { undo: true })).job); r = news[id]; }
        was[id] = { stage: s, reason: why }; delete back[id];
      } catch (e) {}      // nothing to say: the stage itself is saved, the question stays away while it is not Applied, and the next change tells it again
      finally { delete telling[id]; paint(); }
    }

    // ---- the question on top of My jobs
    function mark(status, words, id, who) { var b = button('job-btn', words, function () { tap(id, status); }); b.disabled = !!busy[id]; b.setAttribute('aria-label', words + ': ' + who); return b; }
    function answer(id, box) {      // what was just said, with its way back
      var s = said[id], p = el('span', s.bad ? 'rp__bad' : 'rp__done', s.bad || s.words); p.setAttribute('role', 'status'); box.append(p); if (s.bad || s.plain) return;
      var b = button('job-btn', 'Undo', function () { undo(id); }); b.disabled = !!busy[id]; b.dataset.undo = id; box.append(b);
    }
    function open(id) { var j = store.get(id), r = news[id]; return !!r && !!j && (said[id] && !said[id].bad || r.ask === true && j.stage === 'applied'); }
    function row(id) {
      var r = news[id], li = el('li', 'due'), text = el('span', 'due__text'), acts = el('span', 'due__acts'), co = r.company || 'they', at = day(r.sentAt);
      li.dataset.news = id; text.append(el('strong', '', 'Did ' + co + ' get back to you?'), el('span', 'rp__sub', [r.title, at && (r.by === 'person' ? 'applied ' : 'sent ') + at].filter(Boolean).join(', ')));
      if (said[id] && !said[id].bad) answer(id, acts);
      else { if (said[id]) answer(id, text); [['interview', 'Interview'], ['no', 'They said no'], ['nothing', 'Nothing yet']].forEach(function (x) { acts.append(mark(x[0], x[1], id, r.company || r.title)); }); }
      li.append(text, acts); return li;
    }
    function paint(id) {
      var f = document.activeElement, inside = id && (part.contains(f) || f === document.body), list = on ? order.filter(open) : [], keepAll = part.contains(f) && f.dataset.more;
      part.hidden = !list.length;
      if (!list.length) part.replaceChildren();
      else {
        var h = el('h2', '', 'Any news on these?'), ul = el('ul', 'due-list'); h.id = 'newsTitle'; h.tabIndex = -1; (all ? list : list.slice(0, FEW)).forEach(function (x) { ul.append(row(x)); }); part.replaceChildren(h, el('p', '', 'One tap each. You can change it any time.'), ul);
        if (list.length > FEW) { var m = button('jobs-more', all ? 'Show fewer' : 'Show ' + (list.length - FEW) + ' more', function () { all = !all; paint(); }); m.dataset.more = '1'; m.setAttribute('aria-expanded', String(all)); part.append(m); if (keepAll) m.focus({ preventScroll: true }); }
        if (inside) { var to = part.querySelector('[data-news="' + root.CSS.escape(id) + '"] button') || h; to.focus({ preventScroll: true }); }
      }
      slots = slots.filter(function (z) { return z.node.isConnected; }); slots.forEach(function (z) { fill(z, id); });
    }

    // ---- on one job
    function fill(z, id) {
      var j = store.get(z.id), s = said[z.id], stand = o.stand(z.id), had = id === z.id && (z.node.contains(document.activeElement) || document.activeElement === document.body); if (!j) return z.node.replaceChildren();
      var unsure = stand && stand.word === 'Not confirmed' && j.stage === 'saved', show = on && (unsure || ['applied', 'interview', 'offer'].indexOf(j.stage) >= 0 || s && !s.bad), key = [show, unsure, j.stage, z.open, busy[z.id], s && (s.words || s.bad), (news[z.id] || {}).status].join('|'); if (key === z.key) return; z.key = key; z.node.replaceChildren(); if (!show) return;
      if (unsure) return void z.node.append(button('job-btn', 'I did apply', function () { this.disabled = true; store.save(z.id, { stage: 'applied' }).catch(function () { z.key = ''; paint(); o.say('Not saved. Try again in a minute.'); }); }), el('p', '', 'We could not confirm that this one went through.'));
      if (s) { answer(z.id, z.node); if (!s.bad) { var u = z.node.querySelector('button'); if (had && u) u.focus({ preventScroll: true }); return; } }
      if (z.open) [['interview', 'Interview'], ['no', 'They said no'], j.stage === 'applied' && ['nothing', 'Nothing yet'], ['offer', 'Offer']].filter(Boolean).forEach(function (x) { z.node.append(mark(x[0], x[1], z.id, j.company || j.title)); });
      else { var b = button('job-btn', 'I got a reply', function () { z.open = true; fill(z); z.node.querySelector('button').focus({ preventScroll: true }); }); z.node.append(b); if ((news[z.id] || {}).status === 'nothing' && j.stage === 'applied') z.node.append(el('p', '', 'No reply yet')); }
    }
    function slot(after, j) { var n = el('div', 'rp-slot'); after.after(n); var z = { node: n, id: j.id, open: false, key: '' }; delete said[j.id]; slots.push(z); fill(z); }

    root.addEventListener('beforeunload', function () { closing = Date.now(); }); store.onChange(changed);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 300000) look(); });
    look();
    return { slot: slot, look: look, leave: leave, paint: function () { paint(); } };
  }
  root.ATSReplies = { mount: mount };
})(window);
