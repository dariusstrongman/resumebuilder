/* assets/replies.js (12-30): "Did they get back to you?" One tap in the dashboard, no email to anybody. The apply server (GET/POST/DELETE replies) counts the days and says
 * when to ask; the page only looks at `ask`. A job has one status, its stage in My jobs: a tap moves the stage, and a stage changed by hand tells the server.
 * Silence is never written down as a no. While the server does not know these calls (404), nothing of this is on the page.
 *
 * ATSReplies.mount(o): o = { base, token() -> Promise, store, say(text, actions), stand(id) -> { word } | null, before: the node the question stands above } */
(function (root) {
  'use strict';
  var FEW = 5, SAID = { interview: 'Saved: interview.', offer: 'Saved: offer.', no: 'Saved: they said no.' }, STAGE = { interview: { stage: 'interview', reason: '' }, offer: { stage: 'offer', reason: '' }, no: { stage: 'closed', reason: 'rejected' } };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', f); return b; }
  function day(v) { var d = /^\d{4}-\d\d-\d\d$/.test(v || '') ? new Date(v + 'T12:00:00') : new Date(v || NaN); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }

  function mount(o) {
    var store = o.store, on = false, news = {}, order = [], all = false, last = 0, was = {}, own = {}, wait = {}, said = {}, busy = {}, slots = [], part = el('section', 'account-section part rp'), quick = root.ATSRepliesWait || 0;
    part.hidden = true; part.id = 'newsPart'; part.setAttribute('aria-labelledby', 'newsTitle'); o.before.before(part);

    async function call(method, path, body) {
      var stop = new AbortController(), t = setTimeout(function () { stop.abort(); }, 15000);
      try {
        var r = await fetch(o.base + '/replies' + (path ? '/' + encodeURIComponent(path) : ''), { method: method, signal: stop.signal, headers: Object.assign({ Authorization: 'Bearer ' + await o.token() }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
        if (r.status === 404) return { missing: true }; var a = r.ok ? await r.json() : null; if (!a || a.ok !== true) throw new Error('server'); return a;
      } finally { clearTimeout(t); }
    }
    function put(r) { if (r && typeof r.id === 'string') news[r.id] = r; }
    function copy() { var m = {}; store.jobs().forEach(function (j) { m[j.id] = { stage: j.stage, reason: j.reason }; }); return m; }
    async function look() {
      last = Date.now(); var a; try { a = await call('GET', ''); } catch (e) { return; }
      if (a.missing || !Array.isArray(a.jobs)) { on = false; paint(); return; }
      news = {}; a.jobs.forEach(put); a.jobs.forEach(function (r) { if (r.ask && order.indexOf(r.id) < 0) order.push(r.id); });
      if (!on) { was = copy(); on = true; } paint();
    }

    // ---- one answer: the server first, then the stage in My jobs. Undo puts both back
    async function know(j) { if (news[j.id]) return; var a = await call('POST', '', { id: j.id, title: j.title, company: j.company, place: j.place || '', appliedAt: j.applied || root.ATSDate.today() }); if (a.missing) throw new Error('server'); put(a.job); }
    async function tap(id, status) {
      if (busy[id]) return; var j = store.get(id), old = j && { stage: j.stage, reason: j.reason }, asked = !!(news[id] && news[id].ask); busy[id] = true; delete said[id]; paint();
      try {
        if (j) await know(j); var a = await call('POST', id, { status: status }); if (a.missing) throw new Error('server'); put(a.job);
        said[id] = { words: SAID[status] || (asked && a.job && a.job.again === true ? 'OK, we\u2019ll ask again later.' : 'OK.'), old: STAGE[status] ? old : null };
        if (j && STAGE[status]) await stage(id, STAGE[status]);
      } catch (e) { if (!said[id]) said[id] = { bad: 'Not saved. Try again in a minute.' }; }
      delete busy[id]; paint(id);
    }
    async function undo(id) {
      if (busy[id]) return; var s = said[id]; busy[id] = true; paint();
      try { var a = await call('POST', id, { undo: true }); if (a.missing) throw new Error('server'); put(a.job); delete said[id]; if (s.old && store.get(id)) await stage(id, s.old); }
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
      if (!on) return; var now = copy(), left = Object.keys(was).filter(function (id) { return !now[id]; });
      Object.keys(now).forEach(function (id) { if (own[id]) return; var a = was[id], b = now[id]; if (!a || a.stage !== b.stage || a.reason !== b.reason) later(id, 900); });
      if (left.length === 1 && news[left[0]] && !store.failed) later(left[0], 20000);      // one job removed. Undo has its time
      paint();
    }
    function later(id, ms) { clearTimeout(wait[id]); wait[id] = setTimeout(function () { delete wait[id]; tell(id); }, quick || ms); }
    async function tell(id) {
      var j = store.get(id), a = was[id], r = news[id], s = j && j.stage, why = j && j.reason; if (own[id] || busy[id]) return later(id, 900);
      if (j && a && a.stage === s && a.reason === why) return;
      if (j) was[id] = { stage: s, reason: why }; else delete was[id]; delete said[id];
      try {
        var stand = o.stand(id), sent = stand && stand.word !== 'Not confirmed', to = s === 'interview' ? 'interview' : s === 'offer' || s === 'closed' && why === 'accepted' ? 'offer' : s === 'closed' && why === 'rejected' ? 'no' : '';
        if (!j || s === 'closed' && (why === 'ghosted' || why === 'withdrawn') || s === 'saved' && r && r.by === 'person') { if (r) { await call('DELETE', id); delete news[id]; } }
        else if (to && r && r.status !== to) put((await call('POST', id, { status: to })).job);
        else if (s === 'applied' && r) { if (r.undo && r.status && r.status !== 'nothing') put((await call('POST', id, { undo: true })).job); }
        else if (s === 'applied' && !sent) await know(j);
      } catch (e) {}      // nothing to say: the stage itself is saved, and the question stays away while the stage is not Applied
      paint();
    }

    // ---- the question on top of My jobs
    function mark(status, words, id, who) { var b = button('job-btn', words, function () { tap(id, status); }); b.disabled = !!busy[id]; b.setAttribute('aria-label', words + ': ' + who); return b; }
    function answer(id, box) {      // what was just said, with its way back
      var s = said[id], p = el('span', s.bad ? 'rp__bad' : 'rp__done', s.bad || s.words); p.setAttribute('role', 'status'); box.append(p); if (s.bad) return;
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
      if (s) { answer(z.id, z.node); if (!s.bad) { if (had) z.node.querySelector('button').focus({ preventScroll: true }); return; } }
      if (z.open) [['interview', 'Interview'], ['no', 'They said no'], ['nothing', 'Nothing yet'], ['offer', 'Offer']].forEach(function (x) { z.node.append(mark(x[0], x[1], z.id, j.company || j.title)); });
      else { var b = button('job-btn', 'I got a reply', function () { z.open = true; fill(z); z.node.querySelector('button').focus({ preventScroll: true }); }); z.node.append(b); if ((news[z.id] || {}).status === 'nothing' && j.stage === 'applied') z.node.append(el('p', '', 'No reply yet')); }
    }
    function slot(after, j) { var n = el('div', 'rp-slot'); after.after(n); var z = { node: n, id: j.id, open: false, key: '' }; delete said[j.id]; slots.push(z); fill(z); }

    store.onChange(changed);
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - last > 300000) look(); });
    look();
    return { slot: slot, look: look, paint: function () { paint(); } };
  }
  root.ATSReplies = { mount: mount };
})(window);
