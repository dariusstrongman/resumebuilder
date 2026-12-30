/* assets/autopilot.js (12-30): the dashboard side of Autopilot. OFF: nothing loads this file until window.ATS_AUTOPILOT is set (see account.html).
 * The person chooses "You submit" (the default) or "Autopilot". The work, the rules and the personal answers live in the Chrome extension, on their computer
 * (extension/HANDOVER-DASHBOARD.md, messages auto.*); this page only asks how it stands and shows it truthfully:
 *   sent                     the company's page confirmed it. Only then a job moves to Applied
 *   confirm with employer    it is in, but the person must enter a code
 *   not confirmed            nobody knows. We never offer to send it again
 *   needs you, failed        nothing was sent
 * Today's questions: most forms ask something only the person knows. So the day's approved jobs are read first (auto.prepare), every open question is asked
 * once in one list (auto.questions), and then the run goes (auto.answer, auto.go). Answers go to the extension and nowhere else; nothing is stored here.
 * var auto = ATSAutopilot.mount({ choice, needs, store, tell(message, ms), packet(job, resumeId) -> Promise, nameOf(job), page: the extension's store address, say, fmtDate, onChange })
 * auto.on() may a job be sent by Autopilot now   auto.stateOf(id)   auto.send(application)   auto.look()   auto.showSent(id)
 * Every text from the extension or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var PLAN = { name: 'Pro Apply', price: '' };      // the one place for its name and price. Empty price: none is shown anywhere
  var KEEP = 'atsHowApply', WORDS = { waiting: 'Waiting to be sent', working: 'Being sent', sent: 'Sent', 'confirm with employer': 'Enter the code', 'not confirmed': 'Not confirmed', 'needs you': 'Needs you', failed: 'Not sent' }, YOURS = ['confirm with employer', 'needs you', 'not confirmed', 'failed'];
  var NO = { off: 'Autopilot is off. Switch it on in its settings first.', busy: 'Autopilot is busy with your last list. Try again when it is done.', permission: 'Send the first job on this site yourself. Chrome asks you once, and after that Autopilot may use it.', site: 'We can\u2019t fill in this company\u2019s form yet. Open it and send it yourself.', resume: 'This resume file could not be read. Pick another one.', 'person-only': 'On this site you always send it yourself. Choose You submit, and we fill it in for you.', duplicate: 'This one was already sent once, so we will not send it again.', questions: 'Some questions are still open.', nothing: 'No job is ready to go yet.', old: 'This list is older than a day. Approve the jobs again, so we read their forms fresh.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', function () { f(b); }); return b; }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function safe(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }

  function mount(o) {
    var mode = 'you', last = null, there = null, draft = {}, busy = {};
    try { if (localStorage.getItem(KEEP) === 'auto') mode = 'auto'; } catch (e) {}
    function name(id) { var j = o.store.get(id); return j ? o.nameOf(j) : ''; }
    function jobs() { return last && last.jobs || []; }
    function state(id) { return jobs().filter(function (x) { return x.id === id; })[0] || null; }

    // ================================================================ the choice
    function drawChoice() {
      var box = el('fieldset', 'ap'), had = o.choice.contains(document.activeElement) && document.activeElement.value; add(box, el('legend', '', 'How you apply'));
      [['you', 'You submit', 'You check every application and press the company\u2019s button yourself.'], ['auto', 'Autopilot', 'We send the applications you approve, one at a time, in a window you can watch. A new question, a signature or a sign-in waits for you.']].forEach(function (x) {
        var l = el('label', 'ap__pick'), i = el('input'); i.type = 'radio'; i.name = 'howApply'; i.value = x[0]; i.checked = mode === x[0];
        i.addEventListener('change', function () { mode = x[0]; try { localStorage.setItem(KEEP, mode); } catch (e) {} drawChoice(); if (o.onChange) o.onChange(); if (mode === 'auto') look(); }); box.append(add(l, i, add(el('span'), el('b', '', x[1]), el('small', '', x[2]))));
      });
      if (mode === 'auto') box.append(standing()); o.choice.replaceChildren(box); if (had) { var again = o.choice.querySelector('[value="' + had + '"]'); if (again) again.focus(); }
    }
    function standing() {
      var d = el('div', 'ap__now'), acts = el('div', 'jf-acts'), setup = function (words, cls) { return button(cls || 'jf-second', words, async function () { var a = await o.tell({ type: 'auto.open' }); if (!a || !a.ok) o.say('The settings did not open. Click the ATSHack button in Chrome.'); }); };
      if (there === null) return add(d, el('p', '', 'Looking for the Chrome extension'));
      if (!there) return add(d, el('b', '', 'Autopilot needs our Chrome extension'), el('p', '', 'It runs on a computer with Chrome open, never on a phone. Until then, you submit.'), o.page ? add(acts, out('jf-second', 'Get the extension', o.page)) : null);
      if (!last || !last.on) return add(d, el('b', '', 'Autopilot is off'), el('p', '', 'Set your job titles, places, lowest match, most a day, companies to skip and your own answers. They stay on this computer. ' + (PLAN.price ? 'It is part of ' + PLAN.name + ', ' + PLAN.price + '.' : '')), add(acts, setup('Set up Autopilot', 'submit-btn submit-btn--inline')));
      var count = {}; jobs().forEach(function (x) { count[x.state] = (count[x.state] || 0) + 1; });
      var line = [count.sent && count.sent + ' sent', (count.waiting || count.working) && ((count.waiting || 0) + (count.working || 0)) + ' waiting', YOURS.reduce(function (n, k) { return n + (count[k] || 0); }, 0) && YOURS.reduce(function (n, k) { return n + (count[k] || 0); }, 0) + ' for you'].filter(Boolean).join(', ');
      add(acts, setup('Settings'), count.waiting || count.working ? button('jf-second', 'Stop now', async function (b) { b.disabled = true; var a = await o.tell({ type: 'auto.stop' }, 4000); o.say(!a || !a.ok ? 'It did not stop from here. Close the Autopilot window in Chrome.' : a.finishing ? 'Stopped. One was already being sent and can\u2019t be called back.' : 'Stopped. Nothing more is sent.'); look(); }) : null);
      return add(d, el('b', '', 'Autopilot is on'), el('p', '', line || 'Nothing is waiting. Open a job and approve it.'), acts);
    }

    // ================================================================ Today's questions
    var asked = null, given = {}, keeps = {}, going = false, timer = 0;
    async function readQuestions() {
      clearTimeout(timer); if (!there) return; var a = await o.tell({ type: 'auto.questions' }, 3000); asked = a && a.ok && ((a.questions || []).length || a.reading || (a.jobs || []).length) ? a : null; drawQuestions();
      if (asked && asked.reading) timer = setTimeout(readQuestions, 2500);
    }
    function open() { return (asked.questions || []).filter(function (q) { return !String(given[q.key] || '').trim(); }); }
    function drawQuestions() {
      var box = o.questions; if (!box) return; box.hidden = !asked; if (!asked) { box.replaceChildren(); return; }
      if (going || (box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && box.dataset.keys === keys())) return progress();      // never under someone's typing
      box.dataset.keys = keys(); var list = asked.questions || [], n = (asked.jobs || []).length, f = el('form', 'ap__ask'); f.noValidate = true;
      add(f, el('h2', '', list.length ? 'Today\u2019s questions' : 'Today\u2019s jobs are ready'), el('p', 'ap__lead', asked.reading ? 'Reading ' + asked.reading + ' more ' + (asked.reading === 1 ? 'form' : 'forms') + '. You can start already.' : list.length ? list.length + (list.length === 1 ? ' question for ' : ' questions for ') + n + (n === 1 ? ' job' : ' jobs') + '. Each is asked once.' : 'No open questions for ' + n + (n === 1 ? ' job.' : ' jobs.')));
      list.slice(0, 200).forEach(function (q, i) { f.append(question(q, i)); });
      var alone = (asked.jobs || []).filter(function (j) { return j.state === 'needs you' && name1(j.id); }), later = (asked.jobs || []).filter(function (j) { return j.more && j.state !== 'needs you' && name1(j.id); });
      if (alone.length) f.append(el('p', 'ap__aside', 'You finish ' + (alone.length === 1 ? 'this one' : 'these') + ' yourself: ' + alone.map(function (j) { return name1(j.id) + (j.why ? ' (' + String(j.why).replace(/[.\s]+$/, '') + ')' : ''); }).join(', ') + '.'));
      if (later.length) f.append(el('p', 'ap__aside', 'May ask more on the way: ' + later.map(function (j) { return name1(j.id); }).join(', ') + '. Anything new waits for you.'));
      var foot = el('div', 'ap__foot'), said = el('p', 'ap__left'); said.setAttribute('role', 'status'); var send = el('button', 'submit-btn'); send.type = 'submit'; add(f, add(foot, said, add(el('div', 'jf-acts'), send, button('jf-plain', 'Not today', function () { o.say('Nothing was sent. The jobs stay in My jobs.'); asked = null; o.tell({ type: 'auto.stop' }); drawQuestions(); }))));
      f.addEventListener('submit', function (e) { e.preventDefault(); goNow(send); }); box.replaceChildren(f); progress();
    }
    function keys() { return (asked.questions || []).map(function (q) { return q.key; }).join('|'); }
    function ready() { var missing = {}; open().forEach(function (q) { (q.jobs || []).forEach(function (id) { missing[id] = 1; }); }); return (asked.jobs || []).filter(function (j) { return !missing[j.id] && (j.state === 'ready' || j.state === 'questions'); }).length; }
    function progress() {
      var said = o.questions.querySelector('.ap__left'), send = o.questions.querySelector('[type=submit]'), n = open().length, r = ready(); if (!said || going) return;
      said.textContent = n ? n + ' left. ' + (r ? r + (r === 1 ? ' job is' : ' jobs are') + ' ready now, the others wait for you.' : 'No job is ready yet.') : r ? 'All answered.' : 'These jobs need you on the company\u2019s own page.';
      send.disabled = !r; send.textContent = r ? 'Send ' + r + (r === 1 ? ' application' : ' applications') : 'Send';
    }
    function question(q, i) {
      var name = 'apq' + i, f = el('fieldset', 'ap__q'), names = (q.jobs || []).map(name1).filter(Boolean), pick = q.kind === 'yesno' ? ['Yes', 'No'] : q.kind === 'choice' ? (q.options || []).map(String) : null;
      add(f, el('legend', '', String(q.ask)), el('small', '', names.length > 2 ? names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more' : names.join(', ')));
      function set(v) { given[q.key] = v; progress(); }
      if (pick && pick.length <= 6) { var row = el('div', 'ap__opts'); pick.forEach(function (v) { var l = el('label'), r = el('input'); r.type = 'radio'; r.name = name; r.value = v; r.checked = given[q.key] === v; r.addEventListener('change', function () { set(v); }); row.append(add(l, r, el('span', '', v))); }); f.append(row); }
      else if (pick) { var s = el('select'); s.setAttribute('aria-label', String(q.ask)); [''].concat(pick).forEach(function (v) { var x = el('option', '', v || 'Choose'); x.value = v; s.append(x); }); s.value = given[q.key] || ''; s.addEventListener('change', function () { set(s.value); }); f.append(s); }
      else { var t = el(q.kind === 'long' ? 'textarea' : 'input'); if (q.kind === 'long') t.rows = 3; else t.type = 'text'; t.setAttribute('aria-label', String(q.ask)); t.maxLength = Math.min(5000, +q.max || 2000); t.value = given[q.key] || ''; t.autocomplete = 'off'; t.addEventListener('input', function () { set(t.value); }); f.append(t); }
      var k = el('label', 'ap__keep'), c = el('input'); c.type = 'checkbox'; c.checked = !!keeps[q.key]; c.addEventListener('change', function () { keeps[q.key] = c.checked; }); f.append(add(k, c, el('span', '', q.private ? 'Use this again. It stays on this computer' : 'Use this again')));
      return f;
    }
    function name1(id) { var j = o.store.get(id); return j ? j.company || o.nameOf(j) : ''; }
    async function goNow(send) {
      if (going || !ready()) return; going = true; send.disabled = true; send.textContent = 'Sending the answers'; var n = ready(), trouble = 'Nothing was sent. Your answers are still here, try again.';
      try {
        var list = (asked.questions || []).filter(function (q) { return String(given[q.key] || '').trim(); }).map(function (q) { return { key: q.key, answer: String(given[q.key]).trim(), keep: !!keeps[q.key] }; }), a = list.length ? await o.tell({ type: 'auto.answer', answers: list }, 6000) : { ok: true }, g = a && a.ok ? await o.tell({ type: 'auto.go', approvedAt: Date.now() }, 6000) : null;
        going = false; if (g && g.ok) { given = {}; keeps = {}; asked = null; drawQuestions(); o.say(n + (n === 1 ? ' application is' : ' applications are') + ' on the way, one at a time.'); return look(); }
        o.say(g && NO[g.reason] || trouble);
      } catch (e) { going = false; o.say(trouble); }
      progress();
    }

    // ================================================================ what waits for the person
    function drawNeeds() {
      var list = jobs().filter(function (x) { return YOURS.indexOf(x.state) >= 0 && o.store.get(x.id); }).sort(function (a, b) { return YOURS.indexOf(a.state) - YOURS.indexOf(b.state); });
      o.needs.hidden = !list.length; if (!list.length) { o.needs.replaceChildren(); return; }
      if (o.needs.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;     // never under someone's typing
      var ul = el('ul', 'ap__list'); list.forEach(function (x) { ul.append(item(x, o.store.get(x.id))); }); o.needs.replaceChildren(el('h2', '', 'Needs you'), ul);
    }
    function item(x, j) {
      var li = el('li', 'ap__item'), url = safe(j.url), acts = el('div', 'jf-acts'), mine = draft[x.id] = draft[x.id] || {}; li.dataset.job = x.id;
      add(li, el('b', '', o.nameOf(j)), el('span', 'ap__state ap__state--' + (x.state === 'confirm with employer' ? 'now' : 'wait'), WORDS[x.state]), x.why ? el('p', '', x.why) : null);
      if (x.state === 'confirm with employer') add(acts, url && out('submit-btn submit-btn--inline', 'Open the page', url), button('jf-second', 'I entered the code', function (b) { settle(b, x, true); }));
      else if (x.state === 'not confirmed') add(acts, button('jf-second', 'It went through', function (b) { settle(b, x, true); }), button('jf-second', 'It did not', function (b) { settle(b, x, false); }));
      else {
        var asks = (x.state === 'needs you' && x.asks || []).slice(0, 20);
        asks.forEach(function (q, i) { var f = el('div', 'jf-field'), l = el('label', '', String(q)), t = el('textarea'); t.id = 'ap' + x.id + i; l.htmlFor = t.id; t.rows = 2; t.maxLength = 2000; t.value = mine[q] || ''; t.addEventListener('input', function () { mine[q] = t.value; }); li.append(add(f, l, t)); });
        if (asks.length) add(acts, button('submit-btn submit-btn--inline', 'Send with my ' + (asks.length === 1 ? 'answer' : 'answers'), function (b) { again(b, x, j, asks); }));
        add(acts, url && out('jf-second', 'Do it myself', url));
      }
      li.append(acts); return li;
    }
    async function settle(b, x, yes) {
      b.disabled = true;
      try { if (yes) { var j = o.store.get(x.id); if (j && j.stage === 'saved') await o.store.save(x.id, { stage: 'applied' }); } done(x.id); o.say(yes ? 'Marked as applied.' : 'It stays in Saved. We will not send it again.'); drawNeeds(); if (o.onChange) o.onChange(); }
      catch (e) { b.disabled = false; o.say('Not saved. Try again.'); }
    }
    async function again(b, x, j, asks) {
      var given = asks.map(function (q) { return { ask: q, answer: String((draft[x.id] || {})[q] || '').trim() }; }), empty = given.findIndex(function (g) { return !g.answer; });
      if (empty >= 0) { document.getElementById('ap' + x.id + empty).focus(); return o.say('Answer every question first, or do it yourself.'); }
      if (busy[x.id]) return; busy[x.id] = true; b.disabled = true;
      try { var a = await o.packet({ id: x.id, url: j.url, title: j.title, company: j.company }, j.resumeId, { place: '', match: 0 }); a.answers = given; if (await send(a)) delete draft[x.id]; } catch (e) { o.say('That did not work. Your answers are still here.'); }
      busy[x.id] = false; b.disabled = false;
    }
    // "It went through" is kept here, so the same job does not come back in the list
    function settled() { try { return JSON.parse(localStorage.getItem('atsAutoDone') || '[]'); } catch (e) { return []; } }
    function done(id) { try { localStorage.setItem('atsAutoDone', JSON.stringify(settled().concat(id).slice(-300))); } catch (e) {} if (last) last.jobs = jobs().filter(function (x) { return x.id !== id; }); }

    // ================================================================ asking the extension
    async function look() {
      var hello = await o.tell({ type: 'apply.hello' }); there = !!(hello && hello.ok); var a = there ? await o.tell({ type: 'auto.status' }) : null, gone = settled();
      if (a && a.ok) { last = { on: !!a.on, jobs: (Array.isArray(a.jobs) ? a.jobs : []).filter(function (x) { return x && typeof x.id === 'string' && WORDS[x.state] && !(YOURS.indexOf(x.state) >= 0 && gone.indexOf(x.id) >= 0); }) }; } else if (!there) last = null;
      for (var i = 0; i < jobs().length; i++) { var x = jobs()[i], j = x.state === 'sent' && o.store.get(x.id); if (j && j.stage === 'saved') { try { await o.store.save(x.id, { stage: 'applied' }); } catch (e) {} } }
      drawChoice(); drawNeeds(); if (o.onChange) o.onChange(); if (last && last.on) readQuestions(); return last;
    }
    async function send(application) {
      application.approvedAt = Date.now(); application.answers = application.answers || [];
      if (!application.answers.length) { var p = await o.tell({ type: 'auto.prepare', applications: [application] }, 6000); if (p && p.ok) { o.say('Added to today. We read the form first and ask what is open in My jobs.'); look(); return true; } if (p && NO[p.reason]) { o.say(NO[p.reason]); return false; } }
      var a = await o.tell({ type: 'auto.start', applications: [application] }, 6000);
      if (a && a.ok) { o.say('Approved. Autopilot sends it next.'); look(); return true; }
      o.say(a && NO[a.reason] || 'Autopilot did not take this one. Open the application and send it yourself.'); return false;
    }
    // The extension's daily start opens this page by itself. The rules are the ones the person agreed to there, and the extension checks every job against them again.
    async function daily() {
      var p = await o.tell({ type: 'auto.pick' }, 3000); if (!p || !p.ok) return;
      var list = await o.day(p.rules || {}, Math.min(25, Math.max(0, +p.limit || 0))); if (!list.length) return o.say('No new jobs fit your rules today.');
      var a = await o.tell({ type: 'auto.prepare', applications: list }, 15000);      // read first: what is open is asked in one list
      if (a && a.ok) { o.say(list.length + (list.length === 1 ? ' job' : ' jobs') + ' picked for today. We read the forms first.'); return look(); }
      a = await o.tell({ type: 'auto.start', standing: true, limit: +p.limit, applications: list }, 15000);
      o.say(!a || !a.ok ? a && NO[a.reason] || 'Today\u2019s jobs were not started.' : a.step === 'approve' ? 'Today\u2019s list is ready. Look at it in the ATSHack window, then send it with one press.' : list.length + (list.length === 1 ? ' job goes' : ' jobs go') + ' out today, inside your rules.'); look();
    }
    async function showSent(id) {
      var a = await o.tell({ type: 'auto.sent', id: id }, 3000), s = a && a.ok && a.sent, d = el('dialog', 'ap__dlg'), h = el('h2', '', 'What we sent'), x = button('jf-second', 'Close', function () { d.close(); }); h.id = 'apSent'; d.setAttribute('aria-labelledby', h.id);
      add(d, add(el('header'), h, x), el('p', '', name(id)));
      if (!s) d.append(el('p', '', 'The details are kept on the computer that sent it. Open this page there to see them.'));
      else {
        var dl = el('dl', 'ap__sent'), put = function (k, v) { if (v) dl.append(add(el('div'), el('dt', '', k), el('dd', '', v))); }; put('Sent', s.at ? o.fmtDate(new Date(s.at)) : ''); put('Resume', s.resume); put('Cover letter', s.letter);
        (Array.isArray(s.answers) ? s.answers : []).forEach(function (q) { put(String(q.ask), q.private ? 'Kept in the extension' : String(q.answer || 'Left empty')); }); if (s.state && s.state !== 'sent') put('Status', WORDS[s.state] || ''); put('The company\u2019s page said', s.proof); d.append(dl);
      }
      d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal();
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && mode === 'auto') look(); });
    drawChoice(); drawNeeds(); look();
    return { on: function () { return mode === 'auto' && !!(there && last && last.on); }, mode: function () { return mode; }, look: look, send: send, showSent: showSent, daily: daily,
      stateOf: function (id) { var x = state(id); return x ? { state: x.state, words: WORDS[x.state], why: x.why || '' } : null; } };
  }
  root.ATSAutopilot = { mount: mount };
})(window);
