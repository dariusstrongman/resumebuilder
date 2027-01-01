/* assets/jump.js (12-31): the jump box of the dashboard: every page, "Change search", the jobs in the list, the applications and the saved resumes, found by a few letters. Ctrl K (Cmd K), "/" and the button in the bar (#jumpPlace) open it.
 * The keys and the button are heard by account.html from the first paint on; this file is fetched once the page is quiet, or at the first press.
 *
 * var box = ATSJump.mount(o)    o = { host: #jumpHost, can(name) -> may this person open it (feed, jobs, auto, resumes, plan, answers, api, settings, search),
 *   jobs() -> [{ id, title, company, pct }] the jobs loaded in the list, total() -> how many fit in all, applications() -> [{ id, title, company, stage }], resumes() -> [{ id, name }],
 *   go(hash), resume(id), search(): open Change search, find(word): the same with this job filled in }
 * box.open()    opens it, or closes it when it is open
 * Nothing is asked from a server here: what is not loaded is not found, and the line over the jobs says how many of them are.
 * The look: assets/jump.css. */
(function (root) {
  'use strict';
  var PAGES = [['feed', 'Jobs', '', '#feed'], ['jobs', 'Applications', '', '#jobs'], ['auto', 'Autopilot', '', '#autopilot'], ['resumes', 'Resumes', '', '#resumes'], ['plan', 'Plan and billing', '', '#plan'], ['answers', 'My answers', 'What we fill in for you', '#answers'], ['api', 'API', '', '#api'], ['settings', 'Settings', '', '#settings']];
  // what people type when they mean a page (01-01): "cancel" started a search for cancel jobs in place of their own search
  var ALSO = { feed: 'find openings', jobs: 'track tracking applied saved interview offer', auto: 'automatic', resumes: 'cv cover letter pdf download upload', plan: 'cancel price pricing cost billing payment receipt invoice subscription upgrade refund pack', answers: 'agreement agree permission allowed visa', settings: 'password email picture photo account privacy delete profile' };
  var STAGE = { saved: 'Saved', applied: 'Applied', interview: 'Interview', offer: 'Offer', closed: 'Past' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function flat(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  function mount(o) {
    var box = null, input, list, said, found = [], at = 0, came = null;

    function all(q) {
      var out = PAGES.filter(function (p) { return o.can(p[0]); }).map(function (p) { return { group: 'Go to', name: p[1], note: p[2], also: ALSO[p[0]] || '', press: function () { o.go(p[3]); } }; });
      if (o.can('search')) out.push({ group: 'Do', name: 'Change search', note: '', press: o.search });
      var jobs = o.can('feed') ? o.jobs() : [], total = Math.max(jobs.length, o.total() || 0), word = q && total > jobs.length ? 'Jobs, the first ' + jobs.length + ' of ' + total.toLocaleString('en-US') : 'Jobs';
      (q ? jobs : jobs.slice(0, 4)).forEach(function (j) { out.push({ group: word, name: j.title || 'Job', note: [j.company, j.pct > 0 ? Math.round(j.pct) + '%' : ''].filter(Boolean).join(', '), press: function () { o.go('#feed/' + j.id); } }); });
      if (!q) return out;      // these two only when somebody looks for them
      o.applications().forEach(function (j) { out.push({ group: 'Applications', name: j.title || j.company || 'Job', note: [j.title ? j.company : '', STAGE[j.stage] || ''].filter(Boolean).join(', '), press: function () { o.go('#jobs/' + encodeURIComponent(j.id)); } }); });
      o.resumes().forEach(function (r) { out.push({ group: 'Resumes', name: r.name, note: r.note || '', press: function () { o.resume(r.id); } }); });
      return out;
    }

    function draw() {
      var q = flat(input.value).split(/\s+/).filter(Boolean), group = '', part = null;
      found = all(q.length > 0).filter(function (x) { var s = flat(x.name + ' ' + x.note); return q.every(function (w) { return s.indexOf(w) >= 0; }); });
      var meant = root.ATS_ONE_YES !== true || !q.length || found.length ? [] : all(true).filter(function (x) { return x.also && q.every(function (w) { return w.length > 2 && x.also.split(' ').some(function (a) { return a.indexOf(w) === 0; }); }); });
      var word_ = input.value.replace(/\s+/g, ' ').trim(); if (!found.length && word_.length > 1 && o.find && o.can('feed')) found = [{ group: 'Jobs', name: 'Find ' + word_ + ' jobs', note: '', press: function () { o.find(word_); } }]; found = meant.concat(found);      // a job title is a search, not a dead end
      list.replaceChildren(); at = 0;
      found.forEach(function (x, i) {
        if (x.group !== group) { group = x.group; part = el('div'); part.setAttribute('role', 'group'); var h = el('p', '', group); h.id = 'jumpGroup' + i; part.setAttribute('aria-labelledby', h.id); part.append(h); list.append(part); }
        var b = el('div', 'jump__o', x.name); b.id = 'jumpTo' + i; b.setAttribute('role', 'option'); b.dataset.n = i; if (x.note) b.append(' ', el('small', '', x.note)); part.append(b);
      });
      if (!found.length) list.append(el('p', 'jump__no', 'Nothing found.'));
      list.setAttribute('aria-busy', 'false'); said.textContent = !q.length ? '' : found.length ? found.length + ' found' : 'Nothing found'; list.scrollTop = 0; mark();
    }
    function mark() {
      list.querySelectorAll('[role=option]').forEach(function (b, i) { b.setAttribute('aria-selected', String(i === at)); if (i === at && i) b.scrollIntoView({ block: 'nearest' }); if (i === at && !i) list.scrollTop = 0; });
      if (found.length) input.setAttribute('aria-activedescendant', 'jumpTo' + at); else input.removeAttribute('aria-activedescendant');
    }
    function take(i) {
      var x = found[i]; if (!x) return; came = null; box.close();
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();      // the page that opens takes the focus itself (account.html)
      x.press();
    }
    function build() {
      box = el('dialog', 'jump'); box.setAttribute('aria-label', 'Search or jump to');
      box.innerHTML = '<div class="jump__top"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg><input type="text" inputmode="search" enterkeyhint="go" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="120" role="combobox" aria-expanded="true" aria-controls="jumpList" aria-autocomplete="list" placeholder="Search jobs or jump to a page" aria-label="Search jobs or jump to a page"><button type="button" class="jump__x" aria-label="Close"><kbd aria-hidden="true">Esc</kbd></button></div><div class="jump__l" id="jumpList" role="listbox" aria-label="Results"></div><p class="visually-hidden" role="status"></p>';
      input = box.querySelector('input'); list = box.querySelector('.jump__l'); said = box.querySelector('[role=status]');
      input.addEventListener('input', draw);
      input.addEventListener('keydown', function (e) {
        if (e.isComposing) return; var n = found.length, k = e.key;
        if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); if (n) { at = (at + (k === 'ArrowDown' ? 1 : -1) + n) % n; mark(); } }
        else if (k === 'Enter') { e.preventDefault(); take(at); }
      });
      box.querySelector('.jump__x').addEventListener('click', function () { box.close(); });
      box.addEventListener('click', function (e) { if (e.target === box) return box.close(); var b = e.target.closest('[role=option]'); if (b) take(+b.dataset.n); });
      list.addEventListener('mousedown', function (e) { e.preventDefault(); });      // the cursor stays in the field
      box.addEventListener('close', function () { if (came && came.isConnected && came !== document.body) came.focus({ preventScroll: true }); came = null; });
      root.addEventListener('hashchange', function () { if (box.open) { came = null; box.close(); } });      // Back and Forward leave it too
      o.host.hidden = false; o.host.append(box);
    }
    function open() {
      if (!box) build(); if (box.open) return box.close();
      came = document.activeElement; input.value = ''; box.showModal(); draw(); input.focus({ preventScroll: true });
    }
    return { open: open, shown: function () { return !!box && box.open; } };
  }
  root.ATSJump = { mount: mount };
})(window);
