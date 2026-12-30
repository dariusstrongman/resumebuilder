/* assets/apply.js (12-30): applying from the dashboard. OFF: nothing loads this file until window.ATS_APPLY holds the address of our apply server (account.html). Pro.
 * One press on Apply (or ticks and "Apply to my picks") hands a job to our server. The server fills in the company's form and waits: nothing is sent before the person
 * pressed Send. What only the person can answer is asked here, one job at a time. An answer that is the same everywhere is asked once and kept (#answers shows them all).
 * What the server says is shown as it is: "Sent" only with the company's own confirmation, and "Not confirmed" is never sent again.
 * Every call to the server is in assets/apply-calls.js.
 * var apply = ATSApply.mount({ card, tray: elements, view: element (over the dashboard, like the editor), calls: ATSApplyCalls.make(..), store: the person's jobs,
 *   feed: { best(n) -> jobs to tick, again(row) -> make() for a job handed over before }, resumes() -> [{ id, name }], facts(), say, paint() the list shows how things stand, onChange(), paper(node, { pdf, label }) })
 * job (from the list) = { feed, title, company, place, pay, system, strong, make({ resume, tailor }) -> Promise of an application }
 *   apply.press(job)   apply.tick(job, on) -> taken   apply.picked(feed)   apply.stand(feed) -> { word, kind, why } or null   apply.open(feed)   apply.takes(system)
 *   apply.quick(system)   apply.stateOf(row id) -> words   apply.chooser() the "which resume" part   apply.look()
 * Every text from the server or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var EVERY = 4000, html = document.documentElement, ONTHEWAY = ['queued', 'working', 'sending'], ENDED = ['sent', 'not confirmed', 'failed'];
  var WORDS = { queued: ['Waiting', 'wait'], working: ['Filling in', 'run'], check: ['Needs you', 'you'], sending: ['Filling in', 'run'], sent: ['Sent', 'sent'], 'confirm with employer': ['Needs you', 'you'], 'not confirmed': ['Not confirmed', 'ask'], 'needs you': ['Needs you', 'you'], failed: ['Failed', 'bad'] };
  var MODES = [['review', 'Review', 'We fill it in. You look it over and press Send, every time.'], ['hybrid', 'Hybrid', 'Strong matches with nothing left to answer go out by themselves. The rest waits for you.'], ['auto', 'Auto', 'Everything with nothing left to answer goes out by itself.']];
  var NO = { link: 'You were signed out. Sign in again, then try once more.', limit: 'You reached the most for today.', daily: 'You reached the most for today.', 'company-limit': 'You already have two applications at this company in 30 days. That is the most.', duplicate: 'You already applied to this job.', closed: 'This job has closed.',
    'server-off': 'We can\u2019t fill in this company\u2019s form.', 'chrome-only': 'We can\u2019t fill in this company\u2019s form.', site: 'We can\u2019t fill in this company\u2019s form.', changed: 'The company\u2019s form changed. Look at it once more.', questions: 'Something is still open.', busy: 'We already have this one.' };
  var EARLY = 'Some companies get your resume as soon as we start.';
  // Kept answers. HERE: may be different at another company. OWN: about who the person is, their health or their past: asked every time, never kept
  var HERE = /\b(here|us|our|we|this (company|position|role|job|employer|location|store|facility)|company|why|salary|pay|wage|rate|start|commut\w*|locat\w*|relocat\w*|travel|shifts?|schedule|hours)\b/i, OWN = /\b(gender|sex|sexual|transgender|pronouns?|race|racial|ethnic\w*|hispanic|latin[oax]|veterans?|disab\w*|disorder|religio\w*|date of birth|birthday|marital|pregnan\w*|medical|health|convict\w*|crim\w*|felon\w*|arrest\w*|social security|ssn)\b/i;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f, key) { var b = el('button', cls, words); b.type = 'button'; if (key) b.dataset.key = key; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function safe(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function n(count, one, more) { return count + ' ' + (count === 1 ? one : more || one + 's'); }
  function flat(t) { return String(t).replace(/\s+/g, ' ').trim().toLowerCase(); }
  function keeps(q) { var t = String(q.ask).replace(/\b(in|within|for) the (U\.?S\.?A?\.?|United States( of America)?)(?=\W|$)/gi, ''); return !q.aboutUs && q.kind !== 'many' && q.kind !== 'long' && !HERE.test(t) && !OWN.test(t); }
  function lost(e) { return !/signed-out|server|closed|no file/.test(String(e && e.message)) && (root.navigator.onLine === false || (e && (e.name === 'TypeError' || e.name === 'AbortError'))); }
  function remember(k, v) { try { if (v === undefined) return root.localStorage.getItem(k); if (v) root.localStorage.setItem(k, v); else root.localStorage.removeItem(k); } catch (e) {} return null; }
  function gently() { return root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'; }
  function chevron(b) { b.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'); return b; }

  function mount(o) {
    var jobs = [], sites = null, quick = [], today = null, loaded = false, trouble = '', signedOut = false, timer = 0, asking = null, missed = 0;
    var mine = new Map(), working = false, paused = false, stopping = false;            // pressed here, on the way to the server: feed number -> { job, state, why }
    var picks = new Map(), busy = {}, back = {}, all = false, howOpen = false, shown = '', told = -1;
    var kept = [], keptState = '', drafts = {}, line = [], aside = {}, total = 0, now = '', y = 0, came = false, view = '', pointer = false, touched = false, focusBack = null;
    var useResume = remember('atsApplyResume') || '', tailor = remember('atsApplyTailor') !== 'no';
    var live = el('p', 'jf-live'); live.setAttribute('role', 'status'); o.card.after(live);
    document.addEventListener('pointerdown', function () { pointer = touched = true; }, true); document.addEventListener('keydown', function () { pointer = false; touched = true; }, true);

    function card(id) { return jobs.filter(function (x) { return x.id === id; })[0] || null; }
    function ofFeed(feed) { if (ofFeed.of !== jobs) { ofFeed.of = jobs; ofFeed.map = new Map(); jobs.forEach(function (x) { if (x.feed !== undefined && !ofFeed.map.has(String(x.feed))) ofFeed.map.set(String(x.feed), x); }); } return ofFeed.map.get(String(feed)) || null; }
    function by(states) { return jobs.filter(function (x) { return states.indexOf(x.state) >= 0; }); }
    function ready() { return jobs.filter(function (x) { return x.state === 'check' && !busy[x.id]; }); }
    function stopped(x) { return x.state === 'needs you' && x.code === 'stopped'; }
    function yours() { return jobs.filter(function (x) { return !back[x.id] && !stopped(x) && ['confirm with employer', 'needs you', 'not confirmed', 'failed'].indexOf(x.state) >= 0; }); }
    function line_() { return Array.from(mine.values()).filter(function (p) { return p.state === 'queued'; }); }
    function name(x) { return [x.title, x.company].filter(Boolean).join(' at '); }
    function left() { return today ? Math.max(0, today.limit - today.sent - by(ONTHEWAY.concat('check')).length - line_().length) : Infinity; }
    function word(x) { return busy[x.id] === 'send' ? WORDS.sending : stopped(x) ? ['Stopped', 'wait'] : WORDS[x.state]; }
    function why(x) {
      if (busy[x.id] === 'send' || x.state === 'sending') return 'You pressed Send. We are sending it now.';
      if (stopped(x)) return 'You stopped this one. Nothing was sent.';
      if (x.state === 'queued') return 'It is in line. We start in a moment.'; if (x.state === 'working') return 'We are filling in the company\u2019s form.';
      if (x.state === 'check') { var a = (x.asks || []).length, b = (x.agrees || []).length; return a || b ? [a && n(a, 'question'), b && n(b, 'text') + ' to agree to'].filter(Boolean).join(' and ') + '.' : 'Nothing is open. Look it over and press Send.'; }
      if (x.state === 'sent') return x.proof ? 'The company\u2019s page said: \u201c' + x.proof + '\u201d' : 'The company confirmed it.'; return x.why || '';
    }
    function limitWords() { var open = today.limit - today.sent; return 'You can apply to ' + n(today.limit, 'job') + ' a day. ' + (open > 0 ? today.sent + ' sent, ' + open + ' on the way or waiting for you.' : 'You sent them all. More tomorrow.'); }

    // ================================================================ asking the server
    function look() { if (asking) return asking; asking = ask().then(function () { asking = null; }); return asking; }
    async function ask() {
      clearTimeout(timer);
      try {
        var a = await o.calls.jobs(), was = jobs; if (!a || !Array.isArray(a.jobs)) throw new Error('server');
        jobs = a.jobs.filter(function (x) { return x && typeof x.id === 'string' && WORDS[x.state]; }); if (Array.isArray(a.sites)) sites = a.sites; if (Array.isArray(a.quick)) quick = a.quick;
        today = a.today && a.today.limit > 0 ? { sent: +a.today.sent || 0, limit: +a.today.limit } : null; trouble = ''; signedOut = false; missed = 0;
        jobs.forEach(function (x) { if (busy[x.id] === 'send' && x.state !== 'check') delete busy[x.id]; var p = x.feed !== undefined && mine.get(String(x.feed)); if (p && p.id === x.id) mine.delete(String(x.feed)); });
        for (var i = 0; i < jobs.length; i++) { var j = jobs[i].state === 'sent' && o.store.get(jobs[i].id); if (j && j.stage === 'saved') { try { await o.store.save(j.id, { stage: 'applied' }); } catch (e) {} } }
        var first = !loaded; loaded = true; if (first) readKept(); if (first || JSON.stringify(was) !== JSON.stringify(jobs)) changed(); else draw();
      } catch (e) { signedOut = /signed-out/.test(e.message); trouble = signedOut ? 'Sign in again to see where they stand.' : lost(e) ? 'No connection right now. What we already have is safe, and nothing is sent without you.' : 'Our server did not answer. Nothing is lost.'; missed++; changed(); }
      if (view === 'check') refresh();
      if (!document.hidden && !signedOut && (missed ? missed < 20 : by(ONTHEWAY).length || Object.keys(busy).length)) timer = setTimeout(look, missed ? Math.min(60000, EVERY * missed) : EVERY);
    }
    function changed(feeds) { o.paint(feeds); soon(); clearTimeout(changed.t); if (o.onChange) changed.t = setTimeout(o.onChange, 60); }      // My jobs is behind another tab: it can come a moment later
    // what was pressed changes in this very frame; the card above follows in the next one
    function soon() { if (soon.on) return; soon.on = true; root.requestAnimationFrame(function () { setTimeout(function () { if (soon.on) draw(); }); }); setTimeout(function () { if (soon.on) draw(); }, 250); }
    async function readKept() { keptState = 'wait'; try { var a = await o.calls.answers(); kept = (Array.isArray(a.answers) ? a.answers : []).filter(function (k) { return k && k.ask && typeof k.answer === 'string'; }); keptState = 'ok'; } catch (e) { keptState = 'bad'; } if (view === 'answers') answers(); }

    // ================================================================ Apply: the press shows at once, the hand-over happens behind it, one job after the other
    function press(job) { return hand([job]); }
    function hand(list) {
      list = list.filter(function (j) { var p = mine.get(String(j.feed)), x = ofFeed(j.feed); return !(p && p.state === 'queued') && !(x && !stopped(x)); });
      if (!list.length) return false; if (left() < 1) { o.say(limitWords(), null, true); return false; }
      list.slice(0, left()).forEach(function (j) { var x = j.old ? card(j.old) : ofFeed(j.feed); if (x) jobs = jobs.filter(function (z) { return z !== x; }); mine.set(String(j.feed), { job: j, state: 'queued', why: '', old: x ? x.id : '', resume: useResume, tailor: tailor }); }); changed(list.map(function (j) { return String(j.feed); })); root.requestAnimationFrame(function () { setTimeout(work); }); setTimeout(work, 250); return true;
    }
    async function work() {
      if (working || paused) return; working = true; var p;
      while (!paused && (p = line_()[0])) {
        var key = String(p.job.feed), gone = function () { return mine.get(key) !== p; };
        try {
          if (p.old) { try { await o.calls.remove(p.old); } catch (e) { if (lost(e)) throw e; } p.old = ''; } if (gone()) continue;
          var a = p.made = p.made || await p.job.make({ resume: p.resume }); if (gone()) continue;
          Object.assign(a, { tailor: p.tailor, approvedAt: Date.now(), mode: 'review', strong: !!p.job.strong, show: { place: String(p.job.place || '').slice(0, 100), pay: String(p.job.pay || '').slice(0, 100), feed: p.job.feed } }); p.id = a.id;
          var r = await o.calls.hand(a, o.facts ? o.facts() : {}); if (gone()) { await o.calls.stop(); continue; }       // Stop was pressed while this one was on its way
          var no = (r.refused || [])[0]; p.made = null;
          if (no || !r.ok) { var reason = no ? no.reason : r.reason; if (reason === 'busy') { mine.delete(key); look(); continue; } p.state = 'failed'; p.over = /^(duplicate|company-limit|server-off|chrome-only|site)$/.test(reason); p.why = NO[reason] || 'Our server could not take this one. Nothing was sent.'; }
          else { mine.delete(key); jobs = (r.jobs || []).concat(jobs.filter(function (z) { return z.id !== a.id; })); }
        } catch (e) {
          if (gone()) continue;
          if (/signed-out/.test(e.message)) { p.state = 'failed'; p.made = null; p.why = NO.link; signedOut = true; }
          else if (lost(e)) { paused = true; p.why = 'No connection. It goes on by itself when you are back online. Keep this page open.'; setTimeout(function () { if (paused) { paused = false; work(); } }, 8000); }
          else { p.state = 'failed'; p.made = null; p.over = e.message === 'closed'; p.why = e.message === 'closed' ? NO.closed : e.message === 'resume' ? 'This resume has no text we can use. Choose another one.' : 'It could not be handed over. Nothing was sent.'; }
        }
        changed();
      }
      working = false; if (!paused) { clearTimeout(timer); timer = setTimeout(look, 900); }
    }
    root.addEventListener('online', function () { paused = false; work(); look(); }); root.addEventListener('offline', draw);
    root.addEventListener('beforeunload', function (e) { if (line_().length) { e.preventDefault(); e.returnValue = ''; } });
    async function stop() {
      if (stopping) return; stopping = true; var stopB = o.card.querySelector('[data-key=stop]'); if (stopB) stopB.textContent = 'Stopping'; var had = Array.from(mine.entries()).filter(function (x) { return x[1].state === 'queued'; }), going = by(['sending']).length + Object.keys(busy).filter(function (k) { return busy[k] === 'send'; }).length; had.forEach(function (x) { mine.delete(x[0]); }); changed();
      try { var a = await o.calls.stop(); if (!a.ok) throw new Error('server'); stopping = false; busy = {}; o.say(going ? 'Stopped. ' + n(going, 'application was', 'applications were') + ' already going out. The list shows how ' + (going === 1 ? 'it' : 'they') + ' ended.' : 'Stopped. Nothing more goes out.'); await look(); }
      catch (e) { stopping = false; draw(); o.say('Stop did not reach our server. ' + (signedOut ? NO.link : 'Check your connection and press Stop again.'), [['Stop again', stop]], true); }
    }
    async function again(x) {        // one that was stopped goes in line once more, with its row in My jobs
      var row = o.store.get(x.id); if (!row) return o.say('This job is not in My jobs any more. Open it in the list and press Apply.', null, true);
      hand([{ feed: x.feed === undefined ? 'row' + x.id : x.feed, old: x.id, title: x.title, company: x.company, place: x.place, pay: x.pay, make: o.feed.again(row) }]);
    }

    // ================================================================ ticks and the bar at the bottom
    function tick(job, on) {
      if (on && picks.size >= left()) { o.say(left() ? 'That is ' + n(left(), 'job') + ', the most you can add today.' : limitWords()); return false; }
      if (on) picks.set(String(job.feed), job); else picks.delete(String(job.feed)); tray(); return true;
    }
    function clear() { picks.clear(); tray(); draw(); o.paint(); }
    function tray() {
      var t = o.tray, k = picks.size; html.toggleAttribute('data-picks', !!k); if (!k) { t.hidden = true; return; }
      if (!t.firstChild) { t.className = 'ap-tray'; t.setAttribute('role', 'region'); t.setAttribute('aria-label', 'Your picks'); add(t, add(el('div', 'ap-tray__in'), add(el('p'), el('b'), el('span', '', EARLY)), button('jf-plain', 'Clear', clear), button('submit-btn', 'Apply to my picks', function () { var list = Array.from(picks.values()); picks.clear(); tray(); if (!hand(list)) o.paint(); var f = o.card.querySelector('[data-key]'); if (f) f.focus({ preventScroll: true }); }, 'applyPicks'))); t.querySelector('b').setAttribute('role', 'status'); }
      t.hidden = false; t.querySelector('b').textContent = n(k, 'job') + ' picked';
    }
    function chooser() {
      var box = el('div', 'ap-use'), s = el('select'), l = el('label', '', 'Resume'), c = el('input'), t = el('label', 'ap-use__tailor'); s.id = 'apUse'; l.htmlFor = s.id; c.type = 'checkbox'; c.checked = tailor;
      [{ id: '', name: 'Pick the best one for me' }].concat(o.resumes()).forEach(function (r) { var q = el('option', '', r.name); q.value = r.id; s.append(q); }); s.value = useResume; if (s.selectedIndex < 0) { s.value = ''; useResume = ''; }
      s.addEventListener('change', function () { useResume = s.value; remember('atsApplyResume', useResume); }); c.addEventListener('change', function () { tailor = c.checked; remember('atsApplyTailor', tailor ? '' : 'no'); });
      return add(box, l, s, add(t, c, el('span', '', 'Tailor it to each job. You see what changed before it goes.')));
    }

    // ================================================================ the card over the list
    function draw() {
      soon.on = false;
      var had = o.card.contains(document.activeElement) && document.activeElement.dataset.key, d = el('section', 'ap-card'); d.setAttribute('aria-label', 'Your applications'); fill(d);
      var need = ready().length + yours().length; if (loaded && need !== told) { if (told >= 0 && need > told) live.textContent = n(need, 'application needs', 'applications need') + ' you.'; told = need; }
      if (d.innerHTML === shown && o.card.firstChild) return; shown = d.innerHTML; var was = below(), inside = o.card.contains(document.activeElement) && document.activeElement !== document.body; o.card.replaceChildren(d); if (!inside) steady(d, was); if (had) { var f = o.card.querySelector('[data-key="' + had + '"]') || o.card.querySelector('[data-key]'); if (f) f.focus({ preventScroll: true }); }
    }
    // the list under the card stays where it is, whatever the card has to say
    function below() { var b = o.card.parentNode.querySelector('.jf-body'); return b && touched && !view && b.getClientRects().length ? b.getBoundingClientRect().top : null; }
    function steady(d, was) { if (was === null) return; var by_ = below() - was; if (!by_) return; if (root.scrollY + by_ >= 0 && (by_ > 0 || root.scrollY > 0)) root.scrollBy({ top: by_, left: 0, behavior: 'instant' }); else d.style.minHeight = d.getBoundingClientRect().height - by_ + 'px'; }
    function fill(d) {
      var r = ready(), y_ = yours(), wait = by(['queued']).length + line_().length, run = by(['working', 'sending']).length + Object.keys(busy).filter(function (k) { return busy[k] === 'send' && (!card(k) || card(k).state === 'check'); }).length, sent = today ? today.sent : 0, moving = wait + run, off = root.navigator.onLine === false;
      var head = el('div', 'ap-card__head'), text = el('div'), acts = el('div', 'jf-acts'), h = el('h2'), p = el('p'), any = jobs.length || mine.size, foot = el('div', 'ap-card__foot');
      if (!loaded && !trouble && !off && !mine.size) { h.textContent = 'Your applications'; p.textContent = 'Looking up where they stand.'; d.classList.add('is-early'); }
      else if ((off || trouble) && !(off && mine.size)) { h.textContent = off ? 'You are offline' : signedOut ? 'You were signed out' : 'Your applications did not load'; p.textContent = off ? 'What we already have is safe. This page goes on when you are back.' : trouble; if (signedOut) { var a = el('a', 'jf-second', 'Sign in'); a.href = '/login.html'; a.dataset.key = 'in'; acts.append(a); } else if (!off) acts.append(button('jf-second', 'Try again', function (b) { b.textContent = 'Trying'; look(); }, 'retry')); }
      else {
        var need = r.length + y_.length, full = today && left() < 1;
        var none = !any && o.feed.empty(); h.textContent = none ? 'Your applications' : need ? n(need, 'application needs', 'applications need') + ' you' : moving ? 'We are filling in ' + (moving === 1 ? 'your application' : moving + ' applications') : full ? 'That is all for today' : any ? 'Nothing waits for you' : 'Press Apply on a job';
        p.textContent = none ? 'Nothing is on its way.' : full && !need && !moving ? 'You can apply again tomorrow.' : [wait && wait + ' waiting', run && run + ' filling in', sent && sent + ' sent today'].filter(Boolean).join(' \u00b7 ') || (any ? need ? 'Nothing goes out before you press Send.' : 'Pick more jobs whenever you like.' : 'We fill in the form, you look it over and press Send. ' + EARLY);
        if (r.length) acts.append(button('submit-btn', r.length === 1 ? 'Look at it' : 'Go through ' + r.length, function () { check_(); }, 'check'));
        if (moving || stopping) acts.append(button('jf-second ap-stop', stopping ? 'Stopping' : 'Stop everything', stop, 'stop'));
        if (!need && !moving && !full && left() > 0) { var best = o.feed.best(Math.min(5, left())); if (!best || best.length > 1) acts.append(button('jf-second' + (best ? '' : ' is-early'), 'Tick my best ' + (best ? best.length : 5), function () { (o.feed.best(Math.min(5, left())) || []).forEach(function (j) { tick(j, true); }); o.paint(); var f = o.tray.querySelector('[data-key=applyPicks]'); if (f) f.focus({ preventScroll: true }); }, 'best')); }
      }
      add(head, add(text, h, p), acts); d.append(head);
      var rows = Array.from(mine.values()).filter(function (z) { return z.state === 'failed'; }).map(fromMine), more = Array.from(mine.values()).filter(function (z) { return z.state === 'queued'; }).map(fromMine), stops = jobs.filter(function (x) { return stopped(x) && !back[x.id]; });
      var list = all ? rows.concat(y_.map(item), r.map(item), more, by(['working', 'sending', 'queued']).map(item), stops.map(item), by(['sent']).map(item)) : rows.concat(stops.map(item), y_.map(item)), most = all === 'every' ? Infinity : all ? 20 : 2;
      if (list.length) { var ul = el('ul', 'ap__list'); list.slice(0, most).forEach(function (x) { ul.append(x); }); d.append(ul); }
      if (list.length > most) d.append(button('jf-plain', all ? 'Show ' + (list.length - most) + ' more' : (list.length - most) + ' more ' + (list.length - most === 1 ? 'needs' : 'need') + ' a look', function () { all = all ? 'every' : true; draw(); }, 'more'));
      if (today) foot.append(add(el('span', 'ap-today'), el('b', '', today.sent + ' of ' + today.limit), document.createTextNode(' today')));
      if (any) { var every = button('jf-plain', all ? 'Hide the list' : 'See all ' + (jobs.length + mine.size), function () { all = !all; draw(); }, 'all'); every.setAttribute('aria-expanded', String(!!all)); foot.append(every); }
      foot.append(button('jf-plain', 'My answers', function () { go('#answers'); }, 'answers')); var how = button('jf-plain', 'How it sends', function () { howOpen = !howOpen; draw(); }, 'how'); how.setAttribute('aria-expanded', String(howOpen)); foot.append(how); d.append(foot); if (howOpen) d.append(modes());
    }
    // the three ways it can go. The two that send by themselves are not open yet, and say so
    function modes() {
      var f = el('fieldset', 'ap-how'); f.append(el('legend', 'jf-live', 'How it sends'));
      MODES.forEach(function (m, i) { var l = el('label', 'ap__pick' + (i ? ' is-locked' : '')), c = el('input'); c.type = 'radio'; c.name = 'applyMode'; c.value = m[0]; c.setAttribute(i ? 'disabled' : 'checked', ''); add(l, c, add(el('span'), add(el('b', '', m[1]), i ? el('i', 'ap-soon', 'Coming later') : null), el('small', '', m[2]))); f.append(l); });
      return add(f, el('p', '', 'In every way, an open question, a text to agree to, a signature or a sign-in waits for you.'));
    }
    function shell(id, title, w, reason) { var li = el('li', 'ap__item'); li.dataset.job = id; return add(li, add(el('div', 'ap__what'), el('b', '', title), el('span', 'ap__state ap__state--' + w[1], w[0]), reason && el('p', '', reason))); }
    function fromMine(p) { var li = shell(p.id || '', name(p.job), WORDS[p.state], p.why || 'It is in line. We start in a moment.'), key = String(p.job.feed); if (p.state === 'failed') add(li, add(el('div', 'jf-acts'), p.over ? null : button('jf-second', 'Try again', function () { mine.delete(key); hand([p.job]); }, 'try' + key), button('jf-plain', 'Take it out', function () { mine.delete(key); changed(); }, 'out' + key))); return li; }
    function item(x) {
      var w = word(x), li = shell(x.id, name(x), w, why(x)), j = o.store.get(x.id), url = safe(x.link || (j && j.url)), acts = el('div', 'jf-acts'), k = x.id;
      if (busy[x.id]) return li;
      if (x.state === 'check') add(acts, button('jf-second', 'Look at it', function () { check_(x.id); }, 'look' + k));
      else if (stopped(x)) add(acts, button('jf-second', 'Start again', function () { again(x); }, 'again' + k), button('jf-plain', 'Take it out', function (b) { settle(b, x, false); }, 'no' + k));
      else if (x.state === 'confirm with employer') add(acts, url && out('jf-second', 'Open the page', url), button('jf-second', 'I entered the code', function (b) { settle(b, x, true); }, 'yes' + k));
      else if (x.state === 'not confirmed') add(acts, url && out('jf-second', 'Look at the page', url), button('jf-second', 'It went through', function (b) { settle(b, x, true); }, 'yes' + k), button('jf-plain', 'It did not', function (b) { settle(b, x, false); }, 'no' + k));
      else if (x.state === 'needs you' || x.state === 'failed') { li.firstChild.append(el('p', 'ck__empty', 'The company\u2019s form opens empty: what we filled in does not carry over.')); add(acts, url && out('jf-second', 'Open the page', url), button('jf-second', 'I sent it myself', function (b) { settle(b, x, true); }, 'yes' + k), button('jf-plain', 'Leave it', function (b) { settle(b, x, false); }, 'no' + k)); }
      else if (x.state === 'sent' && j) { var a = el('a', 'jf-plain', 'See it in My jobs'); a.href = '#job/' + encodeURIComponent(x.id); acts.append(a); }
      return acts.firstChild ? add(li, acts) : li;
    }
    async function settle(b, x, yes) {
      back[x.id] = 1; changed(); var f = o.card.querySelector('[data-key]'); if (f) f.focus({ preventScroll: true });
      try { var j = o.store.get(x.id); if (yes && j && j.stage === 'saved') await o.store.save(x.id, { stage: 'applied' }); await o.calls.remove(x.id); jobs = jobs.filter(function (z) { return z.id !== x.id; }); changed(); o.say(yes ? 'Marked as applied.' : 'It stays in My jobs as Saved. We will not send it.'); }
      catch (e) { delete back[x.id]; changed(); o.say('That was not saved. ' + (lost(e) ? 'Check your connection and try again.' : 'Try again.'), null, true); }
    }

    // ================================================================ over the dashboard: #check one job at a time, #answers the kept answers
    function go(hash) { came = true; root.location.hash = hash; }
    function check_(id) { now = id || ''; go('#check'); }
    function route() {
      var h = root.location.hash, to = h === '#check' ? 'check' : h === '#answers' ? 'answers' : ''; if (to === view) return;
      if (to && !view) { y = root.scrollY; focusBack = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.key; }
      if (to) {
        view = to; html.setAttribute('data-view', to); o.view.hidden = false; root.scrollTo(0, 0);
        if (to === 'answers') return answers(true);
        aside = {}; line = ready().map(function (x) { return x.id; }); if (now && line.indexOf(now) > 0) line = [now].concat(line.filter(function (id) { return id !== now; })); total = line.length; now = line[0] || ''; return check(true);
      }
      view = ''; now = ''; if (/^(check|answers)$/.test(html.getAttribute('data-view'))) html.removeAttribute('data-view'); o.view.hidden = true; o.view.replaceChildren(); came = false; changed(); if (/^#feed|^$/.test(h)) root.scrollTo({ top: y, left: 0, behavior: 'instant' });
      var b = o.card.querySelector('[data-key="' + focusBack + '"]') || o.card.querySelector('[data-key]'); if (b && html.getAttribute('data-tab') === 'feed') b.focus({ preventScroll: true });
    }
    function leave() { if (came) root.history.back(); else root.location.hash = '#feed'; }
    function bar(label) { o.view.setAttribute('aria-label', label); return add(el('div', 'view__bar'), chevron(button('view__back', 'Back to Jobs for you', leave)), el('span', 'ck__count')); }

    function draft(x) { var k = x.id + '|' + x.seen; return drafts[k] = drafts[k] || { answers: {}, agreed: {}, before: {}, keep: {}, use: x.tailored ? 'tailored' : 'own' }; }
    function given(q) { var k = kept.filter(function (z) { return flat(z.ask) === flat(q.ask); })[0]; return k && (!(q.options || []).length || q.options.indexOf(k.answer) >= 0) ? k.answer : ''; }
    function openLeft(x) { var d = draft(x); return (x.asks || []).map(function (q, i) { return (d.answers[q.ask] || '').length ? '' : 'a' + i; }).concat((x.agrees || []).map(function (a) { return d.agreed[a.id] ? '' : 'v' + a.id; })).filter(Boolean); }
    // new ones that got ready meanwhile join the end; one whose form changed is drawn anew
    function refresh() { ready().forEach(function (x) { if (line.indexOf(x.id) < 0 && !aside[x.id]) { line.push(x.id); total++; } }); if (!now) { now = line[0] || ''; if (now) return check(false); } var x = card(now); if (x && x.state === 'check' && x.seen !== o.view.dataset.seen) check(false, NO.changed); else if (now && (!x || x.state !== 'check')) { o.say('The one you had open was taken out.'); check(true); } else counts(); }
    function counts() {
      var c = o.view.querySelector('.ck__count'); if (c) c.textContent = line.length ? (total - line.length + 1) + ' of ' + total : '';
      var s = o.view.querySelector('.ck__sending'), k = by(['sending']).length + Object.keys(busy).filter(function (id) { return busy[id] === 'send' && (!card(id) || card(id).state === 'check'); }).length; if (s) s.textContent = k ? n(k, 'application') + ' going out now' : '';
    }
    function next() { line = line.filter(function (id) { return id !== now; }); now = line[0] || ''; check(true); }
    // after a tap, the next open one comes into sight if it is not. Never for the keyboard: there the focus leads
    function onward(x, from) { if (pointer) setTimeout(function () { if (view === 'check' && now === x.id) follow(x, from); }, 90); }
    function follow(x, from) { var open = openLeft(x), at = [].slice.call(o.view.querySelectorAll('[data-spot]')), i = at.findIndex(function (f) { return f.dataset.spot === from; }), f = at.slice(i + 1).filter(function (z) { return open.indexOf(z.dataset.spot) >= 0; })[0], foot = o.view.querySelector('.ck__foot'); if (f && foot && f.getBoundingClientRect().bottom > foot.getBoundingClientRect().top) f.scrollIntoView({ block: 'center', behavior: gently() }); }

    function choice(id, options, value, set) {
      var r = el('div', 'ap__opts' + (options.length === 2 && options.join('').length < 24 ? ' ap__opts--two' : '')); options.forEach(function (v) { var l = el('label'), i = el('input'); i.type = 'radio'; i.name = id; i.value = v; i.checked = v === value; i.addEventListener('change', function () { set(v); }); r.append(add(l, i, el('span', '', v))); }); return r;
    }
    function field(id, q, value, set) {
      var options = (q.options || []).length ? q.options : q.kind === 'yesno' ? ['Yes', 'No'] : [], f;
      if (q.kind === 'many') { f = el('div', 'ap__opts'); options.forEach(function (v) { var l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = v; c.checked = value.indexOf(v) >= 0; c.addEventListener('change', function () { set([].filter.call(f.querySelectorAll('input'), function (z) { return z.checked; }).map(function (z) { return z.value; })); }); f.append(add(l, c, el('span', '', v))); }); return f; }
      if (options.length && options.length <= 8) return choice(id, options, value, set);
      if (options.length) { f = el('select'); [''].concat(options).forEach(function (v) { var z = el('option', '', v || 'Choose'); z.value = v; f.append(z); }); f.value = value; f.addEventListener('change', function () { set(f.value); }); }
      else { f = el(q.kind === 'long' ? 'textarea' : 'input'); if (q.kind === 'long') f.rows = 4; else f.type = 'text'; if (q.max) f.maxLength = q.max; f.value = value; f.autocomplete = 'off'; f.addEventListener('input', function () { set(f.value.trim()); }); }
      f.setAttribute('aria-label', String(q.ask)); return f;
    }
    function question(x, q, i, foot) {
      var d = draft(x), spot = 'a' + i, f = el('fieldset', 'ap__q'), note = el('small', 'ck__before'); f.dataset.spot = spot;
      if (d.answers[q.ask] === undefined) { var options = q.options || [], first = q.now && (!options.length || options.indexOf(q.now) >= 0) ? q.now : keeps(q) ? given(q) : ''; d.answers[q.ask] = first; if (first) d.before[q.ask] = q.now ? 'The company\u2019s page filled this in. Is it right?' : 'Your answer from before. Change it if it is different here.'; }
      note.textContent = d.before[q.ask] || ''; note.hidden = !d.before[q.ask];
      add(f, el('legend', '', String(q.ask)), q.aboutUs ? el('small', '', 'Only you can answer this one.') : q.kind === 'many' ? el('small', '', 'Choose all that fit.') : null, note, field('ck' + i, q, d.answers[q.ask], function (v) { d.answers[q.ask] = v; delete d.before[q.ask]; note.hidden = true; f.classList.remove('is-open'); foot(); if (q.kind !== 'many') onward(x, spot); }));
      if (keeps(q)) { var l = el('label', 'ap__keep'), c = el('input'); c.type = 'checkbox'; c.checked = d.keep[q.ask] !== false; c.addEventListener('change', function () { d.keep[q.ask] = c.checked; }); f.append(add(l, c, el('span', '', 'Keep this answer for next time'))); }
      return f;
    }
    function promise(x, a, foot) {
      var d = draft(x), f = el('div', 'ck__agree'), id = 'ckt' + a.id, text = el('p', 'ck__text', String(a.text)), set = function (v) { d.agreed[a.id] = v; f.classList.remove('is-open'); foot(); }, g; f.dataset.spot = 'v' + a.id; text.id = id; f.append(text);
      (a.links || []).forEach(function (l) { var url = safe(l.url); if (url) f.append(add(el('p', 'ck__link'), out('', l.text || 'Read it', url))); });
      if (a.kind === 'choice') { g = choice('ckv' + a.id, a.options || [], d.agreed[a.id] || '', function (v) { set(v); onward(x, 'v' + a.id); }); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', id); }
      else if (a.kind === 'sign') { g = el('label', 'ck__sign', 'Type your full name to sign'); var i = el('input'); i.type = 'text'; i.autocomplete = 'off'; i.value = d.agreed[a.id] || ''; i.setAttribute('aria-describedby', id); i.addEventListener('input', function () { set(i.value.trim()); }); g.append(i); }
      else { g = el('label', 'ck__tick'); var c = el('input'); c.type = 'checkbox'; c.checked = !!d.agreed[a.id]; c.setAttribute('aria-describedby', id); c.addEventListener('change', function () { set(c.checked); if (c.checked) onward(x, 'v' + a.id); }); add(g, c, el('span', '', 'I read this and I agree')); }
      return add(f, g);
    }
    // the resume that goes, in one line; opened: what changed for this job, the file, and the way back to their own
    function resume(x) {
      if (!x.resume) return null; var d = draft(x), t = x.tailored && x.tailored.changes && x.tailored.changes.length ? x.tailored : null, look = function () { return button('jf-second', 'Look at it', function (z) { showResume(z, x, t ? d.use : ''); }); };
      if (!t) return add(el('div', 'ck__resume ck__resume--own'), add(el('span'), el('b', '', 'Your resume, as it is'), el('small', '', x.resume)), look());
      var box = el('details', 'ck__resume'), b = el('b'), use, ul = el('ul', 'ck__was'), words = function () { b.textContent = d.use === 'tailored' ? 'Your resume, tailored to this job' : 'Your resume, as it is'; }; words();
      t.changes.forEach(function (c) { ul.append(add(el('li'), add(el('p'), el('span', 'ck__tag', 'Before'), el('span', '', c.was || 'Not there')), add(el('p', 'is-now'), el('span', 'ck__tag', 'Now'), el('span', '', c.now || 'Taken out')))); });
      use = choice('ckuse', ['Send the tailored one', 'Send mine as it is'], d.use === 'tailored' ? 'Send the tailored one' : 'Send mine as it is', function (v) { d.use = /tailored/.test(v) ? 'tailored' : 'own'; words(); }); use.setAttribute('role', 'radiogroup'); use.setAttribute('aria-label', 'Which resume goes out');
      return add(box, add(el('summary'), add(el('span'), b, el('small', '', n(t.changes.length, 'line') + ' changed. See what is different'))), ul, use, look());
    }
    function check(top, note) {
      var x = now && card(now); while (now && (!x || x.state !== 'check' || busy[x.id])) { line = line.filter(function (id) { return id !== now; }); now = line[0] || ''; x = now && card(now); }
      var page = el('div', 'ck'), b = bar('Applications that need you'); o.view.dataset.seen = x ? x.seen : ''; o.view.dataset.id = x ? x.id : '';
      if (!x) {
        var moving = by(['queued', 'working']).length + line_().length, h1 = el('h1', '', total ? 'That was the last one' : loaded ? 'Nothing needs you right now' : 'Looking up your applications'); h1.tabIndex = -1;
        add(page, add(el('section', 'ck__card ck__done'), h1, el('p', 'ck__sending'), el('p', '', moving ? n(moving, 'more is', 'more are') + ' being filled in. ' + (moving === 1 ? 'It shows' : 'They show') + ' up here.' : loaded ? 'A job counts as sent when the company confirms it.' : ''), add(el('div', 'jf-acts'), button('submit-btn', 'Back to Jobs for you', leave))));
        o.view.replaceChildren(b, page); counts(); if (top) h1.focus({ preventScroll: true }); return;
      }
      var c = el('section', 'ck__card'), h = el('h1', '', x.title || 'Your application'), foot = el('div', 'ck__foot'), said = el('p', 'ap__left'), asks = x.asks || [], agrees = x.agrees || [], rows = (x.rows || []).filter(function (r) { return !asks.some(function (q) { return q.ask === r[0]; }); }), send = button('submit-btn', 'Send', function () { sendNow(x); }, 'send'); h.tabIndex = -1; said.setAttribute('role', 'status'); said.id = 'ckLeft'; send.setAttribute('aria-describedby', 'ckLeft');
      function count() { var k = openLeft(x).length, t = k ? n(k, 'thing') + ' left for you' : 'Nothing is open. Send it when you are ready.'; if (said.textContent !== t) said.textContent = t; send.classList.toggle('is-off', !!k); }
      add(c, note ? el('p', 'ln__why', note) : null, h, el('p', 'ck__facts', [x.company, x.place, x.pay].filter(Boolean).join(' \u00b7 ')), resume(x));
      if (asks.length) { c.append(el('h2', '', asks.length === 1 ? 'One question for you' : asks.length + ' questions for you')); asks.forEach(function (q, i) { c.append(question(x, q, i, count)); }); }
      if (agrees.length) { c.append(el('h2', '', x.company + ' asks you to agree')); agrees.forEach(function (a) { c.append(promise(x, a, count)); }); }
      if (rows.length) { var every = el('details', 'ck__all'), dl = el('dl', 'ap__sent'); rows.forEach(function (r) { dl.append(add(el('div'), el('dt', '', String(r[0])), el('dd', '', String(r[1] || 'Left empty')))); }); c.append(add(every, el('summary', '', 'See the ' + n(rows.length, 'answer') + ' we filled in'), dl)); }
      add(foot, said, add(el('div', 'jf-acts'), send, button('jf-second', 'Later', function () { put(x, 'later'); }, 'later'), button('jf-plain', 'Don\u2019t apply', function () { put(x, 'no'); }, 'dont')));
      add(page, c, foot, el('p', 'ck__sending')); o.view.replaceChildren(b, page); count(); counts(); if (top) { root.scrollTo(0, 0); h.focus({ preventScroll: true }); }
    }
    // Send: the next job is there at once, the server works behind it. What it could not send comes back with the reason.
    async function sendNow(x) {
      var open = openLeft(x); if (open.length) { [].forEach.call(o.view.querySelectorAll('[data-spot]'), function (f) { f.classList.toggle('is-open', open.indexOf(f.dataset.spot) >= 0); }); var f = o.view.querySelector('[data-spot="' + open[0] + '"]'); if (f) { f.scrollIntoView({ block: 'center', behavior: gently() }); var i = f.querySelector('input,select,textarea'); if (i) i.focus({ preventScroll: true }); } return; }
      var d = draft(x), keep = (x.asks || []).filter(function (q) { return keeps(q) && d.keep[q.ask] !== false && given(q) !== d.answers[q.ask]; }).map(function (q) { return { ask: q.ask, answer: d.answers[q.ask], options: q.options || [], kind: q.kind }; });
      kept = kept.filter(function (k) { return !keep.some(function (z) { return flat(z.ask) === flat(k.ask); }); }).concat(keep); busy[x.id] = 'send'; aside[x.id] = 1; next();
      var a; try { a = await o.calls.send(x.id, { seen: x.seen, answers: d.answers, agreed: d.agreed, use: d.use }); } catch (e) { a = { ok: false, why: /signed-out/.test(e.message) ? NO.link : lost(e) ? 'No connection. It was not sent, as far as we know. Try again.' : 'Our server did not answer. Try again.', check: true }; }
      if (a.ok) { if (keep.length) o.calls.keep(keep).catch(function () { kept = kept.filter(function (k) { return keep.indexOf(k) < 0; }); o.say('Your application is on its way. Your answers could not be kept for next time.'); }); clearTimeout(timer); timer = setTimeout(look, 900); return; }
      if (a.check) { delete busy[x.id]; await look(); if (card(x.id) && card(x.id).state !== 'check') return; }       // the answer got lost: it may be on its way already
      delete busy[x.id]; delete aside[x.id]; if (a.job && a.job.id === x.id) jobs = jobs.map(function (z) { return z.id === x.id ? a.job : z; }); var reason = a.why || NO[a.reason] || 'It was not sent. Look at it once more.', c = card(x.id);
      if (view === 'check' && c && c.state === 'check') { if (line.indexOf(x.id) < 0) line.push(x.id); if (!now || now === x.id) { now = x.id; check(true, reason); } else { o.say(name(x) + ' was not sent. ' + reason, null, true); counts(); } } else { o.say(name(x) + ' was not sent. ' + reason, null, true); changed(); }
    }
    async function put(x, what) {
      aside[x.id] = 1; next(); if (what === 'later') { try { await o.calls.later(x.id); } catch (e) {} return; }
      busy[x.id] = 'out'; var t = setTimeout(async function () { try { await o.calls.remove(x.id); jobs = jobs.filter(function (z) { return z.id !== x.id; }); } catch (e) { o.say(name(x) + ' could not be taken out. Nothing is sent without you.', null, true); } delete busy[x.id]; changed(); }, 10000);
      o.say(name(x) + ' is taken out. It stays in My jobs as Saved.', [['Undo', function () { clearTimeout(t); delete busy[x.id]; delete aside[x.id]; if (view !== 'check') return changed(); line = [x.id].concat(line); now = x.id; check(true); }]]);
    }
    async function showResume(b, x, use) {
      b.disabled = true; var words = b.textContent; b.textContent = 'Opening'; var d = el('dialog', 'ap__dlg ck__paper'), box = el('div'), h = el('h2', '', 'The resume that goes out'); h.id = 'ckPaper'; d.setAttribute('aria-labelledby', h.id);
      try { var pdf = await o.calls.resume(x.id, use); add(d, add(el('header'), h, button('jf-second', 'Close', function () { d.close(); })), box); d.addEventListener('close', function () { d.remove(); if (b.isConnected) b.focus({ preventScroll: true }); }); document.body.append(d); d.showModal(); await o.paper(box, { pdf: pdf, label: 'Your resume' }); }
      catch (e) { d.remove(); o.say('Your resume did not open. Try again.', null, true); } b.disabled = false; b.textContent = words;
    }

    // ================================================================ the kept answers: see, change, delete
    function answers(top) {
      var page = el('div', 'ck'), c = el('section', 'ck__card'), h = el('h1', '', 'My answers'), state = el('p', 'ck__saved'); h.tabIndex = -1; state.setAttribute('role', 'status');
      add(c, h, el('p', 'ck__facts', 'We ask these once and use them again when a company asks the same. You see every answer before you press Send. Questions about your health, your background or who you are get asked each time and are not kept.'), state);
      function save(k, v) { var was = k.answer; if (!v || v === was) return; k.answer = v; state.textContent = 'Saving'; o.calls.keep([k]).then(function (a) { if (!a.ok) throw new Error('server'); state.textContent = 'Saved.'; }, function (e) { throw e; }).catch(function () { k.answer = was; answers(); o.view.querySelector('.ck__saved').textContent = 'Not saved. Check your connection and try again.'; }); }
      if (keptState !== 'ok') c.append(add(el('div', 'ck__none'), el('p', '', keptState === 'bad' ? 'Your answers did not load.' : 'Loading your answers.'), keptState === 'bad' ? button('jf-second', 'Try again', readKept) : null));
      else if (!kept.length) c.append(add(el('div', 'ck__none'), el('p', '', 'Nothing kept yet. The first time a company asks something, you can keep your answer.')));
      else {
        kept.forEach(function (k, i) {
          var f = el('fieldset', 'ap__q'), text = !(k.options || []).length && k.kind !== 'yesno', g = field('ka' + i, k, k.answer, text ? function () {} : function (v) { save(k, v); }); if (text) g.addEventListener('change', function () { save(k, g.value.trim()); });
          var del = button('jf-plain', 'Delete', async function () { kept = kept.filter(function (z) { return z !== k; }); answers(); var t = o.view.querySelectorAll('.ap__q .jf-plain')[Math.max(0, i - 1)] || o.view.querySelector('h1'); t.focus({ preventScroll: true }); try { await o.calls.forget(k.ask); o.view.querySelector('.ck__saved') && (o.view.querySelector('.ck__saved').textContent = 'Deleted.'); } catch (e) { kept.splice(i, 0, k); if (view === 'answers') answers(); o.say('Not deleted. Check your connection and try again.', null, true); } }); del.setAttribute('aria-label', 'Delete the answer to: ' + k.ask);
          c.append(add(f, el('legend', '', k.ask), g, del));
        });
        var sure = el('div', 'ck__sure'), ask_ = button('jf-second', 'Delete all my answers', function () { sure.replaceChildren(el('b', '', 'Delete all ' + kept.length + '?'), button('jf-second', 'Yes, delete them', async function (b) { b.disabled = true; try { await o.calls.forget(); kept = []; answers(true); } catch (e) { b.disabled = false; o.say('Not deleted. Check your connection and try again.', null, true); } }), button('jf-plain', 'Keep them', function () { sure.replaceChildren(ask_); ask_.focus(); })); sure.querySelector('button').focus(); }); c.append(add(sure, ask_));
      }
      o.view.replaceChildren(bar('My answers'), add(page, c)); if (top) h.focus({ preventScroll: true });
    }

    // ================================================================ for the list and My jobs
    function stand(feed) { var p = mine.get(String(feed)), x = ofFeed(feed); if (p) return { word: WORDS[p.state][0], kind: WORDS[p.state][1], why: p.why || 'It is in line. We start in a moment.' }; if (!x || back[x.id]) return null; var w = word(x); return { word: w[0], kind: w[1], why: why(x), id: x.id, check: x.state === 'check' && !busy[x.id], sent: x.state === 'sent' }; }
    function open(feed) {      // a press on how it stands
      var s = stand(feed); if (!s) return; if (s.check) return check_(s.id); all = 'every'; draw(); var x = ofFeed(feed), li = [].filter.call(o.card.querySelectorAll('.ap__item'), function (z) { return x && z.dataset.job === x.id || !x && z.querySelector('b').textContent === name(mine.get(String(feed)).job); })[0];
      if (li) { li.tabIndex = -1; li.scrollIntoView({ block: 'center', behavior: gently() }); li.focus({ preventScroll: true }); }
    }
    root.addEventListener('hashchange', route); document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); });
    draw(); look().then(route);
    return { look: look, press: press, tick: tick, picked: function (feed) { return picks.has(String(feed)); }, stand: stand, open: open, chooser: chooser, redraw: draw, left: left,
      takes: function (system) { return !!system && (!sites || sites.indexOf(system) >= 0); }, quick: function (system) { return quick.indexOf(system) >= 0; }, early: EARLY,
      stateOf: function (id) { var x = card(id); return x && !back[id] ? word(x)[0] : ''; } };
  }
  root.ATSApply = { mount: mount };
})(window);
