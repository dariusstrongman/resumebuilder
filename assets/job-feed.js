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
 * A free member (12-31): the server sends day: { opened, searches, late } and locked: [{ title, pct, miles, remote }]. Opening a job uses one of the day, so nothing is ever opened here without a press: not the first
 * one of a list, not ahead of time, not by the arrow keys. What is locked comes without company, link and text; this file has nothing to hide.
 *
 * "About this job" shows a short start of the posting's own words: `about` from the server ({ start, duties }), or, while a server does not send it, the same cut from its answer to `needs` by read() below. All job text is untrusted: it goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PRO = 'Go Pro, $15 a month', ALL = 'See them all with Pro', COST = '$15 a month, or $99 a year. Cancel anytime.', PHONE = '(max-width:900px)';
  var FAILED = { gone: 'This job is no longer listed.', limit: 'This job is not in your list any more.' }, GO = 'g-btn g-btn--go', NAVY = 'g-btn g-btn--main';      // yellow only for tailoring, applying and paying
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
  // our estimate where the company lists no pay (the server's est): never in pay(), so nothing that saves, tailors or applies can take it for the company's own number
  function guessed(j, short) { var e = !pay(j) && j.est; return e && e.min && e.max ? 'About ' + (short ? payShort : pay)({ pay_min: e.min, pay_max: e.max, pay_unit: e.unit }) : ''; }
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
    host.replaceChildren(head, body, live); var want = {}, starting = {}, going = [];      // want: the switch, as they left it for this job. starting: Apply was pressed, our own row is being made. going: every application, as assets/apply.js told it last
    var phone = function () { return wide.matches; }, tells = { kind: true, shift: true };      // tells: which facts this server sends, so a waiting job keeps room for those only
    host.classList.add('jf');
    // their own resume (assets/own-resume.js): added right here. It is words without a file, so it never goes to a company and no job is tied to it
    function adds(cls, text) { if (o.own) return button(cls, text, function () { o.own.add(); }); var a = el('a', cls === NAVY ? NAVY : '', text); a.href = '/tailor/'; return a; }
    function owns(id) { return !!(o.own && id && o.own.is(id)); }
    function rationed(l) { l = l || list; return !!l && !l.pro && !!l.day; }      // a free day that our server counts by what is opened
    function shut(l, id) { return rationed(l) && !l.jobs.some(function (j) { return j.id === id && j.opened; }); }      // opening this one would use one of the day
    // what stands on the right of a wide page: an opened job of this search, else one opened earlier today, else how the free jobs work. No job is chosen for them
    function firstOf(l) {
      if (!rationed(l)) return l.jobs.length ? l.jobs[0].id : 0; var was = l.jobs.filter(function (x) { return x.opened; }); return phone() || !was.length ? 0 : was[0].id;
    }
    function soonest(l) { var f = firstOf(l); return f > 0 && !shut(l, f) ? f : 0; }      // the one that may be asked for together with its list, because it uses nothing
    // Opening uses one of the day, so it takes two presses: the row shows what the list knows and asks, and only "Open this job" opens it (may)
    var may = {};
    function closedYet(id) { return has(list, id) && shut(list, id) && !may[id] && !(jobs[id] && jobs[id].data); }
    function inOrder(r) { if (rationed(r) && Array.isArray(r.jobs)) r.jobs = r.jobs.filter(function (j) { return !j.other; }).concat(r.jobs.filter(function (j) { return j.other; })); return r; }      // the jobs of this search first, then the ones opened from an earlier search of today
    function single(yes) { host.classList.toggle('is-job', yes); document.documentElement.toggleAttribute('data-job', yes); }      // a phone shows one job alone, its main button in a bar at the bottom
    function fill(x) { body.replaceChildren(x); split(); }
    function split() { host.classList.toggle('is-split', !!body.firstElementChild && body.firstElementChild.classList.contains('jf-grid')); }      // the two panels are there: from 901 px they fill the screen
    var KEEP = 'atsJobSide:' + (o.me || ''), side = 'all'; try { var kept = root.localStorage.getItem(KEEP); if (kept === 'near' || kept === 'remote') side = kept; } catch (e) {}      // All, Near you or Remote, as this person left it
    function query(page) { var q = { action: 'list', sort: sort }; if (side !== 'all') q.where = side; if (type !== null) q.type = type; if (page) q.page = page; return q; }
    var type = null;      // several kinds of work: which one is looked at, null for all of them
    // the job beside the list, its order and kind of work, as this person left them in this browser tab: a reload, or coming back later, starts from there. A phone starts from its list. A link to a job goes before it
    var LEFT = 'atsJobOpen:' + (o.me || ''), asked_ = '', from_ = null, deep = 0;      // from_: the job we start from until the list says if it is still in it. deep: how many further pages were loaded then
    var chose = false; try { if (o.resumes && o.resumes().length) sort = 'best'; } catch (e) {}      // with a resume the best ones come first, as they did without Pro; Newest is one press away
    if (!phone()) try { var left__ = JSON.parse(root.sessionStorage.getItem(LEFT) || 'null'); if (left__ && +left__.id > 0) { open = +left__.id; asked_ = left__.q || ''; deep = Math.min(9, +left__.page || 0); if (/^(new|best|near)$/.test(left__.sort)) { sort = left__.sort; chose = true; } if (Number.isInteger(left__.type)) type = left__.type; } } catch (e) {}
    root.addEventListener('pagehide', function () { if (!list || phone()) return; try { if (open > 0) root.sessionStorage.setItem(LEFT, JSON.stringify({ id: open, q: JSON.stringify(list.prefs), page: list.page || 0, sort: chose ? sort : undefined, type: type })); else root.sessionStorage.removeItem(LEFT); } catch (e) {} });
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
          var r = inOrder(await (onWay[k] = ask(q))); delete onWay[k]; if (of !== era || r.checking || r.need) return; r.sorted = order; r.asked = s; r.kind = kindOf(r); if (!put_by(r, of) || of !== era) return;
          var first = r.jobs[0]; if (phone() || !first || shut(r, first.id) || has(r, open) || jobs[first.id] || !still()) continue; await fetchJob(first.id); if (jobs[first.id] && jobs[first.id].failed && open !== first.id) delete jobs[first.id];      // the job that opens with it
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
      if (open < 0) open = 0; var mine = ++turn; seen = true; behind = false; other = other || !!owed; needFacts(); body.setAttribute('aria-busy', 'true'); calm = calm === true && !!list && onPage(); var of = era, now_ = cv, into = calm && !other && jobsOf === cv ? jobs : {}, dim = calm && fade(body, function () { var on = mine === turn && body.hasAttribute('aria-busy'), h = on && other && head.querySelector('h1'); if (h) h.textContent = 'Looking for jobs'; return on; }); body.inert = kept_ || !!(calm && other); if (from_ && phone()) from_ = null, open = 0;
      if (!calm && !kept_) single(false); if (!calm && !kept_) head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), el('p', 'jf-look', 'Looking for jobs that fit')), el('i', 'jf-b jf-b--btn')); if (!calm && !kept_) fill(bones());
      if (!calm && !kept_) roomFor();
      var late = setTimeout(function () { if (!calm && !kept_ && mine === turn && head.querySelector('.jf-title p')) { head.querySelector('.jf-title p').textContent = 'Still looking. This can take some seconds.'; live.textContent = 'Still looking. Your first search can take some seconds, because every job is checked against your resume.'; } }, 2500);      // one line on the page, so nothing under it moves
      try {
        for (var go = 0; ; go++) {
          var k = keyOf(), r = inOrder(await (!go && onWay[k] || ask(query()))); if (mine !== turn) return;
          if (!r.checking) break;
          if (go > 30) throw Object.assign(new Error('slow'), { why: 'slow' });
          if (!calm && !kept_) head.querySelector('.jf-title p').textContent = 'Checking ' + many(r.checking, 'job') + ' against your resume';
        }
        if (r.need === 'search') { list = owed = null; o.on(true, 0); form(r.start || {}); return; }
        if (from_) {      // the job that was open: it stays when it is in this list, else the first one, over a kept picture together with its details
          if (!has(r, open)) r = await further(r); if (mine !== turn) return; if (!has(r, open)) open = 0;
          if (open && rationed(r)) { var now__ = r.jobs.filter(function (j) { return j.id === open; })[0]; if (now__.other ? asked_ !== JSON.stringify(r.prefs) : !now__.opened) open = 0; }      // another search since, or another one was opened meanwhile
          if (!open && kept_ && soonest(r)) await Promise.race([fetchJob(soonest(r), into), new Promise(function (y) { setTimeout(y, 2500); })]); if (mine !== turn) return; from_ = null;
        }
        r.sorted = sort; r.asked = side; r.kind = type = kindOf(r);
        var next_ = !calm || phone() || !r.jobs.length ? 0 : !has(r, open) ? (other || list.asked !== side || list.kind !== type) && soonest(r) : into !== jobs && !shut(r, open) && open; if (next_) { await Promise.race([fetchJob(next_, into), new Promise(function (y) { setTimeout(y, LATE); })]); if (mine !== turn) return; }      // the first job of this side comes with its list when it is quick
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
      if (!list || editing || adding || body.hasAttribute('aria-busy')) return; var lock_ = open < 0 ? open : 0; if (lock_) open = 0; behind = false; var failed = false, mine = ++turn, of = era, now_ = cv, into = jobsOf === cv ? jobs : {}, old = list, next = null, pages = list.page || 0; body.setAttribute('aria-busy', 'true');
      try {
        for (var p = 0, go = 0; p <= pages;) {
          var r = inOrder(await ask(query(p || undefined))); if (mine !== turn) return; if (r.need) throw new Error('need'); if (r.checking) { if (++go > 30) throw new Error('slow'); continue; }
          if (!next) next = r; else { r.jobs.forEach(function (j) { if (!has(next, j.id)) next.jobs.push(j); }); next.page = r.page; next.more = r.more; } p++; if (!(r.more > 0)) break;
        }
        next.sorted = sort; next.asked = side; next.kind = type = kindOf(next); stay(next, old); put_by(next, of); var gone = old.jobs.filter(function (j) { return !has(next, j.id); }), went = Object.keys(out_).map(function (id) { return out_[id]; });
        gone.forEach(function (j, i) { var row = rowFor(j, went); if (row) left.push(row); else return; for (var k = old.jobs.indexOf(j) + 1; k < old.jobs.length && !has(next, old.jobs[k].id); k++); instead[j.id] = k < old.jobs.length ? old.jobs[k].id : next.jobs.length ? next.jobs[next.jobs.length - 1].id : 0; });
        var to = open && !has(next, open) && instead[open] !== undefined ? instead[open] : open; if (to !== open && to && shut(next, to)) to = soonest(next); if (wish) { if (wish.at !== open) wish = null; else if (has(next, wish.id)) { to = wish.id; delete instead[to]; wish = null; } else wish.at = to; }      // taken back: the job they were on opens again
        if (to && (to !== open || into !== jobs) && !(has(next, to) && shut(next, to) && !may[to])) { await Promise.race([fetchJob(to, into), new Promise(function (y) { setTimeout(y, 900); })]); if (mine !== turn) return; }
        var held = document.activeElement, at = held && host.contains(held) ? (held.closest('.jf-job') || { dataset: {} }).dataset.id || 'one' : '', moved_ = to !== open, same = into === jobs; list = next; owed = null; newJobs(into, now_); o.on(true, sumOf(next));
        if (moved_) { var none = !open; open = to; if (/^#feed\/\d/.test(root.location.hash) || none && phone() && /^(#feed)?$/.test(root.location.hash)) root.history.replaceState(root.history.state, '', to ? '#feed/' + to : '#feed'); }
        if (!moved_ && same && onPage() && alike(next, old)) { if (lock_) open = lock_; drawnFor = next; marks(); } else draw(!phone() || !moved_ && !open); ahead(); if (at) { var f = host.querySelector(at === 'one' || moved_ ? '.jf-one h2' : '.jf-job[data-id="' + at + '"]'); if (f && (moved_ || at !== 'one')) f.focus({ preventScroll: true }); } tell();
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
    function markIn(j) { var x = o.store && rowFor(j, o.store.jobs(), true), ap = o.apply && o.apply(), how = x && ap && ap.stand(x.id), at_ = how && how.word === 'In line' && stepOf(j); return !x ? null : how ? el('span', 'jf-mine jf-mine--' + how.kind, at_ && /^(opening|answers|resume|sending)$/.test(at_.step) ? 'Applying' : how.word) : x.stage === 'saved' ? el('span', 'jf-mine', 'Saved') : null; }
    function markOf(j) { return markIn(j) || (rationed() && j.opened ? add(el('span', 'jf-mine jf-mine--open'), draw_('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M3.5 8.5l3 3 6-7' })]), 'Opened') : null); }
    function marks() { host.querySelectorAll('.jf-job').forEach(function (b) { if (lag && lag.id === +b.dataset.id && lag.p.step !== (stepOf({ id: lag.id }) || lag.p).step) return; var j = list.jobs.filter(function (x) { return x.id === +b.dataset.id; })[0], was = b.querySelector('.jf-mine'), now = j && markOf(j); if ((was ? was.className + was.textContent : '') === (now ? now.className + now.textContent : '')) return; if (was) was.remove(); if (now) b.querySelector('.jf-rt').append(now); b.classList.toggle('is-opened', !!(j && rationed() && j.opened)); }); }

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
      ask: ask, own: o.own, say: o.say, host: host, head: head, body: body, live: live, titles: titles,
      had: function () { return !!list; }, prefs: wanted, last: function () { return list; },
      open: function () { editing = true; if (list && body.hasAttribute('aria-busy')) { turn++; free(); if (!owed) { behind = true; asIt(); } } single(false); Promise.resolve().then(split); },      // a list still on its way may not close this form
      cancel: function () { editing = false; if (!owed) draw(!!host.querySelector('.jf-side')); resume(); var c = head.querySelector('.jf-change'); if (c) c.focus(); },
      close: function () { editing = false; resume(); var c = head.querySelector('.jf-change'); if (c) c.focus({ preventScroll: true }); },      // the list is still there: it need not be drawn again
      saved: function (q) { owed = asGiven(q); drop(); open = 0; editing = false; type = null; live.textContent = 'Saved.'; load(true, true); },
      cleared: function () { drop(); open = 0; editing = false; list = owed = null; type = null; return load(); },
      again: function () { editing = false; load(); } });
    function form(p) { search.form(p); }
    async function widen(change) {      // one press on "50 miles" or "remote too"
      var had = owed, q = Object.assign({}, owed ? owed.filters : list.prefs, change); owed = asGiven(q); body.setAttribute('aria-busy', 'true');
      try { await ask({ action: 'save', prefs: q }); drop(); open = 0; type = null; if (!editing) load(true, true); } catch (e) { owed = had; body.removeAttribute('aria-busy'); o.say(offline() ? 'You are offline. Your search was not changed.' : 'Your search was not changed. Try again in a minute.'); }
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
    function offers(list_) { if (!Array.isArray(list_) || !list_.length) return null; var d = el('div', 'jf-offer'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Other job titles'); d.append(el('span', '', 'Or look for:')); list_.slice(0, 5).forEach(function (t) { d.append(button('g-btn', String(t), function () { var had = kinds(list) ? titles(list.prefs).slice(0, 5) : []; had.push(String(t)); widen({ title: had.join(', '), titles: had }); })); }); return d; }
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
      var b = button('jf-job', null, function () { choose(j.id); }), w = el('span', 'jf-job__w'), at = [where(j), away(j)].filter(Boolean).join(', '), guess = guessed(j), full = guess ? guess + ', our estimate' : pay(j) || 'Pay not listed', short = guess ? guessed(j, true).replace('About ', '') + ', estimate' : payShort(j) || full, day = j.posted ? ago(j.posted) : '';
      b.addEventListener('pointerdown', function (e) { if (!phone() && !e.button && e.pointerType === 'mouse' && !shut(list, j.id)) choose(j.id); });      // a mouse: chosen as soon as it goes down
      b.dataset.id = j.id; if (!phone()) b.setAttribute('aria-current', j.id === open ? 'true' : 'false');
      function eye(cls, t) { var e = el('span', cls, t); e.setAttribute('aria-hidden', 'true'); return e; }
      var title = el('b', '', j.title), town = j.remote ? '' : String(j.place || '').split(',')[0], miles = milesOf(j), gaps_ = Array.isArray(j.unlisted) ? j.unlisted : [], notes = [gaps_.indexOf('hours') >= 0 && 'Hours not listed', gaps_.indexOf('level') >= 0 && 'Level not listed', j.few && 'Few details in this posting', j.near === true && 'Similar job', j.level && (j.level === 'lower' ? 'Below' : 'Above') + ' the level you look for', j.other && 'From your earlier search today'].filter(Boolean).slice(j.other ? -1 : 0).join('. ');
      b.classList.toggle('is-opened', !!(rationed() && j.opened)); if (day === 'Today' && !(rationed() && j.opened)) { var dot = eye('jf-new'); dot.title = 'New today'; title.append(dot); }
      add(w, title, add(el('span', 'jf-who'), el('span', 'jf-firm' + (town ? ' has-town' : ''), j.company), town && eye('jf-town', ' ' + town)), at && el('span', 'jf-at jf-sr', at),
        short === full ? el('span', 'jf-paid', full) : add(el('span', 'jf-paid' + (guess ? ' jf-est' : '')), eye('', short), el('span', 'jf-sr', full)), add(el('span', 'jf-when'), el('span', 'jf-sr', posted(j.posted)), notes && el('span', '', notes)));
      return add(b, tile(j.company), w, add(el('span', 'jf-rt'), ring(j), (j.remote || miles !== null) && eye('jf-far', j.remote ? 'Remote' : miles < 1 ? 'Under a mile' : many(Math.round(miles), 'mile')), markOf(j)));
    }
    function milesOf(j) { var m = [j.miles, j.far > 0 ? j.far : null].filter(function (x) { return typeof x === 'number' && x >= 0; })[0]; return m === undefined ? null : m; }
    // the order of the list. "Closest" is there once our server says that it knows it (sorts: ['best', 'new', 'near'])
    function sorter(l) {
      var bar = el('div', 'jf-sorted'), all = [['new', 'Newest'], ['best', 'Best for you']];      // not "Best match": our server puts what is near first, then the match, then how new it is, so an 88% next door stands over a 95% far away
      if (Array.isArray(l.sorts) && l.sorts.indexOf('near') >= 0) all.push(['near', 'Closest']);
      bar.append(el('span', '', 'Sorted by')); if (!l.pro) { bar.append(el('b', '', 'Best for you')); return bar; }
      var hold = el('div', 'jf-sort'), s = el('select'); s.setAttribute('aria-label', 'Sort the jobs'); all.forEach(function (x) { var q = el('option', '', x[1]); q.value = x[0]; s.append(q); }); s.value = sort;
      s.addEventListener('change', function () { sort = s.value; chose = true; turnTo().then(function () { var q = host.querySelector('.jf-sort select'), at = document.activeElement; if (q && (!at || at === document.body)) q.focus({ preventScroll: true }); }); }); hold.append(s); bar.append(hold); return bar;
    }
    // the line under the list: where they are in it. A press goes one screen down, at the end back to the top. Not there when all of them can be seen, and not on a phone, where the page itself scrolls
    var lineT = 0; function lineSoon() { if (!lineT) lineT = root.requestAnimationFrame(function () { lineT = 0; line(); }); }
    function roller() { return host.querySelector('.jf-roll'); }
    function line() {
      var r = roller(), b = host.querySelector('.jf-line'), rows = r ? [].slice.call(r.querySelectorAll('.jf-job')) : []; if (!r || !b || !list) return; if (phone() || r.scrollHeight <= r.clientHeight + 4 || !rows.length) { b.hidden = true; return; }
      b.hidden = false; var t = r.scrollTop, h = r.clientHeight, left_ = list.pro && list.more > 0, all = left_ ? list.total : rows.length, end = !left_ && t + h >= r.scrollHeight - 6;
      var a = rows.findIndex(function (x) { return x.offsetTop + x.offsetHeight * .6 > t; }), z = a; if (a < 0) a = z = rows.length - 1; while (z + 1 < rows.length && rows[z + 1].offsetTop + rows[z + 1].offsetHeight * .8 <= t + h) z++;
      var words = rationed() && list.more > 0 ? (end ? 'Back to the top' : n(list.more) + ' more with Pro') : n(a + 1) + ' to ' + n(end ? rows.length : z + 1) + ' of ' + many(all, 'job'), w = b.firstChild; if (w.textContent !== words) w.textContent = words; b.classList.toggle('is-end', end); b.setAttribute('aria-label', words + '. ' + (end ? 'Back to the first job' : 'Go down'));
      if (left_ && t > 0 && r.scrollHeight - t - h < h * 1.5) { var m = r.querySelector('.jf-more'); if (m && !m.stuck) more(m, true); }      // the next ones are fetched on the way
    }
    function lineOf() {
      var b = button('jf-line', null, function () { var r = roller(), end = b.classList.contains('is-end'); r.scrollTo({ top: end ? 0 : r.scrollTop + r.clientHeight - 65, behavior: calm_.matches || end ? 'auto' : 'smooth' }); }); b.hidden = true;
      return add(b, el('span'), draw_('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M3 6l5 5 5-5' })]));
    }
    // Up, Down, J and K: the job before and the one after. Not while they type, choose from a list, or look at something that lies over the page
    function busyKeys(e) { return e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || !!(e.target.closest && e.target.closest('input:not([type=checkbox]), textarea, select, [contenteditable], dialog, [role=dialog], [role=menu], [role=listbox], [role=combobox]')) || [].some.call(document.querySelectorAll('dialog[open], [aria-modal=true], .acct__menu'), function (x) { return x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden'; }) || document.documentElement.hasAttribute('data-view'); }
    document.addEventListener('keydown', function (e) {
      var by = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]; if (!by || phone() || !list || editing || !host.getClientRects().length || busyKeys(e)) return; var rows = [].slice.call(host.querySelectorAll('.jf-job')); if (!rows.length || rationed()) return; e.preventDefault();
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
      if (was.children.length !== col.children.length || !was.querySelector('.jf-day') !== !col.querySelector('.jf-day') || !was.querySelector('.jf-sorted') !== !col.querySelector('.jf-sorted') || !was.querySelector('.jf-sorted select') !== !col.querySelector('.jf-sorted select') || !a !== !b || names(a) !== names(b)) { was.replaceWith(col); return card; }
      if (a) { var now = b.querySelectorAll('button'); a.querySelectorAll('button').forEach(function (x, i) { var s = x.querySelector('span'), n_ = now[i].querySelector('span'); if (s && n_ && s.textContent !== n_.textContent) s.textContent = n_.textContent; else if (!s !== !n_) x.replaceChildren.apply(x, [].slice.call(now[i].childNodes)); x.setAttribute('aria-pressed', now[i].getAttribute('aria-pressed')); }); b.remove(); }
      var d_ = was.querySelector('.jf-day'), d2 = col.querySelector('.jf-day'); if (d_ && d2) d_.replaceWith(d2); var s_ = was.querySelector('.jf-sort select'); if (s_) s_.value = sort; [].slice.call(roll.childNodes).forEach(function (x) { if (x !== a) x.remove(); }); roll.classList.remove('has-glow'); roll.append.apply(roll, [].slice.call(card.childNodes)); return roll;
    }
    // how the free day stands: one short count, the same words wherever it is said, over the list and over the job a phone shows alone. After it only what the count cannot say
    function leftOf(l) { return Math.max(0, l.free - l.day.opened); }
    function countWords(l) { return leftOf(l) + ' of ' + l.free + ' free jobs left today'; }
    function dayLine(l) {
      var d = l.day, left = leftOf(l), dots = el('span', 'jf-dots'), few = sideOf(l) === 'all' && kindOf(l) === null && l.jobs.filter(function (j) { return !j.opened; }).length < Math.min(left, l.more);      // few: some were applied to, and there is nothing to put in their place today
      dots.setAttribute('aria-hidden', 'true'); for (var i = 0; i < l.free; i++) dots.append(el('i', i < left ? 'is-left' : ''));
      return add(el('div', 'jf-day' + (left ? '' : ' is-none')), dots, el('b', '', countWords(l)), el('span', '', !left || few ? 'New ones come tomorrow.' : d.late ? 'Your 3 searches for today are used. New ones come tomorrow.' : 'Free accounts can open ' + l.free + ' a day.'));
    }
    function recount() { host.querySelectorAll('.jf-day').forEach(function (x) { x.replaceWith(dayLine(list)); }); host.querySelectorAll('.jf-locked li .jf-peek').forEach(function (x) { x.replaceWith(proPart('The company, the pay and the full job come with Pro.')); }); }      // an open locked row says the same number
    // the jobs they do not get today: our server sends the title, the match and the distance, and nothing else. Then how many there are, and one button
    function lockedOf(l) {
      var w = el('div', 'jf-locked'), u = el('ul'), rows = Array.isArray(l.locked) ? l.locked : []; u.setAttribute('aria-label', 'Jobs you see with Pro');
      rows.forEach(function (j, at) {
        var b = button('jf-shut', null, function () { chooseLocked(at, b); }), i = el('span', 'g-tile jf-tile'), p = pctOf(j), r = el('span', 'jf-rt'), m = typeof j.miles === 'number' && j.miles >= 0 ? j.miles : null; i.setAttribute('aria-hidden', 'true'); i.append(draw_('svg', { viewBox: '0 0 24 24', focusable: 'false' }, [draw_('path', { d: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3' })]));
        add(r, p !== null && ring(j), (j.remote || m !== null) && el('span', 'jf-far', j.remote ? 'Remote' : m < 1 ? 'Under a mile' : many(Math.round(m), 'mile'))); if (!phone()) b.setAttribute('aria-current', open === -1 - at ? 'true' : 'false'); u.append(add(el('li'), add(b, i, add(el('span', 'jf-job__w'), el('b', '', j.title), el('span', 'jf-hid', 'Company and pay with Pro')), r)));
      });
      return add(w, rows.length ? u : null, add(el('div', 'jf-lock'), el('b', '', l.closest ? many(l.more, 'more job') : n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), button('g-btn', ALL, o.plan)));      // quiet: the filled button on the page is the one of the job that is open
    }
    // a press on a locked row shows what there is of it and the one way to the rest: on the right of a wide page, under the row on a phone. It asks our server for nothing
    // what it costs stands under the button, and what is free comes with it: the free jobs that are left, or the ones of tomorrow
    function proPart(said) { var left = leftOf(list); return add(el('div', 'jf-peek'), el('p', '', said), button(GO, ALL, o.plan), el('p', 'jf-uses', COST), el('p', 'jf-uses', left ? 'You still have ' + many(left, 'free job') + ' today.' : list.free + ' new free jobs come tomorrow.')); }
    function chooseLocked(at, b) {
      var li = b.parentNode, had = li.querySelector('.jf-peek'); if (phone()) { host.querySelectorAll('.jf-locked li .jf-peek').forEach(function (x) { x.parentNode.querySelector('.jf-shut').setAttribute('aria-expanded', 'false'); x.remove(); }); b.setAttribute('aria-expanded', String(!had)); if (!had) { li.append(proPart('The company, the pay and the full job come with Pro.')); var low_ = li.getBoundingClientRect().bottom - root.innerHeight + 96; if (low_ > 0) root.scrollBy(0, low_); } return; }
      open = -1 - at; current(); glow(); lockedPane(host.querySelector('.jf-one'), at); live.textContent = list.locked[at].title + '. The company, the pay and the full job come with Pro.';
    }
    function current() { host.querySelectorAll('.jf-job').forEach(function (b) { b.setAttribute('aria-current', +b.dataset.id === open ? 'true' : 'false'); }); host.querySelectorAll('.jf-shut').forEach(function (b, i) { b.setAttribute('aria-current', open === -1 - i ? 'true' : 'false'); }); }
    function lockedPane(one, at) {
      var j = list.locked[at], m = typeof j.miles === 'number' && j.miles >= 0 ? j.miles : null, i = el('span', 'g-tile jf-tile'); i.setAttribute('aria-hidden', 'true'); i.append(draw_('svg', { viewBox: '0 0 24 24', focusable: 'false' }, [draw_('path', { d: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3' })]));
      onJob = open; ready(one); delete one.of; delete one.dataset.kept; one.dataset.id = open; one.dataset.full = 'locked'; one.scrollTop = 0;
      one.replaceChildren(add(el('div', 'jf-t'), i, add(el('div', 'jf-t__w'), el('h2', '', j.title), el('p', 'jf-sub', j.remote ? 'Remote' : m === null ? '' : m < 1 ? 'Under a mile away' : many(Math.round(m), 'mile') + ' away')), ring(j, true)), proPart('The company, the pay and the full job come with Pro.'));
    }
    // one of their jobs that is not opened yet: everything the list knows of it, and the press that opens it
    function peek(one, j) {
      var left = leftOf(list), f = facts(j, { job: j }, null), b = left && button(NAVY, 'Open this job', function () { may[j.id] = true; if (detail(one, j.id, true) !== 'later') one.scrollTop = 0; live.textContent = j.title + ', ' + j.company + ' is open.'; }), no = left && button('g-btn', 'Not now', function () { if (phone()) { root.location.hash = '#feed'; return; } open = firstOf(list); draw(true); var row = host.querySelector('.jf-job[data-id="' + j.id + '"]'); if (row) row.focus({ preventScroll: true }); });
      onJob = 0; ready(one); wayBack(one); delete one.of; delete one.dataset.kept; one.dataset.id = j.id; one.dataset.full = 'peek'; one.scrollTop = 0;
      one.replaceChildren(add(el('div', 'jf-t'), tile(j.company), add(el('div', 'jf-t__w'), el('h2', '', j.title), el('p', 'jf-sub', [j.company, where(j)].filter(Boolean).join(', '))), ring(j, true)), f, left ? add(el('div', 'jf-peek jf-sure'), el('h3', '', 'Open this job?'), el('p', '', left === 1 ? 'It uses your last free job today.' : 'It uses 1 of your ' + left + ' free jobs left today.'), add(el('div', 'jf-acts'), b, no)) : proPart('You have no free jobs left today. Pro opens every job.'));
    }
    // a job was opened: our server has counted it. The row, the line and the kept lists say the same as the next answer would
    function nowOpen(id, r) {
      if (!rationed()) return; var j = list.jobs.filter(function (x) { return x.id === id; })[0]; if (!j || j.opened) return; j.opened = true; j.url = r.job.url; if (r.job.state !== 'closed') list.day.opened = Math.min(list.free, list.day.opened + 1);
      drop(); put_by(list, era); recount(); marks(); glow(); line();
    }
    var drawnAs = '', drawnFor = null;      // the order and the list that are on the page
    function draw(calm, turned) {
      if (!list || editing) return; var roll_ = roller(), in_ = calm === true && onPage() && (!phone() || !open && !G.classList.contains('is-one')), down = roll_ && kept_ ? roll_.scrollTop : !roll_ || calm !== true || list.sorted !== drawnAs ? 0 : turned ? Math.min(roll_.scrollTop, (roll_.querySelector('.jf-ways') || {}).offsetHeight || 0) : roll_.scrollTop, first = calm === true && list.sorted !== drawnAs ? phone() ? Math.ceil((root.scrollY + root.innerHeight) / 72) + 2 : 14 : 0; drawnAs = list.sorted; drawnFor = list; single(false); var none = list.closest || list.total > 0 && list.wider && !list.wider.exact;      // none: nothing is just what they asked for
       host.classList.toggle('is-free', !list.pro);
      var l = list, p = l.prefs, shown = l.jobs, wrap = el('div', 'jf-title'), two = sides(l), at = sideOf(l), some = kinds(l), kind = kindOf(l), mine = some && kind !== null ? some.filter(function (x) { return x.key === kind; })[0] : null;
      add(wrap, add(el('h1', '', none ? 'The closest jobs' : l.total ? many(l.total, at === 'remote' ? 'remote job' : 'job') : 'No jobs fit yet'), l.total && !none ? el('span', '', at === 'near' ? ' near you' : ' for you') : null), chips(p));
      var put_ = function () { head.replaceChildren(wrap, change()); }; if (!(in_ && headed(wrap))) put_(); oneLine();
      if (l.note) head.append(el('p', 'jf-note' + (at === 'all' ? '' : ' is-off'), l.note)); var offer = offers(l.offer); if (offer && shown.length) head.append(offer);      // the note is about All; on the other sides its room stays, so the cards keep their place
      if (!shown.length && !l.loaded_at) { head.replaceChildren(add(el('div', 'jf-title'), el('h1', '', 'Jobs for you'), chips(p)), change()); fill(box('The job list is being filled', 'Your search is saved. Look again in an hour.', [button(NAVY, 'Look again', function () { load(); })])); return; }
      if (!shown.length && !l.pro && l.total > 0 && (!two || at === 'all') && !mine) {      // free: today's jobs are used up, by applying to them
        fill(box('That was your last free job today', 'New ones come tomorrow. ' + many(l.total, 'more job') + (l.total === 1 ? ' fits' : ' fit') + ' your search, and Pro shows them all.', [button(GO, rationed(l) ? ALL : PRO, o.plan)])); return;
      }
      if (!shown.length && !two && !mine) {
        fill(box('Nothing fits this search right now', l.note ? '' : 'A wider area finds more.', [wider(p, NAVY), p.remote === 'no' && button('g-btn', 'Show remote jobs too', function () { widen({ remote: 'also' }); }), button('g-btn', 'Change my search', function () { form(wanted()); })])); if (offer) body.querySelector('.jf-say p').after(offer); return;
      }
      function nobody() {
        if (rationed(l) && shown.length) { var left = leftOf(l); return add(el('div', 'jf-start'), el('h2', '', left ? 'Pick a job from the list' : 'You have used your free jobs today'), el('p', '', left ? 'You can open ' + (left === l.free ? l.free + ' jobs' : many(left, 'more job')) + ' today for free. We ask before each one, so you never use one by accident.' : l.free + ' new ones come tomorrow. Pro opens every job.')); }
        return el('p', 'jf-count', l.pro ? (mine ? 'Press All kinds to see your jobs.' : 'Press All to see your jobs.') : (mine ? 'Press All kinds to see your free jobs of today.' : 'Press All to see your free jobs of today.')); }
      var here_ = !!open && (has(l, open) && !(turned && l.jobs.some(function (j) { return j.id === open && j.other; })) || !turned && (!!jobOf(open) || open === none_)), stay = calm === true && !turned && !phone() && !!open; if (!stay && !here_) open = phone() ? 0 : firstOf(l); if (open < 0 && !(l.locked && l.locked[-1 - open])) open = 0;
      var g = el('div', 'jf-grid' + (phone() && open ? ' is-one' : '')), col = el('div', 'jf-side'), box__ = el('div', 'g-card jf-card jf-list'), card = el('div', 'jf-roll'), kept1 = kept_ && !!open && body.querySelector('.jf-one[data-full]'), one = kept1 || el('section', 'g-card jf-card jf-one'), oneAt = kept1 ? one.scrollTop : 0; if (kept1) { one.classList.remove('is-late', 'is-down'); one.dataset.kept = ''; }      // after a refresh the job that was on the screen stays until it is here again
      one.setAttribute('aria-label', 'The job you picked'); one.addEventListener('scroll', function () { one.classList.toggle('is-down', one.scrollTop > 6); }, { passive: true }); single(phone() && !!open);      // a phone shows the job alone, from its top
      if (!l.resumes.length && rationed(l)) { var a1 = adds('own-link', 'Add your resume'); col.append(add(el('p', 'jf-addcv'), a1, ' to see how well each job fits you.')); }
      else if (!l.resumes.length) { var a = adds(NAVY, 'Add your resume'); col.append(add(el('div', 'g-card jf-card jf-few'), el('b', '', 'No saved resume yet'), el('p', '', 'Save one and every job here shows what you already have for it.'), a)); }
      var ways = el('div', 'jf-ways'); if (rationed(l)) box__.append(dayLine(l)); if (l.resumes.length) box__.append(sorter(l)); card.addEventListener('scroll', lineSoon, { passive: true });
      if (some) ways.append(choice('jf-types', 'Kind of work', [[null, 'All kinds', sumOf(l)]].concat(some.map(function (x) { return [x.key, x.title, x.counts && x.counts[at]]; })), kind, function (v) { type = v; }));
      if (two) ways.append(choice('jf-where', 'Where the jobs are', [['all', 'All', two.all], ['near', 'Near you', two.near], ['remote', 'Remote', two.remote]], at, function (v) { side = v; remember(); }));
      if (ways.firstChild) card.append(ways);
      if (mine && mine.noResume) card.append(add(el('div', 'jf-few jf-none'), el('b', '', 'No saved resume shows this work yet'), el('p', '', 'Your matches here are low because of that. Tailor your resume to one of these jobs first.')));
      if (!shown.length) card.append(el('p', 'jf-end', (l.pro ? 'No job here right now' : 'None of your free jobs today is ' + (at === 'remote' ? 'remote' : 'near you')) + '.'));
      // another order: what can be seen first, the rest in the next frame, so nothing stutters
      shown.slice(0, first || shown.length).forEach(function (j) { card.append(rowOf(j)); }); var mark = card.lastChild;
      if (first && first < shown.length) root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { if (!card.isConnected || list !== l) return; var rest = document.createDocumentFragment(); shown.slice(first).forEach(function (j) { rest.append(rowOf(j)); }); mark.after(rest); line(); glow(); }); });
      if (l.pro && l.more > 0) card.append(button('jf-more', moreWords(), function () { this.stuck = false; more(this); }));
      if (rationed(l) && l.more > 0) card.append(lockedOf(l));
      else if (!l.pro && l.more > 0) card.append(add(el('div', 'jf-lock'), el('b', '', n(l.more) + ' more ' + (l.more === 1 ? 'job fits' : 'jobs fit') + ' your search'), el('p', '', shown.length < l.free && at === 'all' ? 'New free jobs come tomorrow. Pro shows them all.' : 'Free shows ' + l.free + ' a day. Pro shows them all.'), button(GO, PRO, o.plan)));
      else if ((!l.note || at === 'near') && at !== 'remote' && l.total < 20) card.append(add(el('div', 'jf-few'), el('b', '', (l.total > 3 ? '' : 'Only ') + many(l.total, 'job') + (at === 'near' ? ' near you' : l.total === 1 ? ' fits' : ' fit') + ' right now'), wider(p, 'g-btn')));
      add(box__, card, lineOf()); col.append(box__);
      if (in_) {      // only what is another one now changes: the rows, the words and the numbers. The job is not drawn again when it is the same
        card = settle(col, card); card.scrollTop = down; one = G.querySelector('.jf-one');
        if (!open) { onJob = 0; if (!phone()) { ready(one); one.removeAttribute('data-id'); one.dataset.full = 'none'; one.replaceChildren(nobody()); } } else if (+one.dataset.id === open && (jobs[open] || {}).data && one.of === jobs[open].data) ready(one); else { var same_ = +one.dataset.id === open; if (detail(one, open, true) !== 'later' && !same_) one.scrollTop = 0; }
        line(); glow(); return;
      }
      add(g, col, one); if (!shown.length || !open && !phone()) one.append(nobody()); fill(g); G = g; if (oneAt) one.scrollTop = oneAt; if (!open) onJob = 0; if (open) detail(one, open, true); if (down) card.scrollTop = down; if (!down && open && !phone()) inSight(card.querySelector('.jf-job[aria-current=true]')); line(); glow(); if (!calm) root.requestAnimationFrame(roomIs);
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
      open = id; current(); glow(); if (/^#feed\/\d/.test(root.location.hash)) address(id);
      var one = host.querySelector('.jf-one'), j = jobOf(id), fast = keys && Date.now() - keyAt < 220; keyAt = keys ? Date.now() : 0; clearTimeout(keyT); if (detail(one, id, true, fast) !== 'later') one.scrollTop = 0; live.textContent = j.title + ', ' + j.company + (closedYet(id) ? '. Open it with the button.' : ' is open.');
      if (fast) keyT = setTimeout(function () { var now = host.querySelector('.jf-one'); if (open === id && !editing && now && !closedYet(id) && !(jobs[id] && (jobs[id].data || jobs[id].shown))) detail(now, id); }, 220);      // a key held down runs through the list: our server is only asked for the job they stop at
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
    function wayBack(one, gone) { var had = one.previousElementSibling; had = had && had.classList.contains('jf-top') ? had : null; if (!phone() || gone) { if (had) had.remove(); return; } if (!had) one.before(add(el('div', 'jf-top'), button('jf-back', 'All jobs', function () { root.location.hash = '#feed'; }), rationed() && dayLine(list))); }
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
      if (id < 0) return lockedPane(one, -1 - id);
      if (closedYet(id)) return peek(one, jobOf(id));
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
      if (r) { whole(one, j, r, m, use, put, facts(j, r, m)); var strip = room_ && one.querySelector('.jf-up'); if (strip && list.pro && strip.offsetHeight < room_) strip.style.minHeight = room_ + 'px'; if (!fresh) one.scrollTop = at_top; return; }
      one.append(el('i', 'jf-b jf-b--up' + (j.total > 0 && +j.have >= j.total ? ' is-fit' : '')), facts(j, r, m), waiting()); one.setAttribute('aria-busy', 'true'); if (later || d && d.shown) return; fetchJob(id); jobs[id].shown = true;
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
        nowOpen(id, r);
        if (sent(r.about)) tells.about = true; var d = { data: r, early: early }; if (!early || sent(r.about)) { all[id] = d; return; }
        return Promise.race([early, new Promise(function (y) { setTimeout(y, 1200); })]).then(function (a) { if (a) d.words = a; all[id] = d; });
      }, function (e) {
        all[id] = { failed: e.why || 'server' }; if (e.why === 'limit' && rationed()) { behind = true; setTimeout(function () { if (behind) renew(); }, 1500); } }));      
        // another tab opened the last one, searched again, or the day is over: the list is asked again
    }
    function whole(one, j, r, m, use, put, plain_) {
      one.removeAttribute('aria-busy'); tells.kind = 'kind' in r.job; tells.shift = 'shift' in r.job;
      var id = j.id, url = link(r.job.url), part = el('div', 'jf-know');
      if (r.job.state === 'closed') put(add(el('div', 'jf-closed'), el('b', '', 'This job has closed'), el('p', '', 'The company has taken it down.' + (list.pro ? '' : ' It does not count as one of your free jobs.')), button('g-btn', 'Show my list again', function () { root.location.hash = '#feed'; open = 0; load(); })));
      // the order (approved 12-31): tailoring, the facts, what the job is, Save, what you have and what they ask for, then what it is checked against
      var bar = null, last = el('div', 'jf-last'); if (r.job.state !== 'closed') { var next_ = mainFor(j, r, url, use); put(bar = actions(j, r, url, use)); setMain(one, next_); }
      put(plain_); put(about(j, r, url)); if (bar) put(bar.deed);
      var why = m && pctOf(m) !== null && reasons(m); if (why) part.append(why);
      if (m && m.total) add(part, tags('You have', m.have, ''), asksFor(m, j));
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
      [['Pay', pay(j) ? payShort(j) : j.est && guessed(j) ? j.est : NONE], ['Hours', r ? 'kind' in q && (q.kind ? String(q.kind).replace(/^(full|part) time$/i, '$1-time') : NONE) : tells.kind && WAIT], ['Shift', r ? 'shift' in q && (q.shift || NONE) : tells.shift && WAIT], ['Experience', r && 'years' in q ? q.years || NONE : r ? all && (years ? cap(years) : said === null ? false : said || NONE) : WAIT],
        ['Distance', j.remote ? 'Remote' : miles !== undefined ? (miles < 1 ? 'Under a mile' : many(Math.round(miles), 'mile')) : j.place ? '' : NONE], ['Posted', j.posted ? ago(j.posted) : NONE], ['License', q.license || paper]]
        .forEach(function (x) { if (x[1]) d.append(add(el('div'), termOf(x[0]), x[1] === WAIT ? add(el('dd'), el('i', 'jf-b')) : x[1] === j.est ? add(el('dd', 'jf-est'), el('span', '', guessed(j, true)), el('small', '', 'Our estimate, from ' + (j.est.of || 'similar jobs') + ' ' + j.est.from)) : el('dd', x[1] === NONE ? 'jf-nl' : '', String(x[1])))); });
      return d;
    }
    function which(one, j, r, use) {      // which resume this is checked against, and another one instead
      var s = el('select'), l = el('label', '', 'Checked against'), rows = o.resumes(), w = el('div', 'jf-resume'); s.id = 'jfResume'; l.htmlFor = s.id;
      rows.forEach(function (x) { var got = r.matches.filter(function (q) { return q.resume === x.id; })[0], q = el('option', '', o.nameOf(x) + (pctOf(got) !== null ? ' (' + pctOf(got) + '%)' : got && got.total ? ' (' + got.have.length + ' of ' + got.total + ')' : '')); q.value = x.id; s.append(q); });
      s.value = use; s.addEventListener('change', function () { swap(one, j, r, s.value); }); return add(w, l, s, el('span', 'jf-count'));
    }
    // ---- what they also ask for, and "I have done this": one tap, kept on their account (assets/did-this.js). The server counts it on every job that asks for it, under any common name, so there it is
    // green from the start. tapped: said in this visit, so Undo stands beside it. spot: a line stays where it was pressed
    var tapped = {}, spot = {}, sayings = 0;
    function mineOf(m) { return m && m.mine || []; }
    function claim(j, label, thing) {      // label: as it stands on this job. thing: what they said yes to, one of several where the posting says "A or B"
      var d = jobs[j.id], m = d && d.data && matchOf(d.data, resumeFor(j, d.data)), k = low(thing), near = m && m.near.indexOf(label) >= 0; if (!m) return; spot[j.id][k] = spot[j.id][low(label)]; tapped[k] = { thing: thing, label: label, near: near };
      [m.near, m.miss].forEach(function (l) { var i = l.indexOf(label); if (i >= 0) l.splice(i, 1); }); m.mine = mineOf(m).concat(thing); reknow(j, thing); live.textContent = 'Added. We use it when you tailor.'; keepSaying(j, function () { return o.did.add(thing); }, function () { back(j, thing); });
    }
    function unclaim(j, thing) { var t = tapped[low(thing)]; keepSaying(j, function () { return o.did.remove(t.thing); }, function () { tapped[low(thing)] = t; claimBack(j, t); }); back(j, thing); live.textContent = 'Removed.'; }
    function back(j, thing) { var d = jobs[j.id], m = d && d.data && matchOf(d.data, resumeFor(j, d.data)), t = tapped[low(thing)]; delete tapped[low(thing)]; if (!m || !t || mineOf(m).indexOf(thing) < 0) return; m.mine = m.mine.filter(function (x) { return x !== thing; }); (t.near ? m.near : m.miss).push(t.label); reknow(j, t.label); }
    function claimBack(j, t) { var d = jobs[j.id], m = d && d.data && matchOf(d.data, resumeFor(j, d.data)); if (!m) return; [m.near, m.miss].forEach(function (l) { var i = l.indexOf(t.label); if (i >= 0) l.splice(i, 1); }); m.mine = mineOf(m).concat(t.thing); reknow(j, t.thing); }
    async function keepSaying(j, save, undo) {
      var mine = ++sayings; try { await save(); } catch (e) { undo(); return o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That was not saved. Try again.'); }
      if (mine !== sayings) return; Object.keys(jobs).forEach(function (id) { if (+id !== j.id) delete jobs[id]; }); drop(); behind = true; renew();      // the other jobs are counted again too, by the server
      try { var box = {}; await fetchJob(j.id, box); var got = box[j.id] && box[j.id].data, d = jobs[j.id]; if (got && d && d.data && mine === sayings) { d.data.matches = got.matches; reknow(j); } } catch (e) {}
    }
    // the match of the open job is another one now: the ring, the strip on top and the two lists. Nothing else on the page moves
    function reknow(j, focus) {
      var one = host.querySelector('.jf-one'), d = jobs[j.id]; if (open !== j.id || !one || !d || !d.data) return; var m = matchOf(d.data, resumeFor(j, d.data)), part = one.querySelector('.jf-know'), old = one.querySelector('.jf-score'), held = part && part.contains(document.activeElement) && document.activeElement.dataset.of; if (!m || !part) return;
      var now = ring(m, true); if (old && now) old.replaceWith(now); var was = part.querySelectorAll('.jf-tags'), to = was.length ? was[was.length - 1].nextSibling : null; was.forEach(function (x) { x.remove(); }); [tags('You have', m.have, ''), asksFor(m, j)].forEach(function (x) { if (x) part.insertBefore(x, to); }); rebar(j.id); again(); var pick = one.querySelector('#jfResume'); if (pick) pick.closest('.jf-resume').replaceWith(which(one, j, d.data, pick.value));
      var f = focus && low(focus) || held, b = f && [].filter.call(part.querySelectorAll('[data-of]'), function (x) { return x.dataset.of === f; })[0]; if (b) b.focus({ preventScroll: true });
    }
    function asksFor(m, j) {
      var can = o.did && o.did.ok, at = spot[j.id] = spot[j.id] || {}, all = mineOf(m).map(function (t) { return [t, 'mine']; }).concat(m.miss.map(function (t) { return [t, 'miss']; }), m.near.map(function (t) { return [t, 'near']; })); if (!all.length) return null;
      all.forEach(function (x, i) { if (at[low(x[0])] === undefined) at[low(x[0])] = i; }); all.sort(function (a, b) { return at[low(a[0])] - at[low(b[0])]; });
      var box_ = el('div', 'jf-tags jf-asks'), ul = el('ul');
      all.forEach(function (x, i) {
        var li = el('li', x[1] === 'mine' ? 'is-mine' : ''), t = x[0], k = low(t), some = m.one_of && m.one_of[t], paper = (m.papers || []).indexOf(t) >= 0 || root.ATSDidThis && root.ATSDidThis.paper(t) && !some, b = null, note = '';
        if (x[1] === 'mine') { note = tapped[k] ? 'Added' : 'Tailoring adds it'; if (tapped[k]) { b = button('g-btn jf-did', 'Undo', function () { unclaim(j, t); }); b.setAttribute('aria-label', 'Undo: ' + t); } }
        else if (paper) note = x[1] === 'near' ? 'Not clear on your resume' : 'If you have it, add it to your resume';
        else { if (x[1] === 'near') note = 'Not clear on your resume'; if (can) { b = button('g-btn jf-did', 'I have done this', function () { if (some && some.length > 1) which(); else claim(j, t, some ? some[0] : t); }); b.setAttribute('aria-label', 'I have done this: ' + t); } }
        function which() {      // "Python or Java": a tap must not claim both
          var g = el('span', 'jf-which'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Which one have you done?'); some.forEach(function (w) { g.append(button('g-btn jf-did', cap(w), function () { claim(j, t, w); })); }); b.replaceWith(el('span', 'jf-own', 'Which one?'), g); g.firstChild.focus({ preventScroll: true });
        }
        if (b) b.dataset.of = k; add(li, el('span', 'g-chip' + (x[1] === 'mine' ? '' : x[1] === 'near' ? ' jf-chip--near' : ' g-chip--no'), cap(t)), note && el('span', 'jf-own', note), b); if (all.length > 8 && i >= 6 && !at.more) li.hidden = true; ul.append(li);
      });
      add(box_, el('h3', '', 'They also ask for'), ul);
      if (all.length > 8 && !at.more) box_.append(button('jf-plain', 'Show ' + (all.length - 6) + ' more', function () { at.more = true; var first = ul.querySelector('[hidden]'); ul.querySelectorAll('[hidden]').forEach(function (x) { x.hidden = false; }); this.remove(); var b = first.querySelector('button') || first; if (b === first) b.tabIndex = -1; b.focus({ preventScroll: true }); }));
      return box_;
    }
    async function swap(one, j, r, to) {
      if (!r.matches.some(function (m) { return m.resume === to; })) {
        var s = one.querySelector('#jfResume'), now = one.querySelector('.jf-score'); s.disabled = true; if (now) now.replaceChildren(add(el('span', 'g-ring jf-ring is-wait'), el('span', 'jf-sr', 'Checking this resume')), el('span', 'jf-cap', 'Checking')); one.querySelector('.jf-resume .jf-count').textContent = 'Checking this resume'; one.querySelectorAll('.jf-know .jf-tags, .jf-know .jf-why').forEach(function (x) { x.classList.add('is-old'); });
        try { var a = await ask({ action: 'check', id: j.id, resume: to }); r.matches.push(a.match); } catch (e) { o.say(e.why === 'resume' ? 'That resume has no text to check.' : 'That resume was not checked. Try again.'); if (open === j.id) detail(host.querySelector('.jf-one'), j.id); return; }
      }
      picked[j.id] = to; if (open === j.id) { detail(host.querySelector('.jf-one'), j.id); var q = host.querySelector('#jfResume'); if (q) q.focus(); }
    }

    // ================================================================ save, tailor, open the company's page
    function saved(url) { return o.store && o.store.jobs().filter(function (x) { return x.url && link(x.url) === url; })[0]; }
    function needs(j) { var d = jobs[j.id] || {}, e = d.early; d.early = null; return d.words ? Promise.resolve(d.words) : (e || Promise.resolve(null)).then(function (a) { return a || ask({ action: 'needs', id: j.id }); }).then(function (a) { return d.words = a; }); }
    async function keep(j, url, resume) {        // one row in Applications, made once
      var have = saved(url), d = jobs[j.id] || {}; if (have) return have.id;      // d: held on to. The list may be read anew meanwhile (a resume was just added), and the job must not get lost between two presses (12-31)
      if (d.row && o.store.get(d.row)) return d.row;      // taken out again (Undo, or in Applications): a new row
      var words = await needs(j), id = o.store.newId(); if (saved(url)) return saved(url).id;
      await o.store.add(id, { title: d.data && d.data.job.original || j.title, company: j.company, url: url, posting: words.needs, stage: 'saved', resumeId: owns(resume) ? '' : resume || '' }); d.row = id; if (jobs[j.id]) jobs[j.id].row = id; return id;
    }
    // ================================================================ the main button, up by the title: one button that says what happens next, and turns into the circle
    // The circle knows nothing itself. It draws what apply.progress() says (assets/apply.js), and that is what our server said last. No clock, no percent, no guess.
    var SVG = 'http://www.w3.org/2000/svg';
    function draw_(tag, at, inside) { var e = document.createElementNS(SVG, tag); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); (inside || []).forEach(function (x) { e.append(x); }); return e; }
    function mainNode() {
      var w = el('div', 'jf-main is-wait'), b = button('g-btn jf-go', null, function () { if (w.press && !w.busy) w.press(); }), a = out('g-btn jf-go jf-go--out', '', '#'), say = el('p', 'jf-step'), ring_ = ['jf-seg jf-seg--bg', 'jf-seg jf-seg--fg'].map(function (c) { return draw_('circle', { cx: 24, cy: 24, r: 20, 'class': c, transform: 'rotate(-90 24 24)' }); });
      say.setAttribute('role', 'status'); b.append(draw_('svg', { viewBox: '0 0 48 48', 'class': 'jf-circle', 'aria-hidden': 'true', focusable: 'false' }, ring_), el('i', 'jf-dot'), add(el('span', 'jf-go__w'), draw_('svg', { viewBox: '0 0 24 24', 'class': 'jf-check', 'aria-hidden': 'true', focusable: 'false' }, [draw_('path', { d: 'M5 12.5l4.5 4.5L19 7.5' })]), el('span')));
      var s = out('g-btn jf-side_', 'Apply on their site', '#'); w.b = b; w.a = a; w.s = s; w.say = say; b.hidden = a.hidden = s.hidden = true; return add(w, el('i', 'jf-b jf-b--main'), b, a, s, add(el('div', 'jf-main__u'), say));      // s: the way to their own form, beside the button that tailors
    }
    function mainOf(one) { return one && one.querySelector('.jf-main'); }
    // x: { wait } or { kind, words, name, say, press | url, done, now, still }.  The button stays the same one, so it can grow into the circle and keeps the focus
    function setMain(one, x) {
      var w = mainOf(one); if (!w) return; x = x || { wait: true }; var url = !x.wait && x.url || '', held = document.activeElement, was = held === w.b || held === w.a, words = x.words || '';
      w.className = 'jf-main' + (x.wait ? ' is-wait' : '') + (x.kind ? ' is-' + x.kind : '') + (x.still ? ' is-still' : ''); w.b.hidden = !!x.wait || !!url; w.a.hidden = !url; w.s.hidden = !x.side; if (x.side) w.s.href = x.side; w.classList.toggle('has-side', !!x.side); w.press = x.press || null;
      if (url) { w.a.textContent = words; w.a.href = url; } else { var t = w.b.querySelector('.jf-go__w > span'); if (t.textContent !== words) t.textContent = words; if (x.name) w.b.setAttribute('aria-label', x.name); else w.b.removeAttribute('aria-label'); }
      { var line_ = w.b.querySelector('.jf-seg--fg'); line_.dataset.done = x.done || 0; line_.dataset.now = x.now === undefined ? -1 : x.now; line_.style.strokeDashoffset = x.now >= 0 || x.done ? 126 - 126 * Math.min(4.5, (x.done || 0) + .5) / 4.5 : 126; }      // one line that fills by the steps our server has reported
      if (w.say.textContent !== (x.say || '')) w.say.textContent = x.say || ''; if (was) { var f = url ? w.a : w.b; if (held !== f && !f.hidden) f.focus({ preventScroll: true }); }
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
      var line = p.step === 'line' || p.step === 'later', say = p.step === 'line' ? (/^(Handing|Tailoring|Starting)/.test(p.words) ? p.words : 'Waiting its turn') : p.words;
      return { kind: 'run' + (line ? ' is-line' : ''), words: 'Applying', name: say + (line ? '' : ', step ' + (p.done + 1) + ' of ' + p.of) + '. See this application', say: last || say, done: p.done, now: line ? -1 : p.done, still: p.stale, press: see };
    }
    function canApply(url, resume, have) { var ap = o.apply && o.apply(); return !!(ap && list && list.pro && url && ap.takes(url) && o.store && resume && (!have || have.stage === 'saved')); }
    // no resume yet: Apply asks for the one thing we need, and goes on by itself
    function asksFirst(url, resume, have) { var ap = o.apply && o.apply(); return !resume && !!(o.own && ap && list && list.pro && url && ap.takes(url) && o.store && (!have || have.stage === 'saved')); }
    // one press: it is handed over, and this page goes on. tailor_: the resume is tailored first, in this page
    function applies(j, r, url, have, tailor_) { return works('', async function () {
      var ap = o.apply(), bar = host.querySelector('.jf-bar'), agree = bar && bar.agree, id = j.id, resume = resumeFor(j, r), posting = ''; if (!resume) { if (!await o.own.add()) return; resume = o.own.row() && o.own.row().id; if (!resume) return; }
      address(id); starting[id] = 1; again();      // the address: a reload in the middle comes back to this job
      try { if (tailor_) posting = (await needs(j)).posting; await ap.press({ agree: agree, fresh: !have, feed: id, title: r.job.original || j.title, company: j.company, place: where(j), pay: pay(j), url: url, resume: resume, posting: posting, tailor: !!tailor_, row: function () { return keep(j, url, resume); } }); } finally { delete starting[id]; marks(); if (open === id) rebar(id); }
    }); }
    function matchOf(r, resume) { return r.matches.filter(function (x) { return x.resume === resume; })[0] || null; }
    // what tailoring can do here, from the match alone. made: this resume is the one made for this job
    function caseOf(j, r, resume) { var m = matchOf(r, resume); return !m ? 'none' : madeFor(j, r) === resume ? 'made' : !m.total ? 'few' : m.have.length >= m.total ? 'fit' : m.near.length || mineOf(m).length ? 'help' : 'gap'; }
    // used up: the month's 50 are gone and there is no pack, so the next one costs money. Then tailoring is off by itself, also where it was turned on while it was still included
    // free: a resume that fits as it is needs no $1, so tailoring is off there and the switch stands beside it
    function wants(j, r, resume, url) { var c = caseOf(j, r, resume), d = deal(), w = want[j.id]; if (!list.pro) return !url || c !== 'made' && c !== 'fit' || !!(w && w.on); return !url || c === 'none' ? true : w && (w.paid || !d.over) ? w.on : c === 'help' && !d.over; }
    function mainFor(j, r, url, resume) {
      var have = url && saved(url), p = slowly(j), ap = o.apply && o.apply(), soon = o.applySoon && o.applySoon(), known = ap && ap.known ? ap.known() : 'yes';
      if (p) return stepLook(p); if (starting[j.id]) return { kind: 'run is-line', words: 'Applying', name: 'Starting', say: 'Starting', done: 0, now: -1 };
      if (soon || ap && !known) return { wait: true };      // before our server has answered nobody knows if this one is already on its way
      if (ap && known === 'lost' && url && ap.takes(url)) return { kind: 'end', words: 'Try again', say: 'We cannot see your applications right now', press: works('Trying', function () { return ap.look(); }) };
      if (have && have.stage !== 'saved') return { kind: 'end', words: 'See it in Applications', press: function () { root.location.hash = '#job/' + encodeURIComponent(have.id); } };
      var can = canApply(url, resume, have), on = wants(j, r, resume, url), d = deal(), made = caseOf(j, r, resume) === 'made';
      if (asksFirst(url, resume, have)) return { words: 'Apply', press: applies(j, r, url, have) };
      if (on && !list.pro) return { side: url, words: (made ? 'Tailor it again' : 'Tailor my resume') + costs(), press: works('Opening', function () { return toTailor(j, url, resume); }) };      // free: one button that says what it does and what it costs; the company's page is the quiet one under it
      if (on && can && !d.price && ap.tailors) return { words: 'Tailor and apply', press: applies(j, r, url, have, true) };      // included: nothing to pay, so nothing to go to
      if (on) return { words: !made && can && d.price ? 'Tailor for ' + d.price + ' and apply' : (made ? 'Tailor again' : can ? 'Tailor and apply' : 'Tailor my resume') + (d.price ? ', ' + d.price : ''), side: can ? '' : url, press: works('Opening', function () { return toTailor(j, url, resume); }) };
      if (!can) return { words: 'Apply on their site', url: url };
      return { words: 'Apply', press: applies(j, r, url, have) };
    }
    // to the Tailor page with this job; its way back leads to this very job (assets/from-dash.js takes the address of the page they left)
    async function toTailor(j, url, resume) { address(j.id); try { root.sessionStorage.setItem('atshack:order-job', JSON.stringify({ id: j.id, title: j.title, company: j.company, url: url || '', posting: String((await needs(j)).posting || '').replace(/\s+/g, ' ').trim().slice(0, 300) })); } catch (e) {}      /* the finished order leads back to this job (success.html) */
      if (o.store && url) { var id = await keep(j, url, resume); await o.tailor({ job: o.store.get(id), posting: (await needs(j)).posting, resume: resume || undefined }); } else await o.tailor({ posting: (await needs(j)).posting, resume: resume || undefined }); }
    function costs() { var x = o.offer && o.offer(); return !x || x.kind === 'pro' ? '' : x.kind === 'pack' ? ', uses 1 of ' + n(x.left) : ', ' + ((/\$\d+(\.\d\d)?/.exec(o.price()) || [])[0] || '$1'); }
    // what tailoring costs this person, in one short line, from the numbers their dashboard already has. Unknown (the plan did not load): nothing is said about it. over: Pro, and all of this month's are used
    function deal() {
      var x = o.offer && o.offer(), price = (/\$\d+(\.\d\d)?/.exec(o.price()) || [])[0], over = !!(x && x.kind === 'one' && list && list.pro);
      return !x ? { line: '' } : x.kind === 'pro' ? { line: 'Included, ' + n(x.left) + ' left' } : x.kind === 'pack' ? { line: x.left === 1 ? 'Your last one' : 'Uses 1 of your ' + n(x.left) } : { line: over ? price + (x.until ? ' until ' + x.until : ' for this one') : price + (x.pack ? ', or 10 for ' + x.pack : ''), price: price, over: over };
    }
    function names(l, most) { l = l.map(String); if (l.length > most) l = l.slice(0, most - 1).concat(n(l.length - most + 1) + ' more'); return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
    // the offer, honest: tailoring is only called helpful where the resume has something it does not show clearly. The bars count what the resume has: clearly, and clearly plus unclear
    function offerFor(j, r, resume) {
      var m = matchOf(r, resume), c = caseOf(j, r, resume), t = m ? m.total : 0, h = m ? m.have.length : 0, asks = r.asks ? r.asks.length : 0, near = m ? m.near.concat(mineOf(m)) : [], miss = m ? m.miss : [], sure = m ? m.papers || [] : [], open_ = miss.filter(function (x) { return sure.indexOf(x) < 0; });      // near: what tailoring can show, unclear there or told us once
      if (c === 'none') return ['', 'Tailor it to this job', (asks ? 'They ask for ' + many(asks, 'thing') + '. ' : '') + 'Add your resume, and what you have for this job goes up top, in their words.'];
      if (c === 'made') return ['fit', 'Your resume is tailored to this job', t ? 'It shows ' + n(h) + ' of the ' + many(t, 'thing') + ' they ask for.' : 'It is under Resumes too.'];
      if (c === 'few') return ['', 'Their posting gives few details', 'There is little to compare, so you can send your resume as it is.'];
      if (c === 'fit') return ['fit', 'Your resume already shows ' + (t === 1 ? 'the one thing' : 'all ' + n(t) + ' things') + ' they ask for', list.pro ? 'No need to tailor it for this one.' : 'You can send it as it is.'];
      if (c === 'help') return ['help', 'You have ' + n(h + near.length) + ' of the ' + many(t, 'thing') + ' they ask for', h ? 'Your resume only shows ' + n(h) + '. Tailoring can show the other ' + (near.length === 1 ? 'one' : n(near.length)) + '.' : 'Your resume shows none of them clearly. Tailoring can show ' + (near.length === 1 ? 'that one' : 'those ' + n(near.length)) + '.'];
      return ['', 'They ask for ' + many(miss.length, 'thing') + ' your resume does not show', cap(names(miss, 4)) + '. Tailoring cannot add what you have not done. ' + (open_.length && o.did && o.did.ok ? 'If you have done ' + (miss.length === 1 ? 'it' : 'any of it') + ', tell us below.' : 'If you have ' + (miss.length === 1 ? 'it' : 'any of it') + ', add it to your resume first.')];
    }
    // one block for each thing they ask for. Dark: the resume shows it clearly. Green: our check finds it there, but not clearly (near), or they told us once that they have done it (mine), so tailoring can show it. Pale: it is not there, and tailoring does not add it
    function blocks(m) {
      var d = el('div', 'jf-things'); d.setAttribute('aria-hidden', 'true'); for (var i = 0; i < m.total; i++) { var x = el('i', i < m.have.length ? 'has' : i < m.have.length + m.near.length + mineOf(m).length ? 'add' : ''); x.style.setProperty('--k', i); d.append(x); } return d;
    }
    // the one number from outside: its words, source and link come from assets/sell-facts.js, never from here
    var factsAsk = null; function needFacts() { return factsAsk = factsAsk || (root.ATSFacts ? Promise.resolve() : new Promise(function (yes) { var s = el('script'); s.src = root.ATSFile ? root.ATSFile('sell-facts.js') : '/assets/sell-facts.js?v=20261230b'; s.onload = yes; s.onerror = function () { factsAsk = null; }; document.head.append(s); })); }      // asked for with the list, so the line does not come after the offer it stands in
    function studyLine() {
      var p = el('p', 'jf-proof'); p.hidden = true; function fill() { var f = root.ATSFacts && root.ATSFacts.facts.tailored; if (!f || !link(f.link)) return; var m = /^(.+) \((.+), (\w+)\)\.$/.exec(f.short), a = out('', m ? m[3] + ' study, ' + m[2] : 'See the study', f.link); a.title = f.source; p.replaceChildren((m ? m[1] + '.' : f.short) + ' ', a); p.hidden = false; }
      if (root.ATSFacts) fill(); else needFacts().then(fill); return p;
    }
    function nowOf(j, url) { var have = url && saved(url), p = shownStep(j), ap = o.apply && o.apply(); return JSON.stringify([o.offer ? o.offer() : 0, !!ap, o.applySoon ? o.applySoon() : 0, ap && ap.known ? ap.known() : 0, p ? [p.stale, p.stale && p.words, p.step === 'opening' || p.step === 'answers' || p.step === 'resume' || p.step === 'sending' ? 'run' : p.step, p.step === 'line' || !/^(opening|answers|resume|sending)$/.test(p.step) ? p.words : ''] : '', have ? have.stage : '', ap && ap.allowed ? ap.allowed() : 0]); }
    function actions(j, r, url, resume) {
      var bar = el('div', 'jf-bar'), up = el('div', 'jf-up'), words = el('div', 'jf-up__w'), deed = bar.deed = el('div', 'jf-bar jf-deed'), acts = el('div', 'jf-acts'), under = el('div', 'jf-under'), keep_ = el('div', 'jf-keep'), have = saved(url), ap = o.apply && o.apply(), p = shownStep(j), past_ = have && have.stage !== 'saved', c = caseOf(j, r, resume), d = deal(), x = offerFor(j, r, resume);
      bar.dataset.now = nowOf(j, url);
      function busy(b, say, f) { return async function () { if (b.disabled) return; var was = b.textContent; b.style.minWidth = b.offsetWidth + 'px'; b.disabled = true; b.textContent = say; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Try again.'); } b.disabled = false; b.textContent = was; b.style.minWidth = ''; }; }
      if (p) {      // it is on its way, or over: the offer makes room for what is going on, in full words
        var run = /^(opening|answers|resume|sending)$/.test(p.step), full = p.stale && p.step !== 'confirmed' ? 'We cannot reach our server right now. The last we know: ' + p.words.replace(/\.$/, '') + '.' : p.step === 'confirmed' ? 'Their page confirmed it. You find it under Applications.' : run ? 'You can leave this page. It goes on, and we tell you when it needs you.' : /^Tailoring/.test(p.words) ? 'We tailor your resume first, about a minute. Look at other jobs, just keep this page open until then.' : /^Handing/.test(p.words) ? 'Keep this page open for a moment, until our server has it.' : p.step === 'line' ? p.words + '. You can leave this page, it keeps its place.' : p.step === 'later' ? p.words + ', because today\u2019s limit is reached. It starts by itself.' : p.step === 'needs-you' ? 'It waits for you: ' + p.words.charAt(0).toLowerCase() + p.words.slice(1).replace(/\.$/, '') + '.' : p.words;
        up.classList.add('is-go', p.step === 'confirmed' ? 'is-fit' : p.step === 'needs-you' ? 'is-help' : 'is-calm'); add(words, el('b', '', 'Your application'), el('p', '', full)); add(up, words, button('g-btn', 'See it', function () { ap.open(p.id); }));
      } else if (past_) up = null;
      else {
        var m_ = matchOf(r, resume); up.classList.add('is-' + (x[0] || 'calm')); var said_ = el('p', '', x[2]), key_ = 'Add your resume'; if (c === 'none' && x[2].indexOf(key_) >= 0) { var cut_ = x[2].split(key_); said_.replaceChildren(cut_[0], adds('own-link', key_), cut_[1]); } add(words, el('b', '', x[1]), said_, m_ && m_.total ? blocks(m_) : null); up.append(words);
        if (c !== 'none' && url && (list.pro || c === 'made' || c === 'fit')) {
          var l = el('label', 'jf-switch'), i = el('input'); i.type = 'checkbox'; i.setAttribute('role', 'switch'); i.checked = wants(j, r, resume, url); up.classList.toggle('is-off', !i.checked); i.addEventListener('change', function () { want[j.id] = { on: i.checked, paid: !!deal().over }; up.classList.toggle('is-off', !i.checked); tail(); again(); room(); });
          add(l, i, add(el('span'), el('b', '', c === 'made' ? 'Tailor it again' : 'Tailor my resume'), d.line && el('small', '', d.line)), el('i')); up.append(add(el('div', 'jf-up__s'), l));
        } else if (d.line) words.append(el('small', '', d.line));
        if (c === 'help') up.append(studyLine());
      }
      function tail() {
        var on = wants(j, r, resume, url), can = !p && canApply(url, resume, have), save = null, held = keep_.contains(document.activeElement); keep_.replaceChildren(); acts.replaceChildren(); under.replaceChildren(); bar.agree = null;
        var first_ = asksFirst(url, resume, have), ours = !p && !past_ && url && !list.pro && o.launched && o.launched() && /^https:\/\/(job-boards|boards)\.greenhouse\.io\//.test(url);      // ours: a form we can fill in for them, on Pro
        if (o.store && url && !have) { save = button('g-btn', 'Save'); save.addEventListener('click', busy(save, 'Saving', async function () { var id = await keep(j, url, resume); marks(); rebar(j.id); again(); var a = host.querySelector('.jf-saved'); if (a) a.focus({ preventScroll: true }); live.textContent = 'Saved to Applications.';
          if (o.store.drop) o.say('Saved to your list', [['Undo', function () { var x = o.store.get(id); if (!x || x.stage !== 'saved') return; var gone_ = o.store.drop(id); marks(); rebar(j.id); again(); live.textContent = 'Removed from your list.'; Promise.resolve(gone_).catch(function () { marks(); rebar(j.id); again(); o.say('It was not removed. Try again.'); }); }]]); })); }
        else if (have && !past_ && !p) { save = el('a', 'g-btn jf-saved', 'Saved'); save.href = '#job/' + encodeURIComponent(have.id); save.setAttribute('aria-label', 'Saved. See this job in Applications'); }
        if (save) { keep_.append(save); acts.append(keep_); } if (ours) acts.append(add(button('g-btn jf-pro', 'Apply for me', function () { forMe(j); }), el('i', '', 'Pro'))); acts.hidden = !acts.firstChild;
        if (can && (!on || !d.price) || first_) {      // what goes along, and their yes, before the press
          var agree = ap.agree && ap.agree({ company: j.company }), mine = el('a', '', 'My answers'); mine.href = '#answers'; bar.agree = agree; add(under, agree, add(el('p', 'jf-small jf-kept'), first_ ? 'We ask for your resume, then fill in their form with it and ' : on ? 'We tailor your resume, then fill in the form with it and ' : 'We fill in the form with your resume and ', mine, agree ? '.' : '. You press Send.'));
        }
        if (url && r.job.state === 'unknown') under.append(el('p', 'jf-small', 'We could not check if this job is still open. Their own page says so.')); under.hidden = !under.firstChild; deed.hidden = acts.hidden && under.hidden; if (held && save) save.focus({ preventScroll: true });
      }
      tail(); add(deed, acts, under); return add(bar, up);
    }
    // without Pro: what Apply for me does and what it costs, said once, calmly. Their own way stands right beside it
    function forMe(j) {
      var d = el('dialog', 'jf-ask'), h = el('h2', '', 'We can apply for you'), who = j.company || 'the company', p = o.prices ? o.prices() : ['$15', '$99'], x = button('jf-ask__x', '', shut), ul = el('ol'), from = document.activeElement, down = null; h.id = 'jfAsk'; h.tabIndex = -1; d.setAttribute('aria-labelledby', h.id); x.setAttribute('aria-label', 'Close'); function shut() { d.close(); }
      x.append(draw_('svg', { viewBox: '0 0 24 24', width: 18, height: 18, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'aria-hidden': 'true' }, [draw_('path', { d: 'M6 6l12 12M18 6L6 18' })]));
      [['We fill in their form', 'With your resume. You can look at other jobs while we do.'], ['You answer what we can\u2019t know', 'Like your shifts. We remember it for the next job.'], ['You check it and press Send', 'Nothing goes to ' + who + ' before that.']].forEach(function (t) { ul.append(add(el('li'), add(el('div'), el('b', '', t[0]), el('span', '', t[1])))); });
      add(d, add(el('header'), h, x), ul, add(el('p', 'jf-ask__p'), el('b', '', p[0] + ' a month'), ' or ' + p[1] + ' a year. Every job is open to you, with 50 tailored resumes a month. Not every job can be sent by us. Cancel anytime.'), add(el('div', 'jf-acts'), button(NAVY, 'See Pro', function () { shut(); o.plan(); }), button('g-btn', 'Not now', shut)));
      d.addEventListener('pointerdown', function (e) { down = e.target; }); d.addEventListener('click', function (e) { if (e.target === d && down === d) shut(); }); d.addEventListener('close', function () { d.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); }); host.append(d); d.showModal(); h.focus({ preventScroll: true });
    }
    // the part under the facts again, when something about it changed. The rest of the job stays where it is
    function rebar(id) {
      var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), d = jobs[id], j = open === id && d && d.data && jobOf(id); if (!bar || !j) return; var deed = one.querySelector('.jf-deed'), held = document.activeElement, sw = held && held.type === 'checkbox' && bar.contains(held), in_ = bar.contains(held), low_in = deed && deed.contains(held), agreed = low_in && held.type === 'checkbox', tall = bar.offsetHeight, y = one.scrollTop;
      var next = actions(j, d.data, link(d.data.job.url), resumeFor(j, d.data)); next.style.setProperty('--jf-age', age(partAt)); bar.replaceWith(next); if (deed) deed.replaceWith(next.deed); var on_ = Date.now() - softAt; if (on_ < SOFT) { softly(next, on_); softly(next.deed, on_); } hold(next, tall, bar); one.scrollTop = y;
      var f = sw && next.querySelector('.jf-switch input') || in_ && next.querySelector('button, a') || agreed && next.deed.querySelector('input') || low_in && next.deed.querySelector('.jf-keep button, .jf-keep a, button, a'); if (in_ || low_in) (f || mainOf(one).b).focus({ preventScroll: true });
    }
    // nothing under it moves while they look: where the strip says something else now (the offer, then the application) it keeps the height it had, and only grows when it has to
    function hold(now, tall, old) {
      var a = old.querySelector('.jf-up'), b = now.querySelector('.jf-up'); if (!b || !tall) return; if (a) b.style.minHeight = Math.max(parseFloat(a.style.minHeight) || 0, tall) + 'px'; if (a && a.classList.contains('is-go') !== b.classList.contains('is-go')) softly(b);
      var to = now.offsetHeight; if (!calm_.matches && now.animate && Math.abs(to - tall) > 2) now.animate([{ height: tall + 'px', overflow: 'clip' }, { height: to + 'px', overflow: 'clip' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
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
      back: function (id) { id = +id; var at = id; for (var hop = 0; at && at !== open && instead[at] !== undefined && hop < 50; hop++) at = instead[at]; if (id && at === open) { wish = { id: id, at: open }; if (id !== open && list && has(list, id)) { behind = true; renew(); } } },      // Undo: that job is about to come back
      paint: function () {
        if (!list || editing) return; marks(); var d = open && jobs[open], url = d && d.data && link(d.data.job.url), j = open && jobOf(open); if (url === false || !d || !d.data || !j) return;
        var one = host.querySelector('.jf-one'), bar = one && one.querySelector('.jf-bar'), use = resumeFor(j, d.data); if (one && one.inert && 'kept' in one.dataset) return void detail(one, open); if (!one || !mainOf(one)) { if (one && stepOf(j)) detail(one, open); return; } setMain(one, mainFor(j, d.data, url, use)); marks(); if (bar && bar.dataset.now !== nowOf(j, url)) rebar(open); room();
      },
      stale: function (now) { cv++; drop(); if (now && list && !editing && onPage()) return renew(); if (list && onPage() || !list && body.hasAttribute('aria-busy')) behind = true; else seen = false; },      // the old list stays until the new one is here
      none: function () { var p = list && list.prefs; return p && p.title && !sumOf(list) ? { title: (p.titles && p.titles[0] && p.titles[0].title) || p.title, place: p.place || '' } : null; },      // no job fits: what they searched, for the job sites
      jobs: function () { return list ? list.jobs.map(function (j) { return { id: j.id, title: j.title, company: j.company, place: where(j), pct: pctOf(j), url: link(j.url) }; }) : []; }
    };
  }
  root.ATSJobFeed = { mount: mount, read: read };
})(window);
