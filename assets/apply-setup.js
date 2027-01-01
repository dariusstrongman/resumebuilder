/* assets/apply-setup.js (12-30): the one-time setup before the first application. One screen, filled in from ALL saved resumes, one Approve.
 * ATSApplySetupScreen.open({ me, yesWords, who, resumes() -> Promise of [{ name, at, text }], save(me) -> Promise, next() })      assets/apply.js calls ATSApplySetup.open of account.html, which fetches this file and adds who and resumes
 * WHAT is asked, in which words and with which choices, is not here: extension/src-apply/apply/questions-data.js (SETUP, SETTINGS), the one list of the engine and the site.
 * How a resume is read: extension/src-apply/apply/person.js, the engine's own reader. What it can read two ways it leaves out, and so do we.
 * With edit: true it is the same screen for later: Save and Cancel, next() is not called.
 *   - Only what SETUP marks with prefill comes from a resume. Permit, sponsor, pay, age, record, clearance and the rest start empty.
 *   - Two resumes say different things: the newest one's stands there, flagged. It does not count and is not saved until the person taps one or types it.
 *   - Nothing is kept in this browser. Every text from a resume goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var D = root.applyQuestionData, P = root.applyPerson, PRIVATE = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'pronouns', 'trans'];
  var OFTEN = 10, ALWAYS = ['clearance'];      // counted: asked in 10 of 100 applications or more, and these
  var SHORT = { workUS: 'Allowed to work in the US', sponsor: 'Sponsor', anyEmployer: 'Any employer', age: 'Age', pay: 'Pay', shifts: 'When you can work', start: 'Start', sms: 'Text messages', site: 'Where you work', certs: 'Licenses', skills: 'Skills', stand: 'Standing a shift', education: 'Education', background: 'Background check', drugtest: 'Drug test', crime: 'Criminal record', clearance: 'Security clearance' };
  var FIELDS = [['firstName', 'First name', 'given-name', 'name'], ['lastName', 'Last name', 'family-name', 'name'], ['email', 'Email', 'email', 'email'], ['phone', 'Phone', 'tel', 'phone'], ['city', 'City', 'address-level2', 'place'], ['state', 'State', 'address-level1', 'place'], ['zip', 'ZIP code', 'postal-code', 'zip'], ['street', 'Street address', 'street-address', '', 'Not every company asks'], ['linkedin', 'LinkedIn', 'url', 'linkedin', 'Not every company asks']];
  var MUST = ['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'zip'], PLACE = /^(state|zip)$/, SAY = { name: 'Name', email: 'Email', phone: 'Phone', place: 'City and state', zip: 'ZIP code', linkedin: 'LinkedIn', education: 'Education' };
  var DEGREES = { phd: 'doctorate', md: 'doctorate', jd: 'doctorate', mba: 'master', master: 'master', bachelor: 'bachelor', associate: 'associate', highschool: 'highschool' }, RANK = ['highschool', 'associate', 'bachelor', 'master', 'doctorate'];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function flat(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function setting(id) { return D.SETTINGS.filter(function (q) { return q.id === id; })[0]; }
  function goodEmail(v) { return /^\S+@\S+\.\S{2,}$/.test(v || ''); }
  function goodPhone(v) { return String(v || '').replace(/\D/g, '').length >= 10; }
  function copy(v) { return JSON.parse(JSON.stringify(v)); }
  // The table names a license only by the wordings it knows. Its first wording, spelled out, is the name shown
  function certName(id) {
    var s = D.CERTS[id] ? D.CERTS[id].source : id, was;
    s = s.replace(/\\b/g, '').replace(/\[- \]\?/g, ' ').replace(/\[(.)[^\]]*\]/g, '$1');
    do { was = s; s = s.replace(/\(\?:[^()]*\)\?/g, '').replace(/\(\?:([^()|]*)[^()]*\)/g, '$1'); } while (s !== was);
    s = s.replace(/^\(/, '').split('|')[0].replace(/\)$/, '').replace(/'\?s\?/g, '').replace(/'\?/g, "'").replace(/\w\?/g, '').replace(/\\d\+/g, '').replace(/[()\\]/g, '').replace(/\s+/g, ' ').trim();
    s = s.length < 5 ? s.toUpperCase() : s.charAt(0).toUpperCase() + s.slice(1); return s.replace(/\b(cdl|osha|cissp)\b/gi, function (x) { return x.toUpperCase(); }).replace(/^Class ([ab])/, function (x) { return 'Class ' + x.slice(-1).toUpperCase(); });
  }
  function certsIn(text) { var low = String(text || '').toLowerCase(); return Object.keys(D.CERTS).filter(function (id) { return new RegExp(D.CERTS[id].source).test(low); }).filter(function (id, i, all) { return !(id === 'cdl' && (all.indexOf('cdla') >= 0 || all.indexOf('cdlb') >= 0)); }); }

  // Only where a resume lists its licenses: the name line ("Robin Vale, RN") and the part or line called licenses or certifications. "Worked with pharmacists" is none
  function listed(text) {
    var on = false; return text.replace(/\*\*/g, '').split('\n').map(function (l) { return l.trim(); }).filter(function (l, i) {
      var bare = l.replace(/^#+\s*/, '').replace(/:$/, ''), named = /^\W*(?:[\w&]+ ){0,3}(?:licen[sc]es?|licensure|certifications?|certificates?|credentials)\b/i.test(bare);
      if (i && bare.length <= 45 && !/[|@,]/.test(bare) && (named && !/:\s*\S/.test(l) || /^[A-Z][A-Z &/'-]{3,}$/.test(bare))) { on = named; return false; }
      return !i || on || named && /:\s*\S/.test(l);
    }).join('\n');
  }

  // ================================================================ all resumes, newest first -> { key: [{ value, from: [names] }] }, and the lists
  function collect(resumes) {
    var found = {}, out = { found: found, skills: [], certs: [], languages: [], jobs: [], employed: '', halfName: '' }, langs = typeof D.LANGUAGES === 'string' ? D.LANGUAGES.split(' ') : D.LANGUAGES;
    function put(key, norm, value, from) { if (!norm) return; var list = found[key] = found[key] || [], has = list.filter(function (x) { return x.norm === norm; })[0]; if (has) has.from.push(from); else list.push({ norm: norm, value: value, from: [from] }); }
    resumes.slice().sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); }).forEach(function (r) {
      var text = String(r.text || ''); if (!text.trim()) return; var m; try { m = P.read(text); } catch (e) { return; }
      var day = r.at && new Date(r.at), from = r.name + (day && !isNaN(day) ? ', ' + day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '');
      if (m.first && m.last) put('name', flat(m.first + ' ' + m.last), { firstName: m.first, lastName: m.last }, from); else if (m.full && !out.halfName) out.halfName = m.full;
      put('email', flat(m.email), { email: m.email }, from); if (!m.phone && m.farPhone) m.phone = m.farPhone;      // from abroad: the whole number with its country, for them to check
      put('phone', String(m.phone || '').replace(/\D/g, '').slice(-10), { phone: m.phone }, from);
      if (m.city && m.state) { put('place', flat(m.city + ',' + m.state), { city: m.city, state: m.state }, from); var z = /,\s*[A-Z][A-Za-z ]+?\s(\d{5})(?:-\d{4})?\b/.exec(text.replace(/\*\*/g, '').split('\n').slice(0, 12).join('\n')); if (z) put('zip', z[1], { zip: z[1], at: flat(m.city + ',' + m.state) }, from); }
      if (!m.linkedin) { var li = /(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[\w%-]+/i.exec(text); if (li) m.linkedin = li[0]; }      // also inside a link: [LinkedIn](https://...)
      put('linkedin', flat(m.linkedin).replace(/^https?:\/\/(www\.)?/, ''), { linkedin: m.linkedin }, from);
      var top = -1, maybe = -1; (m.schools || []).forEach(function (s) { if (s.unsure) { maybe = Math.max(maybe, RANK.indexOf(DEGREES[s.kind])); return; } var now = new Date(), end = s.end && new Date(s.end.year, s.end.month ? s.end.month - 1 : 0) > now; if (!s.open && !end) top = Math.max(top, RANK.indexOf(DEGREES[s.kind])); });
      if (top >= 0 && maybe <= top) put('education', RANK[top], { education: RANK[top] }, from);
      (m.skills || []).forEach(function (s) { if (!out.skills.some(function (x) { return flat(x.name) === flat(s); })) out.skills.push({ name: s, years: '' }); });
      certsIn(listed(text)).forEach(function (id) { if (!out.certs.some(function (x) { return x.id === id; })) out.certs.push({ id: id, state: '' }); });
      text.split('\n').forEach(function (l) { var line = /^\W*(?:languages?|bilingual)\b[\s*:|]*(.*)$/i.exec(l.trim()); if (line) langs.forEach(function (n) { if (new RegExp('\\b' + n + '\\b', 'i').test(line[1]) && !out.languages.some(function (x) { return x.name === n; })) out.languages.push({ name: n, level: '' }); }); });
      if (!out.jobs.length) { out.jobs = (m.jobs || []).map(function (j) { return { company: j.company, title: j.title, current: !!j.current }; }); if (out.jobs.some(function (j) { return j.current; })) out.employed = 'yes'; }
    });
    // two ZIP codes are only a question when the town is the same; else the town decides
    if (found.zip && found.place) { var town = found.place[0].norm; if (found.place.length > 1) { found.place.forEach(function (p) { var z = found.zip.filter(function (x) { return x.value.at === p.norm; }); if (z.length === 1) p.value.zip = z[0].value.zip; }); found.zip = []; } else found.zip = found.zip.filter(function (x) { return x.value.at === town; }); }
    return out;
  }

  /** Whose resumes are these? [{ name, of: [their names] }], one for each name that stands on them (who, from account.html). A sample or one made for somebody else is then left out. */
  function people(list, same) { var all = []; (list || []).forEach(function (r) { if (!r.who) return; var p = all.filter(function (x) { return same(x.name, r.who); })[0]; if (p) p.of.push(r.name); else all.push({ name: r.who, of: [r.name] }); }); return all; }

  var draft = null;      // what was typed before "Skip for now", for this visit only
  function make(me, got, who, yesWords) {
    var f = { profile: Object.assign({}, me && me.profile), facts: Object.assign({}, me && me.facts), yes: me && me.yes || null, two: {}, note: {}, hint: '', skills: [], certs: [], languages: [], leaving: [], allCerts: false, noSkills: false };
    Object.keys(f.facts).forEach(function (k) { if (f.facts[k] === 'ask' && PRIVATE.indexOf(k) < 0) delete f.facts[k]; }); if (!(me && me.picked === true)) PRIVATE.forEach(function (k) { if (f.facts[k] === 'decline') delete f.facts[k]; });      // an older setup chose this for them
    Object.keys(got.found).forEach(function (key) {
      var list = got.found[key]; if (!list.length) return; var to = key === 'education' ? f.facts : f.profile, ids = Object.keys(list[0].value).filter(function (k) { return k !== 'at'; });
      if (ids.some(function (k) { return to[k]; })) return;      // they said so themselves: that stands
      ids.forEach(function (k) { to[k] = list[0].value[k]; }); if (list.length > 1) f.two[key] = list; else f.note[key] = list[0].from[0];
    });
    if (!f.profile.firstName && !f.profile.lastName) { if (got.halfName) f.hint = got.halfName; else { var p = String(who.name || '').trim().split(/\s+/); if (p.length === 2) { f.profile.firstName = p[0]; f.profile.lastName = p[1]; } } }
    if (!f.profile.email && who.email) f.profile.email = who.email;
    if (!f.facts.employed && got.employed) { f.facts.employed = got.employed; f.note.employed = 'your newest resume'; }
    var kept = f.facts; f.skills = Array.isArray(kept.skills) ? copy(kept.skills) : got.skills; f.noSkills = Array.isArray(kept.skills) && !kept.skills.length;
    f.certs = Array.isArray(kept.certs) ? copy(kept.certs) : got.certs; f.allCerts = Array.isArray(kept.certs); f.languages = Array.isArray(kept.languages) ? copy(kept.languages) : got.languages;
    var why = Array.isArray(kept.leaving) ? kept.leaving : []; f.leaving = got.jobs.filter(function (j) { return !j.current; }).map(function (j) { var w = why.filter(function (x) { return x.company === j.company && x.title === j.title; })[0]; return { company: j.company, title: j.title, reason: w ? w.reason : '' }; });
    why.forEach(function (w) { if (!f.leaving.some(function (x) { return x.company === w.company && x.title === w.title; })) f.leaving.push(copy(w)); });
    if (f.yes && f.yes.words !== yesWords) f.yes = null; return f;
  }
  function asks(f) { return D.SETUP.filter(function (q) { return setting(q.id) && !(q.after === 'workUS' && f.facts.workUS !== 'yes'); }); }
  function counts(q) { return q.asked >= OFTEN || ALWAYS.indexOf(q.id) >= 0 || !!q.after; }
  function answered(f, id) {
    if (id === 'skills') return f.noSkills || f.skills.some(function (s) { return s.years !== '' && s.years >= 0; }); if (id === 'certs') return f.allCerts;
    var v = f.facts[id]; return Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '';
  }
  // [{ key, name, done }]: what forms commonly ask. This is the bar
  function items(f) {
    var list = MUST.filter(function (k) { return !(f.profile.abroad && PLACE.test(k)); }).map(function (k) { var c = FIELDS.filter(function (x) { return x[0] === k; })[0], v = String(f.profile[k] || '').trim(); return { key: k, name: c[1], done: !!v && (k !== 'email' || goodEmail(v)) && (k !== 'phone' || goodPhone(v)) }; });
    list.push({ key: 'linkedin', name: 'LinkedIn', done: !!String(f.profile.linkedin || '').trim() }); asks(f).filter(counts).forEach(function (q) { list.push({ key: q.id, name: (SHORT[q.id] || setting(q.id).ask), done: answered(f, q.id) }); }); return list;
  }
  // what goes to the server: what stands on the screen at Approve. Where two resumes disagree that is the newest one's answer, marked as chosen, with the other beside it
  function result(me, f, yesWords, now) {
    var profile = {}, facts = {}; Object.keys(f.profile).forEach(function (k) { var v = String(f.profile[k] || '').trim(); if (v) profile[k] = v; });
    if (profile.abroad) { delete profile.state; delete profile.zip; delete profile.country; profile.abroad = true; }      // no state and no country is made up for them (assets/apply.js, person.js)
    Object.keys(f.facts).forEach(function (k) { var v = f.facts[k]; if (v !== '' && v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) facts[k] = v; });
    if (facts.workUS !== 'yes') delete facts.anyEmployer; if (!(facts.site || []).some(function (s) { return s !== 'remote'; })) delete facts.siteMiles; if (facts.avail) facts.avail = String(facts.avail).replace(/\s+/g, ' ').trim().slice(0, 200); if (!facts.avail) delete facts.avail;
    delete facts.skills; delete facts.certs; delete facts.languages; delete facts.leaving;
    var skills = f.skills.filter(function (s) { return s.years !== '' && s.years >= 0; }).map(function (s) { return { name: s.name, years: +s.years }; }); if (skills.length || f.noSkills) facts.skills = skills;
    if (f.allCerts) facts.certs = f.certs.map(function (c) { return c.state ? { id: c.id, state: c.state } : { id: c.id }; });
    var langs = f.languages.filter(function (l) { return l.level; }); if (langs.length && langs.length === f.languages.length) facts.languages = langs;
    var left = f.leaving.filter(function (l) { return String(l.reason || '').trim(); }); if (left.length) facts.leaving = left;
    facts.setup = 2;      // approved with these rules: what stood there was kept
    return Object.assign({}, me, { profile: profile, facts: facts, yes: f.yes ? { words: yesWords, at: f.yes.at || now } : null, picked: true, approved: now });
  }

  // ================================================================ the questions themselves, for this screen and for each row of My answers (assets/answers-page.js)
  // fields(f, body, touched) -> { question(q of SETUP), contact(), choices, tick, two }      f: what make() gave and what they change; body: where they stand; touched(): something changed
  function fields(f, body, touched) {
    // two resumes, two answers. One tap settles it
    function two(key, words, chosen) {
      if (!f.two[key]) return null; var box = el('div', 'su__two'), picks = el('div', 'su__picks'); box.dataset.two = key; add(box, el('p', '', 'Your resumes say different things. We use the newest one. Tap the other if it is right.'), picks);
      f.two[key].forEach(function (x) { var n = x.from.length - 1; add(picks, add(button('su__pick' + (x === f.two[key][0] ? ' is-on' : ''), null, function () { chosen(x.value); settle(key); }), el('b', '', words(x.value)), el('span', '', 'From ' + x.from[0] + (n ? ' and ' + n + ' more' : '')))); }); return box;
    }
    function settle(key) { if (!f.two[key]) return; delete f.two[key]; var b = body.querySelector('[data-two="' + key + '"]'), next = b && b.previousElementSibling && b.previousElementSibling.querySelector('input,select'); if (b) { var had = b.contains(document.activeElement); b.remove(); if (had && next) next.focus({ preventScroll: true }); } touched(); }

    function contact() {
      var grid = el('div', 'su__grid'), last = '', away = null;
      // outside the US there is no state and no 5-digit ZIP: both go away and nothing is put in their place
      function outside() { var on = !!f.profile.abroad; away.querySelector('input').checked = on; grid.querySelectorAll('[data-k=state],[data-k=zip]').forEach(function (w) { w.hidden = on; if (on) w.querySelector('input,select').value = ''; }); }
      function boxOf(key) { return two(key, function (v) { return key === 'name' ? v.firstName + ' ' + v.lastName : key === 'place' ? v.city + ', ' + v.state + (v.zip ? ' ' + v.zip : '') : v[key]; }, function (v) { if (key === 'place') { f.profile.zip = ''; delete f.profile.abroad; } Object.keys(v).forEach(function (k) { if (k !== 'at') f.profile[k] = v[k]; }); grid.querySelectorAll('[data-k]').forEach(function (w) { w.querySelector('input,select').value = f.profile[w.dataset.k] || ''; }); outside(); }); }
      function after(key) { var b = key && boxOf(key); if (b) { b.classList.add('su__wide'); grid.append(b); } }
      FIELDS.forEach(function (c) {
        if (last && last !== c[3]) after(last); last = c[3];
        var w = el('div', 'su__in'), l = el('label', '', c[1]), i = el(c[0] === 'state' ? 'select' : 'input'); w.dataset.k = c[0]; i.id = 'su-' + c[0]; l.htmlFor = i.id;
        if (c[0] === 'state') { i.append(new Option('Choose', '')); Object.keys(P.STATES).sort().forEach(function (s) { i.append(new Option(P.STATES[s], s)); }); } else { i.type = { email: 'email', phone: 'tel' }[c[0]] || 'text'; if (c[0] === 'zip') i.inputMode = 'numeric'; }
        i.autocomplete = c[2]; i.value = f.profile[c[0]] || ''; i.addEventListener(c[0] === 'state' ? 'change' : 'input', function () { f.profile[c[0]] = i.value.trim(); w.classList.remove('is-bad'); if (f.two[c[3]]) settle(c[3]); else touched(); });
        add(w, l, i, c[0] === 'firstName' && f.hint ? el('small', '', 'Your resume says ' + f.hint + '. Which part is the first name?') : c[4] ? el('small', '', c[4]) : null); grid.append(w);
        if (c[0] === 'zip') { away = tick('I live outside the US', !!f.profile.abroad, function (on) { if (on) { f.profile.abroad = true; f.profile.state = f.profile.zip = ''; settle('place'); settle('zip'); } else delete f.profile.abroad; outside(); touched(); }); away.classList.add('su__wide'); grid.append(away); outside(); }
      }); after(last); return grid;
    }

    function choices(id, q) {
      var keys = Object.keys(q.options), v = f.facts[id], r = el('div', 'ap__opts' + (keys.length === 2 && keys.map(function (k) { return q.options[k]; }).join('').length < 24 ? ' ap__opts--two' : ''));
      keys.forEach(function (k) { var l = el('label'), i = el('input'); i.type = q.many ? 'checkbox' : 'radio'; i.name = 'su-' + id; i.value = k; i.checked = q.many ? (v || []).indexOf(k) >= 0 : String(v) === k;
        i.addEventListener('change', function () { f.facts[id] = q.many ? [].filter.call(r.querySelectorAll('input'), function (z) { return z.checked; }).map(function (z) { return z.value; }) : ['start', 'travel', 'lift'].indexOf(id) >= 0 ? +k : k; if (f.two[id]) settle(id); if (id === 'workUS') employer(); if (id === 'site') { var far = body.querySelector('[data-k=site] .su__extra'); if (far) far.see(); } touched(); }); r.append(add(l, i, el('span', '', q.options[k]))); }); return r;
    }
    function pay() {
      var v = f.facts.pay || {}, row = el('div', 'su__pay'), a = el('input'), u = el('select'); a.type = 'text'; a.inputMode = 'decimal'; a.placeholder = '$'; a.value = v.amount || ''; a.setAttribute('aria-label', 'Amount in US dollars'); u.setAttribute('aria-label', 'Per hour or per year'); u.append(new Option('an hour', 'hour'), new Option('a year', 'year')); u.value = v.unit || 'hour';
      function set() { var m = parseFloat(a.value.replace(/[$,\s]/g, '')) * (/k\s*$/i.test(a.value) ? 1000 : 1); if (m > 0) f.facts.pay = { amount: m, unit: u.value }; else delete f.facts.pay; touched(); } a.addEventListener('input', set); u.addEventListener('change', set); return add(row, a, u);
    }
    function tick(words, on, set) { var l = el('label', 'su__tick'), i = el('input'); i.type = 'checkbox'; i.checked = on; i.addEventListener('change', function () { set(i.checked); }); return add(l, i, el('span', '', words)); }
    function remove(name, act) { var b = button('su__x', '\u00d7', act); b.setAttribute('aria-label', 'Take out ' + name); return b; }
    function adder(label, act) { var r = el('div', 'su__add'), i = el('input'); i.type = 'text'; i.setAttribute('aria-label', label); i.placeholder = label; function go() { var v = i.value.trim(); if (v) act(v); } i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); return add(r, i, button('jf-second', 'Add', go)); }
    function skills() {
      var box = el('div', 'su__list'), all = false; function draw(focus) {
        box.replaceChildren(); var many = f.skills.length > 8 && !all;
        (many ? f.skills.slice(0, 8) : f.skills).forEach(function (s) { var y = el('input'); y.type = 'text'; y.maxLength = 2; y.inputMode = 'numeric'; y.placeholder = 'Years'; y.value = s.years; y.setAttribute('aria-label', 'Years of ' + s.name); y.addEventListener('input', function () { s.years = !/^\d+$/.test(y.value.trim()) || !(+y.value >= 0 && +y.value <= 60) ? '' : +y.value; f.noSkills = false; touched(); }); add(box, add(el('div', 'su__item'), el('b', '', s.name.charAt(0).toUpperCase() + s.name.slice(1)), y, remove(s.name, function () { f.skills = f.skills.filter(function (x) { return x !== s; }); draw(true); touched(); }))); });
        if (many) box.append(button('jf-plain', 'Show all ' + f.skills.length + ' skills', function () { all = true; draw(true); }));
        box.append(adder('Another skill', function (v) { if (!f.skills.some(function (x) { return flat(x.name) === flat(v); })) f.skills.push({ name: v.slice(0, 60), years: '' }); f.noSkills = false; all = true; draw(); var y = box.querySelectorAll('.su__item input'); if (y.length) y[y.length - 1].focus(); touched(); }));
        if (!f.skills.length) box.append(tick('I have none to add', f.noSkills, function (v) { f.noSkills = v; touched(); })); if (focus) box.querySelector('input,button').focus({ preventScroll: true });
      } draw(); return box;
    }
    function certs() {
      var box = el('div', 'su__list'), word = ''; function draw(focus) {
        box.replaceChildren();
        f.certs.forEach(function (c) { var name = certName(c.id), s = el('select'); s.setAttribute('aria-label', 'State of ' + name); s.append(new Option('State', '')); Object.keys(P.STATES).sort().forEach(function (k) { s.append(new Option(k, k)); }); s.value = c.state || ''; s.addEventListener('change', function () { c.state = s.value; touched(); }); add(box, add(el('div', 'su__item'), el('b', '', name), s, remove(name, function () { f.certs = f.certs.filter(function (x) { return x !== c; }); f.allCerts = false; draw(true); touched(); }))); });
        box.append(adder('Another license or certificate', function (v) { var ids = certsIn(v); if (!ids.length) { word = 'We don\u2019t know \u201c' + v.slice(0, 60) + '\u201d yet. When a company asks about it, we ask you.'; } else { word = ''; ids.forEach(function (id) { f.certs.push({ id: id, state: '' }); }); f.allCerts = false; } draw(); box.querySelector('.su__add input').focus(); touched(); }));
        if (word) { var w = el('p', 'su__p', word); w.setAttribute('role', 'status'); box.append(w); }
        box.append(tick(f.certs.length ? 'These are all I have' : 'I have none', f.allCerts, function (v) { f.allCerts = v; touched(); })); if (focus) box.querySelector('input,select').focus({ preventScroll: true });
      } draw(); return box;
    }
    function languages(q) {
      var names = typeof D.LANGUAGES === 'string' ? D.LANGUAGES.split(' ') : D.LANGUAGES, box = el('div', 'su__list'), cap = function (n) { return n.charAt(0).toUpperCase() + n.slice(1); }; function draw() {
        box.replaceChildren(); f.languages.forEach(function (l) { var s = el('select'); s.setAttribute('aria-label', 'How well you speak ' + cap(l.name)); s.append(new Option('How well', '')); Object.keys(q.options).forEach(function (k) { s.append(new Option(q.options[k], k)); }); s.value = l.level || ''; s.addEventListener('change', function () { l.level = s.value; touched(); }); add(box, add(el('div', 'su__item'), el('b', '', cap(l.name)), s, remove(cap(l.name), function () { f.languages = f.languages.filter(function (x) { return x !== l; }); draw(); touched(); }))); });
        var more = el('select'); more.setAttribute('aria-label', 'Add a language'); more.append(new Option('Add a language', '')); names.forEach(function (n) { if (!f.languages.some(function (l) { return l.name === n; })) more.append(new Option(cap(n), n)); }); more.addEventListener('change', function () { if (more.value) { f.languages.push({ name: more.value, level: '' }); draw(); touched(); } }); add(box, add(el('div', 'su__add'), more));
      } draw(); return box;
    }
    function leaving() { var box = el('div', 'su__list'); if (!f.leaving.length) box.append(el('p', 'su__p', 'Your resumes show no earlier job.')); f.leaving.forEach(function (l) { var i = el('input'), n = [l.title, l.company].filter(Boolean).join(' at '); i.type = 'text'; i.maxLength = 200; i.value = l.reason; i.setAttribute('aria-label', 'Why you left: ' + n); i.addEventListener('input', function () { l.reason = i.value; touched(); }); add(box, add(el('div', 'su__item su__item--long'), el('b', '', n), i)); }); return box; }
    // on site is a yes with a distance, never a yes to everywhere
    function miles() {
      var w = el('div', 'su__in su__extra'), l = el('label', '', 'How far from home?'), s = el('select'); s.id = 'su-siteMiles'; l.htmlFor = s.id; s.append(new Option('Ask me each time', '')); [10, 25, 40, 60, 100].forEach(function (n) { s.append(new Option('Up to ' + n + ' miles', n)); }); s.value = f.facts.siteMiles || ''; s.addEventListener('change', function () { if (s.value) f.facts.siteMiles = +s.value; else delete f.facts.siteMiles; touched(); });
      w.see = function () { w.hidden = !(f.facts.site || []).some(function (x) { return x !== 'remote'; }); }; w.see(); return add(w, l, s, el('small', '', 'A place farther away, moving or travel is always asked.'));
    }
    function avail() {
      var w = el('div', 'su__in su__extra'), l = el('label', '', 'Your availability in your own words'), i = el('input'); i.type = 'text'; i.id = 'su-avail'; l.htmlFor = i.id; i.maxLength = 200; i.placeholder = 'Monday to Friday, any shift, from January 15'; i.value = f.facts.avail || ''; i.addEventListener('input', function () { f.facts.avail = i.value; touched(); });
      return add(w, l, i, el('small', '', 'Days, shifts and when you can start. Companies get exactly these words, and you see them before you send.'));
    }
    function names(id) { var i = el('input'); i.type = 'text'; i.value = (f.facts[id] || []).join(', '); i.placeholder = 'Company, another company'; i.setAttribute('aria-label', setting(id).ask); i.addEventListener('input', function () { f.facts[id] = i.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean); touched(); }); return i; }

    function question(q) {
      var s = setting(q.id), z = el('fieldset', 'ap__q'), hint = q.id === 'skills' ? 'Give the years for the ones you know. The rest we ask when it comes up.' : q.id === 'certs' ? 'List all of them. We answer No for the ones that are not here.' : q.id === 'anyEmployer' ? 'Some work permits are tied to one company.' : s.many ? 'Choose all that fit.' : s.hint; z.dataset.k = q.id;
      add(z, el('legend', '', s.ask), hint ? el('small', '', hint) : null, q.id === 'employed' && f.note.employed ? el('small', '', 'From ' + f.note.employed + '.') : null);
      z.append(s.pay ? pay() : s.years ? skills() : s.certs ? certs() : s.languages ? languages(s) : s.perJob ? leaving() : s.names ? names(q.id) : choices(q.id, s));
      var b = two(q.id, function (v) { return s.options[v[q.id]]; }, function (v) { f.facts[q.id] = v[q.id]; z.querySelectorAll('input[type=radio]').forEach(function (i) { i.checked = i.value === v[q.id]; }); }); if (b) z.append(b); if (q.id === 'site') z.append(miles()); if (q.id === 'shifts') z.append(avail()); return z;
    }
    function employer() { var z = body.querySelector('[data-k=anyEmployer]'), on = f.facts.workUS === 'yes'; var by = body.querySelector('[data-k=sponsor]'); if (on && !z && by) by.after(question(D.SETUP.filter(function (q) { return q.id === 'anyEmployer'; })[0])); else if (!on && z) { z.remove(); delete f.facts.anyEmployer; } }
    return { question: question, contact: contact, choices: choices, tick: tick, two: two };
  }

  // ================================================================ the screen
  function open(o) {
    if (document.querySelector('dialog.su')) return;
    var d = el('dialog', 'su'), top = el('div', 'su__top'), body = el('div', 'su__body'), foot = el('div', 'su__foot'), said = el('p', 'su__said'), f = null, saving = false, word = o.edit ? 'Save' : 'Approve and save', back = document.activeElement;
    var pct = el('p', 'su__pct', 'Reading your resumes'), bar = el('div', 'su__bar'), fill = el('i'), left = el('div', 'su__left'), close = button('su__x', '\u00d7', function () { leave(); });
    d.setAttribute('aria-labelledby', 'suTitle'); said.setAttribute('role', 'status'); close.setAttribute('aria-label', o.edit ? 'Close' : 'Close, without applying'); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', 'Answers ready'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100'); bar.setAttribute('aria-valuenow', '0');
    add(bar, fill); add(top, add(el('div', 'su__row'), pct, close), bar, left); add(d, top, body, foot); document.body.append(d);
    var h = el('h1', '', o.edit ? 'My answers' : o.again ? 'Finish your setup' : 'Set up Apply once'); h.id = 'suTitle'; h.tabIndex = -1;
    add(body, h, el('p', 'su__p', 'We are reading your saved resumes, so you don\u2019t have to type what is in them.'));
    d.addEventListener('cancel', function (e) { e.preventDefault(); leave(); }); root.addEventListener('hashchange', leave);
    d.showModal(); h.focus({ preventScroll: true });
    function leave() { if (saving) return; if (f && !o.edit) draft = f; gone(); }
    function gone() { root.removeEventListener('hashchange', leave); if (d.open) d.close(); d.remove(); if (back && back.isConnected) back.focus({ preventScroll: true }); }
    function skip() { if (saving) return; if (f) draft = f; gone(); o.next(); }

    function read() {
      var slow, late = new Promise(function (_, no) { slow = setTimeout(function () { no(new Error('slow')); }, 12000); });
      Promise.race([Promise.resolve().then(o.resumes), late]).then(function (list) { return { list: list || [] }; }, function () { return { list: [], failed: true }; }).then(function (r) { clearTimeout(slow); if (!d.isConnected) return; var all = o.pick && o.same ? people(r.list, o.same) : []; if (all.length > 1) return whose(all, r); ready(r); });
      function ready(r) { f = !o.edit && draft || make(o.me, collect(r.list), o.who || {}, o.yesWords); paint(r); }
      // asked once, for all of it: not the name, the email, the phone and the town one after the other
      function whose(all, r) {
        pct.textContent = 'One question first'; var box = el('div', 'su__who'); all.forEach(function (x) { var b = button('su__whob', '', function () { o.pick(x.name); ready(Object.assign({}, r, { list: r.list.filter(function (y) { return !y.who || o.same(y.who, x.name); }) })); h.focus({ preventScroll: true }); }); add(b, el('b', '', x.name === x.name.toUpperCase() ? x.name.toLowerCase().replace(/(^|[\s'\u2019-])\p{L}/gu, function (c) { return c.toUpperCase(); }) : x.name), el('small', '', x.of.slice(0, 2).join(', ') + (x.of.length > 2 ? ' and ' + (x.of.length - 2) + ' more' : ''))); box.append(b); });
        body.replaceChildren(h, el('p', 'su__p', 'Your saved resumes carry more than one name. Which one is you? We leave the others out.'), box); foot.replaceChildren();
      }
    }

    function count() {
      var all = items(f), open_ = all.filter(function (i) { return !i.done; }), p = Math.floor((all.length - open_.length) / all.length * 100);
      pct.textContent = p + '% of the common answers ready'; fill.style.width = p + '%'; bar.setAttribute('aria-valuenow', p); var was = left.querySelector('details'), wide = was && was.open;
      if (!open_.length) { left.replaceChildren(el('p', '', 'Everything companies commonly ask is here. A question of their own comes up while you apply.')); return; }
      var det = el('details'), ul = el('ul'); det.open = !!wide; add(det, el('summary', '', open_.length + ' left, each saves you a question: ' + open_.slice(0, 3).map(function (i) { return i.name; }).join(', ') + (open_.length > 3 ? ' and ' + (open_.length - 3) + ' more' : '')), ul);
      open_.forEach(function (i) { add(ul, add(el('li'), button('jf-plain', i.name, function () { det.open = false; jump(i.key); }))); }); left.replaceChildren(det);
    }
    function jump(key) { var z = body.querySelector('[data-k="' + key + '"]'); if (!z) return; z.scrollIntoView({ block: 'center', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); var i = z.querySelector('input:not([hidden]),select,button'); if (i) i.focus({ preventScroll: true }); }
    function touched() { said.textContent = ''; said.className = 'su__said'; count(); }

    function paint(r) {
      var some = r.list.some(function (x) { return String(x.text || '').trim(); }), list = asks(f), w = fields(f, body, touched), question = w.question, contact = w.contact, tick = w.tick, often = list.filter(counts), rare = list.filter(function (q) { return !counts(q); });
      body.replaceChildren(h, el('p', 'su__p', r.failed ? 'Your resumes did not load, so nothing is filled in from them. Try again, or fill it in here.'   : o.again ? 'You approved this before, but some answers were left out: where your resumes disagree, we kept neither. Now they are filled in. Look them over and approve once.' : some ? 'This is what your saved resumes say. Check it, answer the rest, and approve. After that, Apply uses it for every form.' : 'You have no saved resume with text yet, so this starts empty. Apply uses it for every form.'));
      if (r.failed) body.append(button('jf-second', 'Try again', function (b) { b.disabled = true; b.textContent = 'Reading'; draft = null; read(); }));
      add(body, el('h2', '', 'Contact'), contact(), el('h2', '', 'Work history')); often.filter(function (q) { return q.prefill; }).forEach(function (q) { body.append(question(q)); });
      add(body, el('h2', '', 'Only you know these'), el('p', 'su__p', 'We never guess them. What you leave out is asked when a company wants to know.')); often.filter(function (q) { return !q.prefill; }).forEach(function (q) { body.append(question(q)); });
      var more = el('details', 'su__more'); add(more, el('summary', '', 'Asked less often (' + rare.length + ')')); rare.forEach(function (q) { more.append(question(q)); }); body.append(more);
      var own = el('fieldset', 'ap__q'), now = PRIVATE.some(function (k) { return f.facts[k] === 'ask'; }) ? 'ask' : PRIVATE.some(function (k) { return f.facts[k] === 'decline'; }) ? 'decline' : '', row = el('div', 'ap__opts');
      [['', 'Leave it empty'], ['decline', 'I do not want to answer'], ['ask', 'Ask me each time']].forEach(function (c) { var l = el('label'), i = el('input'); i.type = 'radio'; i.name = 'su-own'; i.value = c[0]; i.checked = now === c[0]; i.addEventListener('change', function () { PRIVATE.forEach(function (k) { if (c[0]) f.facts[k] = c[0]; else delete f.facts[k]; }); touched(); }); row.append(add(l, i, el('span', '', c[1]))); });
      add(body, el('h2', '', 'Private questions'), add(own, el('legend', '', 'Race, gender, disability and veteran status'), el('small', '', 'Optional questions about you, and about accommodations for the interview, stay empty unless you choose an answer. You can answer them yourself for any job.'), row));
      if (o.yesWords) { var box = el('div', 'ck__agree'), words = el('p', 'ck__text', o.yesWords); words.id = 'suYes'; var t = tick('Yes, do this for me', !!f.yes, function (v) { f.yes = v ? { words: o.yesWords, at: Date.now() } : null; touched(); }); t.querySelector('input').setAttribute('aria-describedby', 'suYes'); add(body, el('h2', '', 'Standard boxes'), add(box, words, t), el('p', 'su__p', 'Leave it off and you tick them yourself each time.')); }
      body.append(el('p', 'su__p', 'It is kept for your applications only. Change or delete it any time under My answers.'));
      foot.replaceChildren(said, add(el('div', 'jf-acts'), button('submit-btn', word, approve), o.edit ? button('jf-second', 'Cancel', leave) : button('jf-second', 'Skip for now', skip))); count(); body.scrollTop = 0;
    }
    async function approve(b) {
      if (saving) return; var bad = ['email', 'phone'].filter(function (k) { var v = f.profile[k]; return v && !(k === 'email' ? goodEmail(v) : goodPhone(v)); });
      if (bad.length) { bad.forEach(function (k) { body.querySelector('[data-k=' + k + ']').classList.add('is-bad'); }); jump(bad[0]); said.className = 'su__said is-bad'; said.textContent = bad[0] === 'email' ? 'That email looks incomplete.' : 'That phone number looks incomplete.'; return; }
      // never empty in silence: said once, then it is their choice
      var none = ['email', 'phone'].filter(function (k) { return !String(f.profile[k] || '').trim(); }); if (none.length && !approve.told) { approve.told = true; jump(none[0]); said.className = 'su__said is-bad'; said.textContent = 'Your ' + none.join(' and ') + (none.length > 1 ? ' are' : ' is') + ' empty. Every company asks for ' + (none.length > 1 ? 'them' : 'it') + '. Fill ' + (none.length > 1 ? 'them' : 'it') + ' in, or press ' + word + ' again and we ask you later.'; return; }
      saving = true; b.disabled = true; b.textContent = 'Saving';
      try { await o.save(result(o.me, f, o.yesWords, Date.now())); } catch (e) { saving = false; b.disabled = false; b.textContent = word; said.className = 'su__said is-bad'; said.textContent = /signed-out/.test(e && e.message) ? 'You were signed out. Sign in again, then approve once more.' : 'Not saved. Check your connection and try again.'; return; }
      saving = false; draft = null; gone(); if (!o.edit) o.next();
    }
    read();
  }
  root.ATSApplySetupScreen = { people: people, open: open, collect: collect, make: make, items: items, result: result, certName: certName, fields: fields, asks: asks, counts: counts, answered: answered, setting: setting, SHORT: SHORT };
})(window);
