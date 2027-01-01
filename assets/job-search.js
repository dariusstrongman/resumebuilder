/* assets/job-search.js (12-31): what the person looks for: the panel behind "Change search", the first search of a new person, and the number control that Autopilot uses too.
 *
 * var search = ATSJobSearch.make(h)    h = { ask(body) -> the server's answer or an error with .why, say(text, actions), host, head, body, live: the parts of the Jobs tab, titles(prefs) -> list of job titles,
 *   had() -> true when a search is saved, prefs() -> the saved search,
 *   open(): the panel is open, the list stays as it is, cancel(): back to the list, saved(prefs): ask for the new list, cleared() -> Promise: start without a search, again(): the old search is back,
 *   close(): the panel over the list was closed and nothing changed; cancel() when it is left out,
 *   home() -> Promise of the state on their resume, 'VA' or '' (may be left out),
 *   last() -> the server's last answer to "list" (may be left out): its `knows` and `also` }
 * search.form(prefs)     with a saved search: a panel over the list, in #searchHost. Without one: the same form as a page of its own
 *
 * var d = ATSJobSearch.dial(o)         one number, typed, with minus and plus (hold to run), arrow keys and a slider
 *   o = { label, value: 25 or null, min, max, slide: where the slider ends (max when left out), step: 1, before: '$', after: 'miles', empty: 'Any' (then an empty box is fine and its value is null),
 *         parts: true (12.50 may be typed), aside: a node at the right of the label, change(value) at most once a frame }
 *   -> { node, input, value() -> number or null, set(value), use({ any of o }): another range or unit, ok() -> false when what is typed is no number, bad(text): say what is wrong, '' takes it back }
 * The look: assets/job-search.css (js-*), on top of assets/glide.css. A saved search is only ever changed by its own button; the count of the open panel saves nothing. */
