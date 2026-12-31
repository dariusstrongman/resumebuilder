/* assets/answers-page.js (12-31): My answers (#answers): what we remember about the person for every company's form, to see, to change and to delete. Moved out of assets/apply.js as it was.
 *
 * var draw = ATSAnswersPage.make(h)    h = what assets/apply.js hands over: o (its own options: view, setup, best, text, say, calls), the parts it shares (bar, choice, facts, about, forSetup, readMe, paint, leave, look, lookFirst, gently), the lists CONTACT, STATES, PRIVATE,
 *   now: the values both work on, always the present ones: me, kept, form, meState, jobs, shown (set only), meAsk, allow, view, yesWords (read only) }
 * draw(top)   draws the page into o.view; top: it was just opened
 * The look: assets/apply.css, assets/job-feed.css. */
(function (root) {
  'use strict';
  var FACTS = [
    { id: 'workUS', ask: 'Are you allowed to work in the US?', options: { yes: 'Yes', no: 'No' } },
    { id: 'sponsor', ask: 'Do you need a company to sponsor a visa for you?', options: { never: 'No, not now and not later', later: 'Not now, but later', now: 'Yes, now' } },
    { id: 'age', ask: 'How old are you?', options: { under18: 'Under 18', '18to20': '18 to 20', '21plus': '21 or older' } },
    { id: 'start', ask: 'How soon can you start?', options: { 0: 'Right away', 7: 'In 1 week', 14: 'In 2 weeks', 30: 'In 30 days', 60: 'In 60 days' } },
    { id: 'pay', ask: 'What pay do you want?', pay: true },
    { id: 'shifts', ask: 'When can you work?', many: true, options: { days: 'Days', evenings: 'Evenings', nights: 'Nights', weekends: 'Weekends', holidays: 'Holidays', overtime: 'Overtime' } },
    { id: 'site', ask: 'Where do you want to work?', many: true, options: { onsite: 'At the workplace', hybrid: 'Part at home', remote: 'At home' } }
  ];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f, key) { var b = el('button', cls, words); b.type = 'button'; if (key) b.dataset.key = key; if (f) b.addEventListener('click', function () { f(b); }); return b; }

  function make(h_) {
    var o = h_.o, now = h_.now, bar = h_.bar, choice = h_.choice, facts = h_.facts, about = h_.about, forSetup = h_.forSetup, readMe = h_.readMe, paint = h_.paint, leave = h_.leave, look = h_.look, lookFirst = h_.lookFirst, gently = h_.gently, CONTACT = h_.CONTACT, STATES = h_.STATES, PRIVATE = h_.PRIVATE;
    function answers(top) {
      var ck = el('div', 'ck'), c = el('section', 'ck__card'), h = el('h1', '', 'My answers'); h.tabIndex = -1; ck.append(c); c.append(h);
      function put(foot) { o.view.dataset.key = ''; add(ck, foot); o.view.replaceChildren(bar('My answers'), ck); if (top) h.focus({ preventScroll: true }); }
      if (now.meState !== 'ok') { c.append(el('p', 'ck__facts', now.meState === 'bad' ? 'Your answers did not load.' : 'Loading your answers.')); if (now.meState === 'bad') c.append(button('jf-second', 'Try again', function () { now.meState = ''; answers(); })); put(); if (now.meState === '' || now.meState === 'wait') { (now.meAsk || readMe()).catch(function () {}).then(function () { if (now.view === 'answers') answers(top); }); } return; }
      if (o.setup) { c.append(el('p', 'ck__facts', 'We use these for every company\u2019s form.'), button('submit-btn ap-agree', now.me ? 'Change your setup answers' : 'Set up your answers', function () { o.setup(forSetup(o.best(), { edit: true })); })); rest(); return put(); }
      if (!now.form) {
        now.form = { profile: Object.assign({}, now.me && now.me.profile), facts: facts(), yes: now.me ? now.me.yes : null, dirty: false };
        c.append(el('p', 'ck__facts', 'Loading your answers.')); put(); var id = o.best(), f_ = now.form; Promise.resolve(id ? o.text(id) : '').catch(function () { return ''; }).then(function (t) { if (now.form !== f_) return; now.form.profile = Object.assign(about(t), now.form.profile); if (now.view === 'answers') answers(top); }); return;
      }
      var f = now.form; c.append(el('p', 'ck__facts', 'We use these for every company\u2019s form. What is empty gets asked when a company wants to know.'));
      var grid = el('div', 'ap-grid'); CONTACT.forEach(function (k) {
        var l = el('label', 'ap-in'), i = el(k[0] === 'state' ? 'select' : 'input'); l.dataset.need = k[0]; add(l, el('span', '', k[1]), i); if (k[0] === 'state') [''].concat(STATES).forEach(function (v) { var q = el('option', '', v || 'Choose'); q.value = v; i.append(q); }); else i.type = { email: 'email', phone: 'tel' }[k[0]] || 'text';
        if (k[0] === 'zip') i.inputMode = 'numeric'; i.autocomplete = k[2]; i.value = f.profile[k[0]] || ''; i.addEventListener(k[0] === 'state' ? 'change' : 'input', function () { f.profile[k[0]] = i.value.trim(); if (k[0] === 'state' && i.value) delete f.profile.abroad; l.classList.remove('is-open'); f.dirty = true; count(); }); grid.append(l);
      }); add(c, el('h2', '', 'Contact'), grid, el('h2', '', 'Work'));
      FACTS.forEach(function (q) {
        var s = el('fieldset', 'ap__q'), v = f.facts[q.id], set = function (z) { if (z === '' || z === null || Array.isArray(z) && !z.length) delete f.facts[q.id]; else f.facts[q.id] = z; s.classList.remove('is-open'); f.dirty = true; count(); }; add(s, el('legend', '', q.ask), q.many ? el('small', '', 'Choose all that fit.') : null);
        if (q.pay) { var row = el('div', 'ap-pay'), amount = el('input'), per = el('select'), said = function () { var m = parseFloat(amount.value.replace(/[$,\s]/g, '')); set(m > 0 ? { amount: m, unit: per.value } : null); }; amount.type = 'text'; amount.inputMode = 'decimal'; amount.placeholder = '$'; amount.setAttribute('aria-label', q.ask); per.setAttribute('aria-label', 'Per hour or per year'); [['hour', 'an hour'], ['year', 'a year']].forEach(function (u) { var z = el('option', '', u[1]); z.value = u[0]; per.append(z); }); amount.value = v ? '$' + Number(v.amount).toLocaleString('en-US') : ''; per.value = v ? v.unit : 'hour'; amount.addEventListener('input', said); per.addEventListener('change', said); s.append(add(row, amount, per)); }
        else s.append(choice('me' + q.id, q.options, q.many ? v || [] : v === undefined ? '' : String(v), set, q.many)); c.append(s);
      });
      var own = el('fieldset', 'ap__q'), now_ = PRIVATE.some(function (k) { return f.facts[k] === 'ask'; }) ? 'ask' : now.me && now.me.picked === true && PRIVATE.some(function (k) { return f.facts[k] === 'decline'; }) ? 'decline' : 'empty';
      add(own, el('legend', '', 'Race, gender, disability and veteran status'), el('small', '', 'Optional questions about you, and about accommodations for the interview, stay empty unless you choose an answer. You can answer them yourself for any job.'), choice('meown', { empty: 'Leave it empty', decline: 'I do not want to answer', ask: 'Ask me each time' }, now_, function (v) { PRIVATE.forEach(function (k) { if (v === 'empty') delete f.facts[k]; else f.facts[k] = v; }); f.dirty = true; count(); })); add(c, el('h2', '', 'Private questions'), own);
      if (now.yesWords) { var box = el('div', 'ck__agree'), text = el('p', 'ck__text', now.yesWords), l = el('label', 'ck__tick'), i = el('input'); text.id = 'meYes'; i.type = 'checkbox'; i.checked = !!f.yes; i.setAttribute('aria-describedby', 'meYes'); i.addEventListener('change', function () { f.yes = i.checked ? { words: now.yesWords, at: Date.now() } : null; f.dirty = true; count(); }); add(c, el('h2', '', 'Standard boxes'), add(box, text, add(l, i, el('span', '', 'Yes, do this for me'))), el('p', 'ck__empty', 'Leave it off and we ask you each time.')); }
      rest();
      function rest() {
      if (now.allow && now.allow.all) { var way = el('div', 'ap-allow'); c.append(el('h2', '', 'Sending without asking you'), add(way, el('p', '', 'On for all your jobs since ' + new Date(now.allow.all).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '. Jobs with a question we cannot answer still wait for you.'), button('jf-second', 'Turn it off', async function (b) { b.disabled = true; try { var ran = now.jobs.filter(function (z) { return z.consent && /^(queued|working|sending)$/.test(z.state); }).map(function (z) { return z.id; }), a = await o.calls.unconsent(); if (!a.ok) throw 0; now.allow.all = null; var sure = await lookFirst(ran); answers(); look(); o.say(sure ? 'Off. We ask you before each Send, also for jobs still in the line.' : 'Off. Jobs that were on their way are stopped, and do not go out. Press Start again on each, and we ask you before we send it.'); } catch (e) { b.disabled = false; o.say('That was not saved. Check your connection and try again.', null, true); } }))); }
      if (now.kept.length) { c.append(el('h2', '', 'Answers you kept')); now.kept.forEach(function (k, at) { var r = el('div', 'ap-kept'), del = button('jf-plain', 'Delete', async function () { del.disabled = true; try { await o.calls.forget(k.ask); now.kept.splice(at, 1); answers(); o.say('Deleted.'); } catch (e) { del.disabled = false; o.say('Not deleted. Check your connection and try again.', null, true); } }); del.setAttribute('aria-label', 'Delete the answer to: ' + k.ask); c.append(add(r, add(el('div'), el('span', '', k.ask), el('b', '', k.answer)), del)); }); }
      if (now.me || now.kept.length) { var sure = el('div', 'ck__sure'), all = button('jf-plain', 'Delete everything here', function () { sure.replaceChildren(el('b', '', 'Delete all your answers and applications on our server? Then we no longer know what was sent, so do not apply to those jobs again.'), button('jf-second', 'Yes, delete', async function (b) { b.disabled = true; try { await o.calls.dropMe(); now.me = null; now.kept = []; now.form = null; now.jobs = []; paint(); leave(); o.say('Deleted. Your applications here stay as they are.'); } catch (e) { b.disabled = false; o.say('Not deleted. Check your connection and try again.', null, true); } }), button('jf-plain', 'Keep it', function () { sure.replaceChildren(all); all.focus(); })); sure.querySelector('button').focus(); }); c.append(add(sure, all)); }
      }
      var foot = el('div', 'ck__foot'), said_ = el('p', 'ap__left'), save = button('submit-btn', 'Save', done, 'save'); said_.setAttribute('role', 'status');
      function open_() { return [].filter.call(c.querySelectorAll('[data-need=email],[data-need=phone]'), function (z) { var v = f.profile[z.dataset.need] || ''; return v && !(z.dataset.need === 'email' ? /^\S+@\S+\.\S{2,}$/.test(v) : v.replace(/\D/g, '').length >= 10); }); }
      function count() { var k = open_().length, t = k ? 'One answer looks incomplete' : f.dirty ? 'Not saved yet' : now.me ? 'Saved' : ''; if (said_.textContent !== t) said_.textContent = t; save.classList.toggle('is-off', !!k); }
      async function done() {
        var left = open_(); [].forEach.call(c.querySelectorAll('[data-need]'), function (z) { z.classList.toggle('is-open', left.indexOf(z) >= 0); }); if (left.length) { left[0].scrollIntoView({ block: 'center', behavior: gently() }); left[0].querySelector('input,select').focus({ preventScroll: true }); return; }
        save.disabled = true; save.textContent = 'Saving'; var next = Object.assign({}, now.me, { profile: f.profile, facts: f.facts, yes: f.yes });
        try { next.picked = true; var a = await o.calls.saveMe(next); if (!a.ok) throw new Error('server'); now.me = next; now.form = null; now.shown = ''; leave(); o.say('Your answers are saved.'); }
        catch (e) { save.disabled = false; save.textContent = 'Save'; o.say(/signed-out/.test(e.message) ? h_.signedOut : 'Not saved. Check your connection and try again.', null, true); }
      }
      add(foot, said_, add(el('div', 'jf-acts'), save, button('jf-second', 'Cancel', function () { now.form = null; leave(); }))); count(); put(foot);
    }
    return answers;
  }
  root.ATSAnswersPage = { make: make };
})(window);
