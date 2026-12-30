/* assets/job-feed.js (12-30): the "Jobs for you" tab of the dashboard. What the person looks for, the open jobs that fit, and one job with what is
 * on their resume and what is not. The server (supabase/functions/job-feed) decides what a plan may see; this file only draws its answers.
 * THE SWITCH is on the server too: job_feed_settings.enabled, off by default. Off, or no answer: the tab never appears.
 *
 * var feed = ATSJobFeed.mount(o)    o = { host, ask(body) -> Promise of the server's answer, on(yes, total), resumes() -> rows, nameOf(r), text(id) -> Promise,
 *   files(id) -> Promise of the made files, names(files), profile() -> what the account has, store: the person's jobs (assets/jobs.js) or null, price(), cost(),
 *   tailor({ job, posting, resume }), plan(), say(text, actions) }
 * feed.show(id)   the tab was opened; id: one job (phone)      feed.stale()   the resumes changed: ask again when it is next shown
 *
 * The extension fills in the application (extension/HANDOVER-DASHBOARD.md, version 1). A job is Applied only when the person says so.
 * The employer's own text is not shown here, only our short facts and a link to it. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var EXTENSION = root.ATS_EXTENSION || { id: 'haeklaodfpkehjncgkjifleknfaladpc', page: '' };   // page: its Chrome Web Store address. Until it has one, the tab does not promise filled-in applications.
  var PRO = 'Go Pro, $15 a month', PHONE = '(max-width:900px)', WRONG = {
    title: 'Type the job title you want, like "store manager".', place: 'We could not find that place. Type a U.S. city and state, like "Dallas, TX", or a ZIP code.', pay: 'Type the pay as a number, or leave it empty.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? v.toFixed(2) : n(Math.round(v))); }
  function pay(j) {
    if (!j.pay_unit) return '';
    var a = j.pay_min, b = j.pay_max, u = j.pay_unit;
    return (a && b && a !== b ? money(a, u) + ' - ' + money(b, u) : a && !b ? 'From ' + money(a, u) : (b && !a ? 'Up to ' : '') + money(b || a, u)) + (u === 'year' ? ' a year' : u === 'hour' ? ' an hour' : ' a ' + u);
  }
  function posted(v) {
    if (!v) return 'Date not given';
    var p = v.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), t = new Date(), days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 86400000);
    return days <= 0 ? 'Posted today' : days === 1 ? 'Posted yesterday' : days < 30 ? 'Posted ' + days + ' days ago' : 'Posted ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function where(j) { return j.place ? j.place + (j.remote ? ' (remote)' : '') : j.remote ? 'Remote' : ''; }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

  // ---- the extension, over Chrome's own channel. null: not there
  function tell(message, ms) {
    return new Promise(function (done) {
      var c = root.chrome && root.chrome.runtime; if (!c || !c.sendMessage) return done(null);
      var t = setTimeout(done, ms || 1500, null);
      try { c.sendMessage(EXTENSION.id, Object.assign({ v: 1 }, message), function (a) { void c.lastError; clearTimeout(t); done(a || null); }); } catch (e) { clearTimeout(t); done(null); }
    });
  }

  function mount(o) {
    var host = o.host, list = null, open = 0, jobs = {}, sort = 'best', adding = false, editing = false, turn = 0, seen = false, fills = null, picked = {}, sent = {}, note = {}, top = 0, wide = root.matchMedia(PHONE);
    var head = el('div', 'jf-head'), how = el('div', 'jf-how'), line = el('div', 'jf-how'), body = el('div', 'jf-body'), live = el('p', 'jf-live'); live.setAttribute('role', 'status'); host.replaceChildren(head, how, line, body, live);
    var phone = function () { return wide.matches; }, promise = function () { return !!(fills || EXTENSION.page); };   // may we say that applications are filled in?

    async function ask(body) {
      var r = await o.ask(body); if (r && r.ok) return r;
      var e = new Error((r && r.why) || 'server'); e.why = r && r.why; throw e;
    }

    // ================================================================ loading, and what can go wrong
    function bones() {
      var g = el('div', 'jf-grid'), a = el('div', 'jf-card jf-list'), b = el('div', 'jf-card jf-one'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 5; i++) add(a, add(el('div', 'jf-bone'), el('i'), el('i'), el('i')));
      add(b, add(el('div', 'jf-bone jf-bone--big'), el('i'), el('i'), el('i'), el('i'), el('i'))); add(g, a, b); return g;
    }
    function box(title, words, buttons) { var c = el('section', 'jf-card jf-say'); add(c, el('h2', '', title), el('p', '', words)); if (buttons) c.append(add(el('div', 'jf-acts'), buttons[0], buttons[1], buttons[2])); return c; }
    function broken(e) {
      if (e.why === 'off') { o.on(false); return; }
      head.replaceChildren(el('h1', '', 'Jobs for you'));
      body.replaceChildren(box('The jobs did not load', e.why === 'sign-in' ? 'You were signed out. Sign in again to see them.' : 'Your search is safe. Check your connection and try again.', [button('submit-btn submit-btn--inline', 'Try again', function () { load(); })]));
    }
    async function load() {
      var mine = ++turn; seen = true; body.setAttribute('aria-busy', 'true');
      head.replaceChildren(el('h1', '', 'Jobs for you'), el('p', '', 'Looking for jobs that fit')); body.replaceChildren(bones());
      try {
        for (var go = 0; ; go++) {
          var r = await ask({ action: 'list', sort: sort }); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw new Error('slow');
          head.lastChild.textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = null; o.on(true, 0); form(r.start || {}); return; }
        list = r; editing = false; jobs = {}; o.on(true, r.total); draw();
      } catch (e) { if (mine === turn) broken(e); }
      finally { if (mine === turn) body.removeAttribute('aria-busy'); }
    }

    async function more(btn) {      // the next page, under the last job
      if (adding) return; adding = true; btn.disabled = true; btn.textContent = 'Loading'; var had = list.jobs.length, mine = turn;
      try {
        for (var go = 0, r; go < 30; go++) { r = await ask({ action: 'list', sort: sort, page: (list.page || 0) + 1 }); if (!r.checking) break; }
        if (mine !== turn || r.checking) return; var here = {}; list.jobs.forEach(function (j) { here[j.id] = 1; });
        list.page = r.page; list.more = r.more; list.jobs = list.jobs.concat(r.jobs.filter(function (j) { return !here[j.id]; })); draw(); var next = host.querySelectorAll('.jf-job')[had]; if (next) next.focus({ preventScroll: true });
      } catch (e) { btn.disabled = false; btn.textContent = 'Not loaded. Try again'; } finally { adding = false; }
    }

    // ================================================================ what they look for
    function form(p) {
      var had = !!list; editing = true;
      head.replaceChildren(el('h1', '', had ? 'What are you looking for?' : 'Find jobs that fit you'), el('p', '', had ? 'Your jobs change as soon as you save.' : 'Tell us once. We find open jobs and check each one against your resume.'));
      var f = el('form', 'jf-card jf-form'), get = {}, no = ++form.n; f.noValidate = true;
      function field(name, label, input, hint) {
        var d = el('div', 'jf-field'), l = el('label', '', label), bad = el('p', 'jf-bad'); input.id = 'jf' + no + name; l.htmlFor = input.id; bad.id = input.id + 'bad'; bad.hidden = true; get[name] = input; input.bad = bad;
        return add(d, l, input, hint && el('p', 'jf-hint', hint), bad);
      }
      function text(v, ph, max) { var i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; return i; }
      function pick(items, v) { var s = el('select'); items.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = String(v); if (s.selectedIndex < 0) s.selectedIndex = 0; return s; }
      var place = text(p.place, 'Dallas, TX or 75201', 80), towns = el('datalist'); towns.id = 'jf' + no + 'towns'; place.setAttribute('list', towns.id);
      var amount = text(p.pay ? String(+p.pay) : '', 'Any', 12); amount.inputMode = 'decimal';
      add(f, field('title', 'Job title', text(p.title, 'store manager', 120), 'More than one? Put a comma between them.'),
        add(el('div', 'jf-two'), field('place', 'City or ZIP code', place), field('miles', 'How far', pick([[10, '10 miles'], [25, '25 miles'], [50, '50 miles'], [100, '100 miles']], p.miles || 25))),
        add(el('div', 'jf-two'), field('pay', 'Lowest pay (optional)', amount, 'Most jobs do not list their pay. Those still show.'), field('pay_unit', 'Paid by the', pick([['year', 'Year'], ['hour', 'Hour']], p.pay_unit || 'year'))),
        field('remote', 'Remote jobs', pick([['also', 'Show them too'], ['no', 'No remote jobs'], ['only', 'Only remote jobs']], p.remote || 'also')), towns);
      var go = el('button', 'submit-btn', had ? 'Save and show jobs' : 'Show my jobs'), oops = el('p', 'jf-bad'); go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      add(f, oops, add(el('div', 'jf-acts'), go, had && button('jf-plain', 'Cancel', function () { editing = false; draw(); head.querySelector('.jf-change').focus(); })));
      function far() { var only = get.remote.value === 'only'; place.disabled = only; get.miles.disabled = only; } get.remote.addEventListener('change', far); far();
      var wait, last = ''; place.addEventListener('input', function () {
        clearTimeout(wait); var q = place.value.trim(); if (q.length < 2 || /^\d/.test(q) || q === last) return;
        wait = setTimeout(async function () { last = q; try { var r = await ask({ action: 'places', q: q }); if (place.value.trim() === q) towns.replaceChildren.apply(towns, r.places.map(function (x) { var i = el('option'); i.value = x; return i; })); } catch (e) {} }, 220);
      });
      function wrong(name) { ['title', 'place', 'pay'].forEach(function (k) { var i = get[k], on = k === name; i.bad.hidden = !on; i.bad.textContent = on ? WRONG[k] : ''; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', i.bad.id); i.focus(); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } }); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (go.disabled) return; oops.hidden = true;
        var raw = amount.value.replace(/[$,\s]/g, ''), m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(raw);
        if (get.title.value.trim().length < 2) return wrong('title'); if (!place.disabled && !place.value.trim()) return wrong('place'); if (raw && !(m && +m[1] > 0)) return wrong('pay'); wrong('');
        go.disabled = true; go.textContent = 'Saving';
        try {
          await ask({ action: 'save', prefs: { title: get.title.value, place: place.value, miles: +get.miles.value, pay: m ? m[1] * (m[2] ? 1000 : 1) : null, pay_unit: get.pay_unit.value, remote: get.remote.value } });
          open = 0; editing = false; live.textContent = 'Saved.'; load();
        } catch (x) { go.disabled = false; go.textContent = had ? 'Save and show jobs' : 'Show my jobs'; if (WRONG[x.why]) wrong(x.why); else { oops.textContent = 'Not saved. Check your connection and try again.'; oops.hidden = false; } }
      });
      body.replaceChildren(f); if (had) get.title.focus();
    }
    form.n = 0;
    async function widen(change) {      // one press on "50 miles" or "remote too"
      body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: Object.assign({}, list.prefs, change) }); open = 0; load(); } catch (e) { body.removeAttribute('aria-busy'); o.say('Not saved. Check your connection and try again.'); }
    }
    function wider(p, cls) { var to = p.miles < 25 ? 25 : p.miles < 50 ? 50 : 100; return p.remote === 'only' || p.miles >= 100 ? null : button(cls, 'Look within ' + to + ' miles', function () { widen({ miles: to }); }); }

    // ================================================================ the list
    function chips(p) {
      var c = el('div', 'jf-chips'), t = p.title.split(/\s*[,;/]\s*/).filter(Boolean);
      return add(c, el('span', '', t.length > 1 ? t[0] + ' + ' + (t.length - 1) + ' more' : t[0]), p.remote === 'only' ? el('span', '', 'Remote only') : el('span', '', p.place + ', ' + p.miles + ' miles'),
        p.pay ? el('span', '', money(+p.pay, p.pay_unit) + (p.pay_unit === 'hour' ? ' an hour' : '') + ' or more') : null, button('jf-change', 'Change', function () { form(list.prefs); }));
    }
    function matched(j) {
      if (sent[j.id]) return el('span', 'jf-m jf-m--yes', 'Applied');
      if (j.have === null || j.have === undefined) return j.few ? el('span', 'jf-m jf-m--few', 'Few details in this posting') : null;
      return el('span', 'jf-m' + (j.have / j.total >= .75 ? ' jf-m--yes' : ''), j.have + ' of ' + j.total + ' matched');
    }
    function rowOf(j) {
      var b = button('jf-job', null, function () { choose(j.id, true); }); b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      add(b, el('b', '', j.title), el('span', 'jf-who', [j.company, where(j)].filter(Boolean).join(', ')), add(el('span', 'jf-line'), el('span', '', pay(j) || 'Pay not listed'), matched(j)), el('span', 'jf-when', posted(j.posted) + (j.level ? (j.level === 'lower' ? '. Below' : '. Above') + ' the level you look for' : '') + (j.easy ? '. Often few questions to apply' : '') + (j.other ? '. From your earlier search today' : '')));
      return b;
    }
    function draw() {
      if (!list || editing) return;
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title');
      add(wrap, el('h1', '', l.total ? many(l.total, 'job') + ' for you' : 'No jobs fit yet'), l.total && el('p', '', l.resumes.length ? 'Each one checked against your resume' : 'Add a resume to see how you match'));
      head.replaceChildren(wrap, chips(p));
      if (!shown.length) {
        body.replaceChildren(box('Nothing fits this search today', 'The list is new every morning. A wider area or a shorter job title finds more.', [wider(p, 'submit-btn submit-btn--inline'), p.remote === 'no' && button('jf-second', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('jf-second', 'Change my search', function () { form(p); })])); return;
      }
      if (!shown.some(function (j) { return j.id === open; })) open = phone() ? 0 : shown[0].id;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), side = el('div', 'jf-side'), card = el('div', 'jf-card jf-list'), one = el('section', 'jf-card jf-one'); one.setAttribute('aria-label', 'The job you picked');
      if (!l.resumes.length) { var a = el('a', 'jf-second', 'Add my resume'); a.href = '/tailor/'; side.append(add(el('div', 'jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      if (l.pro && l.resumes.length) {
        var pickS = el('div', 'jf-sort'); pickS.setAttribute('role', 'group'); pickS.setAttribute('aria-label', 'Sort the jobs');
        [['best', 'Best match'], ['new', 'Newest']].forEach(function (x) { var b = button('', x[1], function () { if (sort === x[0]) return; sort = x[0]; open = 0; load().then(function () { var q = host.querySelector('.jf-sort [aria-pressed=true]'); if (q) q.focus(); }); }); b.setAttribute('aria-pressed', String(sort === x[0])); pickS.append(b); }); card.append(pickS);
      }
      shown.forEach(function (j) { card.append(rowOf(j)); });
      if (l.pro && l.more > 0) card.append(button('jf-more', 'Show more (' + n(l.more) + ' left)', function () { more(this); }));
      if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', promise() ? 'See them all, with applications filled in for you.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button('submit-btn', PRO, o.plan)));
      else if (l.total <= 3) card.append(add(el('div', 'jf-few'), el('b', '', 'Only ' + many(l.total, 'job') + (l.total === 1 ? ' fits' : ' fit') + ' right now'), el('p', '', 'The list is new every morning.'), wider(p, 'jf-second')));
      side.append(card); add(g, side, one); body.replaceChildren(g); if (open) detail(one, open);
    }

    // ================================================================ one job
    function choose(id) {
      if (phone()) { top = root.scrollY; root.location.hash = '#feed/' + id; return; }
      open = id; host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === id ? 'true' : 'false'); });
      var one = host.querySelector('.jf-one'); detail(one, id); if (one.getBoundingClientRect().top < 0) one.scrollIntoView({ block: 'start' });
    }
    function tags(title, items, cls) {
      if (!items.length) return null; var u = el('ul'), more = items.length > 14 ? items.length - 12 : 0;
      items.forEach(function (s, i) { var li = el('li', '', s); if (more && i >= 12) li.hidden = true; u.append(li); });
      if (more) { var li = el('li', 'jf-moretags'), b = button('', more + ' more', function () { u.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); li.remove(); }); li.append(b); u.append(li); }
      return add(el('div', 'jf-tags ' + cls), el('h3', '', title), u);
    }
    function detail(one, id) {
      var j = list.jobs.filter(function (x) { return x.id === id; })[0]; if (!j) return;
      var h = el('h2', '', j.title), d = jobs[id], facts = el('ul', 'jf-top'); h.tabIndex = -1;
      [[j.company, where(j)].filter(Boolean).join(', '), pay(j) || 'Pay not listed', posted(j.posted)].forEach(function (x) { facts.append(el('li', '', x)); });
      one.replaceChildren(); if (phone()) one.append(button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; })); add(one, h, facts);
      if (d && d.data) return whole(one, j, d.data);
      if (d && d.failed) {
        var gone = d.failed === 'gone' || d.failed === 'limit';
        one.append(add(el('div', 'jf-part'), el('p', '', d.failed === 'gone' ? 'This job is no longer listed.' : d.failed === 'limit' ? 'This job is not one of your free jobs today.' : 'This job did not load.'), gone ? null : button('jf-second', 'Try again', function () { delete jobs[id]; detail(one, id); }))); return;
      }
      one.append(add(el('div', 'jf-bone jf-bone--big'), el('i'), el('i'), el('i'), el('i'))); one.setAttribute('aria-busy', 'true');
      if (d) return; jobs[id] = {};
      ask({ action: 'job', id: id }).then(function (r) { jobs[id] = { data: r }; }, function (e) { jobs[id] = { failed: e.why || 'server' }; }).then(function () { var now = host.querySelector('.jf-one'); if (now && open === id && !editing) detail(now, id); });
    }
    function whole(one, j, r) {
      one.removeAttribute('aria-busy');
      var id = j.id, url = link(r.job.url), closed = r.job.state === 'closed', use = picked[id] || r.best, m = r.matches.filter(function (x) { return x.resume === use; })[0], split = el('div', 'jf-split'), left = el('div'), right = el('div', 'jf-resume');
      if (closed) one.append(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company took it down since this morning.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('jf-second', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      if (m && m.total) add(left, tags('On your resume', m.have, 'jf-tags--yes'), tags('Not clear on your resume', m.near, 'jf-tags--near'), tags('Not on your resume', m.miss, 'jf-tags--no'));
      else if (!m && r.asks && r.asks.length) left.append(tags('What this job asks for', r.asks, ''));
      else left.append(add(el('div', 'jf-tags'), el('h3', '', 'Few details in this posting'), el('p', '', 'It names no skills, licenses or years we can check. Read it on the company\u2019s page before you decide.')));
      left.append(short(r, m)); if (url) left.append(add(el('p', 'jf-read'), out('', 'Read the full posting', url), el('span', '', ' on the company\u2019s page')));
      if (m) {
        var s = el('select'), l = el('label', '', r.matches.length > 1 && use === r.best ? 'Best resume for this job' : 'Resume for this job'); s.id = 'jfResume'; l.htmlFor = s.id;
        o.resumes().forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], p = el('option', '', o.nameOf(x) + (got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); p.value = x.id; s.append(p); });
        s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); });
        add(right, l, s, m.total ? el('p', 'jf-count', m.have.length + ' of ' + m.total + ' matched') : null, paper(use));
      }
      if (m) add(split, left, right); else { split.className = 'jf-split jf-split--one'; add(split, left); } one.append(split);
      if (!closed) one.append(actions(j, r, url, use));
    }
    function short(r, m) {      // plain facts, never the employer's sentences
      var d = el('dl', 'jf-facts'), all = m ? m.have.concat(m.near, m.miss) : r.asks || [], years = all.filter(function (x) { return /\b(year|yr)s?\b/i.test(x); })[0], paper = all.filter(function (x) { return /licen[sc]e|certifi/i.test(x); })[0], q = r.job;
      [['Hours', q.kind], ['Shift', q.shift], ['Experience', years && years.charAt(0).toUpperCase() + years.slice(1)], ['License', paper], ['Distance', q.remote ? 'Remote' : q.miles === null || q.miles === undefined ? '' : q.miles < 1 ? 'Under a mile' : 'About ' + many(q.miles, 'mile') + ' from ' + list.prefs.place]].forEach(function (x) { if (x[1]) d.append(add(el('div'), el('dt', '', x[0]), el('dd', '', x[1]))); });
      return d.childNodes.length ? d : '';
    }
    async function swap(one, j, r, to) {
      if (!r.matches.some(function (m) { return m.resume === to; })) {
        var s = one.querySelector('select'), c = one.querySelector('.jf-count'); s.disabled = true; if (c) c.textContent = 'Checking this resume';
        try { var a = await ask({ action: 'check', id: j.id, resume: to }); r.matches.push(a.match); } catch (e) { o.say(e.why === 'resume' ? 'That resume has no text to check.' : 'That resume was not checked. Try again.'); if (open === j.id) detail(host.querySelector('.jf-one'), j.id); return; }
      }
      picked[j.id] = to; if (open === j.id) { detail(host.querySelector('.jf-one'), j.id); var q = host.querySelector('#jfResume'); if (q) q.focus(); }
    }
    function paper(id) {        // the resume they picked, in the look its file has (assets/paper.js), sharp at any size: it is text, scaled down
      var p = el('div', 'jf-paper'), sheet = el('div', 'jf-sheet'); p.append(sheet); p.setAttribute('aria-hidden', 'true');
      Promise.resolve(o.text(id)).then(function (t) { if (!String(t || '').trim()) return p.remove(); root.ATSPaper.wait(sheet, { text: String(t).replace(/\*\*/g, '') }).stop(); }, function () { p.remove(); });
      return p;
    }

    // ================================================================ Tailor and Apply
    // SuccessFactors on a company's own address can't be filled in by the extension
    function canFill(r) { if (r.job.system === 'successfactors' && !/^https:\/\/[^/]*\.(successfactors\.(com|eu)|sapsf\.(com|eu))\//.test(r.job.url || '')) return false;
      // Phenom sites have the company's own address: only the ones the extension names
      if (r.job.system === 'phenom' && fills && Array.isArray(fills.phenomHosts)) { try { if (fills.phenomHosts.indexOf(new URL(r.job.url).hostname) < 0) return false; } catch (e) { return false; } }
      return !!(fills && fills.sites && fills.sites.indexOf(r.job.system) >= 0); }
    function saved(url) { return o.store && o.store.jobs().filter(function (x) { return x.url && link(x.url) === url; })[0]; }
    function needs(j) { var d = jobs[j.id]; return d.words ? Promise.resolve(d.words) : ask({ action: 'needs', id: j.id }).then(function (a) { return d.words = a; }); }
    async function keep(j, url, resume) {        // one row in My jobs, made once
      var have = saved(url); if (have) return have.id;
      if (jobs[j.id].row) return jobs[j.id].row;
      var words = await needs(j), id = o.store.newId(); if (saved(url)) return saved(url).id;
      await o.store.add(id, { title: jobs[j.id].data.job.original || j.title, company: j.company, url: url, posting: words.needs, stage: 'saved', resumeId: resume || '' }); jobs[j.id].row = id; return id;
    }
    async function applied(j, url, resume) {
      try { var id = await keep(j, url, resume), row = o.store.get(id); if (row && row.stage === 'saved') await o.store.save(id, { stage: 'applied' }); sent[j.id] = true; delete note[j.id]; draw(); o.say('Good luck. It is in My jobs now.'); }
      catch (e) { o.say('It was not marked as applied. Try again.'); return false; }
    }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), main = el('div', 'jf-acts'), under = el('div', 'jf-under'), have = saved(url), pro = list.pro;
      if (sent[j.id] || (have && have.stage !== 'saved')) { var a = el('a', 'jf-second', 'See it in My jobs'); a.href = have ? '#job/' + encodeURIComponent(have.id) : '#jobs'; return add(bar, add(main, el('b', 'jf-done', have && have.stage !== 'applied' && have.stage !== 'saved' ? 'You have this job in My jobs.' : 'You applied for this job.'), a)); }
      function tailorB(cls, words) { return button(cls, words, async function () {
        var b = this; b.disabled = true; b.textContent = 'Opening';
        try { if (pro && o.store) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined }); } catch (e) { o.say('That did not work. Try again.'); }
        b.disabled = false; b.textContent = words;
      }); }
      if (!url) add(main, tailorB('submit-btn', 'Tailor it to this job' + o.price()));
      else if (!pro) { add(main, tailorB('submit-btn', 'Tailor it to this job' + o.price()), out('jf-second', 'Open the application', url)); if (promise()) under.append(el('p', 'jf-small', 'Pro fills it in for you.')); }
      else { var b = button('submit-btn', o.auto && o.auto() && resume && o.store ? 'Approve for today' : 'Apply', function () { apply(b, under, j, r, url, resume); }); if (note[j.id] === 'auto') { b.disabled = true; b.textContent = 'Approved'; } add(main, b, tailorB('jf-second', 'Tailor it to this job first' + o.price()), el('span', 'jf-small', o.cost())); }
      if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'Check it\u2019s still open: we could not tell from here.'));
      add(bar, main, under); if (note[j.id]) after(under, j, url, resume); return bar;
    }
    // One application for the extension. resumeText goes exactly as it is stored: the extension reads work history and schools from its marks.
    async function packet(job, resume, more) {
      var f = await o.files(resume), names = o.names(f), a = Object.assign({ id: job.id, url: job.url, title: job.title, company: job.company, country: 'US', resume: { name: names.resume.pdf, type: 'application/pdf', base64: f.resume_pdf_base64 }, resumeText: await o.text(resume), profile: o.profile() }, more);
      if (f.cover_pdf_base64) a.letter = { name: names.cover_letter.pdf, type: 'application/pdf', base64: f.cover_pdf_base64, text: f.cover_letter_text || '' };
      return a;
    }
    async function forJob(j, r, url, resume) {
      var m = r.matches.filter(function (x) { return x.resume === resume; })[0];
      return packet({ id: await keep(j, url, resume), url: url, title: r.job.original || j.title, company: j.company }, resume, { place: where(j), match: m && m.total ? Math.round(100 * m.have.length / m.total) : 0 });
    }
    async function apply(b, under, j, r, url, resume) {
      if (o.auto && o.auto() && resume && o.store) {       // Autopilot, switched on by the person: this press is their yes for this one job
        b.disabled = true; b.textContent = 'Approving'; var sentOff = false; try { sentOff = await o.auto().send(await forJob(j, r, url, resume)); } catch (e) { o.say('That did not work. Nothing was sent.'); }
        b.disabled = sentOff; b.textContent = sentOff ? 'Approved' : 'Approve for today'; if (sentOff) { note[j.id] = 'auto'; after(under, j, url, resume); } return;
      }
      if (canFill(r) && resume && o.store) {
        b.disabled = true; b.textContent = 'Filling it in'; var answer = null;
        try { answer = await tell({ type: 'apply.start', application: await forJob(j, r, url, resume) }, 4000); } catch (e) {}
        b.disabled = false; b.textContent = 'Apply'; note[j.id] = answer && answer.ok ? (answer.step === 'ask' ? 'ask' : 'filled') : 'link';
        if (note[j.id] === 'link') root.open(url, '_blank', 'noopener'); after(under, j, url, resume); return;
      }
      root.open(url, '_blank', 'noopener'); note[j.id] = 'plain'; after(under, j, url, resume);
      if (o.store) keep(j, url, resume).catch(function () { o.say('The application is open. The job was not saved to My jobs yet.'); });
    }
    function after(under, j, url, resume) {
      var how = note[j.id], d = el('div', 'jf-after');
      if (how === 'auto') add(d, el('b', '', 'Approved'), add(el('p', '', 'We read the form first. '), (function () { var a = el('a', '', 'Answer today\u2019s questions in My jobs'); a.href = '#jobs'; return a; })(), ', then it goes. It counts as sent only when the company\u2019s page confirms it.'));
      else if (how === 'filled' || how === 'ask') add(d, el('b', '', how === 'ask' ? 'Answer the small ATSHack window to go on' : 'The application is open and filled in'), el('p', '', 'Check every answer, then send it on the company\u2019s page. Nothing is sent until you press their button.'));
      else {
        add(d, el('b', '', how === 'link' ? 'We could not fill this one in' : 'The application is in a new tab'), add(el('p', '', o.store ? 'Send it there, then tell us here. ' : 'Send it there. '), out('', 'Open it again', url)));
        if (o.store) d.append(add(el('div', 'jf-acts'), button('jf-second', 'Yes, I applied', async function () { var b = this; b.disabled = true; if (await applied(j, url, resume) === false) b.disabled = false; }), button('jf-plain', 'Not yet', function () { delete note[j.id]; d.remove(); })));
        if (how === 'plain' && !fills && EXTENSION.page && root.chrome && !phone()) d.append(add(el('p', 'jf-small', 'Want it filled in for you next time? '), out('', 'Get the Chrome extension', EXTENSION.page)));
      }
      under.replaceChildren(d);
    }
    // What the person answered in another tab: "Yes, I sent it" moves the job to Applied, and only then the extension forgets it.
    async function news() {
      if (!list || !list.pro || !o.store) return; if (!fills) { var a = await tell({ type: 'apply.hello' }); if (!(a && a.ok)) return; fills = a; }
      var r = await tell({ type: 'apply.results' }), done = []; if (!r || !r.ok || !Array.isArray(r.results)) return;
      for (var i = 0; i < r.results.length; i++) { var x = r.results[i], j = x && x.answer === 'sent' && o.store.get(x.id); if (!j) continue; try { if (j.stage === 'saved') await o.store.save(j.id, { stage: 'applied' }); done.push(j.id); } catch (e) {} }
      if (!done.length) return; await tell({ type: 'apply.saved', ids: done }); list.jobs.forEach(function (j) { if (jobs[j.id] && done.indexOf(jobs[j.id].row) >= 0) { sent[j.id] = true; delete note[j.id]; } });
      draw(); o.say(done.length === 1 ? 'Marked as applied. It is in My jobs.' : done.length + ' jobs marked as applied.');
    }
    // At most 2 jobs of one company, and one job in several towns once, unless the person wants the towns too (still 2 at most: the extension sends no more to one company in 30 days).
    async function choices(rules, limit, fillable, towns) {
      var firms = {}, same = {};
      if (fillable && !fills) { var hello = await tell({ type: 'apply.hello' }); if (hello && hello.ok) fills = hello; }
      for (var go = 0, r; go < 30; go++) { r = await ask({ action: 'list', sort: 'best' }); if (!r.checking) break; }
      var plain = function (t) { return ' ' + String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' '; }, out = [];
      for (var i = 0; r.pro && i < (r.jobs || []).length && out.length < limit; i++) {
        var j = r.jobs[i]; if (j.level) continue;      // far from the level they look for: never picked for them
        var match = j.total ? Math.round(100 * j.have / j.total) : 0; if (match < (rules.lowest || 0) || (rules.skip || []).some(function (x) { return x && plain(j.company).indexOf(plain(x)) >= 0; })) continue;
        var d; try { d = await ask({ action: 'job', id: j.id }); } catch (e) { continue; } var url = link(d.job.url), title = plain(d.job.original || j.title); if (!url || !d.best || d.job.state === 'closed' || saved(url) || (fillable && !canFill(d))) continue;
        if (rules.titles && rules.titles.length && !rules.titles.some(function (x) { return plain(x).trim().split(' ').every(function (w) { return title.indexOf(' ' + w + ' ') >= 0; }); })) continue;
        if (rules.places && rules.places.length && !rules.places.some(function (x) { return plain(where(j)).indexOf(plain(x)) >= 0; })) continue;
        var firm = plain(j.company), town = plain(j.place.split(',')[0]).trim(), one = firm + '|' + plain(title.replace(town ? ' ' + town + ' ' : /$^/, ' ').replace(/ (tx|ca|ny|fl|store|location) *$/, ' '));
        if (same[one] && !towns) { same[one].also.push(where(j)); continue; } if ((firms[firm] = (firms[firm] || 0) + 1) > 2) continue;
        jobs[j.id] = jobs[j.id] || { data: d }; var x = choice(j, d, url); same[one] = same[one] || x; out.push(x);
      }
      return out;
    }
    function choice(j, d, url) {
      var mine = o.resumes().filter(function (r) { return r.id === d.best; })[0];
      return { key: String(j.id), also: [], title: j.title, company: j.company, place: where(j), fit: j.total ? j.have + ' of ' + j.total + ' matched' : '', resume: mine ? o.nameOf(mine) : '', make: function () { return forJob(j, d, url, d.best); } };
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) news(); });
    wide.addEventListener('change', function () { if (!editing) draw(); });

    return {
      show: function (id) {
        id = +id || 0; var was = open;
        if (!seen) { open = id; load().then(async function () { if (!list || !list.pro) return; var a = await tell({ type: 'apply.hello' }); if (a && a.ok) { fills = a; await news(); if (!editing) draw(); } }); return; }
        if (!list || editing) return;
        if (!phone()) { if (id && id !== open) { open = id; draw(); } return; }
        if (id === was) return; open = id; draw();
        if (id) { root.scrollTo(0, 0); var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true }); }
        else { root.scrollTo(0, top); var b = host.querySelector('.jf-job[data-id="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
      },
      stale: function () { seen = false; },
      // for assets/autopilot.js: where the choice stands, one application, and the day's jobs inside the person's own rules
      choice: how, packet: packet, redraw: function () { if (list && !editing) draw(); },
      day: async function (rules, limit) { var list = await choices(rules, limit, false), out = []; for (var i = 0; i < list.length; i++) { try { out.push(await list[i].make()); } catch (e) {} } return out; },
      // for assets/lineup.js: the best jobs the extension can fill in. Nothing is saved until one is made.
      line: line, news: news, choices: function (limit, towns) { return choices({}, limit, true, towns); }, make: function (x) { return x.make(); }
    };
  }
  root.ATSJobFeed = { mount: mount, tell: tell, extension: EXTENSION };
})(window);