(function (root) {
  'use strict';
  var FAR = [10, 25, 50, 100], WAIT = 300, WRONG = {
    title: 'Type the job title you want, like "store manager".', titles: 'We look for up to 6 kinds of work. Take one out first.', long: 'Keep each job title under 60 letters.', nowhere: 'Pick your state, or type a ZIP code. For jobs from home, pick "Only remote" below.', place: '',      // place: the two fields say it themselves
    pay: 'Type the pay as a number, or leave it empty.', miles: 'Type a whole number of miles, from 1 to 250.', never: 'Up to 30 companies or words, each under 60 letters.' };
  var HOURS = [['full', 'Full-time'], ['part', 'Part-time']], DAYS = [[null, 'Any time'], [7, 'Last 7 days'], [3, 'Last 3 days']], LEVEL = [['entry', 'Entry'], ['lead', 'Lead'], ['manager', 'Manager'], ['director', 'Director']], SVG = 'http://www.w3.org/2000/svg';
  var still = root.matchMedia('(prefers-reduced-motion:reduce)'), count = 0, knows = null;      // knows: what the server said it can do. null: not asked yet
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  // a small button as it is drawn, in a box a finger can hit
  function hit(cls, words, f) { var b = button('js-hit ' + (cls || ''), null, f); b.append(el('span', 'js-face', words)); return b; }
  function cap(t) { t = String(t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function n(x) { return Number(x).toLocaleString('en-US'); }
  function many(x, one) { return n(x) + ' ' + one + (x === 1 ? '' : 's'); }
  function glide(node, f) { return root.ATSGlide ? root.ATSGlide.height(node, f) : f(); }
  function same(a, b) { return String(a).toLowerCase() === String(b).toLowerCase(); }
  function arrow() { var s = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M3 6l5 5 5-5'); s.append(p); return s; }

  // ================================================================ one number
  function dial(o) {
    o = Object.assign({ min: 0, step: 1 }, o); var id = 'jsd' + ++count, node = el('div', 'js-dial'), label = el('label', '', o.label), top = add(el('div', 'js-dial__t'), label, o.aside), box = el('div', 'js-dial__b'), mid = el('span', 'js-dial__v'), before = el('span'), after = el('em'), input = el('input'), range = el('input'), bad = el('p', 'jf-bad'), now = null, frame = 0;
    input.type = 'text'; input.id = label.htmlFor = id; input.inputMode = o.parts ? 'decimal' : 'numeric'; input.autocomplete = 'off'; input.maxLength = 11; range.type = 'range'; range.tabIndex = -1; range.setAttribute('aria-hidden', 'true'); bad.hidden = true; bad.id = id + 'bad';
    var less = button('', '\u2212'), more = button('', '+'); [less, more].forEach(function (b) { b.tabIndex = -1; }); node.dataset.dial = o.name || '';
    add(node, top, add(box, less, add(mid, before, input, after), more), range, bad);
    function read() { var m = /^(\d+(?:\.\d+)?|\.\d+)(k?)$/i.exec(input.value.replace(/[$,\s]/g, '')); return m ? +m[1] * (m[2] ? 1000 : 1) : NaN; }
    function round(v) { return o.parts ? Math.round(v * 100) / 100 : Math.round(v); }
    function fit(v) { return v === null || !isFinite(v) || o.empty !== undefined && v <= 0 ? o.empty !== undefined ? null : o.min : Math.max(o.min, Math.min(o.max, round(v))); }
    function wide() { input.style.width = Math.max(26, Math.min(96, 2 + 9.6 * Math.max(1, (input.value || input.placeholder).length))) + 'px'; }      // as wide as what stands in it
    function show(typing) { if (!typing) input.value = now === null ? '' : now.toLocaleString('en-US', o.parts && now % 1 ? { minimumFractionDigits: 2 } : {}); var end = +range.max, v = Math.min(now === null ? +range.min : now, end); range.value = v; range.style.setProperty('--v', (end > +range.min ? (v - range.min) / (end - range.min) * 100 : 0) + '%'); wide(); less.disabled = now === null || now <= (o.empty !== undefined ? 0 : o.min); more.disabled = now !== null && now >= o.max; }
    function told() { if (!frame && o.change) frame = root.requestAnimationFrame(function () { frame = 0; o.change(now); }); }      // a slider moves faster than the page is drawn
    function put(v, typing) { v = fit(v); if (!bad.hidden && (!typing || ok())) say(''); var was = now; now = v; show(typing); if (v !== was) told(); }
    function ok() { return !input.value.trim() ? o.empty !== undefined : isFinite(read()); }
    function say(t) { bad.textContent = t || ''; bad.hidden = !t; if (t) { input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', bad.id); } else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); } }
    function step(d) { if (now === null && d > 0 && o.first) return put(o.first); var v = now === null ? 0 : now, s = o.step;      /* first: where a job that lists its pay could start, not $1 */ put(d > 0 ? Math.floor(v / s + 1e-9) * s + s : Math.ceil(v / s - 1e-9) * s - s); }
    // hold to run. A press that ran is not one step more when the finger leaves
    [[less, -1], [more, 1]].forEach(function (x) {
      var wait, ran = false, stop = function () { clearTimeout(wait); clearInterval(wait); };
      x[0].addEventListener('pointerdown', function (e) { if (e.button) return; ran = false; stop(); wait = setTimeout(function () { ran = true; wait = setInterval(function () { if (x[0].disabled || !node.isConnected) return stop(); step(x[1]); }, 70); }, 380); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (k) { x[0].addEventListener(k, stop); }); x[0].addEventListener('contextmenu', function (e) { if (ran) e.preventDefault(); });
      x[0].addEventListener('click', function () { if (ran) { ran = false; return; } step(x[1]); });
    });
    input.addEventListener('input', function () { wide(); if (ok()) put(input.value.trim() ? read() : null, true); });
    input.addEventListener('blur', function () { if (ok()) put(input.value.trim() ? read() : null); else if (!input.value.trim()) show(); });      // left empty where a number has to stand: the one from before
    input.addEventListener('keydown', function (e) { if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return; e.preventDefault(); step(e.key === 'ArrowUp' ? 1 : -1); });
    range.addEventListener('input', function () { var v = +range.value; if (v === +range.max && now !== null && now > v) return show(); put(v); });
    function use(p) {
      Object.assign(o, p); before.textContent = o.before || ''; after.textContent = o.after || ''; after.hidden = !o.after; input.placeholder = o.empty || ''; range.min = o.min; range.max = o.slide || o.max; range.step = o.step; input.inputMode = o.parts ? 'decimal' : 'numeric';
      if (p.label) label.textContent = p.label; less.setAttribute('aria-label', 'Less: ' + o.label); more.setAttribute('aria-label', 'More: ' + o.label); if ('value' in p) now = p.value === null || p.value === undefined || p.value === '' ? null : +p.value; if (now === null && o.empty === undefined) now = o.min; show();
    }
    use({ value: o.value });
    return { node: node, input: input, value: function () { return now; }, set: function (v) { put(v); }, use: use, ok: ok, bad: say };
  }

  // ================================================================ "Where?": the state, then the city (01-01). Everywhere a town is typed it is these two fields
  // ATSJobSearch.where(o)   o = { id, value: 'Arlington, VA', '22201, VA', 'Virginia' or '', ask(body) -> the job server's answer, change(value), home() -> Promise of 'VA' or '': only asked when value is empty, button() -> what the lists never cover, off: true }
  //   -> { node, state, city: the two inputs, bad: the line under them, value() -> what is saved and sent: "City, ST", "22201, VA", or "Virginia" for the whole state; '' while it is not enough, whole() -> true when it is a whole state,
  //        needs() -> '' or what is missing: 'none', 'state', 'zip', focus(): the field that is missing, off(yes): only remote, words() -> what to say when the server does not find the place }
  var NAMES = 'AL Alabama,AK Alaska,AZ Arizona,AR Arkansas,CA California,CO Colorado,CT Connecticut,DE Delaware,DC District of Columbia,FL Florida,GA Georgia,HI Hawaii,ID Idaho,IL Illinois,IN Indiana,IA Iowa,KS Kansas,KY Kentucky,LA Louisiana,ME Maine,MD Maryland,MA Massachusetts,MI Michigan,MN Minnesota,MS Mississippi,MO Missouri,MT Montana,NE Nebraska,NV Nevada,NH New Hampshire,NJ New Jersey,NM New Mexico,NY New York,NC North Carolina,ND North Dakota,OH Ohio,OK Oklahoma,OR Oregon,PA Pennsylvania,RI Rhode Island,SC South Carolina,SD South Dakota,TN Tennessee,TX Texas,UT Utah,VT Vermont,VA Virginia,WA Washington,WV West Virginia,WI Wisconsin,WY Wyoming,PR Puerto Rico'.split(',').map(function (x) { return [x.slice(0, 2), x.slice(3)]; }), NAME = {}; NAMES.forEach(function (x) { NAME[x[0]] = x[1]; });
  function allOf(st) { return NAME[st] + (st === 'NY' || st === 'WA' ? ' State' : ''); }      // New York and Washington are cities first (wholeState in sources.mjs)
  function flat(t) { return String(t === null || t === undefined ? '' : t).replace(/\s+/g, ' ').trim(); }
  function codeOf(t) { var k = flat(t).replace(/\./g, '').toLowerCase(), x = k && NAMES.filter(function (s) { return s[0].toLowerCase() === k || s[1].toLowerCase() === k; })[0]; return x ? x[0] : ''; }
  /** "Arlington, VA", "arlington va", "Arlington, Virginia 22201", "22201, VA", "Virginia" -> { city, state }. state '' when none is there. st: a state is chosen already, so "Fort co" is the start of Fort Collins. */
  function placed(t, st) {
    t = flat(t).replace(/[\s,]+(?:usa|united states)$/i, ''); var all = NAMES.filter(function (s) { return allOf(s[0]).toLowerCase() === t.toLowerCase(); })[0], z = /^(\d{5})(?:-\d{4})?(?:[\s,]+(.+))?$/.exec(t), m; if (z) return { city: z[1], state: codeOf(z[2]) }; if (all && all[0] !== 'DC') return { city: '', state: all[0] };
    t = t.replace(/[\s,]+\d{5}(?:-\d{4})?$/, ''); m = /^(.+?)\s*,\s*([^,]+)$/.exec(t); if (m && codeOf(m[2])) return { city: m[1], state: codeOf(m[2]) }; m = /^(.+) ([a-z]{2})$/i.exec(t); return m && codeOf(m[2]) && (!st || m[2] === m[2].toUpperCase()) ? { city: m[1], state: codeOf(m[2]) } : { city: t, state: '' };
  }
  /** The state in the lines at the top of a resume, where the address stands: "Arlington, VA 22201 | 555...". '' when it is not there. */
  function stateIn(text) {
    var l = String(text || '').replace(/\*\*|__|#/g, '').split('\n').map(flat).filter(Boolean).slice(0, 7), i, m, re; for (i = 0; i < l.length; i++) { if (!i && !/[@\d|]/.test(l[i])) continue; if (/^(?:summary|experience|work|professional|objective|profile|skills|education)\b/i.test(l[i])) break; re = /[A-Za-z.'\u2019-]{2,}\s*,\s*([A-Z]{2}\b|[A-Z][a-z]+(?: [A-Z][a-z]+)?)/g; while ((m = re.exec(l[i]))) { var c = codeOf(m[1]) || codeOf(m[1].split(' ')[0]); if (c) return c; } } return '';
  }
  /** "Dallas, TX" from the address at the top of a resume, '' when it is not there */
  function placeIn(text) {
    var l = String(text || '').replace(/\*\*|__|#/g, '').split('\n').map(flat).filter(Boolean).slice(0, 7); for (var i = 0; i < l.length; i++) { if (!i && !/[@\d|]/.test(l[i])) continue; if (/^(?:summary|experience|work|professional|objective|profile|skills|education)\b/i.test(l[i])) break; var re = /(?:^|[|\u2022\u00b7]\s*)([A-Z][A-Za-z.'\u2019 -]{1,40}?)\s*,\s*([A-Z]{2}\b|[A-Z][a-z]+(?: [A-Z][a-z]+)?)/g, m; while ((m = re.exec(l[i]))) { var c = codeOf(m[2]) || codeOf(m[2].split(' ')[0]); if (c) return m[1] + ', ' + c; } } return '';
  }
  /** the newest job title a resume names: on or right above its first line with dates, else the line under the name. '' when nothing there reads like a job */
  var ROLE = /\b(manager|supervisor|lead(?:er)?|director|engineer|developer|technician|mechanic|electrician|plumber|welder|carpenter|assistant|associate|clerk|cashier|server|cook|chef|barista|driver|nurse|aide|therapist|teacher|tutor|coach|instructor|analyst|accountant|bookkeeper|specialist|coordinator|administrator|representative|agent|advisor|consultant|designer|writer|editor|operator|worker|helper|officer|guard|buyer|planner|recruiter|receptionist|secretary|installer|inspector|foreman|laborer|janitor|housekeeper|custodian|stocker|picker|packer|host(?:ess)?|attendant|salesperson|sales|president|owner|architect|scientist|paralegal|attorney|pharmacist|hygienist|phlebotomist|caregiver|nanny|estimator|dispatcher|superintendent|programmer|tester|producer|photographer|stylist|intern)\b/i;
  function jobIn(text) {
    var l = String(text || '').replace(/\*\*|__|#/g, '').split('\n').map(function (x) { return flat(x).replace(/^[-\u2022*]\s*/, ''); }).filter(Boolean), date = /(?:\b[A-Z][a-z]{2,8}\.? |\b\d{1,2}\/)?\b(?:19|20)\d\d\s*(?:-|\u2013|\u2014|to)\s*(?:present|current|now|today|(?:[A-Z][a-z]{2,8}\.? |\d{1,2}\/)?(?:19|20)\d\d)/i;
    function pick(x) { return x.replace(date, '').split(/\s*[|\u2022\u00b7\u2013\u2014,]\s*|\s+-\s+|\s+at\s+/).map(flat).filter(function (p) { return p.length > 2 && p.length < 50 && ROLE.test(p) && !/[@\d]/.test(p); })[0] || ''; }
    for (var i = 1; i < l.length; i++) if (date.test(l[i])) { var t = pick(l[i]) || i > 1 && pick(l[i - 1]) || i > 2 && pick(l[i - 2]) || ''; if (t) return t; } return pick(l[1] || '') || pick(l[2] || '');
  }
  function where(o) {
    var no = o.id || 'jw' + ++count, node = el('div', 'js-where'), bad = el('p', 'jf-bad'), live = el('p', 'js-sr'), st = '', zip = '', off = false, all = false, touched = false, said = null, seen = {}, turn = 0, S = box('State', 'State'), C = box('City or ZIP code', 'City or ZIP'); live.setAttribute('role', 'status'); bad.hidden = true; bad.id = no + 'bad'; bad.setAttribute('role', 'alert'); S.input.id = no + 'State'; C.input.id = no; C.input.classList.add('js-place'); S.input.classList.add('js-state');
    add(node, S.node, C.node, bad, live);
    /** one field with its own list under it. The list lies over what follows, so nothing moves */
    function box(label, hint) {
      var b = { node: el('div', 'js-where__f'), input: el('input'), list: el('ul', 'js-where__l'), rows: [], at: -1, hint: hint }, i = b.input; i.type = 'text'; i.placeholder = hint; i.maxLength = 80; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('autocapitalize', 'words'); i.setAttribute('role', 'combobox'); i.setAttribute('aria-label', label); i.setAttribute('aria-autocomplete', 'list'); i.setAttribute('aria-expanded', 'false');
      b.list.id = no + label.slice(0, 2) + 'l'; b.list.hidden = true; b.list.setAttribute('role', 'listbox'); b.list.setAttribute('aria-label', label); i.setAttribute('aria-controls', b.list.id); add(b.node, i, b.list);
      b.close = function () { b.rows = []; b.at = -1; b.list.hidden = true; i.setAttribute('aria-expanded', 'false'); i.removeAttribute('aria-activedescendant'); };
      b.mark = function (at) { b.at = at; [].forEach.call(b.list.children, function (x, k) { x.setAttribute('aria-selected', String(k === at)); }); var on = b.list.children[at]; if (!on) return i.removeAttribute('aria-activedescendant'); i.setAttribute('aria-activedescendant', on.id); var a = on.offsetTop, z = a + on.offsetHeight; if (a < b.list.scrollTop) b.list.scrollTop = a; else if (z > b.list.scrollTop + b.list.clientHeight) b.list.scrollTop = z - b.list.clientHeight; };
      // rows: [[what is shown, f]]. first: the row that Enter takes, -1 for none. note: one line that can't be pressed
      b.open = function (rows, first, note) {
        if (document.activeElement !== i || i.disabled) return b.close(); b.rows = rows; if (!rows.length && !note) return b.close(); b.list.replaceChildren.apply(b.list, note ? [el('li', 'is-note', note)] : rows.map(function (r, k) { var l = el('li', '', r[0]); l.id = b.list.id + k; l.setAttribute('role', 'option'); l.addEventListener('click', function () { b.take(k); }); return l; }));
        if (note) b.list.firstChild.setAttribute('role', 'presentation'); b.list.hidden = false; b.list.scrollTop = 0; b.fit(); i.setAttribute('aria-expanded', String(!note)); b.mark(note ? -1 : first); var w = note || rows.length + (rows.length === 1 ? ' choice' : ' choices'); if (live.textContent !== w) live.textContent = w;
      };
      b.fit = function () { var r = i.getBoundingClientRect(), v = root.visualViewport, end = v ? v.offsetTop + v.height : root.innerHeight, x = o.button && o.button(), t = x && (b === C || st) && x.getClientRects().length ? x.getBoundingClientRect().top : end; if (t > r.bottom) end = Math.min(end, t); b.list.style.maxHeight = Math.max(112, Math.min(266, end - r.bottom - 8)) + 'px'; };      // as long as fits above the button. Only the first choice of a state is longer: without one the button can do nothing yet
      b.take = function (k) { var r = b.rows[k]; b.close(); if (r) r[1](); };
      b.list.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') e.preventDefault(); }); b.list.addEventListener('mousedown', function (e) { e.preventDefault(); });      // the cursor stays in the field
      i.addEventListener('keydown', function (e) {
        if (e.isComposing) return; var shut = b.list.hidden, n_ = b.rows.length;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (shut) return b.ask(true); if (n_) b.mark(e.key === 'ArrowDown' ? (b.at + 1) % n_ : b.at <= 0 ? n_ - 1 : b.at - 1); }
        else if (e.key === 'Enter' && !shut && b.at >= 0) { e.preventDefault(); b.take(b.at); } else if (e.key === 'Escape' && !shut) { e.preventDefault(); e.stopPropagation(); b.close(); }
      });
      if (root.visualViewport) root.visualViewport.addEventListener('resize', function () { if (!b.list.hidden && i.isConnected) b.fit(); }); return b;
    }
    function told() { var v = value(); if (v !== said) { said = v; if (o.change) o.change(v); } }
    function draw() { S.input.placeholder = 'State'; C.input.placeholder = off ? 'Not needed' : all && st ? 'All of ' + NAME[st] : 'City or ZIP'; C.input.classList.toggle('is-wait', !off && !st); }
    function zipOf() { var m = /^(\d{5})(?:-\d{4})?$/.exec(flat(C.input.value)); return m ? m[1] : ''; }
    function read() { var c = flat(C.input.value), p = placed(c, st), z = zipOf(); return z ? { city: z, state: zip === z ? st : '' } : p.state && p.city ? p : { city: c, state: st }; }
    function value() { if (off) return keep.v; var x = read(); return /^\d{5}$/.test(x.city) ? x.city + (x.state ? ', ' + x.state : '') : !x.state ? '' : x.city ? x.city + ', ' + x.state : allOf(x.state); }
    function needs() { if (off) return ''; var x = read(); return /^\d/.test(x.city) ? /^\d{5}$/.test(x.city) ? '' : 'zip' : x.state ? '' : x.city ? 'state' : 'none'; }
    function put(code) { st = code; S.input.value = code ? NAME[code] : ''; if (code === 'DC' && !flat(C.input.value)) C.input.value = 'Washington'; draw(); }
    /** "Arlington, VA" typed or pasted into the city: both fields are filled */
    function split() { var x = read(), c = flat(C.input.value); if (zipOf() || !x.state || x.city === c) return false; C.input.value = x.city; put(x.state); return true; }
    function wrong(words, at) { if (words && !at) at = /^(?:none|state)$/.test(needs()) ? S.input : C.input; bad.textContent = words || ''; bad.hidden = !words; [S.input, C.input].forEach(function (i) { var on = !!words && at === i; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad.id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } }); }
    async function places(q, state) { var k = (state || '') + '|' + q.toLowerCase(); if (!seen[k]) { var r = await o.ask(state ? { action: 'places', q: q, state: state } : { action: 'places', q: q }); seen[k] = (Array.isArray(r) ? r : r.places || []).filter(function (x) { return !state || x.slice(-4) === ', ' + state; }); } return seen[k]; }

    // ---- the state: found by its name or its two letters
    S.ask = function (whole) {
      var q = whole ? '' : flat(S.input.value).toLowerCase().replace(/\./g, ''), l = NAMES.filter(function (x) { return q ? x[0].toLowerCase() === q || (' ' + x[1].toLowerCase()).indexOf(' ' + q) >= 0 : x[0] !== 'PR'; }), rate = function (x) { return x[0].toLowerCase() === q ? 0 : x[1].toLowerCase().indexOf(q) === 0 ? 1 : 2; }; if (q) l = l.map(function (x, i) { return [x, i]; }).sort(function (a, b) { return rate(a[0]) - rate(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
      S.open(l.map(function (x) { return [x[1], function () { chosen(x[0], true); }]; }), q ? 0 : Math.max(-1, l.findIndex(function (x) { return x[0] === st; })), l.length ? '' : 'No state by that name');
    };
    async function chosen(code, go) {
      var was = st, c = flat(C.input.value), mine = ++turn; touched = true; all = false; wrong(''); put(code); live.textContent = NAME[code];
      if (was !== code && c) { var z = zipOf(), stay = true; try { stay = z ? zip !== z || was === code : (await places(c, code)).some(function (x) { return x.slice(0, -4).toLowerCase() === c.toLowerCase(); }); } catch (e) {} if (mine !== turn) return; if (!stay && flat(C.input.value) === c) { C.input.value = ''; zip = ''; put(code); live.textContent = NAME[code] + '. ' + c + ' is not in it, so the city is empty.'; } else if (z) zipped(); }
      if (go && !flat(C.input.value) && document.activeElement === S.input) C.input.focus(); told();
    }
    S.input.addEventListener('focus', function () { S.input.select(); }); S.input.addEventListener('click', function () { if (S.list.hidden) S.ask(true); }); S.input.addEventListener('input', function () { touched = true; wrong(''); S.ask(!flat(S.input.value)); });
    S.input.addEventListener('blur', function () {      // left with something typed: the first state of the list. Nothing like it: the one from before
      var q = flat(S.input.value), first = S.rows[0], known = codeOf(q); S.close(); if (off) return; if (known) { if (known !== st) chosen(known); else put(st); } else if (q && first) first[1](); else if (!q && st) { st = ''; zip = ''; if (/^\d/.test(C.input.value)) C.input.value = ''; draw(); told(); } else if (q) put(st);
    });

    // ---- the city: only towns of that state, the ones with the most open jobs first. A ZIP code brings its own state
    var wait; async function zipped() { var z = zipOf(); if (!z || zip === z) return; try { var l = await places(z); if (zipOf() !== z) return; if (l[0]) { zip = z; put(l[0].slice(-2)); live.textContent = NAME[st] || ''; wrong(''); told(); } else wrong('We do not know that ZIP code. Look it over, or type your city.', C.input); } catch (e) {} }
    C.ask = async function () {
      var c = flat(C.input.value), x = read(), q = x.city, state = x.state; if (/^\d/.test(c)) return C.close(); if (!state) return C.open([], -1, c ? 'Pick your state first' : ''); var all_ = [['All of ' + NAME[state], function () { all = true; touched = true; C.input.value = ''; draw(); live.textContent = 'All of ' + NAME[state]; told(); }]];
      try { var l = await places(q, state); if (flat(C.input.value) !== c || read().state !== state) return; if (!q) l = l.slice(0, 5); C.open((q || state === 'DC' ? [] : all_).concat(l.map(function (x_) { return [x_, function () { C.input.value = x_.slice(0, -4); seen[state + '|' + x_.slice(0, -4).toLowerCase()] = [x_]; put(state); touched = true; all = false; wrong(''); live.textContent = x_; told(); }]; })), root.ATS_ONE_YES === true && q && l.length ? 0 : -1, l.length || !q ? '' : 'No town like that in ' + NAME[state]); } catch (e) { C.close(); }
    };
    /** the start of a town is enough: what is typed becomes the first town of the list, as it does for the state. A town that is written out, or one nobody knows, stays as it is */
    async function settle() {
      if (root.ATS_ONE_YES !== true || off) return; var x = read(), l; if (!x.city || !x.state || /^\d/.test(x.city)) return; try { l = await places(x.city, x.state); } catch (e) { return; }
      if (flat(read().city) !== x.city || !l.length || l.some(function (y) { return y.slice(0, -4).toLowerCase() === x.city.toLowerCase(); })) return; C.close(); C.input.value = l[0].slice(0, -4); seen[x.state + '|' + C.input.value.toLowerCase()] = [l[0]]; put(x.state); all = false; wrong(''); live.textContent = l[0]; told();
    }
    var long = 0; C.input.addEventListener('focus', function () { long = C.input.value.length; if (!flat(C.input.value)) C.ask(); }); C.input.addEventListener('click', function () { if (C.list.hidden && !flat(C.input.value)) C.ask(); });
    C.input.addEventListener('input', function (e) {
      if (root.ATS_ONE_YES === true) C.mark(-1); var jump = C.input.value.length - long > 1 || e.inputType === 'insertFromPaste'; touched = true; all = false; turn++; wrong(''); var both = jump && split(); long = C.input.value.length; if (zip && zip !== zipOf()) zip = ''; draw(); clearTimeout(wait); told(); if (zipOf()) { C.close(); return void zipped(); } if (both || jump && document.activeElement !== C.input) return C.close(); wait = setTimeout(C.ask, seen[st + '|' + flat(C.input.value).toLowerCase()] ? 0 : 160);
    });
    C.input.addEventListener('blur', function () { clearTimeout(wait); C.close(); if (!off && split()) told(); settle(); });

    var keep = { s: '', c: '', v: '' };      // what stood there before "Only remote"
    function set(v) { var p = placed(v); C.input.value = p.city; zip = /^\d{5}$/.test(p.city) && p.state ? p.city : ''; put(p.state); said = value(); if (!p.state) zipped(); }
    set(o.value); if (!flat(o.value) && o.home) Promise.resolve().then(o.home).then(function (code) { if (!touched && !st && NAME[code] && !flat(C.input.value)) { put(code); told(); } }, function () {});
    return { settle: settle,
      /** a place we know from their resume, only where they have not typed one */
      fill: function (v) { if (touched || off || flat(C.input.value) || !placed(v).state) return false; C.input.value = ''; set(v); if (o.change) o.change(said); return true; },
      node: node, state: S.input, city: C.input, bad: bad, value: value, needs: needs, wrong: wrong, whole: function () { var x = read(); return !off && !!x.state && !x.city; },
      /** the place as it is known, ''  while a town is still being typed */
      known: function () { var x = read(), v = value(), l = x.state && seen[x.state + '|' + x.city.toLowerCase()]; return zip && x.city === zip || document.activeElement !== C.input ? v : l && l.filter(function (y) { return y.toLowerCase() === v.toLowerCase(); })[0] || ''; },
      focus: function () { var i = needs() === 'zip' || st && needs() !== 'state' ? C.input : S.input; i.focus(); return i; },
      words: function () { var x = read(), n_ = needs(); return n_ === 'none' ? 'Pick your state, or type a ZIP code.' : n_ === 'state' ? 'Pick the state for ' + x.city + '.' : n_ === 'zip' ? 'A ZIP code has 5 digits.' : /^\d/.test(x.city) ? 'We do not know that ZIP code. Look it over, or type your city.' : 'We could not find ' + x.city + ' in ' + NAME[x.state] + '. Look at the spelling, or type a ZIP code.'; },
      off: function (yes) { yes = !!yes; if (yes === off) return; if (yes) { keep = { s: S.input.value, c: C.input.value, v: value() }; off = true; S.input.value = C.input.value = ''; S.close(); C.close(); wrong(''); } else { off = false; S.input.value = keep.s; C.input.value = keep.c; } S.input.disabled = C.input.disabled = off; draw(); } };
  }

  // ================================================================ the short words of a job in the panel
  function pay(j) {
    if (!j.pay_unit || !(j.pay_min || j.pay_max)) return 'Pay not listed'; var u = j.pay_unit, a = j.pay_min, b = j.pay_max, y = u === 'year';
    function m(v) { return '$' + (y && v >= 1000 ? (Math.round(v / 100) / 10).toLocaleString('en-US') + 'k' : v % 1 ? v.toFixed(2) : n(v)); }
    return (a && b && a !== b ? m(a) + ' to ' + m(b) : a && !b ? 'From ' + m(a) : (b && !a ? 'Up to ' : '') + m(b || a)) + (y ? '' : u === 'hour' ? ' an hour' : ' a ' + u);
  }

  function make(h) {
    var host = h.host, head = h.head, body = h.body, open = null;      // open: the panel that stands there now
    function form(p) {
      if (open) open.gone(); var had = h.had(), last = h.last && h.last() || {}; if (Array.isArray(last.knows)) knows = last.knows; h.open();
      var say_ = Array.isArray(p.titles) && p.titles.length ? p.titles : h.titles(p), f = p.filters || {}, no = ++form.n;
      // d: what the panel says right now. Everything on the page is drawn from it, and the same goes to the server
      var d = { titles: say_.filter(Boolean).map(String), place: p.place || '', miles: +p.miles || 25, remote: p.remote || (had ? 'no' : 'also'), pay: p.pay ? +p.pay : null, unit: p.pay ? p.pay_unit || 'year' : 'hour', nopay: f.keep_no_pay !== false, hours: (f.hours || []).slice(), level: (f.level || []).slice(), days: f.days || null, never: (f.never || []).slice(), shift: f.shift };      // shift: nothing here shows it, but one that is saved is not lost
      var also = (last.also || p.also || []).slice(0, 4), id = function (x) { return 'jf' + no + x; }, bad = {}, uses = function (x) { return !!knows && knows.indexOf(x) >= 0; };

      var win = had ? el('dialog', 'js-win') : el('div', 'js-win js-win--page'), box = el('form', 'js-box jf-form'), fields = el('div', 'js-form'), side = el('aside', 'js-side'), foot = el('footer', 'js-foot'), title = el('h2', '', had ? 'Change search' : ''); box.noValidate = true; side.setAttribute('aria-label', 'What this search finds'); title.id = id('h'); title.tabIndex = -1; var live = el('p', 'js-sr'); live.setAttribute('role', 'status');      // its own: what stands behind an open panel is not read out
      function wrong(name, why) {      // name: the field; why: which sentence. Without a name all of them go
        Object.keys(bad).forEach(function (k) { var i = bad[k].input, on = k === name; bad[k].p.hidden = !on; if (k === 'place') return void (on ? at_.wrong(WRONG[why || k] || at_.words(), why ? at_.state : undefined) : at_.wrong('')); bad[k].p.textContent = on ? WRONG[why || k] : ''; if (on) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', bad[k].p.id); } else { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); } });
      }
      function stop(name, why) { wrong(name, why); if (name === 'place') { at_.focus(); wrong(name, why); at_.node.scrollIntoView({ block: 'nearest' }); return false; } bad[name].input.focus(); bad[name].input.scrollIntoView({ block: 'nearest' }); return false; }
      function field(name, input) { var b = el('p', 'jf-bad'); b.hidden = true; b.id = id(name) + 'bad'; input.id = id(name); bad[name] = { p: b, input: input }; return b; }
      function text(ph, max, label) { var i = el('input'); i.type = 'text'; i.placeholder = ph; i.maxLength = max; i.autocomplete = 'off'; if (label) i.setAttribute('aria-label', label); return i; }
      function part(name) { var s = el('section'); if (name) s.append(el('h3', '', name)); fields.append(s); return s; }
      function group(cls, label) { var g = el('div', cls); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); return g; }

      // ---- words as tags: the jobs, and what never to show
      function tagged(o) {      // o: { list(), set(list), input, cls, most, take(word) }
        var wrap = el('div', 'js-tags'), row = el('ul', 'js-tags__l'); row.setAttribute('aria-label', o.label); wrap.append(row, o.input); wrap.addEventListener('click', function (e) { if (e.target === wrap || e.target === row) o.input.focus(); });
        function draw() { row.replaceChildren(); o.list().forEach(function (t, i) { var b = hit('jf-pick ' + (o.cls || ''), cap(t), function () { o.set(o.list().filter(function (x, k) { return k !== i; })); glide(o.whole ? o.whole() : wrap, draw); wrong(''); live.textContent = cap(t) + ' taken out.'; var next = row.querySelectorAll('button')[Math.min(i, o.list().length - 1)] || o.input; next.focus({ preventScroll: true }); moved(0); }); b.setAttribute('aria-label', 'Take out ' + t); row.append(add(el('li'), b)); }); row.hidden = !o.list().length; o.input.placeholder = o.list().length && o.more ? o.more : o.first; if (o.after) o.after(); }
        // what is typed becomes tags. false: one of them can't be taken, and it is said. quiet: only a look, for the button
        function take(quiet) {
          var fresh = o.input.value.split(/[,;\r\n]+/).map(function (t) { return t.replace(/\s+/g, ' ').trim(); }).filter(Boolean), now = o.list().slice(); fresh.forEach(function (t) { if (!now.some(function (x) { return same(x, t); })) now.push(t); });
          if (now.length > o.most) { wrong(o.name, o.tooMany); return false; } if (now.some(function (t) { return t.length > 60; })) { wrong(o.name, o.tooLong); return false; }
          if (!quiet) { o.set(now); o.input.value = ''; glide(o.whole ? o.whole() : wrap, draw); wrong(''); if (fresh.length) live.textContent = fresh.join(', ') + ' added.'; if (fresh.length) moved(0); } return now;
        }
        o.input.addEventListener('keydown', function (e) { if (e.isComposing) return; if ((e.key === 'Enter' || e.key === ',') && o.input.value.trim()) { e.preventDefault(); if (take() && e.key === 'Enter' && o.enter) o.enter(); } else if (e.key === 'Enter' && o.name !== 'title') e.preventDefault(); else if (e.key === 'Backspace' && !o.input.value && o.list().length) { e.preventDefault(); var l = o.list().slice(); o.input.value = l.pop(); o.set(l); glide(o.whole ? o.whole() : wrap, draw); moved(0); } });
        // only what stands before a separator becomes a tag, so the next word can be typed right on
        o.input.addEventListener('input', function () { if (o.input.value.trim() && bad[o.name] && !bad[o.name].p.hidden) wrong(''); var v = o.input.value, i = Math.max(v.lastIndexOf(','), v.lastIndexOf(';')), rest = v.slice(i + 1).replace(/^\s+/, ''); if (i < 0) return; if (/^[\s,;]*$/.test(v.slice(0, i))) { o.input.value = rest; return; } o.input.value = v.slice(0, i); o.input.value = take() ? rest : v; });
        o.input.addEventListener('change', function () { if (o.input.value.trim() && win.isConnected) take(); });      // left with something typed in it: that counts too
        // a pasted list, one a line or with bullets: a one-line field would run them together. What can't be taken stays in the field, whole
        o.input.addEventListener('paste', function (e) {
          var got = e.clipboardData && e.clipboardData.getData('text') || '', parts = got.split(/[\r\n\t,;\u2022\u25CF\u25AA\u00B7]+/).map(function (t) { return t.replace(/^\s*(?:[-*\u2013\u2014]|\d{1,2}[.)])\s+/, '').trim(); }).filter(Boolean); if (parts.length < 2) return;
          e.preventDefault(); o.input.value = [o.input.value.slice(0, o.input.selectionStart).trim(), parts.join(', '), o.input.value.slice(o.input.selectionEnd).trim()].filter(Boolean).join(', '); take();
        });
        draw(); return { node: wrap, take: take, draw: draw };
      }
      var s1 = part(had ? 'What job?' : 'Job title'), wanted = text('', 400, 'Add a job'), ideas = el('p', 'js-ideas'), badTitle = field('title', wanted), jobs = tagged({ name: 'title', whole: function () { return s1; }, label: 'Your job titles', input: wanted, list: function () { return d.titles; }, set: function (l) { d.titles = l; }, most: 6, tooMany: 'titles', tooLong: 'long', first: 'Like store manager', more: 'Add another job', after: drawIdeas, enter: had ? null : function () { if (place.value.trim() || d.remote === 'only') box.requestSubmit(); else at_.focus(); } });      // the first search: Enter goes on, to the city or to the jobs
      add(s1, jobs.node, badTitle, ideas); wanted.addEventListener('input', function () { label(wanted.value.trim() || !shown ? null : shown.total); });      // typed but not yet a tag: the button takes it along
      // a job typed into the jump box (assets/jump.js) takes the place of the one that was there
      function found_(e) { if (dead) return document.removeEventListener('atshack:find', found_); d.titles = [String(e.detail || '').slice(0, 60)]; glide(s1, jobs.draw); wrong(''); moved(0); place.value.trim() || d.remote === 'only' ? go.focus() : at_.focus(); } document.addEventListener('atshack:find', found_);
      function drawIdeas() {
        var l = also.filter(function (t) { return !d.titles.some(function (x) { return same(x, t); }); }); ideas.hidden = !l.length || d.titles.length > 5; if (ideas.hidden) return; ideas.replaceChildren(el('span', '', 'Your resume also fits:'));
        l.forEach(function (t) { var b = button('js-link', t, function () { d.titles = d.titles.concat(t); glide(s1, jobs.draw); wrong(''); live.textContent = t + ' added.'; var next = ideas.querySelector('button'); (ideas.hidden || !next ? wanted : next).focus({ preventScroll: true }); moved(0); }); b.setAttribute('aria-label', 'Add ' + t); ideas.append(b); });
      }

      // ---- where
      var s2 = part('Where?'), at_ = where({ id: id('place'), value: d.place, ask: h.ask, home: h.home, button: function () { return foot; }, change: placedAt }), place = at_.city, empty = el('p', 'js-amber', 'Pick your state or type a ZIP code to see jobs near you.'), sides = group('js-seg js-seg--wide', 'Near you or remote'), far = el('div', 'js-far'); bad.place = { p: at_.bad, input: place };
      [['no', 'Near me'], ['also', 'Near me and remote'], ['only', 'Only remote']].forEach(function (x) { var b = hit('', x[1], function () { if (d.remote === x[0]) return; d.remote = x[0]; glide(s2, drawWhere); wrong(''); moved(0); }); b.dataset.c = x[0]; sides.append(b); });
      var miles = dial({ name: 'miles', label: 'How far', value: d.miles, min: 1, max: 250, slide: 150, after: 'miles', change: function (v) { d.miles = v; moved(); } }), four = group('js-chips', 'How far'), fourBox = add(el('div'), el('h3', '', 'How far'), four);
      add(s2, at_.node, empty, sides, had && add(far, miles.node, fourBox)); if (!had) add(far, miles.node, fourBox);
      function fromWhere() { var t = 'How far' + (at_.known() && !at_.whole() ? ' from ' + at_.known() : ''); if (miles.said !== t) { miles.said = t; miles.use({ label: t }); fourBox.firstChild.textContent = t; } }
      function drawWhere() {      // only remote: the city and the distance stay where they are, grey and off, so nothing under the finger moves; what was typed comes back when they switch back
        var only = d.remote === 'only'; at_.off(only); far.inert = only; far.hidden = at_.whole(); fromWhere(); far.classList.toggle('is-off', only); empty.hidden = only || !!d.place || !uses('nowhere'); sides.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === d.remote)); });
      }
      function choice(g, all, on, press) { g.replaceChildren(); all.forEach(function (x) { var b = hit('', x[1], function () { press(x[0]); g.querySelectorAll('button').forEach(function (e, i) { e.setAttribute('aria-pressed', String(on(all[i][0]))); }); moved(0); }); b.setAttribute('aria-pressed', String(on(x[0]))); g.append(b); }); return g; }
      function placedAt(v) { d.place = v; empty.hidden = !!v || d.remote === 'only' || !uses('nowhere'); if (far.hidden !== at_.whole()) glide(s2, function () { far.hidden = at_.whole(); }); fromWhere(); lost = false; moved(); }      // a whole state has no miles
      at_.node.addEventListener('focusout', function (e) { setTimeout(fromWhere); if (lost && d.place && d.remote !== 'only' && !at_.node.contains(e.relatedTarget)) wrong('place'); });

      // ---- pay
      var s3 = part(), units = group('js-seg js-seg--small', 'Paid by the'), HOUR = { max: 400, slide: 100, step: 1, after: 'an hour', parts: true, first: 15 }, YEAR = { max: 900000, slide: 250000, step: 1000, after: 'a year', parts: false, first: 30000 };
      [['hour', 'Hour'], ['year', 'Year']].forEach(function (x) { var b = hit('', x[1], function () { if (d.unit === x[0]) return; d.unit = x[0]; if (d.pay) d.pay = x[0] === 'year' ? Math.round(d.pay * 2.08) * 1000 : Math.round(d.pay / 2080); money.use(Object.assign({ value: d.pay }, x[0] === 'hour' ? HOUR : YEAR)); unit(); moved(0); }); b.dataset.c = x[0]; units.append(b); });
      function unit() { units.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === d.unit)); }); }
      var money = dial(Object.assign({ name: 'pay', label: 'Lowest pay', value: d.pay, min: 0, before: '$', empty: 'Any', aside: units, change: function (v) { d.pay = v; moved(); } }, d.unit === 'hour' ? HOUR : YEAR)); bad.pay = { p: money.node.querySelector('.jf-bad'), input: money.input }; unit();
      var keep = button('js-switch', null, function () { d.nopay = !d.nopay; keep.setAttribute('aria-checked', String(d.nopay)); moved(0); }); keep.setAttribute('role', 'switch'); keep.setAttribute('aria-checked', String(d.nopay)); add(keep, add(el('span'), el('b', '', 'Keep jobs that don\u2019t list pay'), el('span', '', 'Most jobs don\u2019t, so turning this off hides a lot.')), el('i'));
      var most = el('p', 'jf-hint', 'Most jobs do not list their pay. Those still show.'); add(s3, money.node, keep, most);

      // ---- more filters
      var more = button('js-more', null, function () { var on = more.getAttribute('aria-expanded') !== 'true'; unfold(on); if (on) setTimeout(function () { if (win.isConnected && !extra.hidden) fold.scrollIntoView({ block: fold.offsetHeight > fields.clientHeight ? 'start' : 'nearest', behavior: still.matches ? 'auto' : 'smooth' }); }, still.matches ? 0 : 280); }), moreWord = el('span'), moreN = el('span', 'js-n'), fold = el('div', 'js-fold'), extra = el('div', 'js-extra'), hide = text('A company or a word in the job title', 200, 'Hide a company or a word in the job title'), badHide = field('never', hide); more.append(moreWord, moreN, arrow()); extra.id = id('more'); more.setAttribute('aria-controls', extra.id); fields.append(more, fold); fold.append(extra);
      var parts_ = [];
      function set() { return [d.hours, d.level, d.never].filter(function (x) { return x.length; }).length + (d.days ? 1 : 0); }
      function unfold(on) { more.setAttribute('aria-expanded', String(on)); moreWord.textContent = (on ? 'Fewer' : 'More') + (had ? ' filters' : ' choices'); glide(fold, function () { extra.hidden = !on; }); }
      function flip(l, v) { var i = l.indexOf(v); if (i < 0) l.push(v); else l.splice(i, 1); }
      var hoursG = group('js-chips', 'Hours'), daysG = group('js-chips', 'Posted'), levelG = group('js-chips', 'Level'), never = tagged({ name: 'never', label: 'What we never show', input: hide, cls: 'js-no', list: function () { return d.never; }, set: function (l) { d.never = l; }, most: 30, tooMany: 'never', tooLong: 'never', first: 'A company or a word in the job title' });
      function filters() {
        choice(hoursG, HOURS, function (v) { return d.hours.indexOf(v) >= 0; }, function (v) { flip(d.hours, v); }); choice(daysG, DAYS, function (v) { return d.days === v; }, function (v) { d.days = v; }); choice(levelG, LEVEL, function (v) { return d.level.indexOf(v) >= 0; }, function (v) { flip(d.level, v); }); never.draw();
      }
      [['Hours', hoursG], ['Posted', daysG], ['Level', levelG], ['Never show me', never.node, badHide]].forEach(function (x, i) { parts_[i] = add(el('section', i > 2 ? 'is-whole' : ''), el('h3', '', x[0]), x[1], x[2]); extra.append(parts_[i]); }); filters();

      // ---- what it finds, live
      var number = el('strong', 'js-side__n'), sum = function (v) { number.dataset.n = v; }, bars = el('div', 'js-bars'), tip = el('div', 'js-tip'), note = el('p', 'js-note'), top = el('div', 'js-top'), oops = el('p', 'jf-bad'), go = el('button', 'g-btn g-btn--main', ''), over = button('js-link', 'Clear filters', again), kept = el('p', 'js-kept'), keptToo = null; go.type = 'submit'; oops.hidden = true; oops.setAttribute('role', 'alert');
      [bars, tip, note].forEach(function (x) { x.hidden = true; }); add(side, el('p', '', 'Jobs that fit'), number, bars, tip, note, top);
      kept.append(had ? 'We keep this search for next time. ' : 'We keep your search for your next visit. You can change or clear it here at any time.'); if (had) keptToo = add(el('p', 'js-kept--low'), button('js-link', 'Clear my search', clear));      // a phone has no room for it beside the button: there it stands at the end
      if (had) add(foot, over, kept); add(foot, go); if (!had) { extra.prepend(add(el('section', 'is-whole'), far), add(s3, null)); s3.className = 'is-whole'; }      // the first search asks for the job and the place, near and remote unless they say otherwise. Everything else waits under More choices
       var x_ = had && hit('js-x', '\u00D7', function () { shut(); }); if (x_) x_.setAttribute('aria-label', 'Close');
      add(box, had && add(el('header'), title, x_), add(el('div', 'js-mid'), add(fields, keptToo), had && side), oops, foot, live); win.append(box); if (had) win.setAttribute('aria-labelledby', title.id);

      var settling = false, shown = null, lost = false, asking = false, again_ = false, timer = 0, dim = 0, dead = false, saving = false, asks = 0, rev = 0;      // shown: the last answer on the page. lost: the server does not find the place
      function prefs() {
        var q = { title: d.titles.join(', '), titles: d.titles, place: d.place, miles: d.miles, pay: d.pay, pay_unit: d.unit, remote: d.remote };
        if (uses('filters')) { if (d.hours.length) q.hours = d.hours; if (d.level.length) q.level = d.level; if (d.days) q.days = d.days; if (d.never.length) q.never = d.never; if (!d.nopay) q.keep_no_pay = false; if (d.shift && d.shift.length) q.shift = d.shift; } return q;
      }
      /** Something changed: count again, 300 ms after the last move, or at once after a press. One question at a time. */
      function moved(ms) { counted(); rev++; side.dataset.waits = ''; if (!oops.hidden) oops.hidden = true; clearTimeout(timer); timer = setTimeout(ask, ms === undefined ? WAIT : ms); clearTimeout(dim); dim = setTimeout(function () { if (!dead && shown) { side.setAttribute('aria-busy', 'true'); label(null); } }, 700); }
      function counted() { var k = set(); moreN.hidden = !k; moreN.textContent = k; }
      function settle() { clearTimeout(dim); side.removeAttribute('aria-busy'); delete side.dataset.waits; }
      async function ask() {
        if (dead || knows && !uses('count')) return; if (asking) { again_ = true; return; }
        if (!d.titles.length) { lost = false; settle(); return paint({ total: 0, types: [], jobs: [] }); } if (d.titles[0].length < 2 && d.titles.length === 1) return settle();
        asking = true; again_ = false; var mine = rev, later = 1000, r = null, why = ''; try { r = await h.ask({ action: 'count', best: true, prefs: prefs() }); } catch (e) { why = e.why || 'server'; later = +e.after > 0 ? Math.min(60, +e.after) * 1000 : 1000; } asking = false; if (dead) return;
        if (again_) return ask(); if (mine !== rev && (r || why !== 'action')) return;      // something moved meanwhile: this answer is to an older question, and the next one is already on its way
        if (r) { if (!knows) { knows = ['filters', 'count', 'near', 'nowhere', 'miles']; able(); } lost = false; if (r.also && !also.length) { also = r.also; glide(s1, drawIdeas); } settle(); paint(r); if (r.checking && ++asks < 200) timer = setTimeout(ask, 60); return; }
        if (why === 'action' || why === 'off') { if (!knows) { knows = []; able(); } settle(); return; }      // a server from before the count: the form as it was, without it
        lost = why === 'place'; if (lost) { settle(); if (!at_.node.contains(document.activeElement)) wrong('place'); return paint(null, 'We could not find that place yet.'); }
        if (why === 'often' || why === 'busy' || why === 'slow') { paint(null, 'Counting'); side.setAttribute('aria-busy', 'true'); clearTimeout(timer); timer = setTimeout(ask, later); return; }      // the server has its hands full: it is asked again when it said so (e.after, seconds), however often that takes. No error, no zero, no old number
        settle(); paint(null, 'The count is not answering right now. You can still save.');
      }
      function label(total) { if (total === 0 && (wanted.value.trim() || !d.titles.length)) total = null;      // a job is typed but not a tag yet: the button takes it along
        go.textContent = saving ? 'Saving' : typeof total === 'number' ? total ? 'Show ' + many(total, 'job') : 'Show the closest jobs' : had && !uses('count') ? 'Save and show jobs' : 'Show my jobs'; go.disabled = saving; }
      function roll(to) {      // the number runs to its new value, once
        var was = shown && typeof shown.total === 'number' ? shown.total : null, t0 = root.performance.now(), my = roll.n = (roll.n || 0) + 1; sum(to); number.textContent = n(to); if (was === null || was === to || still.matches || document.hidden) return; number.textContent = n(was);
        root.requestAnimationFrame(function f(t) { if (roll.n !== my || !number.isConnected) return; var p = Math.max(0, Math.min(1, (t - t0) / 400)); number.textContent = n(Math.round(was + (to - was) * (1 - Math.pow(1 - p, 3)))); if (p < 1) root.requestAnimationFrame(f); });
      }
      function paint(r, words) {
        var next_ = top.cloneNode(false); if (!(r && r.checking)) { top.replaceWith(next_); top = next_; }
        if (!r) { roll.n = (roll.n || 0) + 1; shown = null; sum(''); number.textContent = '\u2013'; bars.hidden = tip.hidden = note.hidden = true; top.replaceChildren(el('p', '', words)); label(null); return; }
        roll(r.total); var was = shown; shown = r; label(r.total);
        if (!was || was.total !== r.total) live.textContent = r.total ? many(r.total, 'job') + (r.total === 1 ? ' fits.' : ' fit.') : 'Nothing fits this right now.';
        // each kind of work, against the largest
        var t = r.types && r.types.length > 1 ? r.types : [], big = Math.max.apply(null, [1].concat(t.map(function (x) { return x.count; }))); if (bars.children.length !== t.length) bars.replaceChildren.apply(bars, t.map(function () { return add(el('div'), el('span'), el('b'), add(el('i'), el('em'))); })); bars.hidden = !t.length;
        t.forEach(function (x, i) { var e = bars.children[i]; e.children[0].textContent = cap(x.title); e.children[1].textContent = n(x.count); e.querySelector('em').style.width = x.count / big * 100 + '%'; });
        // the filter that hides the most: exactly the jobs that come back without it
        var b = r.back || {}, l = [['Pay', (b.pay || 0) + (b.keep_no_pay || 0), function () { if (d.nopay) { d.pay = null; money.set(null); } else { d.nopay = true; keep.setAttribute('aria-checked', 'true'); } }], ['Hours', b.hours || 0, function () { d.hours = []; }], ['Level', b.level || 0, function () { d.level = []; }], ['Posted date', b.days || 0, function () { d.days = null; }], ['Hidden words', b.never || 0, function () { d.never = []; }]].sort(function (x, y) { return y[1] - x[1]; })[0];
        tip.hidden = !(l[1] > 2); if (!tip.hidden) { var press = tip.querySelector('button') === document.activeElement; tip.replaceChildren(add(el('span'), el('b', '', l[0]), (/s$/.test(l[0]) ? ' hide ' : ' hides ') + many(l[1], 'job') + '.'), button('js-link', 'Change', function () { l[2](); filters(); live.textContent = l[0] + ' taken back.'; tip.hidden = true; number.tabIndex = -1; number.focus({ preventScroll: true }); moved(0); })); tip.lastChild.setAttribute('aria-label', 'Take back: ' + l[0]); if (press) tip.lastChild.focus({ preventScroll: true }); }
        var un = r.nopay || 0, amount = '$' + n(d.pay || 0) + (d.unit === 'hour' ? ' an hour' : ' a year'), text_ = !d.pay || !r.total || !un ? '' : un < r.total ? n(un) + ' of these ' + (un === 1 ? 'does' : 'do') + ' not list pay.' : 'No job here lists ' + amount + ' or more. ' + (r.total === 1 ? 'This one does' : 'These ' + n(r.total) + ' do') + ' not say what they pay.'; note.hidden = !text_; note.textContent = text_;
        if (r.checking) { if (!was || !top.querySelector('div')) top.replaceChildren(el('p', '', 'Checking them against your resume')); else side.setAttribute('aria-busy', 'true'); return; }
        var j = r.jobs || []; top.replaceChildren(); top.hidden = false; if (j.length) { top.append(el('p', '', r.total > 3 ? 'Best right now' : 'What fits')); j.forEach(function (x) { var tile = el('i', 'js-tile', root.ATSTile ? root.ATSTile.letter(x.company) || '?' : String(x.company || '?').charAt(0)); tile.setAttribute('aria-hidden', 'true'); top.append(add(el('div'), tile, add(el('span'), el('b', '', x.title), x.est && !x.pay_unit ? add(el('small', '', x.company + ', '), el('span', 'js-est', 'about ' + pay({ pay_min: x.est.min, pay_max: x.est.max, pay_unit: x.est.unit }) + ', estimate')) : el('small', '', [x.company, pay(x)].filter(Boolean).join(', '))), typeof x.pct === 'number' && el('em', x.pct >= 60 ? '' : 'is-fair', x.pct + '%'))); }); }
        else if (!r.total) top.append(el('p', '', !d.titles.length ? 'Add a job to see what fits.' : !d.place && d.remote !== 'only' ? 'Pick your state to see jobs near you.' : d.remote === 'only' ? 'No remote jobs like this right now. Try Near me and remote.' : 'Nothing fits all of this right now. We show you the closest jobs.')); else top.hidden = true;
      }
      function able() {      // what the server can do is known now: only then are the count, the filters and any distance there
        var c = uses('count'); box.classList.toggle('is-plain', !!knows && !c); side.hidden = !!knows && !c; more.hidden = fold.hidden = had && !uses('filters'); parts_.forEach(function (x) { x.hidden = !uses('filters'); }); keep.hidden = !uses('filters'); most.hidden = !knows || uses('filters'); miles.node.hidden = !!knows && !uses('miles'); fourBox.hidden = !miles.node.hidden;
        if (!fourBox.hidden) { if (FAR.indexOf(d.miles) < 0) d.miles = FAR.reduce(function (a, b) { return Math.abs(b - d.miles) < Math.abs(a - d.miles) ? b : a; }); choice(four, FAR.map(function (x) { return [x, x + ' miles']; }), function (v) { return d.miles === v; }, function (v) { d.miles = v; }); } drawWhere(); if (!shown) label(null);
      }

      // ---- the buttons at the bottom
      function again() {      // the jobs and the city stay, everything else is as if it was never touched. Saved only by the button beside it
        Object.assign(d, { miles: 25, remote: 'also', pay: null, unit: 'hour', nopay: true, hours: [], level: [], days: null, never: [], shift: undefined }); if (d.titles.length > 1) d.titles = d.titles.slice(0, 1); wanted.value = hide.value = ''; miles.set(25); money.use(Object.assign({ value: null }, HOUR)); money.bad(''); unit(); keep.setAttribute('aria-checked', 'true'); jobs.draw(); filters(); able(); wrong(''); live.textContent = 'Back to the start. Nothing is saved yet.'; moved(0);
      }
      box.addEventListener('submit', async function (e) {
        e.preventDefault(); if (go.disabled || settling) return; if (root.ATS_ONE_YES === true && d.remote !== 'only') { settling = true; try { await at_.settle(); } finally { settling = false; } if (dead) return; } oops.hidden = true; if (wanted.value.trim() && !jobs.take()) return wanted.focus(); if (hide.value.trim() && !never.take()) return hide.focus();
        if (!d.titles.length || d.titles.length === 1 && d.titles[0].length < 2) return stop('title'); d.place = at_.value(); if (d.remote !== 'only' && at_.needs() && (at_.needs() !== 'none' || d.remote === 'no' || !uses('nowhere'))) return stop('place', at_.needs() === 'none' ? 'nowhere' : ''); if (!money.ok()) { money.bad(WRONG.pay); return money.input.focus(); } if (!miles.ok()) { miles.bad(WRONG.miles); return miles.input.focus(); } wrong('');
        saving = true; clearTimeout(timer); label(null);
        var q = prefs(); try { var kept_ = await h.ask({ action: 'save', prefs: q }); if (kept_ && kept_.place) q.place = kept_.place; if (dead) return; gone(); known_(); h.saved(q); }
        catch (x) { if (dead) return; saving = false; label(shown ? shown.total : null); if (x.why === 'titles') stop('title', 'titles'); else if (bad[x.why]) stop(x.why); else if (x.why === 'miles') { miles.bad(WRONG.miles); miles.input.focus(); } else { oops.textContent = x.why === 'sign-in' ? 'Not saved: you were signed out. Sign in again in another tab, then press the button again.' : root.navigator.onLine === false ? 'You are offline. Connect to the internet, then press the button again.' : 'That did not work. Try again in a minute.'; oops.hidden = false; if (root.navigator.onLine === false) root.addEventListener('online', function () { oops.hidden = true; }, { once: true }); } }
      });
      function known_() { document.documentElement.removeAttribute('data-first-search'); try { var i = root.ATSMe && root.ATSMe.id; if (i) localStorage.setItem('atsSearch', i); } catch (e) {} }      // from now on the Jobs tab waits for a list
      function gone() { if (dead) return; dead = true; clearTimeout(timer); clearTimeout(dim); root.removeEventListener('hashchange', away); if (win.open) win.close(); if (had) { win.remove(); var s = document.getElementById('searchHost'); if (s && !s.firstChild) s.hidden = true; } if (open === me) open = null; }
      function shut() { if (saving || dead) return; gone(); (h.close || h.cancel)(); }
      function away() { if (!/^#?feed(\/|$)/.test(root.location.hash.slice(1)) && root.location.hash) shut(); }      // Back, or a link: the panel does not stay over another page
      async function clear() {      // the server forgets the search; a press on Undo gives it back
        var b = this, was = h.prefs(); b.disabled = true; b.textContent = 'Clearing';
        try { await h.ask({ action: 'forget' }); } catch (e) { b.disabled = false; b.textContent = 'Clear my search'; oops.textContent = 'Your search was not cleared. Try again in a minute.'; oops.hidden = false; return; }
        gone(); await h.cleared(); var first = host.querySelector('.jf-form input'); if (first) first.focus();
        h.say('Your search is cleared.', [['Undo', async function () { try { await h.ask({ action: 'save', prefs: whole(was) }); h.again(); } catch (e) { h.say('Your search did not come back. Type it again.'); } }]]);
      }
      var me = open = { gone: gone }; unfold(set() > 0); able(); counted(); label(null); number.textContent = '\u2013'; if (uses('count') || !knows) { side.setAttribute('aria-busy', 'true'); number.classList.add('is-first'); }
      if (had) {
        var into = document.getElementById('searchHost') || document.body; into.hidden = false; into.append(win); win.addEventListener('cancel', function (e) { e.preventDefault(); shut(); }); var down = null; win.addEventListener('pointerdown', function (e) { down = e.target; }); win.addEventListener('click', function (e) { if (e.target === win && down === win) shut(); });
        win.showModal(); title.focus({ preventScroll: true }); root.addEventListener('hashchange', away);
      } else { var me_ = root.ATSMe && root.ATSMe.name ? root.ATSMe.name.trim().split(/\s+/)[0] : '', plan_ = root.__atsPlan || {}, other_ = el('p', 'js-else', 'Already have a job posting? '), to_ = el('a', '', 'Tailor your resume to it' + (plan_.pro && plan_.proLeft > 0 || plan_.packCredits > 0 ? '' : ', $1')); to_.href = '/tailor/'; other_.append(to_); head.replaceChildren(el('h1', '', (me_ && me_.length < 16 ? 'Hi ' + me_ + ', find' : 'Find') + ' jobs that fit you'), el('p', '', 'Tell us the job and where. We show you who is hiring.')); var mine_ = null; if (h.own && !h.own.row()) { mine_ = el('p', 'js-else js-else--own'); var b_ = el('button', 'own-link', 'Add your resume'); b_.type = 'button'; b_.addEventListener('click', async function () { if (!await h.own.add()) return; mine_.textContent = 'Your resume is added.'; if (await fromOwn()) mine_.textContent = 'Your resume is added. We filled in what it says. Change anything.'; }); mine_.append(b_, ' to see how well each job fits you. Optional.'); } body.replaceChildren.apply(body, [win, mine_, other_].filter(Boolean)); if (h.own && h.own.row()) fromOwn(); }
      /** the job and the town of the resume they gave us stand in the first search, where nothing was typed yet */
      async function fromOwn() {
        if (root.ATS_ONE_YES !== true || !h.lastJob) return false; var t = '', job = ''; try { t = await h.own.text(); job = t ? await h.lastJob(t) : ''; } catch (e) {} if (dead || !t) return false;
        var did = at_.fill(placeIn(t)); if (job && !d.titles.length && !wanted.value.trim()) { d.titles = [job]; glide(s1, jobs.draw); wrong(''); did = true; moved(0); } return did;
      }
      if (had) known_();
      if (uses('count') || !knows) { if (d.titles.length) ask(); else { settle(); if (knows) paint({ total: 0, types: [], jobs: [] }); else top.replaceChildren(el('p', '', 'Add a job to see what fits.')); } }
    }
    // a saved search as the server takes it: its filters stand beside the rest, not in a part of their own
    function whole(p) { var f = p.filters || {}, q = Object.assign({}, p, f); delete q.filters; return q; }
    form.n = 0;
    return { form: form, whole: whole };
  }
  root.ATSJobSearch = { make: make, dial: dial, where: where, stateIn: stateIn, placeIn: placeIn, jobIn: jobIn, placed: placed };
})(window);
