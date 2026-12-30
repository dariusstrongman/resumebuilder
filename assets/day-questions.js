/* assets/day-questions.js (12-30): "Today's questions", for Autopilot (assets/autopilot.js) and for the line of the day's 10 (assets/lineup.js).
 * Most forms ask something only the person knows. The extension reads the forms first (auto.prepare); every open question is asked here once, in one list
 * (auto.questions). The answers go to the extension (auto.answer) and nowhere else: nothing is stored here. Off with its two callers.
 * var q = ATSDayQuestions.mount({ host, tell, say, name(id), mine(id) is this job the caller's, go(ready) -> Promise of '' or what went wrong (true: the usual words),
 *   stop() "not today" was pressed, no: its words, send(ready) the button's words, left(open, ready) the line above it, alone(n) words before the jobs only the person can finish,
 *   self(jobs) a line about jobs that need nobody, or '', partly: may go on with open questions })   q.read() ask the extension and draw
 *   q.any() is there a question, or a form still being read
 * Every text from the extension or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', function () { f(b); }); return b; }

  function mount(o) {
    var asked = null, given = {}, keeps = {}, going = false, timer = 0;
    async function readQuestions() {
      clearTimeout(timer); var a = await o.tell({ type: 'auto.questions' }, 3000), mine = {};
      if (a && a.ok) {        // only the jobs of the one who asks: Autopilot's or the line's
        a = { reading: a.reading, jobs: (a.jobs || []).filter(function (j) { return j && o.mine(j.id) && (mine[j.id] = 1); }), questions: (a.questions || []).map(function (x) { return Object.assign({}, x, { jobs: (x.jobs || []).filter(function (id) { return mine[id]; }) }); }).filter(function (x) { return x.jobs.length; }) };
        if (!a.jobs.length) a.reading = 0;
      }
      asked = a && a.jobs && a.jobs.length ? a : null; drawQuestions();
      if (asked && asked.reading) timer = setTimeout(readQuestions, 2500);
    }
    function open() { return (asked.questions || []).filter(function (q) { return !String(given[q.key] || '').trim(); }); }
    function drawQuestions() {
      var box = o.host; box.hidden = !asked; if (!asked) { box.replaceChildren(); return; }
      if (going || (box.contains(document.activeElement) && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && box.dataset.keys === keys())) return progress();      // never under someone's typing
      box.dataset.keys = keys(); var list = asked.questions || [], n = (asked.jobs || []).length, f = el('form', 'ap__ask'); f.noValidate = true;
      add(f, el('h2', '', list.length ? 'Today\u2019s questions' : 'Today\u2019s jobs are ready'), el('p', 'ap__lead', asked.reading ? 'Reading ' + asked.reading + ' more ' + (asked.reading === 1 ? 'form' : 'forms') + '. You can start already.' : list.length ? list.length + (list.length === 1 ? ' question for ' : ' questions for ') + n + (n === 1 ? ' job' : ' jobs') + '. Each is asked once.' : 'No open questions for ' + n + (n === 1 ? ' job.' : ' jobs.')));
      list.slice(0, 200).forEach(function (q, i) { f.append(question(q, i)); });
      var alone = (asked.jobs || []).filter(function (j) { return j.state === 'needs you' && o.name(j.id); }), later = (asked.jobs || []).filter(function (j) { return j.more && j.state !== 'needs you' && o.name(j.id); });
      if (alone.length) f.append(el('p', 'ap__aside', o.alone(alone.length) + alone.map(function (j) { return o.name(j.id) + (j.why ? ' (' + String(j.why).replace(/[.\s]+$/, '') + ')' : ''); }).join(', ') + '.'));
      var self = o.self && o.self(asked.jobs || []); if (self) f.append(el('p', 'ap__aside', self));
      if (later.length) f.append(el('p', 'ap__aside', 'May ask more on the way: ' + later.map(function (j) { return o.name(j.id); }).join(', ') + '. Anything new waits for you.'));
      var foot = el('div', 'ap__foot'), said = el('p', 'ap__left'); said.setAttribute('role', 'status'); var send = el('button', 'submit-btn'); send.type = 'submit'; add(f, add(foot, said, add(el('div', 'jf-acts'), send, button('jf-plain', o.no, function () { asked = null; drawQuestions(); o.stop(); }))));
      f.addEventListener('submit', function (e) { e.preventDefault(); goNow(send); }); box.replaceChildren(f); progress();
    }
    function keys() { return (asked.questions || []).map(function (q) { return q.key; }).join('|'); }
    function ready() { var missing = {}; open().forEach(function (q) { (q.jobs || []).forEach(function (id) { missing[id] = 1; }); }); return (asked.jobs || []).filter(function (j) { return !missing[j.id] && (j.state === 'ready' || j.state === 'questions'); }).length; }
    function progress() {
      var said = o.host.querySelector('.ap__left'), send = o.host.querySelector('[type=submit]'), n = open().length, r = ready(); if (!said || going) return;
      said.textContent = o.left(n, r); send.disabled = !r && !o.partly; send.textContent = o.send(r);
    }
    function question(q, i) {
      var name = 'apq' + i, f = el('fieldset', 'ap__q'), names = (q.jobs || []).map(o.name).filter(Boolean), pick = q.kind === 'yesno' ? ['Yes', 'No'] : q.kind === 'choice' ? (q.options || []).map(String) : null;
      add(f, el('legend', '', String(q.ask)), el('small', '', names.length > 2 ? names.slice(0, 2).join(', ') + ' and ' + (names.length - 2) + ' more' : names.join(', ')));
      function set(v) { given[q.key] = v; progress(); }
      if (pick && pick.length <= 6) { var row = el('div', 'ap__opts'); pick.forEach(function (v) { var l = el('label'), r = el('input'); r.type = 'radio'; r.name = name; r.value = v; r.checked = given[q.key] === v; r.addEventListener('change', function () { set(v); }); row.append(add(l, r, el('span', '', v))); }); f.append(row); }
      else if (pick) { var s = el('select'); s.setAttribute('aria-label', String(q.ask)); [''].concat(pick).forEach(function (v) { var x = el('option', '', v || 'Choose'); x.value = v; s.append(x); }); s.value = given[q.key] || ''; s.addEventListener('change', function () { set(s.value); }); f.append(s); }
      else { var t = el(q.kind === 'long' ? 'textarea' : 'input'); if (q.kind === 'long') t.rows = 3; else t.type = 'text'; t.setAttribute('aria-label', String(q.ask)); t.maxLength = Math.min(5000, +q.max || 2000); t.value = given[q.key] || ''; t.autocomplete = 'off'; t.addEventListener('input', function () { set(t.value); }); f.append(t); }
      var k = el('label', 'ap__keep'), c = el('input'); c.type = 'checkbox'; c.checked = !!keeps[q.key]; c.addEventListener('change', function () { keeps[q.key] = c.checked; }); f.append(add(k, c, el('span', '', q.private ? 'Use this again. It stays on this computer' : 'Use this again')));
      return f;
    }
    async function goNow(send) {
      if (going || (!ready() && !o.partly)) return; going = true; send.disabled = true; send.textContent = 'Sending the answers'; var n = ready(), trouble = 'Nothing was sent. Your answers are still here, try again.';
      try {
        var list = (asked.questions || []).filter(function (q) { return String(given[q.key] || '').trim(); }).map(function (q) { return { key: q.key, answer: String(given[q.key]).trim(), keep: !!keeps[q.key] }; }), a = list.length ? await o.tell({ type: 'auto.answer', answers: list }, 6000) : { ok: true }, no = a && a.ok ? await o.go(n) : trouble;
        going = false; if (!no) { given = {}; keeps = {}; asked = null; drawQuestions(); return; }
        o.say(no === true ? trouble : no);
      } catch (e) { going = false; o.say(trouble); }
      progress();
    }
    return { read: readQuestions, any: function () { return !!asked && !!(asked.reading || (asked.questions || []).length); } };
  }
  root.ATSDayQuestions = { mount: mount };
})(window);
