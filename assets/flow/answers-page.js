/* assets/answers-page.js (12-31): My answers (#answers), the first part of Settings: what we remember about the person for every company's form. One row for each answer, changed where it stands, saved by itself.
 *
 * var draw = ATSAnswersPage.make(h)    h = what assets/apply.js hands over: o (its own options: view, setup, best, resumes, text, who, say, calls), forSetup, readMe, paint, look, lookFirst, signedOut (words), PRIVATE,
 *   now: { get and set the values both work on, always the present ones: me, kept, form, meState, jobs, shown (set only), meAsk, allow, view, yesWords (read only) }
 * draw(top)   draws the page into #answersHost; top: it was just opened
 * WHAT is asked, the words, the choices and what counts as missing come from assets/apply-setup.js (items, fields) and extension/src-apply/apply/questions-data.js. "From your resume" stands only where a saved resume says exactly that.
 * It sends   atshack:answers   detail: { missing, all }: the number beside My answers.
 * The look: assets/glide-account.css (.an-...). */
(function (root) {
  'use strict';
  var GROUPS = [['Contact', ['name', 'email', 'phone', 'address', 'linkedin']], ['Work permit and start', ['workUS', 'sponsor', 'anyEmployer', 'status', 'age', 'start', 'shifts', 'hours', 'pay']],
    ['Experience, from your resume', ['work', 'education', 'skills', 'certs', 'languages', 'employed', 'leaving']], ['Getting there and checks', ['site', 'relocate', 'travel', 'transport', 'driver', 'stand', 'background', 'drugtest', 'crime', 'clearance', 'noncompete', 'contactBoss', 'sms', 'neverApply']], ['Private questions', ['own', 'yes']]];
  var LABEL = { name: 'Name', email: 'Email for applications', phone: 'Phone', address: 'Address', linkedin: 'LinkedIn', workUS: 'Allowed to work in the US', sponsor: 'Needs a visa sponsor', anyEmployer: 'For any employer', status: 'Status in the US', age: 'Age', start: 'Can start', shifts: 'Shifts', hours: 'Full-time or part-time', pay: 'Pay',
    work: 'Work history', education: 'Education', skills: 'Skills and years', certs: 'Licenses', languages: 'Languages', employed: 'Working now', leaving: 'Why you left', site: 'Where you work', relocate: 'Would move for a job', travel: 'Travel for work', transport: 'A way to get to work', driver: 'Driver\u2019s license', stand: 'Can stand a whole shift',
    background: 'Background check is OK', drugtest: 'Drug test is OK', crime: 'Criminal record', clearance: 'Security clearance', noncompete: 'Non-compete', contactBoss: 'May ask your present job', sms: 'Text messages are OK', neverApply: 'Never apply to', own: 'Race, gender, disability, veteran', yes: 'Standard boxes' };
  var OF = { name: ['firstName', 'lastName'], address: ['city', 'state', 'zip'] };      // one row for several things a form asks
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function flat(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function n(count, one, more) { return count + ' ' + (count === 1 ? one : more || one + 's'); }
  function calm() { return root.matchMedia('(prefers-reduced-motion:reduce)').matches; }
  function glides(node, change) { return root.ATSGlide ? ATSGlide.height(node, change) : change(); }

  var files = null;
  function load() {
    function part(at) { return new Promise(function (yes, no) { var x = document.createElement('script'); x.src = ATSFile(at); x.onload = yes; x.onerror = no; document.head.append(x); }); }
    // the look of the setup comes with it: who loads it first brings both, or Apply opens it bare later
    function look() { return document.querySelector('link[href*="apply-setup.css"]') ? null : new Promise(function (yes, no) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ATSFile('apply-setup.css'); l.onload = yes; l.onerror = no; document.head.append(l); }); }
    if (root.ATSApplySetupScreen && ATSApplySetupScreen.fields) return Promise.resolve();
    return files = files || Promise.all([part('/extension/src-apply/apply/questions-data.js'), part('/extension/src-apply/apply/person.js'), look()]).then(function () { return part('apply-setup.js'); }).catch(function (e) { files = null; throw e; });
  }

  function make(h_) {
    var o = h_.o, now = h_.now, host = document.getElementById('answersHost'), S = null, D = null, f = null, got = null, asked = null, openKey = '', timer = 0, due = '', busy = false, again = '';

    // everything the page needs, read anew each time it is opened: an application may have changed an answer meanwhile
    function read() {
      return asked = asked || Promise.all([load(), h_.readMe(), texts()]).then(function (a) { S = root.ATSApplySetupScreen; D = root.applyQuestionData; got = S.collect(a[2]); fresh(); }).finally(function () { asked = null; });
    }
    function texts() {
      var all = root.ATSApplySetup && ATSApplySetup.resumes ? ATSApplySetup.resumes() : Promise.all(o.resumes().slice(0, 5).map(function (r) { return Promise.resolve(o.text(r.id)).then(function (t) { return { name: r.name, at: '', text: t }; }); }));
      return Promise.race([Promise.resolve(all), new Promise(function (yes) { setTimeout(yes, 12000, []); })]).catch(function () { return []; });      // without them only "From your resume" is missing
    }
    function fresh() { f = S.make(now.me, got, o.who ? o.who() : {}, now.yesWords); }
    function ready() { return !!(now.me && (now.me.approved || now.me.picked)); }      // picked: they answered on the way to their first application (01-01)
    var said = null; if (o.skills) o.skills().then(function (s) { said = s; s.onChange(function () { if (now.view === 'answers' && f && !openKey) paint(); }); if (now.view === 'answers' && f && !openKey) paint(); }, function () {});      // assets/skills-said.js
    function tell() { if (!ready() || !now.me.approved || !S) return; var all = S.items(f), m = all.filter(function (i) { return !i.done; }).length; document.dispatchEvent(new CustomEvent('atshack:answers', { detail: { missing: m, all: all.length } })); }
    function peek() { if (root.ATSDashTabs && ATSDashTabs.name() === 'settings' && now.view !== 'answers' && !f) read().then(tell, function () {}); }
    document.addEventListener('atshack:tab', peek); setTimeout(peek);
    root.addEventListener('hashchange', function () { if (location.hash !== '#answers') flush(); }); root.addEventListener('pagehide', flush);

    function answers(top) {
      // apply.js opened it as a page over the dashboard: it is a part of Settings now
      host.dataset.on = '1'; document.documentElement.removeAttribute('data-view'); o.view.hidden = true; o.view.replaceChildren();
      if (top || !f || !S) { openKey = ''; if (!f) wait('Loading your answers.'); return read().then(function () { if (now.view === 'answers') paint(); }, function () { if (now.view === 'answers' && !f) wait('Your answers did not load.', true); }); }
      fresh(); paint();
    }
    function wait(words, bad) { host.replaceChildren(add(el('div', 'an-wait g-card', words), bad ? button('g-btn', 'Try again', function () { answers(true); }) : null)); }

    // ---------------------------------------------------------------- what stands in a row
    function done(key) { var ids = OF[key] || [key], all = S.items(f).filter(function (i) { return ids.indexOf(i.key) >= 0; }); return all.length ? all.every(function (i) { return i.done; }) : null; }      // null: nobody counts it
    function options(id, v) { var q = S.setting(id), l = [].concat(v).map(function (k) { return q.options[k]; }).filter(Boolean); return l.map(function (t, i) { return i ? t.charAt(0).toLowerCase() + t.slice(1) : t; }).join(', '); }
    var SEVEN = ['gender', 'race', 'veteran', 'disability', 'orientation', 'pronouns', 'trans'];      // each one on its own (01-01)
    function own() { var v = SEVEN.map(function (k) { return f.facts[k]; }).filter(Boolean); return !v.length ? '' : v.some(function (x) { return x !== 'decline' && x !== 'ask'; }) ? 'mine' : v.some(function (x) { return x === 'ask'; }) ? 'ask' : 'decline'; }
    function value(key) {
      var p = f.profile, F = f.facts, v = F[key];
      if (key === 'name') return [p.firstName, p.lastName].filter(Boolean).join(' '); if (key === 'email' || key === 'phone' || key === 'linkedin') return p[key] || '';
      if (key === 'address') return [p.street, p.city, [p.state, p.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') || (p.abroad ? 'Outside the US' : '');
      if (key === 'own') return { mine: 'Your own choices', ask: 'Ask me each time', decline: 'Prefer not to say', '': 'Left empty' }[own()]; if (key === 'yes') return f.yes ? 'We tick them for you' : 'You tick them each time';
      if (key === 'work') return got.jobs.length ? n(got.jobs.length, 'job') : '';
      if (key === 'skills') { var s = f.skills.filter(function (x) { return x.years !== '' && x.years >= 0; }).length; return s ? n(s, 'skill') : f.noSkills ? 'None' : ''; }
      if (key === 'certs') return f.certs.length ? f.certs.map(function (c) { return S.certName(c.id) + (c.state ? ', ' + c.state : ''); }).join(', ') : f.allCerts ? 'None' : '';
      if (key === 'languages') return f.languages.map(function (l) { return cap(l.name); }).join(', '); if (key === 'leaving') { var r = f.leaving.filter(function (l) { return String(l.reason || '').trim(); }).length; return r ? n(r, 'answer') : ''; }
      if (key === 'neverApply') return (v || []).join(', '); if (key === 'pay') return v ? '$' + Number(v.amount).toLocaleString('en-US') + (v.unit === 'hour' ? ' an hour' : ' a year') : '';
      if (v === undefined || v === null || v === '') return ''; var t = options(key, v); if (key === 'site' && F.siteMiles) t += ', up to ' + F.siteMiles + ' miles'; return t;
    }
    function small(key) {
      var p = f.profile, F = got.found, mine = value(key), same = false; if (!mine) return '';
      if (key === 'work') return got.jobs.slice(0, 3).map(function (j) { return String(j.title || '').split(/, | \| /)[0]; }).filter(Boolean).join(', ');
      if (key === 'skills') { var l = f.skills.filter(function (x) { return x.years !== '' && x.years >= 0; }); return l.slice(0, 3).map(function (x, i) { return (i ? x.name : cap(x.name)) + ' ' + n(+x.years, 'year'); }).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : ''); }
      if (key === 'shifts' && f.facts.avail) return f.facts.avail; if (key === 'own' && !own()) return 'You answer them yourself for a job that asks'; if (key === 'yes') return f.yes ? 'You agreed to these words' : '';
      function says(k, v) { return (F[k] || []).some(function (x) { return x.norm === v; }); }
      if (key === 'name') same = says('name', flat(mine)); if (key === 'email') same = says('email', flat(mine)); if (key === 'phone') same = says('phone', mine.replace(/\D/g, '').slice(-10)); if (key === 'linkedin') same = says('linkedin', flat(mine).replace(/^https?:\/\/(www\.)?/, ''));
      if (key === 'address') same = !p.street && says('place', flat(p.city + ',' + p.state)); if (key === 'education') same = says('education', f.facts.education); if (key === 'employed') same = !!got.employed && got.employed === f.facts.employed;
      if (key === 'certs') same = f.certs.length > 0 && f.certs.every(function (c) { return !c.state && got.certs.some(function (x) { return x.id === c.id; }); }); if (key === 'languages') same = f.languages.every(function (l) { return got.languages.some(function (x) { return x.name === l.name; }); });
      if (f.two[key === 'address' ? 'place' : key]) return 'Your resumes say different things. This is the newest'; return same ? 'From your resume' : 'You told us';
    }

    function row(key, name, kept) {
      var r = el('div', 'an-row'), b = button('', null, function () { toggle(r); }); r.dataset.r = key; b.setAttribute('aria-expanded', 'false'); add(b, el('span', 'an-k', name), add(el('span', 'an-v'), el('span', 'an-t'), el('small')), el('span', 'an-ed')); r.append(b); r.kept = kept; line(r); return r;
    }
    function line(r) {
      var key = r.dataset.r, k = r.kept, v = k ? k.answer : value(key), miss = !k && done(key) === false; r.classList.toggle('is-need', miss);
      r.querySelector('.an-t').textContent = v || (miss && (key === 'name' || key === 'address') ? 'Something is missing' : 'Not answered yet'); r.querySelector('small').textContent = k ? '' : small(key); r.querySelector('.an-ed').textContent = miss || !v ? 'Answer' : 'Change';
      if (miss && v) r.querySelector('small').textContent = 'Something is missing here';
    }
    function find(key) { return [].filter.call(host.querySelectorAll('.an-row'), function (r) { return r.dataset.r === key; })[0]; }

    // ---------------------------------------------------------------- one row open: the fields themselves
    function toggle(r, quiet) {
      var was = r.querySelector('.an-edit'); [].forEach.call(host.querySelectorAll('.an-edit'), function (x) { if (x !== was) shut(x.parentNode); }); if (was) return shut(r);
      flush(); openKey = r.dataset.r; var e = el('div', 'an-edit'), said = el('p', 'an-said'); said.setAttribute('role', 'status'); add(e, r.kept ? keptField(r) : fieldsOf(r), said); if (r.dataset.r === 'work') said.remove();
      glides(r, function () { r.append(e); r.classList.add('is-open'); r.firstChild.setAttribute('aria-expanded', 'true'); });
      var i = e.querySelector('input:not([type=radio]):not([type=checkbox]),select'); if (i && !quiet && !e.querySelector('.ap__opts')) i.focus({ preventScroll: true });
    }
    function shut(r) { flush(); if (openKey === r.dataset.r) openKey = ''; glides(r, function () { r.querySelector('.an-edit').remove(); r.classList.remove('is-open'); r.firstChild.setAttribute('aria-expanded', 'false'); }); }
    function field(label, key, type, more) {
      var l = el('label', more && more.wide ? 'is-wide' : '', label), i = el(type === 'state' ? 'select' : 'input'); if (type === 'state') { i.append(new Option('Choose', '')); Object.keys(root.applyPerson.STATES).sort().forEach(function (s) { i.append(new Option(root.applyPerson.STATES[s], s)); }); } else { i.type = type; if (key === 'zip') i.inputMode = 'numeric'; }
      i.autocomplete = { firstName: 'given-name', lastName: 'family-name', email: 'email', phone: 'tel', street: 'street-address', city: 'address-level2', state: 'address-level1', zip: 'postal-code', linkedin: 'url' }[key]; i.value = f.profile[key] || ''; l.append(i);
      i.addEventListener(type === 'state' ? 'change' : 'input', function () { f.profile[key] = i.value.trim(); if (key === 'state' && i.value) delete f.profile.abroad; (more.row === 'address' ? ['place', 'zip'] : [more.row]).forEach(function (k) { delete f.two[k]; }); touched(more.row); }); if (key === 'linkedin') i.addEventListener('change', function () { var a = root.ATSApplyKnown && root.ATSApplyKnown.link && root.ATSApplyKnown.link(i.value); if (a && a.url) { f.profile.linkedin = i.value = a.url; touched(more.row); } }); return l;
    }
    function fieldsOf(r) {
      var key = r.dataset.r, box, q, tell_ = function () { touched(key); };
      if (key === 'name') return add(el('div', 'an-grid'), field('First name', 'firstName', 'text', { row: key }), field('Last name', 'lastName', 'text', { row: key }));
      if (key === 'email' || key === 'phone' || key === 'linkedin') { box = el('div', 'an-one'); var one = field('', key, { email: 'email', phone: 'tel' }[key] || 'text', { row: key }); one.querySelector('input').setAttribute('aria-label', LABEL[key]); return add(box, one); }
      if (key === 'address') {
        box = add(el('div', 'an-grid'), field('Street address', 'street', 'text', { row: key, wide: true }), field('City', 'city', 'text', { row: key }), field('State', 'state', 'state', { row: key }), field('ZIP code', 'zip', 'text', { row: key }));
        var away = el('label', 'an-tick is-wide'), c = el('input'); c.type = 'checkbox'; c.checked = !!f.profile.abroad; add(away, c, el('span', '', 'I live outside the US')); var us = [box.children[2], box.children[3]]; function show() { us.forEach(function (l) { l.hidden = !!f.profile.abroad; l.style.display = f.profile.abroad ? 'none' : ''; }); } show();
        c.addEventListener('change', function () { if (c.checked) { f.profile.abroad = true; f.profile.state = f.profile.zip = ''; us.forEach(function (l) { l.lastChild.value = ''; }); } else delete f.profile.abroad; show(); touched(key); }); return add(box, away);
      }
      if (key === 'work') return add(el('p', 'an-text'), document.createTextNode('This comes from your newest resume. Change it there, and the next application uses it. '), Object.assign(el('a', 'st-inline', 'Open my resumes'), { href: '#resumes' }));
      box = el('div');
      if (key === 'own') return add(box, el('small', '', 'You never have to answer these. Forms get your choice, or \u201cPrefer not to say\u201d where they offer it. Never used to find or match jobs.'), root.ATSApplyKnown.privateBox(D.SETTINGS, f.facts, function () { touched(key); }, SEVEN, true));
      if (key === 'yes') { var t = el('label', 'an-tick'), i = el('input'), text = el('p', 'an-text', now.yesWords); text.id = 'meYes'; i.type = 'checkbox'; i.checked = !!f.yes; i.setAttribute('aria-describedby', 'meYes'); i.addEventListener('change', function () { f.yes = i.checked ? { words: now.yesWords, at: Date.now() } : null; touched(key); }); return add(box, text, add(t, i, el('span', '', 'Yes, do this for me')), el('small', '', 'Leave it off and we ask you each time.')); }
      q = D.SETUP.filter(function (x) { return x.id === key; })[0]; box.append(S.fields(f, box, tell_).question(q)); [].forEach.call(box.querySelectorAll('legend'), function (l) { l.id = 'an-' + key; }); return box;
    }
    function chips(label, list, at, set) { var g = el('div', 'ap__opts'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); list.forEach(function (c) { var l = el('label'), i = el('input'); i.type = 'radio'; i.name = 'an-own'; i.value = c[0]; i.checked = at === c[0]; i.addEventListener('change', function () { set(c[0]); }); g.append(add(l, i, el('span', '', c[1]))); }); return g; }
    function keptField(r) {
      var k = r.kept, box = el('div', 'an-one'), i = el(k.written ? 'textarea' : 'input'), del = button('st-link', 'Delete this answer', async function () { clearTimeout(timer); due = ''; del.disabled = true; try { if (k.written) await h_.written.drop(k.ask); else { await o.calls.forget(k.ask); now.kept.splice(now.kept.indexOf(k), 1); } openKey = ''; paint(); o.say('Deleted.'); } catch (e) { del.disabled = false; o.say('Not deleted. Check your connection and try again.', null, true); } });
      if (!k.written) i.type = 'text'; else i.rows = 4; i.maxLength = k.written ? 1500 : 500; i.value = k.answer; i.setAttribute('aria-label', k.ask); i.addEventListener('input', function () { r.typed = i.value.trim(); touched(r.dataset.r); }); del.setAttribute('aria-label', 'Delete the answer to: ' + k.ask);
      var list = k.options || []; if (list.length > 1 && list.indexOf(k.answer) >= 0 && list.join('').length < 400) { i = chips(k.ask, list.map(function (x) { return [x, x]; }), k.answer, function (v) { r.typed = v; touched(r.dataset.r); }); }      // they were given choices: the same ones here
      return add(box, i, del);
    }

    // ---------------------------------------------------------------- saving: a moment after the last change, one after the other. The row says how it went
    function say(key, cls, words, retry) { var r = find(key), s = r && r.querySelector('.an-said'); if (!s) { if (cls === 'is-err') o.say(words, null, true); return; } s.className = 'an-said ' + cls; s.textContent = words; if (retry) s.append(button('linky', 'Try again', function () { save(key); })); }
    function wrong(key) {
      var p = f.profile; if (key === 'email' && p.email && !/^\S+@\S+\.\S{2,}$/.test(p.email)) return 'That email looks incomplete.'; if (key === 'phone' && p.phone && p.phone.replace(/\D/g, '').length < 10) return 'That phone number looks incomplete.'; if (key === 'linkedin' && p.linkedin && root.ATSApplyKnown && root.ATSApplyKnown.link) { var l_ = root.ATSApplyKnown.link(p.linkedin); if (!l_.url) return l_.none ? 'Leave it empty if you have none.' : l_.why || 'The end of the link is missing, after /in/.'; p.linkedin = l_.url; }
      if (key === 'languages' && f.languages.some(function (l) { return !l.level; })) return 'Say how well for each language, then we save it.'; var r = find(key); return r && r.kept && r.typed === '' ? 'Type an answer, or delete it.' : '';
    }
    function touched(key) { var r = find(key); if (r && !r.kept) line(r); top(); due = key; clearTimeout(timer); say(key, '', ''); timer = setTimeout(function () { save(key); }, 600); }
    function flush() { if (due) save(due); }
    async function save(key) {
      clearTimeout(timer); due = ''; var bad = wrong(key); if (bad) return say(key, 'is-err', bad); if (busy) { again = key; return; } busy = true; say(key, 'is-busy', 'Saving'); var r = find(key), a;
      try {
        if (r && r.kept) { var next = Object.assign({}, r.kept, { answer: r.typed === undefined ? r.kept.answer : r.typed }); if (next.written) await h_.written.change(next.ask, next.answer); else { a = await o.calls.keep([next]); if (a && a.ok === false) throw new Error('server'); } r.kept.answer = next.answer; line(r); }
        else { var me = only(key); a = await o.calls.saveMe(me); if (!a.ok) throw new Error('server'); now.me = me; now.shown = ''; }
        say(key, '', 'Saved'); if (key === 'workUS') more();
      } catch (e) { say(key, 'is-err', /signed-out/.test(e.message) ? h_.signedOut : /server/.test(e.message) ? 'Not saved.' : 'Not saved. Check your connection.', true); }
      busy = false; if (again) { var x = again; again = ''; save(x); }
    }
    // Only what this row says goes to the server, on top of what is there now. What a resume fills in elsewhere on this page is shown, not decided for them
    function only(key) {
      var full = S.result(now.me, f, now.yesWords, Date.now()), next = Object.assign({}, now.me, { profile: Object.assign({}, now.me.profile), facts: Object.assign({}, now.me.facts) });
      function take(part, k) { if (full[part][k] === undefined) delete next[part][k]; else next[part][k] = full[part][k]; }
      if (key === 'yes') { next.yes = full.yes; return next; }
      if (key === 'own') { h_.PRIVATE.forEach(function (k) { take('facts', k); }); next.picked = true; return next; }
      var contact = { name: ['firstName', 'lastName'], email: ['email'], phone: ['phone'], linkedin: ['linkedin'], address: ['street', 'city', 'state', 'zip', 'abroad'] }[key];
      if (contact) contact.forEach(function (k) { take('profile', k); }); else [key].concat({ site: ['siteMiles'], shifts: ['avail'], workUS: ['anyEmployer'] }[key] || []).forEach(function (k) { take('facts', k); }); return next;
    }
    // "allowed to work" brings or takes the question about any employer
    function more() { var r = find('anyEmployer'), on = f.facts.workUS === 'yes'; if (on && !r) find('sponsor').after(row('anyEmployer', LABEL.anyEmployer)); else if (!on && r) r.remove(); top(); }

    // ---------------------------------------------------------------- the page
    function top() {
      var c = host.querySelector('.an-ready'); if (!c || !ready()) return; var all = S.items(f), left = all.filter(function (i) { return !i.done; }).length, ring = c.querySelector('.an-ring'), b = c.querySelector('.g-btn');
      ring.textContent = all.length - left + '/' + all.length; ring.style.setProperty('--p', (all.length - left) / all.length * 100); ring.setAttribute('aria-label', all.length - left + ' of ' + all.length + ' answers'); c.querySelector('h2').textContent = left ? n(left, 'answer') + ' missing' : 'Everything is filled in'; b.hidden = !left; tell();
    }
    // Start date, pay, address and work permit get old. After a time our server asks for them here, once, and never in the middle of an application. One tap for all that is as it was
    var KINDS = { start: ['When you can start', ['start']], pay: ['The pay you want', ['pay']], address: ['Where you live', ['address']], permit: ['Your work permit', ['workUS', 'sponsor', 'status']] };
    function stillRight() {
      var list = (now.still || []).filter(function (x) { return KINDS[x.id]; }); if (!list.length || !ready()) return null;
      var c = el('div', 'st-card g-card an-still'), dl = el('dl', 'ap__sent');
      list.forEach(function (x) { var k = KINDS[x.id], v = k[1].map(function (r) { return value(r) ? (k[1].length > 1 ? LABEL[r] + ': ' : '') + value(r) : ''; }).filter(Boolean).join(', '); dl.append(add(el('div'), el('dt', '', k[0]), el('dd', '', v || 'Not answered yet'))); });
      return add(c, el('h2', 'g-h2', 'Still right?'), el('p', '', 'You told us this a while ago, and companies get it from us.'), dl, add(el('div', 'gone__do'), button('g-btn g-btn--main', 'Yes, all still right', async function (b) { b.disabled = true; try { var a = await o.calls.still(list.map(function (x) { return x.id; })); if (!a.ok) throw 0; now.still = []; paint(); o.say('Thanks. We keep using these answers.'); } catch (e) { b.disabled = false; o.say('That was not saved. Check your connection and try again.', null, true); } }),
        button('g-btn', 'Change something', function () { var r = find(KINDS[list[0].id][1][0]); if (!r) return; if (!r.querySelector('.an-edit')) toggle(r, true); r.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); })));
    }
    function paint() {
      var out = [], card = el('div', 'an-ready g-card'), ring = el('div', 'an-ring'), y = root.scrollY, was = openKey; ring.setAttribute('role', 'img');
      if (!ready()) {
        add(card, add(el('div'), el('h2', 'g-h2', 'Set up your answers once'), el('p', '', 'We read your saved resumes, you check what we found, and every application uses it. We never guess an answer.')), button('g-btn g-btn--main', now.me ? 'Check and approve' : 'Set up your answers', function () { o.setup(h_.forSetup(o.best(), { edit: true })); })); card.insertBefore(el('span'), card.firstChild); card.firstChild.hidden = true; out.push(card);
      } else {
        add(card, ring, add(el('div'), el('h2', 'g-h2'), el('p', '', 'We use these answers to fill in every application. We never guess one. They are locked on our server, and you can delete them any time.')), button('g-btn g-btn--main', 'Answer now', function () { var r = host.querySelector('.an-row.is-need'); if (!r) return; if (!r.querySelector('.an-edit')) toggle(r, true); r.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }); var i = r.querySelector('.an-edit input,.an-edit select'); if (i) i.focus({ preventScroll: true }); })); out.push(card);
        var asks = S.asks(f).map(function (q) { return q.id; }), rare = [];
        GROUPS.forEach(function (g) {
          var rows = g[1].filter(function (k) { if (k === 'yes') return !!now.yesWords; if (k === 'work') return got.jobs.length > 0; if (S.SHORT[k] === undefined && !D.SETUP.some(function (q) { return q.id === k; })) return true; if (asks.indexOf(k) < 0) return false; if (done(k) === null && !value(k)) { rare.push(k); return false; } return true; });
          if (rows.length) out.push(rows.reduce(function (c, k) { c.append(row(k, LABEL[k])); return c; }, add(el('div', 'an-grp g-card'), el('h2', 'g-h2', g[0]))));
        }); var old_ = stillRight(); if (old_) out.splice(1, 0, old_);
        if (rare.length) { var box = el('div', 'an-grp an-more g-card'), inside = el('div'), b = button('', 'Asked less often (' + rare.length + ')', function () { var on = inside.hidden; glides(box, function () { inside.hidden = !on; }); b.setAttribute('aria-expanded', String(on)); }); b.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'); inside.hidden = rare.indexOf(was) < 0; b.setAttribute('aria-expanded', String(!inside.hidden)); rare.forEach(function (k) { inside.append(row(k, LABEL[k])); }); out.push(add(box, b, inside)); }
      }
      if (now.kept.length) out.push(now.kept.reduce(function (c, k, i) { c.append(row('kept' + i, k.ask, k)); return c; }, add(el('div', 'an-grp g-card'), el('h2', 'g-h2', 'Answers you gave before'))));
      if (said && said.all().length) out.push(add(el('div', 'an-grp an-did g-card'), el('h2', 'g-h2', 'What you have done'), el('p', 'an-did__w', 'From the Jobs page. A yes counts for every job that asks for it.'), said.all().reduce(function (u, x) { var b = button('st-link', 'Remove', function () { said.forget(x.label); o.say('Removed.'); paint(); }); b.setAttribute('aria-label', 'Remove ' + x.label); u.append(add(el('li'), add(el('span'), el('b', '', x.label), el('small', '', x.yes ? x.at || 'Yes' : 'No')), b)); return u; }, el('ul'))));
      if (now.allow && now.allow.all) out.push(add(el('div', 'st-card g-card'), el('h2', 'g-h2', 'Sending without asking you'), add(el('div', 'st-ln st-ln--stack'), add(el('div'), el('p', '', 'On for all your jobs since ' + new Date(now.allow.all).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '. Jobs with a question we cannot answer still wait for you.')), button('g-btn', 'Turn it off', off))));
      var wrote = h_.written && h_.written.list() || []; if (wrote.length) out.push(wrote.slice().reverse().reduce(function (c, w, i) { c.append(row('wrote' + i, w.ask, { ask: w.ask, answer: w.text, written: true })); return c; }, add(el('div', 'an-grp g-card'), el('h2', 'g-h2', 'Answers you wrote'), el('p', 'an-wrote', 'When a form asks the same again, we show it to you first. For a similar question we use what you said here. You see every answer before it goes.'))));
      if (now.me || now.kept.length) out.push(forget());
      host.replaceChildren.apply(host, out); top(); if (was) { var r = find(was); if (r) toggle(r, true); } root.scrollTo(0, y);
    }
    async function off(b) {
      b.disabled = true; try { var ran = now.jobs.filter(function (z) { return z.consent && /^(queued|working|sending)$/.test(z.state); }).map(function (z) { return z.id; }), a = await o.calls.unconsent(); if (!a.ok) throw 0; now.allow.all = null; var sure = await h_.lookFirst(ran); paint(); h_.look(); o.say(sure ? 'Off. We ask you before each Send, also for jobs still in the line.' : 'Off. Jobs that were on their way are stopped, and do not go out. Press Start again on each, and we ask you before we send it.'); } catch (e) { b.disabled = false; o.say('That was not saved. Check your connection and try again.', null, true); }
    }
    function forget() {
      var c = el('div', 'st-card g-card'), ln = el('div', 'st-ln st-ln--stack'), sure = el('div', 'gone'); sure.hidden = true; sure.id = 'meGone';
      var all = button('g-btn st-bad', 'Delete everything here', function () { glides(c, function () { sure.hidden = false; }); all.setAttribute('aria-expanded', 'true'); yes.focus(); }), yes = button('g-btn st-bad', 'Yes, delete', async function (b) { b.disabled = true; try { var rule_ = root.ATSReplyMail && root.ATSReplyMail.checked && root.ATSReplyMail.checked(), gone_ = await o.calls.dropMe(); if (h_.written && h_.written.clear) h_.written.clear(); now.me = null; now.kept = []; now.form = null; now.jobs = []; openKey = ''; due = ''; h_.paint(); fresh(); paint(); document.dispatchEvent(new CustomEvent('atshack:answers', { detail: { missing: 0, all: 0 } })); o.say('Deleted. Your applications here stay as they are.' + (gone_ && gone_.copies ? ' Resend, our mail service, still holds copies of your job emails until ' + new Date(gone_.copies).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '.' : '') + (rule_ || gone_ && gone_.copies ? ' Delete the rule in Gmail\u2019s filters too.' : '')); } catch (e) { b.disabled = false; o.say('Not deleted. Check your connection and try again.', null, true); } });
      all.setAttribute('aria-expanded', 'false'); all.setAttribute('aria-controls', 'meGone'); add(sure, el('p', '', 'Delete all your answers and applications on our server?'), el('small', '', 'Then we no longer know what was sent, so do not apply to those jobs again.'), add(el('div', 'gone__do'), yes, button('g-btn', 'Keep it', function () { glides(c, function () { sure.hidden = true; }); all.setAttribute('aria-expanded', 'false'); all.focus(); })));
      ln.style.border = 0; ln.style.padding = 0; return add(c, add(ln, add(el('div'), el('b', '', 'Delete my answers'), el('p', '', 'All of them, and what our server knows about your applications')), all), sure);
    }
    return answers;
  }
  root.ATSAnswersPage = { make: make };
})(window);
