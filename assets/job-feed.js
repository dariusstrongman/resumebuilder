/* assets/job-feed.js (12-30): the "Jobs for you" tab of the dashboard. What the person looks for, the open jobs that fit, and one job with what is
 * on their resume and what is not. The server (api.atshack.com/job-feed, server/job-feed) decides who sees it and what a plan may see; this file only draws its answers.
 *
 * var feed = ATSJobFeed.mount(o)    o = { host, ask(body) -> Promise of the server's answer, on(yes, total), resumes() -> rows, nameOf(r), text(id) -> Promise,
 *   store: the person's jobs (assets/jobs.js) or null, tailor({ job, posting, resume }), plan(), say(text, actions),
 *   price() -> ' for $1', ', 1 credit' or '',   offer() -> { kind: 'pro' | 'pack' | 'one', left, pack: '$5' } or null when the plan did not load,
 *   apply() -> assets/apply.js or null,   applySoon() -> true while it is still being fetched,   launched() -> true once applying is open to every Pro member }
 * The look: assets/glide.css (g-*), the page's own names are jf-*.
 * feed.show(id)   the tab was opened; id: one job (phone)      feed.stale()   the resumes changed: ask again when it is next shown
 *
 * "About this job" shows a short start of the posting's own words: `about` from the server ({ start, duties }), or, while a server does not send it, the same cut from its answer to `needs` by read() below. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PRO = 'Go Pro, $15 a month', PHONE = '(max-width:900px)', WRONG = {
    title: 'Type the job title you want, like "store manager".', titles: 'We look for up to 6 kinds of work. Take one out first.', long: 'Keep each job title under 60 letters.', nowhere: 'Type your city and state, or a ZIP code. For jobs from home, pick "Only remote jobs" below.', place: 'We could not find that place. Type a U.S. city and state, like "Dallas, TX", or a ZIP code.', pay: 'Type the pay as a number, or leave it empty.' };
  var FAILED = { gone: 'This job is no longer listed.', limit: 'This job is not one of your free jobs today.' }, GO = 'g-btn g-btn--go';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + (x === 1 ? one : one + 's'); }
  function money(v, unit) { return '$' + (unit === 'hour' && v % 1 ? v.toFixed(2) : n(Math.round(v))); }
  function pay(j) {
    if (!j.pay_unit || !(j.pay_min || j.pay_max)) return '';
    var a = j.pay_min, b = j.pay_max, u = j.pay_unit;
    return (a && b && a !== b ? money(a, u) + ' to ' + money(b, u) : a && !b ? 'From ' + money(a, u) : (b && !a ? 'Up to ' : '') + money(b || a, u)) + (u === 'year' ? ' a year' : u === 'hour' ? ' an hour' : ' a ' + u);
  }
  function ago(v) {
    var p = v.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), t = new Date(), days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 86400000);
    return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 30 ? days + ' days ago' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function posted(v) { var a = v && ago(v); return !a ? 'Date not given' : 'Posted ' + (/^[TY]/.test(a) ? a.toLowerCase() : a); }
  // the company's first letter on a colour of its own (assets/tile.js, the same on every page)
  function tile(name) { var e = el('span', 'g-tile jf-tile', root.ATSTile.letter(name) || '?'); e.style.background = root.ATSTile.colour(name); e.setAttribute('aria-hidden', 'true'); return e; }
  function where(j) { return j.remote ? 'Remote' + (j.place ? ' (' + j.place + ')' : '') : j.place || ''; }
  // near + remote = all, over the whole search. Null: the server does not say it yet, or there is only one side to look at
  function sides(l) { var c = l.counts, f = function (x) { return typeof x === 'number' && x > 0; }; return c && f(c.near) && f(c.remote) && f(c.all) && l.prefs.remote !== 'no' && l.prefs.remote !== 'only' ? c : null; }
  function link(v) { try { var u = new URL(v); return u.protocol === 'https:' ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }

  // ================================================================ the posting's own words: plain lines out of whatever the employer wrote
  var TAGS = /<\/?(p|div|br|ul|ol|li|h[1-6]|b|strong|em|i|span|a|table|tr|td|section|script|style|img|iframe|svg)\b[^>]*>/i, BLOCKS = 'p,div,ul,ol,li,h1,h2,h3,h4,h5,h6,tr,section,article,table,blockquote', HEAD = '\u0001';
  var DUTY = /\b(responsibilit|duties|what (you|you['\u2019]ll|you will|you['\u2019]ll be) (will )?(do|be doing|doing)|your role|the role|day[- ]to[- ]day|in this role|essential functions|job functions|how you.{0,12}(help|impact|contribute))/i,
    ASKS = /\b(require|qualif|must have|need to have|what you.{0,10}(need|bring|have)|skills|experience|education|nice to have|preferred|who you are|about you)/i, REST = /\b(benefit|perks|we offer|what you.{0,10}get|compensation|salary|pay range|equal|diversity|eeo|accommodat|privacy|how to apply|disclaimer|notice)\b/i;
  function inert(html) { return new DOMParser().parseFromString(html, 'text/html'); }      // a page that is never shown: nothing in it runs or loads
  function plain(raw) {
    var t = String(raw || '').slice(0, 80000), d; if (/&lt;\/?(p|div|ul|li|br|h[1-6]|strong|span)\b/i.test(t)) t = inert(t).documentElement.textContent;      // some send the HTML itself as text
    if (TAGS.test(t)) {
      d = inert(t); d.querySelectorAll('script,style,template,noscript,iframe,object,svg,title').forEach(function (x) { x.remove(); }); d.querySelectorAll('br').forEach(function (x) { x.replaceWith('\n'); });
      d.querySelectorAll('li').forEach(function (x) { x.prepend('\n- '); }); d.querySelectorAll('h1,h2,h3,h4,h5,h6').forEach(function (x) { x.prepend('\n' + HEAD); }); d.querySelectorAll(BLOCKS).forEach(function (x) { x.before('\n'); x.after('\n'); }); t = d.body.textContent;
    } else if (/&(#x?[\da-f]+|[a-z]{2,8});/i.test(t) && t.indexOf('<') < 0) t = inert(t).body.textContent;
    return t.replace(/\r\n?/g, '\n').replace(/[\u0000\u0002-\u0008\u000B-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '').replace(/[^\S\n]+/g, ' ');
  }
  // what a person has to have, by its words: used where no heading says so
  var MUST = /^(?:[-*\u2022]\s*)?(?:must|requires?|required|minimum|at least|applicants? must|candidates? must|you must|\d+\+? years?)\b|\b(?:years? of (?:\w+ ){0,3}experience|diploma|degree|ged|licen[sc]e|certifi(?:ed|cation)|proficien\w+|ability to)\b/i,
    LEGAL = /equal (?:opportunity|employment)|e-?verify|reasonable accommodation|without regard to|background check|drug[- ](?:free|screen|test)|privacy (?:policy|notice)|third[- ]party (?:agenc|recruit)/i, SHORT_ = /(?:^|[\s(.])(?:mr|mrs|ms|dr|st|jr|sr|inc|co|corp|ltd|vs|no|e\.g|i\.e|u\.s|a\.m|p\.m|approx|etc|[a-z])\.$/i;
  // the sentences of a paragraph, each as it was written
  function sentences(t) {
    var out = [], from = 0, re = /[.!?]+["'\u201D\u2019)]*\s+/g, m; while ((m = re.exec(t))) { var next = t.charAt(re.lastIndex), so_far = t.slice(from, m.index + 1); if (!/[\p{Lu}\d"'\u201C(]/u.test(next) || SHORT_.test(so_far) && !/\b[ap]\.m\.$/i.test(so_far)) continue; out.push(t.slice(from, re.lastIndex).trim()); from = re.lastIndex; }
    if (t.slice(from).trim()) out.push(t.slice(from).trim()); return out;
  }
  /** -> { start: words, duties: [up to 6], asks: true when they only list what they ask for, lines: [what is shown when there is no start and no duty], head }. Nothing is made up: what the posting does not say stays empty */
  function read(raw, job) {
    var all = [], part = '', name = low_(job && job.title || ''), title = low_((job && job.title || '') + ' at ' + (job && job.company || '')), text = plain(raw), caps = (text.match(/\p{Lu}/gu) || []).length, loud = caps > 60 && caps > 3 * (text.match(/\p{Ll}/gu) || []).length;      // loud: all of it in capitals, so capitals say nothing about a heading
    // one block without lines: a known heading with a colon, and a dot of a list, begin a line of their own
    text = text.replace(/[ \t]+[\u2022\u25AA\u25CF\u25E6\u2023]\s*(?=\S)/g, '\n\u2022 ').replace(/([.;:!?)])[ \t]+((?:job |key |main |essential |minimum |preferred |basic )?(?:responsibilities|duties|requirements|qualifications|benefits|job summary|job description|about (?:the (?:job|role|company|team)|us)|what you(?:'|\u2019)ll do|what you will do|what we offer|essential functions|schedule|compensation|skills)):[ \t]*/gi, '$1\n$2:\n').replace(/[ \t]+((?:(?:Job|Key|Main|Minimum|Preferred|Basic) )?(?:Responsibilities|Duties|Requirements|Qualifications|Benefits|REQUIREMENTS|QUALIFICATIONS|RESPONSIBILITIES|DUTIES|BENEFITS)):(?=\s|$)/g, '\n$1:\n').replace(/(^|\n)((?:job |key |main |essential |minimum |preferred )?(?:responsibilities|duties|requirements|qualifications|benefits|summary|job summary|job description|overview|what you will do)):[ \t]+(?=\S)/gi, '$1$2:\n');
    text.split('\n').forEach(function (l) {
      var bold = /^\s*(\*\*|__)(.+)\1:?\s*$/.exec(l), h = l.indexOf(HEAD) >= 0 || !!bold || /^\s*#{1,6} /.test(l), t = l.replace(/\u0001/g, '').replace(/^\s*#{1,6} /, '').replace(/\*\*|__/g, '').trim(), b = /^(?:[-*\u2022\u00B7\u25AA\u25E6\u25CF\u2023\u2013\u2014]|\d{1,2}[.)])\s*(?=\S)/.exec(t);
      if (!/[\p{L}\p{N}]/u.test(t) || all.length < 3 && (low_(t) === title || low_(t) === name || low_(t).indexOf(title + ' ') === 0 && t.length < title.length + 60 && !/[.!?]$/.test(t))) return;      // our server's own first line: the title, the company and the town
      if (b && !h && !/^[-\u2013\u2014]\d/.test(t)) return all.push({ k: 'item', t: t.slice(b[0].length) });
      var short = t.length <= 70 && !/[.!?,;]$/.test(t), few = t.split(' ').length; all.push({ k: t.length <= 120 && h || short && (/:$/.test(t) || !loud && t.length > 3 && t === t.toUpperCase() && /[A-Z]{3}/.test(t) || few <= 7 && /^\p{Lu}/u.test(t) && (DUTY.test(t) || /^(requirements?|qualifications?|benefits|skills|experience|education|about .+|overview|summary|(?:minimum|preferred|basic) (?:requirements|qualifications)|job (description|summary|details))$/i.test(t))) ? 'head' : 'text', t: t });
    });
    if (all.length > 600) all = all.slice(0, 600);
    var from = { '': [], duty: [], rest: [] }, duties = [], loose = [], asks = [], other = [], asked = 0;
    all.forEach(function (x) {
      if (x.k === 'head') { part = /^about (?:us|you)$/i.test(x.t) ? /you/i.test(x.t) ? 'asks' : '' : DUTY.test(x.t) ? 'duty' : REST.test(x.t) ? 'rest' : ASKS.test(x.t) ? 'asks' : ''; x.part = part; return; }
      if (LEGAL.test(x.t) && x.t.length < 700) return;
      if (part === 'asks') { asks.push(x); return; } if (part !== 'duty' && x.t.length < 200 && MUST.test(x.t)) { asked++; asks.push(x); return; }
      if (x.k === 'text' && x.t.length >= 50) from[part].push(x.t); else if (part === 'duty') (x.k === 'item' ? duties : loose).push(x.t); else if (part === '') other.push(x.t);
    });
    // 2 to 4 sentences, about 420 letters at most, all from one place: the start of the posting, else what the job is, else what they offer
    var start = '', n = 0, place = ['', 'duty', 'rest'].filter(function (k) { return from[k].length; })[0];
    if (place !== undefined && !(place === 'rest' && (duties.length || loose.length))) from[place].some(function (p, i) {
      if (i && (n > 1 || i > 2)) return true; return sentences(p).some(function (z) { if (LEGAL.test(z) || MUST.test(z) && z.length < 200 && (n || /^(?:must|applicants?|candidates?|minimum)/i.test(z))) return n > 1; if (n && start.length + z.length > 420) { n = 9; return true; } start += (start ? ' ' : '') + z; n++; return n > 3; });
    });
    start = brief(start, 420);
    var room = 900 - start.length; duties = (duties.length ? duties : loose.filter(function (t) { return t.length <= 160; }).concat(place === '' ? from.duty.filter(function (t) { return t.length <= 160; }) : [])).filter(function (t) { return start.indexOf(t) < 0; }).slice(0, 6).map(function (t) { return brief(t, 160); }).filter(function (t) { room -= t.length; return room >= 0; });
    if (start || duties.length) return { start: start, duties: duties, asks: false, lines: [], head: '' };
    var only = !other.length && asks.length > 0 || asks.length > other.length * 2, show = only ? asks.map(function (x) { return x.t; }) : other.concat(loose), h_ = only && all.filter(function (x) { return x.k === 'head' && x.part === 'asks'; })[0];
    if (!show.length) show = all.filter(function (x) { return x.k !== 'head' && !LEGAL.test(x.t); }).map(function (x) { return x.t; });
    return { start: '', duties: [], asks: only, lines: show.slice(0, 6).map(function (t) { return brief(t, 160); }), head: h_ ? h_.t.replace(/:$/, '') : '' };
  }
  // the server's own short text: plain words, checked here all the same, and never longer than agreed
  function sent(a) {
    if (!a || typeof a !== 'object') return null; var one = function (t) { return typeof t === 'string' ? plain(t).replace(/\u0001/g, '').replace(/\s+/g, ' ').trim() : ''; }, start = brief(one(a.start), 600), duties = (Array.isArray(a.duties) ? a.duties : []).map(one).filter(Boolean).slice(0, 6).map(function (t) { return brief(t, 200); });
    return start || duties.length ? { start: start, duties: duties, asks: false, lines: [], head: '' } : null;
  }
  function low_(t) { return String(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  // whole sentences as far as they fit; one long sentence ends at a word
  function brief(t, max) { if (t.length <= max) return t; var c = t.slice(0, max), m = /^[\s\S]*[.!?](?=\s)/.exec(c); return m && m[0].length > 60 ? m[0] : c.replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '\u2026'; }

  function mount(o) {
    var host = o.host, list = null, open = 0, jobs = {}, sort = 'best', adding = false, editing = false, turn = 0, seen = false, picked = {}, top = 0, wide = root.matchMedia(PHONE);
    var head = el('div', 'jf-head'), body = el('div', 'jf-body'), live = el('p', 'jf-live'); live.setAttribute('role', 'status');
    // a refresh starts with what was on the screen (assets/so-attrib.js put it back): it stays until the new list is here, with nothing to press meanwhile
    var was_ = host.querySelector('.jf-body .jf-job') && [host.querySelector('.jf-head'), host.querySelector('.jf-body')], kept_ = !!(was_ && was_[0]); if (kept_) { head.append.apply(head, was_[0].childNodes); body.append.apply(body, was_[1].childNodes); head.inert = body.inert = true; }
    host.replaceChildren(head, body, live); var want = {}, starting = {}, going = [];      // want: the switch, as they left it for this job. starting: Apply was pressed, our own row is being made. going: every application, as assets/apply.js told it last
    var phone = function () { return wide.matches; }, tells = { kind: true, shift: true };      // tells: which facts this server sends, so a waiting job keeps room for those only
    host.classList.add('jf');
    function single(yes) { host.classList.toggle('is-job', yes); document.documentElement.toggleAttribute('data-job', yes); }      // a phone shows one job alone, its main button in a bar at the bottom
    var KEEP = 'atsJobSide:' + (o.me || ''), side = 'all'; try { var kept = root.localStorage.getItem(KEEP); if (kept === 'near' || kept === 'remote') side = kept; } catch (e) {}      // All, Near you or Remote, as this person left it
    function query(page) { var q = { action: 'list', sort: sort }; if (side !== 'all') q.where = side; if (type !== null) q.type = type; if (page) q.page = page; return q; }
    var type = null;      // several kinds of work: which one is looked at, null for all of them
    function kinds(l) { return Array.isArray(l.types) && l.types.length > 1 ? l.types : null; }
    function kindOf(l) { var t = kinds(l); return t && t.some(function (x) { return x.key === l.type; }) ? l.type : null; }
    function sumOf(l) { var t = kinds(l); return t ? t.reduce(function (a, x) { return a + (x.counts && x.counts.all || 0); }, 0) : sides(l) ? l.counts.all : l.total; }
    function asIt() { sort = list.sorted; side = list.asked; type = list.kind; remember(); }      // the buttons as the list on the page was asked
    function titles(p) { return Array.isArray(p.titles) && p.titles.length ? p.titles.slice() : String(p.title || '').split(/\s*[,;]\s*/).filter(Boolean); }
    function sideOf(l) { return sides(l) && (l.where === 'near' || l.where === 'remote') ? l.where : 'all'; }

    async function ask(body) {
      var r = await o.ask(body); if (r && r.ok) return r;
      var e = new Error((r && r.why) || 'server'); e.why = r && r.why; throw e;
    }

    // ================================================================ loading, and what can go wrong
    function bones() {
      var g = el('div', 'jf-grid'), a = el('div', 'g-card jf-card jf-list'), b = el('div', 'g-card jf-card jf-one'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
      if (document.documentElement.hasAttribute('data-pro')) a.append(el('i', 'jf-b jf-b--ways')); for (var i = 0; i < 6; i++) add(a, add(el('div', 'jf-bone'), el('i'), add(el('span'), el('i'), el('i'), el('i'))));
      add(b, add(el('div', 'jf-t'), el('i', 'jf-tile jf-b'), add(el('div', 'jf-t__w'), el('i', 'jf-b jf-b--h'), el('i', 'jf-b')))); add(b, waiting()); add(g, a, b); return g;
    }
    function waiting() { var w = el('div', 'jf-wait'); w.setAttribute('aria-hidden', 'true'); return add(w, add(el('div', 'jf-about__w'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b')), el('i', 'jf-b jf-b--up'), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--btn'), el('i', 'jf-b jf-b--btn')), el('i', 'jf-b'), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'))); }
    function signIn(to) { var a = el('a', GO, 'Sign in'); a.href = '/login.html?next=' + encodeURIComponent('/account.html' + to); return a; }
    function offline() { return root.navigator.onLine === false; }
    function box(title, words, buttons) { var c = el('section', 'g-card jf-card jf-say'); add(c, el('h2', '', title), el('p', '', words)); if (buttons) c.append(add(el('div', 'jf-acts'), buttons[0], buttons[1], buttons[2])); return c; }
    function broken(e) {
      if (e.why === 'off') { o.on(false); return; }
      head.replaceChildren(el('h1', '', 'Jobs for you'));
      if (e.why === 'sign-in') { return body.replaceChildren(box('You were signed out', 'Sign in again to see your jobs.', [signIn('#feed')])); }
      var off = offline();
      body.replaceChildren(box('The jobs did not load', off ? 'You are offline. Connect to the internet, then try again.' : e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : e.why === 'slow' || e.why === 'busy' ? 'The job list is very busy right now. Try again in a minute.' : 'The job list is not answering right now. The rest of your dashboard works. Try again in a few minutes.', [button(GO, 'Try again', function () { load(); })]));
    }
    async function load(calm) {      // calm: only the order changes, so everything stays on the page until the new list is here
      var mine = ++turn; seen = true; behind = false; body.setAttribute('aria-busy', 'true'); calm = calm === true && !!list && !!host.querySelector('.jf-side');
      if (!calm && !kept_) single(false); if (!calm && !kept_) head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), el('p', '', 'Looking for jobs that fit')), el('i', 'jf-b jf-b--btn')); if (!calm && !kept_) body.replaceChildren(bones());
      var late = setTimeout(function () { if (!calm && !kept_ && mine === turn && head.querySelector('.jf-title p')) { head.querySelector('.jf-title p').textContent = 'Still looking. This can take some seconds.'; live.textContent = 'Still looking. Your first search can take some seconds, because every job is checked against your resume.'; } }, 2500);      // one line on the page, so nothing under it moves
      try {
        for (var go = 0; ; go++) {
          var r = await ask(query()); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw Object.assign(new Error('slow'), { why: 'slow' });
          if (!calm && !kept_) head.querySelector('.jf-title p').textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = null; o.on(true, 0); form(r.start || {}); return; }
        r.sorted = sort; r.asked = side; r.kind = type = kindOf(r);
        if (calm && (list.asked !== side || list.kind !== type) && !phone() && r.jobs.length && !r.jobs.some(function (j) { return j.id === open; })) { await Promise.race([fetchJob(r.jobs[0].id), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }      // the first job of this side comes with its list, not after it
        var turned = calm && (list.asked !== side || list.kind !== type); list = r; editing = false; if (!calm) jobs = {}; if (!calm && open && !has(r, open)) { await bring(open); if (mine !== turn) return; if (!jobOf(open)) lostJob(open); } o.on(true, sumOf(r)); draw(calm, turned);
      } catch (e) {
        if (mine !== turn) return; if (!calm || e.why === 'off' || e.why === 'sign-in') return broken(e);
        asIt(); draw(true); o.say(e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : 'The list did not change. Try again in a minute.');
      }
      finally { clearTimeout(late); if (kept_ && mine === turn) kept_ = head.inert = body.inert = false; root.ATSJobFeed.live = true; if (mine === turn) { body.removeAttribute('aria-busy'); if (behind) renew(); } }
    }

    // ================================================================ a job they applied to leaves this list, and comes back when that is undone
    var out_ = {}, behind = false, instead = {}, left = [], wish = null;      // out_: rows of Applications that are past Saved, as the server has them too. behind: the list here is older than that. instead: the job that opened in the place of one that left. left: said when this tab is looked at
    function past() { var now = {}, open_ = {}; if (!o.store) return now; o.store.unsaved().forEach(function (id) { open_[id] = 1; }); o.store.jobs().forEach(function (x) { if (open_[x.id] ? out_[x.id] : x.stage !== 'saved') now[x.id] = x; }); Object.keys(out_).forEach(function (id) { if (o.store.isLeaving(id)) now[id] = out_[id]; }); return now; }
    function moved() { var now = past(), a = Object.keys(now).sort().join(), same = a === Object.keys(out_).sort().join(); out_ = now; if (!same && list) { behind = true; renew(); } else if (list && !editing) marks(); }
    function has(l, id) { return l.jobs.some(function (j) { return j.id === id; }); }
    function low(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
    function rowFor(j, all, sure) { var d = jobs[j.id], url = link(j.url || '') || d && d.data && link(d.data.job.url); return all.filter(function (x) { return d && d.row === x.id || (url && x.url ? link(x.url) === url : !sure && low(x.company) === low(j.company) && low(x.title) === low(j.title)); })[0]; }
    async function renew() {      // the same pages again, from the server: numbers, order and free jobs are its answer, nothing is only hidden here
      if (!list || editing || adding || body.hasAttribute('aria-busy')) return; behind = false; var failed = false, mine = ++turn, old = list, next = null, pages = list.page || 0; body.setAttribute('aria-busy', 'true');
      try {
        for (var p = 0, go = 0; p <= pages;) {
          var r = await ask(query(p || undefined)); if (mine !== turn) return; if (r.need) throw new Error('need'); if (r.checking) { if (++go > 30) throw new Error('slow'); continue; }
          if (!next) next = r; else { r.jobs.forEach(function (j) { if (!has(next, j.id)) next.jobs.push(j); }); next.page = r.page; next.more = r.more; } p++; if (!(r.more > 0)) break;
        }
        next.sorted = sort; next.asked = side; next.kind = type = kindOf(next); stay(next, old); var gone = old.jobs.filter(function (j) { return !has(next, j.id); }), went = Object.keys(out_).map(function (id) { return out_[id]; });
        gone.forEach(function (j, i) { var row = rowFor(j, went); if (row) left.push(row); else return; for (var k = old.jobs.indexOf(j) + 1; k < old.jobs.length && !has(next, old.jobs[k].id); k++); instead[j.id] = k < old.jobs.length ? old.jobs[k].id : next.jobs.length ? next.jobs[next.jobs.length - 1].id : 0; });
        var to = open && !has(next, open) && instead[open] !== undefined ? instead[open] : open; if (wish) { if (wish.at !== open) wish = null; else if (has(next, wish.id)) { to = wish.id; delete instead[to]; wish = null; } else wish.at = to; }      // taken back: the job they were on opens again
        if (to && to !== open) { await Promise.race([fetchJob(to), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }
        var held = document.activeElement, at = held && host.contains(held) ? (held.closest('.jf-job') || { dataset: {} }).dataset.id || 'one' : '', moved_ = to !== open; list = next; o.on(true, sumOf(next));
        if (moved_) { var none = !open; open = to; if (/^#feed\/\d/.test(root.location.hash) || none && phone() && /^(#feed)?$/.test(root.location.hash)) root.history.replaceState(root.history.state, '', to ? '#feed/' + to : '#feed'); }
        draw(!moved_ && !phone()); if (at) { var f = host.querySelector(at === 'one' || moved_ ? '.jf-one h2' : '.jf-job[data-id="' + at + '"]'); if (f && (moved_ || at !== 'one')) f.focus({ preventScroll: true }); } tell();
      } catch (e) { behind = failed = true; if (e.why === 'off' || e.why === 'sign-in') broken(e); }      // not reached: the next look at this tab asks again
      finally { if (mine === turn) { body.removeAttribute('aria-busy'); if (behind && !failed) renew(); } }      // another job was marked meanwhile
    }
    // a job we apply to from here keeps its place until the next visit, also once it is sent: the circle, the check and the way back to it stay where the person pressed
    function stay(next, old) { old.jobs.forEach(function (j, i) { if (has(next, j.id) || !stepOf(j)) return; for (var k = i - 1; k >= 0 && !has(next, old.jobs[k].id); k--); next.jobs.splice(k < 0 ? 0 : next.jobs.findIndex(function (x) { return x.id === old.jobs[k].id; }) + 1, 0, j); }); }
    function stepOf(j) { var ap = o.apply && o.apply(), d = jobs[j.id], url = link(j.url || '') || d && d.data && link(d.data.job.url), have = url && o.store && saved(url); return ap && ap.progress && (have && ap.progress(have.id) || ap.progress(0, j.id)) || null; }
    function tell() {
      if (!left.length || !host.getClientRects().length) return; var x = left[left.length - 1], many_ = left.length > 1, id = x.id; left = [];
      o.say(many_ ? 'Your applied jobs are in Applications now.' : x.stage === 'closed' ? 'This job is in Applications now, under Closed.' : 'Applied. It\u2019s in Applications now.', [['See it', function () { root.location.hash = many_ ? '#jobs' : '#job/' + encodeURIComponent(id); }]]);
    }
    // a job they saved or started stays in the list and says so, with its next step
    function markOf(j) { var x = o.store && rowFor(j, o.store.jobs(), true), ap = o.apply && o.apply(), how = x && ap && ap.stand(x.id); return !x ? null : how ? el('span', 'jf-mine jf-mine--' + how.kind, how.word) : x.stage === 'saved' ? el('span', 'jf-mine', 'Saved') : null; }
    function marks() { host.querySelectorAll('.jf-job').forEach(function (b) { if (lag && lag.id === +b.dataset.id && lag.p.step !== (stepOf({ id: lag.id }) || lag.p).step) return; var j = list.jobs.filter(function (x) { return x.id === +b.dataset.id; })[0], was = b.querySelector('.jf-mine'), now = j && markOf(j); if ((was ? was.className + was.textContent : '') === (now ? now.className + now.textContent : '')) return; if (was) was.remove(); if (now) b.querySelector('.jf-when').append(now); }); }

    // one job by its address: from a link, or back from Tailor. The server decides if this person may see it
    async function bring(id) { await Promise.race([fetchJob(id), new Promise(function (y) { setTimeout(y, 6000); })]); return !!jobOf(id); }
    function lostJob(id) { var d = jobs[id], f = d && d.failed; if (f !== 'gone' && f !== 'limit') return nothing(id); open = 0; if (root.location.hash === '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed'); o.say(FAILED[f]); }
    // a job opened by its address that did not come: it keeps its place and its address, and says so. Never another job in its place without a word
    var none_ = 0; function nothing(id) { open = none_ = id; var c = jobs[id] && jobs[id].coming; if (c) c.then(function () { if (none_ === id && open === id && jobOf(id) && !editing) { none_ = 0; draw(); } }); }
    function didNot(one, id) {
      var d = jobs[id], in_ = d && d.failed === 'sign-in', h = el('h2', '', in_ ? 'You were signed out' : 'This job did not load.'); h.tabIndex = -1; one.removeAttribute('aria-busy'); one.replaceChildren(); if (phone()) one.append(add(el('div', 'jf-top'), button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; })));
      one.append(add(el('div', 'jf-part jf-none'), h, el('p', '', in_ ? 'Sign in again to see this job.' : offline() ? 'You are offline. Connect to the internet, then try again.' : 'It is still at this address.'), in_ ? signIn('#feed/' + id) : button(GO, 'Try again', function () { delete jobs[id]; one.replaceChildren(waiting()); one.setAttribute('aria-busy', 'true'); bring(id).then(function (g) { if (open !== id || !list || editing) return; if (g) none_ = 0; else if (/^(gone|limit)$/.test((jobs[id] || {}).failed)) lostJob(id); else nothing(id); draw(); }); }))); live.textContent = 'This job did not load.';
    }
    function jobOf(id) { var d = jobs[id]; return (list ? list.jobs.filter(function (x) { return x.id === id; })[0] : null) || (d && d.data ? d.data.job : null); }      // one that is not on the pages loaded so far too
    function remember() { try { if (side === 'all') root.localStorage.removeItem(KEEP); else root.localStorage.setItem(KEEP, side); } catch (e) {} }
    async function more(btn) {      // the next page, under the last job
      if (adding || body.hasAttribute('aria-busy')) return; adding = true; btn.disabled = true; btn.textContent = 'Loading'; var had = list.jobs.length, mine = turn;
      try {
        for (var go = 0, r; go < 30; go++) { r = await ask(query((list.page || 0) + 1)); if (!r.checking) break; }
        if (mine !== turn || r.checking) return; if (sideOf(r) !== sideOf(list) || kindOf(r) !== kindOf(list)) return load(true); var here = {}; list.jobs.forEach(function (j) { here[j.id] = 1; });
        list.page = r.page; list.more = r.more; list.jobs = list.jobs.concat(r.jobs.filter(function (j) { return !here[j.id]; })); draw(); var next = host.querySelectorAll('.jf-job')[had]; if (next) next.focus({ preventScroll: true });
      } catch (e) { btn.disabled = false; btn.textContent = 'Not loaded. Try again'; } finally { adding = false; if (behind) renew(); }
    }

    // ================================================================ what they look for
    function form(p) {
      var had = !!list; editing = true; if (had && body.hasAttribute('aria-busy')) { turn++; body.removeAttribute('aria-busy'); asIt(); }      // a list still on its way may not close this form
      single(false);
      head.replaceChildren(el('h1', '', had ? 'What are you looking for?' : 'Find jobs that fit you'), el('p', '', had ? 'Your jobs change as soon as you save.' : 'Tell us once. We find open jobs and check each one against your resume.'));
      var f = el('form', 'g-card jf-card jf-form'), get = {}, no = ++form.n; f.noValidate = true;
      function field(name, label, input, hint) {
        var d = el('div', 'jf-field'), l = el('label', '', label), bad = el('p', 'jf-bad'); input.id = 'jf' + no + name; l.htmlFor = input.id; bad.id = input.id + 'bad'; bad.hidden = true; get[name] = input; input.bad = bad;
        return add(d, l, input, hint && el('p', 'jf-hint', hint), bad);
      }
      function text(v, ph, max) { var i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; return i; }
      function pick(items, v) { var s = el('select'); items.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = String(v); if (s.selectedIndex < 0) s.selectedIndex = 0; return s; }
      var place = text(p.place, 'Dallas, TX or 75201', 80), towns = el('datalist'); towns.id = 'jf' + no + 'towns'; place.setAttribute('list', towns.id);
      var amount = text(p.pay ? String(+p.pay) : '', 'Any', 12); amount.inputMode = 'decimal';
      var tags = titles(p), wanted = text('', 'store manager', 400); if (tags.length < 2) { wanted.value = tags[0] || p.title || ''; tags = []; }
      var titleField = field('title', 'Job title', wanted, 'Up to 6 kinds of work. Press Enter after each one.'), tagRow = el('ul', 'jf-picks'); tagRow.setAttribute('aria-label', 'Your job titles'); wanted.before(tagRow);
      function drawTags() { tagRow.hidden = !tags.length; tagRow.replaceChildren(); tags.forEach(function (t, i) { var b = button('jf-pick', t, function () { tags.splice(i, 1); drawTags(); wrong(''); live.textContent = t + ' taken out.'; var next = tagRow.querySelectorAll('button')[Math.min(i, tags.length - 1)] || wanted; next.focus(); }); b.setAttribute('aria-label', 'Take out ' + t); tagRow.append(add(el('li'), b)); }); wanted.placeholder = tags.length ? 'Add another title' : 'store manager'; }
      // what is typed becomes tags; false: one of them can't be taken, and it is said
      function take(quiet) {
        var fresh = wanted.value.split(/[,;\r\n]+/).map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean), now = tags.slice();
        fresh.forEach(function (t) { if (!now.some(function (x) { return x.toLowerCase() === t.toLowerCase(); })) now.push(t); });
        if (now.length > 6) { wrong('title', 'titles'); return false; } if (now.some(function (t) { return t.length > 60; })) { wrong('title', 'long'); return false; }
        if (!quiet) { tags = now; wanted.value = ''; drawTags(); wrong(''); if (fresh.length) live.textContent = fresh.join(', ') + ' added.'; } return now;
      }
      wanted.addEventListener('keydown', function (e) { if (e.isComposing) return; if ((e.key === 'Enter' || e.key === ',') && wanted.value.trim()) { e.preventDefault(); take(); } else if (e.key === 'Backspace' && !wanted.value && tags.length) { e.preventDefault(); wanted.value = tags.pop(); drawTags(); } });
      // only what stands before a separator becomes a tag, so the next title can be typed right on
      wanted.addEventListener('input', function () { var v = wanted.value, i = Math.max(v.lastIndexOf(','), v.lastIndexOf(';')), rest = v.slice(i + 1).replace(/^\s+/, ''); if (i < 0) return; if (/^[\s,;]*$/.test(v.slice(0, i))) { wanted.value = rest; return; } wanted.value = v.slice(0, i); wanted.value = take() ? rest : v; });
      // a pasted list, one title a line or with bullets: a one-line field would run them together. What can't be taken stays in the field, whole
      wanted.addEventListener('paste', function (e) {
        var got = e.clipboardData && e.clipboardData.getData('text') || '', parts = got.split(/[\r\n\t,;\u2022\u25CF\u25AA\u00B7]+/).map(function (t) { return t.replace(/^\s*(?:[-*\u2013\u2014]|\d{1,2}[.)])\s+/, '').trim(); }).filter(Boolean); if (parts.length < 2) return;
        e.preventDefault(); wanted.value = [wanted.value.slice(0, wanted.selectionStart).trim(), parts.join(', '), wanted.value.slice(wanted.selectionEnd).trim()].filter(Boolean).join(', '); take();
      }); drawTags();
      add(f, titleField,
        add(el('div', 'jf-two'), field('place', 'City or ZIP code', place), field('miles', 'How far', pick([[10, '10 miles'], [25, '25 miles'], [50, '50 miles'], [100, '100 miles']], p.miles || 25))),
        add(el('div', 'jf-two'), field('pay', 'Lowest pay (optional)', amount, 'Most jobs do not list their pay. Those still show.'), field('pay_unit', 'Paid by the', pick([['year', 'Year'], ['hour', 'Hour']], p.pay_unit || 'year'))),
        field('remote', 'Remote jobs', pick([['also', 'Show them too'], ['no', 'No remote jobs'], ['only', 'Only remote jobs']], p.remote || 'no')), towns);
      var go = el('button', GO, had ? 'Save and show jobs' : 'Show my jobs'), oops = el('p', 'jf-bad'); go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      add(f, oops, add(el('div', 'jf-acts'), go, had && button('jf-plain', 'Cancel', function () { editing = false; draw(); if (behind) renew(); var c = head.querySelector('.jf-change'); if (c) c.focus(); })));
      add(f, had ? add(el('p', 'jf-hint jf-keeps', 'We keep this search for your next visit. '), button('jobs-more jobs-more--in', 'Clear my search', clear)) : el('p', 'jf-hint jf-keeps', 'We keep your search for your next visit. You can change or clear it here at any time.'));
      function far() { var only = get.remote.value === 'only'; place.disabled = only; get.miles.disabled = only; } get.remote.addEventListener('change', far); far();
      var wait, last = ''; place.addEventListener('input', function () {
        clearTimeout(wait); var q = place.value.trim(); if (q.length < 2 || /^\d/.test(q) || q === last) return;
        wait = setTimeout(async function () { last = q; try { var r = await ask({ action: 'places', q: q }); if (place.value.trim() === q) towns.replaceChildren.apply(towns, r.places.map(function (x) { var i = el('option'); i.value = x; return i; })); } catch (e) {} }, 220);
      });
      function wrong(name, why) { ['title', 'place', 'pay'].forEach(function (k) { var i = get[k], on = k === name; i.bad.hidden = !on; i.bad.textContent = on ? WRONG[why || k] : ''; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', i.bad.id); i.focus(); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } }); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (go.disabled) return; oops.hidden = true;
        var raw = amount.value.replace(/[$,\s]/g, ''), m = /^(\d+(?:\.\d+)?)(k?)$/i.exec(raw);
        var want = take(true); if (!want) return; if (!want.length || want.length === 1 && want[0].length < 2) return wrong('title'); if (!place.disabled && !place.value.trim()) return wrong('place', 'nowhere'); if (raw && !(m && +m[1] > 0)) return wrong('pay'); wrong('');
        go.disabled = true; go.textContent = 'Saving';
        try {
          await ask({ action: 'save', prefs: { title: want.join(', '), titles: want, place: place.value, miles: +get.miles.value, pay: m ? m[1] * (m[2] ? 1000 : 1) : null, pay_unit: get.pay_unit.value, remote: get.remote.value } });
          open = 0; editing = false; type = null; live.textContent = 'Saved.'; load();
        } catch (x) { go.disabled = false; go.textContent = had ? 'Save and show jobs' : 'Show my jobs'; if (x.why === 'titles') wrong('title', 'titles'); else if (WRONG[x.why]) wrong(x.why); else { oops.textContent = x.why === 'sign-in' ? 'Not saved: you were signed out. Sign in again in another tab, then press the button again.' : 'Not saved. Try again in a minute.'; oops.hidden = false; } }
      });
      body.replaceChildren(f); if (had) get.title.focus();
    }
    form.n = 0;
    async function clear() {            // the server forgets the search; a press on Undo gives it back
      var b = this, was = list.prefs; b.disabled = true; b.textContent = 'Clearing';
      try { await ask({ action: 'forget' }); } catch (e) { b.disabled = false; b.textContent = 'Clear my search'; return o.say('Your search was not cleared. Try again in a minute.'); }
      open = 0; editing = false; list = null; type = null; await load(); var first = host.querySelector('.jf-form input'); if (first) first.focus();
      o.say('Your search is cleared.', [['Undo', async function () { try { await ask({ action: 'save', prefs: was }); editing = false; load(); } catch (e) { o.say('Your search did not come back. Type it again.'); } }]]);
    }
    async function widen(change) {      // one press on "50 miles" or "remote too"
      body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: Object.assign({}, list.prefs, change) }); open = 0; type = null; load(); } catch (e) { body.removeAttribute('aria-busy'); o.say('Your search was not changed. Try again in a minute.'); }
    }
    function wider(p, cls) { var to = p.miles < 25 ? 25 : p.miles < 50 ? 50 : 100; return p.remote === 'only' || p.miles >= 100 ? null : button(cls, 'Look within ' + to + ' miles', function () { widen({ miles: to }); }); }

    // ================================================================ the list
    // what they look for, in one line under the number, and the way to change it
    function chips(p) {
      var t = titles(p), first = t[0] || p.title, say = cap(first) + (t.length > 1 ? ' and ' + (t.length - 1) + ' more' : '') + (p.remote === 'only' ? ', remote only' : ', within ' + p.miles + ' miles of ' + p.place + (p.remote === 'also' ? ', and remote jobs' : ''));
      return el('p', 'jf-chips', say + (p.pay ? ', ' + money(+p.pay, p.pay_unit) + (p.pay_unit === 'hour' ? ' an hour' : ' a year') + ' or more' : ''));
    }
    function change() { return button('g-btn jf-change', 'Change search', function () { form(list.prefs); }); }
    // other titles, when we did not understand the words or found nothing: one tap looks for that one instead
    function offers(list_) { if (!Array.isArray(list_) || !list_.length) return null; var d = el('div', 'jf-offer'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Other job titles'); list_.slice(0, 5).forEach(function (t) { d.append(button('g-btn', String(t), function () { var had = kinds(list) ? titles(list.prefs).slice(0, 5) : []; had.push(String(t)); widen({ title: had.join(', '), titles: had }); })); }); return d; }
    function away(j) { if (j.remote) return ''; if (typeof j.miles === 'number' && j.miles >= 0) return j.miles < 1 ? 'under a mile away' : many(Math.round(j.miles), 'mile') + ' away'; return j.far > 0 ? many(Math.round(j.far), 'mile') + ' away' : ''; }
    // the match number, when the server gives one: words, number and a thin bar, so it reads without the colour too. Without it the count stands there as before
    function pctOf(x) { return x && typeof x.pct === 'number' && x.pct >= 0 && x.pct <= 100 ? Math.round(x.pct) : null; }
    function step(p) { return p >= 70 ? ['strong', 'Strong match'] : p >= 40 ? ['fair', 'Fair match'] : ['low', 'Low match']; }
    // the ring: the number the server gives, or the plain count when it gives none. The words are there for everybody who does not see the colour
    function ring(x, big) {
      var p = pctOf(x), have = Array.isArray(x.have) ? x.have.length : x.have, e, words; if (p === null && !(x.total > 0 && typeof have === 'number')) return null;
      var how = p !== null ? step(p) : [have / x.total >= .75 ? 'strong' : 'fair']; words = p !== null ? how[1] : 'matched';
      e = el('span', 'g-ring jf-ring jf-ring--' + how[0]); e.style.setProperty('--p', p !== null ? p : Math.round(have / x.total * 100)); if (p !== null) add(e, el('span', 'jf-sr', words + ' '), p + '%'); else { var seen = el('span', '', have + '/' + x.total); seen.setAttribute('aria-hidden', 'true'); add(e, seen, el('span', 'jf-sr', have + ' of ' + x.total + ' matched')); }
      if (!big) return e; var cap = el('span', 'jf-cap', words); cap.setAttribute('aria-hidden', 'true'); return add(el('div', 'jf-score'), e, cap);
    }
    // only what is quoted as the posting's own words, never a verdict about the person
    function reasons(m) { var l = [].concat(Array.isArray(m.gaps) ? m.gaps.map(function (g) { return g && g.text; }) : [], Array.isArray(m.unsure) ? m.unsure : []).filter(function (t) { return typeof t === 'string' && /^From the posting: \S/.test(t); }).slice(0, 3); if (!l.length) return null; var u = el('ul', 'jf-why'); l.forEach(function (t) { u.append(el('li', '', t)); }); return u; }
    function rowOf(j) {
      var b = button('jf-job', null, function () { choose(j.id, true); }), w = el('span', 'jf-job__w'), at = [where(j), away(j)].filter(Boolean).join(', '); b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      add(w, el('b', '', j.title), el('span', 'jf-who', j.company), at && el('span', 'jf-at', at),
        add(el('span', 'jf-when'), el('span', 'jf-paid' + (pay(j) ? ' jf-pay' : ''), pay(j) || 'Pay not listed'), el('span', '', posted(j.posted) + (j.few ? '. Few details in this posting' : '') + (j.near === true ? '. Similar job' : '') + (j.level ? (j.level === 'lower' ? '. Below' : '. Above') + ' the level you look for' : '') + (j.other ? '. From your earlier search today' : '')), markOf(j)));
      return add(b, tile(j.company), w, ring(j));
    }
    // a row of buttons, one pressed. The page stays as it is until the new list is here
    function choice(cls, label, all, on, press) {
      var g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
      all.forEach(function (x) {
        var b = button('', x[1], function () {
          if (b.getAttribute('aria-pressed') === 'true') return; press(x[0]); g.querySelectorAll('button').forEach(function (e) { e.setAttribute('aria-pressed', String(e === b)); });
          load(true).then(function () { var q = host.querySelector('.' + cls + ' [aria-pressed=true]'), at = document.activeElement; if (q && (!at || at === document.body)) q.focus({ preventScroll: true }); });
        });
        if (x[2] !== undefined) b.append(' ', el('span', '', n(x[2]))); b.setAttribute('aria-pressed', String(x[0] === on)); g.append(b);
      }); return g;
    }
    function draw(calm, turned) {
      if (!list || editing) return; var from = phone() && body.querySelector('.jf-grid:not(.jf-gone)'); from = from && from.getClientRects()[0]; single(false);
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title'), two = sides(l), at = sideOf(l), some = kinds(l), kind = kindOf(l), mine = some && kind !== null ? some.filter(function (x) { return x.key === kind; })[0] : null;
      add(wrap, el('h1', '', l.total ? (at === 'remote' ? many(l.total, 'remote job') + ' for you' : many(l.total, 'job') + (at === 'near' ? ' near you' : ' for you')) : 'No jobs fit yet'), chips(p));
      head.replaceChildren(wrap, change()); if (l.note && at === 'all') head.append(el('p', 'jf-note', l.note)); var offer = offers(l.offer); if (offer && shown.length) head.append(offer);
      if (!shown.length && !l.loaded_at) { head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), chips(p)), change()); body.replaceChildren(box('The job list is being filled', 'Your search is saved. Look again in an hour.', [button(GO, 'Look again', function () { load(); })])); return; }
      if (!shown.length && !l.pro && l.total > 0 && (!two || at === 'all') && !mine) {      // free: today's jobs are used up, by applying to them
        body.replaceChildren(box('That was your last free job today', 'New ones come tomorrow. ' + many(l.total, 'more job') + (l.total === 1 ? ' fits' : ' fit') + ' your search, and Pro shows them all.', [button(GO, PRO, o.plan)])); return;
      }
      if (!shown.length && !two && !mine) {
        body.replaceChildren(box('Nothing fits this search right now', l.note ? '' : 'A wider area finds more.', [wider(p, GO), p.remote === 'no' && button('g-btn', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('g-btn', 'Change my search', function () { form(p); })])); if (offer) body.querySelector('.jf-say p').after(offer); return;
      }
      var was = open, here_ = !!open && (has(l, open) || !turned && (!!jobOf(open) || open === none_)), stay = calm === true && !turned && !phone() && !!open; if (!stay && !here_) open = phone() || !shown.length ? 0 : shown[0].id;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), col = el('div', 'jf-side'), card = el('div', 'g-card jf-card jf-list'), one = el('section', 'g-card jf-card jf-one'); one.setAttribute('aria-label', 'The job you picked'); single(phone() && !!open);      // a phone shows the job alone, from its top
      if (!l.resumes.length) { var a = el('a', 'g-btn', 'Add my resume'); a.href = '/tailor/'; a.className = GO; col.append(add(el('div', 'g-card jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      var ways = el('div', 'jf-ways'); if (l.pro && l.resumes.length) {
        ways.append(choice('jf-sort', 'Sort the jobs', [['best', 'Best match'], ['new', 'Newest']], sort, function (v) { sort = v; }));
      }
      if (some) ways.append(choice('jf-types', 'Kind of work', [[null, 'All kinds', sumOf(l)]].concat(some.map(function (x) { return [x.key, x.title, x.counts && x.counts[at]]; })), kind, function (v) { type = v; }));
      if (two) ways.append(choice('jf-where', 'Where the jobs are', [['all', 'All', two.all], ['near', 'Near you', two.near], ['remote', 'Remote', two.remote]], at, function (v) { side = v; remember(); }));
      if (ways.firstChild) card.append(ways);
      if (mine && mine.noResume) card.append(add(el('div', 'jf-few jf-none'), el('b', '', 'No saved resume shows this work yet'), el('p', '', 'Your matches here are low because of that. Tailor your resume to one of these jobs first.')));
      if (!shown.length) card.append(el('p', 'jf-end', (l.pro ? 'No job here right now' : 'None of your free jobs today is ' + (at === 'remote' ? 'remote' : 'near you')) + '.'));
      shown.forEach(function (j) { card.append(rowOf(j)); });
      if (l.pro && l.more > 0) card.append(button('jf-more', 'Show more (' + n(l.more) + ' left)', function () { more(this); }));
      if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', shown.length < l.free && at === 'all' ? 'New free jobs come tomorrow. Pro shows them all.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button(GO, PRO, o.plan)));
      else if ((!l.note || at === 'near') && at !== 'remote' && l.total <= 3) card.append(add(el('div', 'jf-few'), el('b', '', 'Only ' + many(l.total, 'job') + (at === 'near' ? ' near you' : l.total === 1 ? ' fits' : ' fit') + ' right now'), wider(p, 'g-btn')));
      col.append(card); var old = calm === true && was === open && host.querySelector('.jf-side'); if (old) { old.replaceWith(col); glow(); return; }      // the job being read is not drawn again
      add(g, col, one); if (!shown.length) one.append(el('p', 'jf-count', l.pro ? (mine ? 'Press All kinds to see your jobs.' : 'Press All to see your jobs.') : (mine ? 'Press All kinds to see your free jobs of today.' : 'Press All to see your free jobs of today.'))); turnPage(g, onJob === open ? null : from); if (!open) onJob = 0; if (open) detail(one, open, true); glow();
    }

    // ================================================================ what moves: from one job to the next, once. Nothing of it with reduced motion
    var calm_ = root.matchMedia('(prefers-reduced-motion:reduce)'), onJob = 0, openAt = 0, partAt = 0, newEnd = 0; function age(t) { return Math.min(9, (Date.now() - t) / 1000) + 's'; }      // openAt: this job was opened. partAt: its details came
    function glow() {      // the light behind the chosen row: one element that slides
      var card = host.querySelector('.jf-list'), row = card && card.querySelector('.jf-job[aria-current=true]'), g = card && card.querySelector('.jf-glow'); if (!card || !card.getClientRects().length) return; if (!row) { if (g) g.remove(); card.classList.remove('has-glow'); return; }
      var first = !g; if (first) { g = el('i', 'jf-glow'); g.setAttribute('aria-hidden', 'true'); g.style.transition = 'none'; card.prepend(g); } g.style.transform = 'translateY(' + row.offsetTop + 'px)'; g.style.height = row.offsetHeight + 'px'; card.classList.add('has-glow'); if (first) { g.offsetWidth; g.style.transition = ''; }
    }
    function mute(n) { n.inert = true; n.setAttribute('aria-hidden', 'true'); n.querySelectorAll('[id]').forEach(function (x) { x.removeAttribute('id'); }); n.querySelectorAll('[role=status]').forEach(function (x) { x.removeAttribute('role'); }); }
    // what stood in the card stays over the new job for 0.18 s and fades. A second press in that time drops it: the newest job wins
    function leave(one) {
      var old = [].slice.call(one.children), was = one.querySelector('.jf-was'), y = one.scrollTop; if (was) { was.remove(); old.splice(old.indexOf(was), 1); } if (!old.length || calm_.matches || phone() || !one.getClientRects().length) return null;
      var w = el('div', 'jf-was'); w.style.top = -y + 'px'; w.style.maxHeight = y + one.clientHeight + 'px'; old.forEach(function (x) { w.append(x); }); var t = w.querySelector('.jf-t'); if (t && y) { t.style.position = 'relative'; t.style.top = y + 'px'; } mute(w); w.addEventListener('animationend', function () { w.remove(); }); setTimeout(function () { w.remove(); }, 400); return w;
    }
    function comes(one) { one.classList.remove('is-new'); if (calm_.matches) return; one.offsetWidth; one.classList.add('is-new'); clearTimeout(newEnd); newEnd = setTimeout(function () { one.classList.remove('is-new'); }, 1300); }
    // a phone: the list goes and the job comes, or back. The old page fades over the new one
    function turnPage(g, r) {
      var old = body.querySelector('.jf-grid:not(.jf-gone)'); body.querySelectorAll('.jf-gone').forEach(function (x) { x.remove(); }); body.replaceChildren(g); if (!r || calm_.matches || !phone()) return;
      old.classList.add('jf-gone'); old.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px'; mute(old); g.classList.add('is-new'); setTimeout(function () { g.classList.remove('is-new'); }, 400); old.addEventListener('animationend', function (e) { if (e.target === old) old.remove(); }); setTimeout(function () { old.remove(); }, 400); body.append(old);
    }
    if (root.ResizeObserver) new root.ResizeObserver(function () { root.requestAnimationFrame(glow); }).observe(body);

    // ================================================================ one job
    function choose(id) {
      if (phone()) { top = root.scrollY; root.location.hash = '#feed/' + id; return; }
      open = id; host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === id ? 'true' : 'false'); }); glow(); if (/^#feed\/\d/.test(root.location.hash)) address(id);
      var one = host.querySelector('.jf-one'), j = jobOf(id); detail(one, id, true); one.scrollTop = 0; if (one.getBoundingClientRect().top < 0) one.scrollIntoView({ block: 'start' }); live.textContent = j.title + ', ' + j.company + ' is open.';
    }
    function address(id) { if (root.location.hash !== '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed/' + id); }
    function tags(title, items, cls) {
      if (!items.length) return null; var u = el('ul'), more = items.length > 14 ? items.length - 12 : 0;
      items.forEach(function (s, i) { var li = el('li', 'g-chip' + (cls ? ' ' + cls : ''), cap(s)); if (more && i >= 12) li.hidden = true; u.append(li); });
      if (more) { var li = el('li', 'jf-moretags'), b = button('', more + ' more', function () { u.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); li.remove(); }); li.append(b); u.append(li); }
      return add(el('div', 'jf-tags'), el('h3', '', title), u);
    }
    // fresh: this job was just opened, so it comes in softly. Without it (another resume, a saved job) nothing moves
    function detail(one, id, fresh) {
      var j = jobOf(id); if (!j) return id === none_ ? didNot(one, id) : undefined; var d = jobs[id], r = d && d.data, h = el('h2', j.title.length > 60 ? 'jf-long' : '', j.title), use = r && resumeFor(j, r), m = use ? r.matches.filter(function (x) { return x.resume === use; })[0] : null, place = where(j); h.tabIndex = -1; one.dataset.id = id; if (fresh && onJob === id && Date.now() - openAt > 50) fresh = false;      // the same job drawn again (the list changed behind it): nothing moves, and the circle goes on where it was
      if (fresh) { onJob = id; lag = null; clearTimeout(lagT); openAt = Date.now(); }
      var was = fresh || one.hasAttribute('aria-busy') ? leave(one) : null; one.replaceChildren(); var late_ = !fresh && !!was; one.style.setProperty('--jf-age', fresh ? '0s' : age(openAt)); if (fresh || late_) { partAt = Date.now(); comes(one); } if (phone()) one.append(add(el('div', 'jf-top'), button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; })));
      var main = d && d.failed || r && r.job.state === 'closed' && !stepOf(j) ? null : mainNode(); one.append(add(el('div', 'jf-t'), tile(j.company), add(el('div', 'jf-t__w'), h, el('p', 'jf-sub', [j.company, place].filter(Boolean).join(', '))), main, ring(m || j, true))); if (was) one.append(was);
      function put() { for (var i = 0; i < arguments.length; i++) if (arguments[i]) { if (late_ && !/jf-facts/.test(arguments[i].className)) arguments[i].style.setProperty('--jf-age', '0s'); if (was) was.before(arguments[i]); else one.append(arguments[i]); } }      // the picture of the old job stays last
      if (d && d.failed) {
        one.removeAttribute('aria-busy'); var out_of = FAILED[d.failed], in_ = d.failed === 'sign-in';
        put(add(el('div', 'jf-part'), el('p', '', out_of || (in_ ? 'You were signed out. Sign in again to see this job.' : offline() ? 'You are offline. Connect to the internet, then try again.' : 'This job did not load.')), out_of ? null : in_ ? signIn('#feed/' + id) : button('g-btn', 'Try again', function () { delete jobs[id]; detail(one, id); }))); return;
      }
      put(facts(j, r, m));
      if (r) return whole(one, j, r, m, use, put);
      put(waiting()); one.setAttribute('aria-busy', 'true'); if (d && d.shown) return; fetchJob(id); jobs[id].shown = true;
      var mine = jobs[id], late = setTimeout(function () { if (open === id && jobs[id] === mine && one.isConnected && one.hasAttribute('aria-busy')) one.querySelector('.jf-wait').prepend(el('p', 'jf-count', live.textContent = 'Still loading this job.')); }, 4000);
      mine.coming.then(function () { clearTimeout(late); var now = host.querySelector('.jf-one'); if (now && open === id && !editing) { var at = now.contains(document.activeElement) && document.activeElement.className; detail(now, id); if (at !== false) { var f = now.querySelector(at === 'jf-back' ? '.jf-back' : 'h2'); if (f) f.focus({ preventScroll: true }); } } });
    }
    // the resume this job is looked at with: the one they picked, the one made for this job, or the best of the server
    function madeFor(j, r) {
      var have = saved(link(r.job.url)), x = have && have.resumeId && o.resumes().filter(function (q) { return q.id === have.resumeId; })[0]; if (!x || !r.matches.some(function (m) { return m.resume === x.id; })) return '';
      var a = low(x.target_role), b = low(j.title), c = low(r.job.original); return x.target_company && low(x.target_company) === low(j.company) && a && [b, c].some(function (t) { return t && ((' ' + t + ' ').indexOf(' ' + a + ' ') >= 0 || (' ' + a + ' ').indexOf(' ' + t + ' ') >= 0); }) ? x.id : '';
    }
    function resumeFor(j, r) { return picked[j.id] || madeFor(j, r) || r.best; }
    function fetchJob(id) {
      if (jobs[id]) return jobs[id].coming || Promise.resolve(); var all = jobs; all[id] = {};
      // the words of the posting are asked for together with the job, because they stand above the rest: so nothing moves when they come. A server that sends `about` is not asked for them
      var early = tells.about ? null : ask({ action: 'needs', id: id }).catch(function () { return null; });
      return (all[id].coming = ask({ action: 'job', id: id }).then(function (r) {
        if (sent(r.about)) tells.about = true; var d = { data: r, early: early }; if (!early || sent(r.about)) { all[id] = d; return; }
        return Promise.race([early, new Promise(function (y) { setTimeout(y, 1200); })]).then(function (a) { if (a) d.words = a; all[id] = d; });
      }, function (e) { all[id] = { failed: e.why || 'server' }; }));
    }
    function whole(one, j, r, m, use, put) {
      one.removeAttribute('aria-busy'); tells.kind = 'kind' in r.job; tells.shift = 'shift' in r.job;
      var id = j.id, url = link(r.job.url), part = el('div', 'jf-know');
      if (r.job.state === 'closed') put(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company has taken it down.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('g-btn', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      put(about(j, r, url));      // the order (12-30): the facts, what the job is, tailoring, what you have and what they ask for, then what it is checked against, and Save
      var bar = null, last = el('div', 'jf-last'); if (r.job.state !== 'closed') { var next_ = mainFor(j, r, url, use); put(bar = actions(j, r, url, use)); setMain(one, next_); }
      var why = m && pctOf(m) !== null && reasons(m); if (why) part.append(why);
      if (m && m.total) add(part, tags('You have', m.have, ''), asksFor(m));
      else if (!m && r.asks && r.asks.length) part.append(tags('What this job asks for', r.asks, 'jf-chip'));
      else part.append(add(el('div', 'jf-tags'), el('h3', '', 'Few details in this posting'), el('p', '', 'It names no skills, licenses or years we can check. Read the posting before you decide.')));
      put(add(part, last)); if (m) last.append(which(one, j, r, use)); if (bar) last.append(bar.save); if (!last.firstChild) last.remove(); room();
    }
    // how many years they ask for, from the posting's own words: the server counts them in its match number and no longer sends them as a line (12-30). '' when the posting names none, null when its words are not here: then nothing is said about it
    function yearsIn(a) {
      var t = a && (a.posting || a.needs || a.lines), re = /(\d{1,2})\s*(\+)?(?:\s*(?:-|\u2013|to)\s*(\d{1,2}))?\s*(\+)?\s*(?:\([^)]{1,12}\)\s*)?(?:years?|yrs?)\b(?!\s*(?:old|of age))/i; if (!t) return null; var out_ = '';
      plain(t).split(/\n|[.;!?](?=\s)/).some(function (l) { var m = re.exec(l); if (!m || +m[1] < 1 || +m[1] > 20 || /\d$/.test(l.slice(0, m.index)) || /\b(?:we|our|us|company|founded|since|serving|warranty|vest\w*|contract)\b/i.test(l) || !(/experience/i.test(l) || !l.slice(0, m.index).replace(/^[\s\-*\u2022]+/, ''))) return false; out_ = m[1] + (m[3] ? ' to ' + m[3] : m[2] || m[4] ? '+' : '') + (m[1] === '1' && !m[3] && !m[2] && !m[4] ? ' year' : ' years'); return true; }); return out_;
    }
    // plain facts, only from what the server sent. A posting that leaves one out: "Not listed". A fact this server does not send at all is not mentioned
    function facts(j, r, m) {
      var q = r ? r.job : j, all = m ? m.have.concat(m.near, m.miss) : r && r.asks, years = all && all.filter(function (x) { return /\b(year|yr)s?\b/i.test(x); })[0], paper = all && all.filter(function (x) { return /licen[sc]e|certifi/i.test(x); })[0], NONE = 'Not listed', WAIT = {}, said = yearsIn(jobs[j.id] && jobs[j.id].words), d = el('dl', 'jf-facts');
      var miles = [q.miles, j.miles, j.far > 0 ? j.far : null].filter(function (x) { return typeof x === 'number' && x >= 0; })[0];
      [['Pay', pay(j) || NONE], ['Hours', r ? 'kind' in q && (q.kind || NONE) : tells.kind && WAIT], ['Shift', r ? 'shift' in q && (q.shift || NONE) : tells.shift && WAIT], ['Experience', r ? all && (years ? cap(years) : said === null ? false : said || NONE) : WAIT],
        ['Distance', j.remote ? 'Remote' : miles !== undefined ? (miles < 1 ? 'Under a mile' : 'About ' + many(Math.round(miles), 'mile')) : j.place ? '' : NONE], ['Posted', j.posted ? ago(j.posted) : NONE], ['License', paper]]
        .forEach(function (x) { if (x[1]) d.append(add(el('div'), el('dt', '', x[0]), x[1] === WAIT ? add(el('dd'), el('i', 'jf-b')) : el('dd', x[1] === NONE ? 'jf-nl' : '', String(x[1])))); });
      return d;
    }
    function which(one, j, r, use) {      // which resume this is checked against, and another one instead
      var s = el('select'), l = el('label', '', 'Checked against'), rows = o.resumes(), w = el('div', 'jf-resume'); s.id = 'jfResume'; l.htmlFor = s.id;
      rows.forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], q = el('option', '', o.nameOf(x) + (pctOf(got) !== null ? ' (' + pctOf(got) + '%)' : got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); q.value = x.id; s.append(q); });
      s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); }); return add(w, l, s, el('span', 'jf-count'));
    }
    // ---- what they also ask for, and the person's own word on it. It is kept in this browser, under this person, and goes nowhere: no resume, no order, no company
    var OWN = 'atsJobOwn:' + (o.me || ''), own = {};
    try { Object.keys(root.localStorage).forEach(function (k) { if (/^atsJobOwn:/.test(k) && k !== OWN) root.localStorage.removeItem(k); }); own = JSON.parse(root.localStorage.getItem(OWN) || '{}') || {}; } catch (e) { own = {}; }
    root.addEventListener('pagehide', function () { try { if (!root.localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')) root.localStorage.removeItem(OWN); } catch (e) {} });      // signed out: it does not stay behind
    function ownSay(label, text) {
      var k = low(label), was = own[k]; if (text) own[k] = { text: text, at: Date.now() }; else delete own[k];
      try { if (Object.keys(own).length) root.localStorage.setItem(OWN, JSON.stringify(own)); else root.localStorage.removeItem(OWN); return true; } catch (e) { if (was) own[k] = was; else delete own[k]; return false; }
    }
    function asksFor(m) {
      var all = m.miss.map(function (t) { return [t]; }).concat(m.near.map(function (t) { return [t, true]; })); if (!all.length) return null;
      var box_ = el('div', 'jf-tags jf-asks'), ul = el('ul'), note = el('p', 'jf-small', 'Your own answers stay in this browser. They are not on your resume, and we never add them by ourselves.');
      function tell() { note.hidden = !ul.querySelector('.is-said, form'); }
      function draw_(li, label, near, focus) {
        var said = own[low(label)]; if (focus) rebar(open); li.className = said ? 'is-said' : ''; var chip = el('span', 'g-chip ' + (said ? 'jf-chip' : near ? 'jf-chip--near' : 'g-chip--no'), cap(label)), b = button('g-btn jf-did', said ? 'Change' : 'I have done this', function () { ask_(li, label, near); }); b.setAttribute('aria-label', (said ? 'Change your answer: ' : 'I have done this: ') + label);
        li.replaceChildren(chip); add(li, said ? el('span', 'jf-own', 'You said: ' + said.text) : near ? el('span', 'jf-own', 'Not clear on your resume') : null, b); tell(); if (focus) b.focus({ preventScroll: true });
      }
      function ask_(li, label, near) {
        var f = el('form', 'jf-ask'), i = el('input'), l = el('label', '', 'Where and when did you do this?'), bad = el('p', 'jf-bad'), said = own[low(label)], n_ = ++asksFor.n, line = el('div', 'jf-ask__line'), ok = el('button', 'g-btn', 'Keep'); ok.type = 'submit'; f.noValidate = true;
        i.type = 'text'; i.id = 'jfOwn' + n_; i.maxLength = 160; i.autocomplete = 'off'; i.placeholder = 'Brightline, 2021 to 2023'; i.value = said ? said.text : ''; l.htmlFor = i.id; bad.id = i.id + 'bad'; bad.hidden = true;
        add(line, i, ok, button('g-btn', 'Cancel', function () { draw_(li, label, near, true); }), said && button('g-btn', 'Remove', function () { if (!ownSay(label, '')) return no(LOST); draw_(li, label, near, true); live.textContent = 'Your answer is removed.'; }));
        var LOST = 'This browser does not let us keep it.'; function no(words) { bad.textContent = words; bad.hidden = false; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); i.focus(); }
        f.addEventListener('submit', function (e) { e.preventDefault(); var t = i.value.replace(/\s+/g, ' ').trim(); if (t.length < 2) return no('Type where and when, like "Brightline, 2021 to 2023".'); if (!ownSay(label, t)) return no(LOST); draw_(li, label, near, true); live.textContent = 'Kept. It is not on your resume.'; });
        f.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); draw_(li, label, near, true); } });
        li.className = 'is-asking'; li.replaceChildren(el('span', 'g-chip ' + (near ? 'jf-chip--near' : 'g-chip--no'), cap(label)), add(f, l, line, bad)); tell(); i.focus({ preventScroll: true });
      }
      all.forEach(function (x, i) { var li = el('li'); draw_(li, x[0], x[1]); if (all.length > 8 && i >= 6) li.hidden = true; ul.append(li); }); add(box_, el('h3', '', 'They also ask for'), ul);
      if (all.length > 8) box_.append(button('jf-plain', 'Show ' + (all.length - 6) + ' more', function () { var first = ul.querySelector('[hidden]'); ul.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); this.remove(); first.querySelector('button').focus({ preventScroll: true }); }));
      tell(); return add(box_, note);
    }
    asksFor.n = 0;
    async function swap(one, j, r, to) {
      if (!r.matches.some(function (m) { return m.resume === to; })) {
        var s = one.querySelector('#jfResume'), now = one.querySelector('.jf-score'); s.disabled = true; if (now) now.replaceChildren(add(el('span', 'g-ring jf-ring is-wait'), el('span', 'jf-sr', 'Checking this resume')), el('span', 'jf-cap', 'Checking')); one.querySelector('.jf-resume .jf-count').textContent = 'Checking this resume'; one.querySelectorAll('.jf-know .jf-tags, .jf-know .jf-why').forEach(function (x) { x.classList.add('is-old'); });
        try { var a = await ask({ action: 'check', id: j.id, resume: to }); r.matches.push(a.match); } catch (e) { o.say(e.why === 'resume' ? 'That resume has no text to check.' : 'That resume was not checked. Try again.'); if (open === j.id) detail(host.querySelector('.jf-one'), j.id); return; }
      }
      picked[j.id] = to; if (open === j.id) { detail(host.querySelector('.jf-one'), j.id); var q = host.querySelector('#jfResume'); if (q) q.focus(); }
    }

    // ================================================================ save, tailor, open the company's page
    function saved(url) { return o.store && o.store.jobs().filter(function (x) { return x.url && link(x.url) === url; })[0]; }
    function needs(j) { var d = jobs[j.id], e = d.early; d.early = null; return d.words ? Promise.resolve(d.words) : (e || Promise.resolve(null)).then(function (a) { return a || ask({ action: 'needs', id: j.id }); }).then(function (a) { return d.words = a; }); }
    async function keep(j, url, resume) {        // one row in Applications, made once
      var have = saved(url); if (have) return have.id;
      if (jobs[j.id].row && o.store.get(jobs[j.id].row)) return jobs[j.id].row;      // taken out again (Undo, or in Applications): a new row
      var words = await needs(j), id = o.store.newId(); if (saved(url)) return saved(url).id;
      await o.store.add(id, { title: jobs[j.id].data.job.original || j.title, company: j.company, url: url, posting: words.needs, stage: 'saved', resumeId: resume || '' }); jobs[j.id].row = id; return id;
    }
    // ================================================================ the main button, up by the title: one button that says what happens next, and turns into the circle
    // The circle knows nothing itself. It draws what apply.progress() says (assets/apply.js), and that is what our server said last. No clock, no percent, no guess.
    var SVG = 'http://www.w3.org/2000/svg';
    function draw_(tag, at, inside) { var e = document.createElementNS(SVG, tag); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); (inside || []).forEach(function (x) { e.append(x); }); return e; }
    function mainNode() {
      var w = el('div', 'jf-main is-wait'), b = button('g-btn jf-go', null, function () { if (w.press && !w.busy) w.press(); }), a = out('g-btn jf-go jf-go--out', '', '#'), say = el('p', 'jf-step'), or = button('jf-plain jf-or', '', function () { if (w.or) w.or(); }), ring_ = [0, 1, 2, 3].map(function (i) { return draw_('circle', { cx: 24, cy: 24, r: 20, 'class': 'jf-seg', transform: 'rotate(' + (i * 90 - 90 + 13) + ' 24 24)' }); });
      say.setAttribute('role', 'status'); b.append(draw_('svg', { viewBox: '0 0 48 48', 'class': 'jf-circle', 'aria-hidden': 'true', focusable: 'false' }, ring_), el('i', 'jf-dot'), add(el('span', 'jf-go__w'), draw_('svg', { viewBox: '0 0 24 24', 'class': 'jf-check', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M5 12.5l4.5 4.5L19 7.5' })]), el('span')));
      w.b = b; w.a = a; w.say = say; w.orb = or; b.hidden = a.hidden = or.hidden = true; return add(w, el('i', 'jf-b jf-b--main'), b, a, add(el('div', 'jf-main__u'), say, or));
    }
    function mainOf(one) { return one && one.querySelector('.jf-main'); }
    // x: { wait } or { kind, words, name, say, press | url, or: [words, press], done, now, still }.  The button stays the same one, so it can grow into the circle and keeps the focus
    function setMain(one, x) {
      var w = mainOf(one); if (!w) return; x = x || { wait: true }; var url = !x.wait && x.url || '', held = document.activeElement, was = held === w.b || held === w.a, words = x.words || '';
      w.className = 'jf-main' + (x.wait ? ' is-wait' : '') + (x.kind ? ' is-' + x.kind : '') + (x.still ? ' is-still' : ''); w.b.hidden = !!x.wait || !!url; w.a.hidden = !url; w.press = x.press || null; w.or = x.or && x.or[1];
      if (url) { w.a.textContent = words; w.a.href = url; } else { var t = w.b.querySelector('.jf-go__w > span'); if (t.textContent !== words) t.textContent = words; if (x.name) w.b.setAttribute('aria-label', x.name); else w.b.removeAttribute('aria-label'); }
      w.b.querySelectorAll('.jf-seg').forEach(function (s, i) { s.setAttribute('class', 'jf-seg' + (i < x.done ? ' is-done' : i === x.now ? ' is-now' : '')); });
      if (w.say.textContent !== (x.say || '')) w.say.textContent = x.say || ''; w.say.hidden = !!x.or && !x.say; w.orb.hidden = !x.or; w.orb.textContent = x.or ? x.or[0] : ''; if (was) { var f = url ? w.a : w.b; if (held !== f && !f.hidden) f.focus({ preventScroll: true }); }
    }
    function works(say, f) {      // one press at a time; the button says what it is doing
      return async function () {
        var w = mainOf(host.querySelector('.jf-one')), id = open, t = w.b.querySelector('.jf-go__w > span'), had = t.textContent; if (w.busy) return; w.busy = true; w.b.setAttribute('aria-disabled', 'true'); if (say) t.textContent = say;
        try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } w.busy = false; w.b.removeAttribute('aria-disabled'); if (say && t.textContent === say) t.textContent = had; if (open === id) again();
      };
    }
    function again() { var d = open && jobs[open], j = open && jobOf(open), one = host.querySelector('.jf-one'); if (d && d.data && j && one) setMain(one, mainFor(j, d.data, link(d.data.job.url), resumeFor(j, d.data))); }
    // Every real step can be read: it stays for 0.7 s, also when our server was faster or was asked only after two of them. What is shown is always something that has happened: late, never early.
    // Only for the job that is open and only for what changes while they look; a job that is opened shows how it stands, at once
    var lag = null, lagT = 0, STAY = 700;
    function shownStep(j) { return lag && lag.id === j.id ? lag.p : stepOf(j); }
    function slowly(j) {
      var p = stepOf(j), now = Date.now(); if (!p || !lag || lag.id !== j.id || lag.p.id !== p.id) { clearTimeout(lagT); lag = p ? { id: j.id, p: p, at: now } : null; return p; }
      if (lag.p.step === p.step) { lag.p = p; return p; } var left = STAY - (now - lag.at), next = left > 0 ? null : after(lag.p, p); if (next) { lag = { id: j.id, p: next, at: now }; left = next.step === p.step ? 0 : STAY; }
      clearTimeout(lagT); if (left > 0) lagT = setTimeout(function () { if (open !== j.id || editing) return; again(); marks(); rebarIfNew(); room(); }, left + 10); return Object.assign({}, lag.p, { stale: p.stale });
    }
    // the next thing to show on the way to p: the steps in between really happened, they are behind p in the order our server gives
    function after(was, p) {
      var o_ = p.order || [], to = p.step === 'confirmed' ? 4 : o_.indexOf(p.step), at = o_.indexOf(was.step); if (to < 0 || at < 0 && was.step !== 'line' && was.step !== 'later' || to <= at + 1 || !p.names) return p; var k = o_[at + 1]; return Object.assign({}, p, { step: k, done: at + 1, words: p.names[at + 1], ask: 0 });
    }
    function rebarIfNew() { var d = open && jobs[open], j = open && jobOf(open), bar = host.querySelector('.jf-one .jf-bar'); if (d && d.data && j && bar && bar.dataset.now !== nowOf(j, link(d.data.job.url))) rebar(open); }
    var SHORT = { stopped: 'Stopped', failed: 'Not sent', unknown: 'Not confirmed' };
    function stepLook(p) {
      var ap = o.apply(), see = function () { ap.open(p.id); }, last = p.stale ? 'No answer right now. This is the last we know.' : '';
      if (p.step === 'confirmed') return { kind: 'ok', words: 'Sent', name: 'Sent. Their page confirmed it. See this application', say: 'Their page confirmed it', press: see };
      if (p.step === 'needs-you') { var code = /code/i.test(p.words), q = /^Answer \d/.test(p.words); return { kind: 'ask', words: code ? 'Type the code' : q ? p.words : /^Look it over/.test(p.words) ? 'Look it over' : 'Finish it', say: last || (code ? 'They emailed you a code' : q ? 'Then we go on' : p.words.length < 44 ? p.words : 'It needs you'), press: see }; }
      if (SHORT[p.step]) return { kind: 'end', words: p.step === 'unknown' ? 'See how it stands' : 'See what happened', say: last || (/don.t know yet/.test(p.words) ? 'Not known yet' : SHORT[p.step]), press: see };
      var line = p.step === 'line' || p.step === 'later', say = p.step === 'line' ? (/^Handing/.test(p.words) ? p.words : 'Waiting its turn') : p.words;
      return { kind: 'run' + (line ? ' is-line' : ''), words: 'Applying', name: say + (line ? '' : ', step ' + (p.done + 1) + ' of ' + p.of) + '. See this application', say: last || say, done: p.done, now: line ? -1 : p.done, still: p.stale, press: see };
    }
    function canApply(url, resume, have) { var ap = o.apply && o.apply(); return !!(ap && list && list.pro && url && ap.takes(url) && o.store && resume && (!have || have.stage === 'saved')); }
    function matchOf(r, resume) { return r.matches.filter(function (x) { return x.resume === resume; })[0] || null; }
    // what tailoring can do here, from the match alone. made: this resume is the one made for this job
    function caseOf(j, r, resume) { var m = matchOf(r, resume); return !m ? 'none' : madeFor(j, r) === resume ? 'made' : !m.total ? 'few' : m.have.length >= m.total ? 'fit' : m.near.length ? 'help' : 'gap'; }
    function wants(j, r, resume, url) { var c = caseOf(j, r, resume); return !url || c === 'none' ? true : want[j.id] !== undefined ? want[j.id] : c === 'help'; }
    function mainFor(j, r, url, resume) {
      var have = url && saved(url), p = slowly(j), ap = o.apply && o.apply(), soon = o.applySoon && o.applySoon(), known = ap && ap.known ? ap.known() : 'yes';
      if (p) return stepLook(p); if (starting[j.id]) return { kind: 'run is-line', words: 'Applying', name: 'Starting', say: 'Starting', done: 0, now: -1 };
      if (soon || ap && !known) return { wait: true };      // before our server has answered nobody knows if this one is already on its way
      if (ap && known === 'lost' && url && ap.takes(url)) return { kind: 'end', words: 'Try again', say: 'We cannot see your applications right now', press: works('Trying', function () { return ap.look(); }) };
      if (have && have.stage !== 'saved') return { kind: 'end', words: 'See it in Applications', press: function () { root.location.hash = '#job/' + encodeURIComponent(have.id); } };
      var can = canApply(url, resume, have), on = wants(j, r, resume, url), d = deal(), made = caseOf(j, r, resume) === 'made';
      if (on) return { words: (made ? 'Tailor again' : can ? 'Tailor and apply' : 'Tailor my resume') + (d.price ? ', ' + d.price : ''), press: works('Opening', function () { return toTailor(j, url, resume); }), or: d.pack && ['Or 10 for ' + d.pack, o.plan] };
      if (!can) return { words: 'Apply on their site', url: url };
      return { words: 'Apply', press: works('', async function () {
        var bar = host.querySelector('.jf-bar'), agree = bar && bar.agree, id = j.id; address(id); starting[id] = 1; again();      // the address: a reload in the middle comes back to this job
        try { await ap.press({ agree: agree, fresh: !have, feed: id, title: r.job.original || j.title, company: j.company, place: where(j), pay: pay(j), url: url, resume: resume, row: function () { return keep(j, url, resume); } }); } finally { delete starting[id]; marks(); if (open === id) rebar(id); }
      }) };
    }
    // to the Tailor page with this job; its way back leads to this very job (assets/from-dash.js takes the address of the page they left)
    async function toTailor(j, url, resume) { address(j.id); if (o.store && url) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined }); }
    // what tailoring costs this person, from the numbers their dashboard already has. Unknown (the plan did not load): nothing is said about it
    function deal() {
      var x = o.offer && o.offer(), price = (/\$\d+(\.\d\d)?/.exec(o.price()) || [])[0];
      return !x ? { line: '' } : x.kind === 'pro' ? { line: 'Included in your plan. ' + n(x.left) + ' left this month.' } : x.kind === 'pack' ? { line: x.left === 1 ? 'Uses your last resume.' : 'Uses 1 of your ' + n(x.left) + ' resumes. ' + n(x.left - 1) + ' left after this.' } : { line: 'One time. PDF and Word.', price: price, pack: x.pack };
    }
    function names(l, most) { l = l.map(String); if (l.length > most) l = l.slice(0, most - 1).concat(n(l.length - most + 1) + ' more'); return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
    // the offer, honest: tailoring is only called helpful where the resume has something it does not show clearly. The bars count what the resume has: clearly, and clearly plus unclear
    function offerFor(j, r, resume) {
      var m = matchOf(r, resume), c = caseOf(j, r, resume), t = m ? m.total : 0, h = m ? m.have.length : 0, asks = r.asks ? r.asks.length : 0, shows = h ? 'Your resume shows ' + n(h) + ' of the ' + many(t, 'thing') + ' they ask for' : 'Your resume shows none of the ' + many(t, 'thing') + ' they ask for clearly', near = m ? m.near : [], miss = m ? m.miss : [], said = miss.filter(function (x) { return own[low(x)]; });
      if (c === 'none') return ['', 'Tailor it to this job', (asks ? 'They ask for ' + many(asks, 'thing') + '. ' : '') + 'Add your resume, and what you have for this job goes up top, in their words.'];
      if (c === 'made') return ['fit', 'Your resume is tailored to this job', t ? 'It shows ' + n(h) + ' of the ' + many(t, 'thing') + ' they ask for.' : 'It is under Resumes too.'];
      if (c === 'few') return ['', 'Their posting gives few details', 'There is little to compare, so you can send your resume as it is.'];
      if (c === 'fit') return ['fit', 'Your resume already fits this job', (t === 1 ? 'It shows the one thing they ask for.' : 'It shows all ' + n(t) + ' things they ask for.') + ' You can send it as it is.'];
      if (c === 'help') return ['help', 'Tailoring makes this one stronger', (near.length === 1 ? 'One more is there, but not clear: ' : n(near.length) + ' more are there, but not clear: ') + names(near, 4) + '. We say ' + (near.length === 1 ? 'that' : 'those') + ' in their words.'];
      return ['', 'They ask for ' + many(miss.length, 'thing') + ' your resume does not show', cap(names(miss, 4)) + '. Tailoring cannot add what you have not done. ' + (said.length ? 'You said you have done ' + names(said, 3) + ', so add it to your resume first.' : 'If you have done ' + (miss.length === 1 ? 'it' : 'any of it') + ', tell us below.')];
    }
    // the two bars, only where tailoring helps. Now: what the resume shows clearly. Tailored: that, and what our check finds in it but not clearly (near). What is missing is in neither
    function lift(m) {
      var d = el('dl', 'jf-lift'); [['Your resume now', m.have.length, ''], ['Tailored', m.have.length + m.near.length, 'is-after']].forEach(function (x) { var i = el('i', x[2]); i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--v', 100 * x[1] / m.total + '%'); d.append(add(el('div'), el('dt', '', x[0]), i, el('dd', '', n(x[1]) + ' of ' + n(m.total)))); }); return d;
    }
    // the one number from outside: its words, source and link come from assets/sell-facts.js, never from here
    var factsAsk = null; function studyLine() {
      var p = el('p', 'jf-proof'); p.hidden = true; function fill() { var f = root.ATSFacts && root.ATSFacts.facts.tailored; if (!f || !link(f.link)) return; var a = out('', 'See the study', f.link); a.title = f.source; p.replaceChildren(f.short + ' ', a); p.hidden = false; }
      if (root.ATSFacts) fill(); else { factsAsk = factsAsk || new Promise(function (yes) { var s = el('script'); s.src = root.ATSFile ? root.ATSFile('sell-facts.js') : '/assets/sell-facts.js?v=20261230b'; s.onload = yes; s.onerror = function () { factsAsk = null; }; document.head.append(s); }); factsAsk.then(fill); } return p;
    }
    function nowOf(j, url) { var have = url && saved(url), p = shownStep(j), ap = o.apply && o.apply(); return JSON.stringify([o.offer ? o.offer() : 0, !!ap, o.applySoon ? o.applySoon() : 0, ap && ap.known ? ap.known() : 0, p ? [p.stale, p.stale && p.words, p.step === 'opening' || p.step === 'answers' || p.step === 'resume' || p.step === 'sending' ? 'run' : p.step, p.step === 'line' || !/^(opening|answers|resume|sending)$/.test(p.step) ? p.words : ''] : '', have ? have.stage : '', ap && ap.allowed ? ap.allowed() : 0]); }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), up = el('div', 'jf-up'), words = el('div', 'jf-up__w'), acts = el('div', 'jf-acts'), under = el('div', 'jf-under'), keep_ = bar.save = el('div', 'jf-keep'), have = saved(url), ap = o.apply && o.apply(), p = shownStep(j), past_ = have && have.stage !== 'saved', c = caseOf(j, r, resume), d = deal(), x = offerFor(j, r, resume);
      bar.dataset.now = nowOf(j, url);
      function busy(b, say, f) { return async function () { if (b.disabled) return; var was = b.textContent; b.style.minWidth = b.offsetWidth + 'px'; b.disabled = true; b.textContent = say; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } b.disabled = false; b.textContent = was; b.style.minWidth = ''; }; }
      if (p) {      // it is on its way, or over: the offer makes room for what is going on, in full words
        var run = /^(opening|answers|resume|sending)$/.test(p.step), full = p.stale && p.step !== 'confirmed' ? 'We cannot reach our server right now. The last we know: ' + p.words.replace(/\.$/, '') + '.' : p.step === 'confirmed' ? 'Their page confirmed it. You find it under Applications.' : run ? 'You can leave this page. It goes on, and we tell you when it needs you.' : /^Handing/.test(p.words) ? 'Keep this page open for a moment, until our server has it.' : p.step === 'line' ? p.words + '. You can leave this page, it keeps its place.' : p.step === 'later' ? p.words + ', because today\u2019s limit is reached. It starts by itself.' : p.step === 'needs-you' ? 'It waits for you: ' + p.words.charAt(0).toLowerCase() + p.words.slice(1).replace(/\.$/, '') + '.' : p.words;
        up.classList.add('is-go', p.step === 'confirmed' ? 'is-fit' : p.step === 'needs-you' ? 'is-help' : 'is-calm'); add(words, el('b', '', 'Your application'), el('p', '', full)); add(up, words, button('g-btn', 'See it', function () { ap.open(p.id); }));
      } else if (past_) up = null;
      else {
        up.classList.add('is-' + (x[0] || 'calm')); add(words, el('b', '', x[1]), c === 'help' ? lift(matchOf(r, resume)) : null, el('p', '', x[2]), c === 'help' ? studyLine() : null); up.append(words);
        if (c !== 'none' && url) {
          var l = el('label', 'jf-switch'), i = el('input'); i.type = 'checkbox'; i.setAttribute('role', 'switch'); i.checked = wants(j, r, resume, url); i.addEventListener('change', function () { want[j.id] = i.checked; tail(); again(); room(); }); add(l, i, el('i'), el('span', '', c === 'made' ? 'Tailor it again' : 'Tailor my resume for this job')); up.append(add(el('div', 'jf-up__s'), l, d.line && el('small', '', d.line)));
        } else if (d.line) words.append(el('small', '', d.line));
      }
      function tail() {
        var on = wants(j, r, resume, url), can = !p && canApply(url, resume, have), save = null, held = keep_.contains(document.activeElement); acts.replaceChildren(); keep_.replaceChildren(); under.replaceChildren(); bar.agree = null;
        if (on && !can && !p && !past_ && url) acts.append(out('g-btn', 'Apply on their site', url));
        if (o.store && url && !have) { save = button('g-btn', 'Save'); save.addEventListener('click', busy(save, 'Saving', async function () { await keep(j, url, resume); marks(); rebar(j.id); again(); var a = host.querySelector('.jf-saved'); if (a) a.focus({ preventScroll: true }); live.textContent = 'Saved to Applications.'; })); }
        else if (have && !past_ && !p) { save = el('a', 'g-btn jf-saved', 'Saved'); save.href = '#job/' + encodeURIComponent(have.id); save.setAttribute('aria-label', 'Saved. See this job in Applications'); }
        if (save) keep_.append(save); keep_.hidden = !save; acts.hidden = !acts.firstChild;
        if (can && !on) {      // what goes along, and their yes, before the press
          var agree = ap.agree && ap.agree({ company: j.company }), mine = el('a', '', 'My answers'); mine.href = '#answers'; bar.agree = agree; add(under, agree, add(el('p', 'jf-small jf-kept'), 'We fill in the form with your resume and ', mine, agree ? '.' : '. You press Send.'));
        } else if (can) under.append(el('p', 'jf-small', 'You see the new resume first. Then you come back here and press Apply.'));
        else if (!p && !past_ && url && !list.pro && o.launched && o.launched()) under.append(button('jf-plain jf-pro', 'Pro fills in and sends it for you', o.plan));
        if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'We could not check if this job is still open. Their own page says so.')); under.hidden = !under.firstChild; if (held && save) save.focus({ preventScroll: true });
      }
      tail(); return add(bar, up, acts, under);
    }
    // the part under the facts again, when something about it changed. The rest of the job stays where it is
    function rebar(id) {
      var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), d = jobs[id], j = open === id && d && d.data && jobOf(id); if (!bar || !j) return;
      var at = bar.contains(document.activeElement), sw = at && document.activeElement.type === 'checkbox', next = actions(j, d.data, link(d.data.job.url), resumeFor(j, d.data)); next.style.setProperty('--jf-age', age(partAt)); var tall = bar.offsetHeight; var kept_ = one.querySelector('.jf-keep'), at_ = kept_ && kept_.contains(document.activeElement); bar.replaceWith(next); soften(next, tall, bar); if (kept_) kept_.replaceWith(next.save); if (at_) { var k_ = next.save.querySelector('button, a') || one.querySelector('h2'); if (k_) k_.focus({ preventScroll: true }); } if (at) { var f = sw && next.querySelector('.jf-switch input') || next.querySelector('button, a') || mainOf(one).b; f.focus({ preventScroll: true }); }
    }
    // what stands under it moves along, it does not jump
    // and where the box says something else now (the offer, then the application), a picture of the old one fades over the new one
    function soften(n_, from, old) {
      if (calm_.matches || !n_.animate || !from) return; var to = n_.offsetHeight, kind = function (x) { x = x.querySelector('.jf-up'); return x ? x.classList.contains('is-go') : null; }, turn = kind(old) !== kind(n_); if (turn) { mute(old); old.dataset.t = Date.now(); old.classList.add('jf-was', 'jf-was--box'); n_.append(old); setTimeout(function () { old.remove(); }, 200); } else { var g_ = old.querySelector('.jf-was--box'); if (g_ && Date.now() - g_.dataset.t < 170) { g_.style.animationDelay = g_.dataset.t - Date.now() + 'ms'; n_.append(g_); setTimeout(function () { g_.remove(); }, 180); } }      // drawn again meanwhile: it goes on fading, it does not start over
      if (Math.abs(to - from) > 2) n_.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: 420, easing: 'cubic-bezier(.22,.9,.3,1)' });
    }
    // a phone: the main button is a bar at the bottom. The page keeps room for it, and it stands on top of the line about the other applications
    function room() {
      var html = document.documentElement, w = mainOf(host.querySelector('.jf-one')), bar = document.querySelector('.ap-bar'), p = open && jobOf(open) && stepOf(jobOf(open)); html.toggleAttribute('data-job-alone', !!p && going.every(function (x) { return x.id === p.id || x.step === 'confirmed'; }));
      host.style.setProperty('--jf-under', (bar && bar.getClientRects().length ? bar.offsetHeight : 0) + 'px'); html.style.setProperty('--jf-dock', (phone() && w && w.getClientRects().length ? w.offsetHeight : 0) + 'px');
    }
    // ---- about this job: the start of the posting, what they do there, and the way to the whole of it on the company's own page. The employer's whole text is never printed here
    function about(j, r, url) {
      var box_ = el('section', 'jf-about'), h = el('h3', '', 'About this job'), hold = el('div'), id = j.id, site = url && out('jf-src', 'Read the full posting on ' + (j.company ? j.company + (/s$/i.test(j.company) ? '\u2019' : '\u2019s') : 'the company\u2019s') + ' site', url); h.id = 'jfAbout'; h.tabIndex = -1; box_.setAttribute('aria-labelledby', 'jfAbout'); add(box_, h, hold);
      function line() { var l = el('div', 'jf-about__l'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) l.append(arguments[i]); return l; }
      function list_(items) { var u = el('ul'); items.forEach(function (t, i) { var li = el('li', '', t); if (i > 3) li.hidden = true; u.append(li); }); return u; }
      function show(x) {
        hold.removeAttribute('aria-busy'); if (!x.start && !x.duties.length && x.lines.join('').length < 20) return hold.replaceChildren(el('p', '', 'We do not have the words of this posting.' + (url ? ' Read it on their site.' : '')), line(site));
        var words = x.start && el('p', 'jf-about__s', x.start), ul = x.duties.length ? list_(x.duties) : x.lines.length > 1 ? list_(x.lines) : null, b = button('g-btn', '', function () { jobs[id].full = !jobs[id].full; fold(); if (!jobs[id].full && h.getBoundingClientRect().top < 90) h.scrollIntoView({ block: 'nearest' }); }), l = line(b, site);
        hold.replaceChildren(); add(hold, words, x.asks && el('p', '', 'They only list what they ask for.'), x.duties.length ? el('h4', '', 'What you do') : null, ul || (x.lines.length ? el('p', '', x.lines[0]) : null), l);
        // more: a fifth and sixth duty, or on a phone a start of more than three lines
        function fold() { var full = !!jobs[id].full, more = ul ? [].slice.call(ul.children, 4) : []; box_.classList.toggle('is-full', full); more.forEach(function (li) { li.hidden = !full; }); b.textContent = full ? 'Show less' : 'Show more'; b.setAttribute('aria-expanded', String(full)); b.hidden = !more.length && !full && !(words && words.scrollHeight > words.clientHeight + 3); if (!l.querySelector(':scope > :not([hidden])')) l.hidden = true; }
        fold(); if (!words || !phone()) return; root.requestAnimationFrame(function () { if (words.isConnected) fold(); });      // on the page now, so its lines can be counted
      }
      function cut(a) { return jobs[id].read = jobs[id].read || read(a && (a.posting || a.lines) || '', { title: r.job.original || j.title, company: j.company }); }
      function get() {
        hold.setAttribute('aria-busy', 'true'); hold.replaceChildren(add(el('div', 'jf-about__w'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b')));
        needs(j).then(function (a) { show(cut(a)); }, function () { hold.removeAttribute('aria-busy'); hold.replaceChildren(el('p', '', 'The words of the posting did not load.'), line(button('g-btn', 'Try again', get), site)); });
      }
      var own_ = sent(r.about); if (own_) show(own_); else if (jobs[id].words) show(cut(jobs[id].words)); else get(); return box_;
    }
    document.addEventListener('atshack:apply', function (e) { going = Array.isArray(e.detail) ? e.detail : []; }); if (root.ResizeObserver) new root.ResizeObserver(function () { root.requestAnimationFrame(function () { if (phone()) room(); }); }).observe(host);
    out_ = past(); wide.addEventListener('change', function () { if (!editing) draw(); });

    return {
      show: function (id) {
        id = +id || 0; var was = open; for (var hop = 0; list && id && !has(list, id) && instead[id] !== undefined && hop < 50; hop++) id = instead[id];
        if (/^#feed\/\d/.test(root.location.hash) && root.location.hash !== '#feed/' + id && instead[+root.location.hash.slice(6)] !== undefined) root.history.replaceState(root.history.state, '', id ? '#feed/' + id : '#feed'); setTimeout(tell); if (seen && behind) renew();
        if (!seen) { open = id; load(); return; }
        if (!list || editing) return;
        if (id && !jobOf(id)) { bring(id).then(function (g) { if (root.location.hash !== '#feed/' + id || !list || editing) return; if (g) open = id; else lostJob(id); draw(); if (phone()) root.scrollTo(0, 0); }); return; }      // not on the pages loaded so far
        if (!phone()) { if (id && id !== open) { open = id; draw(); } return; }
        if (id === was) return; open = id; draw();
        if (id) { root.scrollTo(0, 0); var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true }); }
        else { root.scrollTo(0, top); var b = host.querySelector('.jf-job[data-id="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
      },
      moved: moved,
      back: function (id) { id = +id; var at = id; for (var hop = 0; at && at !== open && instead[at] !== undefined && hop < 50; hop++) at = instead[at]; if (id && at === open) { wish = { id: id, at: open }; if (id !== open && list && has(list, id)) { behind = true; renew(); } } },      // Undo: that job is about to come back
      paint: function () {
        if (!list || editing) return; marks(); var d = open && jobs[open], url = d && d.data && link(d.data.job.url), j = open && jobOf(open); if (url === false || !d || !d.data || !j) return;
        var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), use = resumeFor(j, d.data); if (!one || !mainOf(one)) { if (one && stepOf(j)) detail(one, open); return; } setMain(one, mainFor(j, d.data, url, use)); if (bar && bar.dataset.now !== nowOf(j, url)) rebar(open); room();
      },
      stale: function () { seen = false; }
    };
  }
  root.ATSJobFeed = { mount: mount, read: read };
})(window);
