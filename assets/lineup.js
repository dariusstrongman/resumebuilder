/* assets/lineup.js (12-30): "Line up my 10". OFF: nothing loads this file until window.ATS_LINEUP is set (see account.html). Pro, on a computer with the extension.
 * The day's 10 best jobs we can fill in open one after the other, filled in. The person checks each, signs what needs a signature and presses the company's
 * own button. We never press it. The extension (messages lineup.*, extension/HANDOVER-DASHBOARD.md) opens and fills the pages; this file picks the jobs, shows
 * how the line stands, and is truthful about it: "confirmed" only when the company's page said so, "you told us" when the person did.
 * The jobs go into My jobs as Saved when the line starts; feed.news() moves the sent ones to Applied. Kept in this browser: the ids of the line, nothing else.
 * var line = ATSLineup.mount({ host, questions, feed: { choices(limit), make(choice), news() }, store, tell(message, ms), packet(job, resumeId, more) -> Promise,
 *   nameOf(job), page: the extension's store address, say })      line.look() ask how it stands   line.has(id) is this job in the line
 * Every text from the extension or a job goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var KEEP = 'atsLineup', MOST = 10, NO = { busy: 'A line is already open.', already: 'You sent all of these before.', 'company-limit': 'Two applications to this company in 30 days is the most.', size: 'These files are too large to open together. Take a few jobs out and try again.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', function () { f(b); }); return b; }
  function n(count, one) { return count + ' ' + one + (count === 1 ? '' : 's'); }

  function mount(o) {
    var there = null, view = 'offer', choices = [], towns = false, left = {}, ready = null, last = null, ids = [], timer = 0, told = 0, asking = false, since = 0, attempt = 0, why = '', WAIT = 180000, shown = '', wide = root.matchMedia('(min-width:900px)');
    try { var kept = JSON.parse(localStorage.getItem(KEEP) || 'null'); if (kept && Array.isArray(kept.ids) && Date.now() - kept.at < 86400000) ids = kept.ids.filter(function (x) { return typeof x === 'string'; }).slice(0, MOST); } catch (e) {}
    function keep(list) { ids = list; try { if (list.length) localStorage.setItem(KEEP, JSON.stringify({ at: Date.now(), ids: list })); else localStorage.removeItem(KEEP); } catch (e) {} }
    function row(id) { return o.store.get(id); }
    function rest() { return ids.filter(function (id) { var j = row(id); return j && j.stage === 'saved' && j.url && j.resumeId && !(last && last.jobs.some(function (x) { return x.id === id && x.step === 'company-limit'; })); }); }     // still to do, by what My jobs says
    function name(id) { var j = row(id); return j ? j.company || o.nameOf(j) : ''; }

    // ================================================================ today's questions, only when the person wants them first
    var today = root.ATSDayQuestions.mount({ host: o.questions, tell: o.tell, say: o.say, name: name, mine: function (id) { return asking && ids.indexOf(id) >= 0; }, partly: true, no: 'Answer them on the page instead',
      alone: function (k) { return 'We could not read ' + (k === 1 ? 'this form' : 'these forms') + ', you answer on the page: '; },
      left: function (open, r) { return open ? open + ' left. What you leave open, you answer on the page.' : 'All answered.'; },
      self: function (jobs) { var k = o.auto && o.auto() ? jobs.filter(function (j) { return j.alone === true; }).length : 0; return k ? k + ' of these can go by ' + (k === 1 ? 'itself' : 'themselves') + ' with Autopilot.' : ''; },
      send: function () { return 'Open the first job'; }, stop: function () { start(); }, go: function () { return start(); } });

    // ================================================================ the pages of this card
    function head(title, words) { return [el('h2', '', title), words ? el('p', 'ln__lead', words) : null]; }
    function see() { var b = o.host.getBoundingClientRect(); if (b.top < 70) root.scrollBy(0, b.top - 90); }      // a long list gave way to a short one: keep the card in sight
    function draw() {
      var c = o.host, had = c.contains(document.activeElement) && document.activeElement.dataset.key; c.hidden = view === 'questions' || !wide.matches || (!there && !(there === false && o.page)); if (c.hidden) { c.replaceChildren(); shown = ''; return; }
      var d = el('section', 'ln'); d.setAttribute('aria-label', 'Line up my jobs');
      if (!there) add.apply(null, [d].concat(head('Apply to your ' + MOST + ' best jobs in one go', 'With our Chrome extension, each application opens filled in. You check it and press Submit.'), [add(el('div', 'jf-acts'), link('Get the extension', o.page))]));
      else if (view === 'offer') offer(d); else if (view === 'reading') add.apply(null, [d].concat(head('Picking your best jobs', 'This takes a few seconds.'))); else if (view === 'pick') pick(d);
      else if (view === 'making') add.apply(null, [d].concat(head('Getting your files ready', 'The first application opens in a moment.')));
      else if (view === 'ask') add.apply(null, [d].concat(head('Answer the small ATSHack window to go on', 'Chrome asks once whether we may fill in these companies\u2019 forms.'), [add(el('div', 'jf-acts'), button('jf-second', 'Go back', function () { asking = false; refused('Nothing was opened. Your picks are still here.'); }))])); else running(d);
      if (view !== 'pick' && view !== 'offer') why = ''; else if (why && there) { var note = el('p', 'ln__why', why); note.setAttribute('role', 'status'); d.prepend(note); }      // stays until the next step, not only for a moment
      var now = view + d.innerHTML; if (now === shown && c.firstChild && view !== 'pick') return; shown = now;      // the same again: leave the buttons, someone may be pressing one
      c.replaceChildren(d); if (had) { var again = c.querySelector('[data-key="' + had + '"]'); if (again) again.focus(); }
    }
    function link(words, url) { var a = el('a', 'jf-second', words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
    function offer(d) {
      var more = rest(); add.apply(null, [d].concat(head('Apply to your ' + MOST + ' best jobs in one go', 'Each application opens filled in, one after the other. You check it, sign where it asks, and press Submit. We never press it for you.')));
      d.classList.add('ln--row'); var texts = add(el('div'), d.firstChild, d.lastChild); add(d, texts, add(el('div', 'jf-acts'), more.length ? button('submit-btn', 'Line up the ' + (more.length === 1 ? 'one' : more.length) + ' left from last time', function () { again(rest()); }) : null, button(more.length ? 'jf-second' : 'submit-btn', 'Pick my ' + MOST, read)));
    }
    async function read() {
      view = 'reading'; draw(); try { choices = await o.feed.choices(MOST, towns); } catch (e) { view = 'offer'; draw(); return o.say('Your jobs did not load. Try again.'); }
      left = {}; view = choices.length ? 'pick' : 'offer'; draw(); if (!choices.length) o.say('No job in today\u2019s list can be filled in for you. Open them one by one.');
    }
    function chosen() { return choices.filter(function (x) { return !left[x.key]; }); }
    function pick(d) {
      var ul = el('ul', 'ln__list ln__list--two'), go = button('submit-btn', '', function () { make(false); }), first = button('jf-second', 'Answer the questions first', function () { make(true); }); go.dataset.key = 'go';
      function count() { var k = chosen().length; go.textContent = k ? 'Open the first of ' + k : 'Pick at least one'; go.disabled = first.disabled = !k; }
      add.apply(null, [d].concat(head(choices.length === 1 ? 'One job for today' : 'Your ' + choices.length + ' best for today', 'Untick what you don\u2019t want. The rest goes into My jobs as Saved.')));
      choices.forEach(function (x) {
        var i = el('input'), words = el('span', 'ln__what'); i.type = 'checkbox'; i.checked = !left[x.key]; i.addEventListener('change', function () { left[x.key] = !i.checked; count(); });
        add(words, el('b', '', x.title), el('span', '', [x.company, x.place].filter(Boolean).join(', ')), el('small', '', [x.fit, x.resume && 'Resume: ' + x.resume].filter(Boolean).join('. ')), x.also.length ? el('small', '', 'Also open in ' + x.also.slice(0, 3).join('; ') + (x.also.length > 3 ? ' and ' + (x.also.length - 3) + ' more' : '')) : null); ul.append(add(el('li'), add(el('label', 'ln__pick'), i, words)));
      });
      var again = null; if (towns || choices.some(function (x) { return x.also.length; })) { var t = el('input'); t.type = 'checkbox'; t.checked = towns; t.addEventListener('change', function () { towns = t.checked; read(); }); again = add(el('label', 'ln__pick ln__towns'), t, el('span', '', 'Show the same job in other towns too')); }
      count(); add(d, ul, add(el('div', 'jf-acts'), go, first, button('jf-plain', 'Not now', function () { view = 'offer'; draw(); }), again));
    }

    // ================================================================ from the chosen jobs to the open line
    async function make(questions) {
      var list = chosen(), made = [], lost = 0; if (view === 'making' || !list.length) return; view = 'making'; draw();
      for (var i = 0; i < list.length; i++) { try { made.push(await o.feed.make(list[i])); } catch (e) { lost++; } }
      if (!made.length) { view = 'pick'; draw(); return o.say('Your files could not be made just now. Nothing was opened. Try again.'); }
      if (lost) o.say(n(lost, 'job') + ' left out: the files could not be made.');
      go(made, questions);
    }
    async function again(list) {
      if (view === 'making' || !list.length) return; view = 'making'; draw(); var made = [];
      for (var i = 0; i < list.length; i++) { var j = row(list[i]); try { made.push(await o.packet({ id: j.id, url: j.url, title: j.title, company: j.company }, j.resumeId, { place: '', match: 0 })); } catch (e) {} }
      if (!made.length) { view = 'offer'; draw(); return o.say('Your files could not be made just now. Nothing was opened. Try again.'); } go(made, false);
    }
    async function go(made, questions) {
      ready = made; keep(made.map(function (x) { return x.id; })); if (!questions) return start();
      asking = true; var a = await o.tell({ type: 'auto.prepare', lineup: true, applications: made }, 15000);
      if (!a || !a.ok) { o.say('The questions could not be read. You answer them on the pages.'); return start(); }
      if (a.step === 'ask') {        // Chrome asks for the sites first; the reading starts after the yes. No answer in a minute: the line, without questions
        view = 'ask'; draw(); var mine = ++attempt, yes = false; for (var t = 0; t < WAIT / 1500 && !yes && mine === attempt; t++) { await new Promise(function (r) { setTimeout(r, 1500); }); var q = await o.tell({ type: 'auto.questions' }, 3000); yes = !!(q && q.ok && (q.jobs || []).some(function (x) { return ids.indexOf(x.id) >= 0; })); }
        if (mine !== attempt) return; if (!yes) { asking = false; return refused('The questions were not read. Open the first job and answer on its page.'); }
      }
      view = 'questions'; draw(); await today.read();
      if (!today.any()) { o.say('No questions to answer first. What a form asks, you answer on its page.'); return start(); } var h = o.questions.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); }
    }
    // One job the extension can't take is left out, by name, and the others go. Gives '' or what went wrong.
    async function start() {
      asking = false; attempt++; o.questions.hidden = true; o.questions.replaceChildren(); view = 'making'; draw(); var list = (ready || []).slice(), out = [], a = null;
      while (list.length) {
        a = await o.tell({ type: 'lineup.start', applications: list }, 15000); if (a && a.ok) break;
        var bad = a && a.id && list.filter(function (x) { return x.id === a.id; })[0]; if (!bad) break; out.push(bad); list = list.filter(function (x) { return x !== bad; });
      }
      if (out.length) o.say('Left out: ' + out.map(function (x) { return x.company || x.title; }).join(', ') + '. Open ' + (out.length === 1 ? 'it' : 'them') + ' from My jobs.');
      if (list.length && a && a.ok) { ready = null; keep(list.map(function (x) { return x.id; })); view = a.step === 'ask' ? 'ask' : 'line'; draw(); see(); look(); return ''; }
      if (a && a.reason === 'busy') { view = 'line'; look(); o.say(NO.busy); return ''; }
      view = 'offer'; draw(); if (!out.length || (a && NO[a.reason])) o.say(a && NO[a.reason] || 'The applications did not open. Nothing was sent. Try again.'); return '';
    }

    // Chrome's question was closed or answered with no: back to where the person was, with what they can do
    function refused(say) { attempt++; view = choices.length ? 'pick' : 'offer'; since = 0; why = say; draw(); see(); }

    // ================================================================ how the line stands
    function words(x) {
      if (x.step === 'sent') return x.by === 'page' ? 'Sent, the company confirmed it' : 'Sent, you told us'; if (x.step === 'already') return 'You already sent this one';
      if (x.step === 'pressed') return 'You pressed Submit. Waiting for their answer'; if (x.step === 'company-limit') return 'Left out. Two applications to this company in 30 days is the most'; if (x.step === 'closed') return 'Closed, not sent'; if (x.step === 'waiting') return 'Up next';
      return x.later ? 'For later' : x.now ? 'Open now' + (x.left > 0 ? ', ' + n(x.left, 'thing') + ' left for you' : x.left === 0 ? ', check it and press Submit' : '') : 'Open';
    }
    function running(d) {
      var jobs = last && last.jobs || [], sent = jobs.filter(function (x) { return x.step === 'sent'; }).length, ul = el('ol', 'ln__list'), over = last && !last.on, more = rest();
      add.apply(null, [d].concat(head(over ? (sent ? n(sent, 'application') + ' sent' : 'Nothing was sent') : sent + ' of ' + jobs.length + ' sent', over ? (more.length ? n(more.length, 'job') + ' left. They are in My jobs.' : 'All done for today.') : 'The applications are in the other window. This list follows along.')));
      jobs.forEach(function (x) { var j = row(x.id); if (j) ul.append(add(el('li', 'ln__row' + (x.now ? ' is-now' : '')), add(el('span', 'ln__what'), el('b', '', j.title || 'Job'), el('span', '', j.company || '')), el('span', 'ln__state ln__state--' + (x.step === 'sent' || x.step === 'already' ? 'done' : x.now ? 'now' : 'wait'), words(x)), x.step === 'already' && j.stage === 'saved' ? button('jf-second ln__mark', 'Mark as applied', async function (b) { b.disabled = true; try { await o.store.save(x.id, { stage: 'applied' }); shown = ''; draw(); } catch (e) { b.disabled = false; o.say('Not saved. Try again.'); } }) : null)); });
      var focus = button('submit-btn', 'Go to the open application', async function () { var a = await o.tell({ type: 'lineup.focus' }); if (!a || !a.ok) { o.say('That window is closed.'); look(); } }), stop = button('jf-second', 'Stop here', async function (b) { b.disabled = true; shown = ''; await o.tell({ type: 'lineup.stop' }, 4000); o.say('Stopped. Pages that are open stay open.'); await look(); view = 'offer'; draw(); }); focus.dataset.key = 'focus'; stop.dataset.key = 'stop';
      add(d, over ? add(el('div', 'jf-acts'), more.length ? button('submit-btn', 'Line up the rest', function () { again(rest()); }) : null, button('jf-plain', 'Done', function () { if (!rest().length) keep([]); view = 'offer'; last = null; draw(); })) : add(el('div', 'jf-acts'), focus, stop), ul);
    }
    async function look() {
      clearTimeout(timer); if (!wide.matches) { draw(); return; }
      if (!there) { var h = await o.tell({ type: 'apply.hello' }); there = !!(h && h.ok); if (!there) { draw(); return; } }
      var a = await o.tell({ type: 'lineup.status' }, 3000), jobs = a && a.ok && Array.isArray(a.jobs) ? a.jobs.filter(function (x) { return x && typeof x.id === 'string' && row(x.id); }) : [], was = last && last.on, sent = jobs.filter(function (x) { return x.step === 'sent'; }).length;
      if (a && a.ok && (a.on || jobs.length)) {
        if (!ids.length) keep(jobs.map(function (x) { return x.id; })); last = { on: !!a.on, jobs: jobs };
        if (sent !== told) { told = sent; await o.feed.news(); }
        if (a.on && jobs.length && (view === 'offer' || (view === 'ask' && !asking) || view === 'pick' || view === 'line')) view = 'line'; if (!a.on && was) view = 'line';
        if (view === 'line' || view === 'offer') draw();
      } else if (a && a.ok) {          // Chrome was closed, or it was stopped: the extension keeps nothing
        if (view === 'line' && last && last.on) { view = 'offer'; last = null; o.say('The line was closed. What is left is still here.'); } if (view !== 'pick' && view !== 'questions') draw();
      } else if (view === 'line' || view === 'offer') draw();
      if (view !== 'ask' || asking) since = 0; else if (!since) since = Date.now(); else if (Date.now() - since > WAIT) return refused('Chrome did not get a yes, so nothing was opened. Press again to be asked again, or open the jobs from My jobs.');
      if ((view === 'ask' && !asking) || (view === 'line' && last && last.on)) timer = setTimeout(function () { if (!document.hidden) look(); }, 2000);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (view === 'line' || view === 'ask' || view === 'offer' || view === 'pick')) look(); });
    wide.addEventListener('change', function () { draw(); if (there === null) look(); });
    look();
    return { look: look, has: function (id) { return asking && ids.indexOf(id) >= 0; } };
  }
  root.ATSLineup = { mount: mount };
})(window);
