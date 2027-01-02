/* assets/job-feed.js (12-30): the "Jobs for you" tab of the dashboard. What the person looks for, the open jobs that fit, and one job with what is
 * on their resume and what is not. The server (api.atshack.com/job-feed, server/job-feed) decides who sees it and what a plan may see; this file only draws its answers.
 *
 * var feed = ATSJobFeed.mount(o)    o = { host, ask(body) -> Promise of the server's answer, on(yes, total), resumes() -> rows, nameOf(r), text(id) -> Promise,
 *   store: the person's jobs (assets/jobs.js) or null, tailor({ job, posting, resume }), plan(), say(text, actions),
 *   price() -> ' for $1', ', 1 credit' or '',   offer() -> { kind: 'pro' | 'pack' | 'one', left, pack: '$5', until: 'Jan 19' when the month's 50 come back } or null when the plan did not load,
 *   apply() -> assets/apply.js or null,   applySoon() -> true while it is still being fetched,   launched() -> true once applying is open to every Pro member }
 * The look: assets/glide.css (g-*), the page's own names are jf-*.
 * feed.show(id)   the tab was opened; id: one job      feed.stale()   the resumes changed: ask again when it is next shown      feed.jobs()   the jobs loaded so far: [{ id, title, company, place, pct, url }], for the jump box and Autopilot
 * From 901 px the list and the job scroll on their own and the page stands still; a phone shows one of them and the page scrolls. Up, Down, J and K go through the list.
 *
 * "About this job" shows a short start of the posting's own words: `about` from the server ({ start, duties }), or, while a server does not send it, the same cut from its answer to `needs` by read() below. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PRO = 'Go Pro, $15 a month', PHONE = '(max-width:900px)';
  var FAILED = { gone: 'This job is no longer listed.', limit: 'This job is not one of your free jobs today.' }, GO = 'g-btn g-btn--go', NAVY = 'g-btn g-btn--main';      // yellow only for tailoring, applying and paying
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
  // the same in a row of the list: $56k to $64k. Only where nothing is lost by it, else the full words
  function payShort(j) {
    var a = +j.pay_min || 0, b = +j.pay_max || 0; if (j.pay_unit !== 'year' || [a, b].some(function (v) { return v && (v < 10000 || v % 100); })) return pay(j);
    return pay(j).replace(/\$([\d,]+)/g, function (_, v) { return '$' + +v.replace(/,/g, '') / 1000 + 'k'; }).replace(/ a year$/, '');
  }
  function ago(v) {
    var p = v.split('-'), d = new Date(+p[0], p[1] - 1, +p[2]), t = new Date(), days = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d) / 86400000);
    return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 30 ? days + ' days ago' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function posted(v) { var a = v && ago(v); return !a ? 'Date not given' : 'Posted ' + (/^[TY]/.test(a) ? a.toLowerCase() : a); }
  // the company's first letter (assets/tile.js, the same on every page), on a quiet light tile
  function tile(name) { var e = el('span', 'g-tile jf-tile', root.ATSTile.letter(name) || '?'); e.setAttribute('aria-hidden', 'true'); return e; }
  function where(j) { return j.remote ? 'Remote' + (j.place ? ' (' + j.place + ')' : '') : j.place || ''; }
  // near + remote = all, over the whole search. Null: the server does not say it yet, or there is only one side to look at
  function sides(l) { var c = l.counts, f = function (x) { return typeof x === 'number' && x > 0; }; return c && f(c.near) && f(c.remote) && f(c.all) && l.prefs.remote !== 'no' && l.prefs.remote !== 'only' ? c : null; }
  var links = new Map(); function link(v) { var had = links.get(v), u; if (had !== undefined) return had; try { u = new URL(v); u = u.protocol === 'https:' ? u.href : ''; } catch (e) { u = ''; } if (links.size > 2000) links.clear(); links.set(v, u); return u; }      // remembered: every row is compared with every application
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
    var host = o.host, list = null, open = 0, jobs = {}, sort = 'new', adding = false, editing = false, turn = 0, seen = false, picked = {}, top = 0, wide = root.matchMedia(PHONE);
    var head = el('div', 'jf-head'), body = el('div', 'jf-body'), live = el('p', 'jf-live'); live.setAttribute('role', 'status');
    // a refresh starts with what was on the screen (assets/so-attrib.js put it back): it stays until the new list is here, with nothing to press meanwhile
    var was_ = host.querySelector('.jf-body .jf-job') && [host.querySelector('.jf-head'), host.querySelector('.jf-body')], kept_ = !!(was_ && was_[0]); if (kept_) { head.append.apply(head, was_[0].childNodes); body.append.apply(body, was_[1].childNodes); split(); head.inert = body.inert = true; }
    // they went to the company's own page: Applications asks "Did you apply?" (assets/jobs-page.js)
    host.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[target]'), j = a && a.textContent.trim() === 'Apply on their site' && jobOf(open); if (j) document.dispatchEvent(new CustomEvent('atshack:went', { detail: { id: j.id, title: j.title, company: j.company, url: a.href } })); });
    host.replaceChildren(head, body, live); var starting = {}, going = [];      // starting: Apply was pressed, our own row is being made. going: every application, as assets/apply.js told it last
    var phone = function () { return wide.matches; }, tells = { kind: true, shift: true };      // tells: which facts this server sends, so a waiting job keeps room for those only
    host.classList.add('jf');
    function single(yes) { host.classList.toggle('is-job', yes); document.documentElement.toggleAttribute('data-job', yes); }      // a phone shows one job alone, its main button in a bar at the bottom
    function fill(x) { body.replaceChildren(x); split(); }
    function split() { host.classList.toggle('is-split', !!body.firstElementChild && body.firstElementChild.classList.contains('jf-grid')); }      // the two panels are there: from 901 px they fill the screen
    var KEEP = 'atsJobSide:' + (o.me || ''), side = 'all'; try { var kept = root.localStorage.getItem(KEEP); if (kept === 'near' || kept === 'remote') side = kept; } catch (e) {}      // All, Near you or Remote, as this person left it
    function query(page) { var q = { action: 'list', sort: sort }; if (side !== 'all') q.where = side; if (type !== null) q.type = type; if (page) q.page = page; return q; }
    var type = null;      // several kinds of work: which one is looked at, null for all of them
    // the job beside the list, its order and kind of work, as this person left them in this browser tab: a reload, or coming back later, starts from there. A phone starts from its list. A link to a job goes before it
    var LEFT = 'atsJobOpen:' + (o.me || ''), from_ = null, deep = 0;      // from_: the job we start from until the list says if it is still in it. deep: how many further pages were loaded then
    if (!phone()) try { var left__ = JSON.parse(root.sessionStorage.getItem(LEFT) || 'null'); if (left__ && +left__.id > 0) { open = +left__.id; deep = Math.min(9, +left__.page || 0); if (/^(new|best|near)$/.test(left__.sort)) sort = left__.sort; if (Number.isInteger(left__.type)) type = left__.type; } } catch (e) {}
    root.addEventListener('pagehide', function () { if (!list || phone()) return; try { if (open) root.sessionStorage.setItem(LEFT, JSON.stringify({ id: open, page: list.page || 0, sort: sort, type: type })); else root.sessionStorage.removeItem(LEFT); } catch (e) {} });
    if (kept_) host.querySelectorAll('[data-at]').forEach(function (x) { x.scrollTop = +x.dataset.at; x.removeAttribute('data-at'); });
    // the job we start from is not on the first page: the pages that were there too, or the first page alone when it is in none of them
    async function further(r) {
      if (!deep || !(r.more > 0)) return r; var l = Object.assign({}, r, { jobs: r.jobs.slice() }), ps = []; for (var p = 1; p <= deep; p++) ps.push(ask(query(p)));
      try { (await Promise.all(ps)).forEach(function (x, i) { if (!Array.isArray(x.jobs) || i && !(l.more > 0)) return; x.jobs.forEach(function (j) { if (!has(l, j.id)) l.jobs.push(j); }); l.page = i + 1; l.more = x.more; }); } catch (e) { return r; }
      return has(l, open) ? l : r;
    }
    function kinds(l) { return Array.isArray(l.types) && l.types.length > 1 ? l.types : null; }
    function kindOf(l) { var t = kinds(l); return t && t.some(function (x) { return x.key === l.type; }) ? l.type : null; }
    function sumOf(l) { var t = kinds(l); return t ? t.reduce(function (a, x) { return a + (x.counts && x.counts.all || 0); }, 0) : sides(l) ? l.counts.all : l.total; }
    function asIt() { sort = list.sorted; side = list.asked; type = list.kind; remember(); marked(); }      // the buttons as the list on the page was asked
    function marked() {      // the pressed button and the order, as they are asked now
      [['jf-types', type], ['jf-where', side]].forEach(function (x) { host.querySelectorAll('.' + x[0] + ' button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === String(x[1]))); }); }); var s = host.querySelector('.jf-sort select'); if (s) s.value = sort;
    }

    // ================================================================ what was on the page stays until what comes is here. The one rule for the list and for the job beside it:
    //   seen before: it is there in the next frame, and our server is asked quietly if it still holds.   Not here yet: the old one keeps its place at full strength, from LATE on a little lighter, and goes in one step. Never grey bars over something that was there
    // Lists are kept in this page's memory only, for this person: nothing is written down. They go when the search, a resume, the plan or an application changes (drop), or when our server's answer says so (sign)
    var LATE = 300, shelf = {}, cv = 0, jobsOf = 0, sign = '', era = 0, onWay = {}, G = null, checkT = 0, aheadT = 0, aheadFor = -1, aheadAt = 0;      // cv: how often the resumes changed here, jobsOf: the resumes the kept jobs were compared with. G: the grid this file drew. onWay: sides asked for ahead, not here yet
    function drop() { shelf = {}; onWay = {}; era++; clearTimeout(checkT); }
    // kept lists are for the person this page was opened for: signed out, or somebody else signed in from another tab, and they are gone
    function mineStill() { try { var t = JSON.parse(root.localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null'); t = t && (t.currentSession || t); return !!t && (!t.user || !o.me || t.user.id === o.me); } catch (e) { return false; } }
    function keyOf(where_) { return JSON.stringify([sort, where_ || side, type]); }
    function put_by(r, of) {      // of: the era it was asked in. False: it is of another search, plan or day than the lists here
      if (of !== era || !mineStill()) return false; var s = JSON.stringify([r.prefs, r.pro, r.free, r.resumes, r.loaded_at]); if (s !== sign) { if (Object.keys(shelf).length) drop(); sign = s; } r.at = Date.now(); shelf[JSON.stringify([r.sorted, r.asked, r.kind])] = r; return true;
    }
    function onPage() { return !!G && G.isConnected; }
    function fade(x, still) { return setTimeout(function go() { if (document.documentElement.hasAttribute('data-again')) return setTimeout(go, LATE); if (still()) x.classList.add('is-late'); }, LATE); }      // data-again: right after a refresh nothing glides (assets/so-attrib.js), it would snap
    function wake(x) { x.classList.remove('is-late'); }      // what just came is as light as what it replaces, and comes up from there (--jf-late in job-feed.css)
    function free() { body.removeAttribute('aria-busy'); body.inert = false; wake(body); }
    // a press on All, Near you, Remote, a kind of work or an order
    function turnTo() {
      if (!mineStill()) drop(); var had = onPage() && jobsOf === cv && shelf[keyOf()]; if (!had) return load(true); turn++; clearTimeout(checkT);
      if (had !== list) { var other = list.asked !== had.asked || list.kind !== had.kind; list = had; draw(true, other); } marked(); free(); if (behind) renew(); else checkT = setTimeout(function () { if (list === had && Date.now() - had.at > 10000 && looking()) renew(); }, 400);      // pressed to and fro: only where they stop is looked at again
      return Promise.resolve();
    }
    function looking() { return !document.hidden && host.getClientRects().length > 0 && !editing; }
    // the other sides, once, after the first list is in: one question at a time, never for a page nobody looks at. Refused or unsure: left for the press
    function ahead() { clearTimeout(aheadT); if (aheadFor !== era) aheadT = setTimeout(others, Math.max(700, aheadAt + 30000 - Date.now())); }
    async function others() {
      if (aheadFor === era || !list || !sides(list) || !looking() || body.hasAttribute('aria-busy')) return; var of = era, order = sort, kind = type, still = function () { return of === era && order === sort && kind === type && looking(); }; aheadFor = era; aheadAt = Date.now();
      try {
        for (var i = 0, all = ['all', 'near', 'remote']; i < 3; i++) {
          var s = all[i], k = keyOf(s); if (s === side || shelf[k]) continue; if (!still()) return; var q = query(); if (s === 'all') delete q.where; else q.where = s;
          var r = await (onWay[k] = ask(q)); delete onWay[k]; if (of !== era || r.checking || r.need) return; r.sorted = order; r.asked = s; r.kind = kindOf(r); if (!put_by(r, of) || of !== era) return;
          var first = r.jobs[0]; if (phone() || !first || has(r, open) || jobs[first.id] || !still()) continue; await fetchJob(first.id); if (jobs[first.id] && jobs[first.id].failed && open !== first.id) delete jobs[first.id];      // the job that opens with it
        }
      } catch (e) { onWay = {}; }
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) ahead(); });
    function titles(p) { return Array.isArray(p.titles) && p.titles.length ? p.titles.slice() : String(p.title || '').split(/\s*[,;]\s*/).filter(Boolean); }
    function sideOf(l) { return sides(l) && (l.where === 'near' || l.where === 'remote') ? l.where : 'all'; }

    async function ask(body) {
      var r = await o.ask(body); if (r && r.ok) return r;
      var e = new Error((r && r.why) || 'server'); e.why = r && r.why; e.after = r && r.after; throw e;
    }

    // ================================================================ loading, and what can go wrong
    function bones() {
      var g = el('div', 'jf-grid'), side_ = el('div', 'jf-side'), a = el('div', 'g-card jf-card jf-list'), roll = el('div', 'jf-roll'), b = el('div', 'g-card jf-card jf-one'); a.setAttribute('aria-hidden', 'true'); b.setAttribute('aria-hidden', 'true');
      a.append(add(el('div', 'jf-sorted'), el('i', 'jf-b')), roll); for (var i = 0; i < 9; i++) add(roll, add(el('div', 'jf-bone'), el('i'), add(el('span'), el('i'), el('i'), el('i'))));
      add(b, add(el('div', 'jf-t'), el('i', 'jf-tile jf-b'), add(el('div', 'jf-t__w'), el('i', 'jf-b jf-b--h'), el('i', 'jf-b')), el('i', 'jf-ring jf-b'), el('i', 'jf-b jf-b--main')), el('i', 'jf-b jf-b--up'), waiting()); side_.append(a); add(g, side_, b); return g;
    }
    function waiting() { var w = el('div', 'jf-wait'); w.setAttribute('aria-hidden', 'true'); return add(w, add(el('div', 'jf-about__w'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b'), el('i', 'jf-b')), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--btn')), add(el('div', 'jf-acts'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'), el('i', 'jf-b jf-b--chip'))); }
    function signIn(to) { var a = el('a', NAVY, 'Sign in'); a.href = '/login.html?next=' + encodeURIComponent('/account.html' + to); return a; }
    function offline() { return root.navigator.onLine === false; }
    function box(title, words, buttons) { var c = el('section', 'g-card jf-card jf-say'); add(c, el('h2', '', title), el('p', '', words)); if (buttons) c.append(add(el('div', 'jf-acts'), buttons[0], buttons[1], buttons[2])); return c; }
    function broken(e) {
      drop();
      if (e.why === 'off') { o.on(false); return; }
      head.replaceChildren(el('h1', '', 'Jobs for you'));
      if (e.why === 'sign-in') { return fill(box('You were signed out', 'Sign in again to see your jobs.', [signIn('#feed')])); }
      var off = offline();
      fill(box('The jobs did not load', off ? 'You are offline. Connect to the internet, then try again.' : e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : e.why === 'slow' || e.why === 'busy' ? 'The job list is very busy right now. Try again in a minute.' : 'The job list is not answering right now. The rest of your dashboard works. Try again in a few minutes.', [button(NAVY, 'Try again', function () { load(); })]));
    }
    // how much room the buttons of the search took the last time on a screen this wide: the line that stands there while the list loads takes the same
    var ROOM = 'atsJobHead'; function roomFor() { try { var x = (root.localStorage.getItem(ROOM) || '').split(' '), p = head.querySelector('.jf-look'); if (p && +x[0] === root.innerWidth && +x[1] > 20 && +x[1] < 300) p.style.minHeight = +x[1] + 'px'; } catch (e) {} }
    function roomIs() { var x = head.querySelector('.jf-chips'); if (x && x.offsetHeight) try { root.localStorage.setItem(ROOM, root.innerWidth + ' ' + (x.offsetHeight + (phone() ? -2 : 0))); } catch (e) {} }
    async function load(calm, other) {      // calm: everything stays on the page until the new list is here. other: it is for another search, so there is nothing to press in the old one meanwhile
      var mine = ++turn; seen = true; behind = false; other = other || !!owed; needFacts(); body.setAttribute('aria-busy', 'true'); calm = calm === true && !!list && onPage(); var of = era, now_ = cv, into = calm && !other && jobsOf === cv ? jobs : {}, dim = calm && fade(body, function () { var on = mine === turn && body.hasAttribute('aria-busy'), h = on && other && head.querySelector('h1'); if (h) h.textContent = 'Looking for jobs'; return on; }); body.inert = kept_ || !!(calm && other); if (from_ && phone()) from_ = null, open = 0;
      if (!calm && !kept_) single(false); if (!calm && !kept_) head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), el('p', 'jf-look', 'Looking for jobs that fit')), el('i', 'jf-b jf-b--btn')); if (!calm && !kept_) fill(bones());
      if (!calm && !kept_) roomFor();
      var late = setTimeout(function () { if (!calm && !kept_ && mine === turn && head.querySelector('.jf-title p')) { head.querySelector('.jf-title p').textContent = 'Still looking. This can take some seconds.'; live.textContent = 'Still looking. Your first search can take some seconds, because every job is checked against your resume.'; } }, 2500);      // one line on the page, so nothing under it moves
      try {
        for (var go = 0; ; go++) {
          var k = keyOf(), r = await (!go && onWay[k] || ask(query())); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw Object.assign(new Error('slow'), { why: 'slow' });
          if (!calm && !kept_) head.querySelector('.jf-title p').textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = owed = null; o.on(true, 0); form(r.start || {}); return; }
        if (from_) {      // the job that was open: it stays when it is in this list, else the first one, over a kept picture together with its details
          if (!has(r, open)) r = await further(r); if (mine !== turn) return; if (!has(r, open)) open = 0;
          if (!open && kept_ && r.jobs.length) await Promise.race([fetchJob(r.jobs[0].id, into), new Promise(function (y) { setTimeout(y, 2500); })]); if (mine !== turn) return; from_ = null;
        }
        r.sorted = sort; r.asked = side; r.kind = type = kindOf(r);
        var next_ = !calm || phone() || !r.jobs.length ? 0 : !has(r, open) ? (other || list.asked !== side || list.kind !== type) && r.jobs[0].id : into !== jobs && open; if (next_) { await Promise.race([fetchJob(next_, into), new Promise(function (y) { setTimeout(y, LATE); })]); if (mine !== turn) return; }      // the first job of this side comes with its list when it is quick
        var turned = calm && (other || list.asked !== side || list.kind !== type); list = r; owed = null; editing = false; newJobs(into, now_); put_by(r, of); if (!calm && open && !has(r, open)) { await bring(open); if (mine !== turn) return; if (!jobOf(open)) lostJob(open); } o.on(true, sumOf(r)); draw(calm, turned); ahead();
      } catch (e) {
        if (mine !== turn) return; if (!calm || other || e.why === 'off' || e.why === 'sign-in') return broken(e);
        asIt(); draw(true); o.say(e.why === 'often' ? 'That was a lot of searches in a short time. Wait half a minute, then try again.' : 'The list did not change. Try again in a minute.');
      }
      finally { clearTimeout(late); clearTimeout(dim); if (kept_ && mine === turn) kept_ = head.inert = body.inert = false; root.ATSJobFeed.live = true; if (mine === turn) { free(); if (behind) renew(); } }
    }

    // ================================================================ a job they applied to leaves this list, and comes back when that is undone
    var out_ = {}, behind = false, instead = {}, left = [], wish = null;      // out_: rows of Applications that are past Saved, as the server has them too. behind: the list here is older than that. instead: the job that opened in the place of one that left. left: said when this tab is looked at
    function past() { var now = {}, open_ = {}; if (!o.store) return now; o.store.unsaved().forEach(function (id) { open_[id] = 1; }); o.store.jobs().forEach(function (x) { if (open_[x.id] ? out_[x.id] : x.stage !== 'saved') now[x.id] = x; }); Object.keys(out_).forEach(function (id) { if (o.store.isLeaving(id)) now[id] = out_[id]; }); return now; }
    function moved() { var now = past(), a = Object.keys(now).sort().join(), same = a === Object.keys(out_).sort().join(); out_ = now; if (!same) drop(); if (!same && list) { behind = true; renew(); } else if (list && !editing) marks(); }
    function has(l, id) { return l.jobs.some(function (j) { return j.id === id; }); }
    function low(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
    function rowFor(j, all, sure) { var d = jobs[j.id], url = link(j.url || '') || d && d.data && link(d.data.job.url); return all.filter(function (x) { return d && d.row === x.id || (url && x.url ? link(x.url) === url : !sure && low(x.company) === low(j.company) && low(x.title) === low(j.title)); })[0]; }
    async function renew() {      // the same pages again, from the server: numbers, order and free jobs are its answer, nothing is only hidden here
      if (!list || editing || adding || body.hasAttribute('aria-busy')) return; behind = false; var failed = false, mine = ++turn, of = era, now_ = cv, into = jobsOf === cv ? jobs : {}, old = list, next = null, pages = list.page || 0; body.setAttribute('aria-busy', 'true');
      try {
        for (var p = 0, go = 0; p <= pages;) {
          var r = await ask(query(p || undefined)); if (mine !== turn) return; if (r.need) throw new Error('need'); if (r.checking) { if (++go > 30) throw new Error('slow'); continue; }
          if (!next) next = r; else { r.jobs.forEach(function (j) { if (!has(next, j.id)) next.jobs.push(j); }); next.page = r.page; next.more = r.more; } p++; if (!(r.more > 0)) break;
        }
        next.sorted = sort; next.asked = side; next.kind = type = kindOf(next); stay(next, old); put_by(next, of); var gone = old.jobs.filter(function (j) { return !has(next, j.id); }), went = Object.keys(out_).map(function (id) { return out_[id]; });
        gone.forEach(function (j, i) { var row = rowFor(j, went); if (row) left.push(row); else return; for (var k = old.jobs.indexOf(j) + 1; k < old.jobs.length && !has(next, old.jobs[k].id); k++); instead[j.id] = k < old.jobs.length ? old.jobs[k].id : next.jobs.length ? next.jobs[next.jobs.length - 1].id : 0; });
        var to = open && !has(next, open) && instead[open] !== undefined ? instead[open] : open; if (wish) { if (wish.at !== open) wish = null; else if (has(next, wish.id)) { to = wish.id; delete instead[to]; wish = null; } else wish.at = to; }      // taken back: the job they were on opens again
        if (to && (to !== open || into !== jobs)) { await Promise.race([fetchJob(to, into), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }
        var held = document.activeElement, at = held && host.contains(held) ? (held.closest('.jf-job') || { dataset: {} }).dataset.id || 'one' : '', moved_ = to !== open, same = into === jobs; list = next; owed = null; newJobs(into, now_); o.on(true, sumOf(next));
        if (moved_) { var none = !open; open = to; if (/^#feed\/\d/.test(root.location.hash) || none && phone() && /^(#feed)?$/.test(root.location.hash)) root.history.replaceState(root.history.state, '', to ? '#feed/' + to : '#feed'); }
        if (!moved_ && same && onPage() && alike(next, old)) { drawnFor = next; marks(); } else draw(!phone() || !moved_ && !open); ahead(); if (at) { var f = host.querySelector(at === 'one' || moved_ ? '.jf-one h2' : '.jf-job[data-id="' + at + '"]'); if (f && (moved_ || at !== 'one')) f.focus({ preventScroll: true }); } tell();
      } catch (e) { behind = failed = true; if (e.why === 'off' || e.why === 'sign-in') broken(e); }      // not reached: the next look at this tab asks again
      finally { if (mine === turn) { free(); if (behind && !failed) renew(); } }      // another job was marked meanwhile
    }
    function newJobs(into, of) { if (into !== jobs) { jobs = into; jobsOf = of; } }      // other resumes: every job is compared again, and what is open stays until its new answer is here
    function alike(a, b) { var f = function (l) { return JSON.stringify([l.jobs, l.total, l.more, l.counts, l.types, l.note, l.offer, l.pro, l.free, l.prefs, l.resumes, l.sorts]); }; return f(a) === f(b); }      // the same answer: nothing is drawn
    // a job we apply to from here keeps its place until the next visit, also once it is sent: the circle, the check and the way back to it stay where the person pressed
    function stay(next, old) { old.jobs.forEach(function (j, i) { if (has(next, j.id) || !stepOf(j)) return; for (var k = i - 1; k >= 0 && !has(next, old.jobs[k].id); k--); next.jobs.splice(k < 0 ? 0 : next.jobs.findIndex(function (x) { return x.id === old.jobs[k].id; }) + 1, 0, j); }); }
    function stepOf(j) { var ap = o.apply && o.apply(), d = jobs[j.id], url = link(j.url || '') || d && d.data && link(d.data.job.url), have = url && o.store && saved(url); return ap && ap.progress && (have && ap.progress(have.id) || ap.progress(0, j.id)) || null; }
    function tell() {
      if (!left.length || !host.getClientRects().length) return; var x = left[left.length - 1], many_ = left.length > 1, id = x.id; left = [];
      o.say(many_ ? 'Your applied jobs are in Applications now.' : x.stage === 'closed' ? 'This job is in Applications now, under Closed.' : 'Applied. It\u2019s in Applications now.', [['See it', function () { root.location.hash = many_ ? '#jobs' : '#job/' + encodeURIComponent(id); }]]);
    }
    // a job they saved or started stays in the list and says so, with its next step
    function markOf(j) { var x = o.store && rowFor(j, o.store.jobs(), true), ap = o.apply && o.apply(), how = x && ap && ap.stand(x.id); return !x ? null : how ? el('span', 'jf-mine jf-mine--' + how.kind, how.word) : x.stage === 'saved' ? el('span', 'jf-mine', 'Saved') : null; }
    function marks() { host.querySelectorAll('.jf-job').forEach(function (b) { if (lag && lag.id === +b.dataset.id && lag.p.step !== (stepOf({ id: lag.id }) || lag.p).step) return; var j = list.jobs.filter(function (x) { return x.id === +b.dataset.id; })[0], was = b.querySelector('.jf-mine'), now = j && markOf(j); if ((was ? was.className + was.textContent : '') === (now ? now.className + now.textContent : '')) return; if (was) was.remove(); if (now) b.querySelector('.jf-rt').append(now); }); }

    // one job by its address: from a link, or back from Tailor. The server decides if this person may see it
    async function bring(id) { await Promise.race([fetchJob(id), new Promise(function (y) { setTimeout(y, 6000); })]); return !!jobOf(id); }
    function lostJob(id) { var d = jobs[id], f = d && d.failed; if (f !== 'gone' && f !== 'limit') return nothing(id); open = 0; if (root.location.hash === '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed'); o.say(FAILED[f]); }
    // a job opened by its address that did not come: it keeps its place and its address, and says so. Never another job in its place without a word
    var none_ = 0; function nothing(id) { open = none_ = id; var c = jobs[id] && jobs[id].coming; if (c) c.then(function () { if (none_ === id && open === id && jobOf(id) && !editing) { none_ = 0; draw(); } }); }
    function didNot(one, id) {
      var d = jobs[id], in_ = d && d.failed === 'sign-in', h = el('h2', '', in_ ? 'You were signed out' : 'This job did not load.'); h.tabIndex = -1; ready(one); one.dataset.id = one.dataset.full = id; one.replaceChildren(); wayBack(one);
      one.append(add(el('div', 'jf-part jf-none'), h, el('p', '', in_ ? 'Sign in again to see this job.' : offline() ? 'You are offline. Connect to the internet, then try again.' : 'It is still at this address.'), in_ ? signIn('#feed/' + id) : button(NAVY, 'Try again', function () { delete jobs[id]; one.replaceChildren(waiting()); one.setAttribute('aria-busy', 'true'); bring(id).then(function (g) { if (open !== id || !list || editing) return; if (g) none_ = 0; else if (/^(gone|limit)$/.test((jobs[id] || {}).failed)) lostJob(id); else nothing(id); draw(); }); }))); live.textContent = 'This job did not load.';
    }
    function jobOf(id) { var d = jobs[id]; return (list ? list.jobs.filter(function (x) { return x.id === id; })[0] : null) || (d && d.data ? d.data.job : null); }      // one that is not on the pages loaded so far too
    function remember() { try { if (side === 'all') root.localStorage.removeItem(KEEP); else root.localStorage.setItem(KEEP, side); } catch (e) {} }
    async function more(btn, quiet) {      // the next page, under the last job. quiet: it was fetched on the way down, nobody pressed
      if (adding || body.hasAttribute('aria-busy')) return; adding = true; btn.disabled = true; btn.textContent = 'Loading'; var had = list.jobs.length, mine = turn;
      try {
        for (var go = 0, r; go < 30; go++) { r = await ask(query((list.page || 0) + 1)); if (!r.checking) break; }
        if (mine !== turn || r.checking) return; if (sideOf(r) !== sideOf(list) || kindOf(r) !== kindOf(list)) return load(true); var here = {}; list.jobs.forEach(function (j) { here[j.id] = 1; });
        list.page = r.page; list.more = r.more; list.jobs = list.jobs.concat(r.jobs.filter(function (j) { return !here[j.id]; })); if (editing || !btn.isConnected) return;
        list.jobs.slice(had).forEach(function (j) { btn.before(rowOf(j)); }); if (r.more > 0) { btn.disabled = false; btn.textContent = moreWords(); } else btn.remove(); line(); var next = host.querySelectorAll('.jf-job')[had]; if (next && !quiet) next.focus({ preventScroll: true });
      } catch (e) { btn.disabled = false; btn.textContent = 'Not loaded. Try again'; btn.stuck = true; } finally { adding = false; if (behind) renew(); }
    }
    function moreWords() { return 'Show more (' + n(list.more) + ' left)'; }

    // ================================================================ what they look for
    // the search form lives in assets/job-search.js. What it may ask of this list:
    // owed: a search that was saved while its list is not here yet. Whatever gives that load up (the form opened again) owes it: closing asks again, and the form starts from this search, never from the one of the old list
    var owed = null; function asGiven(q) { var flat = Object.assign({}, q, q.filters); delete flat.filters; return Object.assign({}, flat, { filters: flat }); }      // as our server gives it back: the filters once more by themselves
    function wanted() { return owed || list.prefs; }
    function resume() { if (owed) load(true, true); else if (behind) renew(); }
    var search = root.ATSJobSearch.make({
      ask: ask, say: o.say, host: host, head: head, body: body, live: live, titles: titles,
      had: function () { return !!list; }, prefs: wanted, last: function () { return list; },
      open: function () { editing = true; if (list && body.hasAttribute('aria-busy')) { turn++; free(); if (!owed) { behind = true; asIt(); } } single(false); Promise.resolve().then(split); },      // a list still on its way may not close this form
      cancel: function () { editing = false; if (!owed) draw(!!host.querySelector('.jf-side')); resume(); giveBack(); },
      close: function () { editing = false; resume(); giveBack(); },      // the list is still there: it need not be drawn again
      saved: function (q) { owed = asGiven(q); drop(); open = 0; editing = false; type = null; live.textContent = 'Saved.'; load(true, true); },
      cleared: function () { drop(); open = 0; editing = false; list = owed = null; type = null; return load(); },
      again: function () { editing = false; load(); } });
    var opener = null; function form(p) { var a = document.activeElement; opener = a && head.contains(a) ? { k: a.classList.contains('jf-pickd') ? '.jf-pickd' : '.jf-change', words: a.textContent } : null; search.form(p); }
    function giveBack() {      // the button that opened it, also when the head was drawn again or is held for a moment
      var k = opener, n_ = 0; (function go() { var l = [].slice.call(head.querySelectorAll(k ? k.k : '.jf-change')), b = l.filter(function (x) { return !k || x.textContent === k.words; })[0] || l[0] || head.querySelector('.jf-change'), at = document.activeElement; if (editing || at && at !== document.body && at !== b && !at.closest('dialog')) return; if (b) b.focus({ preventScroll: true }); if (document.activeElement !== b && n_++ < 20) setTimeout(go, 50); })();
    }
    async function widen(change) {      // one press on "50 miles" or "remote too"
      var had = owed, q = Object.assign({}, owed ? owed.filters : list.prefs, change); owed = asGiven(q); body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: q }); drop(); open = 0; type = null; if (!editing) load(true, true); } catch (e) { owed = had; body.removeAttribute('aria-busy'); o.say('Your search was not changed. Try again in a minute.'); }
    }
    function wider(p, cls) { var to = p.miles < 25 ? 25 : p.miles < 50 ? 50 : 100; return p.remote === 'only' || !p.place || p.miles >= 100 ? null : button(cls, 'Look within ' + to + ' miles', function () { widen({ miles: to }); }); }

    // ================================================================ the list
    // what they look for, under the number: each part is a way to change it
    var LEVEL = { entry: 'Entry', lead: 'Lead', manager: 'Manager', director: 'Director' }, HOURS = { full: 'Full-time', part: 'Part-time' };
    function some_(l, words) { return (Array.isArray(l) ? l : []).map(function (x) { return words[x] || cap(x); }).join(', '); }
    function chips(p) {
      var t = titles(p), first = t[0] || p.title || '', hid = Array.isArray(p.never) ? p.never.length : 0, d = el('div', 'jf-chips'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Your search');
      [cap(first) + (t.length > 1 ? ' +' + (t.length - 1) : ''), p.remote === 'only' || !p.place ? 'Only remote' : many(+p.miles, 'mile') + ' from ' + String(p.place).split(',')[0] + (p.remote === 'also' ? ', remote too' : ''),
        p.pay ? money(+p.pay, p.pay_unit) + (p.pay_unit === 'hour' ? ' an hour' : ' a year') + ' or more' : 'Any pay', some_(p.hours, HOURS), some_(p.level, LEVEL), +p.days ? 'Last ' + p.days + ' days' : '', hid ? hid + ' hidden' : '']
        .forEach(function (x) { if (x) d.append(button('jf-pickd', x, function () { form(list ? wanted() : p); })); });
      return d;
    }
    function change() { return button('g-btn jf-change', 'Change search', function () { form(wanted()); }); }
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
    // three short lines: the title, the company and its town, the pay. On the right the match and how far. What only a screen reader needs (the state, the full pay, the day) is there too
    function rowOf(j) {
      var b = button('jf-job', null, function () { choose(j.id); }), w = el('span', 'jf-job__w'), at = [where(j), away(j)].filter(Boolean).join(', '), full = pay(j) || 'Pay not listed', short = payShort(j) || full, day = j.posted ? ago(j.posted) : '';
      b.addEventListener('pointerdown', function (e) { if (!phone() && !e.button && e.pointerType === 'mouse') choose(j.id); });      // a mouse: chosen as soon as it goes down
      b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      function eye(cls, t) { var e = el('span', cls, t); e.setAttribute('aria-hidden', 'true'); return e; }
      var title = el('b', '', j.title), town = j.remote ? '' : String(j.place || '').split(',')[0], miles = milesOf(j), gaps_ = Array.isArray(j.unlisted) ? j.unlisted : [], notes = [gaps_.indexOf('hours') >= 0 && 'Hours not listed', gaps_.indexOf('level') >= 0 && 'Level not listed', j.few && 'Few details in this posting', j.near === true && 'Similar job', j.level && (j.level === 'lower' ? 'Below' : 'Above') + ' the level you look for', j.other && 'From your earlier search today'].filter(Boolean).join('. ');
      if (day === 'Today') { var dot = eye('jf-new'); dot.title = 'New today'; title.append(dot); }
      add(w, title, add(el('span', 'jf-who'), el('span', 'jf-firm' + (town ? ' has-town' : ''), j.company), town && eye('jf-town', ' ' + town)), at && el('span', 'jf-at jf-sr', at),
        short === full ? el('span', 'jf-paid', full) : add(el('span', 'jf-paid'), eye('', short), el('span', 'jf-sr', full)), add(el('span', 'jf-when'), el('span', 'jf-sr', posted(j.posted)), notes && el('span', '', notes)));
      var lack = lackOf(j); if (lack) w.querySelector('.jf-paid').append(lack);
      return add(b, tile(j.company), w, add(el('span', 'jf-rt'), ring(j), (j.remote || miles !== null) && eye('jf-far', j.remote ? 'Remote' : miles < 1 ? 'Under a mile' : many(Math.round(miles), 'mile')), markOf(j)));
    }
    function milesOf(j) { var m = [j.miles, j.far > 0 ? j.far : null].filter(function (x) { return typeof x === 'number' && x >= 0; })[0]; return m === undefined ? null : m; }
    // the order of the list. "Closest" is there once our server says that it knows it (sorts: ['best', 'new', 'near'])
    function sorter(l) {
      var bar = el('div', 'jf-sorted'), all = [['new', 'Newest'], ['best', 'Best for you']];      // not "Best match": our server puts what is near first, then the match, then how new it is, so an 88% next door stands over a 95% far away
      if (Array.isArray(l.sorts) && l.sorts.indexOf('near') >= 0) all.push(['near', 'Closest']);
      bar.append(el('span', '', 'Sorted by')); if (!l.pro) { bar.append(el('b', '', 'Best for you')); return bar; }
      var hold = el('div', 'jf-sort'), s = el('select'); s.setAttribute('aria-label', 'Sort the jobs'); all.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = sort;
      s.addEventListener('change', function () { sort = s.value; turnTo().then(function () { var q = host.querySelector('.jf-sort select'), at = document.activeElement; if (q && (!at || at === document.body)) q.focus({ preventScroll: true }); }); }); hold.append(s); bar.append(hold); return bar;
    }
    // the line under the list: where they are in it. A press goes one screen down, at the end back to the top. Not there when all of them can be seen, and not on a phone, where the page itself scrolls
    var lineT = 0; function lineSoon() { if (!lineT) lineT = root.requestAnimationFrame(function () { lineT = 0; line(); }); }
    function roller() { return host.querySelector('.jf-roll'); }
    function line() {
      var r = roller(), b = host.querySelector('.jf-line'), rows = r ? [].slice.call(r.querySelectorAll('.jf-job')) : []; if (!r || !b || !list) return; if (phone() || r.scrollHeight <= r.clientHeight + 4 || !rows.length) { b.hidden = true; return; }
      b.hidden = false; var t = r.scrollTop, h = r.clientHeight, left_ = list.pro && list.more > 0, all = left_ ? list.total : rows.length, end = !left_ && t + h >= r.scrollHeight - 6;
      var a = rows.findIndex(function (x) { return x.offsetTop + x.offsetHeight * .6 > t; }), z = a; if (a < 0) a = z = rows.length - 1; while (z + 1 < rows.length && rows[z + 1].offsetTop + rows[z + 1].offsetHeight * .8 <= t + h) z++;
      var words = n(a + 1) + ' to ' + n(end ? rows.length : z + 1) + ' of ' + many(all, 'job'), w = b.firstChild; if (w.textContent !== words) w.textContent = words; b.classList.toggle('is-end', end); b.setAttribute('aria-label', words + '. ' + (end ? 'Back to the first job' : 'Go down'));
      if (left_ && t > 0 && r.scrollHeight - t - h < h * 1.5) { var m = r.querySelector('.jf-more'); if (m && !m.stuck) more(m, true); }      // the next ones are fetched on the way
    }
    function lineOf() {
      var b = button('jf-line', null, function () { var r = roller(), end = b.classList.contains('is-end'); r.scrollTo({ top: end ? 0 : r.scrollTop + r.clientHeight - 65, behavior: calm_.matches || end ? 'auto' : 'smooth' }); }); b.hidden = true;
      return add(b, el('span'), draw_('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M3 6l5 5 5-5' })]));
    }
    // Up, Down, J and K: the job before and the one after. Not while they type, choose from a list, or look at something that lies over the page
    function busyKeys(e) { return e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || !!(e.target.closest && e.target.closest('input:not([type=checkbox]), textarea, select, [contenteditable], dialog, [role=dialog], [role=menu], [role=listbox], [role=combobox]')) || [].some.call(document.querySelectorAll('dialog[open], [aria-modal=true], .acct__menu'), function (x) { return x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden'; }) || document.documentElement.hasAttribute('data-view'); }
    document.addEventListener('keydown', function (e) {
      var by = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]; if (!by || phone() || !list || editing || !host.getClientRects().length || busyKeys(e)) return; var rows = [].slice.call(host.querySelectorAll('.jf-job')); if (!rows.length) return; e.preventDefault();
      var i = rows.findIndex(function (b) { return +b.dataset.id === open; }), b = rows[Math.max(0, Math.min(rows.length - 1, i + by))], held = document.activeElement; if (i < 0 || b === rows[i]) return; choose(+b.dataset.id, true); inSight(b); if (held && held.classList.contains('jf-job')) b.focus({ preventScroll: true });
    });
    function inSight(b) { var r = roller(); if (!r || !b || phone()) return; var y = b.offsetTop, z = y + b.offsetHeight; if (y < r.scrollTop) r.scrollTop = y; else if (z > r.scrollTop + r.clientHeight) r.scrollTop = z - r.clientHeight; }
    // a row of buttons, one pressed. The page stays as it is until the new list is here
    function choice(cls, label, all, on, press) {
      var g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label);
      all.forEach(function (x) {
        var b = button('', x[1], function () {      // stays on the page when the list under it is another one
          if (b.getAttribute('aria-pressed') === 'true') return; var held = document.activeElement === b; press(x[0]); g.querySelectorAll('button').forEach(function (e) { e.setAttribute('aria-pressed', String(e === b)); });
          turnTo().then(function () { var q = host.querySelector('.' + cls + ' [aria-pressed=true]'), at = document.activeElement; if (held && q && (!at || at === document.body)) q.focus({ preventScroll: true }); });      // only one that had it: Safari does not focus a button that is clicked, and there a ring would come up
        });
        if (x[2] !== undefined) b.append(' ', el('span', '', n(x[2]))); b.dataset.k = String(x[0]); b.setAttribute('aria-pressed', String(x[0] === on)); g.append(b);
      }); return g;
    }
    // the head as it is: only the number and the words of the search change. False: it is another one
    function headed(wrap) {
      var t = head.querySelector('.jf-title'), h = t && t.querySelector('h1'), c = t && t.querySelector('.jf-chips'); if (!c || !head.querySelector('.jf-change')) return false;
      var h_ = wrap.querySelector('h1'), c_ = wrap.querySelector('.jf-chips'); if (h.textContent !== h_.textContent) h.replaceChildren.apply(h, [].slice.call(h_.childNodes)); if (!c.isEqualNode(c_)) c.replaceWith(c_); head.querySelectorAll('.jf-note, .jf-offer').forEach(function (x) { x.remove(); }); return true;
    }
    // a phone: "21 remote jobs for you" beside the button would take a second line and push the page down. There the last words are only for screen readers: the pressed button says them
    function oneLine() { var h = head.querySelector('h1'), s = h && h.querySelector('span'); if (!s || !phone()) return; s.className = 'jf-sr'; var low_ = h.offsetHeight; s.className = ''; if (h.offsetHeight > low_ + 4) s.className = 'jf-sr'; }
    // the new column into the one on the page: the order, the buttons and the line under the list stay the same elements, so nothing blinks and the pressed button keeps the focus. Gives the list that is on the page
    function settle(col, card) {
      var was = G.querySelector('.jf-side'), roll = was.querySelector('.jf-roll'), a = was.querySelector('.jf-ways'), b = card.querySelector('.jf-ways'), names = function (w) { return w ? [].map.call(w.querySelectorAll('button'), function (x) { return x.parentNode.className + x.dataset.k + x.firstChild.data; }).join('|') : ''; };
      if (was.children.length !== col.children.length || !was.querySelector('.jf-sorted') !== !col.querySelector('.jf-sorted') || !was.querySelector('.jf-sorted select') !== !col.querySelector('.jf-sorted select') || !a !== !b || names(a) !== names(b)) { was.replaceWith(col); return card; }
      if (a) { var now = b.querySelectorAll('button'); a.querySelectorAll('button').forEach(function (x, i) { var s = x.querySelector('span'), n_ = now[i].querySelector('span'); if (s && n_ && s.textContent !== n_.textContent) s.textContent = n_.textContent; else if (!s !== !n_) x.replaceChildren.apply(x, [].slice.call(now[i].childNodes)); x.setAttribute('aria-pressed', now[i].getAttribute('aria-pressed')); }); b.remove(); }
      var s_ = was.querySelector('.jf-sort select'); if (s_) s_.value = sort; [].slice.call(roll.childNodes).forEach(function (x) { if (x !== a) x.remove(); }); roll.classList.remove('has-glow'); roll.append.apply(roll, [].slice.call(card.childNodes)); return roll;
    }
    var drawnAs = '', drawnFor = null;      // the order and the list that are on the page
    function draw(calm, turned) {
      if (!list || editing) return; var roll_ = roller(), in_ = calm === true && onPage() && (!phone() || !open && !G.classList.contains('is-one')), down = roll_ && kept_ ? roll_.scrollTop : !roll_ || calm !== true || list.sorted !== drawnAs ? 0 : turned ? Math.min(roll_.scrollTop, (roll_.querySelector('.jf-ways') || {}).offsetHeight || 0) : roll_.scrollTop, first = calm === true && list.sorted !== drawnAs ? phone() ? Math.ceil((root.scrollY + root.innerHeight) / 72) + 2 : 14 : 0; drawnAs = list.sorted; drawnFor = list; single(false);
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title'), two = sides(l), at = sideOf(l), some = kinds(l), kind = kindOf(l), mine = some && kind !== null ? some.filter(function (x) { return x.key === kind; })[0] : null;
      add(wrap, add(el('h1', '', l.total ? many(l.total, at === 'remote' ? 'remote job' : 'job') : 'No jobs fit yet'), l.total ? el('span', '', at === 'near' ? ' near you' : ' for you') : null), chips(p));
      var put_ = function () { head.replaceChildren(wrap, change()); }; if (!(in_ && headed(wrap))) put_(); oneLine();
      if (l.note) head.append(el('p', 'jf-note' + (at === 'all' ? '' : ' is-off'), l.note)); var offer = offers(l.offer); if (offer && shown.length) head.append(offer);      // the note is about All; on the other sides its room stays, so the cards keep their place
      if (!shown.length && !l.loaded_at) { head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), chips(p)), change()); fill(box('The job list is being filled', 'Your search is saved. Look again in an hour.', [button(NAVY, 'Look again', function () { load(); })])); return; }
      if (!shown.length && !l.pro && l.total > 0 && (!two || at === 'all') && !mine) {      // free: today's jobs are used up, by applying to them
        fill(box('That was your last free job today', 'New ones come tomorrow. ' + many(l.total, 'more job') + (l.total === 1 ? ' fits' : ' fit') + ' your search, and Pro shows them all.', [button(GO, PRO, o.plan)])); return;
      }
      if (!shown.length && !two && !mine) {
        fill(box('Nothing fits this search right now', l.note ? '' : 'A wider area finds more.', [wider(p, NAVY), p.remote === 'no' && button('g-btn', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('g-btn', 'Change my search', function () { form(wanted()); })])); if (offer) body.querySelector('.jf-say p').after(offer); return;
      }
      function nobody() { return el('p', 'jf-count', l.pro ? (mine ? 'Press All kinds to see your jobs.' : 'Press All to see your jobs.') : (mine ? 'Press All kinds to see your free jobs of today.' : 'Press All to see your free jobs of today.')); }
      var here_ = !!open && (has(l, open) || !turned && (!!jobOf(open) || open === none_)), stay = calm === true && !turned && !phone() && !!open; if (!stay && !here_) open = phone() || !shown.length ? 0 : shown[0].id;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), col = el('div', 'jf-side'), box__ = el('div', 'g-card jf-card jf-list'), card = el('div', 'jf-roll'), kept1 = kept_ && !!open && body.querySelector('.jf-one[data-full]'), one = kept1 || el('section', 'g-card jf-card jf-one'), oneAt = kept1 ? one.scrollTop : 0; if (kept1) { one.classList.remove('is-late', 'is-down'); one.dataset.kept = ''; }      // after a refresh the job that was on the screen stays until it is here again
      one.setAttribute('aria-label', 'The job you picked'); one.addEventListener('scroll', function () { one.classList.toggle('is-down', one.scrollTop > 6); }, { passive: true }); single(phone() && !!open);      // a phone shows the job alone, from its top
      if (!l.resumes.length) { var a = el('a', 'g-btn', 'Add my resume'); a.href = '/tailor/'; a.className = NAVY; col.append(add(el('div', 'g-card jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      var ways = el('div', 'jf-ways'); if (l.resumes.length) box__.append(sorter(l)); card.addEventListener('scroll', lineSoon, { passive: true });
      if (some) ways.append(choice('jf-types', 'Kind of work', [[null, 'All kinds', sumOf(l)]].concat(some.map(function (x) { return [x.key, x.title, x.counts && x.counts[at]]; })), kind, function (v) { type = v; }));
      if (two) ways.append(choice('jf-where', 'Where the jobs are', [['all', 'All', two.all], ['near', 'Near you', two.near], ['remote', 'Remote', two.remote]], at, function (v) { side = v; remember(); }));
      if (ways.firstChild) card.append(ways);
      if (mine && mine.noResume) card.append(add(el('div', 'jf-few jf-none'), el('b', '', 'No saved resume shows this work yet'), el('p', '', 'Your matches here are low because of that. Tailor your resume to one of these jobs first.')));
      if (!shown.length) card.append(el('p', 'jf-end', (l.pro ? 'No job here right now' : 'None of your free jobs today is ' + (at === 'remote' ? 'remote' : 'near you')) + '.'));
      // another order: what can be seen first, the rest in the next frame, so nothing stutters
      shown.slice(0, first || shown.length).forEach(function (j) { card.append(rowOf(j)); }); var mark = card.lastChild;
      if (first && first < shown.length) root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { if (!card.isConnected || list !== l) return; var rest = document.createDocumentFragment(); shown.slice(first).forEach(function (j) { rest.append(rowOf(j)); }); mark.after(rest); line(); glow(); }); });
      if (l.pro && l.more > 0) card.append(button('jf-more', moreWords(), function () { this.stuck = false; more(this); }));
      if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', shown.length < l.free && at === 'all' ? 'New free jobs come tomorrow. Pro shows them all.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button(GO, PRO, o.plan)));
      else if ((!l.note || at === 'near') && at !== 'remote' && l.total <= 3) card.append(add(el('div', 'jf-few'), el('b', '', 'Only ' + many(l.total, 'job') + (at === 'near' ? ' near you' : l.total === 1 ? ' fits' : ' fit') + ' right now'), wider(p, 'g-btn')));
      add(box__, card, lineOf()); col.append(box__);
      if (in_) {      // only what is another one now changes: the rows, the words and the numbers. The job is not drawn again when it is the same
        card = settle(col, card); card.scrollTop = down; one = G.querySelector('.jf-one');
        if (!open) { onJob = 0; if (!phone()) { ready(one); one.removeAttribute('data-id'); one.dataset.full = 'none'; one.replaceChildren(nobody()); } } else if (+one.dataset.id === open && (jobs[open] || {}).data && one.of === jobs[open].data) ready(one); else { var same_ = +one.dataset.id === open; if (detail(one, open, true) !== 'later' && !same_) one.scrollTop = 0; }
        line(); glow(); return;
      }
      add(g, col, one); if (!shown.length) one.append(nobody()); fill(g); G = g; if (oneAt) one.scrollTop = oneAt; if (!open) onJob = 0; if (open) detail(one, open, true); if (down) card.scrollTop = down; if (!down && open && !phone()) inSight(card.querySelector('.jf-job[aria-current=true]')); line(); glow(); if (!calm) root.requestAnimationFrame(roomIs);
    }

    // ================================================================ what moves: a press answers at once, nothing slides in. What was there or is known is there at full strength, also a page of the phone; only what takes the place of grey bars comes up softly
    var calm_ = root.matchMedia('(prefers-reduced-motion:reduce)'), onJob = 0, openAt = 0, partAt = 0; function age(t) { return Math.min(9, (Date.now() - t) / 1000) + 's'; }      // openAt: this job was opened. partAt: its details came
    function glow() {      // the light behind the chosen row: one element that slides
      var card = roller(), row = card && card.querySelector('.jf-job[aria-current=true]'), g = card && card.querySelector('.jf-glow'); if (!card || !card.getClientRects().length) return; if (!row) { if (g) g.remove(); card.classList.remove('has-glow'); return; }
      var first = !g; if (first) { g = el('i', 'jf-glow'); g.setAttribute('aria-hidden', 'true'); g.style.transition = 'none'; card.prepend(g); } g.style.transform = 'translateY(' + row.offsetTop + 'px)'; g.style.height = row.offsetHeight + 'px'; card.classList.add('has-glow'); if (first) root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { g.style.transition = ''; }); });
    }
    var SOFT = 200, softAt = 0; function softly(x, at) { if (x && x.animate && !calm_.matches) x.animate([{ opacity: .35 }, { opacity: 1 }], { duration: SOFT, easing: 'ease-out' }).currentTime = at || 0; }      // only what takes the place of grey bars. at: drawn again on the way, it goes on from there
    // a phone, from the list to a job and back: the list stays on the page and is only put aside
    function swapPage() {
      var g = body.querySelector('.jf-grid'), one = g && g.querySelector('.jf-one'); if (!one || drawnFor !== list || !g.querySelector('.jf-side')) return draw(); g.classList.toggle('is-one', !!open); single(!!open);
      if (open) detail(one, open, true); else { onJob = 0; one.replaceChildren(); one.removeAttribute('aria-busy'); one.removeAttribute('data-id'); delete one.dataset.full; wayBack(one, true); marks(); }
    }
    if (root.ResizeObserver) new root.ResizeObserver(function () { root.requestAnimationFrame(function () { glow(); line(); }); }).observe(body);

    // ================================================================ one job
    var keyT = 0, keyAt = 0; function choose(id, keys) {
      if (phone()) { top = root.scrollY; root.location.hash = '#feed/' + id; return; } var d = jobs[id]; if (id === open && onJob === id && !(d && d.failed)) return;
      open = id; host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === id ? 'true' : 'false'); }); glow(); if (/^#feed\/\d/.test(root.location.hash)) address(id);
      var one = host.querySelector('.jf-one'), j = jobOf(id), fast = keys && Date.now() - keyAt < 220; keyAt = keys ? Date.now() : 0; clearTimeout(keyT); if (detail(one, id, true, fast) !== 'later') one.scrollTop = 0; live.textContent = j.title + ', ' + j.company + ' is open.';
      if (fast) keyT = setTimeout(function () { var now = host.querySelector('.jf-one'); if (open === id && !editing && now && !(jobs[id] && (jobs[id].data || jobs[id].shown))) detail(now, id); }, 220);      // a key held down runs through the list: our server is only asked for the job they stop at
    }
    function address(id) { if (root.location.hash !== '#feed/' + id) root.history.replaceState(root.history.state, '', '#feed/' + id); }
    function tags(title, items, cls) {
      if (!items.length) return null; var u = el('ul'), more = items.length > 14 ? items.length - 12 : 0;
      items.forEach(function (s, i) { var li = el('li', 'g-chip' + (cls ? ' ' + cls : ''), cap(s)); if (more && i >= 12) li.hidden = true; u.append(li); });
      if (more) { var li = el('li', 'jf-moretags'), b = button('', more + ' more', function () { u.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); li.remove(); }); li.append(b); u.append(li); }
      return add(el('div', 'jf-tags'), el('h3', '', title), u);
    }
    // fresh: this job was just opened, so it comes in softly. Without it (another resume, a saved job) nothing moves
    // a phone: the way back to the list stands over the card and stays in sight
    function wayBack(one, gone) { var had = one.previousElementSibling; had = had && had.classList.contains('jf-top') ? had : null; if (!phone() || gone) { if (had) had.remove(); return; } if (!had) one.before(add(el('div', 'jf-top'), button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; }))); }
    // the job that was open stays, with nothing to press, until the one they chose is here. A phone comes from the list, there the card is empty and grey bars keep its room
    var dimT = 0; function ready(one) { clearTimeout(dimT); one.inert = false; one.removeAttribute('aria-busy'); wake(one); }
    function linger(one, id, later) {
      onJob = id; lag = null; clearTimeout(lagT); openAt = Date.now(); if (!one.inert) { one.inert = true; one.setAttribute('aria-busy', 'true'); clearTimeout(dimT); dimT = fade(one, function () { return one.inert; }); }
      if (later || jobs[id] && jobs[id].shown) return 'later'; fetchJob(id); jobs[id].shown = true; arrives(id, setTimeout(function () { if (open === id && one.inert) live.textContent = 'Still loading this job.'; }, 4000)); return 'later';
    }
    function arrives(id, late) {
      jobs[id].coming.then(function () { clearTimeout(late); var now = host.querySelector('.jf-one'); if (now && open === id && !editing) { var at = now.contains(document.activeElement); detail(now, id); if (at) { var f = now.querySelector('h2'); if (f) f.focus({ preventScroll: true }); } } });
    }
    function detail(one, id, fresh, later) {      // later: their server answer is not asked for yet. Gives 'later' when the job before stays for now
      var j = jobOf(id); if (!j) return id === none_ ? didNot(one, id) : undefined; var d = jobs[id], r = d && d.data, h = el('h2', j.title.length > 60 ? 'jf-long' : '', j.title), use = r && resumeFor(j, r), m = use ? r.matches.filter(function (x) { return x.resume === use; })[0] : null, place = where(j); h.tabIndex = -1; if (fresh && onJob === id && Date.now() - openAt > 50) fresh = false;      // the same job drawn again (the list changed behind it): nothing moves, and the circle goes on where it was
      if (fresh) { onJob = id; lag = null; clearTimeout(lagT); openAt = Date.now(); }
      if (!r && !(d && d.failed) && (!phone() || 'kept' in one.dataset) && one.dataset.full) { if (phone()) wayBack(one); return linger(one, id, later); }
      if (r && 'kept' in one.dataset && r.job.state !== 'closed' && mainFor(j, r, link(r.job.url), use).wait) return linger(one, id, true);      // after a refresh: its main button is not known yet, so the picture of it stays (paint comes when it is)
      var stood = one.inert, came = !fresh && !stood && one.hasAttribute('aria-busy') && !!r, at_top = stood && one.dataset.id !== String(id) ? 0 : one.scrollTop, bone = came && one.querySelector('.jf-b--up'), strip_ = stood && one.dataset.id === String(id) && one.querySelector('.jf-up'), room_ = bone ? bone.offsetHeight : strip_ ? strip_.offsetHeight : 0;
      one.dataset.id = id; one.of = r; delete one.dataset.kept; one.replaceChildren(); if (r || d && d.failed) one.dataset.full = id; else delete one.dataset.full; if (stood) root.queueMicrotask(function () { ready(one); }); wayBack(one); if (fresh || came || stood) partAt = Date.now(); one.style.setProperty('--jf-age', age(partAt));
      var main = d && d.failed || r && r.job.state === 'closed' && !stepOf(j) ? null : mainNode(); one.append(add(el('div', 'jf-t'), tile(j.company), add(el('div', 'jf-t__w'), h, el('p', 'jf-sub', [j.company, place].filter(Boolean).join(', '))), ring(m || j, true), main));
      function put(x) { if (!x) return; one.append(x); if (came && !/jf-facts/.test(x.className)) { softAt = Date.now(); softly(x); } }      // the facts were there already
      if (d && d.failed) {
        one.removeAttribute('aria-busy'); var out_of = FAILED[d.failed], in_ = d.failed === 'sign-in';
        put(add(el('div', 'jf-part'), el('p', '', out_of || (in_ ? 'You were signed out. Sign in again to see this job.' : offline() ? 'You are offline. Connect to the internet, then try again.' : 'This job did not load.')), out_of ? null : in_ ? signIn('#feed/' + id) : button('g-btn', 'Try again', function () { delete jobs[id]; detail(one, id); }))); return;
      }
      if (r) { whole(one, j, r, m, use, put, facts(j, r, m)); var strip = room_ && one.querySelector('.jf-up'); if (strip && strip.offsetHeight < room_) strip.style.minHeight = room_ + 'px'; if (!fresh) one.scrollTop = at_top; return; }
      one.append(el('i', 'jf-b jf-b--up' + (j.total > 0 && +j.have >= j.total || j.lack || pctOf(j) >= 70 && canApply(link(j.url), true, null) ? ' is-fit' : '')), facts(j, r, m), waiting()); one.setAttribute('aria-busy', 'true'); if (later || d && d.shown) return; fetchJob(id); jobs[id].shown = true;
      var mine = jobs[id], late = setTimeout(function () { if (open === id && jobs[id] === mine && one.isConnected && one.hasAttribute('aria-busy')) one.querySelector('.jf-wait').prepend(el('p', 'jf-count', live.textContent = 'Still loading this job.')); }, 4000);
      arrives(id, late);
    }
    // the resume this job is looked at with: the one they picked, the one made for this job, or the best of the server
    function madeFor(j, r) {
      var have = saved(link(r.job.url)), x = have && have.resumeId && o.resumes().filter(function (q) { return q.id === have.resumeId; })[0]; if (!x || !r.matches.some(function (m) { return m.resume === x.id; })) return '';
      var a = low(x.target_role), b = low(j.title), c = low(r.job.original); return x.target_company && low(x.target_company) === low(j.company) && a && [b, c].some(function (t) { return t && ((' ' + t + ' ').indexOf(' ' + a + ' ') >= 0 || (' ' + a + ' ').indexOf(' ' + t + ' ') >= 0); }) ? x.id : '';
    }
    function resumeFor(j, r) { return (o.resumes().some(function (x) { return x.id === picked[j.id]; }) ? picked[j.id] : '') || madeFor(j, r) || r.best; }
    function fetchJob(id, into) {
      var all = into || jobs; if (all[id]) return all[id].coming || Promise.resolve(); all[id] = {};
      // the words of the posting are asked for together with the job, because they stand above the rest: so nothing moves when they come. A server that sends `about` is not asked for them
      var early = tells.about ? null : ask({ action: 'needs', id: id }).catch(function () { return null; });
      return (all[id].coming = ask({ action: 'job', id: id }).then(function (r) {
        if (sent(r.about)) tells.about = true; var d = { data: r, early: early }; if (!early || sent(r.about)) { all[id] = d; return; }
        return Promise.race([early, new Promise(function (y) { setTimeout(y, 1200); })]).then(function (a) { if (a) d.words = a; all[id] = d; });
      }, function (e) { all[id] = { failed: e.why || 'server' }; }));
    }
    function whole(one, j, r, m, use, put, plain_) {
      one.removeAttribute('aria-busy'); tells.kind = 'kind' in r.job; tells.shift = 'shift' in r.job;
      var id = j.id, url = link(r.job.url), part = el('div', 'jf-know');
      if (r.job.state === 'closed') put(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company has taken it down.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('g-btn', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      // the order (approved 12-31): tailoring, the facts, what the job is, Save, what you have and what they ask for, then what it is checked against
      var bar = null, last = el('div', 'jf-last'); if (r.job.state !== 'closed') { var next_ = mainFor(j, r, url, use); put(bar = actions(j, r, url, use)); setMain(one, next_); }
      put(plain_); put(about(j, r, url)); if (bar) { put(bar.deed); if (stepOf(j)) roomy(id, bar.deed); }
      var why = m && pctOf(m) !== null && reasons(m); if (why) part.append(why);
      if (m && (m.total || m.lack || m.lent)) part.append(know(one, j, r, use));
      else if (!m && r.asks && r.asks.length) part.append(tags('What this job asks for', r.asks, 'jf-chip'));
      else part.append(add(el('div', 'jf-tags'), el('h3', '', 'Few details in this posting'), el('p', '', 'It names no skills, licenses or years we can check. Read the posting before you decide.')));
      put(add(part, last)); if (m) last.append(which(one, j, r, use)); else last.remove(); room();
    }
    // how many years they ask for, from the posting's own words: the server counts them in its match number and no longer sends them as a line (12-30). '' when the posting names none, null when its words are not here: then nothing is said about it
    function yearsIn(a) {
      var t = a && (a.posting || a.needs || a.lines), re = /(\d{1,2})\s*(\+)?(?:\s*(?:-|\u2013|to)\s*(\d{1,2}))?\s*(\+)?\s*(?:\([^)]{1,12}\)\s*)?(?:years?|yrs?)\b(?!\s*(?:old|of age))/i; if (!t) return null; var out_ = '';
      plain(t).split(/\n|[.;!?](?=\s)/).some(function (l) { var m = re.exec(l); if (!m || +m[1] < 1 || +m[1] > 20 || /\d$/.test(l.slice(0, m.index)) || /\b(?:we|our|us|company|founded|since|serving|warranty|vest\w*|contract)\b/i.test(l) || !(/experience/i.test(l) || !l.slice(0, m.index).replace(/^[\s\-*\u2022]+/, ''))) return false; out_ = m[1] + (m[3] ? ' to ' + m[3] : m[2] || m[4] ? '+' : '') + (m[1] === '1' && !m[3] && !m[2] && !m[4] ? ' year' : ' years'); return true; }); return out_;
    }
    var ICON = { Pay: 'M12 4v16M16 7.5c-1-1.2-2.4-1.5-4-1.5-2 0-3.800.9-3.800 2.800 0 4 7.800 2 7.800 6 0 2-2 3-4 3-1.800 0-3.300-.5-4.300-1.800', Hours: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 8v4l3 2', Shift: 'M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z', Experience: 'M4 8h16v11H4zM9 8V5h6v3',
      Distance: 'M12 21s7-6 7-11a7 7 0 0 0-14 0c0 5 7 11 7 11zM9.500 10a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0', Posted: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4', License: 'M4 6h16v12H4zM8 10h5M8 14h3M16 12v3' };
    function termOf(t) { return add(el('dt', '', t), ICON[t] && draw_('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: ICON[t] })])); }
    // plain facts, only from what the server sent. A posting that leaves one out: "Not listed". A fact this server does not send at all is not mentioned
    function facts(j, r, m) {
      var q = r ? r.job : j, all = m ? m.have.concat(m.near, m.miss) : r && r.asks, years = all && all.filter(function (x) { return /\b(year|yr)s?\b/i.test(x); })[0], paper = all && all.filter(function (x) { return /licen[sc]e|certifi/i.test(x); })[0], NONE = 'Not listed', WAIT = {}, said = yearsIn(jobs[j.id] && jobs[j.id].words), d = el('dl', 'jf-facts');
      var miles = [q.miles, j.miles, j.far > 0 ? j.far : null].filter(function (x) { return typeof x === 'number' && x >= 0; })[0];
      [['Pay', pay(j) ? payShort(j) : NONE], ['Hours', r ? 'kind' in q && (q.kind ? String(q.kind).replace(/^(full|part) time$/i, '$1-time') : NONE) : tells.kind && WAIT], ['Shift', r ? 'shift' in q && (q.shift || NONE) : tells.shift && WAIT], ['Experience', r && 'years' in q ? q.years || NONE : r ? all && (years ? cap(years) : said === null ? false : said || NONE) : WAIT],
        ['Distance', j.remote ? 'Remote' : miles !== undefined ? (miles < 1 ? 'Under a mile' : many(Math.round(miles), 'mile')) : j.place ? '' : NONE], ['Posted', j.posted ? ago(j.posted) : NONE], ['License', q.license || paper]]
        .forEach(function (x) { if (x[1]) d.append(add(el('div'), termOf(x[0]), x[1] === WAIT ? add(el('dd'), el('i', 'jf-b')) : el('dd', x[1] === NONE ? 'jf-nl' : '', String(x[1])))); });
      return d;
    }
    function which(one, j, r, use) {      // which resume this is checked against, and another one instead
      var s = el('select'), l = el('label', '', 'Checked against'), rows = o.resumes(), w = el('div', 'jf-resume'); s.id = 'jfResume'; l.htmlFor = s.id;
      rows.forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], q = el('option', '', o.nameOf(x) + (pctOf(got) !== null ? ' (' + pctOf(got) + '%)' : got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); q.value = x.id; s.append(q); });
      s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); }); return add(w, l, s, el('span', 'jf-count'));
    }
    // ---- what they also ask for, and the person's own word on it: one tap, kept in their account and used for every job (assets/skills-said.js). Never a yes by ourselves
    function said() { return o.skills && o.skills() || null; }
    function told(t) { var s = said(); return s ? s.get(t) : null; }
    // the match with what they told us in it. mine: they said it and the resume does not show it. An older server only knows the resume; then the chips are right and the number is the resume's
    function seen_(m) {
      if (!m || !Array.isArray(m.have)) return m; var s = said(), x = Object.assign({}, m, { sure: [], mine: [], near: [], miss: [] }), from = Array.isArray(m.mine) ? m.mine : []; if (!s) return Object.assign(x, { sure: m.have, near: m.near, miss: m.miss });
      m.have.forEach(function (t) { var a = told(t); if (from.indexOf(t) < 0) x.sure.push(t); else if (a ? a.yes : s.yes().length) { var one_ = !a && parts(t).map(told).filter(function (y) { return y && y.yes; })[0]; x.mine.push(one_ ? one_.label : t); } else x.miss.push(t); });
      ['near', 'miss'].forEach(function (k) { m[k].forEach(function (t) { var a = told(t) || parts(t).map(told).filter(function (y) { return y && y.yes; })[0]; if (a && a.yes) { var w_ = told(t) ? t : a.label; if (x.mine.indexOf(w_) < 0) x.mine.push(w_); } else x[k].push(t); }); });
      var p = String(m.lack || m.lent || '').replace(/^an? /i, ''), a = p && told(p); x.lack = m.lack && !(a && a.yes) || m.lent && a && !a.yes ? p : ''; x.paper = p && a && a.yes ? p : ''; x.have = x.sure.concat(x.mine); return x;
    }
    /** What goes on the resume for this job, and what they left out of it. */
    function adds(j, m) { var s = said(), key = jobKey(j); return s && m ? (m.paper ? [m.paper] : []).concat(m.mine || []).map(function (t) { var a = told(t) || parts(t).map(told).filter(function (y) { return y && y.yes; })[0] || { label: t, at: '' }; return { label: a.label, at: a.at, out: s.left(a.label, key) }; }).filter(function (x, i, l) { return l.findIndex(function (y) { return low(y.label) === low(x.label); }) === i; }) : []; }
    function jobKey(j) { var d = jobs[j.id]; return d && d.data && link(d.data.job.url) || link(j.url) || ''; }
    /** "AWS, Azure or GCP": one of them is enough, so they say which one. [] where it is one thing, or the line does not fall apart cleanly. */
    function parts(t) { if (!/ or /.test(t) || t.length > 90) return []; var l = String(t).replace(/^(?:experience (?:with|in)|knowledge of|familiarity with) /i, '').split(/,? or |, /).map(function (x) { return x.trim(); }).filter(Boolean); return l.length > 1 && l.length < 6 && l.every(function (x) { return x.split(' ').length < 4 && !/\b(?:similar|equivalent|related|other|any|etc)\b/i.test(x); }) ? l : []; }
    var theirs_ = {}; function theirJobs(id) {      // the jobs on the resume this one is checked against, read on this page only
      if (!theirs_[id]) { var x = theirs_[id] = { list: null }; x.coming = Promise.resolve(o.text(id)).then(function (t) { x.list = root.ATSSkills.jobsIn(t).slice(0, 5); }, function () { x.list = []; delete theirs_[id]; }); } return theirs_[id];
    }
    var asking_ = {};      // for each job: which one is being asked about, and how far: { t, step: '' | 'which' | 'where', one }
    function know(one, j, r, use) {
      var box_ = el('div', 'jf-knows'), mine_ = theirJobs(use); if (!mine_.list) mine_.coming.then(function () { if (box_.isConnected) paint_(); });
      function m_() { return seen_(r.matches.filter(function (x) { return x.resume === use; })[0]); }
      function open_(m) { return (m.lack ? [m.lack] : []).concat(m.miss, m.near).filter(function (t) { return !root.ATSSkills.never(t); }); }
      function next_(m) { var t = open_(m).filter(function (x) { return !told(x) && !parts(x).some(told); })[0]; asking_[j.id] = { t: t || '', step: t && parts(t).length ? 'which' : '', auto: true }; }      // auto: opened by the page. A press on its chip makes it theirs, the press after that closes it
      function flip(t, step) { var a = asking_[j.id]; asking_[j.id] = a && a.t === t && !a.auto ? { t: '' } : { t: t, step: step, ping: !!(a && a.auto && a.t === t) }; paint_(true, false, t); }
      function put_(label, v) {
        var s = said(), a = asking_[j.id]; s.set(label, v); next_(m_()); live.textContent = (v.yes ? 'Yes, ' : 'No, ') + label + '. Saved.'; steady(one, function () { paint_(true); rebar(j.id, true); again(); }); recount(j.id); return a;
      }
      function chip(t, m, cur) { var a = told(t) || parts(t).map(told).filter(Boolean)[0], no = a && !a.yes, never = root.ATSSkills.never(t), c = never ? el('span', 'g-chip jf-chip', cap(t)) : button('g-chip jf-chip', cap(t), function () { flip(t, parts(t).length ? 'which' : ''); }); if (no) { c.classList.add('is-no'); c.append(el('small', '', 'No')); } if (!never) { c.dataset.t = t; if (cur && asking_[j.id].auto) c.classList.add('is-auto'); c.setAttribute('aria-pressed', String(!!cur && !asking_[j.id].auto)); c.setAttribute('aria-label', cap(t) + (no ? '. You said no. Change it' : '. Have you done this?')); } return add(el('li'), c); }
      function ask_(m) {
        var a = asking_[j.id]; if (!a || !a.t || open_(m).concat(adds(j, m).map(function (x) { return x.label; })).indexOf(a.t) < 0) return null; var t = a.one || a.t, had = told(t), paper = root.ATSSkills.paper(t), w = el('div', 'jf-q'), h = el('p', 'jf-q__h'), b = el('div', 'jf-q__b'), list_ = mine_.list; h.id = 'jfAsk'; w.setAttribute('role', 'group'); w.setAttribute('aria-labelledby', 'jfAsk');
        add(h, el('b', '', cap(t)), (a.step === 'which' ? ': which one have you done?' : a.step === 'where' ? ': where was it?' : paper ? ': do you have it?' : ': have you done this?')); add(w, h, b);
        function pick(words, small, on, f) { var x = button('g-btn jf-pick', null, f); add(x, el('span', '', words), small && el('small', '', small)); if (had) x.setAttribute('aria-pressed', String(!!on)); b.append(x); }
        if (a.step === 'which') { parts(a.t).forEach(function (x) { pick(cap(x), '', false, function () { asking_[j.id] = { t: a.t, one: x, step: '' }; paint_(true); }); }); pick('None of them', '', false, function () { put_(a.t, { yes: false }); }); return w; }
        if (a.step === 'where') {
          var f = el('form', 'jf-q__f'), i = el('input'), ok = el('button', 'g-btn', 'Save'), bad = el('p', 'jf-bad'); ok.type = 'submit'; f.noValidate = true; i.type = 'text'; i.maxLength = 120; i.autocomplete = 'off'; i.id = 'jfWhere'; i.setAttribute('aria-labelledby', 'jfAsk'); i.value = had && had.yes ? had.at : ''; bad.hidden = true; bad.id = 'jfWhereBad';
          f.addEventListener('submit', function (e) { e.preventDefault(); var v = i.value.replace(/\s+/g, ' ').trim(); if (v.length < 2) { bad.textContent = 'Type where it was, in a few words.'; bad.hidden = false; i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); return i.focus(); } put_(t, { yes: true, at: v }); });
          function back_() { asking_[j.id] = { t: a.t, one: a.one, step: '' }; var up_ = a.up || 0; a.up = 0; paint_(true); if (up_) root.scrollBy(0, -up_); } f.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); back_(); } });
          add(f, i, ok, button('jf-plain', 'Back', back_)); b.replaceWith(f); w.append(bad); return w;
        }
        if (paper) { pick('I have it', '', had && had.yes, function () { put_(t, { yes: true, at: '' }); }); pick('No', '', had && !had.yes, function () { put_(t, { yes: false }); }); return w; }
        if (!list_) { b.append(el('i', 'jf-b jf-b--btn'), el('i', 'jf-b jf-b--btn')); w.setAttribute('aria-busy', 'true'); return w; }
        list_.forEach(function (x) { pick(x.company, x.years, had && had.yes && low(had.at) === low(x.at), function () { put_(t, { yes: true, at: x.at }); }); }); if (!list_.length) pick('Yes', '', had && had.yes, function () { put_(t, { yes: true, at: '' }); });
        pick(list_.length ? 'Somewhere else' : 'Yes, and say where', '', had && had.yes && had.at && !list_.some(function (x) { return low(x.at) === low(had.at); }), function () { asking_[j.id] = { t: a.t, one: a.one, step: 'where' }; paint_(true, true); }); pick('No', '', had && !had.yes, function () { put_(t, { yes: false }); }); return w;
      }
      function goes(m) {
        var l = adds(j, m); if (!l.length) return null; var w = el('div', 'jf-tags jf-goes'), u = el('ul'), made = madeFor(j, r) === use;
        l.forEach(function (x) {
          var b = button('jf-plain', x.out ? 'Put it back' : 'Leave out', function () { said().leave(x.label, jobKey(j), !x.out); paint_(true); rebar(j.id); again(); var q = [].filter.call(box_.querySelectorAll('.jf-goes button'), function (y) { return y.dataset.k === low(x.label); })[0]; if (q) q.focus({ preventScroll: true }); live.textContent = x.label + (x.out ? ' goes on your tailored resume.' : ' is left out of your tailored resume.'); }), c = button('jf-plain', 'Change', function () { flip(x.label, ''); }); c.dataset.t = x.label; c.setAttribute('aria-expanded', String(asking_[j.id].t === x.label));
          b.dataset.k = low(x.label); b.setAttribute('aria-label', (x.out ? 'Put back: ' : 'Leave out: ') + x.label); c.setAttribute('aria-label', 'Change your answer: ' + x.label); u.append(add(el('li', x.out ? 'is-out' : ''), add(el('span', 'jf-goes__t'), el('b', '', cap(x.label)), el('small', '', x.out ? 'Left out' : x.at)), b, c));
        });
        return add(w, el('h3', '', made ? 'Not on the resume we made yet' : 'Goes on your tailored resume'), u);
      }
      // hold_: pressed in it. The question keeps its place on the screen, whatever grows or shrinks above it
      // from: the chip or "Change" that was pressed. Then the chips keep their place, and the focus goes back to it when the question closes
      function paint_(hold_, type_, from) {
        var at_ = !hold_ && box_.contains(document.activeElement) ? document.activeElement : null, know_ = one.querySelector('.jf-know'); if (hold_ && know_) know_.style.minHeight = know_.offsetHeight + 'px';      // a shorter question may not make the page shorter: the browser would pull everything down
        if (hold_) steady(one, draw_in, from); else draw_in(); var q = box_.querySelector('.jf-q'), a_ = asking_[j.id];
        if (from && !q) [].some.call(box_.querySelectorAll('[data-t]'), function (x) { if (x.dataset.t === from) { x.focus({ preventScroll: true }); return true; } }); if (q && a_.ping) { a_.ping = false; q.classList.add('is-ping'); }
        if (from && q) { var dock_ = phone() ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--jf-dock')) || 0 : 0, r_ = q.getBoundingClientRect(), low_ = r_.top + 90 - (root.innerHeight - dock_); if (low_ > 0) (phone() ? root : one).scrollBy({ top: Math.round(low_ + Math.min(r_.height - 90, 120)), behavior: calm_.matches ? 'auto' : 'smooth' }); }      // it opened out of sight: only then the page comes up to it
        if (q && type_) { q.querySelector('input').focus({ preventScroll: true }); clear_(q, a_); } else if (q && hold_ && had_in) q.querySelector('button').focus({ preventScroll: true }); else if (at_) [].some.call(box_.querySelectorAll('button'), function (x) { if (x.textContent === at_.textContent && x.dataset.k === at_.dataset.k) { x.focus({ preventScroll: true }); return true; } });      // drawn again with new numbers: the focus stays on the same button
      }
      // the field stands free above the keyboard and the bar at the bottom: the page moves as far as that takes, and back again on Back
      function clear_(q, a) {
        var v = root.visualViewport; function look() { var f = q.querySelector('input'); if (!q.isConnected) { if (v) v.removeEventListener('resize', look); return; } if (!f || !phone()) return; var b = Math.max(f.getBoundingClientRect().bottom, q.querySelector('button').getBoundingClientRect().bottom), dock = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--jf-dock')) || 0, end = Math.min(root.innerHeight - dock, v ? v.offsetTop + v.height : 1e5) - 12, d = b - end; if (d > 1) { var y = root.scrollY; root.scrollBy(0, d); a.up = (a.up || 0) + root.scrollY - y; } }
        look(); if (v) v.addEventListener('resize', look);
      }
      var had_in = false; function draw_in() {
        var m = m_(); had_in = box_.contains(document.activeElement); if (!asking_[j.id]) next_(m); var cur = asking_[j.id].t, rest = (m.lack ? [m.lack] : []).concat(m.miss, m.near), s = said(), q = s ? ask_(m) : null, ul = el('ul');
        rest.forEach(function (t, i) { var li = chip(t, m, q && t === cur); if (rest.length > 14 && i >= 12 && !box_.full && t !== cur) li.hidden = true; ul.append(li); }); if (rest.length > 14 && !box_.full) ul.append(add(el('li', 'jf-moretags'), button('', (rest.length - 12) + ' more', function () { box_.full = true; paint_(true); })));
        box_.replaceChildren(); add(box_, tags('You have', m.have.concat(m.paper || []), ''), rest.length ? add(el('div', 'jf-tags jf-asks'), el('h3', '', 'They also ask for'), ul, q) : q, goes(m), s && s.all().length ? el('p', 'jf-small', s.where() === 'account' ? 'Your answers are kept in your account and count for every job.' : s.where() === 'later' ? 'Kept on this device for now. We save it to your account when we can reach it.' : 'Your answers are kept on this device and count for every job.') : null);
      }
      box_.again = function () { paint_(); }; paint_(); return box_;
    }
    /** f changes this job; what they just pressed stays where it is on the screen. The question keeps its place, or (from: a chip was pressed, or there is none) the chips above it. */
    function steady(one, f, from) {
      function get(c) { return one.querySelector('.jf-knows ' + c); } function top(x) { return x ? x.getBoundingClientRect().top : null; }
      function press_() { var l = [].filter.call(one.querySelectorAll('.jf-knows [data-t]'), function (x) { return x.dataset.t === from; }); return l[0]; }
      var q = from ? top(press_()) : top(get('.jf-q')), a = top(get('.jf-asks')); f(); var x = from ? press_() : get('.jf-q'), y = q; if (q === null || !x) { x = get('.jf-asks'); y = a; } if (!x || y === null) return;
      var d = top(x) - y, part = one.querySelector('.jf-know'), pad = parseFloat(part.style.paddingTop) || 0; if (d > 1 && pad) { part.style.paddingTop = Math.max(0, pad - d) + 'px'; d = top(x) - y; } if (Math.abs(d) > 1) { if (phone() || one.scrollHeight <= one.clientHeight + 1) root.scrollBy(0, d); else one.scrollTop += d; d = top(x) - y; if (d < -1) part.style.paddingTop = (parseFloat(part.style.paddingTop) || 0) - d + 'px'; }      // at the very top there is nothing to scroll back: the room is kept instead
    }
    // what they said changed: this job is counted again by the server, and so is the list. The numbers change where they stand; the order waits for the next list
    var countT = 0, countN = 0; function recount(id) {
      clearTimeout(countT); countT = setTimeout(async function () {
        if (open) id = open; var mine = ++countN, l = list, d = jobs[id]; Object.keys(jobs).forEach(function (k) { if (+k !== +id && !jobs[k].coming) delete jobs[k]; });      // the one they look at now; the others are asked for again when they are opened
        drop();
        try { var a = await ask({ action: 'job', id: id }); if (mine !== countN) return; if (jobs[id] === d && d && d.data) { a.matches.forEach(function (m) { var i = d.data.matches.findIndex(function (x) { return x.resume === m.resume; }); if (i >= 0) d.data.matches[i] = m; }); d.data.best = a.best || d.data.best; if (open === id) numbers(id); } } catch (e) {}
        try {
          for (var p = 0, last = l && l.page || 0; p <= last && p < 6; p++) { var x = null; for (var go = 0; go < 8; go++) { x = await ask(query(p)); if (mine !== countN || list !== l) return; if (!x.checking) break; await new Promise(function (y) { setTimeout(y, 400); }); } (x.jobs || []).forEach(function (n_) { var j = l.jobs.filter(function (y) { return y.id === n_.id; })[0]; if (j) { j.pct = n_.pct; j.have = n_.have; j.total = n_.total; j.lack = n_.lack; fresh_(j); } }); } glow();
        } catch (e) {}
      }, 700);
    }
    function fresh_(j) { var b = host.querySelector('.jf-job[data-id="' + j.id + '"]'), a = b && b.querySelector('.jf-ring'), n_ = a && ring(j); if (n_ && n_.textContent !== a.textContent) a.replaceWith(n_); var p = b && b.querySelector('.jf-paid'), had = p && p.querySelector('.jf-lack'), now = lackOf(j); if (p && (had ? had.textContent : '') !== (now ? now.textContent : '')) { if (had) had.remove(); if (now) p.append(now); } }
    function numbers(id) {
      var one = host.querySelector('.jf-one'), j = jobOf(id), d = jobs[id]; if (!one || !j || !d || !d.data) return; var use = resumeFor(j, d.data), m = d.data.matches.filter(function (x) { return x.resume === use; })[0], was = one.querySelector('.jf-score'), now = m && ring(m, true); if (was && now && was.textContent !== now.textContent) was.replaceWith(now);
      var k = one.querySelector('.jf-knows'), at_ = k && (k.querySelector('.jf-q') || k.querySelector('.jf-asks')), y_ = at_ && at_.getBoundingClientRect().top, sees = at_ && y_ > 0 && y_ < root.innerHeight; function redo() { if (k && !k.querySelector('form')) k.again(); var s = one.querySelector('#jfResume'); if (s) [].forEach.call(s.options, function (q) { var g = d.data.matches.filter(function (x) { return x.resume === q.value; })[0]; if (pctOf(g) !== null) q.textContent = q.textContent.replace(/ \(\d+%\)$/, '') + ' (' + pctOf(g) + '%)'; }); rebar(id, sees); again(); } if (sees) steady(one, redo); else redo();
    }
    function lackOf(j) { return j.lack ? el('span', 'jf-lack', 'Needs ' + j.lack) : null; }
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
      var w = el('div', 'jf-main is-wait'), pair = el('div', 'jf-pair'), b = button('g-btn jf-go', null, function () { if (w.press && !w.busy) w.press(); }), b2 = button('g-btn jf-go', '', function () { if (w.press2 && !w.busy) w.press2(); }), a = out('g-btn jf-go jf-go--out', '', '#'), say = el('p', 'jf-step'), ring_ = ['jf-seg jf-seg--bg', 'jf-seg jf-seg--fg'].map(function (c) { return draw_('circle', { cx: 24, cy: 24, r: 20, 'class': c, transform: 'rotate(-90 24 24)' }); });
      say.setAttribute('role', 'status'); b.append(draw_('svg', { viewBox: '0 0 48 48', 'class': 'jf-circle', 'aria-hidden': 'true', focusable: 'false' }, ring_), el('i', 'jf-dot'), add(el('span', 'jf-go__w'), draw_('svg', { viewBox: '0 0 24 24', 'class': 'jf-check', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M5 12.5l4.5 4.5L19 7.5' })]), el('span')));
      w.b = b; w.b2 = b2; w.a = a; w.say = say; b.hidden = b2.hidden = a.hidden = true; return add(w, el('i', 'jf-b jf-b--main'), add(pair, b, b2, a), add(el('div', 'jf-main__u'), say));
    }
    function mainOf(one) { return one && one.querySelector('.jf-main'); }
    // x: { wait } or { kind, words, name, say, press, done, now, still, two, best }.  The first button stays the same one, so it can grow into the circle and keeps the focus.
    // two: { words, name, press | url }: the second way, beside the first. Always in this order on every job; best: 1 or 2, the one we would take, which is the filled one
    function setMain(one, x) {
      var w = mainOf(one); if (!w) return; x = x || { wait: true }; var two = !x.wait && x.two || null, url = two && two.url || '', held = document.activeElement, was = held === w.b || held === w.b2 || held === w.a; if (two && w.busy) return;      // pressed: the two stay as they are until it is clear what comes
      w.className = 'jf-main' + (x.wait ? ' is-wait' : '') + (x.kind ? ' is-' + x.kind : '') + (x.still ? ' is-still' : '') + (two ? ' is-two' : ''); w.b.hidden = !!x.wait; w.b2.hidden = !two || !!url; w.a.hidden = !url; w.press = x.press || null; w.press2 = two && two.press || null;
      [w.b, w.b2, w.a].forEach(function (q, i) { q.classList.toggle('is-plain', !!two && (x.best === 2) === !i); });
      if (two) { var q_ = url ? w.a : w.b2; if (q_.textContent !== two.words) q_.textContent = two.words; if (url) w.a.href = url; if (two.name) q_.setAttribute('aria-label', two.name); else q_.removeAttribute('aria-label'); }
      var words = x.words || '', t = w.b.querySelector('.jf-go__w > span'); if (t.textContent !== words) t.textContent = words; if (x.name) w.b.setAttribute('aria-label', x.name); else w.b.removeAttribute('aria-label');
      { var line_ = w.b.querySelector('.jf-seg--fg'); line_.dataset.done = x.done || 0; line_.dataset.now = x.now === undefined ? -1 : x.now; line_.style.strokeDashoffset = x.now >= 0 || x.done ? 126 - 126 * Math.min(4.5, (x.done || 0) + .5) / 4.5 : 126; }      // one line that fills by the steps our server has reported
      if (w.say.textContent !== (x.say || '')) w.say.textContent = x.say || ''; if (was && held.hidden && !w.b.hidden) w.b.focus({ preventScroll: true });
    }
    function works(say, f, second) {      // one press at a time, of either button; the pressed one says what it is doing
      return async function () {
        var w = mainOf(host.querySelector('.jf-one')), id = open, t = second ? w.b2 : w.b.querySelector('.jf-go__w > span'), had = t.textContent, both = [w.b, w.b2]; if (w.busy) return; w.busy = true; both.forEach(function (b) { b.setAttribute('aria-disabled', 'true'); }); if (say) t.textContent = say;
        try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } w.busy = false; both.forEach(function (b) { b.removeAttribute('aria-disabled'); }); if (say && t.textContent === say) t.textContent = had; if (open === id) again();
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
      if (p.step === 'needs-you') { var code = /^Type the code/.test(p.words), q = /^Answer \d/.test(p.words); return { kind: 'ask', words: code ? 'Type the code' : q ? p.words : /^Look it over/.test(p.words) ? 'Look it over' : 'Finish it', say: last, press: see }; }      // what it is about stands in the box under it, once
      if (SHORT[p.step]) return { kind: 'end', words: p.step === 'unknown' ? 'See how it stands' : 'See what happened', say: last || (/don.t know yet/.test(p.words) ? 'Not known yet' : SHORT[p.step]), press: see };
      var line = p.step === 'line' || p.step === 'later', say = p.step === 'line' ? (/^Handing/.test(p.words) ? p.words : 'Waiting its turn') : p.words;
      return { kind: 'run' + (line ? ' is-line' : ''), words: 'Applying', name: say + (line ? '' : ', step ' + (p.done + 1) + ' of ' + p.of) + '. See this application', say: last || say, done: p.done, now: line ? -1 : p.done, still: p.stale, press: see };
    }
    function canApply(url, resume, have) { var ap = o.apply && o.apply(); return !!(ap && list && list.pro && url && ap.takes(url) && o.store && resume && (!have || have.stage === 'saved')); }
    function matchOf(r, resume) { return seen_(r.matches.filter(function (x) { return x.resume === resume; })[0]) || null; }
    // what tailoring can do here, from the match alone. made: this resume is the one made for this job
    function caseOf(j, r, resume) { var m = matchOf(r, resume); return !m ? 'none' : madeFor(j, r) === resume ? 'made' : adds(j, m).some(function (x) { return !x.out; }) ? 'help' : !m.total ? 'few' : m.have.length >= m.total ? 'fit' : m.near.length ? 'help' : 'gap'; }
    function mainFor(j, r, url, resume) {
      var have = url && saved(url), p = slowly(j), ap = o.apply && o.apply(), soon = o.applySoon && o.applySoon(), known = ap && ap.known ? ap.known() : 'yes';
      if (p) return stepLook(p); if (starting[j.id]) return { kind: 'run is-line', words: 'Applying', name: 'Starting', say: 'Starting', done: 0, now: -1 };
      if (soon || ap && !known) return { wait: true };      // before our server has answered nobody knows if this one is already on its way
      if (ap && known === 'lost' && url && ap.takes(url)) return { kind: 'end', words: 'Try again', say: 'We cannot see your applications right now', press: works('Trying', function () { return ap.look(); }) };
      if (have && have.stage !== 'saved') return { kind: 'end', words: 'See it in Applications', press: function () { root.location.hash = '#job/' + encodeURIComponent(have.id); } };
      // two ways on every job, always the same two in the same place, and what they press is what happens (Darius, 01-02). The filled one is what we would do; nothing is chosen for them.
      // Tailor and apply: one resume is written for this job, from the one it is checked against, and goes along. Apply as is: that resume, unchanged, and nothing is taken from the plan.
      // A form we can't fill in: the same two, and both end on the company's own page. Where tailoring has to be paid first, it leads to where the price stands and waits for a press there
      var can = canApply(url, resume, have), d = deal(), site = can ? '' : 'Opens their site', costs = d.price ? 'Tailoring is ' + d.price : d.uses ? 'Tailoring uses ' + d.uses : '';
      if (!url) return { words: 'Tailor my resume' + (d.price ? ', ' + d.price : ''), press: works('Opening', function () { return toTailor(j, url, resume); }) };
      function go(way) {
        return async function () {
          var bar = host.querySelector('.jf-bar'), agree = bar && bar.agree, id = j.id, as_ = way === 'asis', words = as_ ? '' : (await needs(j)).posting; if (starting[id]) return; address(id); starting[id] = 1; again();      // the address: a reload in the middle comes back to this job
          try { await ap.press({ agree: agree, fresh: !have, feed: id, title: r.job.original || j.title, company: j.company, place: where(j), pay: pay(j), url: url, resume: resume, way: way, decide: !!ap.decides, own: as_, posting: words, words: words, row: function () { return keep(j, url, resume); } }); } finally { delete starting[id]; marks(); if (open === id) rebar(id); }
        };
      }
      var made = caseOf(j, r, resume) === 'made', tailor_ = d.price && made || can && !ap.decides ? function () { return toTailor(j, url, resume); } : can && !d.price ? go('tailor') : function () { return goOut(j, url, resume); };
      return { words: 'Tailor and apply', press: works(can && !d.price && ap.decides ? '' : 'Opening', tailor_), two: can ? { words: 'Apply as is', press: works('', go('asis'), true) } : { words: 'Apply as is', name: 'Apply as is, opens their site', url: url }, best: lone(j, r, resume) ? 2 : 1, say: [site, costs].filter(Boolean).join('. ') };
    }
    /** Their resume is right as it is: it goes unchanged, unless they want it otherwise. */
    function lone(j, r, resume) { var c = caseOf(j, r, resume), m = matchOf(r, resume); return c === 'made' ? !adds(j, m).some(function (x) { return !x.out; }) : c === 'few' || c === 'fit' || strong_(j, r, resume); }
    function strong_(j, r, resume) { var m = matchOf(r, resume); return !!m && (pctOf(m) >= 70 || m.total > 0 && m.sure.length >= m.total) && !adds(j, m).some(function (x) { return !x.out; }); }
    /** The resume is written in the job's panel, and their page opens from there. Where the page has no such panel: the Tailor page, and back here. */
    async function goOut(j, url, resume) { if (!o.prepare || !o.store) return toTailor(j, url, resume); address(j.id); var id = await keep(j, url, resume), words = (await needs(j)).posting; await o.prepare(id, words, resume); }
    // to the Tailor page with this job; its way back leads to this very job (assets/from-dash.js takes the address of the page they left)
    async function toTailor(j, url, resume) { address(j.id); if (o.store && url) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined }); }
    // what tailoring costs this person: uses (from their plan) or price and line, from the numbers their dashboard already has. Unknown (the plan did not load): nothing is said about it. over: Pro, and all of this month's are used
    function deal() {
      var x = o.offer && o.offer(), price = (/\$\d+(\.\d\d)?/.exec(o.price()) || [])[0], over = !!(x && x.kind === 'one' && list && list.pro);
      return !x ? { line: '' } : x.kind === 'pro' || x.kind === 'pack' ? { uses: x.left === 1 ? 'your last one' : '1 of your ' + n(x.left) } : { line: over ? price : price + (x.pack ? ', or 10 for ' + x.pack : ''), price: price, over: over };
    }
    function names(l, most) { l = l.map(String); if (l.length > most) l = l.slice(0, most - 1).concat(n(l.length - most + 1) + ' more'); return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
    // the offer, honest: tailoring is only called helpful where the resume has something it does not show clearly. The bars count what the resume has: clearly, and clearly plus unclear
    var saving = {};      // for each job: a save on its way (true), or when it was pressed last
    function offerFor(j, r, resume, asis) {      // asis: a strong match already. It only says how things stand: which way they go is theirs to press
      var m = matchOf(r, resume), c = caseOf(j, r, resume), t = m ? m.total : 0, h = m ? (m.sure || m.have).length : 0, asks = r.asks ? r.asks.length : 0, more = m ? m.near.length + m.mine.length : 0, miss = m ? m.miss : [], no = m && m.lack && told(m.lack);
      if (c === 'none') return ['', 'We have no resume of yours to compare', (asks ? 'They ask for ' + many(asks, 'thing') + '. ' : '') + 'Add yours, and tailoring puts what you have for this job up top, in their words.'];
      if (m.lack) return ['', 'They ask for ' + (/^[aeiou]|^(?:RN|LPN|MA|NP|FN)\b/i.test(m.lack) ? 'an ' : 'a ') + m.lack, no ? 'You told us you don\u2019t have it. You can still apply.' : 'It is not on your resume. If you have it, tell us below.'];
      if (c === 'made') return ['fit', 'Your resume is tailored to this job', !lone(j, r, resume) ? 'What you told us since is not on it yet.' : t ? 'It shows ' + n(h) + ' of the ' + many(t, 'thing') + ' they ask for.' : 'It is under Resumes too.'];
      if (c === 'few') return ['', 'Their posting gives few details', 'There is little to compare, so tailoring adds little here.'];
      if (c === 'fit') return ['fit', 'Your resume already shows ' + (t === 1 ? 'the one thing' : 'all ' + n(t) + ' things') + ' they ask for', 'Tailoring would add little here.'];
      if (asis) return ['fit', 'Your resume is already a strong match', 'It clearly shows ' + n(h) + ' of the ' + many(t, 'thing') + ' they ask for' + (m.near.length ? ', and ' + n(m.near.length) + ' in part' : '') + '.' + (pctOf(m) !== null ? ' The ' + pctOf(m) + '% also counts your past jobs.' : '')];      // hard.mjs: how near their own jobs are is part of the number
      if (c === 'help') return ['help', 'You have ' + n(Math.min(t, h + more)) + ' of the ' + many(t, 'thing') + ' they ask for', h ? 'Your resume only shows ' + n(h) + '. Tailoring can show the other ' + (more === 1 ? 'one' : n(more)) + '.' : 'Your resume shows none of them clearly. Tailoring can show ' + (more === 1 ? 'that one' : 'those ' + n(more)) + '.'];
      return ['', 'They ask for ' + many(miss.length, 'thing') + ' your resume does not show', cap(names(miss, 4)) + '. If you have done ' + (miss.length === 1 ? 'it' : 'any of it') + ', tell us below.'];
    }
    // one block for each thing they ask for. Dark: the resume shows it clearly. Green: our check finds it there, but not clearly (near), so tailoring can show it. Pale: it is not there, and tailoring does not add it
    // asis: a strong match already, so nothing is promised in green: clearly (dark), in part (half), not there
    function blocks(m, asis) {
      var d = el('div', 'jf-things'); d.setAttribute('aria-hidden', 'true'); for (var i = 0; i < m.total; i++) { var x = el('i', i < m.sure.length ? 'has' : asis ? (i < m.sure.length + m.near.length ? 'part' : '') : i < m.have.length + m.near.length ? 'add' : ''); x.style.setProperty('--k', i); d.append(x); } if (m.lack) d.append(el('i')); return d;
    }
    // the one number from outside: its words, source and link come from assets/sell-facts.js, never from here
    var factsAsk = null; function needFacts() { return factsAsk = factsAsk || (root.ATSFacts ? Promise.resolve() : new Promise(function (yes) { var s = el('script'); s.src = root.ATSFile ? root.ATSFile('sell-facts.js') : '/assets/sell-facts.js?v=20261230b'; s.onload = yes; s.onerror = function () { factsAsk = null; }; document.head.append(s); })); }      // asked for with the list, so the line does not come after the offer it stands in
    function studyLine() {
      var p = el('p', 'jf-proof'); p.hidden = true; function fill() { var f = root.ATSFacts && root.ATSFacts.facts.tailored; if (!f || !link(f.link)) return; var m = /^(.+) \((.+), (\w+)\)\.$/.exec(f.short), a = out('', m ? m[3] + ' study, ' + m[2] : 'See the study', f.link); a.title = f.source; p.replaceChildren((m ? m[1] + '.' : f.short) + ' ', a); p.hidden = false; }
      if (root.ATSFacts) fill(); else needFacts().then(fill); return p;
    }
    function nowOf(j, url) { var have = url && saved(url), p = shownStep(j), ap = o.apply && o.apply(); return JSON.stringify([o.offer ? o.offer() : 0, !!ap, o.applySoon ? o.applySoon() : 0, ap && ap.known ? ap.known() : 0, p ? [p.stale, p.stale && p.words, p.step === 'opening' || p.step === 'answers' || p.step === 'resume' || p.step === 'sending' ? 'run' : p.step, p.step === 'line' || !/^(opening|answers|resume|sending)$/.test(p.step) ? p.words : ''] : '', have ? have.stage : '', ap && ap.allowed ? ap.allowed() : 0]); }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), up = el('div', 'jf-up'), words = el('div', 'jf-up__w'), deed = bar.deed = el('div', 'jf-bar jf-deed'), acts = el('div', 'jf-acts'), under = el('div', 'jf-under'), keep_ = el('div', 'jf-keep'), have = saved(url), ap = o.apply && o.apply(), p = shownStep(j), past_ = have && have.stage !== 'saved', c = caseOf(j, r, resume), d = deal(), asis = strong_(j, r, resume), x = offerFor(j, r, resume, asis);
      bar.dataset.now = nowOf(j, url);
      function busy(b, say, f) { return async function () { if (b.disabled) return; var was = b.textContent; b.style.minWidth = b.offsetWidth + 'px'; b.disabled = true; b.textContent = say; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } b.disabled = false; b.textContent = was; b.style.minWidth = ''; }; }
      if (p) {      // it is on its way, or over: the two ways make room for what is going on, in full words
        var run = /^(opening|answers|resume|sending)$/.test(p.step), full = p.stale && p.step !== 'confirmed' ? 'We cannot reach our server right now. The last we know: ' + p.words.replace(/\.$/, '') + '.' : p.step === 'confirmed' ? 'Their page confirmed it. You find it under Applications.' : run ? 'You can leave this page. It goes on, and we tell you when it needs you.' : /^Handing/.test(p.words) ? 'Keep this page open for a moment, until our server has it.' : p.step === 'line' ? p.words + '. You can leave this page, it keeps its place.' : p.step === 'later' ? p.words + ', because today\u2019s limit is reached. It starts by itself.' : p.step === 'needs-you' ? /^Look it over/.test(p.words) ? 'The form is filled in. Nothing goes out until you send it.' : /^Type the code/.test(p.words) ? 'They sent a code to your email. It goes on when you have typed it.' : /^Answer \d/.test(p.words) ? 'They ask something only you can answer. Then it goes on.' : 'It waits for you: ' + p.words.charAt(0).toLowerCase() + p.words.slice(1).replace(/\.$/, '') + '.' : p.words;
        up.classList.add('is-go', p.step === 'confirmed' ? 'is-fit' : p.step === 'needs-you' ? 'is-help' : 'is-calm'); var mm = matchOf(r, resume); add(words, el('b', '', x[1]), el('p', '', x[2]), mm && mm.total ? blocks(mm, asis) : null); add(up, words, add(el('div', 'jf-now'), el('b', '', 'Your application'), el('p', '', full)));      // how they match stays; what goes on stands where the two ways stood
      } else if (past_) up = null;
      else {
        var m_ = matchOf(r, resume); up.classList.add('is-' + (x[0] || 'calm')); add(words, el('b', '', x[1]), el('p', '', x[2]), m_ && m_.total ? blocks(m_, asis) : null); up.append(words);
        if (c === 'help' && !asis) up.append(studyLine()); if (url) up.append(ways_());
      }
      // what each of the two does and takes, in the order they stand in
      function ways_() {
        var can = canApply(url, resume, have), l = el('ul', 'jf-two'); function way(name, does, takes) { l.append(add(el('li'), el('b', '', name), ' ', add(el('span', '', does + ' '), takes && el('i', takes.length > 20 ? 'jf-long_' : '', takes)))); }
        way('Tailor and apply', can ? 'We write a resume for this job, then fill in their form with it.' : 'We write a resume for this job, then you apply on their site.', d.uses ? 'Uses ' + d.uses + '.' : d.over ? 'This month\u2019s are used, so it is ' + d.price + '.' : d.line ? 'It is ' + d.line + '.' : '');
        way('Apply as is', can ? 'We fill in their form with your resume, unchanged.' : 'Their site opens, and you use your own resume.', d.price ? 'Free.' : d.uses ? 'Uses nothing.' : ''); return l;
      }
      // Save is on or off, in the same place, and never leads away from here. A double press counts once
      async function flipSave() {
        if (saving[j.id] && (saving[j.id] === true || Date.now() - saving[j.id] < 450)) return; var b = this.closest ? this : keep_.querySelector('button'), on = !!saved(url), id = on && saved(url).id, tell;
        function after_(words) { marks(); rebar(j.id); again(); var a = host.querySelector('.jf-save'); if (a) a.focus({ preventScroll: true }); live.textContent = words; }
        function off() { var gone_ = o.store.drop(id); after_('Removed from your list.'); Promise.resolve(gone_).catch(function () { after_('It was not removed.'); o.say('It was not removed. Try again.'); }); }
        function back() { Promise.resolve(o.store.undrop(id)).catch(function () { after_('It was not saved.'); o.say('It was not saved again. Try again.'); }); after_('Saved to Applications.'); }
        if (on) { saving[j.id] = Date.now(); off(); o.say('Taken off your list', o.store.undrop ? [['Undo', back]] : null); return; }
        saving[j.id] = true; b.textContent = 'Saved'; b.classList.add('is-on'); b.setAttribute('aria-pressed', 'true');      // shown at once; taken back when it did not work
        try { id = await keep(j, url, resume); saving[j.id] = Date.now(); after_('Saved to Applications.'); o.say('Saved to your list', o.store.drop ? [['Undo', function () { var x = o.store.get(id); if (x && x.stage === 'saved') off(); }]] : null); }
        catch (e) { delete saving[j.id]; after_('It was not saved.'); o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'It was not saved. Try again.'); }
      }
      function tail() {
        var can = !p && canApply(url, resume, have), save = null, held = keep_.contains(document.activeElement); keep_.replaceChildren(); acts.replaceChildren(); under.replaceChildren(); bar.agree = null;
        if (o.store && url && !past_ && !p) { save = button('g-btn jf-save' + (have ? ' is-on' : ''), have ? 'Saved' : 'Save', flipSave); save.setAttribute('aria-pressed', String(!!have)); }
        else if (p) { save = button('g-btn', 'See it in Applications', function () { ap.open(p.id); }); }
        if (save) { keep_.append(save); acts.append(keep_); } acts.hidden = !acts.firstChild;
        if (can) {      // what goes along, and their yes, before the press
          var agree = ap.agree && ap.agree({ company: j.company }), mine = el('a', '', 'My answers'); mine.href = '#answers'; bar.agree = agree; add(under, agree, add(el('p', 'jf-small jf-kept'), 'Either way, we fill in their form with ', mine, agree ? '.' : ', and you press Send.'));
        }
        else if (!p && !past_ && url && !list.pro && o.launched && o.launched()) under.append(add(button('jf-pro', null, o.plan), el('i', '', 'Pro'), 'We fill in and send it for you'));
        if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'We could not check if this job is still open. Their own page says so.')); if (p && /^(opening|answers|resume|sending|line)$/.test(p.step)) { var mine_ = el('a', '', 'My answers'); mine_.href = '#answers'; under.append(add(el('p', 'jf-small jf-kept'), 'We fill in their form with ', mine_, '.')); } under.hidden = !under.firstChild; deed.hidden = acts.hidden && under.hidden; if (held && save) save.focus({ preventScroll: true });
      }
      tail(); add(deed, acts, under); return add(bar, up);
    }
    // the part under the facts again, when something about it changed. The rest of the job stays where it is
    var deeds = {}; function roomy(id, deed) { if (deeds[id] && (deed.hidden || deed.offsetHeight < deeds[id])) { deed.hidden = false; deed.style.minHeight = deeds[id] + 'px'; } }      // what stands under it keeps its place when there is less to press
    function rebar(id, still) {      // still: they are pressing something below it, which may not move
      var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), d = jobs[id], j = open === id && d && d.data && jobOf(id); if (!bar || !j) return; var deed = one.querySelector('.jf-deed'), held = document.activeElement, sw = held && held.type === 'checkbox' && bar.contains(held), in_ = bar.contains(held), low_in = deed && deed.contains(held), agreed = low_in && held.type === 'checkbox', tall = bar.offsetHeight, y = one.scrollTop, deed_h = deed ? deed.offsetHeight : 0;
      var next = actions(j, d.data, link(d.data.job.url), resumeFor(j, d.data)); next.style.setProperty('--jf-age', age(partAt)); bar.replaceWith(next); if (deed) deed.replaceWith(next.deed); var on_ = Date.now() - softAt; if (on_ < SOFT) { softly(next, on_); softly(next.deed, on_); } hold(next, tall, bar, still); if (deed_h) { deeds[id] = deed_h; roomy(id, next.deed); } one.scrollTop = y;
      var f = sw && next.querySelector('.jf-switch input') || in_ && next.querySelector('button, a') || agreed && next.deed.querySelector('input') || low_in && next.deed.querySelector('.jf-keep button, button, a'); if (in_ || low_in) (f || mainOf(one).b).focus({ preventScroll: true });
    }
    // nothing under it moves while they look: where the strip says something else now (the offer, then the application) it keeps the height it had, and only grows when it has to
    function hold(now, tall, old, still) {
      var a = old.querySelector('.jf-up'), b = now.querySelector('.jf-up'); if (!b || !tall) return; if (a) b.style.minHeight = Math.max(parseFloat(a.style.minHeight) || 0, tall) + 'px'; if (a && a.classList.contains('is-go') !== b.classList.contains('is-go')) softly(b);
      var to = now.offsetHeight; if (!still && !calm_.matches && now.animate && Math.abs(to - tall) > 2) now.animate([{ height: tall + 'px', overflow: 'clip' }, { height: to + 'px', overflow: 'clip' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
    // a phone: the main button is a bar at the bottom. The page keeps room for it, and it stands on top of the line about the other applications
    function room() {
      var html = document.documentElement, w = mainOf(host.querySelector('.jf-one')), bar = document.querySelector('.ap-bar'), p = open && jobOf(open) && stepOf(jobOf(open)); html.toggleAttribute('data-job-alone', !!p && going.every(function (x) { return x.id === p.id || x.step === 'confirmed'; }));
       html.style.setProperty('--jf-dock', (phone() && w && w.getClientRects().length ? w.offsetHeight : 0) + 'px');
    }
    // ---- about this job: the start of the posting, what they do there, and the way to the whole of it on the company's own page. The employer's whole text is never printed here
    function about(j, r, url) {
      var box_ = el('section', 'jf-about'), h = el('h3', '', 'About this job'), hold = el('div'), id = j.id, site = url && out('jf-src', 'Read the full posting on ' + (j.company ? j.company + (/s$/i.test(j.company) ? '\u2019' : '\u2019s') : 'the company\u2019s') + ' site', url); h.id = 'jfAbout'; h.tabIndex = -1; box_.setAttribute('aria-labelledby', 'jfAbout'); add(box_, h, hold);
      function line() { var l = el('div', 'jf-about__l'); for (var i = 0; i < arguments.length; i++) if (arguments[i]) l.append(arguments[i]); return l; }
      function list_(items) { var u = el('ul'); items.forEach(function (t, i) { var li = el('li', '', t); if (i > 3) li.hidden = true; u.append(li); }); return u; }
      function show(x) {
        hold.removeAttribute('aria-busy'); if (!x.start && !x.duties.length && x.lines.join('').length < 20) return hold.replaceChildren(el('p', '', 'We do not have the words of this posting.' + (url ? ' Read it on their site.' : '')), line(site));
        var words = x.start && el('p', 'jf-about__s', x.start), ul = x.duties.length ? list_(x.duties) : x.lines.length > 1 ? list_(x.lines) : null, b = button('g-btn', '', function () { jobs[id].full = !jobs[id].full; fold(); if (!jobs[id].full && h.getBoundingClientRect().top < 90) h.scrollIntoView({ block: 'nearest' }); }), l = line(b, site);
        hold.replaceChildren(); add(hold, words, x.asks && el('p', '', 'They only list what they ask for.'), x.duties.length ? el('h4', 'jf-sr', 'What you do') : null, ul || (x.lines.length ? el('p', '', x.lines[0]) : null), l);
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
        if (/^#feed\/\d/.test(root.location.hash) && root.location.hash !== '#feed/' + id && instead[+root.location.hash.slice(6)] !== undefined) root.history.replaceState(root.history.state, '', id ? '#feed/' + id : '#feed'); setTimeout(tell); if (behind && !list && !body.hasAttribute('aria-busy')) seen = false; if (seen && behind) renew(); else if (seen) ahead();
        if (!seen) { if (list) deep = list.page || 0; open = id || (phone() ? 0 : open); from_ = !id && open ? { id: open } : null; load(); return; }
        if (!list || editing) return;
        if (id && !jobOf(id)) { bring(id).then(function (g) { if (root.location.hash !== '#feed/' + id || !list || editing) return; if (g) open = id; else lostJob(id); draw(); if (phone()) root.scrollTo(0, 0); }); return; }      // not on the pages loaded so far
        if (!phone()) { if (id && id !== open) { if (host.querySelector('.jf-side') && has(list, id)) { choose(id); inSight(host.querySelector('.jf-job[data-id="' + id + '"]')); } else { open = id; draw(); } } else root.requestAnimationFrame(function () { line(); glow(); }); return; }
        if (id === was) return; open = id; swapPage();
        if (id) { root.scrollTo(0, 0); var h = host.querySelector('.jf-one h2'); if (h) h.focus({ preventScroll: true }); }
        else { root.scrollTo(0, top); var b = host.querySelector('.jf-job[data-id="' + was + '"]'); if (b) b.focus({ preventScroll: true }); }
      },
      moved: moved,
      posting: function (url) { var t = ''; Object.keys(jobs).forEach(function (k) { var d = jobs[k]; if (url && d.data && d.words && d.words.posting && link(d.data.job.url) === link(url)) t = d.words.posting; }); return t; },      // the whole text of a job that was opened here: counted from it, the number in its panel is the one of its card (a kept job only holds what they ask for)
      back: function (id) { id = +id; var at = id; for (var hop = 0; at && at !== open && instead[at] !== undefined && hop < 50; hop++) at = instead[at]; if (id && at === open) { wish = { id: id, at: open }; if (id !== open && list && has(list, id)) { behind = true; renew(); } } },      // Undo: that job is about to come back
      paint: function () {
        if (!list || editing) return; marks(); var d = open && jobs[open], url = d && d.data && link(d.data.job.url), j = open && jobOf(open); if (url === false || !d || !d.data || !j) return;
        var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), use = resumeFor(j, d.data); if (one && one.inert && 'kept' in one.dataset) return void detail(one, open); if (!one || !mainOf(one)) { if (one && stepOf(j)) detail(one, open); return; } setMain(one, mainFor(j, d.data, url, use)); if (bar && bar.dataset.now !== nowOf(j, url)) rebar(open); marks(); room();      // marks once more: the step the button shows has just moved on, and the row says the same
      },
      stale: function () { cv++; drop(); if (list && onPage() || !list && body.hasAttribute('aria-busy')) behind = true; else seen = false; },      // the old list stays until the new one is here
      none: function () { var p = list && list.prefs; return p && p.title && !sumOf(list) ? { title: (p.titles && p.titles[0] && p.titles[0].title) || p.title, place: p.place || '' } : null; },      // no job fits: what they searched, for the job sites
      jobs: function () { return list ? list.jobs.map(function (j) { return { id: j.id, title: j.title, company: j.company, place: where(j), pct: pctOf(j), url: link(j.url) }; }) : []; }
    };
  }
  root.ATSJobFeed = { mount: mount, read: read };
})(window);
