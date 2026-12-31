/* assets/autopilot-page.js (12-30): Autopilot in the dashboard. The person says once which jobs they want and gives permission; our server sends the applications that fit.
 * Loaded only for accounts with the mark apply, and only when the server's status says autopilot: true (account.html, APPLYING). Until then nobody sees a word of it.
 *
 * var auto = ATSAutopilotPage.mount({ calls: ATSApplyCalls.make(..), row: element over the list in Jobs for you, places(q) -> Promise of [names], resumes() -> [{ id, name }], best() -> id,
 *   kit(resumeId) -> Promise of { profile, resume, resumeText }, throws 'setup' when the answers are not there yet, setup(resumeId, next), answers() opens My answers (all assets/apply.js), search() -> Promise of the job search, applied() -> [{ url, company, title }] never to be picked, me: user id, say(text, actions, bad) })
 *   field(id, question, value, set) -> the same answer field as in Apply
 * It has its own tab (tab_ below makes it, or takes the one with data-tab-name=autopilot when the bar brings one). assets/autopilot-early.js puts the tab and the empty shape there before the first paint for who had it at the last visit.
 * Addresses: #autopilot (where it stands), #autopilot/about what it is, for who has not set it up (where the tab leads then), #autopilot/rules all rules on one screen, #autopilot/<step> one rule, #autopilot/agree, #autopilot/first, #autopilot/do/<id> one job the person finishes.
 * Setup is three screens (rules, agree, first) when the search or the answers are known; with nothing saved the four questions of ASK come before.
 * What the server takes and answers: apply-runner/AUTOPILOT-CALLS.md. The permission (words, version) comes from there and is shown exactly so; the server keeps it with the time.
 * It never says more than the server said: only state "sent" counts as sent, "not confirmed" stands apart, and every number on these pages comes from the server.
 * All text from the server or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  // Letter for letter as agreed (12-30), each line checked against the server's code. Change one only together with it
  var NEVER = [['Make up an answer. If the form needs one we do not have, it waits for you.'], ['Sign your name or agree to legal terms for you.'], ['Guess about your health or a criminal record.', 'Voluntary questions, like disability or veteran status, get the choice you saved. Without one we leave them empty.'], ['Get around a page that asks if you are a person.'], ['Apply to a company on your skip list.'], ['Send the same job twice.']];
  var HOURS = { full: 'Full-time', part: 'Part-time' }, SHIFTS = { day: 'Days', evening: 'Evenings', night: 'Nights', weekend: 'Weekends' }, FIELD = { titles: 'jobs', place: 'where', miles: 'where', remote: 'where', pay: 'pay', pay_unit: 'pay', shifts: 'when', hours: 'when', skip: 'skip', match: 'most', most: 'most', mode: 'mode', alone: 'mode' }, MODE = { auto: 'All by itself', hybrid: 'Some by itself', review: 'Always ask me' }, UNSAID = { ask: 'Ask me first', skip: 'Skip it', apply: 'Apply anyway' };
  var STEPS = [
    ['jobs', 'Which jobs do you want?', 'Autopilot applies for you. First, tell it what to look for.'], ['where', 'Where do you want to work?'], ['pay', 'What is the lowest pay you would take?'],
    ['when', 'When can you work?', 'Pick everything that works for you. Nothing picked means any time.'], ['skip', 'Any companies to skip?', 'We never apply there. Add the place you work now if they should not know.'], ['most', 'How many a day, at most?'], ['mode', 'How should it work?']];
  var LONG = ['jobs', 'where', 'pay', 'when', 'rules', 'agree', 'first'], SHORT = ['rules', 'agree', 'first'];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? Number(v).toFixed(2) : n(Math.round(v))); }
  function pay(j) { var a = j.pay_min, b = j.pay_max, u = j.pay_unit; if (!u || !(a || b)) return 'Pay not listed'; return (a && b && a !== b ? money(a, u) + ' to ' + money(b, u) : a ? (b ? '' : 'From ') + money(a, u) : 'Up to ' + money(b, u)) + (u === 'hour' ? ' an hour' : ' a year'); }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function flat(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function list(a) { return Array.isArray(a) ? a : []; }
  function and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function when(ms) { var d = new Date(ms), t = new Date(), day = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000), at = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); return (day === 0 ? 'Today' : day === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + ', ' + at; }

  function need(x) {      // also for the rows in My jobs (ATSAutopilotPage.need)
    var k = x && x.kind, c = x && x.count || 1; return { question: 'Answer ' + many(c, 'question'), tick: c === 1 ? 'Read and tick 1 box' : 'Read and tick ' + c + ' boxes', code: 'Type the code they emailed you', sign: 'Sign', person: 'Tick: are you a person?', account: 'Sign in to the company', company: 'Finish on the company\u2019s page' }[k] || 'Look it over and send it';
  }
  function clock(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  var calmly = root.matchMedia('(prefers-reduced-motion:reduce)');
  function time(s) { return !s ? '' : s < 55 ? 'about ' + Math.max(5, Math.round(s / 5) * 5) + ' seconds' : 'about ' + many(Math.max(1, Math.round(s / 60)), 'minute'); }

  function mount(o) {
    var html = document.documentElement, view = el('section', 'view view--check au'), A = o.calls.auto, st = null, r = null, at = '', came = 0, board = false, held_ = 0, y = 0, turn = 0, timer = 0, asked = 0, fits = null, count = null, only = false, out = [], ticked = false, log = null, busy = false, resume = '', wants = null, snap = null, missing = {}, modeLines = {}, job = null, typed = {}, known = {}, all = [], gone = {}, held = false, short = false, DRAFT = 'atshack:autopilot:' + (o.me || ''), early = root.ATSAutopilotEarly;
    var seen = 0, lost = false, stuck = '', drawn = '', wide = {}, older = null, had = {}, filled_ = 0, stood = -1;      // seen: when our server last said how it stands. lost: it did not answer since
    if (early) early.claim(); var old_ = document.getElementById('autopilotHost'); view.hidden = true; view.id = 'autopilotHost'; if (old_) old_.replaceWith(view); else document.getElementById('applyHost').after(view);
    // ================================================================ the tab. The bar of the dashboard has it and does all of it; only on a page without one it is made here, with what is selected and the arrow keys
    var tabs_ = document.getElementById('accountTabs'), tab_ = tabs_ && tabs_.querySelector('[data-tab-name=auto],[data-tab-name=autopilot]'), ours = !tab_ || tab_.hasAttribute('data-early');
    if (tabs_ && !tab_) { tab_ = el('a', 'acc-tab', 'Autopilot'); tab_.id = 'tabAutopilot'; tab_.setAttribute('role', 'tab'); tab_.setAttribute('aria-controls', 'autopilotHost'); tab_.dataset.tabName = 'autopilot'; tab_.href = '#autopilot'; tab_.tabIndex = -1; tab_.setAttribute('aria-selected', 'false'); var next_tab = document.getElementById('tabJobs'); if (next_tab) next_tab.after(tab_); else tabs_.append(tab_); }
    if (tab_) tab_.hidden = false;
    function mark() {
      if (!tabs_) return; if (!ours) return;
      [].forEach.call(tabs_.querySelectorAll('[role=tab]'), function (t) { var on = at ? t === tab_ : t.dataset.tabName === html.getAttribute('data-tab'); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      if (at && tabs_.scrollWidth > tabs_.clientWidth) tabs_.scrollLeft = tab_.offsetLeft - (tabs_.clientWidth - tab_.offsetWidth) / 2;
    }
    if (tabs_) {
      document.addEventListener('atshack:tab', mark);
      tab_.addEventListener('click', function (e) { if (!at || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (/^(home|about)$/.test(at)) return; came = 0; root.location.hash = tab_.getAttribute('href'); });      // from one rule, the tab goes back to the start
      if (ours) tabs_.addEventListener('keydown', function (e) {
        var all_ = [].filter.call(tabs_.querySelectorAll('[role=tab]'), function (t) { return t.getClientRects().length; }), i = all_.indexOf(document.activeElement), k = all_.length, to = { ArrowRight: (i + 1) % k, ArrowLeft: (i + k - 1) % k, Home: 0, End: k - 1 }[e.key]; if (i >= 0 && all_[i] === tab_ && e.key === ' ') { e.preventDefault(); return void tab_.click(); } if (i < 0 || to === undefined) return; e.preventDefault(); e.stopPropagation(); all_[to].focus();
      }, true);
    }
    var live = el('p', 'jf-live'); live.setAttribute('role', 'status');

    // ================================================================ the address decides which screen stands there
    function go(to) { came++; root.location.hash = '#autopilot' + (to ? '/' + to : ''); }
    function here() { var m = /^#autopilot(?:\/(do\/[^\/]+|\w+))?$/.exec(root.location.hash); return m ? m[1] || 'home' : ''; }
    function home() { root.location.hash = html.hasAttribute('data-feed') ? '#feed' : '#jobs'; }
    function back() { if (board) { if (!held_) { held_ = 1; setTimeout(function () { held_ = 0; }, 500); root.history.back(); } return; } if (came > 0)      // it was opened from the board of Applications
 { came--; root.history.back(); } else if (at === 'home') home(); else { came = 0; root.location.replace('#autopilot'); } }
    async function route(e) {
      var to = here(); if (to === at) return; clearTimeout(timer); had = {}; if (!at && to.indexOf('do/') === 0 && e && e.oldURL && html.getAttribute('data-tab') === 'jobs' && !/#feed/.test(e.oldURL)) board = true; if (to && to.indexOf('do/')) board = false; html.toggleAttribute('data-do', to.indexOf('do/') === 0);
      if (!to) { at = ''; came = 0; board = false; html.removeAttribute('data-do'); only = false; if (html.getAttribute('data-view') === 'autopilot') html.removeAttribute('data-view'); view.hidden = true; view.replaceChildren(); stood = -1; mark(); row(); root.scrollTo({ top: y, left: 0, behavior: 'instant' }); var b = o.row.querySelector('button'); if (b) b.focus({ preventScroll: true }); return; }
      if (!at) y = root.scrollY; at = to; html.setAttribute('data-view', 'autopilot'); view.hidden = false; mark(); if (to.indexOf('do/') || root.innerWidth < 861) root.scrollTo(0, 0);
      if ((!st || !st.rules && !wants) && !(await load())) return; if (at !== to) return; draw();
    }
    function draw() {
      if (at.indexOf('do/') === 0) return task(); if (at === 'about') { if (st.state === 'new') return about(); at = 'home'; root.history.replaceState(null, '', '#autopilot'); } if (at === 'home' && st.state === 'new') return about();
      if ((at === 'agree' || at === 'first' || at === 'rules') && st.state !== 'new' && !again()) { at = 'home'; root.history.replaceState(null, '', '#autopilot'); }
      if (at === 'first' && !ticked) { at = 'agree'; root.history.replaceState(null, '', '#autopilot/agree'); }
      if (/^(home|agree|rules)$/.test(at)) { if (only && snap) r = snap; only = false; snap = null; if (st.state !== 'new' && st.rules) r = norm(st.rules); }      // Back instead of Save: as it was
      if (at === 'home') return running(); if (at === 'rules') return rules(); if (at === 'agree') return agree(); if (at === 'first') return first();
      var i = STEPS.findIndex(function (s) { return s[0] === at; }); if (i < 0) { at = 'home'; root.history.replaceState(null, '', '#autopilot'); return draw(); } if (!only && (st.state !== 'new' || way() === SHORT)) { only = true; snap = copy(r); } step(i);
    }
    function copy(x) { return JSON.parse(JSON.stringify(x)); }
    function way() { return short ? SHORT : LONG; }
    function again() { return !st.agreed || st.agreed.version !== st.version || st.agree === true; }      // no permission on file for these words, or a freer way was picked since
    async function load() {
      waitFor(); var slow = setTimeout(function () { var w = view.querySelector('.is-wait .au-sub'); if (w) w.textContent = live.textContent = 'This takes longer than usual. We are still trying.'; }, 6000);
      try { var a = await sure(A.get()); if (!a.rules && !wants) wants = await Promise.race([o.search(), new Promise(function (y_) { setTimeout(y_, 4000); })]).catch(function () {}) || {}; take(a); if (a.state !== 'new') A.save({ applied: o.applied() }).catch(function () {}); return true; } catch (e) { trouble(e, function () { at = ''; route(); }); return false; } finally { clearTimeout(slow); }
    }
    async function sure(p) { var a = await p; if (!a || a.ok !== true) throw Object.assign(new Error((a && a.reason) || 'server'), { reason: a && a.reason, field: a && a.field }); return a; }
    function take(a) {
      st = a; seen = Date.now(); lost = false; try { root.localStorage.setItem('atsAutopilot', (o.me || '') + '|' + a.state); } catch (e) {} mark(); var s = a.rules || {}, kept = null; if (!a.rules) { try { kept = JSON.parse(root.sessionStorage.getItem(DRAFT) || 'null'); } catch (e) {} s = Object.assign({}, a.start, fromSearch(), kept); }
      r = norm(s); short = !!(r.titles.length || r.place || r.remote === 'only'); missing = { titles: !r.titles.length, place: !r.place && r.remote !== 'only' };
      if (!resume) resume = o.best() || '';
    }
    function norm(s) {
      var max = st.maxDay || 3; return { titles: list(s.titles).map(function (x) { return typeof x === 'string' ? { title: flat(x), level: 'any' } : { title: flat(x && x.title), level: x && x.level || 'any' }; }).filter(function (x) { return x.title; }).slice(0, 5), place: s.place || '', miles: Math.max(10, s.miles || 25), remote: s.remote || 'no', pay: s.pay || null, pay_unit: s.pay_unit || 'hour', unsaid: UNSAID[s.unsaid] ? s.unsaid : 'ask',
        hours: list(s.hours), shifts: list(s.shifts), skip: list(s.skip), match: typeof s.match === 'number' ? s.match : 40, mode: MODE[s.mode] ? s.mode : 'hybrid', alone: typeof s.alone === 'number' ? s.alone : 85, most: Math.max(1, Math.min(s.most || max, max)) };
    }
    function fromSearch() {      // the job search they made in Jobs for you
      var w = wants || {}, x = {}; if (w.title) x.titles = String(w.title).split(/\s*[,;\/]\s*/).filter(Boolean); if (w.place) x.place = w.place; if (+w.miles) x.miles = +w.miles <= 10 ? 10 : +w.miles <= 25 ? 25 : +w.miles <= 50 ? 50 : 100; if (w.remote) x.remote = w.remote; if (+w.pay > 0) { x.pay = +w.pay; x.pay_unit = w.pay_unit === 'hour' ? 'hour' : 'year'; } return x;
    }
    function hold() { if (!st.rules) try { root.sessionStorage.setItem(DRAFT, JSON.stringify(r)); } catch (e) {} }      // this tab only, until it is saved on the server
    var WHY = { plan: 'Your plan has ended. Autopilot needs a plan.', locked: 'Your account is locked. Write to us and we look into it.', off: 'Autopilot is switched off right now. Try again later.', mark: 'Autopilot is not open for your account yet.', unchecked: 'We could not check your plan just now. Try again in a minute.', paused: 'Autopilot is paused. Turn it on first.' };
    function why(e) { return WHY[e.reason] || (root.navigator.onLine === false ? 'You are offline. Connect to the internet and try again.' : e.message === 'signed-out' ? 'You were signed out. Sign in again.' : 'Our server did not answer. Try again in a minute.'); }
    function plans() { var a = el('a', 'submit-btn', 'See plans'); a.href = '#plan'; return a; }
    var keyed = false; document.addEventListener('keydown', function () { keyed = true; }, true); document.addEventListener('pointerdown', function () { keyed = false; }, true);      // WebKit does not always say :focus-visible after Tab
    var again_ = null;      // what to do when the connection is back
    function trouble(e, f) { var plan = e.reason === 'plan'; frame(plan ? 'Your plan has ended' : 'This did not load', [el('p', 'ck__empty', plan ? 'Autopilot needs a plan.' : why(e))], plan ? [button('jf-second', 'Try again', f), plans()] : [button('submit-btn', 'Try again', f)]); again_ = f; }

    // ================================================================ one screen: Back, a card, and the buttons below it
    function frame(title, parts, buttons, o2) {
      o2 = o2 || {}; again_ = null; drawn = ''; var step_ = o2.at === undefined ? -1 : o2.at, dir = step_ < stood ? 'back' : 'on'; stood = step_; var b = button('view__back', 'Back', back), box = el('div', 'ck'), card = el('div', 'ck__card au-in au-in--' + dir), h = el('h1', 'au-h', title); b.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'); h.tabIndex = -1; b.hidden = at === 'home';      // it has its own tab: from its first screen there is nowhere back to
      add(card, o2.count, h, o2.say && el('p', 'au-say', o2.say)); parts.forEach(function (p) { if (p) card.append(p); }); box.append(card);
      if (buttons && buttons.length) { var f = el('div', 'ck__foot au-foot'); add(f, o2.line); buttons.forEach(function (x) { if (x) f.append(x); }); box.append(f); }
      view.setAttribute('aria-label', 'Autopilot: ' + title); view.replaceChildren(add(el('div', 'view__bar'), b), box, live); h.focus({ preventScroll: true }); return card;
    }
    // the page of the tab itself: its title on the band of the dashboard like on every tab, then the dark card with where it stands, cards below, no Back. A quiet repaint keeps the focus and the place
    function page(title, say_, band_, parts, quiet_) {
      again_ = null; stood = -1; var h = el('h1', '', title), box = el('div', 'au-home' + (quiet_ ? '' : ' au-in')); h.tabIndex = -1; add(box, add(el('header', 'page-h g-head'), h, el('p', '', say_)), band_); parts.forEach(function (p) { if (p) box.append(p); });
      view.setAttribute('aria-label', 'Autopilot: ' + title); view.replaceChildren(box, live); if (!quiet_) h.focus({ preventScroll: true }); return h;
    }
    function waitFor() {      // the shape of the page before our server answered: no state and no number
      if (/^(home|about)$/.test(at)) { var b = add(el('section', 'au-band is-wait'), el('div', 'au-band__n'), add(el('div', 'au-band__w'), el('p', 'au-word', 'One moment'), el('p', 'au-sub', '\u00A0')), el('div', 'au-band__b')); page('Autopilot', '\u00A0', b, [el('div', 'au-part g-card is-wait')]); } else frame('One moment', []);
    }
    function progress(id, k) { var i = k === undefined ? way().indexOf(id) : id, of = k || way().length, p = el('div', 'au-prog'), bar = el('div', 'au-bar'), f = el('i'), to = Math.round((i + 1) / of * 100); f.style.width = (filled_ || to) + '%'; filled_ = to; root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { f.style.width = to + '%'; }); }); bar.setAttribute('aria-hidden', 'true'); bar.append(f); return add(p, el('p', '', (k ? '' : 'Step ') + (i + 1) + ' of ' + of), bar); }

    // the live count. It changes only when the server answered for exactly these rules
    function recount(now) {
      var mine = ++asked; clearTimeout(recount.t); if (!count) return; if (!r.titles.length || (r.remote !== 'only' && !flat(r.place))) { fits = null; return tell(); }
      count.classList.add('is-wait'); if (!fits) count.replaceChildren(el('span', '', 'Counting the jobs that fit'));
      recount.t = setTimeout(async function () {      // the server counts once a second at most: a refused one is asked again
        for (var go_ = 0; go_ < 3; go_++) { var a; try { a = await A.fits(r); if (mine !== asked) return; if (a && a.reason === 'search' && /^(place|title|pay)$/.test(a.why)) a.field = a.why === 'title' ? 'titles' : a.why; if (a && (a.ok || a.field)) { fits = a; return tell(true); } } catch (e) { if (mine !== asked) return; } await new Promise(function (y_) { setTimeout(y_, 1100); }); if (mine !== asked) return; }
        fits = { bad: true }; tell(true);
      }, now ? 0 : 600);
    }
    async function known_() { for (var i = 0; ; i++) { var a = await A.fits(r); if (!a || a.reason !== 'often' || i > 3) return a; await new Promise(function (y_) { setTimeout(y_, 1100); }); } }      // is the place known? The server counts once a second at most: 'too often' is no yes, so it is asked again
    function tell(say) {
      if (!count) return; count.classList.remove('is-wait'); count.replaceChildren(); if (!fits) return; if (fits.field) return void add(count, el('span', '', fits.field === 'place' ? 'We do not know that place yet.' : 'Something here does not fit yet.'));
      if (fits.bad) return void add(count, el('span', '', 'We could not count the jobs just now. You can go on.'));
      add(count, el('b', '', fits.fits ? (fits.capped ? 'More than ' : 'About ') + many(fits.fits, 'job') + (fits.fits === 1 ? ' fits' : ' fit') + ' right now' : 'No open job fits right now'));
      if (!fits.fits) add(count, el('span', '', 'Try another job title, a longer way, or less strict rules.')); else if (typeof fits.sendable === 'number') { var can = Math.min(fits.sendable, fits.fits), rest = fits.fits - can; add(count, el('span', '', !can ? 'Autopilot cannot send to any of these companies yet. You open them yourself.' : !rest && !fits.capped ? 'Autopilot can try ' + (can === 1 ? 'it.' : 'all of them.') : 'Autopilot can try about ' + n(can) + '. The rest you open yourself.')); }
      var mine = { where: ['distance', 'remote'], pay: ['pay'], when: ['hours', 'shift'], skip: ['company'], most: ['match'] }[at] || [], lost = list(fits.out).reduce(function (s, x) { return s + (mine.indexOf(x.rule) >= 0 ? +x.count || 0 : 0); }, 0);
      if (lost) add(count, el('span', '', 'What you picked here leaves out ' + many(lost, 'job') + '.'));      // so a strict pick shows what it costs, before it is saved
      paintModes(); if (say) live.textContent = count.innerText;
    }
    function paintModes() {      // only jobs Autopilot can really try. Numbers that do not add up with "can try" are not shown at all
      Object.keys(modeLines).forEach(function (k) { var m = fits && fits.modes && fits.modes[k], a = m && +m.alone || 0, b = m && +m.ask || 0, c = m && +m.out || 0, d = m && +m.later || 0, w = [a && n(a) + ' without asking', b && n(b) + ' would ask you', c && n(c) + ' left out', d && n(d) + ' on a later day'].filter(Boolean); modeLines[k].textContent = !w.length || typeof fits.sendable !== 'number' || a + b + c + d > fits.sendable ? '' : 'Today: about ' + w.join(', ') + '.'; });
    }
    function unsaid(words) { var all_ = UNSAID; if (r.mode === 'auto') all_ = { skip: UNSAID.skip, apply: UNSAID.apply }; return group('What if a job does not say it?', opts('unsaid', all_, r.mode === 'auto' && r.unsaid === 'ask' ? 'skip' : r.unsaid, function (v) { r.unsaid = v; recount(); }), words); }
    function modes() {      // the three ways, each with the server's sentence and what it would mean today
      var g = el('div', 'au-modes'); modeLines = {}; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'How should it work?'); ['hybrid', 'review', 'auto'].forEach(function (k) { var l = el('label'), i = el('input'), say_ = st.modes && st.modes[k]; if (!say_) return; i.type = 'radio'; i.name = 'auMode'; i.value = k; i.checked = r.mode === k; i.addEventListener('change', function () { r.mode = k; if (g.changed) g.changed(); hold(); }); modeLines[k] = el('span', 'au-now'); g.append(add(l, i, add(el('span', 'au-mode'), el('b', '', MODE[k]), el('span', '', say_), modeLines[k]))); }); paintModes(); return g.childElementCount ? g : null;
    }

    // ================================================================ 1. the setup
    function opts(name, all, on, set, many_) {
      var g = el('div', 'ap__opts au-opts'); Object.keys(all).forEach(function (k) { var l = el('label'), i = el('input'); i.type = many_ ? 'checkbox' : 'radio'; i.name = 'au' + name; i.value = k; i.checked = many_ ? on.indexOf(k) >= 0 : on === k; i.addEventListener('change', function () { set(many_ ? [].filter.call(g.querySelectorAll('input'), function (z) { return z.checked; }).map(function (z) { return z.value; }) : k); }); g.append(add(l, i, el('span', '', all[k]))); }); return g;
    }
    function group(words, node, hint) { var f = el('fieldset', 'au-group'); return add(f, el('legend', '', words), node, hint && el('p', 'jf-hint', hint)); }
    function tags(label, ph, all, max, make) {      // words as tags: Enter or Add puts one in, a tap takes it out
      var box = el('div', 'au-tags'), l = el('label', 'au-label', label), line = el('div', 'au-add'), i = el('input'), ul = el('ul', 'au-list'), bad = el('p', 'jf-bad'); i.type = 'text'; i.id = 'auTag'; i.placeholder = ph; i.maxLength = 80; i.autocomplete = 'off'; l.htmlFor = i.id; bad.id = 'auTagBad'; bad.setAttribute('role', 'alert'); bad.hidden = true; ul.setAttribute('aria-label', label);
      function paint() { ul.replaceChildren.apply(ul, all.map(function (x_, at_) { var t = x_.title || x_; var b = button('au-tag', null, function () { all.splice(at_, 1); paint(); recount(); live.textContent = t + ' removed.'; (ul.querySelectorAll('button')[Math.min(at_, all.length - 1)] || i).focus(); }); b.setAttribute('aria-label', 'Remove ' + t); add(b, el('span', '', t), el('i', '', '\u00D7')); b.lastChild.setAttribute('aria-hidden', 'true'); return add(el('li'), b); })); ul.hidden = !all.length; }
      box.put = function () { var ok = true; i.value.split(/\s*[,;\n]\s*/).map(flat).filter(Boolean).forEach(function (t) { if (all.some(function (x) { return (x.title || x).toLowerCase() === t.toLowerCase(); })) return; if (all.length >= max) { ok = false; return; } all.push(make ? make(t) : t); live.textContent = t + ' added.'; }); i.value = ''; paint(); recount(); box.bad(ok ? '' : max + ' is the most. Take one out first.'); return ok; };
      box.bad = function (w) { bad.textContent = w; bad.hidden = !w; if (w) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } };
      box.input = i; i.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (flat(i.value)) box.put(); else next(); } }); paint();
      return add(box, l, add(line, i, button('jf-second', 'Add', function () { if (flat(i.value)) box.put(); i.focus(); })), bad, ul);
    }
    var BAD = { place: 'We could not find that place. Type a city and state, like "Dallas, TX", or a ZIP code.', titles: 'We do not know that job title. Try other words.' };
    async function save(kit) { await sure(A.save(kit ? { rules: r, kit: kit, applied: o.applied() } : { rules: r })); st.rules = JSON.parse(JSON.stringify(r)); try { root.sessionStorage.removeItem(DRAFT); } catch (e) {} }
    function placeField() {
      var box = el('div'), p = el('input'), towns = el('datalist'), pl = el('label', 'au-label', 'City or ZIP code'), wait, last = ''; p.type = 'text'; p.id = 'auPlace'; p.value = r.place; p.placeholder = 'Dallas, TX or 75201'; p.maxLength = 80; p.autocomplete = 'off'; towns.id = 'auTowns'; p.setAttribute('list', towns.id); pl.htmlFor = p.id;
      p.addEventListener('input', function () { r.place = flat(p.value); recount(); clearTimeout(wait); var q = r.place; if (q.length < 2 || /^\d/.test(q) || q === last) return; wait = setTimeout(async function () { last = q; try { var got = await o.places(q); if (flat(p.value) === q) towns.replaceChildren.apply(towns, list(got).map(function (x) { var v = el('option'); v.value = x; return v; })); } catch (e) {} }, 220); });
      p.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); next(); } });
      box.input = p; return add(box, pl, p, towns);
    }
    var check = null;      // what this screen still needs before Next: '' or the words to say
    function next() { if (view.querySelector('.au-go')) view.querySelector('.au-go').click(); }
    function step(i) {
      var id = STEPS[i][0], parts = [], oops = el('p', 'jf-bad au-oops'); oops.setAttribute('role', 'alert'); oops.hidden = true; modeLines = {}; check = function () { return ''; };
      if (id === 'jobs') {
        var t = tags('Job title', 'store manager', r.titles, 5, function (x) { return { title: x, level: 'any' }; }); parts.push(t); check = function () { if (flat(t.input.value) && !t.put()) return ' '; if (!r.titles.length) { t.bad('Type at least one job title, like "store manager".'); t.input.focus(); return ' '; } return ''; };
      } else if (id === 'where') {
        var near = el('div'), pp = placeField(), p = pp.input;
        add(near, pp, group('How far is OK?', opts('miles', { 10: '10 miles', 25: '25 miles', 50: '50 miles', 100: '100 miles' }, String(r.miles), function (v) { r.miles = +v; recount(); }))); near.hidden = r.remote === 'only';
        parts.push(near, group('Work from home?', opts('remote', { no: 'No', also: 'Also show me those', only: 'Only from home' }, r.remote, function (v) { r.remote = v; near.hidden = v === 'only'; recount(); })));
        check = function () { if (r.remote !== 'only' && !flat(r.place)) { p.focus(); return 'Type your city and state, or a ZIP code.'; } return ''; };
      } else if (id === 'pay') {
        var a = el('input'), al = el('label', 'au-label', 'Lowest pay'), wrap = el('div', 'au-pay'); a.type = 'text'; a.inputMode = 'decimal'; a.id = 'auPay'; a.value = r.pay ? String(r.pay) : ''; a.placeholder = 'Any'; a.maxLength = 12; a.autocomplete = 'off'; al.htmlFor = a.id;
        var read = function () { var raw = a.value.replace(/[$,\s]/g, ''), m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(raw); if (!raw) return null; return m && +m[1] > 0 ? m[1] * (m[2] ? 1000 : 1) : NaN; };
        a.addEventListener('input', function () { var v = read(); if (v === v) { r.pay = v; un.hidden = !v; recount(); } }); a.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); next(); } });
        var un = unsaid('Most jobs do not show their pay.'); un.hidden = !r.pay;
        parts.push(al, add(wrap, add(el('div', 'au-dollar'), el('span', '', '$'), a), opts('unit', { hour: 'an hour', year: 'a year' }, r.pay_unit, function (v) { r.pay_unit = v; recount(); })), el('p', 'jf-hint', 'Leave it empty if any pay is fine.'), un);
        check = function () { var v = read(); if (v !== v) { a.focus(); return 'Type the pay as a number, like 18.'; } if (v && r.pay_unit === 'hour' && v > 500) { a.focus(); return 'That is a lot for one hour. Did you mean a year?'; } if (v && r.pay_unit === 'year' && v < 1000) { a.focus(); return 'That is low for a whole year. Did you mean an hour?'; } r.pay = v; return ''; };
      } else if (id === 'when') {
        var not = unsaid('Most jobs do not say their hours or shift.'), any = function () { not.hidden = !r.hours.length && !r.shifts.length; recount(); };
        parts.push(group('Hours', opts('hours', HOURS, r.hours, function (v) { r.hours = v; any(); }, true)), group('Shifts', opts('shifts', SHIFTS, r.shifts, function (v) { r.shifts = v; any(); }, true)), not); not.hidden = !r.hours.length && !r.shifts.length;
      } else if (id === 'skip') {
        var s = tags('Company name', 'Company name', r.skip, 100); parts.push(s, el('p', 'jf-hint', 'None? Just go on.')); check = function () { return flat(s.input.value) && !s.put() ? ' ' : ''; };
      } else if (id === 'mode') {
        var m_ = modes(), strong = group('What counts as a strong match?', opts('alone', [75, 85, 95].concat(r.alone).filter(function (x) { return x >= r.match; }).reduce(function (a_, x) { a_[x] = x + '% or more'; return a_; }, {}), String(r.alone), function (v) { r.alone = +v; recount(); })); strong.hidden = r.mode !== 'hybrid'; if (m_) m_.changed = function () { strong.hidden = r.mode !== 'hybrid'; }; parts.push(m_, strong);
      } else {
        var num = el('output', 'au-num', String(r.most)), max = st.maxDay || 3, MATCH = { 0: 'Any match', 40: 'Fair or better', 70: 'Strong only' }, less = button('au-pm', '\u2212', function () { set(-1); }), more = button('au-pm', '+', function () { set(1); }), set = function (d) { r.most = Math.max(1, Math.min(max, r.most + d)); num.textContent = r.most; live.textContent = d ? 'At most ' + r.most : ''; less.setAttribute('aria-disabled', r.most <= 1); more.setAttribute('aria-disabled', r.most >= max); };
        if (!MATCH[r.match]) MATCH = Object.assign({}, MATCH, { [r.match]: r.match + '% or better' }); less.setAttribute('aria-label', 'One less'); more.setAttribute('aria-label', 'One more'); set(0); parts.push(add(el('div', 'au-most'), less, num, more), el('p', 'jf-hint', 'If fewer jobs fit, we send fewer. ' + max + ' a day is the most you can pick.'),
          group('How well must a job match your resume?', opts('match', MATCH, String(r.match), function (v) { r.match = +v; recount(); })));
      }
      count = el('p', 'au-count is-live'); count.setAttribute('aria-hidden', 'false');
      var words = only ? 'Save' : 'Next', nxt = button('submit-btn au-go', words, async function (b) {
        if (b.disabled) return; var bad = check(); oops.hidden = !flat(bad); oops.textContent = flat(bad); if (bad) return; b.disabled = true; b.textContent = 'Saving';
        try {
          if (st.state === 'new') { if (id === 'where' && r.remote !== 'only') { var ok_ = await known_(); if (ok_ && (ok_.field === 'place' || ok_.why === 'place')) throw Object.assign(new Error('x'), { field: 'place' }); } hold(); if (at !== id) return; if (id === 'jobs') missing.titles = false; if (id === 'where') missing.place = false; if (only) { only = false; snap = null; back(); } else go(LONG[i + 1]); return; }
          await save(); take(await sure(A.get())); if (at !== id) return; only = false; snap = null; if (st.agree === true) { came = 0; return root.location.replace('#autopilot/agree'); } o.say(st.state === 'running' ? 'Saved. It counts from the next job on.' : 'Saved.'); back();
        } catch (e) { if (at !== id) return; b.disabled = false; b.textContent = words; oops.textContent = e.field ? BAD[e.field] || 'Something here does not fit. Look it over.' : why(e); oops.hidden = false; }
      });
      frame(STEPS[i][1], parts.concat(oops), [nxt], { at: only ? undefined : way().indexOf(id), count: only ? null : progress(id), say: STEPS[i][2], line: count }); tell(); recount(true);
    }

    // ================================================================ 0. nothing set up yet: what it does, what it can not do, one button
    function about() {
      var b = add(el('section', 'au-band au-band--new'), add(el('div', 'au-band__w'), el('p', 'au-word', 'We apply where automatic sending is allowed.'), el('p', 'au-sub', 'Many jobs still need you.')), add(el('div', 'au-band__b'), button('au-switch au-switch--off', 'Set it up', function () { go(way()[0]); }), el('p', 'au-small', 'A few short screens. Nothing is sent before you press Start.')));
      function say_(title, cls, lines) { var u = el('ul', 'au-points ' + cls); lines.forEach(function (t) { u.append(el('li', '', t)); }); return add(el('section', 'au-part g-card'), el('h2', '', title), u); }
      page('Autopilot applies for you', 'Tell us once what you want.', b, [add(el('div', 'au-pair'),
        say_('What it does', 'au-points--yes', ['It looks for jobs that fit your rules: the job, the place, the pay and the hours.', 'It fills in the company\u2019s form with your resume and the answers you saved, and sends it.', 'It shows you every job it sent and every job it skipped.', 'You can pause it at any time.']),
        say_('What it can not do', 'au-points--you', ['Many companies take no automatic applications. You open those yourself.', 'Some forms need you: a new question, your signature, a code from your email. We fill in the rest and you finish it.', 'It can not promise you an interview or a job.'])),
        add(el('section', 'au-part g-card'), never())]);
    }

    // ================================================================ 2. the permission
    function sum(skip) {      // the rules in plain words, each with its Change
      var time = r.hours.map(function (k) { return HOURS[k]; }).concat(r.shifts.map(function (k) { return SHIFTS[k].toLowerCase(); })).join(', ');
      var rows = [['jobs', 'Jobs', and(r.titles.map(function (x) { return x.title; }))], ['where', 'Where', r.remote === 'only' ? 'Only from home' : r.place + ', up to ' + r.miles + ' miles' + (r.remote === 'also' ? ', or from home' : '')], ['pay', 'Pay', r.pay ? money(r.pay, r.pay_unit) + (r.pay_unit === 'hour' ? ' an hour' : ' a year') + ' or more' : 'Any pay'],
        ['when', 'When', time || 'Any time'], (r.pay || time) && [r.pay ? 'pay' : 'when', 'Not said', UNSAID[r.mode === 'auto' && r.unsaid === 'ask' ? 'skip' : r.unsaid]], ['skip', 'Skip', r.skip.length ? and(r.skip) : 'No company'], ['most', 'A day', 'At most ' + r.most + (r.match ? ', match ' + r.match + '% or better' : '')], at === 'home' && st.modes && ['mode', 'How', MODE[r.mode] + (r.mode === 'hybrid' ? ', from ' + r.alone + '% match' : '')]], d = el('dl', 'au-sum');
      rows.forEach(function (x) { if (!x || list(skip).indexOf(x[0]) >= 0) return; d.append(line(x[1], x[2], function () { only = true; snap = copy(r); go(x[0]); })); }); return d;
    }
    function line(name, text, f) { var b = button('jf-plain', 'Change', f); b.setAttribute('aria-label', 'Change: ' + name); return add(el('div'), el('dt', '', name), el('dd', '', text), b); }
    function rules() {      // everything we know on one screen. Only what is really missing is asked, right here
      var oops = el('p', 'jf-bad au-oops'), all_ = list(o.resumes()), parts = [], t_, p_, d, pick = el('select'); oops.setAttribute('role', 'alert'); oops.hidden = true; modeLines = {};
      if (missing.titles) { t_ = tags('Which jobs do you want?', 'store manager', r.titles, 5, function (x) { return { title: x, level: 'any' }; }); parts.push(t_); } if (missing.place) { p_ = placeField(); parts.push(p_); }
      d = sum([missing.titles && 'jobs', missing.place && 'where']); if (all_.length) { all_.forEach(function (x) { var q = el('option', '', x.name); q.value = x.id; pick.append(q); }); if (all_.some(function (x) { return x.id === resume; })) pick.value = resume; else resume = pick.value; pick.id = 'auResume'; pick.setAttribute('aria-label', 'Resume we send'); pick.addEventListener('change', function () { resume = pick.value; }); d.append(add(el('div', 'au-res'), el('dt', '', 'Resume'), add(el('dd'), pick))); }
      d.append(line('Answers', 'The ones you saved', function () { hold(); o.answers(); })); parts.push(d); if (!all_.length) parts.push(el('p', 'au-warn', 'You have no saved resume yet. Make one first, then come back.')); parts.push(oops); count = el('p', 'au-count is-live');
      var no = function (w, f) { oops.textContent = w; oops.hidden = !w; if (f) f.focus(); };
      frame('Here is what we will look for', parts, [button('submit-btn au-go', 'Next', async function (b) {
        no(''); if (t_ && flat(t_.input.value) && !t_.put()) return; if (!r.titles.length) { t_.bad('Type at least one job title, like "store manager".'); return t_.input.focus(); } if (r.remote !== 'only' && !flat(r.place)) return no('Type your city and state, or a ZIP code.', p_ && p_.input); if (!resume) return no('You need a saved resume first.');
        if (p_ || fits && fits.field) { b.disabled = true; try { var a = await known_(), f = a && (a.field || a.reason === 'search' && a.why); } catch (e) {} b.disabled = false; if (at !== 'rules') return; if (f === 'place') { if (!p_) { missing.place = true; rules(); } return (function () { var q = view.querySelector('.au-oops'); q.textContent = BAD.place; q.hidden = false; view.querySelector('#auPlace').focus(); })(); } }
        hold(); go('agree');
      })], { at: way().indexOf('rules'), count: progress('rules'), line: count }); tell(); recount(true);
    }
    function never() { var box = el('div', 'au-never'), u = el('ul'); NEVER.forEach(function (t) { u.append(add(el('li'), el('span', '', t[0]), t[1] && el('small', '', t[1]))); }); return add(box, el('h2', '', 'What we never do'), u); }
    function agree() {
      var fresh = st.state === 'new', text = el('p', 'ck__text au-words', st.words), saw = {}, l = el('label', 'ck__tick au-tick'), i = el('input'), oops = el('p', 'jf-bad'), words = fresh ? 'Next: see the first jobs' : st.state === 'running' ? 'Confirm' : 'Turn on', m = fresh ? modes() : null; i.type = 'checkbox'; ticked = false; oops.id = 'auAgreeBad'; oops.setAttribute('role', 'alert'); oops.hidden = true; count = null; if (!resume) resume = (list(o.resumes())[0] || {}).id || '';
      // nobody agrees to words that were not on the screen: the box takes a tick only when the first and the last line were visible, not under the bar or the button
      i.addEventListener('change', function () { if (i.checked && !(saw.top && saw.end)) { i.checked = false; toRead('Read this first, then tick the box.'); } ticked = i.checked; if (ticked) { oops.hidden = true; i.removeAttribute('aria-describedby'); } });
      i.addEventListener('focus', function () { if (!(saw.top && saw.end) && (keyed || i.matches(':focus-visible'))) text.scrollIntoView({ block: 'start', behavior: 'instant' }); });      // with the keyboard the words come along
      var toRead = function (w) { bad(w); i.setAttribute('aria-describedby', oops.id); text.scrollIntoView({ block: 'start', behavior: 'instant' }); i.focus({ preventScroll: true }); }, bad = function (w) { oops.textContent = w; oops.hidden = false; }, go_ = button('submit-btn au-go', words, async function (b) {
        if (!resume) return bad('You need a saved resume first.'); if (!i.checked) return toRead('Tick the box if you agree. Without it, ' + (fresh || st.state !== 'running' ? 'Autopilot stays off.' : 'it works as before.'));
        b.disabled = true; b.textContent = 'One moment';
        try { var kit = await o.kit(resume); await save(kit); if (at !== 'agree') return; ticked = true; if (fresh) return go('first'); try { await begin([]); } catch (e) { if (e.reason !== 'first') throw e; go('first'); } }
        catch (e) {
          b.disabled = false; b.textContent = words; if (at !== 'agree') return;
          if (e.message === 'setup') return o.setup(resume, function () { if (at === 'agree' && i.checked) b.click(); });      // the one-time answers first, then right on
          if (FIELD[e.field]) { only = true; snap = copy(r); return go(FIELD[e.field]); } bad(e.message === 'resume' ? 'We could not open that resume. Go back and pick another one.' : e.reason === 'words' ? 'The permission has changed. Load this page again and read it.' : why(e));
        }
      });
      frame(fresh ? m ? 'How should it work?' : 'Your permission' : 'Please read this again', [m, m || !fresh ? el('h2', '', 'Your permission') : null, text, add(l, i, el('span', '', 'I agree')), oops, never()], [go_], { at: fresh ? way().indexOf('agree') : undefined, count: fresh ? progress('agree') : null, say: fresh ? '' : st.agree === true && st.agreed ? 'You picked: ' + MODE[r.mode] + '. That needs your OK. Until then it works as before.' : 'The words have changed, so we need your OK again.' });
      ['top', 'end'].forEach(function (k) { var x = el('span', 'au-mark'); x.dataset.at = k; if (k === 'top') text.prepend(x); else text.append(x); });
      var eye = new IntersectionObserver(function (all_) { all_.forEach(function (x) { if (x.isIntersecting) saw[x.target.dataset.at] = true; }); if (saw.top && saw.end) eye.disconnect(); }, { rootMargin: '-' + Math.round(parseFloat(getComputedStyle(html).getPropertyValue('--bar')) || 0) + 'px 0px -' + view.querySelector('.au-foot').offsetHeight + 'px 0px' }); [].forEach.call(text.querySelectorAll('.au-mark'), function (x) { eye.observe(x); });
      if (m) { count = el('p'); if (fits && fits.modes) { count = null; paintModes(); } else recount(true); }
    }
    async function begin(out_) { await sure(A.start({ words: st.words, version: st.version, out: out_ })); take(await sure(A.get())); log = null; ticked = false; came = 0; at = 'home'; root.history.replaceState(null, '', '#autopilot'); draw(); live.textContent = 'Autopilot is on.'; root.scrollTo(0, 0); }

    // ================================================================ 3. the first jobs: nothing goes before Start
    async function first() {
      var mine = ++turn; frame('One moment', [el('p', 'ck__empty', 'We are looking for the first jobs.')], null, { at: way().indexOf('first'), count: progress('first') }); out = [];
      try { var a = await sure(A.first([])); if (mine === turn && at === 'first') firsts(list(a.jobs)); } catch (e) { if (mine === turn && at === 'first') trouble(e, first); }
    }
    function match(p) { return typeof p === 'number' ? el('span', 'jf-pct jf-pct--' + (p >= 70 ? 'strong' : p >= 40 ? 'fair' : 'low'), (p >= 70 ? 'Strong' : p >= 40 ? 'Fair' : 'Low') + ' match ' + Math.round(p) + '%') : null; }
    function away(j) { return typeof j.miles === 'number' ? j.miles < 1 ? 'less than a mile away' : many(Math.round(j.miles), 'mile') + ' away' : ''; }
    function firsts(jobs) {
      var ul = el('ul', 'au-jobs'), oops = el('p', 'jf-bad'); oops.setAttribute('role', 'alert'); oops.hidden = true;
      jobs.forEach(function (j) {
        var li = el('li'), b = button('jf-second', 'Take out', async function (x) { x.disabled = true; x.textContent = 'Taking out'; try { var a = await sure(A.first(out.concat(j.id))); out.push(j.id); if (at !== 'first') return; firsts(list(a.jobs)); live.textContent = j.title + ' is taken out.'; } catch (e) { x.disabled = false; x.textContent = 'Take out'; oops.textContent = why(e); oops.hidden = false; } });
        b.setAttribute('aria-label', 'Take out: ' + j.title + ', ' + j.company); ul.append(add(li, add(el('div'), el('h2', '', j.title), el('p', '', j.company), el('p', 'au-fact', [j.remote ? 'From home' : j.place, away(j)].filter(Boolean).join(', ')), add(el('p', 'au-line'), el('b', '', pay(j)), match(j.pct)), r.mode !== 'review' && j.alone === false ? el('p', 'au-why', 'We ask you first. ' + (j.why || '')) : null), b));
      });
      var start = jobs.length || !st.agreed ? button('submit-btn au-go', jobs.length ? 'Start' : 'Start and wait for jobs', async function (b) {
        if (b.disabled) return; b.disabled = true; b.textContent = 'Starting'; try { await begin(out); }
        catch (e) { b.disabled = false; b.textContent = 'Start'; oops.textContent = e.reason === 'words' || e.reason === 'agree' ? 'The permission has changed. Go back and read it again.' : why(e) + ' Autopilot is not on.'; oops.hidden = false; }
      }) : null;
      frame(jobs.length > 1 ? 'These are the first ' + jobs.length : jobs.length ? 'This is the first one' : 'No job fits right now', [jobs.length ? ul : el('p', 'ck__empty', 'Autopilot can still start. It looks again every day.'), oops], [start], { at: way().indexOf('first'), count: progress('first'), say: jobs.length ? 'Nothing is sent before you press Start.' : '', line: jobs.length ? el('p', 'au-count', r.mode === 'review' ? 'We still ask you before each one.' : 'At most ' + r.most + ' a day. Some may still need you.') : null });
    }

    // ================================================================ 4. on or paused
    async function running(calm) {
      count = null; var mine = ++turn;
      // an answer that was on its way when the person pressed something is old by then: it is thrown away (turn)
      try { if (!log || calm) { var now = calm ? await sure(A.get()) : null, a = await sure(A.log()); if (mine !== turn || at !== 'home') return; if (now) take(now); log = a; if (older) { log.sent = list(a.sent).concat(older.sent.filter(function (x) { return !list(a.sent).some(function (z) { return z.id === x.id; }); })); log.more = older.more; } } } catch (e) { if (mine !== turn || at !== 'home') return; if (!calm) return trouble(e, function () { running(); }); lost = true; }
      if (calm && st.state === 'new') { at = 'about'; root.history.replaceState(null, '', '#autopilot/about'); return about(); }      // taken back in another window
      if (!busy && !(calm && document.querySelector('dialog[open]')) && !(calm && drawn && drawn === sign())) paint(calm);
      later(); if (!calm && Date.now() - seen > 3000) running(true);      // what is kept from before is shown at once and asked again at once
    }
    function later() { clearTimeout(timer); if (at === 'home') timer = setTimeout(function () { if (document.hidden) return; running(true); }, log && list(log.going).length ? 5000 : 20000); }
    function sign() { return JSON.stringify([st.state, st.rules, st.note, st.today, st.agree, st.agreed, st.version, log, lost, Object.keys(gone), new Date().getDate()]); }      // nothing new, nothing drawn: no flicker, and a selected text stays selected
    function pressed() { turn++; later(); }
    function num(x) { return typeof x === 'number' && isFinite(x); }
    function say4() { var t = st.today || {}, y_ = t.yours || 0; if (!num(t.sent)) return ''; return 'Today: ' + n(t.sent) + ' sent' + (num(t.skipped) ? ', ' + n(t.skipped) + ' skipped' : '') + (y_ ? ', ' + n(y_) + (y_ === 1 ? ' needs you' : ' need you') : '') + (t.waiting ? ', ' + n(t.waiting) + ' on the way' : ''); }
    // where every card and row stands, so that after a change they glide to the new place instead of jumping
    function spots() { var m = {}; if (calmly.matches || !view.animate) return m; [].forEach.call(view.querySelectorAll('[data-part],[data-part] li'), function (x) { var r_ = x.getClientRects()[0]; if (r_) m[spot(x)] = r_.top; }); return m; }
    function spot(x) { if (x.dataset.part) return x.dataset.part; var b = x.querySelector('h3,b'), w = b && b.nextElementSibling; return x.closest('[data-part]').dataset.part + '|' + (b ? b.textContent : x.textContent) + '|' + (w ? w.textContent : ''); }
    function glide(was) {
      if (!Object.keys(was).length) return; var moved = {}, jobs_ = [].map.call(view.querySelectorAll('[data-part],[data-part] li'), function (x) { return [x, spot(x), x.getClientRects()[0]]; });
      jobs_.forEach(function (q) { var x = q[0], top = q[2] && q[2].top; if (top === undefined) return; if (was[q[1]] === undefined) { if (top < root.innerHeight) x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: 'ease' }); return; }
        var d = was[q[1]] - top; if (x.dataset.part) moved[q[1]] = d; else d -= moved[x.closest('[data-part]').dataset.part] || 0; if (Math.abs(d) < 1 || top > root.innerHeight + 400 || Math.abs(d) > 1600) return; x.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,.9,.3,1)' }); });
    }
    function limit() { return st.rules && num(st.rules.most) ? st.rules.most : 0; }
    function full_() { return !!limit() && !!st.today && num(st.today.sent) && st.today.sent >= limit(); }      // done for today: the server's number against the limit it keeps
    function band() {      // the state, today and the one button. Every number is the server's; without one there is none
      var on = st.state === 'running', done = on && full_(), t = st.today || {}, lim = limit(), old = !!st.agreed && st.agreed.version !== st.version;
      var b = button('au-switch' + (on ? '' : ' au-switch--off'), on ? 'Pause' : 'Turn on', async function (x) {
        if (busy) return; if (!on && again()) return go('agree'); busy = true; pressed(); x.disabled = true; x.textContent = on ? 'Pausing' : 'Turning on';
        try { var a = await sure(on ? A.pause() : A.resume()); pressed(); st.state = on ? 'paused' : 'running'; st.note = ''; stuck = ''; seen = Date.now(); lost = false; busy = false; try { root.localStorage.setItem('atsAutopilot', (o.me || '') + '|' + st.state); } catch (e) {} if (at !== 'home') return; paint(true); view.querySelector('.au-switch').focus({ preventScroll: true }); live.textContent = on ? 'Paused. Nothing new is sent.' : 'Autopilot is on.'; if (a.sending) o.say('Paused. One was already going out: ' + a.sending.title + ', ' + a.sending.company + '.'); }
        catch (e) { busy = false; pressed(); if (e.reason === 'agree') return go('agree'); if (at === 'home') { stuck = e.reason === 'plan' ? 'plan' : ''; paint(true); view.querySelector('.au-switch').focus({ preventScroll: true }); } o.say((on ? 'It is not paused yet. ' : 'It is not on yet. ') + why(e), null, true); }
      }); b.dataset.key = 'switch';
      var sub = el('p', 'au-sub'), head = add(el('div', 'au-band__w'), el('p', 'au-word', done ? 'Done for today' : on ? 'Pause it whenever you want.' : 'Turn it on when you are ready.'), sub);
      if (lost) { sub.classList.add('is-lost'); sub.textContent = (root.navigator.onLine === false ? 'You are offline.' : 'Our server does not answer right now.') + ' This is how it stood at ' + clock(seen) + '.'; }
      else if (stuck === 'plan' && !on) { var a_ = el('a', '', 'See plans'); a_.href = '#plan'; add(sub, 'Your plan has ended. Autopilot needs a plan. ', a_); }
      else sub.textContent = st.note || (old && !on ? 'The words of your permission have changed, so we need your OK again.' : done ? 'You can close this page.' : '\u00A0');
      if (say4()) head.append(el('p', 'au-today', say4()));
      var more = [num(t.skipped) && t.skipped ? n(t.skipped) + ' skipped' : '', t.yours ? n(t.yours) + (t.yours === 1 ? ' needs you' : ' need you') : '', t.waiting ? n(t.waiting) + ' on the way' : ''].filter(Boolean), box = el('div', 'au-band__n'), bar = el('div', 'au-fill'), i_ = el('i');
      if (num(t.sent)) { var big = add(el('p', 'au-big'), el('b', '', n(t.sent)), el('span', '', 'sent today')); big.setAttribute('aria-hidden', 'true'); box.append(big); if (lim) { i_.style.width = Math.min(100, Math.round(t.sent / lim * 100)) + '%'; bar.setAttribute('aria-hidden', 'true'); box.append(add(bar, i_)); } } else box.append(el('p', 'au-big au-big--no', 'No number for today yet'));
      if (lim) box.append(el('p', 'au-small', 'At most ' + n(lim) + ' a day')); if (more.length) { var m_ = el('p', 'au-mini', more.join(', ')); m_.setAttribute('aria-hidden', 'true'); box.append(m_); }
      return add(el('section', 'au-band ' + (done ? 'is-done' : on ? 'is-on' : 'is-paused')), box, head, add(el('div', 'au-band__b'), b));
    }
    function part(name, title, say_, act) { var s = el('section', 'au-part g-card'), h = add(el('div', 'au-head'), add(el('div'), el('h2', '', title), say_ && el('p', 'au-say', say_)), act); s.dataset.part = name; return add(s, h); }
    function some(name, jobs, max) { return wide[name] || jobs.length <= max + 2 ? jobs : jobs.slice(0, max); }      // a long list starts short
    function rest(name, jobs, max) { if (some(name, jobs, max) === jobs) return null; var b = button('jf-second au-more', 'Show all ' + n(jobs.length), function () { wide[name] = true; paint(true); }); b.setAttribute('aria-label', 'Show all ' + n(jobs.length) + ', ' + ({ sent: 'what we sent', yours: 'you could finish these' }[name] || name)); return b; }
    var held_ = null;      // a button that is switched off while we ask loses the focus: which one it was
    function keyOf(x) { return x.dataset.key || x.getAttribute('aria-label') || x.textContent; }
    function paint(calm) {
      var on = st.state === 'running', act_ = calm && document.activeElement && view.contains(document.activeElement) && document.activeElement, was = act_ ? keyOf(act_) : '', wasIn = act_ && act_.closest('[data-part]') ? act_.closest('[data-part]').dataset.part : '', lent = held_, top = root.scrollY, opened = calm ? [].map.call(view.querySelectorAll('details[open]'), function (d) { return d.id; }) : [], from = calm ? spots() : {};
      var card = band(), parts = [], yours = (doing.cards = null, all = [], list(log && log.yours)), all_ = list(log && log.sent), sent = all_.filter(function (j) { return j.state === 'sent'; }), unsure = all_.filter(function (j) { return j.state !== 'sent'; }).concat(yours.filter(function (j) { return j.reason === 'unsure'; }).map(function (j) { return Object.assign({}, j, { state: 'not confirmed' }); })), skipped = list(log && log.skipped);
      yours = yours.filter(function (j) { return !gone[j.id] && j.reason !== 'unsure'; });
      var old = on && !!st.agreed && st.agreed.version !== st.version; if (on && (st.agree === true || old)) { var note_ = add(el('section', 'au-part au-note'), el('p', '', old ? 'The words of your permission have changed, so we need your OK again.' : 'You picked: ' + MODE[r.mode] + '. That needs your OK. Until then it works as before.'), button('submit-btn submit-btn--inline', 'Read and agree', function () { go('agree'); })); note_.dataset.part = 'note'; parts.push(note_); }
      var asks = list(log && log.asks); if (asks.length) parts.push(asking(asks)); else if (had.asks) parts.push(part('asks', 'Should we send these?', 'That was the last one. Nothing waits for your OK.'));
      if (yours.length) parts.push(finish(yours)); else if (had.yours) parts.push(part('yours', 'You could finish these', 'That was the last one.'));
      if (list(log && log.going).length) { var w_ = el('ul', 'au-jobs'); log.going.forEach(function (j) { w_.append(face(add(el('li'), add(el('div'), el('h3', '', j.title), el('p', '', j.company)), el('span', 'ap__state ap__state--later', 'On its way')), j.company)); }); parts.push(add(part('going', 'Going out now'), w_)); }
      doubt.cards = gone_.cards = null; if (unsure.length) parts.push(add(part('unsure', 'Not sure these arrived', 'Their page showed no answer. Look for an email from them. We will not send them again.'), went(some('not sure', unsure, 5), doubt), rest('not sure', unsure, 5)));
      var s = part('sent', 'What we sent'); if (sent.length) add(s, went(some('sent', sent, 8), gone_), rest('sent', sent, 8)); else s.append(el('p', 'ck__empty', on ? 'Nothing yet. Each one shows up here.' + (!asks.length && !yours.length && !unsure.length && !list(log && log.going).length ? ' Autopilot looks again every day.' : '') : 'Nothing yet.')); parts.push(s);
      if (log && log.more && sent.length && some('sent', sent, 8) === sent) s.append(button('jf-second au-more', 'Show older ones', async function (x) { x.disabled = true; pressed(); try { var a = await sure(A.log(log.more)); pressed(); older = { sent: sent.concat(list(a.sent)), more: a.more }; log.sent = older.sent.concat(all_.filter(function (j) { return j.state !== 'sent'; })); log.more = a.more; wide.sent = true; if (at === 'home') paint(true); } catch (e) { x.disabled = false; o.say(why(e), null, true); } }));
      if (skipped.length) { var d = el('details', 'au-part g-card au-skipped'), k = el('ul'); d.id = 'auSkipped'; d.dataset.part = 'skipped'; skipped.forEach(function (j) { k.append(add(el('li'), el('b', '', j.title + ', ' + j.company), el('span', '', j.say || 'We did not send it.'))); }); d.open = opened.indexOf('auSkipped') >= 0; parts.push(add(d, el('summary', '', 'What we skipped'), k)); }
      parts.push(add(part('rules', 'What you asked for'), sum(), st.agreed && button('jf-plain au-end', 'Take back my permission', end)));
      if (asks.length) had.asks = true; if (yours.length) had.yours = true;
      var h = page(on ? 'Autopilot is on' : 'Autopilot is paused', on ? 'It applies for you, even with this page closed.' : 'Nothing new is sent while it is paused.', card, parts, calm); shared(); drawn = sign(); if (!calm) return; root.scrollTo({ top: top, left: 0, behavior: 'instant' });
      held_ = null; if (!act_ && lent && document.activeElement === document.body) { act_ = h; was = lent[0]; wasIn = lent[1]; }
      if (act_ && !view.contains(document.activeElement)) { var can_ = [].slice.call(view.querySelectorAll('button,a,summary')).filter(function (x) { return !x.disabled && x.getClientRects().length; }), f = can_.filter(function (x) { return keyOf(x) === was; })[0] || can_.filter(function (x) { return wasIn && x.closest('[data-part="' + wasIn + '"]'); })[0] || h; f.focus({ preventScroll: true }); }
      glide(from);
    }
    // a small sign in front of a row: the first letter of the company on its colour (assets/tile.js, the same on every page). For the eye only
    function face(li, name) { li.dataset.face = root.ATSTile.letter(name); li.style.setProperty('--face', root.ATSTile.colour(name)); return li; }
    function faces(node) { [].forEach.call(node.querySelectorAll('.ap-list>li'), function (li) { var w = li.querySelector('.ap-list__w span'); face(li, w && w.textContent); }); }
    // ================================================================ one tap: jobs that fit and wait for a yes
    function asking(asks) {
      var u = el('ul', 'au-jobs'), open = asks.filter(function (j) { return !j.yes; }), SAY = { pay: 'the pay', hours: 'the hours', shift: 'the shift' };
      async function tell_(b, ids, yes) { var w = b.textContent; held_ = document.activeElement === b ? [keyOf(b), 'asks'] : null; b.style.minWidth = b.offsetWidth + 'px'; b.disabled = true; b.textContent = 'One moment'; pressed(); try { var a = await sure(yes ? A.yes(ids) : A.no(ids)); pressed(); if (yes) list(log && log.asks).forEach(function (j) { if (ids.indexOf(j.id) >= 0) j.yes = true; }); else if (log) log.asks = list(log.asks).filter(function (j) { return ids.indexOf(j.id) < 0; }); if (at !== 'home') return; paint(true); live.textContent = yes ? 'OK, on its turn.' : 'We leave it out.'; } catch (e) { b.disabled = false; b.textContent = w; o.say((e.reason === 'gone' ? 'That job is not open any more.' : why(e)), null, true); if (e.reason === 'gone') running(true); } }
      asks.forEach(function (j) {
        var no = button('jf-second', 'No', function (b) { tell_(b, [j.id], false); }), w = j.why, yes = button(asks.length > 1 || had.many ? 'jf-second au-yes' : 'submit-btn submit-btn--inline', 'Send it', function (b) { tell_(b, [j.id], true); }), name = j.title + ', ' + j.company, left = list(j.unsaid).map(function (k) { return SAY[k]; }).filter(Boolean); no.setAttribute('aria-label', 'No: ' + name); yes.setAttribute('aria-label', 'Send it: ' + name); no.dataset.key = 'no' + j.id; yes.dataset.key = 'yes' + j.id;
        u.append(face(add(el('li'), add(el('div'), el('h3', '', j.title), el('p', '', j.company), el('p', 'au-fact', [j.remote ? 'From home' : j.place, away(j)].filter(Boolean).join(', ')), add(el('p', 'au-line'), el('b', '', pay(j)), match(j.pct)), w || left.length ? el('p', 'au-why', w || 'They do not say ' + and(left) + '.') : null), add(el('div', 'au-two'), j.yes ? el('span', 'ap__state ap__state--sent', 'On its turn') : no, j.yes ? null : yes)), j.company));
      });
      if (asks.length > 1) had.many = true;      // the big button keeps its place while the person answers one by one, so no row moves under the finger
      var big = !had.many ? null : !open.length ? el('p', 'au-all au-all--done', asks.length > 1 ? 'All of these are on their turn' : 'It is on its turn') : button('submit-btn au-all', open.length > 1 ? 'Send all ' + open.length : 'Send the last one', function (b) { tell_(b, open.map(function (j) { return j.id; }), true); }); if (big) big.dataset.key = 'all-asks';
      return add(part('asks', 'Should we send these?', st.state === 'running' && full_() ? 'You reached your ' + limit() + ' for today. What you tap now goes out on the next day.' : st.state !== 'running' ? 'They fit. Nothing goes out while Autopilot is paused.' : 'They fit. Nothing goes out before you tap.', big), u);
    }

    // ================================================================ 5. the handoff: we did the rest, the person does the one thing left
    // the rows of My jobs (assets/apply.js, rows), so an application looks the same everywhere. Without them this page draws its own
    var doing = { node: el('div'), cards: null }, gone_ = { node: el('div'), cards: null }, doubt = { node: el('div'), cards: null };
    function card(state) { return function (j) { return { id: j.id, title: j.title, company: j.company, state: state || j.state, consent: { kind: 'rules' }, need: j.need, secs: j.secs, why: state ? j.say : '', at: j.at }; }; }
    function shared() {
      if (doing.cards) { if (doing.h) doing.h.draw(); else doing.h = o.rows(doing.node, null, { items: function () { return (doing.cards || []).map(card('needs you')); }, changed: function () { faces(doing.node); }, extra: function (x) { return ['Not interested', function () { drop(x); }]; } }); }
      [gone_, doubt].forEach(function (g) { if (!g.cards) return; if (g.h) g.h.draw(); else g.h = o.rows(g.node, null, { items: function () { return (g.cards || []).map(card()); }, changed: function () { faces(g.node); } }); });
    }
    function went(jobs, box) {
      if (o.rows) { box.cards = jobs; return box.node; } var u = el('ul', 'au-jobs'); jobs.forEach(function (j) {
        var sure_ = j.state === 'sent', see = j.copy ? button('jf-second', 'See what we sent', function (x) { full(x, j); }) : null; if (see) { see.dataset.key = 'see' + j.id; see.setAttribute('aria-label', 'See what we sent: ' + j.title + ', ' + j.company); }
        u.append(add(el('li'), add(el('div'), el('h3', '', j.title), el('p', '', j.company), add(el('p', 'au-line'), el('span', 'ap__state ' + (sure_ ? 'ap__state--sent' : 'ap__state--ask'), sure_ ? 'Sent' : 'Not confirmed'), j.at && el('span', 'au-fact', when(j.at))), sure_ ? el('p', 'au-proof', j.proof ? 'Their page said: \u201C' + j.proof + '\u201D' : 'Their page confirmed it.') : null), see));
      }); return u;
    }
    function finish(yours) {
      var u = el('ul', 'au-jobs'), ready = yours.filter(function (j) { return j.need; }).sort(function (a, b) { return (a.can === 'open') - (b.can === 'open') || (a.secs || 1e6) - (b.secs || 1e6); }), old = yours.filter(function (j) { return !j.need; });
      if (o.rows && !old.length) doing.cards = some('yours', ready, 8); else some('yours', ready, 8).forEach(function (j) {
        var go_ = button(ready.length > 1 ? 'jf-second' : 'submit-btn submit-btn--inline', j.can === 'open' ? 'Show me' : 'Do it', function () { all = []; go('do/' + encodeURIComponent(j.id)); }), name = j.title + ', ' + j.company, no = button('jf-plain au-not', 'Not interested', function () { drop(j); }); go_.dataset.key = 'you' + j.id; go_.setAttribute('aria-label', go_.textContent + ': ' + name); no.setAttribute('aria-label', 'Not interested: ' + name);
        u.append(add(el('li'), add(el('div'), el('h3', '', j.title), el('p', '', j.company), add(el('p', 'au-line'), el('b', '', need(j.need)), j.secs ? el('span', 'au-fact', time(j.secs)) : null)), add(el('div', 'au-two'), no, go_)));
      });
      old.forEach(function (j) {      // a server without the handoff: the card in Apply, or the company's page
        var act, url = link(j.url); if (j.can === 'answer') act = button('submit-btn submit-btn--inline', 'Answer', function () { came = 0; root.location.hash = '#apply/' + encodeURIComponent(j.id); }); else if (url) { act = el('a', 'submit-btn submit-btn--inline', 'Open their page'); act.href = url; act.target = '_blank'; act.rel = 'noopener noreferrer'; }
        if (act) { act.dataset.key = 'you' + j.id; act.setAttribute('aria-label', act.textContent + ': ' + j.title + ', ' + j.company); } u.append(add(el('li'), add(el('div'), el('h3', '', j.title), el('p', '', j.company), el('p', 'au-why', j.say || 'This one needs you.')), act));
      });
      if (ready.length > 1) had.row = true;
      return add(part('yours', 'You could finish these', ready.length ? 'Each one needs one thing from you. We do the rest.' : 'We did not send them.', ready.length > 1 || had.row && ready.length ? button('submit-btn au-all', ready.length > 1 ? 'Do them all' : 'Do the last one', function () { all = ready.length > 1 ? ready.map(function (j) { return j.id; }) : []; go('do/' + encodeURIComponent(ready[0].id)); }) : null), doing.cards ? doing.node : u, rest('yours', ready, 8));
    }
    function drop(j, then) {      // off the list at once; the server hears it when nobody took it back
      gone[j.id] = setTimeout(async function () { try { await sure(A.drop(j.id)); } catch (e) { delete gone[j.id]; o.say('It is still on the list. ' + why(e), null, true); if (at === 'home') paint(true); } }, 6000);
      o.say(j.title + ' is off the list.', [['Undo', function () { clearTimeout(gone[j.id]); delete gone[j.id]; if (at === 'home') paint(true); }]]); if (then) then(); else paint(true);
    }
    function id_() { return decodeURIComponent(at.slice(3)); }
    function leave(words) { all = []; log = null; held = false; came = 0; if (board) root.history.back(); else root.location.replace('#autopilot'); if (words) o.say(words); }
    function onward(words) { var i = all.indexOf(id_()), next_ = i >= 0 ? all.slice(i + 1).filter(function (x) { return !gone[x]; })[0] : ''; held = false; log = null; if (!next_) return leave(words); root.location.replace('#autopilot/do/' + encodeURIComponent(next_)); if (words) o.say(words); }
    async function task(words) {
      var mine = ++turn, was = at, id = id_(); job = null; held = false; count = null; frame('One moment', [el('p', 'ck__empty', 'We are getting it ready.')]);
      var had = list(log && log.sent).concat(list(log && log.yours).filter(function (j) { return j.reason === 'unsure'; })).filter(function (j) { return j.id === id; })[0]; if (had) { job = { id: id, title: had.title, company: had.company, state: had.reason === 'unsure' ? 'not confirmed' : had.state, proof: had.proof, line: had }; return over(); }
      try {
        job = await sure(A.one(id)); if (job.state === 'waiting' && job.can !== 'open') { var a = await A.open(id); if (a && a.ok !== true && !/^(busy|sent)$/.test(a.reason)) throw Object.assign(new Error('server'), { reason: a.reason }); job = await sure(A.one(id)); }
        if (mine !== turn || at !== was) return; show(words); follow();
      } catch (e) { if (mine === turn && at === was) trouble(e, function () { task(); }); }
    }
    function sig(j) { return JSON.stringify([/^(waiting|line|filling|ready)$/.test(j.state) ? 'open' : j.state, j.asks, j.agrees, j.code, j.need]); }
    function follow() {      // what the server is doing with it. Something typed is never wiped: the screen is made anew only when it asks for something else
      clearTimeout(timer); var was = at; if (!job || !/^(waiting|line|filling|checking|sending)$/.test(job.state)) return;
      timer = setTimeout(async function () { var old = sig(job); try { var a = await sure(A.one(id_())); if (at !== was) return; job = a; } catch (e) { if (at !== was) return; } if (sig(job) !== old) show(); else note(); if (held && job.state === 'ready') pass(); else follow(); }, 2000);
    }
    function note() {
      var p = view.querySelector('.au-how'), s = job.state, b = view.querySelector('.au-needs'); if (!p) return; var min = function (x) { return time(Math.max(60, x)); };
      p.textContent = s === 'ready' ? 'Everything else is filled in.' : s === 'line' ? 'Other people are before you' + (job.waitTo ? ', ' + min(job.waitTo) : '') + '. Then we fill in the rest.' : 'We are filling in the rest again. That takes about a minute.' + (job.need && /^(question|tick|sign)$/.test(job.need.kind) && !held ? ' You can start now.' : ''); p.classList.toggle('is-wait', s !== 'ready'); if (b) b.disabled = s !== 'ready';
    }
    function top() { var i = all.indexOf(job.id); return i >= 0 && all.length > 1 ? progress(i, all.length) : null; }
    function foot(b, more) { return [more || (all.length > 1 ? button('jf-second', 'Not now', function () { onward(); }) : null), b]; }
    function filled() { var c = list(job.copy); if (!c.length) return null; var d = el('details', 'au-skipped au-filled'), dl = el('dl', 'ap__sent'); c.forEach(function (q) { dl.append(add(el('div'), el('dt', '', q[0]), el('dd', q[1] ? '' : 'is-empty', q[1] || 'Left empty'))); }); return add(d, el('summary', '', 'See what we filled in'), dl); }
    function show(words) {
      var s = job.state; if (/^(sending|checking|sent|not confirmed)$/.test(s)) return over(); if (s === 'company' || job.can === 'open') return theirs();
      var k = job.need && job.need.kind, T = typed[job.id] = typed[job.id] || { answers: {}, agreed: {}, code: '', seen: false }, own = job.reason === 'about-you', oops = el('p', 'jf-bad au-oops', words || ''), how = el('p', 'au-how'), parts = [how]; oops.setAttribute('role', 'alert'); oops.hidden = !words; how.setAttribute('role', 'status');
      list(job.asks).forEach(function (q, i) { if (T.answers[q.ask] === undefined && !own && known[q.ask] !== undefined) T.answers[q.ask] = known[q.ask]; var g = el('fieldset', 'au-group ap__q'), f = o.field('auDo' + i, q, T.answers[q.ask] || (q.kind === 'many' ? [] : ''), function (v) { T.answers[q.ask] = v; oops.hidden = true; }); parts.push(add(g, el('legend', '', q.ask), f)); });
      if (list(job.asks).length) parts.push(el('p', 'jf-hint', own ? 'We use this once and do not keep it.' : 'We remember your answer, so you type it once.'));
      list(job.agrees).forEach(function (a, i) {
        var box = el('div', 'ck__agree'); add(box, el('p', 'ck__text', a.text)); list(a.links).map(link).filter(Boolean).forEach(function (u) { var x = el('a', '', 'Read it'); x.href = u; x.target = '_blank'; x.rel = 'noopener noreferrer'; box.append(add(el('p', 'ck__link'), x)); });
        if (a.kind === 'sign') { var l = el('label', 'au-label', 'Type your full name to sign'), f = el('input'); f.type = 'text'; f.id = 'auSign' + i; f.autocomplete = 'off'; f.maxLength = 120; f.value = T.agreed[a.id] || ''; l.htmlFor = f.id; f.addEventListener('input', function () { T.agreed[a.id] = flat(f.value); oops.hidden = true; }); add(box, l, f); }
        else { var t_ = el('label', 'ck__tick au-tick'), c = el('input'); c.type = 'checkbox'; c.checked = T.agreed[a.id] === true; c.addEventListener('change', function () { T.agreed[a.id] = c.checked; oops.hidden = true; }); add(box, add(t_, c, el('span', '', 'I agree'))); } parts.push(box);
      });
      var C = job.code; if (k === 'code') {
        if (C && s === 'ready') { var cl = el('label', 'au-label', 'The code from your email'), ci = el('input', 'au-code'); ci.type = 'text'; ci.id = 'auCode'; ci.autocomplete = 'one-time-code'; ci.inputMode = C.letters ? 'text' : 'numeric'; ci.autocapitalize = 'off'; ci.spellcheck = false; ci.maxLength = 40; ci.value = T.code; cl.htmlFor = ci.id; ci.addEventListener('input', function () { T.code = ci.value.replace(/\s+/g, ''); oops.hidden = true; }); parts.push(el('p', '', 'They sent it to ' + (C.to || 'your email') + '.'), cl, ci, C.says ? el('p', 'jf-bad', 'Their page said: \u201C' + C.says + '\u201D') : null); }
        else parts.push(el('p', '', 'They email you a new code when the form is filled in. Then you type it here.'));
      }
      if (k === 'person') parts.push(el('p', '', T.seen ? 'Did you tick it? Then press Done.' : 'Their page wants to know if you are a person. Only you can answer that.'));
      parts.push(filled(), oops, all.length > 1 ? null : button('jf-plain au-end', 'Not interested', function () { drop(job, function () { leave(); }); }));
      var done = k === 'person' && !T.seen ? button('submit-btn au-go au-needs', 'Open their page', function (b) { door(b, T); }) : button('submit-btn au-go' + (k === 'code' || k === 'person' ? ' au-needs' : ''), 'Done', press), more = k === 'person' && T.seen ? button('jf-second', 'Open it again', function (b) { door(b, T); }) : null;
      frame(need(job.need), parts, foot(done, more), { count: top(), say: job.title + ', ' + job.company, line: el('p', 'au-count', 'Done sends it to ' + job.company + '.') }); note();
      function press(b) {
        var miss = list(job.asks).findIndex(function (q) { var v = T.answers[q.ask]; return !(v && v.length); }), box, w = '';
        if (miss >= 0) { box = view.querySelectorAll('.ap__q')[miss].querySelector('input,textarea,select'); w = 'This question is still open.'; } else { miss = list(job.agrees).findIndex(function (a) { return a.kind === 'sign' ? String(T.agreed[a.id] || '').length < 3 : T.agreed[a.id] !== true; }); if (miss >= 0) { box = view.querySelectorAll('.ck__agree')[miss].querySelector('input'); w = job.agrees[miss].kind === 'sign' ? 'Type your full name to sign.' : 'Tick the box if you agree. Without it, they do not take it.'; } else if (k === 'code' && !T.code) { box = view.querySelector('#auCode'); w = 'Type the code first.'; } }
        if (w) { oops.textContent = w; oops.hidden = false; if (box) box.focus(); return; }
        if (job.state !== 'ready') { held = true; b.disabled = true; b.textContent = 'Waiting for their form'; view.querySelector('.au-count').textContent = 'It goes out as soon as the form is ready. Keep this page open.'; note(); return follow(); } pass();
      }
    }
    async function pass() {      // one press, one Send. When we do not know if it got through, we look before anything else
      var id = job.id, was = at, T = typed[id], b = view.querySelector('.au-go'), own = job.reason === 'about-you'; held = false; clearTimeout(timer); if (b) { b.disabled = true; b.textContent = 'Sending'; }
      var ask = {}; list(job.asks).forEach(function (q) { ask[q.ask] = T.answers[q.ask]; if (!own) known[q.ask] = T.answers[q.ask]; });
      try {
        var a = await A.done(id, { answers: ask, agreed: T.agreed, code: T.code }); T.code = ''; if (at !== was) return;
        if (a && a.ok === true) { job.state = a.state || 'sending'; if (all.length > 1) return onward(job.title + ' is on its way.'); show(); return follow(); }
        var why_ = a && a.reason; if (why_ === 'closed' && !T.again) { T.again = true; var c = await A.open(id); if (at !== was) return; if (c && c.ok === true) { job = await sure(A.one(id)); held = job.state !== 'ready'; show(); if (held) { b = view.querySelector('.au-go'); b.disabled = true; b.textContent = 'Waiting for their form'; note(); } return follow(); } }
        return task(why_ === 'busy' ? 'We are still working on it. Try again in a moment.' : why_ === 'sent' ? '' : 'It was not sent. ' + why({ reason: why_, message: '' }));
      } catch (e) { if (at === was) task('We lost the connection. Look here first before you try again.'); }
    }
    function over() {
      var s = job.state, W = { sending: ['We are sending it', 'That can take a minute. You can close this page.'], checking: ['We are trying your code', 'Their page can take a few minutes to answer. You can close this page.'], sent: ['Sent', job.proof ? 'Their page said: \u201C' + job.proof + '\u201D' : 'Their page confirmed it.'], 'not confirmed': ['We are not sure it arrived', 'Their page showed no answer. Look for an email from them. We will not send it again.'] }[s];
      var L = job.line; frame(W[0], [el('p', 'au-sub', W[1] + (L && L.at ? ' ' + when(L.at) + '.' : '')), L && L.copy ? button('jf-second au-file', 'See what we sent', function (b) { full(b, L); }) : null], [button('submit-btn au-go', board ? 'Back to Applications' : 'Back to Autopilot', function () { leave(); })], { count: top(), say: job.title + ', ' + job.company }); live.textContent = W[0];
    }
    function theirs() {      // we can't go on there: their page, with the answers and the resume at hand
      var T = typed[job.id] = typed[job.id] || { answers: {}, agreed: {} }, url = link(job.url), k = job.need && job.need.kind, dl = el('ul', 'au-copy'), sent = button(T.went ? 'submit-btn au-go' : 'jf-second', 'I sent it', async function (b) { b.disabled = true; try { await sure(A.mine(job.id)); onward('Good. We will not apply there again.'); } catch (e) { b.disabled = false; o.say('Not saved yet. ' + why(e), null, true); } }), a = el('a', T.went ? 'jf-second' : 'submit-btn au-go', 'Open their page'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.addEventListener('click', function () { T.went = true; setTimeout(function () { if (job && at === 'do/' + encodeURIComponent(job.id)) theirs(); }, 400); });
      list(job.copy).filter(function (q) { return q[1]; }).forEach(function (q) { var b = button('jf-second', 'Copy', async function (x) { try { await root.navigator.clipboard.writeText(q[1]); x.textContent = 'Copied'; live.textContent = q[0] + ' copied.'; setTimeout(function () { x.textContent = 'Copy'; }, 1500); } catch (e) { var g = root.getSelection(); g.selectAllChildren(x.parentNode.querySelector('.au-val')); o.say('Your browser did not let us copy. The text is marked, copy it yourself.'); } }); b.setAttribute('aria-label', 'Copy: ' + q[0]); dl.append(add(el('li'), add(el('div'), el('span', 'au-fact', q[0]), el('b', 'au-val', q[1])), b)); });
      var file = job.resume ? button('jf-second au-file', 'Download my resume', async function (b) { b.disabled = true; try { var x = await o.calls.resume(job.id), blob = x.file || new Blob([Uint8Array.from(root.atob(x.pdf), function (c) { return c.charCodeAt(0); })], { type: 'application/pdf' }), l = el('a'); l.href = URL.createObjectURL(blob); l.download = job.resume; l.click(); setTimeout(function () { URL.revokeObjectURL(l.href); }, 60000); } catch (e) { o.say('It did not download. Try again.', null, true); } b.disabled = false; }) : null;
      frame(need(job.need), [file ? add(el('div', 'au-mine'), el('p', '', job.resume), file) : null, dl.childElementCount ? el('h2', '', 'Your answers') : null, dl.childElementCount ? dl : null, button('jf-plain au-end', 'Not interested', function () { var j = job; drop(j, function () { if (all.length > 1) onward(); else leave(); }); })], T.went ? [url ? a : null, sent] : [sent, url ? a : null], { count: top(), say: job.title + ', ' + job.company + '. ' + (k === 'account' ? 'They want you to sign in first. We never ask for that password.' : 'We cannot send there. Here is all you need.') });
    }
    async function door(b, T) {      // the company's page itself, over the whole screen, for the one thing only a person may do
      b.disabled = true; var words = b.textContent; b.textContent = 'Opening'; try {
        var a = await o.calls.live(job.id), u = new URL(a.url || '', root.location.href); if (!a.ok || u.origin !== o.calls.origin) throw new Error('closed'); var f = el('iframe'), wrap = add(el('div', 'ap-live'), add(el('div', 'ap-live__bar'), el('b', '', job.company), button('jf-second', 'Close', shut)), f), html_ = document.documentElement; f.title = 'The company\u2019s page'; f.setAttribute('allow', ''); f.src = u.href; document.body.append(wrap); html_.setAttribute('data-live', ''); f.focus(); root.addEventListener('message', heard); document.addEventListener('keydown', esc);
      } catch (e) { b.disabled = false; b.textContent = words; return task('Their page is not open any more. We are opening it again.'); }
      function esc(e) { if (e.key === 'Escape') shut(); } function heard(e) { if (e.origin === o.calls.origin && e.source === f.contentWindow && e.data && e.data.atshack === 'live' && e.data.closed) shut(); }
      function shut() { root.removeEventListener('message', heard); document.removeEventListener('keydown', esc); wrap.remove(); html_.removeAttribute('data-live'); T.seen = true; if (job && at === 'do/' + encodeURIComponent(job.id)) { show(); view.querySelector('.au-go').focus({ preventScroll: true }); } }
    }
    function end(b) {
      var d = el('dialog', 'ap__dlg au-dlg'), t_ = el('h2', '', 'Take back your permission?'), yes = button('jf-second', 'Yes, take it back', async function (x) {
        x.disabled = true; try { var a = await sure(A.withdraw()); take(await sure(A.get())); d.close(); came = 0; o.say('Autopilot is off.' + (a.sending ? ' One was already going out: ' + a.sending.title + ', ' + a.sending.company + '.' : '')); home(); } catch (e) { x.disabled = false; o.say('Not taken back yet. ' + why(e), null, true); d.close(); }
      }); d.setAttribute('aria-label', t_.textContent); add(d, t_, el('p', '', 'Autopilot stops and sends nothing more. What was already sent stays with the companies.'), add(el('div', 'jf-acts'), button('submit-btn', 'Keep it', function () { d.close(); }), yes)); d.addEventListener('close', function () { d.remove(); if (b.isConnected) b.focus(); }); document.body.append(d); d.showModal();
    }
    async function full(b, j) {      // the full copy: every answer and file, and the company's page when we have its picture
      b.disabled = true; var words = b.textContent; b.textContent = 'Opening'; var d = el('dialog', 'ap__dlg au-dlg'), h = el('h2', '', j.title + ', ' + j.company), x = button('jf-second', 'Close', function () { d.close(); }), pic = ''; d.setAttribute('aria-label', 'What we sent: ' + j.title); add(d, add(el('header'), h, x));
      try {
        var c = await o.calls.copy(j.id); if (!c || !Array.isArray(c.answers)) throw new Error('server'); var dl = el('dl', 'ap__sent'); c.answers.concat(list(c.files).map(function (f) { return ['File', typeof f === 'string' ? f : f.name || '']; })).forEach(function (q) { dl.append(add(el('div'), el('dt', '', q[0]), el('dd', q[1] ? '' : 'is-empty', q[1] || 'Left empty'))); }); add(d, el('p', 'au-say', 'Sent ' + when(c.at || j.at)), dl);
        if (j.picture) try { pic = URL.createObjectURL(await o.calls.picture(j.id)); var i = el('img', 'ap-pic'); i.alt = 'The company\u2019s page after we sent it'; i.src = pic; add(d, el('h3', '', 'Their page'), i); } catch (e) {}
        d.addEventListener('close', function () { d.remove(); if (pic) URL.revokeObjectURL(pic); if (b.isConnected) b.focus({ preventScroll: true }); }); document.body.append(d); d.showModal();
      } catch (e) { o.say('It did not open. Try again.', null, true); }
      b.disabled = false; b.textContent = words;
    }

    // ================================================================ the way in: one row over the list in Jobs for you
    async function row() {
      if (!st) try { take(await sure(A.get())); } catch (e) { return; }
      said(); var s = st.state, b = button(s === 'new' ? 'submit-btn submit-btn--inline' : 'jf-second', s === 'new' ? 'Set it up' : 'Open', function () { go(s === 'new' ? way()[0] : ''); }); b.setAttribute('aria-label', (s === 'new' ? 'Set up' : 'Open') + ' Autopilot');
      o.row.className = 'au-row g-card'; o.row.hidden = false; o.row.replaceChildren(add(el('div'), el('b', '', s === 'new' ? 'Autopilot' : s === 'running' ? 'Autopilot is on' : 'Autopilot is paused'), el('p', '', s === 'new' ? 'Tell us once what you want. We apply where automatic sending is allowed. Many jobs still need you.' : say4())), b);
    }
    // one line under the title of Applications: on or paused, and the way here
    function said() { if (!o.line || !st) return; var s = st.state, a = el('a', '', s === 'new' ? 'Set it up' : 'Open'), t = s === 'new' ? 'Autopilot can apply for you.' : (s === 'running' ? 'Autopilot is on. ' : 'Autopilot is paused. ') + (st.today && num(st.today.sent) ? n(st.today.sent) + ' sent today.' : ''); a.href = '#autopilot'; a.setAttribute('aria-label', a.textContent + ' Autopilot'); if (o.line.dataset.said === t) return; o.line.dataset.said = t; o.line.replaceChildren(t + ' ', a); }
    root.addEventListener('hashchange', route); root.addEventListener('offline', function () { if (at === 'home' && log && st) { lost = true; pressed(); if (!busy) paint(true); } }); root.addEventListener('online', function () { if (at === 'home' && log) running(true); else if (at && again_) again_(); }); document.addEventListener('visibilitychange', function () { if (!document.hidden && at === 'home' && st && st.state !== 'new') running(true); });
    row(); route();
    return { row: row };
  }
  root.ATSAutopilotPage = { mount: mount, need: need, time: time };
})(window);
