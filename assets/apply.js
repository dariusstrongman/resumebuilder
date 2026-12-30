/* assets/apply.js (12-30): applying from the dashboard. OFF: nothing loads this file until window.ATS_APPLY holds the address of our apply server (see account.html). Pro.
 * The person picks jobs. Our server opens each application and fills it in; it never sends one by itself in "You check each one". The check is one job at a time:
 * what goes out, what is still open, what they agree to in the company's own words, and Send. The next job is there at once.
 * What the server says is shown as it is: "Sent" only with the company's own confirmation, "Not confirmed" is never sent again, and "Needs you" says why.
 * Answers live in this page's memory and on the way to the server, nowhere else.
 * var apply = ATSApply.mount({ card: element, view: element (the check, over the dashboard like the editor), feed: { choices(limit, towns), make(choice) }, store: the person's jobs,
 *   facts() the person's own settings, call(method, path, body) -> { status, body } | throws, nameOf(job), say, paper(node, { pdf, label }) })
 *   apply.takes(job) can we fill it in   apply.add([application]) -> Promise of ''  or what went wrong   apply.stateOf(id) -> words or ''   apply.look()
 * Every text from the server or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var MOST = 10, EVERY = 5000, html = document.documentElement;
  var WORDS = { queued: 'Getting ready', working: 'Getting ready', check: 'Ready to check', sending: 'Sending', sent: 'Sent', 'confirm with employer': 'Enter the employer\u2019s code', 'not confirmed': 'Not confirmed', 'needs you': 'Needs you on the page', failed: 'Could not send' };
  var YOURS = ['confirm with employer', 'needs you', 'not confirmed', 'failed'], MOVING = ['queued', 'working', 'sending'];
  var MODES = [['review', 'You check each one', 'We fill it in, you read it and press Send.'], ['hybrid', 'Strong matches go by themselves', 'Only when nothing is left to answer. The rest waits for your check.'], ['auto', 'Everything goes by itself', 'Only when nothing is left to answer.']], OPEN = ['review'];
  var NO = { link: 'You were signed out. Sign in again, then try once more.', limit: 'That is the most for today. More tomorrow.', 'company-limit': 'Two applications to one company in 30 days is the most.', duplicate: 'You already applied to this job.', site: 'We can\u2019t fill in this company\u2019s form. Open the application yourself.', changed: 'The company\u2019s form changed. Look at it once more.' };
  // an answer from before stands there again, marked, only when the question can't have another answer at another company
  var HERE = /\b(here|us|our|we|this (company|position|role|job|employer|location|store|facility)|company|why|salary|pay|wage|rate|start|commut|locat|relocat|travel|shift|schedule|hours)\b/i;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', function () { f(b); }); return b; }
  function safe(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }
  function out(cls, words, url) { var a = el('a', cls, words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
  function n(count, one, more) { return count + ' ' + (count === 1 ? one : more || one + 's'); }

  function mount(o) {
    var jobs = [], sites = null, view = 'home', choices = [], left = {}, towns = false, busy = {}, timer = 0, trouble = '', shown = '', given = {}, drafts = {}, line = [], aside = {}, total = 0, now = '', y = 0, came = false, mode = 'review', back = {};
    function card(id) { return jobs.filter(function (x) { return x.id === id; })[0] || null; }
    function by(states) { return jobs.filter(function (x) { return states.indexOf(x.state) >= 0; }); }
    function ready() { return jobs.filter(function (x) { return x.state === 'check' && !busy[x.id]; }); }
    function row(id) { return o.store.get(id); }
    function name(x) { return [x.title, x.company].filter(Boolean).join(' at '); }
    function today(x) { return x.at && new Date(x.at).toDateString() === new Date().toDateString(); }

    // ================================================================ asking the server
    async function call(method, path, body) { var r = await o.call(method, path, body); if (r.status === 401) { var e = new Error('signed-out'); throw e; } return r.body || {}; }
    async function look() {
      clearTimeout(timer);
      try {
        var a = await call('GET', 'jobs'), was = jobs; jobs = (Array.isArray(a.jobs) ? a.jobs : []).filter(function (x) { return x && typeof x.id === 'string' && WORDS[x.state]; }); if (Array.isArray(a.sites)) sites = a.sites; trouble = '';
        jobs.forEach(function (x) { if (busy[x.id] && x.state !== 'check') delete busy[x.id]; });
        for (var i = 0; i < jobs.length; i++) { var j = jobs[i].state === 'sent' && row(jobs[i].id); if (j && j.stage === 'saved') { try { await o.store.save(j.id, { stage: 'applied' }); } catch (e) {} } }
        if (o.onChange && JSON.stringify(was.map(function (x) { return x.id + x.state; })) !== JSON.stringify(jobs.map(function (x) { return x.id + x.state; }))) o.onChange();
      } catch (e) { trouble = root.ATSFriendlyError(e, 'applications'); }
      draw(); if (html.getAttribute('data-view') === 'check') refresh();
      if (!document.hidden && (by(MOVING).length || Object.keys(busy).length)) timer = setTimeout(look, EVERY);
    }
    async function hand(applications) {        // from the job page or from the picks: '' or what went wrong
      var a; try { a = await call('POST', 'jobs', { facts: o.facts ? o.facts() : {}, applications: applications }); } catch (e) { return root.ATSFriendlyError(e, 'save'); }
      var no = (Array.isArray(a.refused) ? a.refused : []).map(function (r) { var x = applications.filter(function (z) { return z.id === r.id; })[0]; return x && [x, r.reason]; }).filter(Boolean); await look();
      if (!no.length) return a.ok ? '' : NO[a.reason] || 'That did not work. Nothing was sent.';
      if (applications.length === 1) return NO[no[0][1]] || 'We can\u2019t take this one. Open the application yourself.';
      return 'Left out: ' + no.map(function (x) { return (x[0].company || x[0].title) + (NO[x[1]] ? ' (' + NO[x[1]].replace(/\..*$/, '').replace(/^(You|We)\b/, function (w) { return w.toLowerCase(); }) + ')' : ''); }).join(', ') + '. They are in My jobs.';
    }
    function dress(a, x) { return Object.assign(a, { show: { place: String(x.place || '').slice(0, 100), pay: String(x.pay || '').slice(0, 100) }, approvedAt: Date.now(), mode: mode, strong: !!x.strong }); }

    // ================================================================ the card over the list
    function head(title, words) { return [el('h2', '', title), words ? el('p', 'ln__lead', words) : null]; }
    function draw() {
      var c = o.card, had = c.contains(document.activeElement) && document.activeElement.dataset.key, d = el('section', 'ln ap-card'); d.setAttribute('aria-label', 'Your applications');
      if (view === 'pick') pick(d); else if (view === 'reading') add.apply(null, [d].concat(head('Picking your best jobs', 'This takes a few seconds.'))); else if (view === 'making') add.apply(null, [d].concat(head('Handing them over', 'We start with the first one in a moment.'))); else home(d);
      var key = view + d.innerHTML; if (key === shown && c.firstChild && view !== 'pick') return; shown = key; c.replaceChildren(d); if (had) { var again = c.querySelector('[data-key="' + had + '"]'); if (again) again.focus(); }
    }
    function home(d) {
      var r = ready(), moving = by(['queued', 'working']).length, sending = by(['sending']).length + Object.keys(busy).length, sent = by(['sent']).filter(today).length, yours = by(YOURS).filter(function (x) { return !back[x.id]; });
      var facts = [moving && n(moving, 'application') + ' getting ready', sending && sending + ' being sent', sent && sent + ' sent today'].filter(Boolean).join(' \u00b7 '), texts = el('div'), acts = el('div', 'jf-acts'), go, more;
      d.classList.add('ln--row');
      if (trouble) add(texts, el('h2', '', 'Your applications did not load'), el('p', 'ln__lead', trouble)); else if (!jobs.length) add.apply(null, [texts].concat(head('Apply from here', 'Pick jobs and we fill in the applications. You check each one and press Send.')));
      else add.apply(null, [texts].concat(head(r.length ? n(r.length, 'application') + ' ready to check' : moving || sending ? 'We are working on it' : 'Nothing waits for you', facts || (r.length ? 'Nothing goes out before you press Send.' : 'Pick more jobs whenever you like.'))));
      if (trouble) acts.append(button('jf-second', 'Try again', look));
      else { if (r.length) { go = button('submit-btn', r.length === 1 ? 'Check it' : 'Check ' + r.length + ' jobs', openCheck); go.dataset.key = 'check'; acts.append(go); } more = button(r.length || jobs.length ? 'jf-second' : 'submit-btn', jobs.length ? 'Pick more' : 'Pick my ' + MOST, read); more.dataset.key = 'pick'; acts.append(more); }
      add(d, texts, acts, yours.length ? needs(yours) : null, how());
    }
    // the three ways it can go. The two that send by themselves are not open yet, and say so
    function how() {
      var box = el('details', 'ap-how'), list = el('div', 'ap-how__list'); box.append(el('summary', '', 'How it sends: ' + MODES.filter(function (m) { return m[0] === mode; })[0][1].toLowerCase()));
      MODES.forEach(function (m) { var on = OPEN.indexOf(m[0]) >= 0, l = el('label', 'ap__pick' + (on ? '' : ' is-locked')), i = el('input'); i.type = 'radio'; i.name = 'applyMode'; i.value = m[0]; i.checked = mode === m[0]; i.disabled = !on; list.append(add(l, i, add(el('span'), add(el('b', '', m[1]), on ? null : el('i', 'ap-soon', 'Not open yet')), el('small', '', m[2])))); });
      box.open = !!(o.card.querySelector('.ap-how') || {}).open; return add(box, list, el('p', 'ap-how__note', 'In every way, an open question, a text to agree to, a signature or a sign-in waits for you.'));
    }
    function needs(list) {
      var ul = el('ul', 'ap__list ap-yours'); list.forEach(function (x) {
        var li = el('li', 'ap__item'), j = row(x.id), url = safe(x.link || (j && j.url)), acts = el('div', 'jf-acts'); li.dataset.job = x.id;
        add(li, el('b', '', name(x)), el('span', 'ap__state ap__state--' + (x.state === 'confirm with employer' ? 'now' : 'wait'), WORDS[x.state]), el('p', '', x.why || ''), x.state === 'needs you' || x.state === 'failed' ? el('p', 'ck__empty', 'The company\u2019s form opens empty: what we filled in does not carry over.') : null);
        if (x.state === 'confirm with employer') add(acts, url && out('submit-btn submit-btn--inline', 'Open the page', url), button('jf-second', 'I entered the code', function (b) { settle(b, x, true); }));
        else if (x.state === 'not confirmed') add(acts, url && out('jf-second', 'Look at the page', url), button('jf-second', 'It went through', function (b) { settle(b, x, true); }), button('jf-second', 'It did not', function (b) { settle(b, x, false); }));
        else add(acts, url && out('jf-second', 'Open the page', url), button('jf-second', 'I sent it myself', function (b) { settle(b, x, true); }), button('jf-plain', 'Leave it', function (b) { settle(b, x, false); }));
        ul.append(add(li, acts));
      }); return ul;
    }
    async function settle(b, x, yes) {
      b.disabled = true;
      try { var j = row(x.id); if (yes && j && j.stage === 'saved') await o.store.save(x.id, { stage: 'applied' }); await call('DELETE', 'jobs/' + encodeURIComponent(x.id)); back[x.id] = 1; o.say(yes ? 'Marked as applied.' : 'It stays in My jobs as Saved. We will not send it.'); await look(); }
      catch (e) { b.disabled = false; o.say(root.ATSFriendlyError(e, 'save'), null, true); }
    }

    // ================================================================ picking
    async function read() {
      view = 'reading'; draw(); try { choices = await o.feed.choices(MOST, towns); } catch (e) { view = 'home'; draw(); return o.say('Your jobs did not load. Try again.', null, true); }
      left = {}; view = choices.length ? 'pick' : 'home'; draw(); if (!choices.length) o.say('No new job in today\u2019s list can be filled in from here. Open them one by one.');
    }
    function chosen() { return choices.filter(function (x) { return !left[x.key]; }); }
    function pick(d) {
      var ul = el('ul', 'ln__list ln__list--two'), go = button('submit-btn', '', send); go.dataset.key = 'go';
      function count() { var k = chosen().length; go.textContent = k ? 'Get ' + (k === 1 ? 'it' : 'these ' + k) + ' ready' : 'Pick at least one'; go.disabled = !k; }
      add.apply(null, [d].concat(head(choices.length === 1 ? 'One job for today' : 'Your ' + choices.length + ' best for today', 'Untick what you don\u2019t want. Many companies receive your resume while we fill in their form, so pick only jobs you mean.')));
      choices.forEach(function (x) {
        var i = el('input'), words = el('span', 'ln__what'); i.type = 'checkbox'; i.checked = !left[x.key]; i.addEventListener('change', function () { left[x.key] = !i.checked; count(); });
        add(words, el('b', '', x.title), el('span', '', [x.company, x.place].filter(Boolean).join(', ')), el('small', '', [x.pay, x.fit, x.resume && 'Resume: ' + x.resume].filter(Boolean).join('. ')), x.also.length ? el('small', '', 'Also open in ' + x.also.slice(0, 3).join('; ') + (x.also.length > 3 ? ' and ' + (x.also.length - 3) + ' more' : '')) : null); ul.append(add(el('li'), add(el('label', 'ln__pick'), i, words)));
      });
      var more = null; if (towns || choices.some(function (x) { return x.also.length; })) { var t = el('input'); t.type = 'checkbox'; t.checked = towns; t.addEventListener('change', function () { towns = t.checked; read(); }); more = add(el('label', 'ln__pick ln__towns'), t, el('span', '', 'Show the same job in other towns too')); }
      count(); add(d, ul, add(el('div', 'jf-acts'), go, button('jf-plain', 'Not now', function () { view = 'home'; draw(); }), more));
    }
    async function send() {
      var list = chosen(), made = [], lost = 0; if (view === 'making' || !list.length) return; view = 'making'; draw();
      for (var i = 0; i < list.length; i++) { try { made.push(dress(await o.feed.make(list[i]), list[i])); } catch (e) { lost++; } }
      if (!made.length) { view = 'pick'; draw(); return o.say('Your files could not be made just now. Nothing was handed over. Try again.', null, true); }
      var no = await hand(made); view = 'home'; draw(); var box = o.card.getBoundingClientRect(); if (box.top < 60) root.scrollBy(0, box.top - 120); if (no) o.say(no, null, true); else if (lost) o.say(n(lost, 'job') + ' left out: the files could not be made.', null, true);
    }

    // ================================================================ the check, one job at a time
    function draft(x) { var k = x.id + '|' + x.seen; return drafts[k] = drafts[k] || { answers: {}, agreed: {}, before: {} }; }
    function same(q) { return String(q.ask).replace(/\s+/g, ' ').trim().toLowerCase() + '|' + (q.options || []).join('|'); }
    function openLeft(x) { var d = draft(x); return (x.asks || []).map(function (q, i) { return (d.answers[q.ask] || '').length ? '' : 'a' + i; }).concat((x.agrees || []).map(function (a) { return d.agreed[a.id] ? '' : 'v' + a.id; })).filter(Boolean); }
    function openCheck() { came = true; root.location.hash = '#check'; }
    function route() {
      if (root.location.hash === '#check') { if (html.getAttribute('data-view') !== 'check') { y = root.scrollY; html.setAttribute('data-view', 'check'); o.view.hidden = false; aside = {}; line = ready().map(function (x) { return x.id; }); total = line.length; now = line[0] || ''; root.scrollTo(0, 0); check(true); } return; }
      if (html.getAttribute('data-view') !== 'check') { came = false; return; }
      html.removeAttribute('data-view'); o.view.hidden = true; o.view.replaceChildren(); root.scrollTo({ top: y, left: 0, behavior: 'instant' }); draw(); var b = o.card.querySelector('[data-key=check],[data-key=pick]'); if (b) b.focus({ preventScroll: true }); came = false;
    }
    function leave() { if (came) root.history.back(); else root.location.hash = '#feed'; }
    // new cards that got ready meanwhile join the end; a card whose form changed is drawn anew
    function refresh() { ready().forEach(function (x) { if (line.indexOf(x.id) < 0 && !aside[x.id]) { line.push(x.id); total++; } }); if (!now) { now = line[0] || ''; if (now) return check(true); } var x = card(now), at = o.view.dataset.seen; if (x && x.state === 'check' && x.seen !== at) check(false, 'The company\u2019s form changed. Look at it once more.'); else counts(); }
    function counts() { var c = o.view.querySelector('.ck__count'); if (c) c.textContent = line.length ? (total - line.length + 1) + ' of ' + total : ''; var s = o.view.querySelector('.ck__sending'), k = by(['sending']).length + Object.keys(busy).filter(function (id) { return !card(id) || card(id).state === 'check'; }).length; if (s) s.textContent = k ? n(k, 'application') + ' being sent' : ''; }
    function next() { line = line.filter(function (id) { return id !== now; }); now = line[0] || ''; check(true); }

    function choice(id, q, value, set) {
      var row = el('div', 'ap__opts'); (q.options || []).forEach(function (v) { var l = el('label'), i = el('input'); i.type = 'radio'; i.name = id; i.value = v; i.checked = v === value; i.addEventListener('change', function () { set(v); }); row.append(add(l, i, el('span', '', v))); }); return row;
    }
    function question(x, q, i, foot) {
      var d = draft(x), id = 'ck' + i, many = q.kind === 'many', yes = q.kind === 'yesno' && !(q.options || []).length ? Object.assign({}, q, { options: ['Yes', 'No'] }) : q, options = yes.options || [], f = el('fieldset', 'ap__q'), note = el('small', 'ck__before'); f.id = 'a' + i; f.dataset.spot = 'a' + i;
      if (d.answers[q.ask] === undefined) { var old = !many && !HERE.test(q.ask) && given[same(q)], first = q.now && (!options.length || options.indexOf(q.now) >= 0) ? q.now : old || ''; d.answers[q.ask] = first; if (first) d.before[q.ask] = q.now ? 'The company\u2019s page filled this in. Is it right?' : 'Your answer from before. Change it if it is different here.'; }
      function set(v) { d.answers[q.ask] = v; delete d.before[q.ask]; note.hidden = true; f.classList.remove('is-open'); foot(); }
      var value = d.answers[q.ask], field; note.textContent = d.before[q.ask] || ''; note.hidden = !d.before[q.ask]; add(f, el('legend', '', String(q.ask)), q.aboutUs ? el('small', '', 'Answer this one yourself, we can\u2019t know it.') : null, note);
      if (many) { field = el('div', 'ap__opts'); options.forEach(function (v) { var l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = value.indexOf(v) >= 0; c.addEventListener('change', function () { var on = [].concat(d.answers[q.ask] || []); set(c.checked ? on.concat(v) : on.filter(function (z) { return z !== v; })); }); field.append(add(l, c, el('span', '', v))); }); }
      else if (options.length && options.length <= 8) field = choice(id, yes, value, set);
      else if (options.length) { field = el('select'); [''].concat(options).forEach(function (v) { var z = el('option', '', v || 'Choose'); z.value = v; field.append(z); }); field.value = value; field.addEventListener('change', function () { set(field.value); }); }
      else { field = el(q.kind === 'long' ? 'textarea' : 'input'); if (q.kind === 'long') field.rows = 4; else field.type = 'text'; if (q.max) field.maxLength = q.max; field.value = value; field.autocomplete = 'off'; field.addEventListener('input', function () { set(field.value.trim()); }); }
      if (!field.classList.contains('ap__opts')) field.setAttribute('aria-label', String(q.ask)); return add(f, field);
    }
    function promise(x, a, foot) {
      var d = draft(x), f = el('div', 'ck__agree'), text = el('p', 'ck__text', String(a.text)), set = function (v) { d.agreed[a.id] = v; f.classList.remove('is-open'); foot(); }, field; f.dataset.spot = 'v' + a.id;
      add(f, text); (a.links || []).forEach(function (l) { var url = safe(l.url); if (url) f.append(add(el('p', 'ck__link'), out('', l.text || 'Read it', url))); });
      if (a.kind === 'choice') field = choice('ckv' + a.id, a, d.agreed[a.id] || '', set);
      else if (a.kind === 'sign') { field = el('label', 'ck__sign', 'Type your full name to sign'); var i = el('input'); i.type = 'text'; i.autocomplete = 'off'; i.value = d.agreed[a.id] || ''; i.addEventListener('input', function () { set(i.value.trim()); }); field.append(i); }
      else { field = el('label', 'ck__tick'); var c = el('input'); c.type = 'checkbox'; c.checked = !!d.agreed[a.id]; c.addEventListener('change', function () { set(c.checked); }); add(field, c, el('span', '', 'I agree')); }
      return add(f, field);
    }
    function check(top, note) {
      var x = now && card(now); if (now && (!x || x.state !== 'check')) { line = line.filter(function (id) { return id !== now; }); now = line[0] || ''; return check(top); }
      var bar = el('div', 'view__bar'), b = button('view__back', 'Back to Jobs for you', leave), page = el('div', 'ck'); b.insertAdjacentHTML('afterbegin', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'); add(bar, b, el('span', 'ck__count'));
      o.view.dataset.seen = x ? x.seen : ''; o.view.setAttribute('aria-label', 'Check your applications');
      if (!x) {
        var moving = by(['queued', 'working']).length; add(page, add(el('section', 'ck__card ck__done'), el('h1', '', total ? 'That was the last one' : 'Nothing to check right now'), el('p', 'ck__sending'), el('p', '', moving ? n(moving, 'more is', 'more are') + ' getting ready. ' + (moving === 1 ? 'It' : 'They') + ' will show up here.' : 'You find everything in My jobs. A job counts as applied when the company confirms it.'), add(el('div', 'jf-acts'), button('submit-btn', 'Back to Jobs for you', leave))));
        o.view.replaceChildren(bar, page); counts(); page.querySelector('h1').tabIndex = -1; page.querySelector('h1').focus({ preventScroll: true }); return;
      }
      var c = el('section', 'ck__card'), h = el('h1', '', x.title || 'Your application'), foot = el('div', 'ck__foot'), said = el('p', 'ap__left'), go = button('submit-btn', 'Send', function () { sendNow(x); }), asks = x.asks || [], agrees = x.agrees || [], rows = x.rows || []; h.tabIndex = -1; said.setAttribute('role', 'status');
      function count() { var k = openLeft(x).length; said.textContent = k ? n(k, 'thing') + ' left for you' : 'Everything is answered.'; go.classList.toggle('is-off', !!k); }
      add(c, note ? el('p', 'ln__why', note) : null, h, el('p', 'ck__facts', [x.company, x.place, x.pay].filter(Boolean).join(' \u00b7 ')));
      if (x.resume) c.append(add(el('div', 'ck__resume'), add(el('span'), el('b', '', 'Your resume'), el('small', '', x.resume)), button('jf-second', 'Look at it', function (z) { showResume(z, x); })));
      if (asks.length) { c.append(el('h2', '', asks.length === 1 ? 'One question is open' : asks.length + ' questions are open')); asks.forEach(function (q, i) { c.append(question(x, q, i, count)); }); }
      if (agrees.length) { c.append(el('h2', '', agrees.length === 1 ? 'The company asks you to agree' : 'The company asks you to agree to ' + agrees.length + ' things')); agrees.forEach(function (a) { c.append(promise(x, a, count)); }); }
      if (rows.length) { var all = el('details', 'ck__all'), dl = el('dl', 'ap__sent'); rows.forEach(function (r) { dl.append(add(el('div'), el('dt', '', String(r[0])), el('dd', '', String(r[1] || 'Left empty')))); }); c.append(add(all, el('summary', '', 'See all ' + rows.length + ' answers we filled in'), dl)); }
      add(foot, said, add(el('div', 'jf-acts'), go, button('jf-second', 'Later', function () { put(x, 'later'); }), button('jf-plain', 'Not this one', function () { put(x, 'no'); })));
      add(page, c, foot, el('p', 'ck__sending')); o.view.replaceChildren(bar, page); count(); counts(); if (top) { root.scrollTo(0, 0); h.focus({ preventScroll: true }); }
    }
    // Send: the next job is there at once, the server works behind it. What it could not send comes back with the reason.
    async function sendNow(x) {
      var open = openLeft(x); if (open.length) { [].forEach.call(o.view.querySelectorAll('[data-spot]'), function (f) { f.classList.toggle('is-open', open.indexOf(f.dataset.spot) >= 0); }); var f = o.view.querySelector('[data-spot="' + open[0] + '"]'); if (f) { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); var i = f.querySelector('input,select,textarea'); if (i) i.focus({ preventScroll: true }); } return; }
      var d = draft(x), said = { seen: x.seen, answers: d.answers, agreed: d.agreed }; (x.asks || []).forEach(function (q) { if (typeof d.answers[q.ask] === 'string') given[same(q)] = d.answers[q.ask]; }); busy[x.id] = 1; next();
      var a; try { a = await call('POST', 'jobs/' + encodeURIComponent(x.id) + '/send', said); } catch (e) { a = { ok: false, why: root.ATSFriendlyError(e, 'save') }; }
      if (a.ok) { clearTimeout(timer); timer = setTimeout(look, 1200); return; }
      delete busy[x.id]; if (a.job && a.job.id === x.id) jobs = jobs.map(function (z) { return z.id === x.id ? a.job : z; }); var why = a.why || NO[a.reason] || 'It was not sent. Look at it once more.';
      if (html.getAttribute('data-view') === 'check' && card(x.id) && card(x.id).state === 'check') { line.push(x.id); if (!now) { now = x.id; check(true, why); } else { o.say(name(x) + ' was not sent. ' + why, null, true); counts(); } } else { o.say(name(x) + ' was not sent. ' + why, null, true); draw(); }
    }
    async function put(x, what) {
      aside[x.id] = 1; next(); if (what === 'later') { try { await call('POST', 'jobs/' + encodeURIComponent(x.id) + '/later'); } catch (e) {} return look(); }
      busy[x.id] = 1; o.say(name(x) + ' is taken out. It stays in My jobs as Saved.', [['Undo', function () { delete busy[x.id]; delete aside[x.id]; clearTimeout(t); line.push(x.id); if (!now) { now = x.id; check(true); } else counts(); }]]);
      var t = setTimeout(async function () { try { await call('DELETE', 'jobs/' + encodeURIComponent(x.id)); } catch (e) { o.say(name(x) + ' could not be taken out. ' + root.ATSFriendlyError(e, 'save'), null, true); } delete busy[x.id]; look(); }, 10000);
    }
    async function showResume(b, x) {
      b.disabled = true; var d = el('dialog', 'ap__dlg ck__paper'), box = el('div'), h = el('h2', '', 'The resume that goes out'); h.id = 'ckPaper'; d.setAttribute('aria-labelledby', h.id);
      try { var r = await o.call('GET', 'jobs/' + encodeURIComponent(x.id) + '/resume'); if (r.status !== 200 || !r.pdf) throw new Error('no file'); add(d, add(el('header'), h, button('jf-second', 'Close', function () { d.close(); })), box); d.addEventListener('close', function () { d.remove(); }); document.body.append(d); d.showModal(); await o.paper(box, { pdf: r.pdf, label: 'Your resume' }); }
      catch (e) { d.remove(); o.say('Your resume did not open. Try again.', null, true); } b.disabled = false;
    }

    root.addEventListener('hashchange', route);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) look(); });
    draw(); look().then(route);
    return { look: look, takes: function (job) { return !!(sites && sites.indexOf(job.system) >= 0); },
      add: async function (application, x) { return hand([dress(application, x || {})]); },
      stateOf: function (id) { var x = card(id); return x ? busy[id] ? WORDS.sending : WORDS[x.state] : ''; } };
  }
  root.ATSApply = { mount: mount };
})(window);
