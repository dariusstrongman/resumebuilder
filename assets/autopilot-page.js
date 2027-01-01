/* assets/autopilot-page.js (12-31): Autopilot in the dashboard. The person says once which jobs they want and gives permission; our server sends the applications that fit.
 * Loaded only for accounts with the mark apply, and only when the server's status says autopilot: true (account.html, APPLYING). Until then nobody sees a word of it.
 * How it looks and moves: reports/glide-1230/look/dashboard.html, the approved master. One page: where it stands, what goes on every application, what waits for an OK, when to ask, the rules, the activity.
 *
 * var auto = ATSAutopilotPage.mount({ calls: ATSApplyCalls.make(..), row: element over the list in Jobs for you, places(q) -> Promise of [names], resumes() -> [{ id, name }], best() -> id,
 *   kit(resumeId) -> Promise of { profile, resume, resumeText }, throws 'setup' when the answers are not there yet, setup(resumeId, next), answers() opens My answers (all assets/apply.js), search() -> Promise of the job search, applied() -> [{ url, company, title }] never to be picked, me: user id, say(text, actions, bad) })
 *   field(id, question, value, set) -> the same answer field as in Apply
 *   and, each left out until the page hands it over: plan() -> { kind: 'pro' | 'pack' | 'free', left, price }: without Pro the tab shows what it would do; jobs() -> { all: how many jobs they have, send: those of them on a system that is on };
 *   texts() -> Promise of [{ name, at, text }], their resumes, for "Your resume also fits"; reread() -> Promise: apply.js reads the saved answers again
 * It has its own tab (tab_ below makes it, or takes the one with data-tab-name=autopilot when the bar brings one). assets/autopilot-early.js puts the tab and the empty shape there before the first paint for who had it at the last visit.
 * Addresses: #autopilot, and #autopilot/do/<id> one job the person finishes. The older ones (#autopilot/about, /rules, /agree ..) lead to #autopilot.
 * What the server takes and answers: apply-runner/AUTOPILOT-CALLS.md. The permission (words, version) comes from there and is shown exactly so; the server keeps it with the time.
 * It never says more than the server said: only state "sent" counts as sent, "not confirmed" stands apart, and every number on these pages comes from the server.
 * One yes for everything (o.one, window.ATS_ONE_YES): the card of assets/apply.js stands for the permission here too. Given before: nothing more is asked. Not yet: Start shows that card once.
 * Nothing that says who the person is leaves for Autopilot before they ticked the permission: the resume (kit) and the rules go with the tick, the first jobs come after it.
 * All text from the server or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  // Letter for letter as agreed (12-30), each line checked against the server's code. Change one only together with it
  var NEVER = [['Make up an answer. If the form needs one we do not have, it waits for you.'], ['Sign your name or agree to legal terms for you.'], ['Guess about your health or a criminal record.', 'Voluntary questions, like disability or veteran status, get the choice you saved. Without one we leave them empty.'], ['Get around a page that asks if you are a person.'], ['Apply to a company on your skip list.'], ['Send the same job twice.']];
  var HOURS = { '': 'Full or part-time', full: 'Full-time', part: 'Part-time' }, SHIFTS = { day: 'Days', evening: 'Evenings', night: 'Nights', weekend: 'Weekends' }, MODE = { review: 'Always ask', hybrid: 'Ask only when unsure', auto: 'Never ask' }, FREE = { review: 0, hybrid: 1, auto: 2 }, UNSAID = { ask: 'Ask me', skip: 'Skip the job', apply: 'Send it anyway' }, MATCH = { 60: 'Good or better', 75: 'Strong or better', 85: 'Only the best' }, REMOTE = { no: 'No', also: 'Also from home', only: 'Only from home' };
  var CK = '<svg viewBox="0 0 16 16" class="au-ck" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 5"/></svg>', DOWN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5"/></svg>', FIRST = 5;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? Number(v).toFixed(2) : n(Math.round(v))); }
  function pay(j) { var a = j.pay_min, b = j.pay_max, u = j.pay_unit; if (!u || !(a || b)) return 'Pay not listed'; return (a && b && a !== b ? money(a, u) + ' to ' + money(b, u) : a ? (b ? '' : 'From ') + money(a, u) : 'Up to ' + money(b, u)) + (u === 'hour' ? ' an hour' : ' a year'); }
  // no pay listed: the estimate Jobs shows for the same job, and it says that it is one (job-feed.js guessed)
  function paid(j) { var e = j.est, k = function (v) { return e.unit === 'year' && v >= 10000 && !(v % 100) ? '$' + v / 1000 + 'k' : money(v, e.unit); }; return j.pay_min || j.pay_max || !e || !e.min || !e.max ? pay(j) : 'About ' + k(+e.min) + (+e.min === +e.max ? '' : ' to ' + k(+e.max)) + (e.unit === 'hour' ? ' an hour' : '') + ', our estimate'; }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function flat(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function list(a) { return Array.isArray(a) ? a : []; }
  function and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function when(ms) { var d = new Date(ms), t = new Date(), day = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000), at = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); return (day === 0 ? 'Today' : day === 1 ? 'Yesterday' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })) + ', ' + at; }

  function need(x) {      // also for the rows in My jobs (ATSAutopilotPage.need)
    var k = x && x.kind, c = x && x.count || 1; return { question: 'Answer ' + many(c, 'question'), tick: c === 1 ? 'Read and tick 1 box' : 'Read and tick ' + c + ' boxes', code: 'Type the code they emailed you', sign: 'Sign', person: 'Tick: are you a person?', account: 'Sign in to the company', company: 'Finish on the company\u2019s page' }[k] || 'Look it over and send it';
  }
  function clock(ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function moment(ms) { var d = Date.now() - ms; return d >= 0 && d < 60000 ? 'Just now' : clock(ms); }
  var calmly = root.matchMedia('(prefers-reduced-motion:reduce)');
  function time(s) { return !s ? '' : s < 55 ? 'about ' + Math.max(5, Math.round(s / 5) * 5) + ' seconds' : 'about ' + many(Math.max(1, Math.round(s / 60)), 'minute'); }

  function mount(o) {
    var html = document.documentElement, view = el('section', 'view view--check au'), A = o.calls.auto, st = null, r = null, at = '', came = 0, board = false, held_ = 0, y = 0, turn = 0, timer = 0, asked = 0, fits = null, shown_ = null, count = null, out = [], ticked = false, log = null, busy = false, resume = '', wants = null, job = null, typed = {}, known = {}, all = [], gone = {}, held = false, DRAFT = 'atshack:autopilot:' + (o.me || ''), early = root.ATSAutopilotEarly, ONE = o.one || null;
    var seen = 0, lost = false, stuck = '', older = null, had = {}, filled_ = 0;      // seen: when our server last said how it stands. lost: it did not answer since
    var stage = '', box = {}, keys = {}, lent = {}, sub = null, swi = null, said_ = null, run = null, dirty = false, edit = 0, touch = '', payBad = false, r_open = false, titles_ = [], picked = false;      // stage: which page is built. keys: what each card was drawn from. lent: a button that is switched off while we ask loses the focus: which one it was. run: the job that goes out now
    if (early) early.claim(); var old_ = document.getElementById('autopilotHost'); view.hidden = true; view.id = 'autopilotHost'; if (old_) { var shape_ = here() === 'home' && old_.querySelector('.au-home'); if (shape_ && shape_.querySelector('.au-live.is-wait') && shape_.querySelector('.au-c-ans')) { view.append(shape_); stage = 'wait'; box = { live: shape_.querySelector('.au-live'), ans: shape_.querySelector('.au-c-ans') }; } old_.replaceWith(view); }      // the shape of the first paint (assets/autopilot-early.js) stays the same shape: it is not drawn a second time
    else document.getElementById('applyHost').after(view);
    // ================================================================ the tab. The bar of the dashboard has it and does all of it; only on a page without one it is made here, with what is selected and the arrow keys
    var tabs_ = document.getElementById('accountTabs'), tab_ = tabs_ && tabs_.querySelector('[data-tab-name=auto],[data-tab-name=autopilot]'), ours = !tab_ || tab_.hasAttribute('data-early');
    if (tabs_ && !tab_) { tab_ = el('a', 'acc-tab', 'Autopilot'); tab_.id = 'tabAutopilot'; tab_.setAttribute('role', 'tab'); tab_.setAttribute('aria-controls', 'autopilotHost'); tab_.dataset.tabName = 'autopilot'; tab_.href = '#autopilot'; tab_.tabIndex = -1; tab_.setAttribute('aria-selected', 'false'); var next_tab = document.getElementById('tabJobs'); if (next_tab) next_tab.after(tab_); else tabs_.append(tab_); }
    if (tab_) tab_.hidden = false;
    function mark() {
      if (!tabs_) return; if (!ours) return;
      [].forEach.call(tabs_.querySelectorAll('[role=tab]'), function (t) { var on = at ? t === tab_ : t.dataset.tabName === html.getAttribute('data-tab'); t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
      if (at && tabs_.scrollWidth > tabs_.clientWidth) tabs_.scrollLeft = tab_.offsetLeft - (tabs_.clientWidth - tab_.offsetWidth) / 2;
    }
    if (o.look) document.addEventListener('atshack:tab', function () { if (st && st.state === 'running') o.look(); });      // Applications fills in by itself: it asks what Autopilot did since
    if (tabs_) {
      document.addEventListener('atshack:tab', mark);
      tab_.addEventListener('click', function (e) { if (!at || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); if (at === 'home') return; came = 0; root.location.hash = tab_.getAttribute('href'); });      // from one rule, the tab goes back to the start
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
      var to = here(); if (to === at) return; if (at === 'home' && dirty) keep(); clearTimeout(timer); if (!at && to.indexOf('do/') === 0 && e && e.oldURL && html.getAttribute('data-tab') === 'jobs' && !/#feed/.test(e.oldURL)) board = true; if (to && to.indexOf('do/')) board = false; html.toggleAttribute('data-do', to.indexOf('do/') === 0);
      if (!to) { at = ''; came = 0; board = false; html.removeAttribute('data-do'); if (html.getAttribute('data-view') === 'autopilot') html.removeAttribute('data-view'); view.hidden = true; view.replaceChildren(); stage = ''; had = {}; flt = 'all'; wide_ = false; want = null; mark(); row(); root.scrollTo({ top: y, left: 0, behavior: 'instant' }); var b = o.row.querySelector('button'); if (b) b.focus({ preventScroll: true }); return; }
      var came_ = !at; if (!at) y = root.scrollY; at = to; html.setAttribute('data-view', 'autopilot'); view.hidden = false; mark(); if (to.indexOf('do/') || root.innerWidth < 861) root.scrollTo(0, 0);
      if ((!st || !st.rules && !wants) && !(await load())) return; if (at !== to) return; if (ONE && came_ && st.state === 'new' && to.indexOf('do/')) { await seed(); if (at !== to) return; } if (at.indexOf('do/')) { if (!tooled) waitFor(); try { await needs(); } catch (x) { return trouble(x, function () { at = ''; route(); }); } if (at !== to) return; } draw();
    }
    function draw() {
      if (at.indexOf('do/') === 0) { stage = ''; return task(); } if (at !== 'home') { at = 'home'; root.history.replaceState(null, '', '#autopilot'); }
      if (st.state !== 'new') return running(); var p = selling(); return p ? sell(p) : fresh();
    }
    function copy(x) { return JSON.parse(JSON.stringify(x)); }
    function again() { return !st.agreed || st.agreed.version !== st.version || st.agree === true; }      // no permission on file for these words, or a freer way was picked since
    var tools = null, tooled = false;      // the number control lives with the search form; the page of Jobs may not have asked for it yet
    function needs() { return tools = tools || Promise.all([root.ATSJobSearch && root.ATSJobSearch.dial ? null : script('job-search.js'), document.querySelector('link[rel=stylesheet][href*="job-search.css"]') ? null : new Promise(function (yes) { var l = el('link'); l.rel = 'stylesheet'; l.href = root.ATSFile('job-search.css'); l.onload = yes; l.onerror = yes; document.head.append(l); })]).then(function () { tooled = true; }).catch(function (e) { tools = null; throw e; }); }
    async function load() {
      waitFor(); var slow = setTimeout(function () { var w = view.querySelector('.is-wait .au-sub'); if (w) w.textContent = live.textContent = 'This takes longer than usual. We are still trying.'; }, 6000);
      try { var a = await sure(A.get()); if (!a.rules && !wants) wants = await Promise.race([o.search(), new Promise(function (y_) { setTimeout(y_, 4000); })]).catch(function () {}) || {}; take(a); if (a.state !== 'new') A.save({ applied: o.applied() }).catch(function () {}); return true; } catch (e) { trouble(e, function () { at = ''; route(); }); return false; } finally { clearTimeout(slow); }
    }
    // not on yet: every visit starts from the search and the resume as they are now, and only what they changed here themselves stays. from_: where the rules came from
    var from_ = '', fold_ = null; async function seed() {
      var kept = null; try { kept = JSON.parse(root.sessionStorage.getItem(DRAFT) || 'null'); } catch (e) {} if (stage !== 'home') waitFor(); own = null;
      wants = await Promise.race([o.search(true), new Promise(function (y_) { setTimeout(y_, 4000); })]).catch(function () {}) || wants || {}; var s = fromSearch(), x = Object.assign({}, st.start, s, st.rules, kept); from_ = list(s.titles).length ? 'search' : '';
      if (!list(x.titles).length && list(s.titles).length) x.titles = s.titles; if (!x.place && s.place) x.place = s.place;
      if (o.past && (!list(x.titles).length || !x.place && x.remote !== 'only')) { var p = await o.past().catch(function () {}) || {}; if (!list(x.titles).length && p.title) { x.titles = [p.title]; from_ = 'resume'; } if (!x.place && p.place) x.place = p.place; }
      r = norm(x); fits = null; jobs_ = null; ticked = false; if (!picked) resume = o.best() || (list(o.resumes())[0] || {}).id || ''; stage = '';
    }
    // the rules and when it asks stand behind one line that says them. It opens by itself as long as something is missing
    function folded() { if (!fold_ || !fold_.isConnected) return; var w = upTo(true), b = fold_.querySelector('b'); if (!some_()) fold_.open = true; if (b.textContent !== w) b.textContent = some_() ? w : 'Pick the job and the place.'; }
    async function sure(p) { var a = await p; if (!a || a.ok !== true) throw Object.assign(new Error((a && a.reason) || 'server'), { reason: a && a.reason, field: a && a.field }); return a; }
    function take(a) {
      var was = st; st = a; if (ONE && a.agreed && a.agreed.version === ONE.version && a.version === ONE.version && !ONE.at()) ONE.at(a.agreed.at);      // said here on another device: it counts for Apply too
      seen = Date.now(); lost = false; try { root.localStorage.setItem('atsAutopilot', (o.me || '') + '|' + a.state); } catch (e) {} mark(); if (was && was.state !== 'running' && a.state === 'running') stuck = ''; if (!resume) resume = o.best() || (list(o.resumes())[0] || {}).id || '';
      if (r && (dirty || a.state === 'new' && stage === 'new')) return;      // what they are changing right now stays
      var s = a.rules || {}, kept = null; if (!a.rules || a.state === 'new') { try { kept = JSON.parse(root.sessionStorage.getItem(DRAFT) || 'null'); } catch (e) {} s = Object.assign({}, a.start, fromSearch(), a.rules, kept); } s = norm(s); if (!r || JSON.stringify(s) !== JSON.stringify(r)) r = s;      // the same rules stay the same object: the card on the screen works on it
    }
    function norm(s) {
      var max = st.maxDay || 3, m = Math.round(+s.miles || 25); return { titles: list(s.titles).map(function (x) { return typeof x === 'string' ? { title: flat(x), level: 'any' } : { title: flat(x && x.title), level: x && x.level || 'any' }; }).filter(function (x) { return x.title; }).slice(0, 5), place: s.place || '', miles: Math.max(1, Math.min(250, m)), remote: s.remote || 'no', pay: s.pay || null, pay_unit: s.pay_unit || 'hour', unsaid: UNSAID[s.unsaid] ? s.unsaid : 'ask',
        hours: list(s.hours), shifts: list(s.shifts), skip: list(s.skip), match: typeof s.match === 'number' ? s.match : 40, mode: MODE[s.mode] ? s.mode : 'hybrid', alone: typeof s.alone === 'number' ? s.alone : 85, most: Math.max(1, Math.min(s.most || max, max)) };
    }
    function fromSearch() {      // the job search they made in Jobs for you
      var w = wants || {}, x = {}; if (Array.isArray(w.titles) && w.titles.length) x.titles = w.titles.slice(0, 5); else if (w.title) x.titles = String(w.title).split(/\s*[,;\/]\s*/).filter(Boolean); if (x.titles) x.titles = x.titles.map(function (t) { t = flat(t); return t.charAt(0).toUpperCase() + t.slice(1); }); if (w.place) x.place = w.place; if (+w.miles) x.miles = +w.miles; if (w.remote) x.remote = w.remote; if (+w.pay > 0) { x.pay = +w.pay; x.pay_unit = w.pay_unit === 'hour' ? 'hour' : 'year'; } return x;
    }
    function hold() { if (!st.rules || st.state === 'new') try { root.sessionStorage.setItem(DRAFT, JSON.stringify(r)); } catch (e) {} }      // this tab only, until it is saved on the server
    var WHY = { plan: 'Your plan has ended. Autopilot needs a plan.', locked: 'Your account is locked. Write to us and we look into it.', off: 'Autopilot is switched off right now. Try again later.', mark: 'Autopilot is not open for your account yet.', unchecked: 'We could not check your plan just now. Try again in a minute.', paused: 'Autopilot is paused. Turn it on first.' };
    var FAR_ = 'We can\u2019t use this distance yet. Choose 10, 25, 50 or 100 miles.';      // our apply program may still know only these four
    function why(e) { return e.field === 'miles' ? FAR_ : WHY[e.reason] || (root.navigator.onLine === false ? 'You are offline. Connect to the internet and try again.' : e.message === 'signed-out' ? 'You were signed out. Sign in again.' : 'Our server did not answer. Try again in a minute.'); }
    function plans() { var a = el('a', 'submit-btn', 'See plans'); a.href = '#plan'; return a; }
    var keyed = false; document.addEventListener('keydown', function () { keyed = true; }, true); document.addEventListener('pointerdown', function () { keyed = false; }, true);      // WebKit does not always say :focus-visible after Tab
    var again_ = null;      // what to do when the connection is back
    function trouble(e, f) { var plan = e.reason === 'plan'; frame(plan ? 'Your plan has ended' : 'This did not load', [el('p', 'ck__empty', plan ? 'Autopilot needs a plan.' : why(e))], plan ? [button('jf-second', 'Try again', f), plans()] : [button('submit-btn', 'Try again', f)]); stage = ''; again_ = f; }

    // ================================================================ one screen of a job the person finishes: Back, a card, and the buttons below it
    function frame(title, parts, buttons, o2) {
      o2 = o2 || {}; again_ = null; stage = ''; var b = button('view__back', 'Back', back), box = el('div', 'ck'), card = el('div', 'ck__card' + (view.querySelector('.ck__card') ? '' : ' au-in')), h = el('h1', 'au-h', title); b.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'); h.tabIndex = -1; b.hidden = at === 'home';      // it has its own tab: from its first screen there is nowhere back to
      add(card, o2.count, h, o2.say && el('p', 'au-say', o2.say)); parts.forEach(function (p) { if (p) card.append(p); }); box.append(card);
      if (buttons && buttons.length) { var f = el('div', 'ck__foot au-foot'); add(f, o2.line); buttons.forEach(function (x) { if (x) f.append(x); }); box.append(f); }
      view.setAttribute('aria-label', 'Autopilot: ' + title); view.replaceChildren(add(el('div', 'view__bar'), b), box, live); h.focus({ preventScroll: true }); return card;
    }
    function progress(i, of) { var p = el('div', 'au-prog'), bar = el('div', 'au-bar'), f = el('i'), to = Math.round((i + 1) / of * 100); f.style.width = (filled_ || to) + '%'; filled_ = to; root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { f.style.width = to + '%'; }); }); bar.setAttribute('aria-hidden', 'true'); bar.append(f); return add(p, el('p', '', (i + 1) + ' of ' + of), bar); }

    // ================================================================ the page of the tab. It is built once; each card draws itself again only when its own facts changed (put), so nothing flickers and nothing typed is lost
    function build(kind, title, words, cards) {
      if (stage === kind) return false; var after_ = stage === 'wait' || kind === 'wait'; stage = kind; again_ = null; keys = {}; box = {};
      var home_ = el('div', 'au-home' + (after_ || html.hasAttribute('data-moved') ? '' : ' au-in')), h = el('h1', '', title); h.tabIndex = -1; sub = el('p', '', words); swi = el('span', 'au-pwbox'); add(home_, add(el('header', 'page-h g-head au-top' + (ONE ? ' au-one' : '')), add(el('div'), h, sub), swi));
      cards.forEach(function (c) { if (typeof c !== 'string') return void home_.append(c); var x = el('section', 'au-c-' + c + ' g-card'); x.dataset.part = c; box[c] = x; if (c === 'modes' && box.asks) home_.lastChild.append(x); else home_.append(c === 'asks' ? add(el('div', 'au-two9'), x) : x); });
      view.setAttribute('aria-label', 'Autopilot'); view.replaceChildren(home_, live); h.focus({ preventScroll: true }); return true;
    }
    function keyOf(x) { return x.dataset.key || x.getAttribute('aria-label') || x.id || x.textContent; }
    function put(name, key, draw_) {
      var node = box[name]; key = JSON.stringify(key); if (!node || keys[name] === key) return; var fresh_ = keys[name] === undefined, on = document.activeElement && node.contains(document.activeElement) ? document.activeElement : null, was = on ? keyOf(on) : lent[name] || ''; keys[name] = key; delete lent[name];
      var change = function () { node.replaceChildren.apply(node, draw_().filter(Boolean)); }; if (fresh_) change(); else height(node, change);
      if (was && (on || document.activeElement === document.body)) { var can = [].slice.call(node.querySelectorAll('button,a,input,select')).filter(function (x) { return !x.disabled && x.getClientRects().length; }), f = can.filter(function (x) { return keyOf(x) === was; })[0] || can[0] || node; if (f === node) node.tabIndex = -1; f.focus({ preventScroll: true }); }
    }
    // a part that gets higher or lower glides there (assets/glide.css and account.html have the shared one)
    function height(node, change) {
      if (root.ATSGlide && root.ATSGlide.height) return root.ATSGlide.height(node, change);
      var a = node.offsetHeight; change(); var b = node.offsetHeight; if (calmly.matches || !node.animate || !a || Math.abs(a - b) < 2) return; node.style.overflow = 'clip'; var m = node.animate([{ height: a + 'px' }, { height: b + 'px' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); m.onfinish = m.oncancel = function () { node.style.overflow = ''; };
    }
    function roll(node, a, z) { node.textContent = n(z); if (calmly.matches || a === z || !num(a)) return; var t0 = performance.now(); (function f(t) { var p = Math.max(0, Math.min(1, (t - t0) / 450)); node.textContent = n(Math.round(a + (z - a) * (1 - Math.pow(1 - p, 3)))); if (p < 1 && node.isConnected) root.requestAnimationFrame(f); })(t0); }
    function waitFor() {      // the shape of the page before our server answered: no state and no number
      if (at === 'home') { if (!build('wait', 'Autopilot', '\u00A0', ['live', 'ans'])) return; box.live.classList.add('au-live', 'is-wait'); box.ans.classList.add('is-wait'); if (tall()) box.live.style.minHeight = tall() + 'px'; box.live.append(el('p', 'au-sub', 'One moment')); } else frame('One moment', []);
    }
    function tall(now) { try { var k = 'atsAutopilotTall', me_ = o.me + '|' + root.innerWidth + '|'; if (now) root.localStorage.setItem(k, me_ + now); else { var s = root.localStorage.getItem(k) || ''; return s.indexOf(me_) === 0 ? +s.slice(me_.length) : 0; } } catch (e) {} return 0; }      // how high the first card stood at the last visit: the shape before the answer is as high, so nothing moves
    function tile(name, cls) { var i = el('i', 'au-lg' + (cls ? ' ' + cls : ''), root.ATSTile.letter(name)); i.setAttribute('aria-hidden', 'true'); i.dataset.face = i.textContent; i.style.setProperty('--face', root.ATSTile.colour(name)); return i; }      // the letter every page has for this company (assets/tile.js); its colour stands by, the master draws it quiet
    function svg(s) { var x = el('span'); x.innerHTML = s; return x.firstChild; }
    function quiet_(words, f, label) { var b = button('au-or', words, f); if (label) b.setAttribute('aria-label', label); return b; }

    // ================================================================ the live count. It changes only when the server answered for exactly these rules
    function recount(now) {
      var mine = ++asked; clearTimeout(recount.t); if (!count) return; if (!r.titles.length || (r.remote !== 'only' && !flat(r.place))) { fits = null; return tell(); }
      count.classList.add('is-wait'); if (!fits) count.replaceChildren(el('span', '', 'Counting the jobs that fit'));
      recount.t = setTimeout(async function () {      // the server counts once a second at most: a refused one is asked again
        for (var go_ = 0; go_ < 4; go_++) { var a; try { a = await A.fits(r); if (mine !== asked) return; if (a && a.reason === 'search' && /^(place|title|pay)$/.test(a.why)) a.field = a.why === 'title' ? 'titles' : a.why; if (a && (a.ok || a.field)) { shown_ = fits && fits.fits; fits = a; return tell(true); } } catch (e) { if (mine !== asked) return; } await new Promise(function (y_) { setTimeout(y_, 1100); }); if (mine !== asked) return; }
        fits = { bad: true }; tell(true);
      }, now ? 0 : 600);
    }
    function tell(say) {
      if (!count) return; count.classList.remove('is-wait'); count.replaceChildren(); wrong('place', fits && fits.field === 'place' ? at_place ? at_place.words() : BAD.place : ''); wrong('titles', fits && fits.field === 'titles' ? BAD.titles : '');
      if (!fits) return void add(count, el('span', '', !r.titles.length ? 'Add a job, and we count what fits.' : 'Pick your state, or type a ZIP code.')); if (fits.field) return void add(count, el('span', '', fits.field === 'place' ? 'We do not know that place yet.' : fits.field === 'miles' ? FAR_ : 'Something here does not fit yet.'));
      if (fits.bad) return void add(count, el('span', '', 'We could not count the jobs just now. You can go on.'));
      if (!fits.fits) add(count, el('b', '', 'No open job fits right now.'), ' Try another job title, a longer way, or less strict rules.');
      else {
        var f1 = el('b', '', n(fits.fits)); add(count, fits.capped ? 'More than ' : null, f1, fits.fits === 1 ? ' job fits right now.' : ' jobs fit right now.'); roll(f1, shown_, fits.fits);
        if (typeof fits.sendable === 'number') { var can = Math.min(fits.sendable, fits.fits), rest = fits.fits - can, f2 = el('b', '', n(can)); if (!can) count.append(' Autopilot cannot send to any of these companies yet. You open them yourself.'); else if (ONE && num(fits.low)) { var low_ = Math.max(0, fits.low), all_can = can + low_; count.append(' We can apply to ' + n(all_can) + '. ' + (low_ ? 'Autopilot takes the ' + n(can) + (can === 1 ? ' that matches ' : ' that match ') + r.match + '% or more.' : all_can === fits.fits ? 'Autopilot takes them all.' : 'Autopilot takes those, and you find the rest under Jobs.')); } else if (!rest && !fits.capped) count.append(' Autopilot can send ' + (can === 1 ? 'it.' : 'all of them.')); else add(count, ' Autopilot can send ', f2, ' of them. The rest you open yourself.'); }
      }
      var mine = { where: ['distance', 'remote'], pay: ['pay'], when: ['hours', 'shift'], skip: ['company'], match: ['match'] }[touch] || [], lost_ = list(fits.out).reduce(function (s, x) { return s + (mine.indexOf(x.rule) >= 0 ? +x.count || 0 : 0); }, 0);
      if (lost_) count.append(' What you picked leaves out ' + many(lost_, 'job') + '.');      // so a strict pick shows what it costs
      if (say) live.textContent = count.innerText;
    }

    // ================================================================ the rules, all on one card. While it is on, a change is saved by itself; before the start it waits in this tab
    var BAD = { place: 'We could not find that place. Look at the spelling, or type a ZIP code.', titles: 'We do not know that job title. Try other words.' }, wrongs = {};
    function badLine(name) { var p = el('p', 'jf-bad au-bad'); p.setAttribute('role', 'alert'); p.hidden = true; p.id = 'auBad' + name; wrongs[name] = p; return p; }
    function wrong(name, words, field) { if (name === 'pay') return money_ && money_.bad(words); var p = wrongs[name]; if (!p) return; if (p.textContent !== words) p.textContent = words; p.hidden = !words; field = field || p.field; if (field) { p.field = field; if (words) { field.setAttribute('aria-invalid', 'true'); field.setAttribute('aria-describedby', p.id); } else { field.removeAttribute('aria-invalid'); field.removeAttribute('aria-describedby'); } } }
    function gap() {      // what is still missing or can't be right: the words, or ''
      if (!r.titles.length) { wrong('titles', 'Type at least one job title, like "store manager".'); return 'titles'; }
      if (r.remote !== 'only' && !flat(r.place)) { wrong('place', at_place ? at_place.words() : 'Pick your state, or type a ZIP code.'); return 'place'; }
      if (payBad) return 'pay'; if (r.pay && r.pay_unit === 'year' && r.pay < 1000) { money_.bad(LOW); return 'pay'; } if (fits && fits.field) return fits.field; return '';
    }
    function changed(what, slow) {
      touch = what; hold(); recount(); upTo_(); if (st.state === 'new') { if (ticked) { stale = true; clearTimeout(changed.t); changed.t = setTimeout(prepare, 1300); firstJobs(); } else if (ONE) { clearTimeout(changed.t); changed.t = setTimeout(byItself, 1300); } return; }
      dirty = true; edit++; saved(''); clearTimeout(changed.t); changed.t = setTimeout(keep, slow ? 1600 : 900);
    }
    function saved(words, bad) { if (said_) { said_.textContent = words; said_.classList.toggle('is-bad', !!bad); } }
    async function save(kit) { var x = kit ? { rules: r, kit: kit, applied: o.applied() } : { rules: r }; await sure(A.save(x)); st.rules = copy(x.rules); try { root.sessionStorage.removeItem(DRAFT); } catch (e) {} }
    async function keep() {
      clearTimeout(changed.t); if (!dirty || st.state === 'new') return; if (gap()) return saved('Not saved yet', true); var mine = edit; saved('Saving'); pressed();
      try { await save(); var a = await sure(A.get()); take(a); if (mine === edit) { dirty = false; if (JSON.stringify(norm(a.rules || r)) === JSON.stringify(r)) { keys.kept = copy([r, st.maxDay || 0]); keys.rules = JSON.stringify([false, keys.kept]); } else take(a); } pressed(); saved(st.state === 'running' ? 'Saved. It counts from the next job on.' : 'Saved.'); if (at === 'home') { paint(); if (st.agree === true) o.say('Saved. That needs your OK. Until then it works as before.', [['Read it', toAgree]]); } }
      catch (e) { if (mine !== edit) return; if (e.field && e.field !== 'miles') wrong(e.field === 'place' ? 'place' : e.field === 'titles' ? 'titles' : 'pay', BAD[e.field] || 'Something here does not fit. Look it over.'); saved('Not saved. ' + (e.field && e.field !== 'miles' ? '' : why(e)), true); if (ONE && st.rules && st.rules.mode && st.rules.mode !== r.mode) { r.mode = st.rules.mode; upTo_(); keys.modes = ''; paintModesCard(); } }      // what is marked is what it does
    }
    // a number to dial in, the one control of the dashboard: ATSJobSearch.dial (assets/job-search.js, lane 3)
    function dial(id, x) { var d = root.ATSJobSearch.dial(x); d.input.id = d.node.querySelector('label').htmlFor = id; return d; }
    function pick(label, all, on, set) { var l = el('label', 'au-pick', label), s = el('select'); Object.keys(all).forEach(function (k) { var q = el('option', '', all[k]); q.value = k; s.append(q); }); s.value = String(on); s.dataset.key = label; s.addEventListener('change', function () { set(s.value); }); return add(l, s); }
    // words as tags in one box: Enter, a comma or leaving the box puts one in, a tap takes it out
    function tagBox(x) {
      var w = el('div', 'au-tg'), i = el('input'); i.type = 'text'; i.id = x.id; i.maxLength = x.long; i.autocomplete = 'off'; w.input = i;
      function name(t) { return t.title || t; }
      function draw_(focus) {
        var had_ = document.activeElement === i || focus === true; w.replaceChildren(); x.all.forEach(function (t, at_) { var b = button('au-tag9', null, function () { if (x.least && x.all.length <= x.least) return o.say(x.keep); x.all.splice(at_, 1); height(w, function () { draw_(); }); live.textContent = name(t) + ' removed.'; (w.querySelectorAll('button')[Math.min(at_, x.all.length - 1)] || i).focus({ preventScroll: true }); x.done(); }); b.setAttribute('aria-label', 'Remove ' + name(t)); add(b, el('span', '', name(t)), el('i', '', '\u00D7')); b.lastChild.setAttribute('aria-hidden', 'true'); w.append(b); });
        if (x.all.length < x.most) { i.placeholder = x.all.length ? x.more : x.first; w.append(i); if (had_) i.focus({ preventScroll: true }); } else { w.append(el('span', 'au-full', x.full)); if (had_) w.querySelector('button').focus({ preventScroll: true }); }
      }
      w.put = function (words) { var parts = String(words === undefined ? i.value : words).split(/\s*[,;\n]\s*/).map(flat).filter(Boolean), did = 0; i.value = ''; parts.forEach(function (t) { t = t.charAt(0).toUpperCase() + t.slice(1); if (t.length < 2) return; if (x.all.some(function (z) { return name(z).toLowerCase() === t.toLowerCase(); })) return o.say(t + ' is already there'); if (x.all.length >= x.most) return o.say(x.top); x.all.push(x.make ? x.make(t) : t); did++; live.textContent = t + ' added.'; }); if (did) { height(w, function () { draw_(document.activeElement === i || words !== undefined); }); x.done(); } };
      i.addEventListener('keydown', function (e) { if (e.isComposing) return; if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); w.put(); } else if (e.key === 'Backspace' && !i.value && x.all.length > (x.least || 0)) { e.preventDefault(); w.querySelectorAll('button')[x.all.length - 1].click(); i.focus(); } }); i.addEventListener('change', function () { if (flat(i.value)) w.put(); }); draw_(); return w;
    }
    // the state, then the city: ATSJobSearch.where (assets/job-search.js). r.place stays "City, ST"
    var at_place = null, home_ = null; function placeField() {
      var box_ = el('div', 'au-pick au-pick--where'), moved_ = function (v) { home_ = ' '; r.place = v; if (fits && fits.field === 'place') fits = null; near(); changed('where', true); }; at_place = root.ATSJobSearch.where({ id: 'auPlace', value: r.place, ask: function (q) { return o.places(q.q, q.state); }, change: moved_, button: function () { return document.querySelector('.au-start'); },
        home: r.remote === 'only' ? null : function () { return home_ = home_ || (o.home ? o.home() : ''); } }); at_place.off(r.remote === 'only');
      wrongs.place = at_place.bad; at_place.node.addEventListener('focusout', function () { setTimeout(near); }); return add(box_, el('span', '', 'Where'), at_place.node);
    }
    var far = null, money_ = null, LOW = 'That is low for a whole year. Did you mean an hour?';
    function farWords() { var c = at_place && at_place.node.isConnected ? at_place.known() : flat(r.place); return 'How far from ' + (c || 'home'); }
    function near() { if (!far) return; far.use({ label: farWords() }); far.node.hidden = !!r.place && !/[\d,]/.test(r.place); }      // a whole state has no miles
    function rules() {      // [the card's content]
      var fresh = st.state === 'new', jobs_ = el('div', 'au-jb'), jl = el('label', 'au-s', 'Jobs'), ideas_ = el('p', 'au-s au-sg'), dials = el('div', 'au-rf'), more = el('div', 'au-mr'), place_ = !r.place && r.remote !== 'only' || r.open ? placeField() : null; wrongs = place_ ? { place: at_place.bad } : {}; payBad = false;
      said_ = el('span', 'au-s au-saved', fresh && (!ONE || from_) ? 'Change anything that is not right' : ''); said_.setAttribute('role', fresh ? 'note' : 'status');
      var t = tagBox({ id: 'auJob', all: r.titles, most: 5, least: fresh ? 0 : 1, long: 80, first: 'Like store manager', more: 'Add another job', full: '5 is the most. Take one off to add another.', top: '5 jobs is the most', keep: 'Keep at least one job', make: function (x) { return { title: x, level: 'any' }; }, done: function () { wrong('titles', '', t.input); ideas(); changed('jobs'); } }); jl.htmlFor = 'auJob';
      function ideas() { var left = titles_.filter(function (x) { return !r.titles.some(function (z) { return z.title.toLowerCase() === x.toLowerCase(); }); }).slice(0, 4); ideas_.replaceChildren(); ideas_.hidden = !left.length || r.titles.length > 4; if (left.length) ideas_.append('Your resume also fits: '); left.forEach(function (x) { ideas_.append(quiet_(x, function () { t.put(x); }, 'Add ' + x)); }); }
      ideas(); rules.ideas = ideas; add(jobs_, jl, t, badLine('titles'), ideas_);
      far = dial('auMiles', { name: 'miles', label: farWords(), value: r.miles, min: 1, max: 250, slide: 150, after: 'miles', change: function (v) { r.miles = v; changed('where', document.activeElement === far.input); } }); near();
      var seg = el('span', 'au-seg'), HOUR = { max: 400, slide: 100, step: 1, after: 'an hour', parts: true }, YEAR = { max: 900000, slide: 250000, step: 1000, after: 'a year', parts: false }, over = '';
      function units() { seg.replaceChildren(); [['hour', 'Hour'], ['year', 'Year']].forEach(function (u) { var b = button('', null, function () { if (r.pay_unit === u[0]) return; r.pay = r.pay ? u[0] === 'year' ? Math.round(r.pay * 2.08) * 1000 : Math.round(r.pay / 2080) || null : null; r.pay_unit = u[0]; payBad = false; over = ''; money_.use(Object.assign({ value: r.pay }, u[0] === 'year' ? YEAR : HOUR)); money_.bad(''); units(); seg.querySelector('[aria-pressed=true]').focus({ preventScroll: true }); changed('pay'); }); b.append(el('span', '', u[1])); b.setAttribute('aria-pressed', r.pay_unit === u[0]); b.dataset.key = 'unit' + u[0]; seg.append(b); }); }
      units(); money_ = dial('auPay', Object.assign({ name: 'pay', label: 'Lowest pay', value: r.pay, min: 0, before: '$', empty: 'Any', aside: seg, change: function (v) { r.pay = v; changed('pay', document.activeElement === money_.input); } }, r.pay_unit === 'year' ? YEAR : HOUR));
      money_.input.addEventListener('input', function () { var raw = +money_.input.value.replace(/[$,\s]/g, ''); payBad = !money_.ok(); over = r.pay_unit === 'hour' && raw > 400 ? 'That is a lot for one hour. Did you mean a year?' : ''; if (payBad) { money_.bad('Type the pay as a number, like 18.'); clearTimeout(changed.t); if (st.state !== 'new') { dirty = true; edit++; saved('Not saved yet', true); } } else if (over) money_.bad(over); });
      money_.input.addEventListener('blur', function () { if (over) money_.bad(over); else if (r.pay_unit === 'year' && money_.value() && money_.value() < 1000) money_.bad(LOW); });
      add(dials, r.remote === 'only' ? null : far.node, money_.node, dial('auMost', { name: 'most', label: 'Send up to', value: r.most, min: 1, max: st.maxDay || 3, after: 'a day', aside: st.month ? null : el('span', 'au-s au-mx', (st.maxDay || 3) + ' is the most for now'), change: function (v) { r.most = v; pace(); changed('most'); } }).node); var pace_ = el('p', 'au-s au-pace'); pace_.setAttribute('role', 'status'); if (st.month) dials.lastChild.append(pace_); pace();
      // how long the tailored resumes of this month last at this number. The server says how many are left
      function pace() { var l = st.month && st.month.left; if (!num(l)) return; pace_.textContent = l > 0 ? n(r.most) + ' a day uses your ' + n(l) + ' in about ' + many(Math.ceil(l / r.most), 'day') + '.' : out_of() + '.'; }
      var open_ = button('au-more9', null, function () { r_open = !r_open; height(more, extra); open_.firstChild.textContent = r_open ? 'Fewer rules' : 'More rules'; open_.setAttribute('aria-expanded', r_open); }); add(open_, el('span', '', r_open ? 'Fewer rules' : 'More rules')); open_.insertAdjacentHTML('beforeend', DOWN); open_.setAttribute('aria-expanded', r_open); open_.dataset.key = 'more rules';
      function extra() {
        more.replaceChildren(); if (!r_open) return; var g = el('div', 'au-rf'), g2 = el('div', 'au-rf'), h_ = r.hours.length === 1 ? r.hours[0] : '', M = Object.assign({}, MATCH), S = {}, U = r.mode === 'auto' ? { skip: UNSAID.skip, apply: UNSAID.apply } : UNSAID; if (!M[r.match]) M[r.match] = r.match ? r.match + '% or better' : 'Any match'; [75, 85, 95].concat(r.alone).filter(function (x) { return x >= r.match; }).forEach(function (x) { S[x] = x + '% match or better'; });
        add(g, pick('Hours', HOURS, h_, function (v) { r.hours = v ? [v] : []; changed('when'); }), pick('How well it must fit', M, r.match, function (v) { r.match = +v; if (r.alone < r.match) r.alone = r.match; extra(); changed('match'); }), pick('If they don\u2019t list pay or hours', U, r.mode === 'auto' && r.unsaid === 'ask' ? 'skip' : r.unsaid, function (v) { r.unsaid = v; changed(r.pay ? 'pay' : 'when'); }));
        add(g2, place_ ? null : placeField(), pick('Jobs from home', REMOTE, r.remote, function (v) { var was = r.remote; r.remote = v; if (v === 'only' || was === 'only') { keys.rules = ''; paintRules(); } changed('where'); }), r.mode === 'hybrid' ? pick('Goes out by itself', S, r.alone, function (v) { r.alone = +v; changed('mode'); keys.modes = ''; paintModesCard(); }) : null); add(more, g, g2);
        if (r.shifts.length) { var sh = el('p', 'au-s au-sk', 'Only these shifts: '); r.shifts.forEach(function (k) { var b = button('au-tag9', null, function () { r.shifts = r.shifts.filter(function (x) { return x !== k; }); extra(); changed('when'); }); add(b, el('span', '', SHIFTS[k] || k), el('i', '', '\u00D7')); b.setAttribute('aria-label', 'Remove ' + (SHIFTS[k] || k)); sh.append(b); }); more.append(sh); }      // saved by an older version of this page: shown, so it is never a rule nobody sees
        var sk = el('div', 'au-sk'); function skips() { sk.replaceChildren(el('span', 'au-s', 'Never send to: ')); if (!r.skip.length) sk.append(el('b', '', 'No company yet')); r.skip.forEach(function (x, at_) { var b = button('au-tag9', null, function () { r.skip.splice(at_, 1); height(sk, skips); live.textContent = x + ' removed.'; (sk.querySelectorAll('button')[Math.min(at_, r.skip.length)] || sk).focus(); changed('skip'); }); add(b, el('span', '', x), el('i', '', '\u00D7')); b.setAttribute('aria-label', 'Remove ' + x); sk.append(b); }); if (r.skip.length < 100) sk.append(quiet_('Add a company', function (b) {
          var i = el('input', 'au-skin'); i.type = 'text'; i.id = 'auSkip'; i.maxLength = 80; i.placeholder = 'Company name'; i.autocomplete = 'off'; i.setAttribute('aria-label', 'Company name'); b.replaceWith(i); i.focus(); function done(stay) { if (!i.isConnected) return; var x = flat(i.value); if (x && !r.skip.some(function (z) { return z.toLowerCase() === x.toLowerCase(); })) { r.skip.push(x); live.textContent = x + ' added.'; changed('skip'); } height(sk, skips); if (stay) sk.querySelector('.au-or').focus({ preventScroll: true }); } i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); done(true); } if (e.key === 'Escape') { i.value = ''; done(true); } }); i.addEventListener('blur', function () { done(false); });
        })); } skips(); more.append(sk); if (fresh) more.append(limits()); else more.append(add(el('p', 'au-back'), quiet_('Take back my permission', end)));
      }
      extra(); count = el('p', 'au-ct'); if (fits) tell(); else recount(true);
      return [add(el('div', 'au-rh'), el('h2', '', fresh ? !ONE || from_ === 'search' ? 'From your job search' : from_ === 'resume' ? 'From your resume' : 'What should it look for?' : 'Rules'), said_), jobs_, place_ ? add(el('div', 'au-pl'), place_) : null, dials, open_, more, count];
    }
    function paintRules() { put('rules', [st.state === 'new', dirty && keys.kept ? keys.kept : keys.kept = copy([r, st.maxDay || 0])], rules); }

    // ================================================================ what goes on every application: the resume and the answers as they really are, and what is missing
    var own = null;      // { me, all, open, words }
    function script(at_) { return new Promise(function (yes, no) { var x = el('script'); x.src = root.ATSFile(at_); x.onload = yes; x.onerror = no; document.head.append(x); }); }
    async function readOwn() {
      if (!root.ATSApplySetupScreen) { await Promise.all([script('/extension/src-apply/apply/questions-data.js'), script('/extension/src-apply/apply/person.js')]); await script('apply-setup.js'); if (!document.querySelector('link[href*="apply-setup.css"]')) { var l = el('link'); l.rel = 'stylesheet'; l.href = root.ATSFile('apply-setup.css'); document.head.append(l); } }
      var a = await o.calls.me(), S = root.ATSApplySetupScreen, me = a && a.me || null, words = String(a && a.yesWords || ''), all_ = me && me.approved ? S.items(S.make(copy(me), S.collect([]), { name: '', email: '' }, words)) : []; own = { me: me && me.approved ? me : null, all: all_.length, open: all_.filter(function (x) { return !x.done; }).map(function (x) { return { id: x.key, name: x.name }; }) }; if (!own.me && st && st.easy && o.guess) own.guess = await o.guess(resume); if (own.me && root.ATSDash && root.ATSDash.missing) root.ATSDash.missing(own.open.length);      // the number in the menu under the picture
      if (!titles_.length && o.texts) try { titles_ = S.collect(await o.texts()).jobs.map(function (j) { return jobOnly(j.title); }).filter(function (x, i, z) { return x && x.length < 61 && z.findIndex(function (q) { return q.toLowerCase() === x.toLowerCase(); }) === i; }); if (rules.ideas) rules.ideas(); } catch (e) {}
    }
    async function answers_() { try { await readOwn(); } catch (e) { if (!own) own = { bad: true }; } if (at === 'home' && box.ans && stage !== 'wait') paintOwn(); byItself(); }
    function jobOnly(t) { t = flat(t).split(/\s+[|\u2022\u2013\u2014]\s+|\s+at\s+/)[0]; var p = t.split(/\s*,\s*/); return p.length > 2 ? p[0] : t; }      // one comma can be the job itself: Director, Sales
    function setting(id) { return root.applyQuestionData.SETTINGS.filter(function (q) { return q.id === id; })[0] || null; }
    async function answer(id, v, b) {      // one answer. The rest of what is saved goes back exactly as it was
      if (b) b.disabled = true; try { var a = await o.calls.me(), me = a && a.me; if (!me && st.easy && own.guess) me = { profile: own.guess, facts: {}, yes: null, approved: Date.now() }; if (!me) throw new Error('server');      // easy: the name and the contact of their resume stand on the card above
         var facts = Object.assign({}, me.facts); if (v === null) delete facts[id]; else facts[id] = v; await sure(o.calls.saveMe(Object.assign({}, me, { facts: facts }))); if (st.easy && root.ATSReplyMail) root.ATSReplyMail.look(); await answers_();      /* the address we offer is their name */ Promise.resolve(o.reread ? o.reread() : o.kit(resume, st.easy)).catch(function () {}); if (st.easy && st.state === 'new') live.textContent = 'Saved.'; else o.say(v === null ? 'Taken back.' : 'Saved. We use it from now on.', v === null ? null : [['Undo', function () { answer(id, null); }]]); }
      catch (e) { if (b) b.disabled = false; o.say('Not saved. ' + why(e), null, true); }
    }
    function resumeName() { var x = list(o.resumes()).filter(function (z) { return z.id === resume; })[0], k = st.kit && st.kit.resume; return st.state !== 'new' && k && !picked ? String(k).replace(/\.(pdf|docx?)$/i, '') : x ? x.name : ''; }
    async function sendKit() { if (st.state === 'new') { if (ticked) { stale = true; prepare(); } return paintOwn(); } try { var k = await o.kit(resume, st.easy); await sure(A.save({ kit: k })); o.say('Saved. The next applications go out with this resume.'); } catch (e) { picked = false; o.say(e.message === 'resume' ? 'We could not open that resume. Pick another one.' : 'Not saved. ' + why(e), null, true); } paintOwn(); }
    // where companies reply (assets/reply-address.js). st.easy: our server sends with the address they chose; without it Autopilot uses the email of the answers: one resume, one address, never mixed
    function reply_() { if (st && st.easy) return root.ATSReplyMail ? [root.ATSReplyMail.use(), root.ATSReplyMail.address()] : 0; var n = el('div'); if (root.ATSReplyMail) root.ATSReplyAddress.short(n, {}); return n.childNodes.length; }
    function track() { var R = root.ATSReplyMail; if (!R || st.state === 'new') return null; return R.use() ? el('p', 'au-s au-trk', 'Replies are tracked. Companies write to ' + R.address() + ', and we send each one on to ' + R.home(R.address()) + '.') : add(el('p', 'au-s au-trk'), 'Replies go to your normal email and are not tracked. ', quiet_('Track them', function () { hold(); R.show(); })); }
    document.addEventListener('atshack:reply', function () { if (own) paintOwn(); });
    function paintOwn() {
      var x = own || { wait: true }, me = x.me, f = me && me.facts || {}, p = me && me.profile || {}, all_ = list(o.resumes()), opt = function (id) { var s = setting(id), v = f[id]; return s && s.options && v !== undefined && v !== null && v !== '' ? s.options[v] || '' : ''; }, name = resumeName();
      put('ans', [x, name, all_.length, !!st.kit, resume, reply_()], function () {
        var head = add(el('div', 'au-ah'), add(el('div'), el('h2', '', 'What goes on every application'), el('p', 'au-s', (st.tailors ? ONE && st.month ? 'We tailor your resume to each job before it goes out. Each one uses 1 of your ' + n(st.month.of) + ' a month. ' : 'We tailor your resume to each job before it goes out. ' : '') + 'Check it once. A wrong answer here goes to every company.'))); if (x.wait) return [head];
        var w = el('div', 'au-kf'), cell = function (label, v, f_, cls) { var b = button(cls || '', null, f_); add(b, el('span', 'au-s', label), el('b', v ? '' : 'is-none', v || 'Not answered yet')); w.append(b); return b; }, open_ = x.open || [];
        if (all_.length > 1) { var c = el('label', 'au-kr'), s = el('select'); s.setAttribute('aria-label', 'Resume we send: ' + (name || 'none yet') + '. Pick another one'); s.dataset.key = 'resume'; all_.forEach(function (z) { var q = el('option', '', z.name); q.value = z.id; s.append(q); }); s.value = resume; if (st.state !== 'new' && !picked) s.selectedIndex = -1; s.addEventListener('change', function () { resume = s.value; picked = true; sendKit(); }); add(c, el('span', 'au-s', 'Resume'), el('b', '', name || 'Pick one'), s); w.append(c); } else cell('Resume', name || 'No saved resume yet', function () { root.location.hash = '#resumes'; });
        if (st.easy && all_.length && (me || x.guess)) {      // as few presses as possible: what the resume says is used as it is, and only the two things nearly every form asks and no resume says are asked here
          var who_ = me ? p : x.guess; cell('Name', [who_.firstName, who_.lastName].filter(Boolean).join(' '), function () { root.location.hash = me ? '#answers' : '#resumes'; }); cell('Companies reply to', root.ATSReplyMail && root.ATSReplyMail.address() || who_.email || '', function () { root.location.hash = me ? '#answers' : '#resumes'; }, 'au-km'); cell('Phone', who_.phone || '', function () { root.location.hash = me ? '#answers' : '#resumes'; });
          w.classList.add('au-kf--easy'); return [head, w].concat(['workUS', 'sponsor'].map(function (id) {
            var s = setting(id), g = el('div', 'au-chips'); if (!s) return null; Object.keys(s.options).forEach(function (k) { var b = button('au-chip', null, function (z) { if (f[id] !== k) answer(id, k, z); }); b.append(el('span', '', s.options[k])); b.setAttribute('aria-pressed', String(f[id] === k)); b.setAttribute('aria-label', s.options[k] + ': ' + s.ask); g.append(b); }); return add(el('div', 'au-aq au-aq--wide'), el('span', '', s.ask), g);
          }), track(), el('p', 'au-s', 'If a company asks something else we can\u2019t know, that job waits for you under Needs you' + (ONE ? ' on Applications.' : '.')));
        }
        if (!me) return [head, all_.length ? w : null, x.bad ? el('p', 'au-mi', 'Your answers did not load.') : el('p', 'au-mi', 'You have not set up your answers yet. We need them before the first application.'), add(el('div', 'au-act'), x.bad ? button('g-btn', 'Try again', function () { own = null; answers_(); }) : button('g-btn g-btn--main', 'Set up your answers', function () { o.setup(resume, answers_); }))];
        head.append(button('g-btn', 'Check all ' + x.all + ' answers', function () { hold(); o.answers(); })); var go_ = function () { hold(); o.answers(); };
        cell('Companies reply to', p.email || '', go_, 'au-km'); cell('Allowed to work in the US', opt('workUS'), go_); cell('Can start', opt('start'), go_); cell('Pay you ask for', f.pay && +f.pay.amount ? money(+f.pay.amount, f.pay.unit) + (f.pay.unit === 'hour' ? ' an hour' : ' a year') : '', go_);
        var out_ = [head, w]; if (open_.length) out_.push(add(el('p', 'au-mi'), el('b', '', many(open_.length, 'answer') + (open_.length === 1 ? ' is missing.' : ' are missing.')), ' If a job asks ' + (open_.length === 1 ? 'it' : 'one of these') + ', it waits for you.'));
        if (root.ATSReplyAddress && root.ATSReplyAddress.short) { var ra = el('div', 'au-aq au-rp'); try { root.ATSReplyAddress.short(ra, { go: function () { hold(); root.ATSReplyMail.show(); } }); } catch (e) {} if (ra.childNodes.length && !ra.hidden) out_.push(ra); }      // where companies reply: hidden until that is live (assets/reply-address.js decides)
        var yn = function (q) { var s = setting(q.id); return s && s.options && Object.keys(s.options).join() === 'yes,no'; }; open_.slice().sort(function (a, b) { return yn(b) - yn(a); }).slice(0, 3).forEach(function (q) {
          var s = setting(q.id), words = s ? s.ask : q.name, act = el('div', 'au-chips'); if (yn(q)) ['yes', 'no'].forEach(function (k) { var b = button('au-chip', null, function (z) { answer(q.id, k, z); }); b.append(el('span', '', s.options[k])); b.setAttribute('aria-label', s.options[k] + ': ' + words); act.append(b); }); else { act = button('g-btn', 'Answer', go_); act.setAttribute('aria-label', 'Answer: ' + words); } out_.push(add(el('div', 'au-aq'), el('span', '', words), act));
        }); return out_;
      });
    }

    // ================================================================ when to ask, and the permission. A freer way needs the permission again: the words stand right there
    var want = null, readIt = null;
    function limits() {      // what it can not do and what we never do, for who opens the rest of the rules
      var no = el('ul', 'au-can'); ['Many companies take no automatic applications. You open those yourself.', 'Some forms need you: a new question, your signature, a code from your email. We fill in the rest and you finish it.', 'It can not promise you an interview or a job.'].forEach(function (t) { no.append(el('li', '', t)); });
      return add(el('div', 'au-pair'), add(el('div'), el('h2', '', 'What it can not do'), el('p', 'au-s', 'Many jobs still need you.'), no), add(el('div'), el('h2', '', 'What we never do'), never()));
    }
    function never() { var u = el('ul', 'au-never'); NEVER.forEach(function (t) { u.append(add(el('li'), el('span', '', t[0]), t[1] && el('small', '', t[1]))); }); return u; }
    // the words of the server and the box. Nobody agrees to words that were not on the screen: it takes a tick only when the first and the last line were visible
    function permission(oops, done) {
      var l = el('label', 'au-agr'), i = el('input'), text = el('span', 'au-words', st.words), saw = {}; i.type = 'checkbox'; i.setAttribute('aria-label', 'I agree'); text.id = 'auWords'; i.setAttribute('aria-describedby', text.id); i.dataset.key = 'agree';
      ['top', 'end'].forEach(function (k) { var x = el('i', 'au-mark'); x.dataset.at = k; if (k === 'top') text.prepend(x); else text.append(x); });
      function toRead(w) { oops.textContent = w; oops.hidden = false; l.scrollIntoView({ block: 'center', behavior: 'instant' }); i.focus({ preventScroll: true }); }
      i.addEventListener('change', function () { if (i.checked && !(saw.top && saw.end)) { i.checked = false; return toRead('Read this first, then tick the box.'); } if (i.checked) oops.hidden = true; done(i.checked); });
      i.addEventListener('focus', function () { if (!(saw.top && saw.end) && keyed) l.scrollIntoView({ block: 'center', behavior: 'instant' }); });      // with the keyboard the words come along
      var eye = new IntersectionObserver(function (all_) { all_.forEach(function (x) { if (x.isIntersecting) saw[x.target.dataset.at] = true; }); if (saw.top && saw.end) eye.disconnect(); }, { rootMargin: '-' + Math.round(parseFloat(getComputedStyle(html).getPropertyValue('--bar')) || 0) + 'px 0px 0px 0px' }); [].forEach.call(text.querySelectorAll('.au-mark'), function (x) { eye.observe(x); });
      l.toRead = toRead; l.box = i; return add(l, i, text);
    }
    function sayOf(k) { return { review: 'Nothing goes out before you tap it.', hybrid: r.alone + '% match or better goes out. The rest wait for your tap.', auto: 'Every job that fits your rules goes out by itself.' }[k]; }
    function oldWords() { return !!st.agreed && st.agreed.version !== st.version; }
    function paintModesCard() { var pend = st.state !== 'new' && !ONE && (oldWords() ? 'old' : st.agree === true ? 'saved' : want ? 'want' : ''); put('modes', [st.state, r.mode, r.alone, want, pend, st.version], function () { return modes(pend); }); }
    function modes(pend) {
      var g = el('div', 'au-md'), out_ = [el('h2', '', 'When to ask me'), g], fresh = st.state === 'new'; readIt = null; g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'When to ask me');
      ['review', 'hybrid', 'auto'].forEach(function (k) { if (!(st.modes && st.modes[k])) return; var l = el('label'), i = el('input'), w = add(el('span'), el('b', '', MODE[k]), el('span', 'au-s', sayOf(k))); i.type = 'radio'; i.name = 'auMode'; i.value = k; i.checked = r.mode === k; i.dataset.key = 'mode' + k; i.addEventListener('change', function () { choose(k); }); g.append(add(l, i, el('i'), w)); });
      if (pend) {
        var bx = el('div', 'au-ok'), oops = el('p', 'jf-bad'), on = st.state === 'running', words = on ? 'Yes, allow it' : 'Yes, and turn it on'; oops.setAttribute('role', 'alert'); oops.hidden = true;
        readIt = permission(oops, function () {});
        add(bx, el('b', '', pend === 'old' ? 'The words of your permission have changed, so we need your OK again.' : pend === 'saved' ? (st.agreed && st.agreed.mode === r.mode ? 'You let it send more without asking.' : 'You picked: ' + MODE[r.mode] + '.') : 'This lets us send more without asking.'), pend === 'old' ? null : el('span', 'au-s', pend === 'saved' ? 'That needs your OK. Until then it works as before.' : 'So we need your OK again.'), readIt, oops, add(el('div'), pend === 'old' ? null : button('g-btn', 'Keep it as it is', function (b) { keepOld(b, pend); }), button('g-btn g-btn--main au-yes', words, function (b) { allow(b, words, oops, pend); }))); out_.push(bx);
      }
      return out_;
    }
    function toAgree() { if (!readIt) return; readIt.closest('.au-ok').scrollIntoView({ block: 'center', behavior: calmly.matches ? 'instant' : 'smooth' }); readIt.box.focus({ preventScroll: true }); }
    function choose(k) {
      if (st.state === 'new') { r.mode = k; hold(); upTo_(); keys.modes = ''; paintModesCard(); if (r_open) { keys.rules = ''; paintRules(); } if (ticked) { stale = true; prepare(); } return; }
      var a = st.agreed || { mode: 'review', alone: 100 }, freer = FREE[k] > FREE[a.mode] || k === 'hybrid' && a.mode === 'hybrid' && r.alone < a.alone; if (freer && k !== r.mode) { want = k; keys.modes = ''; paintModesCard(); return; }
      want = null; r.mode = k; upTo_(); paintModesCard(); if (r_open) { keys.rules = ''; dirty = false; paintRules(); } changed('mode');
    }
    async function keepOld(b, pend) { if (pend === 'want') { want = null; return paintModesCard(); } b.disabled = true; r.mode = st.agreed.mode; if (num(st.agreed.alone)) r.alone = Math.max(st.agreed.alone, r.match); if (r.unsaid === 'apply') r.unsaid = 'ask'; dirty = true; edit++; await keep(); keys.rules = ''; paintRules(); }
    async function allow(b, words, oops, pend) {
      if (b.disabled) return; if (!readIt.box.checked) return readIt.toRead('Tick the box if you agree. Without it, ' + (st.state === 'running' ? 'it works as before.' : 'Autopilot stays off.')); if (gap()) { oops.textContent = 'Look over your rules first.'; oops.hidden = false; return; }
      b.disabled = true; b.textContent = 'One moment'; pressed(); var was = r.mode; try { if (pend === 'want') r.mode = want; clearTimeout(changed.t); await save(st.kit ? null : await o.kit(resume, st.easy)); dirty = false; await begin([]); }
      catch (e) { b.disabled = false; b.textContent = words; pressed(); if (e.reason === 'first') { st.state = 'new'; ticked = false; return draw(); } if (pend === 'want' && !e.reason) r.mode = was; if (e.message === 'setup') return o.setup(resume, function () { answers_(); }); oops.textContent = e.reason === 'words' ? 'The permission has changed. Load this page again and read it.' : e.message === 'resume' ? 'We could not open that resume. Pick another one.' : why(e); oops.hidden = false; }
    }
    async function begin(out_) { await sure(A.start({ words: ONE ? ONE.words : st.words, version: ONE ? ONE.version : st.version, out: out_ })); want = null; dirty = false; take(await sure(A.get())); log = null; older = null; ticked = false; jobs_ = null; came = 0; at = 'home'; draw(); if (o.look) o.look(); live.textContent = 'Autopilot is on.'; }

    // ================================================================ the first time: four things on one page, and nothing goes out before Start
    var stale = false, jobs_ = null, preparing = 0;
    function fresh() {
      var step = function (i, words) { return add(el('h2', 'au-stp'), el('i', '', String(i)), words); };
      var rep = st.easy && root.ATSReplyMail ? el('div', 'au-rep') : null, k_ = rep ? 1 : 0;
      if (build('new', 'Turn on Autopilot', st.easy ? 'Set it up once. Then it picks jobs, tailors your resume, applies and keeps track. Nothing goes out before you press Start.' : 'Four quick things. Nothing goes out before you press Start.', [step(1, ONE ? 'What it does' : 'Check your rules'), ONE ? foldOf() : null, 'rules', step(2, 'Check your answers'), 'ans'].concat(rep ? [step(3, ONE ? 'Where companies reply, if you like' : 'Where companies reply'), rep] : [], ONE ? [] : step(3 + k_, 'Choose when it asks you'), 'modes', step((ONE ? 3 : 4) + k_, ONE ? 'Start' : 'See the first ones, then start'), 'first').filter(Boolean))) { if (ONE) { fold_.append(box.rules, box.modes); if (!some_()) fold_.open = true; } ticked = false; jobs_ = null; stale = false; if (rep) root.ATSReplyMail.inline(rep); }
      paintRules(); paintOwn(); paintModesCard(); put('first', [st.words, st.version], startCard); upTo_(); answers_();
    }
    function foldOf() { fold_ = el('details', 'au-fold'); var s = el('summary', 'g-card'); s.dataset.key = 'fold'; fold_.append(add(s, el('b', ''), el('span', 'au-or', 'Change'))); fold_.addEventListener('toggle', function () { s.lastChild.textContent = fold_.open ? 'Done' : 'Change'; }); return fold_; }
    var firstBox = null, startB = null, startOops = null, agreeL = null, cap_ = null;
    function startCard() {
      firstBox = el('div', 'au-f5'); startOops = el('p', 'jf-bad'); startOops.setAttribute('role', 'alert'); startOops.hidden = true; agreeL = ONE ? { box: { checked: true } } : permission(startOops, function (on) { ticked = on; if (on && (!jobs_ || stale)) prepare(); else firstJobs(); });
      startB = button('g-btn g-btn--go au-start', 'Start Autopilot', async function (b) {
        if (b.disabled) return; if (!agreeL.box.checked) return agreeL.toRead('Tick the box if you agree. Without it, Autopilot stays off.');
        if (ONE) { if (at_place && at_place.settle && at_place.node.isConnected) await at_place.settle(); if (unsaid()) { toSay(); return; } if (!(await ONE.ask())) return; if (!jobs_ || stale) { ticked = true; await prepare(); if (!jobs_ || stale || st.state !== 'new') return; } } else if (!jobs_ || stale) return prepare(); b.disabled = true; b.textContent = 'Starting'; pressed();
        try { await begin(out); root.scrollTo(0, 0); } catch (e) { b.disabled = false; startOops.textContent = e.reason === 'words' || e.reason === 'agree' ? 'The permission has changed. Load this page again and read it.' : why(e) + ' Autopilot is not on.'; startOops.hidden = false; if (e.reason === 'first') { stale = true; prepare(); } firstJobs(); }
      }); firstJobs(); if (ONE) { cap_ = el('p', 'au-s au-cap', upTo(true)); cap_.hidden = !some_(); } return ONE ? [firstBox, startOops, cap_, startB] : [firstBox, agreeL, startOops, startB];
    }
    // the two questions of step 2 are still open: asked before the agreement, and the words stand where the answer goes. Start works again as soon as both are tapped
    function unsaid() { return !!(st.easy && resume && own && !(own.me && own.me.facts && own.me.facts.workUS && own.me.facts.sponsor)) && !gap(); }
    function toSay() {
      startOops.textContent = 'Answer the two questions in step 2 first.'; startOops.hidden = false; var q = [].filter.call(box.ans.querySelectorAll('.au-aq'), function (x) { return x.querySelector('.au-chip') && !x.querySelector('.au-chip[aria-pressed=true]'); })[0]; if (!q) return;
      var old = box.ans.querySelector('.au-say'), p = el('p', 'jf-bad au-say', 'Tap an answer here, then press Start Autopilot.'); if (old) old.remove(); p.setAttribute('role', 'alert'); p.style.cssText = 'padding:10px 0;color:#8E2A1F'; q.before(p); q.scrollIntoView({ block: 'center', behavior: calmly.matches ? 'instant' : 'smooth' }); q.querySelector('.au-chip').focus({ preventScroll: true });
    }
    // agreed before, and nothing is missing: the first jobs come without a press. Something missing is not pointed at before they press Start
    function byItself() {
      if (ONE && startOops && /step 2/.test(startOops.textContent) && own && !unsaid()) startOops.hidden = true;
      if (!ONE || !ONE.at() || ticked || jobs_ || at !== 'home' || !st || st.state !== 'new' || !firstBox || !resume || !r.titles.length || r.remote !== 'only' && !flat(r.place) || payBad || fits && fits.field || !(own && own.me && own.me.facts && own.me.facts.workUS && own.me.facts.sponsor)) return; ticked = true; prepare();
    }
    async function prepare() {      // with the tick: the rules, the resume and the answers go to our server, and it shows the first jobs. It sends nothing
      clearTimeout(changed.t); if (at !== 'home' || st.state !== 'new' || !ticked) return; var mine = ++preparing, g = gap(), fail = function (w, f) { if (mine !== preparing) return; if (ONE && fold_ && f && fold_.contains(f)) fold_.open = true; jobs_ = null; agreeL.box.checked = !!ONE; ticked = false; firstJobs(); startOops.textContent = w; startOops.hidden = false; if (f) { f.scrollIntoView({ block: 'center', behavior: 'instant' }); f.focus({ preventScroll: true }); } };
      if (g) { if (g === 'place' && !document.getElementById('auPlace')) { r_open = true; keys.rules = ''; paintRules(); gap(); } return fail('Look over your rules first.', g === 'place' && at_place ? /^(none|state)$/.test(at_place.needs()) ? at_place.state : at_place.city : document.getElementById({ titles: 'auJob', place: 'auPlace', pay: 'auPay' }[g])); } if (!resume) return fail('Add your resume first, then come back.'); if (st.easy && own && !(own.me && own.me.facts && own.me.facts.workUS && own.me.facts.sponsor)) return fail('Answer the two questions in step 2 first.', box.ans.querySelector('.au-chip'));
      jobs_ = null; stale = false; if (ONE) startOops.hidden = true; firstJobs(); live.textContent = 'We are looking for the first jobs.';
      try { var kit = await o.kit(resume, st.easy); if (mine !== preparing) return; await save(kit); if (mine !== preparing) return; st.rules = null; hold(); var a = await sure(A.first(out)); if (mine !== preparing) return; jobs_ = list(a.jobs); firstJobs(); live.textContent = jobs_.length ? many(jobs_.length, 'job') + ' to look at. Nothing is sent before you press Start.' : 'No job fits right now.'; }
      catch (e) { if (mine !== preparing) return; if (e.message === 'setup') { fail('We need your answers first.'); return o.setup(resume, function () { startOops.hidden = true; answers_(); if (at === 'home' && st.state === 'new') { agreeL.box.checked = ticked = true; prepare(); } }); } if (e.field && e.field !== 'miles') wrong(e.field === 'place' ? 'place' : e.field === 'titles' ? 'titles' : 'pay', BAD[e.field] || 'Something here does not fit. Look it over.'); fail(e.message === 'resume' ? 'We could not open that resume. Pick another one.' : e.field ? 'Look over your rules first.' : why(e)); }
    }
    function firstJobs() {
      if (!firstBox) return; var ready = !!jobs_ && !stale, w = ticked && !ready; startB.setAttribute('aria-disabled', ONE ? w : !(ticked && ready)); if (startB.textContent !== 'Starting' || !startB.disabled) startB.textContent = jobs_ && !jobs_.length ? 'Start and wait for jobs' : 'Start Autopilot';
      var key = JSON.stringify([jobs_, ticked, ready, !!ONE && !!ONE.at()]); if (firstBox.key === key) return; firstBox.key = key; firstBox.classList.toggle('is-wait', w);
      height(firstBox, function () {
        firstBox.replaceChildren(); if (!jobs_) { add(firstBox, el('p', 'au-s', w ? 'We are looking for the first jobs.' : ONE ? (ONE.at() ? 'The first jobs show here when the steps above are filled in.' : 'We look for the first jobs when you press Start.') : 'Tick the box, and the first jobs show here. Nothing is sent before you press Start.')); for (var i = 0; i < (ONE && !w ? 0 : 3); i++) { var g = el('div', 'au-ghost'); g.setAttribute('aria-hidden', 'true'); firstBox.append(add(g, el('i', 'au-lg'), el('span'))); } return; }
        if (!jobs_.length) return void add(firstBox, el('p', '', 'No job fits right now'), el('p', 'au-s', 'Autopilot can still start. It looks again every day.'));
        jobs_.forEach(function (j) {
          var b = quiet_('Leave out', async function (x) { x.disabled = true; try { var a = await sure(A.first(out.concat(j.id))); out.push(j.id); jobs_ = list(a.jobs); if (at === 'home') firstJobs(); live.textContent = j.title + ' is left out.'; } catch (e) { x.disabled = false; o.say(why(e), null, true); } }, 'Leave out: ' + j.title + ', ' + j.company);
          firstBox.append(add(el('div'), tile(j.company), add(el('span'), el('b', '', j.title), el('span', 'au-s', [j.company, j.remote ? 'from home' : j.place, paid(j).replace(/^[A-Z]/, function (x) { return x.toLowerCase(); })].filter(Boolean).join(', ')), r.mode !== 'review' && j.alone === false ? el('span', 'au-why', 'We ask you first. ' + (j.why || '')) : null), typeof j.pct === 'number' ? el('b', 'au-pc', Math.round(j.pct) + '%') : null, b));
        });
      });
    }
    function away(j) { return typeof j.miles === 'number' ? j.miles < 1 ? 'Less than a mile' : many(Math.round(j.miles), 'mile') : ''; }

    // ================================================================ without Pro: what it would do. Only their real jobs and the real price, never a pretend "Applying now"
    function selling() { var p = o.plan && o.plan(); return p && p.kind && p.kind !== 'pro' ? p : null; }
    function sell(p) {
      var x = o.jobs && o.jobs() || {}, can = list(x.send), left = el('div', 'g-card'), buy = el('div', 'g-card au-buy'), u = el('ul'), how = el('div', 'g-card au-hw'), ol = el('ol'), go_ = el('a', 'g-btn g-btn--go', 'Go Pro'); go_.href = '#plan';
      [['Set your rules', 'Job, distance, lowest pay and how many a day.'], ['Say when it asks you', 'Every time, or only when it is not sure.'], ['See what it sent', 'The time, and what the company\u2019s page said.']].forEach(function (z) { ol.append(add(el('li'), el('b', '', z[0]), el('span', 'au-s', z[1]))); }); add(how, el('h2', '', 'How it works'), ol);
      ['You choose how many a day', 'You set the rules, and when it asks you first', 'Proof of every one it sent', '50 tailored resumes a month'].forEach(function (t) { u.append(el('li', '', t)); });
      add(buy, el('h2', '', 'Autopilot is part of Pro'), p.price ? add(el('p', 'au-usd'), el('strong', '', p.price), 'a month') : null, go_, el('p', 'au-s au-ca', 'Cancel anytime'), u, p.kind === 'pack' && p.left ? el('p', 'au-s au-kp', 'Your ' + many(p.left, 'resume') + (p.left === 1 ? ' stays yours. It never expires.' : ' stay yours. They never expire.')) : null);
      if (can.length) { var f = el('div', 'au-f5'); can.slice(0, 4).forEach(function (j) { f.append(add(el('div'), tile(j.company), add(el('span'), el('b', '', j.title), el('span', 'au-s', [j.company, j.place].filter(Boolean).join(', '))), typeof j.pct === 'number' ? el('b', 'au-pc', Math.round(j.pct) + '%') : null)); }); add(left, el('h2', '', x.all ? n(can.length) + ' of your ' + many(x.all, 'job') + ' could be sent for you' : 'These could be sent for you'), el('p', 'au-s', 'Right now you would fill in each form yourself.'), f, can.length > 4 ? quiet_('and ' + n(can.length - 4) + ' more', function () { root.location.hash = '#feed'; }) : null); }
      build('sell' + can.length, 'Autopilot', root.ATSAuto ? root.ATSAuto.lead + ' ' + root.ATSAuto.scope() : 'It finds jobs that fit, fills in the forms and sends them for you.', can.length ? [add(el('div', 'au-sell'), left, buy), how] : [add(el('div', 'au-sell'), how, buy)]);
    }

    // ================================================================ on or paused
    async function running(calm) {
      var mine = ++turn;
      // an answer that was on its way when the person pressed something is old by then: it is thrown away (turn)
      if (!calm) answers_.first = answers_();      // both are asked at the same time
      try {
        if (!calm && !(log && own) && !view.querySelector('.ck,.au-home')) waitFor();      // never an empty page while we ask, and the job that was just finished stays until the list with it is here
        if (!calm && !log && ahead.on) await ahead.on;
        if (mine !== turn || at !== 'home') return;
        if (!log || calm) { var got = await record(calm); if (mine !== turn || at !== 'home') return; got(); }
      } catch (e) { if (mine !== turn || at !== 'home') return; if (!calm) return trouble(e, function () { running(); }); lost = true; }
      if (calm && st.state === 'new') return draw();      // taken back in another window
      if (!calm) { if (!own) await Promise.race([answers_.first, new Promise(function (y_) { setTimeout(y_, 900); })]); if (mine !== turn || at !== 'home') return; }
      paint(); later(); if (!calm && Date.now() - seen > 3000) running(true); rest();      // what is kept from before is shown at once and asked again at once
    }
    // the record and the job that goes out now. Gives back what puts it in place, so an answer that is old by then changes nothing
    async function record(calm) {
      var now = calm ? await sure(A.get()) : null, a = await sure(A.log()), going = list(a.going), c = going.length && o.calls.jobs ? await o.calls.jobs().catch(function () {}) : null;
      return function () { if (now) take(now); log = join(a); run = going.length ? Object.assign({}, going[0], { card: c && list(c.jobs).filter(function (x) { return x.id === going[0].id; })[0] || null }) : null; };
    }
    // once the page is quiet: what this tab shows is read before it is pressed, so the first visit has it at once. Shown, it is asked again like any other visit
    function ahead() {
      if (ahead.on || at || !st || st.state === 'new' || log) return;
      ahead.on = Promise.all([record().then(function (put_) { if (!log) put_(); }), answers_(), needs()]).catch(function () {}).then(function () { ahead.on = null; });
    }
    function later() { clearTimeout(timer); if (at === 'home' && st && st.state !== 'new' && stage === 'home') timer = setTimeout(function () { if (document.hidden) return; running(true); }, run ? 2500 : 20000); }
    function pressed() { turn++; later(); }
    // the record comes in pages of 50. The first page is always the new one; older pages stay as they came. The rest is fetched quietly, so the filters can count everything
    function id9(x) { return x.id || x.title + '|' + x.company + '|' + x.at; }
    function join(a) {
      a = Object.assign({}, a); ['sent', 'yours', 'skipped', 'asks'].forEach(function (k) { a[k] = list(a[k]); }); if (!older) return a; var has = {}; ['sent', 'yours', 'skipped'].forEach(function (k) { a[k].forEach(function (x) { has[id9(x)] = 1; }); });
      ['sent', 'yours', 'skipped'].forEach(function (k) { a[k] = a[k].concat(older[k].filter(function (x) { return !has[id9(x)]; })); }); a.more = older.more; return a;
    }
    async function rest() {
      if (rest.on || !log || !log.more) return; rest.on = true; try { for (var i = 0; i < 60 && log && log.more && at === 'home'; i++) { var a = await sure(A.log(log.more)); if (!log) return; older = older || { sent: [], yours: [], skipped: [], more: null }; var new_ = 0; ['sent', 'yours', 'skipped'].forEach(function (k) { var has = {}; older[k].concat(log[k]).forEach(function (x) { has[id9(x)] = 1; }); list(a[k]).forEach(function (x) { if (!has[id9(x)]) { new_++; older[k].push(x); } }); }); older.more = new_ && a.more || null; log = join(log); } } catch (e) {} finally { rest.on = false; } if (at === 'home' && stage === 'home') paintLog();
    }
    function num(x) { return typeof x === 'number' && isFinite(x); }
    function say4() { var t = st.today || {}, y_ = t.yours || 0; if (!num(t.sent)) return ''; return 'Today: ' + n(t.sent) + ' sent' + (num(t.skipped) ? ', ' + n(t.skipped) + ' skipped' : '') + (y_ ? ', ' + n(y_) + (y_ === 1 ? ' needs you' : ' need you') : '') + (t.waiting ? ', ' + n(t.waiting) + ' on the way' : ''); }
    function dry() { return !!(st.month && st.month.left <= 0); }      // the tailored resumes of this month are used: it waits for the next ones, and nothing goes out without one
    function out_of() { return 'Your ' + n(st.month.of) + ' tailored resumes are used. It starts again on ' + new Date(st.month.again).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); }
    function limit() { return st.rules && num(st.rules.most) ? st.rules.most : 0; }
    function full_() { return !!limit() && !!st.today && num(st.today.sent) && st.today.sent >= limit(); }      // done for today: the server's number against the limit it keeps
    function day0(ms) { var d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
    function paint() {
      if (st.state === 'new') return; var made = build('home', 'Autopilot', '', ['live', 'ans', 'asks', 'modes', 'rules', 'log']); if (made) { fits = fits && fits.ok ? fits : null; shown_ = null; }
      paintHead(); paintLive(); paintOwn(); paintAsks(); paintModesCard(); paintRules(); paintLog(); if (made) { tall(box.live.offsetHeight); }
    }
    // what it is set to, in one line from the real settings: under the title, and over Start. will: it is not on yet
    function upTo(will) {
      var low = function (t) { return flat(t).replace(/\S+/g, function (w) { return /^[A-Z][a-z]/.test(w) ? w.toLowerCase() : w; }); }, t = r.titles.map(function (x) { return low(x.title); }), what = t.length > 3 ? t.slice(0, 2).join(', ') + ' and ' + (t.length - 2) + ' more kinds of' : and(t), where = flat(r.place) ? ' within ' + many(r.miles, 'mile') + ' of ' + flat(r.place) : '', ask = r.mode === 'review';
      return (ask ? (will ? 'It gets ' : 'Getting ') : will ? 'It applies to ' : 'Applying to ') + (what ? what + ' ' : '') + 'jobs' + (r.remote === 'only' ? ' from home' : where + (r.remote === 'also' ? ' or from home' : '')) + (ask ? ' ready' : '') + '. Up to ' + n(r.most) + ' a day. ' + (ask ? 'Nothing goes out before you tap it.' : r.mode === 'hybrid' ? 'Sends by itself from a match of ' + r.alone + '%, and asks you about the rest.' : 'Sends without asking.');
    }
    // how many wait for them on Applications, as its tab says it: the same number here
    function waiting() { return ONE && o.needs ? list(o.needs()) : []; }
    if (ONE) document.addEventListener('atshack:needs', function () { if (at === 'home' && st && st.state !== 'new' && box.asks) { paintHead(); paintAsks(); } });
    function some_() { return !!r.titles.length && (r.remote === 'only' || !!flat(r.place)); }      // without a job and a place there is nothing to say yet
    function upTo_() { if (!ONE) return; folded(); if (cap_) cap_.hidden = !some_(); if (cap_ && cap_.textContent !== upTo(true)) cap_.textContent = upTo(true); if (st.state === 'running' && at === 'home' && sub) paintHead(); }
    // the title, one line and the switch
    function paintHead() {
      var on = st.state === 'running', w = '', plan = stuck === 'plan' && !on; sub.classList.toggle('is-lost', lost || plan || !!st.note || oldWords() && !on);
      if (lost) w = (root.navigator.onLine === false ? 'You are offline.' : 'Our server does not answer right now.') + ' This is how it stood at ' + clock(seen) + '.'; else if (plan) w = 'Your plan has ended. Autopilot needs a plan. '; else w = st.note || (oldWords() && !on ? 'The words of your permission have changed, so we need your OK again.' : on && dry() ? out_of() + '. We never charge you for more.' : on ? (ONE ? upTo() : 'It works for you, even with this page closed.') : ONE ? 'It is off and sends nothing. Your settings are kept.' : 'Nothing new is sent while it is paused.');
      if (sub.firstChild ? sub.firstChild.data !== w : true) { sub.replaceChildren(w); if (plan) { var a_ = el('a', '', 'See plans'); a_.href = '#plan'; sub.append(a_); } }
      var open_ = list(log && log.yours).filter(function (j) { return !gone[j.id] && j.reason !== 'unsure'; }), ask_ = sub.querySelector('.au-top1'), need_ = Math.max(waiting().length, open_.length), say_ = need_ ? (need_ === 1 ? '1 job needs you' : n(need_) + ' jobs need you') : '';      // what waits for the person stands on top, one press away
      if (ask_ && (!say_ || ask_.textContent !== say_)) { ask_.remove(); ask_ = null; } if (say_ && !ask_) { ask_ = el('a', 'au-top1', say_); sub.append(ask_); } if (ask_) ask_.href = open_.length && open_.length === need_ ? '#autopilot/do/' + open_[0].id : '#jobs';
      if (!swi.firstChild) { var b = button('au-pw', null, flip); b.id = 'auSwitch'; b.setAttribute('role', 'switch'); b.setAttribute('aria-label', 'Autopilot'); add(b, el('span'), el('i')); swi.append(b); } var s = swi.firstChild; if (!busy) { s.disabled = false; s.setAttribute('aria-checked', on); s.firstChild.textContent = on ? 'On' : ONE ? 'Off' : 'Paused'; }
    }
    async function flip(x) {
      if (busy) return; var on = st.state === 'running'; if (!on && again()) { if (!ONE) return toAgree(); if (!(await ONE.ask())) return; try { await begin([]); } catch (e) { o.say('It is not on yet. ' + why(e), null, true); } return; } busy = true; pressed(); x.setAttribute('aria-disabled', 'true'); x.firstChild.textContent = on ? ONE ? 'Turning off' : 'Pausing' : 'Turning on';
      try { var a = await sure(on ? A.pause() : A.resume()); pressed(); st.state = on ? 'paused' : 'running'; st.note = ''; stuck = ''; seen = Date.now(); lost = false; try { root.localStorage.setItem('atsAutopilot', (o.me || '') + '|' + st.state); } catch (e) {} live.textContent = on ? (ONE ? 'Autopilot is off. Nothing new is sent.' : 'Paused. Nothing new is sent.') : 'Autopilot is on.'; if (a.sending) o.say((ONE ? 'Off' : 'Paused') + '. One was already going out: ' + a.sending.title + ', ' + a.sending.company + '.'); }
      catch (e) { pressed(); if (e.reason === 'agree') { st.agree = true; } else stuck = e.reason === 'plan' ? 'plan' : ''; if (e.reason !== 'agree') o.say((on ? (ONE ? 'It is still on. ' : 'It is not paused yet. ') : 'It is not on yet. ') + why(e), null, true); }
      busy = false; x.removeAttribute('aria-disabled'); if (at === 'home') { paint(); if (st.agree === true && !on) toAgree(); }
    }
    // the live stage: one shape at every moment, the ring and four steps on the left, today on the right. A job goes out: its real steps. None does: the last one that was sent (or the next one). Every number is the server's; without one there is none
    var STEP = { opening: ['Opening their form', 'Opened their form'], answers: ['Filling in your answers', 'Filled in your answers'], resume: ['Adding your resume', 'Added your resume'], sending: ['Sending it', 'Sent, their page confirmed it'] };
    function stepOf(c) {      // as assets/apply.js reads it: with the permission on file the resume goes in before the answers
      if (!c) return null; var order = c.consent ? ['opening', 'resume', 'answers', 'sending'] : ['opening', 'answers', 'resume', 'sending'], at_ = -1, s = c.step;
      if (c.state === 'working') at_ = s === 'fill' ? 1 : s === 'attach' ? 2 : 0; else if (c.state === 'sending') at_ = s === 'attach' || s === 'fill' ? 2 : s === 'open' ? 0 : 3; else if (c.state === 'checking') at_ = 3; else if (c.state !== 'queued') return null; return { order: order, at: at_ };
    }
    var GLASS = '<svg viewBox="0 0 24 24" class="au-pz is-look" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg>', HOLD = '<svg viewBox="0 0 24 24" class="au-pz" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
    function paintLive() {
      var on = st.state === 'running', t = st.today || {}, go_ = on && run || null, done = on && full_() && !go_, lim = limit(), t0 = day0(Date.now()), has = num(t.sent), all_ = list(log && log.sent).filter(function (j) { return j.state === 'sent'; }).sort(function (a, b) { return a.at - b.at; }), sent = all_.filter(function (j) { return j.at >= (has ? t0 - 864e5 : t0); }).slice(-Math.max(3, lim)), s = go_ && stepOf(go_.card); if (has) sent = t.sent ? sent.slice(-t.sent) : [];      // our server's day is not always the day here: the rows are the ones its number counts
      var last = go_ ? null : all_[all_.length - 1] || null, next = go_ || last ? null : list(log && log.asks).filter(function (j) { return j.yes; })[0] || null, who = go_ || last || next, kind = go_ ? 'run' : !on ? 'off' : done ? 'done' : 'idle', b = box.live, was = b.dataset.kind, left_ = has && lim ? lim - t.sent - (go_ ? 1 : 0) : 0;
      var key = JSON.stringify([kind, sent.map(function (x) { return [x.id, moment(x.at)]; }), go_ && [go_.id, s, go_.title, go_.card && go_.card.pct], last && [last.id, dayOf(last.at)], next && next.id, t, lim, dry()]); if (keys.live === key) return; keys.live = key; var first_ = !b.querySelector('.au-orb');
      if (first_) {      // built once: the ring stays the same ring, so it glides from step to step
        b.className = 'au-c-live au-live g-card'; b.style.minHeight = ''; b.innerHTML = '<div class="au-orb"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="88"/><circle class="au-pr" cx="100" cy="100" r="88" pathLength="100"/></svg><div class="au-in9"></div></div><div class="au-now9"></div><div class="au-day9"></div>';
      }
      var orb = b.children[0], in_ = orb.lastChild, now = b.children[1], day = b.children[2], face = kind === 'off' ? HOLD : kind === 'done' ? CK : who ? root.ATSTile.letter(who.company) : GLASS; orb.className = 'au-orb is-' + kind + (kind === 'off' || kind === 'idle' && !last ? ' is-none' : '');
      orb.style.setProperty('--p', kind === 'run' ? s ? Math.max(0, s.at) * 25 + 8 : 0 : kind === 'done' || kind === 'idle' && last ? 100 : 0); if (in_.dataset.face !== face) { in_.dataset.face = face; if (face.charAt(0) === '<') in_.innerHTML = face; else in_.replaceChildren(el('span', 'au-lgb', face)); }
      (first_ ? function (n_, f) { f(); } : height)(b, function () { b.dataset.kind = kind;      // inside: the height it glides from is the one that was seen
        var h = el('h2', ''), p = el('p', 'au-s'), card = go_ && go_.card || {}, ol = el('ol'), o4 = s || { order: ['opening', 'resume', 'answers', 'sending'], at: last ? 4 : -1 }, sl = el('div', 'au-sl');
        now.replaceChildren(add(el('p', 'au-dot' + (kind === 'run' || kind === 'done' ? '' : ' is-off')), el('i'), el('span', '', { run: s && s.at < 0 ? 'Next in line' : 'Applying now', off: ONE ? 'Off' : 'Paused', done: 'Done for today', idle: 'Waiting for the next one' }[!go_ && kind !== 'off' && dry() ? 'dry' : kind] || 'Paused until ' + new Date(st.month.again).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }))), h, p);
        if (go_) { h.textContent = go_.title; p.textContent = [go_.company, card.place, card.pay, num(pct_(card, go_)) ? Math.round(pct_(card, go_)) + '% match' : ''].filter(Boolean).join(', '); }
        else if (kind === 'off') { h.textContent = 'Nothing goes out'; p.textContent = 'Your rules and answers are kept. Turn it on when you want.'; }
        else if (!has) { h.textContent = 'No number for today yet'; p.textContent = 'Autopilot looks for new jobs every day.'; }
        else { h.textContent = t.sent ? many(t.sent, 'application') + ' sent today' : 'Nothing sent yet today'; p.textContent = dry() ? 'Nothing goes out without a resume tailored to the job.' : kind === 'done' ? 'It looks for new jobs again tomorrow.' : 'Autopilot looks for new jobs every day.'; }
        if (!go_) now.append(el('p', 'au-last', last ? 'Last one: ' + last.title + ', ' + last.company + (dayOf(last.at) === 'Today' ? '' : ', ' + dayOf(last.at).replace('Yesterday', 'yesterday')) : next ? 'Next one: ' + next.title + ', ' + next.company : 'How each one goes'));
        if (say4()) now.append(el('p', 'au-today', say4() + (lim && !ONE ? '. At most ' + n(lim) + ' a day' : '')));
        if (!go_ || s) { o4.order.forEach(function (k, i) { var ok = i < o4.at, li = el('li', ok ? 'is-ok' : i === o4.at ? 'is-at' : ''); li.append(ok ? svg(CK) : el('i'), STEP[k][ok ? 1 : 0]); ol.append(li); }); now.append(ol); }
        var row_ = function (j, when_, is) { return add(el('div', is ? '' : 'is-at'), tile(j.company), add(el('span'), el('b', '', j.title), el('small', '', ONE ? j.company + ', ' + when_.replace(/^(Just|Now)/, function (x) { return x.toLowerCase(); }) : when_)), is ? svg(CK) : (function () { var d = el('em', 'au-dots'); add(d, el('i'), el('i'), el('i')); d.setAttribute('aria-hidden', 'true'); return d; })()); };
        sent.forEach(function (j) { sl.append(row_(j, moment(j.at), true)); }); if (go_) sl.append(row_(go_, 'Now', false)); if (left_ > 0 && !dry() && (sent.length || go_) && (!ONE || st.state === 'running')) sl.append(el('div', 'au-mt', n(left_) + ' more can go out today')); else if (!sl.childNodes.length) sl.append(el('div', 'au-mt', 'Each one shows up here when it is sent.')); day.replaceChildren(el('p', '', 'Today'), sl); if (lim && !ONE) day.append(el('p', 'au-s', 'At most ' + n(lim) + ' a day. You choose the number.'));
      }); tall(b.offsetHeight);
    }

    // ================================================================ one tap: jobs that fit and wait for a yes, one card at a time
    // the match of the job that goes out: from our server, else as Jobs shows it
    function pct_(c, g) { if (num(c.pct)) return c.pct; var l = o.jobs && o.jobs() || {}, j = (l.known || l.send || []).filter(function (x) { return x.title === g.title && x.company === g.company; })[0]; return j ? j.pct : null; }
    function ring(p) { if (typeof p !== 'number') return null; var x = el('span', 'au-ring', Math.round(p) + '%'); x.style.setProperty('--p', p); x.setAttribute('aria-label', Math.round(p) + '% match'); x.setAttribute('role', 'img'); return x; }
    function kindOf(h) { return /^full/i.test(h || '') ? 'Full-time' : /^part/i.test(h || '') ? 'Part-time' : h || ''; }
    function paintAsks() {
      var asks = list(log && log.asks), open = asks.filter(function (j) { return !j.yes; }), yes = asks.length - open.length, on = st.state === 'running', wait_ = waiting().filter(function (z) { return z.title; }); put('asks', [open, yes, on, on && full_(), limit(), wait_], function () {
        // nothing to say yes to, and something else of theirs is open: it stands here as it does on Applications, with the same number
        if (!open.length && wait_.length) return [add(el('h2', '', 'Needs you'), el('span', 'au-n', n(wait_.length))), el('p', 'au-s', wait_.length === 1 ? 'The same one as on Applications.' : 'The same ones as on Applications.'), wait_.slice(0, 4).reduce(function (u, z) { var a = el('a', 'au-nd'); a.href = z.href || '#jobs'; u.append(add(el('li'), add(a, tile(z.company || z.title), add(el('span'), el('b', '', z.title), el('span', 'au-s', [z.company, z.say].filter(Boolean).join('. ')))))); return u; }, el('ul', 'au-nds')), wait_.length > 4 ? (function () { var a = el('a', 'au-nd', 'See all on Applications'); a.href = '#jobs'; return a; })() : null];
        var h = el('h2', '', 'Waiting for your OK'); if (open.length) h.append(el('span', 'au-n', n(open.length)));
        if (!open.length) return [h, add(el('div', 'au-none'), svg(CK), el('b', '', yes || had.asks ? 'All answered' : 'Nothing waits for you'), el('span', 'au-s', yes ? n(yes) + (yes === 1 ? ' goes out ' : ' go out ') + (!on ? 'when you turn it on' : full_() ? 'tomorrow' : 'next') + (limit() ? ', within your ' + limit() + '.' : '.') : 'We ask again when something needs you.'))];
        had.asks = true; var j = open[0], SAY = { pay: 'the pay', hours: 'the hours', shift: 'the shift' }, left = list(j.unsaid).map(function (k) { return SAY[k]; }).filter(Boolean), w = j.why || (left.length ? 'They do not say ' + and(left) + '.' : ''), name = j.title + ', ' + j.company, fx = el('div', 'au-fx'), top_ = el('div', 'au-top9' + (had.id && had.id !== j.id ? ' is-next' : '')), y_ = button('g-btn g-btn--main', 'Send it', function (b) { reply(b, [j.id], true, j); }), no = button('g-btn', 'No', function (b) { reply(b, [j.id], false, j); }); y_.dataset.key = 'yes'; no.dataset.key = 'no'; y_.setAttribute('aria-label', 'Send it: ' + name); no.setAttribute('aria-label', 'No: ' + name);
        [paid(j), j.remote ? '' : away(j), kindOf(j.hours)].filter(Boolean).forEach(function (x) { fx.append(el('span', '', x)); });
        had.id = j.id; add(top_, add(el('div', 'au-t9'), tile(j.company, 'is-xl'), add(el('div'), el('h3', '', j.title), el('span', 'au-s', [j.company, j.remote ? 'From home' : j.place].filter(Boolean).join(', '))), ring(j.pct)), fx, w ? el('p', 'au-why9', w) : null, add(el('div', 'au-yn'), y_, no)); if (!on) y_.disabled = true;
        var all_ = open.length > 1 ? quiet_('Send all ' + n(open.length), function (b) { reply(b, open.map(function (z) { return z.id; }), true, null); }) : null; if (all_ && !on) all_.disabled = true; return [h, el('p', 'au-s', !on ? 'They fit. Nothing goes out while Autopilot is ' + (ONE ? 'off.' : 'paused.') : full_() ? 'You reached your ' + limit() + ' for today. What you tap now goes out on the next day.' : 'These fit your rules, but we want your OK first.'), top_, all_];
      }); var w_ = root.innerWidth; if (keepTall.w !== w_) { keepTall.w = w_; keepTall.h = 0; box.asks.style.minHeight = ''; } if (open.length) { keepTall.h = Math.max(keepTall.h, box.asks.querySelector('.au-top9') ? inner(box.asks) : 0); box.asks.style.minHeight = keepTall.h + 'px'; } else if (had.asks && keepTall.h) box.asks.style.minHeight = keepTall.h + 'px';      // the card keeps its height while they answer one by one, so nothing below moves under the finger
    }
    var keepTall = { w: 0, h: 0 }; function inner(x) { var c = getComputedStyle(x), a = x.firstElementChild.getBoundingClientRect(), z = x.lastElementChild; return Math.ceil(z.getBoundingClientRect().bottom + parseFloat(getComputedStyle(z).marginBottom) - a.top + parseFloat(c.paddingTop) + parseFloat(c.paddingBottom)); }      // what its content needs, not what the card beside it gives it
    async function reply(b, ids, yes, j) {
      var card = box.asks, top_ = card.querySelector('.au-top9'), all_ = card.querySelectorAll('button'); if (reply.on) return; reply.on = true; lent.asks = document.activeElement === b ? keyOf(b) : ''; [].forEach.call(all_, function (x) { x.disabled = true; }); pressed();
      try {
        await sure(yes ? A.yes(ids) : A.no(ids)); pressed(); if (!calmly.matches && top_ && top_.animate) { top_.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(' + (yes ? 70 : -70) + 'px) rotate(' + (yes ? 5 : -5) + 'deg)', opacity: 0 }], { duration: 280, easing: 'cubic-bezier(.22,.9,.3,1)', fill: 'forwards' }); await new Promise(function (y_) { setTimeout(y_, 150); }); }
        if (yes) list(log && log.asks).forEach(function (x) { if (ids.indexOf(x.id) >= 0) x.yes = true; }); else if (log) log.asks = list(log.asks).filter(function (x) { return ids.indexOf(x.id) < 0; });
        var late = st.state === 'running' && full_() ? 'tomorrow' : 'next', w = !yes ? 'Skipped ' + j.title + '. We leave it out.' : j ? j.title + ' goes out ' + late + '.' : n(ids.length) + ' go out ' + late + '.'; if (at === 'home') paint(); o.say(w); live.textContent = w; if (ONE && yes && st.state === 'running') setTimeout(function () { if (at === 'home') running(true); }, 700);      // what they said yes to is seen going out
      } catch (e) { [].forEach.call(all_, function (x) { x.disabled = false; }); if (lent.asks) b.focus({ preventScroll: true }); lent.asks = ''; o.say(e.reason === 'gone' ? 'That job is not open any more.' : why(e), null, true); if (e.reason === 'gone') running(true); } reply.on = false;
    }

    // ================================================================ the activity: what it sent, what needs the person, what it skipped. The newest 5; the older ones open in their own box, so the page never grows
    var flt = 'all', wide_ = false, drawn_ = 60;
    function dayOf(ms) { var d = Math.round((day0(Date.now()) - day0(ms)) / 86400000); return !ms ? 'Earlier' : d === 0 ? 'Today' : d === 1 ? 'Yesterday' : new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
    function rows_() {
      var out_ = []; list(log && log.sent).forEach(function (j) { out_.push(j.state === 'sent' ? { k: 'sent', j: j, say: j.proof ? 'Their page said: "' + j.proof + '"' : 'Their page confirmed it.' } : { k: 'you', unsure: 1, j: j }); });
      list(log && log.yours).forEach(function (j) { if (!gone[j.id]) out_.push({ k: 'you', unsure: j.reason === 'unsure', j: j, say: j.say || 'This one needs you.' }); }); list(log && log.skipped).forEach(function (j) { out_.push({ k: 'skip', j: j, say: 'Skipped. ' + (j.say || 'We did not send it.') }); });
      out_.forEach(function (x) { if (x.unsure) x.say = 'Not confirmed. Their page showed no answer. Look for an email from them. We will not send it again.'; }); return out_.sort(function (a, b) { return (b.j.at || 0) - (a.j.at || 0); });
    }
    function ready_() { return list(log && log.yours).filter(function (j) { return j.need && !gone[j.id] && j.reason !== 'unsure'; }).sort(function (a, b) { return (a.can === 'open') - (b.can === 'open') || (a.secs || 1e6) - (b.secs || 1e6); }); }      // the least work first, their own pages last
    function paintLog() {
      var all_ = rows_(), hit = all_.filter(function (x) { return flt === 'all' || x.k === flt; }), first_ = flt === 'you' ? ready_() : []; if (first_.length) hit = first_.map(function (j) { return hit.filter(function (x) { return x.j === j; })[0]; }).concat(hit.filter(function (x) { return first_.indexOf(x.j) < 0; }));
      var more = !!(log && log.more), old = hit.length - FIRST, open = wide_ && old > 0, show = open ? hit.slice(0, drawn_) : hit.slice(0, FIRST), was = box.log && box.log.querySelector('.au-lb'), top_ = was ? was.scrollTop : 0;
      put('log', [flt, open, more, hit.length, all_.length, show.map(function (x) { return [id9(x.j), x.k, x.say, x.j.need, x.j.copy, x.j.secs, dayOf(x.j.at)]; }), new Date().getDate()], function () {
        var chips = el('div', 'au-chips'), lb = el('div', 'au-lb' + (open ? ' is-open' : '')), tl = el('div', 'au-tl'), day = ''; if (open) { lb.tabIndex = 0; lb.setAttribute('role', 'region'); lb.setAttribute('aria-label', 'All activity'); }
        [['all', 'All'], ['sent', 'Sent'], ['you', ONE ? 'Left to you' : 'Needs you'], ['skip', 'Skipped']].forEach(function (x) { var c = all_.filter(function (z) { return x[0] === 'all' || z.k === x[0]; }).length; if (ONE && x[0] === 'you' && !c && flt !== 'you') return; var b = button('au-chip', null, function () { flt = x[0]; drawn_ = 60; var s = box.log.querySelector('.au-lb'); if (s) s.scrollTop = 0; paintLog(); s = box.log.querySelector('.au-lb'); if (s) s.scrollTop = 0; }); b.append(el('span', '', x[1] + ' ' + n(c) + (more ? '+' : ''))); b.setAttribute('aria-pressed', flt === x[0]); b.dataset.key = 'f' + x[0]; chips.append(b); });
        show.forEach(function (x, i) { var d = first_.length > 1 ? i < first_.length ? 'Quickest first' : 'Look for their email' : dayOf(x.j.at); if (first_.length > 1 && i >= first_.length && !x.unsure) d = 'On their page'; if (d !== day) tl.append(el('h3', '', day = d)); tl.append(line9(x)); }); if (!show.length) tl.append(el('p', 'au-s au-empty', flt === 'all' ? 'Nothing yet. Each one shows up here.' + (st.state === 'running' ? ' Autopilot looks again every day.' : '') : 'Nothing here yet.')); lb.append(tl);
        if (open) lb.addEventListener('scroll', function () { if (drawn_ < hit.length && lb.scrollTop + lb.clientHeight > lb.scrollHeight - 300) { drawn_ += 50; paintLog(); } }, { passive: true });
        var b = null; if (old > 0) { b = button('au-lm', null, function () { wide_ = !wide_; drawn_ = 60; paintLog(); }); b.setAttribute('aria-expanded', open); b.dataset.key = 'older'; add(b, el('span', '', open ? 'Show less' : 'Show ' + n(old) + (more ? '+' : '') + ' older')); b.insertAdjacentHTML('beforeend', DOWN); }
        var all9 = first_.length > 1 ? add(el('div', 'au-doall'), el('span', 'au-s', 'Each one needs one thing from you. We do the rest.'), button('g-btn g-btn--main', 'Do them all', function () { all = first_.map(function (j) { return j.id; }); go('do/' + encodeURIComponent(first_[0].id)); })) : null;
        return [add(el('div', 'au-lh'), el('h2', '', 'Activity'), chips), all9, lb, b];
      }); var lb_ = box.log && box.log.querySelector('.au-lb'); if (lb_ && open && top_) lb_.scrollTop = top_;
    }
    function line9(x) {
      var j = x.j, d = el('div', 'is-' + (x.unsure ? 'you' : x.k)), i = el('i'), w = el('span', 'au-wh'), name = j.title + ', ' + j.company, act = null, s = el('span', 'au-s', x.say), url = link(j.url); i.setAttribute('aria-hidden', 'true'); if (x.k === 'sent') i.innerHTML = CK; else if (x.k === 'you') i.textContent = '!';
      add(w, el('b', '', j.title), ', ' + j.company, s);
      if (x.k === 'sent' || x.unsure) { if (j.copy) act = quiet_(x.unsure ? 'What we filled in' : 'See proof', function (b) { full(b, j); }, (x.unsure ? 'What we filled in: ' : 'See proof: ') + name); }
      else if (x.k === 'you') {
        if (j.need) { if (flt === 'you') { s.append(' ' + (j.need.kind === 'person' ? 'Tick one box' : need(j.need)) + (j.secs ? ', ' + time(j.secs) : '') + '. '); s.append(quiet_('Not interested', function () { drop(j); }, 'Not interested: ' + name)); } act = button('g-btn', { question: 'Answer it', tick: 'Read it', sign: 'Sign it', code: 'Enter the code', person: 'Open it', account: 'Finish it', company: 'Finish it' }[j.need.kind] || 'Look at it', function () { all = []; go('do/' + encodeURIComponent(j.id)); }); }
        else if (j.can === 'answer') act = button('g-btn', 'Answer it', function () { came = 0; root.location.hash = '#apply/' + encodeURIComponent(j.id); }); else if (url) { act = el('a', 'g-btn', 'Open their page'); act.href = url; act.target = '_blank'; act.rel = 'noopener noreferrer'; }      // a server without the handoff: the card in Apply, or the company's page
        if (act) { act.setAttribute('aria-label', act.textContent + ': ' + name); act.dataset.key = 'you' + j.id; }
      }
      return add(d, i, el('span', 'au-tm', j.at ? moment(j.at) : ''), w, act);
    }
    // ================================================================ 5. the handoff: we did the rest, the person does the one thing left
    function drop(j, then) {      // off the list at once; the server hears it when nobody took it back
      gone[j.id] = setTimeout(async function () { try { await sure(A.drop(j.id)); } catch (e) { delete gone[j.id]; o.say('It is still on the list. ' + why(e), null, true); if (at === 'home') paint(); } }, 6000);
      o.say(j.title + ' is off the list.', [['Undo', function () { clearTimeout(gone[j.id]); delete gone[j.id]; if (at === 'home') paint(); }]]); if (then) then(); else paint();
    }
    function id_() { return decodeURIComponent(at.slice(3)); }
    function leave(words) { all = []; log = null; older = null; held = false; came = 0; if (board) root.history.back(); else root.location.replace('#autopilot'); if (words) o.say(words); }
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
      var L = job.line; frame(W[0], [el('p', 'au-sub', W[1] + (L && L.at ? ' ' + when(L.at) + '.' : '')), L && L.copy ? button('jf-second au-file', 'See what we sent', function (b) { full(b, L); }) : null], [button('submit-btn au-go is-plain', board ? 'Back to Applications' : 'Back to Autopilot', function () { leave(); })], { count: top(), say: job.title + ', ' + job.company }); live.textContent = W[0];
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
    // the one yes is taken back in Settings: then Autopilot has none either
    if (ONE) ONE.stop = async function () { if (!st || !st.agreed) return; await sure(A.withdraw()); take(await sure(A.get())); came = 0; ticked = false; jobs_ = null; };
    function end(b) {
      var d = el('dialog', 'ap__dlg au-dlg'), t_ = el('h2', '', 'Take back your permission?'), yes = button('jf-second', 'Yes, take it back', async function (x) {
        x.disabled = true; try { var a = await sure(A.withdraw()); if (ONE) ONE.at(0); take(await sure(A.get())); d.close(); came = 0; o.say('Autopilot is off.' + (a.sending ? ' One was already going out: ' + a.sending.title + ', ' + a.sending.company + '.' : '')); home(); } catch (e) { x.disabled = false; o.say('Not taken back yet. ' + why(e), null, true); d.close(); }
      }); d.setAttribute('aria-label', t_.textContent); add(d, t_, el('p', '', (ONE ? 'Autopilot stops and sends nothing more, and Apply asks you again before the next application. What' : 'Autopilot stops and sends nothing more. What') + ' was already sent stays with the companies.'), add(el('div', 'jf-acts'), button('submit-btn', 'Keep it', function () { d.close(); }), yes)); d.addEventListener('close', function () { d.remove(); if (b.isConnected) b.focus(); }); document.body.append(d); d.showModal();
    }
    async function full(b, j) {      // the full copy: every answer and file, and the company's page when we have its picture
      b.disabled = true; var words = b.textContent; b.textContent = 'Opening'; var d = el('dialog', 'ap__dlg au-dlg'), h = el('h2', '', j.title + ', ' + j.company), x = button('jf-second', 'Close', function () { d.close(); }), pic = ''; d.setAttribute('aria-label', 'What we sent: ' + j.title); add(d, add(el('header'), h, x));
      try {
        var c = await o.calls.copy(j.id); if (!c || !Array.isArray(c.answers)) throw new Error('server'); var dl = el('dl', 'ap__sent'); c.answers.concat(list(c.files).map(function (f) { return ['File', typeof f === 'string' ? f : f.name || '']; }).filter(function (f) { return !ONE || !c.answers.some(function (q) { return q[1] === f[1]; }); })).forEach(function (q) { dl.append(add(el('div'), el('dt', '', q[0]), el('dd', q[1] ? '' : 'is-empty', q[1] || 'Left empty'))); }); add(d, el('p', 'au-say', ONE ? 'Sent ' + when(c.at || j.at).replace(/^(Today|Yesterday)/, function (x) { return x.toLowerCase(); }) + '.' + (j.proof ? ' Their page said: \u201c' + j.proof + '\u201d' : '') : 'Sent ' + when(c.at || j.at)), dl);
        if (j.picture) try { pic = URL.createObjectURL(await o.calls.picture(j.id)); var i = el('img', 'ap-pic'); i.alt = 'The company\u2019s page after we sent it'; i.src = pic; add(d, el('h3', '', 'Their page'), i); } catch (e) {}
        d.addEventListener('close', function () { d.remove(); if (pic) URL.revokeObjectURL(pic); if (b.isConnected) b.focus({ preventScroll: true }); }); document.body.append(d); d.showModal();
      } catch (e) { o.say('It did not open. Try again.', null, true); }
      b.disabled = false; b.textContent = words;
    }

    // ================================================================ the way in: one row over the list in Jobs for you
    async function row() {
      if (!st) try { take(await sure(A.get())); } catch (e) { return; }
      said(); var s = st.state, b = button(s === 'new' ? 'g-btn g-btn--main' : 'g-btn', s === 'new' ? 'Set it up' : 'Open', function () { go(''); }); b.setAttribute('aria-label', (s === 'new' ? 'Set up' : 'Open') + ' Autopilot');
      o.row.className = 'au-row g-card'; o.row.hidden = false; o.row.replaceChildren(add(el('div'), el('b', '', s === 'new' ? 'Autopilot' : s === 'running' ? 'Autopilot is on' : 'Autopilot is paused'), el('p', '', s === 'new' ? 'Tell us once what you want. We apply where automatic sending is allowed. Many jobs still need you.' : say4())), b);
    }
    // one line under the title of Applications: on or paused, and the way here
    function said() { if (!o.line || !st) return; var s = st.state, a = el('a', '', s === 'new' ? 'Set it up' : 'Open'), t = s === 'new' ? 'Autopilot can apply for you.' : (s === 'running' ? 'Autopilot is on. ' : 'Autopilot is paused. ') + (st.today && num(st.today.sent) ? n(st.today.sent) + ' sent today.' : ''); a.href = '#autopilot'; a.setAttribute('aria-label', a.textContent + ' Autopilot'); if (o.line.dataset.said === t) return; o.line.dataset.said = t; o.line.replaceChildren(t + ' ', a); }
    root.addEventListener('hashchange', route); root.addEventListener('offline', function () { if (at === 'home' && log && st) { lost = true; pressed(); if (!busy) paint(true); } }); root.addEventListener('online', function () { if (at === 'home' && log) running(true); else if (at && again_) again_(); }); document.addEventListener('visibilitychange', function () { if (!document.hidden && at === 'home' && st && st.state !== 'new') running(true); });
    var first_row = row(); route(); if (o.quiet) o.quiet(function () { first_row.then(ahead); });
    return { row: row };
  }
  root.ATSAutopilotPage = { mount: mount, need: need, time: time };
})(window);

