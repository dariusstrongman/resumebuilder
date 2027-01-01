/* assets/jobs-page.js (12-30): the tab Applications of the dashboard: which card stands in which column of the board (assets/apps-board.js draws it), the panel of one
 * card (#jobs/<id>, drawn by assets/app-panel.js), and Past under the board. What we get ready for a saved job before it goes out is assets/apply-plan.js. What is going out right now comes from assets/apply.js. It draws from the one store in assets/jobs.js and never reads or writes a table itself. The pieces it puts in place:
 *   apply-plan.js (resume, letter, Apply), job-match.js + posting-match.js (the match), job-emails.js + job-emails-texts.js (the emails), find-jobs.js.
 * They load after the page is on the screen, so the list does not wait for them.
 *
 * ATSJobsPage.mount(o): o = { store, open: may this person use the tracker, trouble: '' | 'plan' | 'jobs', pro, profile(), resumes(), lastResume(),
 *   text(id) -> the words of a saved resume or '', hasLetter(id), letter(id), nameOf(r), price() -> '' | ', $1' | ', 1 credit', cost() a line,
 *   prep: what assets/apply-plan.js needs from the page (account.html),
 *   files(id) -> Promise of a resume's made files, tailor({ posting }) for who has no list, show(id) opens a resume, download(id, format), edit(id), plan(), fmtDate, say(text, actions), steps() }
 *   Without Pro the list is the person's own and kept by hand: Did you apply?, Applied, Interview. Nothing moves by itself, nothing is due, nothing reminds. Which company page they opened comes as the event
 *   'atshack:went', detail { id, title, company, url }; it stands on this computer only, until they say yes or not yet, here or in the job itself on Jobs (went, answer).
 *   unsure: their plan could not be read, so nothing is said about Pro
 *   applyOn: applications go through our server for this person, so the board waits a moment for its first answer (live(applying) gives it, live(null) says there is none)
 * All stored text is set as text, never as HTML. */
(function (root) {
  'use strict';
  var M = root.ATSJobs.model, SEARCH_FROM = 10, WAIT = 2500, LONG = 20000, at = root.ATSFile ? function (src) { return root.ATSFile(src.replace('/assets/', '')); } : function (src) { return src + '?v=20261230pdf'; };      // the page's one list of versions (account.html)
  var ICON = {
    go: 'M5 12h13M13 6l6 6-6 6', day: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
    find: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.5-4.5', check: 'm5 12 5 5 9-10', back: 'M15 5l-7 7 7 7', close: 'M4 4l16 16M20 4L4 20', page: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5'
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function icon(name) { var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ji'); p.setAttribute('d', ICON[name]); s.append(p); return s; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function $(id) { return document.getElementById(id); }
  function hash(id) { return '#jobs/' + encodeURIComponent(id); }

  // ---- the pieces, once each, in order
  var got = {};
  function load(src) {
    return got[src] = got[src] || new Promise(function (yes, no) {
      var css = /\.css$/.test(src), e = el(css ? 'link' : 'script');
      if (css) { e.rel = 'stylesheet'; e.href = at(src); } else { e.async = false; e.src = at(src); }
      e.onload = yes; e.onerror = function () { delete got[src]; e.remove(); no(new Error('piece')); };
      document.head.append(e);
    });
  }
  function need(list) { return Promise.all(list.map(function (n) { return load('/assets/' + n); })); }
  var MATCH = ['posting-match.js', 'job-match.js'], PANEL = ['app-panel.css', 'apply-plan.css', 'app-panel.js', 'apply-plan.js'], MAILS = ['job-emails.css', 'job-emails-texts.js', 'job-emails.js'];

  function mount(o) {
    var store = o.store, uid = o.uid, query = '', KEPT = 'atshack:apps', kept = {}, fresh = {}, pastShut = false, noPro = o.open && !o.pro, SOON = 7;      // noPro: their own list, nothing goes out through us. SOON: after so many days without an answer a sent card offers a follow-up
    var today = function () { return root.ATSDate.today(); }, sayDay = function (v) { return o.fmtDate(M.moment(v)); };
    var trouble = function (e) { return root.ATSFriendlyError(e, 'save'); };
    // which stacks are open, and the drawer Past: for this tab, so a reload shows the board as it was. Sign-out clears it with the other atshack: notes
    try { kept = JSON.parse(sessionStorage.getItem(KEPT) || '{}') || {}; if (kept.user !== uid) kept = {}; } catch (e) { kept = {}; }
    function keep(k, v) { kept.user = uid; kept[k] = v; try { sessionStorage.setItem(KEPT, JSON.stringify(kept)); } catch (e) {} }

    // ================================================================ changes, with a way back
    function set(id, changes, done, again) {
      fresh[id] = Date.now(); return store.save(id, changes).then(function () { if (done) done(); }, function (e) {
        delete fresh[id]; draw(); var j = store.get(id);
        if (e.message === 'gone') return o.say('That job was deleted in another tab.');
        o.say((j ? M.nameOf(j) + ' was not changed. ' : '') + trouble(e), ways(e, again), true);
      });
    }
    function doneWith(x) {
      var j = x.job, change = x.due.kind === 'thank' ? { thanked: today() } : { follow_up: '' }, back = x.due.kind === 'thank' ? { thanked: j.thanked } : { follow_up: j.follow_up };
      set(j.id, change, function () {
        o.say(x.due.kind === 'thank' ? 'Thank-you note marked as sent.' : 'Follow-up done.', [x.due.kind === 'thank' || j.stage === 'offer' ? null : ['Again in a week', function () { set(j.id, { follow_up: inAWeek() }, function () { o.say('Next follow-up: ' + sayDay(store.get(j.id).follow_up) + '.'); }); }], ['Undo', function () { set(j.id, back); }]].filter(Boolean));
      }, function () { doneWith(x); });
    }
    function inAWeek() { var d = root.ATSDate.parse(today()); d.setDate(d.getDate() + 7); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return root.ATSDate.format(d); }
    // what to offer after a failure: signed out, the way is through the sign-in and back to this very place
    function ways(e, again) { return root.ATSSignedOut(e) ? [['Sign in', signIn], ['Try again', again]] : [['Try again', again]]; }
    function signIn() { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.hash); }
    // One press removes. The job is gone from the list at once, Undo brings it back; if the server says no, it returns with the reason on its row.
    function remove(id) {
      var job = store.get(id); if (!job) return;
      var name = M.nameOf(job);
      store.drop(id).catch(function (e) { if (!store.isLeaving(id)) o.say(name + ' was not removed. ' + root.ATSFriendlyError(e, 'delete'), ways(e, function () { remove(id); }), true); });
      if (shownId === id) leavePanel(); ends[id] = null;
      setTimeout(function () { var f = document.activeElement; if (!f || f === document.body || f.getAttribute('role') === 'tab') focusOn(''); }, 120);
      o.say(name + ' is removed.', [['Undo', function () { putBack(id, name); }]]);
    }
    function putBack(id, name) {
      fresh[id] = Date.now(); store.undrop(id).catch(function (e) { o.say(name + ' did not come back yet. ' + trouble(e), ways(e, function () { putBack(id, name); }), true); });
      focusOn(id); o.say('It is back.');
    }
    // the focus goes to a job wherever it stands: its card, the stack over it, its line in Past, or the closed drawer
    function focusOn(id) {
      var b = !board.on(id) && inPast[id] ? pastOn() && pastList.querySelector('[data-key="open-' + root.CSS.escape(id) + '"]') || pastGo : null;
      if (b) b.focus({ preventScroll: true }); else board.focus(id);
    }

    // ================================================================ what needs doing today
    var asks = [];
    // what is due is told to Pro only; by hand, an interview still says its day
    function dueOf(j) { var d = M.dueOf(j, today()); return noPro && d && d.kind !== 'interview' ? null : d; }
    function dueWords(j, d, brief) {
      if (brief && d.kind === 'interview' && j.stage === 'interview') return d.days ? 'Tomorrow' : 'Today';
      if (d.kind === 'interview') { var t = !brief && j.interview_at.length > 10 ? ' at ' + M.moment(j.interview_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') : ''; return (d.days ? 'Interview tomorrow' : 'Interview today') + t; }
      if (d.kind === 'thank') return 'Send a thank-you note';
      return d.days ? 'Follow up, ' + (d.days === -1 ? '1 day' : -d.days + ' days') + ' late' : 'Follow up today';
    }
    // ================================================================ Add a job. The box works before the account is in; this gives it its meaning.
    var box = $('addText'), more = $('addMore'), tIn = $('addTitle_'), cIn = $('addCompany'), hint = $('addHint'), msg = $('addMsg'), go = $('addGo'), form = $('addForm'), DRAFT = 'atsAddJob', mine = { title: false, company: false }, read = M.readPaste(''), adding = false, quit = false, reader = null, got = null;      // reader: assets/read-link.js, null while it is off; got: what it read from the link that stands in the box
    function fits() { return !!got && got.url === read.url && root.ATSReadLink.starts(box.value, got.title); }      // is the text in the box still the one that was read?
    function keepDraft() {
      if (quit) return;
      try { if (box.value.trim() || tIn.value || cIn.value) sessionStorage.setItem(DRAFT, JSON.stringify({ user: uid, text: box.value, title: tIn.value, company: cIn.value, mine: mine, sent: form.elements.sent.value, place: got ? got.place : '' })); else sessionStorage.removeItem(DRAFT); } catch (e) {}
    }
    function grow() {
      if (reader && (read.kind === 'link' || fits())) { box.style.height = '260px'; return; }      // room for the posting from the first moment: nothing moves when it arrives
      box.style.height = ''; if (box.value) box.style.height = Math.min(260, box.scrollHeight + 4) + 'px';
    }
    function readBox() {
      read = M.readPaste(box.value); msg.textContent = '';
      // another text under the same link: only what that text says counts, not what the link or the posting before it said
      var own = got && got.url === read.url && read.kind === 'posting' && !fits() ? M.readPaste(read.posting) : read, known = fits() ? got : own;
      if (!mine.title) tIn.value = known.title || own.title;
      if (!mine.company) cIn.value = known.company || own.company;
      var some = !!read.kind, link = read.kind === 'link';
      more.hidden = !some && !o.open; $('addClear').hidden = o.open && !some; $('addFields').hidden = !o.open;
      if (!o.open) {
        go.textContent = 'Tailor my resume' + o.price();
        hint.textContent = !some ? '' : link ? 'We can\u2019t open links from here. Open the posting, copy its text and paste it here.' : read.kind === 'title' ? 'Paste the posting itself, so your resume can use its words.' : own.title ? 'We read this as ' + M.nameOf(own) + '.' : 'Got it. We bring this posting along.';
      } else {
        go.textContent = 'Add it';
        hint.textContent = !some ? '' : read.cut ? 'This is very long, so we keep the first 20,000 characters.' : link ? 'Now paste the posting\u2019s text under the link, so we can write your resume for it.'
          : read.kind === 'title' ? 'Add its link or its text if you have it. We need it to apply.' : own.title && own.company ? 'We read these from the posting. Correct them if they are off.' : own.title ? 'We could not find the company. Add it if you know it.' : own.company ? 'We could not find the job title. Add it here.' : 'We could not find the title or the company. Add them here.';
      }
      if (reader) { var told = !!(readSays && (link || fits())); hint.classList.toggle('rl-say', told); if (told) readSays(); }
      var where = fits() && got.place || ''; placeP.textContent = where; placeP.hidden = !where; grow(); keepDraft();
    }
    // The page can be typed in before this file is ready, most of all after a reload. What was typed or chosen until now stays, and a press on Save waits for us (the form's own onsubmit in account.html keeps it) and is done at the end of this part
    var early = (function () { var s = $('addWhen'), was = s && ([].filter.call(s.options, function (x) { return x.defaultSelected; })[0] || s.options[0]), e = { press: !!root.ATSAddEarly, title: tIn.value !== tIn.defaultValue, company: cIn.value !== cIn.defaultValue, when: s && s.value !== was.value ? s.value : '' }; e.plain = !s && (e.press || e.title || e.company || box.value !== box.defaultValue); return e; })();      // plain: typed into the form as it stands in the page's HTML, where they were asked "Have you applied?"
    // for the people who have the list the form stands in a panel at the side, with a head and a way out like the others
    // A reload starts from the picture of the last visit (assets/so-attrib.js): what this file had built into it goes first, or it would stand there twice
    [].forEach.call(document.querySelectorAll('#addPart .add-h, #addForm .add__when, #addForm .add__more, #addForm .add__did, #addForm .add__place'), function (n) { n.remove(); }); [].forEach.call(document.querySelectorAll('#addForm .add__paste'), function (n) { n.replaceWith.apply(n, [].slice.call(n.childNodes)); });
    var addPart = $('addPart'), addHead = el('div', 'add-h'), addX = button('x-close', '', function () { openAdd(false); backToAdd(); }), whenIn = el('select'), whenBox = el('div', 'field add__when'), did = el('input'), didBox = el('label', 'ap__keep add__did'), placeP = el('p', 'add__place'); placeP.hidden = true;
    if (o.open) { $('addTitle').firstChild.textContent = 'Link to the job'; box.placeholder = 'Paste the link here'; var t_ = el('div'); t_.append(el('b', '', 'Add a job'), el('span', '', reader_() ? 'Paste its link. We read the rest.' : 'Paste its link, then its text.')); addX.setAttribute('aria-label', 'Close'); addX.insertAdjacentHTML('afterbegin', '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4L4 20"/></svg>'); addHead.append(t_, addX); addPart.prepend(addHead); addPart.classList.add('add--side'); addPart.setAttribute('role', 'dialog'); $('addOpen').addEventListener('click', function () { addSide(!addPart.hidden); });
      var wl = el('label', 'field-label', 'When did you apply?'); wl.htmlFor = whenIn.id = 'addWhen'; [['Today', 0], ['Yesterday', 1], ['2 days ago', 2], ['A week ago or more', 7]].forEach(function (x) { whenIn.append(new Option(x[0], x[1])); }); whenBox.append(wl, whenIn); did.type = 'checkbox'; did.id = 'addDid'; didBox.append(did, el('span', '', 'I already applied')); form.querySelector('.add__two').after(placeP); form.querySelector('.add__sent').after(didBox, whenBox); form.querySelector('.add__sent').hidden = true; did.addEventListener('change', function () { form.elements.sent.value = did.checked ? 'yes' : 'no'; showWhen(); keepDraft(); }); tIn.placeholder = 'Like store manager'; }
    function showWhen() { did.checked = form.elements.sent.value === 'yes'; whenBox.hidden = !did.checked; }
    function reader_() { return !!(root.ATSReadLink && root.ATSReadLink.on); }
    function daysAgo(n) { var d = root.ATSDate.parse(today()); d.setDate(d.getDate() - n); return root.ATSDate.format(d); }
    function addSide(on) { if (!o.open) return; [$('listPart'), document.querySelector('.apps-h'), document.querySelector('.bar'), document.querySelector('.dash-foot')].forEach(function (n) { if (n) n.inert = on; }); if (dim) dim.hidden = !on && !sideHost(); document.documentElement.toggleAttribute('data-adding', on); showWhen(); if (on) setTimeout(function () { if (!addPart.hidden && !addPart.contains(document.activeElement)) box.focus({ preventScroll: true }); }); }
    function backToAdd() { var b = $('addOpen'); (getComputedStyle(b).visibility === 'hidden' ? $('emptyFind') : b).focus({ preventScroll: true }); }
    function openAdd(on) { $('addPart').hidden = !on; $('addOpen').setAttribute('aria-expanded', String(on)); addSide(on); }
    function clearBox() { box.value = tIn.value = cIn.value = ''; mine = { title: false, company: false }; form.elements.sent.value = 'no'; whenIn.value = '0'; showWhen(); got = null; readBox(); }
    box.addEventListener('input', readBox);
    // A link alone: the reader opens it. While that is off, the next line is ready for the text, right after the paste.
    var readSays = null; reader = root.ATSReadLink ? root.ATSReadLink.mount(box, {
      say: function (words, state, again) { if (!words) { readSays = null; hint.removeAttribute('data-state'); hint.classList.remove('rl-say'); return; } readSays = function () { root.ATSReadLink.write(hint, words, state, again); }; hint.classList.add('rl-say'); readSays(); },
      fill: function (link, job, text) { got = { url: M.readPaste(link).url, title: job.title, company: job.company, place: String(job.place || '').replace(/\s+/g, ' ').trim().slice(0, 120) }; return link + '\n' + text; }
    }) : null;
    box.addEventListener('paste', function () { setTimeout(function () {
      if (reader || read.kind !== 'link' || /\n$/.test(box.value)) return;
      box.value = box.value.trim() + '\n'; readBox(); box.style.height = '104px'; box.focus(); box.setSelectionRange(box.value.length, box.value.length);
    }); });
    [[tIn, 'title'], [cIn, 'company']].forEach(function (x) { x[0].addEventListener('input', function () { mine[x[1]] = !!x[0].value.trim(); msg.textContent = ''; keepDraft(); }); });
    form.addEventListener('change', keepDraft);
    $('addClear').addEventListener('click', function () { clearBox(); box.focus(); });
    form.addEventListener('submit', async function (e) {
      e.preventDefault(); if (adding) return;
      if (!o.open) {
        if (read.kind !== 'posting' || read.posting.length < 50) { msg.textContent = reader && reader.words() || 'Paste the posting\u2019s text first, at least a paragraph.'; box.focus(); return; }
        adding = true; go.disabled = true; try { await o.tailor({ posting: read.posting }); } finally { adding = false; go.disabled = false; } return;
      }
      var title = tIn.value.trim(), company = cIn.value.trim();
      if (box.getAttribute('aria-busy') === 'true') { msg.textContent = reader.words(); return; }
      if (!title) { msg.textContent = 'Add the job title first.'; tIn.focus(); return; }
      var twin = store.jobs().filter(function (j) { return (read.url && j.url === read.url) || (title && company && M.plain(j.title) === M.plain(title) && M.plain(j.company) === M.plain(company)); })[0];
      if (twin && form.dataset.twin !== twin.id) {
        form.dataset.twin = twin.id; var a = el('a', '', 'Open it'); a.href = hash(twin.id);
        msg.replaceChildren('You already have ' + M.nameOf(twin) + '. ', a, '. Press Add it again to add it a second time.'); return;
      }
      adding = true; go.textContent = 'Saving'; go.setAttribute('aria-disabled', 'true'); msg.textContent = '';
      var sent = form.elements.sent.value === 'yes', fields = { title: title, company: company, stage: sent ? 'applied' : 'saved', url: read.url, posting: read.posting }, id = form.dataset.id = form.dataset.id || store.newId();
      if (sent) fields.applied = daysAgo(+whenIn.value || 0);
      try {
        fresh[id] = Date.now(); await store.add(id, fields); delete form.dataset.id; delete form.dataset.twin; clearBox(); query = findIn.value = ''; draw(); openAdd(false);
        if (!sent) { lastKey = 'open-' + id; openPanel(id); }      // what comes next stands there: the resume, the letter, Apply
        else { o.say('Saved as applied.', [!noPro ? ['Follow up in a week', function () { set(id, { follow_up: inAWeek() }, function () { o.say('Follow-up set for ' + sayDay(store.get(id).follow_up) + '.'); }); }] : ['Open it', function () { location.hash = hash(id); }]]); focusOn(id); }
      } catch (er) { msg.textContent = 'The job was not saved. ' + trouble(er) + ' Nothing you typed is lost.'; }
      adding = false; go.removeAttribute('aria-disabled'); go.textContent = 'Add it';
    });
    (function () {
      var d = null; try { d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (d && d.user !== uid) { sessionStorage.removeItem(DRAFT); d = null; } } catch (e) {}
      if (d && (!box.value || box.value === box.defaultValue)) { box.value = d.text; if (!early.title) tIn.value = d.title; if (!early.company) cIn.value = d.company; mine = d.mine || mine; if (d.sent && !early.plain) form.elements.sent.value = d.sent; if (d.place && d.title) got = { url: M.readPaste(d.text).url, title: d.title, company: d.company, place: d.place }; }
      if (early.title) mine.title = !!tIn.value.trim(); if (early.company) mine.company = !!cIn.value.trim(); if (early.when) { whenIn.value = early.when; form.elements.sent.value = 'yes'; } showWhen();
      readBox(); if (!o.open) { openAdd(true); $('addOpen').hidden = true; } else if (box.value || tIn.value || cIn.value || !addPart.hidden) openAdd(true);
      root.ATSAddReady = true; root.ATSAddEarly = false; go.removeAttribute('aria-disabled'); if (early.press) setTimeout(function () { go.click(); });
    })();

    var SAID_LINE = /^(They asked a question|You answered them) on .+$/gm;
    // ================================================================ the board
    // Every application is one card, in the column of its state: what needs them (first), what is going out, sent, interview and offer; saved ones are the row under these. In a column the newest stands first, and a job that was changed counts from that change. Past is a closed drawer under the board: they said no, or 30 days went by without an answer. Nothing is deleted; any change (touched) brings a job up again.
    // The kept picture of the board stays on the screen until our server said what is on its way: never grey bars over cards that were there. It is only a picture, the real board is made behind it
    var picture = null; (function () { var p = $('listPart'); if (!o.applyOn || !o.open || o.trouble || o.store.failed || !(root.ATSFirstFrame && root.ATSFirstFrame.painted) || p.hidden || !p.querySelector('.bc')) return; picture = p.cloneNode(true); picture.inert = true; picture.setAttribute('aria-hidden', 'true'); picture.setAttribute('data-picture', ''); p.setAttribute('data-behind', ''); p.after(picture); })();      // the two marks: left now, only the picture is kept for the next reload (assets/so-attrib.js), or the board would stand there twice
    var listPart = $('listPart'), findIn = $('jobsFind'), noneEl = $('jobsNone'), pastEl = $('jobsPast'), pastGo = $('pastGo'), pastList = $('pastList'), pastFan = $('pastFan'), QUIET = 30, board = root.ATSAppsBoard.mount($('board'), null, { get: function () { return kept.stacks; }, set: function (v) { keep('stacks', v); } }), inPast = {}, applying = null, drawnPast = '', waiting = !!o.applyOn && o.open && !store.failed && !o.trouble;
    findIn.placeholder = 'Search applications'; noneEl.classList.add('g-soft');
    // under the title: how many need an answer, how many are to follow up. Autopilot's own line stands behind it (assets/autopilot-page.js writes it into #appsSay)
    var sayBox = el('div', 'apps-h__say'), sayNow = el('p'), sayAuto = $('appsSay'), SAID = 'What you applied to and what you saved.', sayOld = $('appsNow'); if (sayOld) { sayNow.textContent = sayOld.textContent; sayNow.hidden = !sayOld.textContent; sayOld.closest('.apps-h__say').replaceWith(sayAuto); } sayNow.id = 'appsNow'; sayAuto.before(sayBox); sayBox.append(sayNow, sayAuto);
    function saying(items, on) {
      var need = items.filter(function (z) { return z.col === 'needs'; }), ask = need.filter(function (z) { return z.asks || z.reply && !noPro; }).length, look = need.filter(function (z) { return !z.asks && !z.due && !z.reply; }).length, wrote = noPro ? need.filter(function (z) { return z.reply; }).length : 0, due = items.filter(function (z) { return z.due; }).length, t = !on || none_ ? '' : [noPro ? ask ? 'Did you apply to ' + (ask === 1 ? 'this job?' : 'these ' + ask + ' jobs?') : '' : ask ? ask + (ask === 1 ? ' needs' : ' need') + ' an answer from you.' : '', wrote ? wrote + (wrote === 1 ? ' company' : ' companies') + ' asked you something.' : '', look ? look + ' to look at.' : '', due ? due + ' to follow up.' : ''].filter(Boolean).join(' ') || (noPro ? 'Every job you saved or applied to.' : 'Nothing needs you right now.');
      if (sayNow.textContent !== t) sayNow.textContent = t; sayNow.hidden = !t; sayAuto.hidden = !!t && sayAuto.textContent === SAID;
    }
    new MutationObserver(function () { sayAuto.hidden = !!sayNow.textContent && sayAuto.textContent === SAID; }).observe(sayAuto, { childList: true });
    if (waiting) setTimeout(function () { live(applying, true); }, picture ? LONG : WAIT);      // over a kept picture we wait for our server's answer or its refusal: without it cards of the picture would go and come back
    // A page that is being left has its calls to our server cut off, in Safari before the page hears that it is left. That is no answer: a refusal counts a second later, when the page is still here. Else the board without our server, and its number, would be kept for the next visit
    function live(a, sure) {
      if (waiting && !sure && !(a && a.known && a.known() === 'yes')) return void setTimeout(function () { if (waiting) live(a, true); }, 1000);
      applying = a || applying; waiting = false; if (picture) { picture.remove(); picture = null; listPart.removeAttribute('data-behind'); } draw();
    }
    // One button for each card, the one that fits its state
    function doFor(j) {
      if (j.stage !== 'saved') return ['open', 'Open'];
      return ['open', 'Apply'];      // the panel gets everything ready and says what happens (assets/apply-plan.js)
    }
    function short(v) { var d = M.moment(v), far = d && Math.abs(d - Date.now()) > 300 * 864e5; return far ? sayDay(v) : sayDay(v).replace(/, \d{4}$/, ''); }      // the year only when it says something
    function near(v) { var d = M.moment(v), n = d ? Math.round((M.moment(today()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5) : null; return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : short(v); }
    function meet(j) { var d = M.moment(j.interview_at); return d ? { '0': 'Today', '-1': 'Tomorrow' }[Math.round((M.moment(today()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)] || d.toLocaleDateString('en-US', { weekday: 'short' }) + ', ' + short(j.interview_at) : ''; }
    function time(j) { var x = applying && applying.card && applying.card(j.id), d = x && x.state === 'sent' && x.at ? new Date(x.at) : null; return d ? stamp(d) : j.applied ? near(j.applied) : 'Sent'; }      // our server knows the hour, the list only the day
    function stamp(d) { return Date.now() - d < 12e4 ? 'Just now' : near(root.ATSDate.format(d)) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' '); }
    function daysTo(v) { var d = M.moment(v); return d ? -Math.round((M.moment(today()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5) : null; }
    function late7(j) { return !noPro && j.stage === 'applied' && !j.follow_up && !!j.applied && -daysTo(j.applied) >= SOON; }      // a day the person set themselves goes before this
    // A company that asked something waits for the person until they say they answered. Both stand as a line in the job's notes (assets/app-panel.js writes the first)
    function asked(j) { var n = j.stage === 'closed' ? '' : j.notes, a = -1, b = -1; n.replace(SAID_LINE, function (m, w, at) { if (w[0] === 'T') a = at; else b = at; return m; }); return a > b; }
    function low(s) { return s.replace(/^(T|Y)/, function (c) { return c.toLowerCase(); }); }
    function clock(j) { return j.interview_at.length > 10 ? M.moment(j.interview_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') : ''; }
    function ago(v) { var d = v ? M.moment(v) : null; return d && !isNaN(d) ? (Date.now() - d) / 864e5 : 0; }
    // sent, and 30 days without an answer, a change by the person or a day to follow up. A new mail that is kept with the job changes it too, so it comes up again
    function quiet(j) { return !noPro && j.stage === 'applied' && !fresh[j.id] && ago(j.applied || j.created_at) > QUIET && ago(j.touched) > QUIET && !(j.follow_up && ago(j.follow_up) < QUIET); }
    function ms(v) { var d = v ? +M.moment(v) : 0; return isNaN(d) ? 0 : d; }
    // the higher, the nearer to the top of its column: something went wrong with it, changed just now, an interview today or tomorrow, an offer, then the newest
    function place(j, d) { return Math.max(ms(j.applied || j.created_at), ms(j.touched)) + (store.notRemoved(j.id) || store.notBack(j.id) ? 4e15 : 0) + (fresh[j.id] ? 2e15 + fresh[j.id] : d && d.kind === 'interview' ? 1e15 : j.stage === 'offer' ? 5e14 : 0); }
    function failed(j) { var no = store.notRemoved(j.id) || store.notBack(j.id), undone = !!store.notBack(j.id); return no ? { words: undone ? 'Not saved again yet. ' + trouble(no) : 'Not removed. ' + root.ATSFriendlyError(no, 'delete'), ways: ways(no, function () { if (undone) putBack(j.id, M.nameOf(j)); else remove(j.id); }) } : null; }
    function titleOf(j) { return j.title || (j.company ? 'Job at ' + j.company : 'Untitled job'); }
    function actFor(j) { var k = doFor(j); return j.stage === 'saved' ? { words: k[1], press: function () { openPanel(j.id); } } : null; }      // open: the whole card opens the job, with "Any news?" inside. A second button for that would only be in the way
    function cardOf(j) {
      var d = dueOf(j), late = d && d.kind !== 'interview', z = { id: j.id, title: titleOf(j), company: j.title ? j.company : '', href: panelHash(j.id), open: function () { openPanel(j.id); }, step: -1, act: actFor(j), at: place(j, d) };
      if (asked(j)) { z.col = 'needs'; z.reply = true; z.line = 'They asked a question'; z.tag = 'wait'; z.small = ''; z.act = { words: 'I answered', main: true, press: function () { answered(j); } }; z.no = failed(j); return z; }
      z.col = late ? 'needs' : j.stage === 'applied' ? 'sent' : j.stage === 'saved' ? 'saved' : 'talk';
      if (late) { z.line = dueWords(j, d); z.tag = 'wait'; z.due = true; z.act = { words: 'Write it', main: true, press: function () { openMails(j.id); } }; }
      else if (j.stage === 'applied') { z.line = time(j); if (z.line === 'Just now') { z.line = noPro ? 'Just now' : 'Sent just now'; z.tag = 'ok'; } if (late7(j)) { z.chip = ['Follow up', 'due']; z.due = true; } }
      else if (j.stage === 'saved') z.small = 'Saved ' + low(near(j.created_at));
      else if (j.stage === 'offer') { z.line = 'Offer'; z.offer = true; }
      else { var left_ = j.interview_at ? daysTo(j.interview_at) : null; z.line = [meet(j), clock(j)].filter(Boolean).join(', '); if (!z.line) { z.small = 'No day yet'; z.chip = ['Add the date', 'day']; } else if (left_ > 1) z.chip = ['In ' + left_ + ' days', 'day']; }
      if (noPro) byHand(j, z); z.no = failed(j); return z;
    }
    // by hand: the next stage stands on the card, one tap away. The rest (an offer, a note, the day) is in the panel
    function byHand(j, z) {
      function tap(words, what) { return { words: words, press: function () { news(store.get(j.id) || j, what); } }; }
      if (j.stage === 'saved') { z.two = { words: 'I applied', press: function () { applied_(j); } }; }
      else if (j.stage === 'applied') { z.act = tap('Got an interview', 'interview'); z.two = tap('They said no', 'no'); }
      else if (j.stage === 'interview') { z.act = tap('Got an offer', 'offer'); z.two = tap('They said no', 'no'); }
    }
    function applied_(j) { told(j, { stage: 'applied', applied: today() }, noPro ? 'Moved to Applied.' : 'Moved to Sent.'); }
    // what our server has in hand (assets/apply.js, cards())
    function liveCard(x) {
      var you = x.kind === 'you', run = x.kind === 'run' || x.kind === 'later', sent = x.kind === 'sent';
      return { id: x.id, col: run ? 'run' : sent ? 'sent' : 'needs', title: x.title || 'Your application', company: x.company, href: x.href, open: x.open, step: x.kind === 'run' ? x.step : -1, asks: you || x.kind === 'ask', line: sent ? stamp(new Date(x.at || Date.now())).replace(/^Just now$/, 'Sent just now') : x.word === 'In line' && x.more ? x.more : x.word, tag: sent && Date.now() - x.at < 12e4 ? 'ok' : '', small: x.word === 'In line' ? '' : x.more, at: sent ? x.at || Date.now() : 9e15 + (/code/i.test(x.word + x.go) ? 1e12 : 0), act: run || sent ? null : { words: x.go, main: you, press: x.open } };
    }
    // a resume that may belong to a job: the person says so
    var spentP = el('p', 'bd-spent'); function spentLine() { var w = o.spent ? o.spent() : ''; if (spentP.textContent !== w) spentP.textContent = w; return w ? spentP : null; }      // only on a day that is full
    function askCard(q) { var n = o.nameOf(q.resume); return { id: 'ask-' + q.resume.id, col: 'needs', title: 'Is this your resume for ' + M.nameOf(q.job) + '?', company: [n.main, n.sub].filter(Boolean).join(', ') + ', ' + o.fmtDate(q.resume.created_at), href: '#resumes', plain: true, asks: true, at: -1, open: function () { o.show(q.resume.id); }, step: -1, act: { words: 'Yes, add it', main: true, press: function () { q.yes(); } }, two: { words: 'No', press: function () { q.no(); } } }; }
    // ---- their own list: a company's page they opened from Jobs. Did they apply? Only this computer knows it, and only until they say so
    var WENT = 'atshack:went', went = []; try { var w_ = JSON.parse(localStorage.getItem(WENT) || 'null'); if (w_ && w_.user === uid && Array.isArray(w_.jobs)) went = w_.jobs.filter(function (x) { return x && x.id && (x.title || x.company) && Date.now() - x.at < 14 * 864e5; }); else if (w_) localStorage.removeItem(WENT); } catch (e) {}
    function keepWent() { try { if (went.length) localStorage.setItem(WENT, JSON.stringify({ user: uid, jobs: went.slice(0, 20) })); else localStorage.removeItem(WENT); } catch (e) {} }
    function twinOf(x) { return store.jobs().filter(function (j) { return x.url && j.url === x.url || x.title && x.company && M.plain(j.title) === M.plain(x.title) && M.plain(j.company) === M.plain(x.company); })[0]; }
    document.addEventListener('atshack:went', function (e) { var x = e.detail || {}; if (!noPro || !x.id || !(x.title || x.company)) return; var j = twinOf(x); if (j && j.stage !== 'saved') return; went = [{ id: String(x.id), title: String(x.title || '').slice(0, 200), company: String(x.company || '').slice(0, 200), url: String(x.url || ''), at: Date.now() }].concat(went.filter(function (y) { return y.id !== String(x.id); })); keepWent(); draw(); });
    root.addEventListener('storage', function (e) { if (!noPro || e.key !== WENT) return; try { var w = JSON.parse(e.newValue || 'null'); went = w && w.user === uid && Array.isArray(w.jobs) ? w.jobs : []; } catch (er) { return; } store.reload().catch(function () {}).then(function () { draw(); document.dispatchEvent(new CustomEvent('atshack:answered')); }); });      // answered in another tab: not asked twice
    function wentCard(x) { return { id: 'went-' + x.id, col: 'needs', title: x.title || 'Job at ' + x.company, company: x.title ? x.company : '', href: M.webLink(x.url) || '#jobs', at: 8e15 + x.at / 1e3, asks: true, step: -1, line: 'You opened their page ' + low(near(root.ATSDate.format(new Date(x.at)))), act: { words: 'Yes, I applied', main: true, press: function (b) { hold(b, function () { return answerWent(x, true); }); } }, two: { words: 'Not yet', press: function (b) { hold(b, function () { return answerWent(x, false); }); } } }; }
    async function answerWent(x, yes) {
      await store.reload().catch(function () {});      // another tab may have it already: never the same job twice
      var y_ = went.filter(function (y) { return y.id === x.id; })[0]; if (!y_) return draw(); x = y_;
      var j = twinOf(x), was = j && { stage: j.stage, applied: j.applied }, id = j ? j.id : store.newId(), at_ = went.indexOf(x); went = went.filter(function (y) { return y !== x; });
      function back_() { went.splice(Math.max(0, at_), 0, x); keepWent(); draw(); }
      try { if (yes) { if (j) await store.save(id, { stage: 'applied', applied: today() }); else { fresh[id] = Date.now(); await store.add(id, { title: x.title, company: x.company, url: x.url, stage: 'applied', applied: today() }); } } else if (!j) await store.add(id, { title: x.title, company: x.company, url: x.url, stage: 'saved' }); }
      catch (e) { back_(); return o.say('That was not saved. ' + trouble(e), ways(e, function () { answerWent(x, yes); }), true); }
      keepWent(); draw(); document.dispatchEvent(new CustomEvent('atshack:answered')); o.say(yes ? 'Applied. It\u2019s in Applications now.' : 'Saved in Applications for later.', [html.getAttribute('data-tab') === 'jobs' ? null : ['See it', function () { location.hash = '#jobs'; }], ['Undo', function () { if (j) store.save(id, was); else store.drop(id).catch(function () {}); back_(); document.dispatchEvent(new CustomEvent('atshack:answered')); }]].filter(Boolean));
    }
    var proNote = el('div', 'bd-pro'); (function () { var s = el('span'), a = el('a', '', 'See Pro'); s.append(root.ATS_APPLY_LAUNCHED ? 'Pro applies for you and updates this list.' : 'Pro updates this list and reminds you.'); a.href = '#plan'; proNote.append(s, a); })();

    function finds(z) { var hay = [z.title, z.company, z.notes].join('\n'); return M.matches({ title: hay, company: '', notes: '', url: '' }, query); }
    // nothing applied, saved or sent yet: the same page with its columns at 0 and one line over them (#jobsEmpty)
    var emptyBox = $('jobsEmpty'); if (o.open) $('boardOver').append(emptyBox); else { emptyBox.classList.add('apps-none--alone'); $('addPart').after(emptyBox); }
    if (!o.pro) { $('emptyTitle').textContent = 'Jobs you save or apply to show up here.'; $('emptySay').textContent = ''; var pastSay_ = pastEl.querySelector('.bd-past__note'); if (pastSay_) pastSay_.textContent = 'Jobs that are over. If they write back, open it and tell us.'; }      // never "No applications yet": somebody who applied on a company's own page would read that we lost it
    var none_ = false, still_ = false; function bare(none) { none_ = none; still_ = still_ || none; emptyBox.hidden = !none; $('boardOver').classList.toggle('is-none', none); sayAuto.classList.toggle('is-quiet', (none || still_ && matchMedia('(max-width:900px)').matches) && sayAuto.textContent === SAID); if (none || !$('jobsReal').hidden || !$('jobsTrouble').hidden) { document.documentElement.removeAttribute('data-bare'); try { localStorage.setItem('atsBare', none ? '1' : '0'); } catch (e) {} } $('emptyFind').textContent = document.documentElement.hasAttribute('data-feed') ? 'Find a job' : 'Add a job'; }
    // what companies wrote (assets/reply-mail.js), over the board: who, what for, the first lines. Only while the person uses an address where replies are tracked
    var mails_ = document.createElement('section'), mailsAll = false, mailsWas = ''; mails_.className = 'g-card rm'; mails_.hidden = true; mails_.setAttribute('aria-labelledby', 'rmH'); $('boardOver').prepend(mails_); document.addEventListener('atshack:reply', function () { drawMails(); });
    function drawMails() {
      var R = root.ATSReplyMail, all = R ? R.list() : [], on = !!R && (all.length || R.use() && R.sent()), k = JSON.stringify([all, mailsAll, on && R.address()]); mails_.hidden = !on; if (!on || k === mailsWas) return; mailsWas = k;
      function e(t, c, w) { var x = document.createElement(t); if (c) x.className = c; if (w) x.textContent = w; return x; }
      var h = e('h2', 'g-h2', 'Replies'), top = e('div', 'rm__h'), ul = e('ul'); h.id = 'rmH'; h.tabIndex = -1; top.append(h, e('span', '', all.length ? 'Also sent to ' + R.home(R.address()) : '')); mails_.replaceChildren(top); if (!all.length) return void mails_.append(e('p', 'rm__no', 'No company has written yet. Replies show here, and we send them on to ' + R.home(R.address()) + '.'));
      all.slice(0, mailsAll ? 99 : 2).forEach(function (m) {
        var li = e('li'), a = e('a', 'rm__t', m.company), logo = e('span', 'bc__logo', root.ATSTile.letter(m.company)), w = e('div'), l1 = e('div', 'rm__1'); logo.setAttribute('aria-hidden', 'true'); a.href = '#jobs/' + m.id; a.dataset.key = 'mail-' + m.id + m.kind; a.setAttribute('aria-label', m.company + ', ' + m.title + ': open the application');
        l1.append(a, e('span', 'rm__k rm__k--' + m.kind, { received: 'Got it', question: 'Question', interview: 'Interview', offer: 'Offer', no: 'Not selected' }[m.kind] || 'Email'), e('span', 'rm__w', stamp(new Date(m.at)))); w.append(l1, e('p', 'rm__s', m.title), e('p', 'rm__b', m.subject)); if (m.first) w.append(e('p', 'rm__f', m.first)); w.append(e('p', 'rm__s', [m.name, m.domain].filter(Boolean).join(', '))); li.append(logo, w); ul.append(li);
      });
      mails_.append(ul); if (all.length > 2) { var b = e('button', 'jobs-more rm__m', mailsAll ? 'Show fewer' : 'Show all ' + all.length); b.type = 'button'; b.addEventListener('click', function () { mailsAll = !mailsAll; drawMails(); mails_.querySelector('.rm__m').focus({ preventScroll: true }); }); mails_.append(b); }
    }
    function drawList() { drawMails();
      var bad = !!(o.trouble || (o.open && store.failed)), flying = applying && o.open ? applying.cards() : [], have = {}; flying = flying.filter(function (x) { var j = store.get(x.id); return x.kind !== 'sent' || !j || j.stage === 'saved'; }); flying.forEach(function (x) { have[x.id] = 1; });
      var jobs = o.open && !bad ? store.jobs().filter(function (j) { return !have[j.id]; }) : [], past = jobs.filter(function (j) { return j.stage === 'closed' || quiet(j); }), open_ = jobs.filter(function (j) { return past.indexOf(j) < 0; }), on = o.open && !bad && !waiting, none = on && !(jobs.length + flying.length + asks.length + (noPro ? went.length : 0)); bare(none || !o.open && !bad && !o.resumes().length);
      listPart.hidden = !on && !bad && !waiting; listPart.classList.toggle('is-behind', !!picture); listPart.classList.toggle('is-wait', waiting && !bad && !picture); $('jobsTrouble').hidden = !bad; $('jobsReal').hidden = !on; if (!on) { if (!waiting || bad) count(0); if (!picture) { facts([]); saying([], false); } }      // still waiting: the number of the last visit stays
      if (bad) $('jobsTroubleWords').textContent = o.trouble === 'plan' ? 'We could not check your plan, so your jobs are not shown. Nothing was changed.' : 'We could not load your jobs. They are still saved.'; if (!on) return;
      var all = jobs.length + flying.length; if (all < SEARCH_FROM && query) query = findIn.value = ''; $('jobsFindRow').hidden = all < SEARCH_FROM;
      var due = M.dueList(open_, today()).map(function (x) { return x.job.id; }), rank = {}; due.forEach(function (id, i) { rank[id] = i + 1; });
      var cards = open_.map(function (j) { var z = cardOf(j); z.notes = j.notes; if (z.col === 'needs' && !z.no) z.at = z.reply ? 2e9 + z.at / 1e6 : 1e9 - rank[z.id]; return z; }), items = flying.map(liveCard).concat(cards, asks.map(askCard), noPro ? went.map(wentCard) : []).sort(function (a, b) { return b.at - a.at; }), needs = items.filter(function (z) { return z.col === 'needs'; }).length;
      var hits = query ? items.filter(finds) : items, gone_ = query ? past.filter(function (j) { return M.matches(j, query); }) : past;
      $('board').hidden = !hits.length && !!query; if (!$('board').hidden) board.draw(hits, { foot: { run: spentLine() }, mine: noPro, note: noPro && root.ATS_APPLY && !o.unsure && !none ? proNote : null, all: !!query, talk: 'Interview' }); count(needs); facts(items); saying(items, true); goodNews();
      inPast = {}; past.forEach(function (j) { inPast[j.id] = 1; }); pastEl.hidden = !gone_.length; if (gone_.length) drawPast(gone_);
      noneEl.hidden = !query || !!(hits.length + gone_.length); if (!noneEl.hidden) $('jobsNoneWords').textContent = 'No job matches \u201c' + query + '\u201d. ';
    }
    function pastOn() { return query ? !pastShut : !!kept.past; }
    function drawPast(jobs) {
      jobs = jobs.slice().sort(function (a, b) { return place(b) - place(a); });
      var shown = pastOn(), no = jobs.filter(function (j) { return j.stage === 'closed' && j.reason === 'rejected'; }).length, still = jobs.filter(function (j) { return j.reason === 'ghosted' || quiet(j); }).length, rest = jobs.length - no - still, say = [no && no + ' said no', still && still + ' went quiet', rest && rest + ' closed'].filter(Boolean).join(', ');
      pastEl.classList.toggle('is-open', shown); pastGo.setAttribute('aria-expanded', String(shown)); if ($('pastSay').textContent !== say) $('pastSay').textContent = say;
      var key = JSON.stringify(jobs.map(function (j) { return [j.id, j.title, j.company, j.stage, j.reason, j.applied, !!failed(j)]; })); if (drawnPast === key + shown) return; drawnPast = key + shown; var f = document.activeElement, held = pastList.contains(f) && f.dataset.key;
      function tile(j) { var t = el('i', 'bc__logo'); t.setAttribute('aria-hidden', 'true'); root.ATSAppsBoard.tile(t, j.company || j.title); return t; }
      pastFan.replaceChildren.apply(pastFan, jobs.slice(0, 4).map(tile));
      if (!shown && !pastList.firstChild) return;      // closed and never opened: the lines are not needed yet
      pastList.replaceChildren.apply(pastList, jobs.map(function (j) { var li = el('li'), w = el('span', 'bd-past__w'), a = el('a', '', titleOf(j)); a.href = panelHash(j.id); a.dataset.key = 'open-' + j.id; w.append(a); if (j.title && j.company) w.append(el('span', '', j.company)); w.append(el('span', '', quiet(j) ? 'No answer, sent ' + low(near(j.applied || j.created_at)) : ({ rejected: 'They said no', ghosted: 'No answer' }[j.reason] || (j.reason ? M.labelOf(M.REASONS, j.reason) : j.applied ? 'Closed' : 'Closed before you applied')) + (j.applied ? ', sent ' + low(near(j.applied)) : ''))); li.append(tile(j), w); var bad = failed(j); if (bad) { var p = el('span', 'bd-past__no', bad.words + ' '); p.setAttribute('role', 'status'); bad.ways.forEach(function (x) { p.append(button('jobs-more', x[0], x[1])); }); w.append(p); } return li; })); if (held) { var b = pastList.querySelector('[data-key="' + root.CSS.escape(held) + '"]'); if (b) b.focus({ preventScroll: true }); }
    }
    pastGo.addEventListener('click', function () { if (query) pastShut = !pastShut; else keep('past', !kept.past); drawList(); if (pastOn()) setTimeout(function () { pastEl.scrollIntoView({ block: 'nearest', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }, 420); });
    pastEl.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !pastOn()) return; e.stopPropagation(); pastGo.click(); pastGo.focus({ preventScroll: true }); pastGo.scrollIntoView({ block: 'nearest' }); });
    // the real numbers in the band, on a wide screen: what stands under Sent and under Interview. Zero is not shown
    function facts(items) {
      var sent = items.filter(function (z) { return z.col === 'sent'; }).length, talk = items.filter(function (z) { return z.col === 'talk' && !z.offer; }).length, key = sent + ',' + talk, n = $('barFacts'); if (n.dataset.was === key) return; var old = (n.dataset.was || '').split(','); n.dataset.was = key;
      n.replaceChildren.apply(n, [[sent, 'sent'], [talk, talk === 1 ? 'interview' : 'interviews']].filter(function (x) { return x[0]; }).map(function (x) { var d = el('span'), b = el('b', '', String(x[0])); d.append(b, ' ' + x[1]); var had = old[x[1] === 'sent' ? 0 : 1]; if (+had && +had !== x[0]) { b.textContent = had; setTimeout(function () { root.ATSAppsBoard.soft(b, String(x[0])); }); } return d; }));
    }
    // the number on the tab is the number over the column "Needs you"
    function count(n) { root.ATSAppsBoard.soft($('appsCount'), n > 0 ? n > 999 ? '999+' : String(n) : ''); root.ATSDashTabs.number('jobs', n, o.uid); }      // a change comes softly; the tab then finds its number there
    findIn.addEventListener('input', function () { query = findIn.value.trim(); pastShut = false; drawList(); });
    $('jobsShowAll').addEventListener('click', function () { query = findIn.value = ''; drawList(); findIn.focus(); });

    // ================================================================ the panel of one card: at the side on a computer, the whole screen on a phone
    // #applyHost (assets/apply.js) is the same panel for what our server has in hand. On which screens a view stands at the side is in assets/apps-board.css
    var html = document.documentElement, panel = el('section', 'view view--check jp-side'), drawnBy = false, note_ = null, shownId = '', askSent = kept.ask || '', ends = {}, plan_ = null, cameHere = false, sideWas = false, wide = root.matchMedia('(min-width:861px)'), dim = el('div', 'side-dim'), lastKey = '', yWas = 0; panel.hidden = true; panel.id = 'jobPanel'; $('applyHost').after(panel); dim.hidden = true; document.body.append(dim);
    function panelHash(id) { return '#jobs/' + encodeURIComponent(id); }
    function openPanel(id) { location.hash = panelHash(id); }
    var leftAt = 0;      // two quick taps on Back are one
    function leavePanel() { if (Date.now() - leftAt < 500) return; leftAt = Date.now(); if (cameHere) { history.back(); return; } history.replaceState({}, '', location.pathname + location.search + '#jobs'); routePanel(); }
    function routePanel() {
      var m = /^#jobs\/(.+)$/.exec(location.hash), id = ''; try { id = m ? decodeURIComponent(m[1]) : ''; } catch (e) {} if (id === shownId) return;
      if (id && flies(id)) return void location.replace('#apply/' + encodeURIComponent(id));      // it is on its way: the same place shows that
      if (!id) { if (ends[shownId]) ends[shownId].flush(); shownId = ''; cameHere = false; panel.hidden = true; if (root.ATSAppPanel && drawnBy) root.ATSAppPanel.hide(); else panel.replaceChildren(); panel.dataset.was = ''; if (html.getAttribute('data-view') === 'panel') html.removeAttribute('data-view'); if (!wide.matches) root.scrollTo({ top: yWas, left: 0, behavior: 'instant' }); side(); return; }
      if (!shownId) yWas = root.scrollY; else if (ends[shownId]) ends[shownId].flush(); shownId = id; html.setAttribute('data-view', 'panel'); panel.hidden = false; panel.scrollTop = 0; if (!wide.matches) root.scrollTo(0, 0); side(); drawPanel(); var h = panel.querySelector('h1'); if (h) h.focus({ preventScroll: true });
    }
    function flies(id) { var j = store.get(id); return !!applying && !!j && j.stage === 'saved' && applying.cards().some(function (x) { return x.id === id && x.kind !== 'sent' && /^#apply\//.test(x.href); }); }
    document.addEventListener('atshack:theirs', function (e) { wentTo(e.detail); });      // assets/apply.js: a form we could not fill in after all
    function wentTo(id) { askSent = id; keep('ask', id); drawPanel(); }
    function plan() {
      if (plan_ || !root.ATSApplyPlan || !o.prep) return plan_;
      return plan_ = root.ATSApplyPlan.make(Object.assign({ pro: o.pro, edit: o.edit, download: o.download, files: o.files, letter: o.letter, has: o.hasLetter, say: o.say, get: function (id) { return store.get(id); }, save: function (id, c) { fresh[id] = Date.now(); return store.save(id, c); }, matcher: function () { return need(MATCH); }, went: wentTo, applied: applied_,
        feed: function () { location.hash = html.hasAttribute('data-feed') ? '#feed' : '#jobs'; }, seePro: function () { location.hash = '#plan'; } }, o.prep, { apply: async function (x) { await o.prep.apply(x); location.replace('#apply/' + encodeURIComponent(x.job.id)); } }));
    }
    function sideHost() { return wide.matches ? overHost() : null; }
    function overHost() { var v = html.getAttribute('data-view'), t = html.getAttribute('data-tab'); if (t === 'feed' && v === 'apply') return $('applyHost'); if (t !== 'jobs') return null; return v === 'panel' ? panel : v === 'apply' ? $('applyHost') : v === 'autopilot' && html.hasAttribute('data-do') ? $('autopilotHost') : null; }
    function side() {
      var h = sideHost(), on = !!h; if (!on && html.hasAttribute('data-adding') && html.hasAttribute('data-view')) openAdd(false); [$('jobsHome'), $('feedView'), document.querySelector('.bar'), document.querySelector('.ap-bar'), document.querySelector('.dash-foot')].forEach(function (n) { if (n) n.inert = on; }); if (!on && html.hasAttribute('data-adding')) return; dim.hidden = !on;
      [panel, $('applyHost'), $('autopilotHost')].forEach(function (n) { if (!n) return; if (n === h) { n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); } else { n.removeAttribute('role'); n.removeAttribute('aria-modal'); } });
      if (sideWas && !on || !on && !html.hasAttribute('data-view') && lastKey) { var k = lastKey; setTimeout(function () { var f = document.activeElement; if (html.hasAttribute('data-view') || html.getAttribute('data-tab') !== 'jobs' || f && f !== document.body && f.getAttribute('role') !== 'tab') return; focusOn(k.replace(/^(open|do)-/, '')); }, 30); lastKey = ''; } sideWas = on;
    }
    ['focusin', 'click'].forEach(function (n) { document.addEventListener(n, function (e) { var b = e.target.closest && e.target.closest('#jobsReal [data-key]'); if (b) lastKey = b.dataset.key; }, true); });      // Safari gives a pressed button no focus
    new MutationObserver(side).observe(html, { attributes: true, attributeFilter: ['data-view', 'data-tab', 'data-do'] }); if (wide.addEventListener) wide.addEventListener('change', side);
    function away() { if (html.hasAttribute('data-adding')) { openAdd(false); backToAdd(); return; } var h = overHost(), b = h && h.querySelector('.view__back'); if (h === panel) leavePanel(); else if (b) b.click(); }
    dim.addEventListener('click', away);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !html.hasAttribute('data-live') && !document.querySelector('dialog[open]') && (overHost() || html.hasAttribute('data-adding'))) { e.preventDefault(); away(); } }, true);
    // what the person says about a job: one tap, kept at once, with a way back. The panel closes and the card goes to its new place. Good news gets its fireworks, Undo ends them
    function told(j, changes, words, more, cheer_) {
      var was = {}; Object.keys(Object.assign({ stage: 1, reason: 1, follow_up: 1, applied: 1 }, changes)).forEach(function (k) { was[k] = j[k]; }); lastKey = 'open-' + j.id; leavePanel(); var party = null, over_ = false;
      set(j.id, changes, function () { if (cheer_) setTimeout(function () { if (!over_) cheer(cheer_, j.id).then(function (p) { party = p; if (over_ && p) p.stop(); }); }, 330); o.say(words, (more || []).concat([['Undo', function () { over_ = true; if (party) party.stop(); set(j.id, was); }]])); }, function () { told(store.get(j.id) || j, changes, words, more, cheer_); });
    }
    function cheer(kind, id) { var node = board.win(id); return load('/assets/good-news.js').then(function () { return root.ATSGoodNews.play(kind, node); }, function () { return null; }); }
    // A company's email moved one to Interview or to an offer: the fireworks, once, the next time they open this page. Only what our server says about it counts (news: { kind, at } on its card)
    var CHEERED = 'atshack:cheered', cheering = false;
    function goodNews() {
      if (cheering || !applying || !applying.card || html.getAttribute('data-tab') !== 'jobs' || html.hasAttribute('data-view') || document.hidden) return; var kept_ = {}; try { kept_ = JSON.parse(localStorage.getItem(CHEERED) || '{}') || {}; if (kept_.user !== uid) kept_ = { user: uid, seen: {} }; } catch (e) { kept_ = { user: uid, seen: {} }; }
      var hit = store.jobs().map(function (j) { return { j: j, x: applying.card(j.id) }; }).filter(function (z) { var w = z.x && z.x.news; return w && /^(interview|offer)$/.test(w.kind) && w.at > 0 && z.j.stage === w.kind && kept_.seen[z.j.id] !== w.at; }).sort(function (a, b) { return b.x.news.at - a.x.news.at; })[0]; if (!hit) return;
      cheering = true; kept_.seen[hit.j.id] = hit.x.news.at; try { localStorage.setItem(CHEERED, JSON.stringify(kept_)); } catch (e) {} setTimeout(function () { cheer(hit.x.news.kind, hit.j.id); }, 700);
    }
    function plainNotes(t) { return t.replace(SAID_LINE, '').replace(/\n{3,}/g, '\n\n').trim(); }      // what they asked and answered stands under What happened
    function sentWords(j) { var t = j.notes.replace(SAID_LINE, ''), i = t.search(/^What was sent on /m); return i < 0 ? null : { head: t.slice(i).split('\n')[0], rows: t.slice(i).split('\n').slice(1).filter(Boolean).map(function (l) { var k = l.indexOf(': '); return k < 0 ? [l, ''] : [l.slice(0, k), l.slice(k + 2)]; }), rest: plainNotes(t.slice(0, i)) }; }
    function answered(j) { var d = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); told(j, { notes: (j.notes ? j.notes + '\n\n' : '') + 'You answered them on ' + d }, j.stage === 'applied' ? 'Good. It stands under ' + (noPro ? 'Applied' : 'Sent') + ' again.' : 'Good. Noted.'); }
    // The panel itself is assets/app-panel.js, with everything our server knows of the job. What only this page can do stands in it as well: the next step of a saved one, a follow-up, the match, the notes
    function drawPanel() {
      if (!shownId) return; if (flies(shownId)) return void location.replace('#apply/' + encodeURIComponent(shownId)); var j = o.open && !o.trouble && !store.failed ? store.get(shownId) : null, P = root.ATSAppPanel;
      if (!j || !P) {
        var key = (j ? 'wait' : 'gone') + shownId; if (panel.dataset.was === key) return; panel.dataset.was = key; if (drawnBy && P) P.hide(); drawnBy = false;
        var bar = el('div', 'pn__bar'), head = el('div', 'pn-head'), b = button('pn__close view__back', '', leavePanel), box_ = el('div', 'pn__body'), h = el('h1', '', j ? titleOf(j) : 'This job is not in your list'), words = el('p'); b.setAttribute('aria-label', 'Close'); b.append(icon('close')); h.tabIndex = -1; head.append(h); bar.append(head, b); box_.append(words); panel.classList.add('pn', 'pn--in'); panel.setAttribute('aria-label', j ? M.nameOf(j) : 'Job'); panel.replaceChildren(bar, box_);
        if (!j) { words.textContent = o.trouble || store.failed ? 'We could not load it. It is still saved.' : 'It may have been removed.'; var r_ = el('div', 'pn-acts'); r_.append(go_('All applications', leavePanel, 'all', true)); box_.append(r_); return; }
        need(PANEL).then(function () { panel.dataset.was = ''; drawPanel(); }, function () { if (panel.dataset.was !== key) return; words.textContent = 'This did not load. Check your connection.'; var r2 = el('div', 'pn-acts'); r2.append(go_('Try again', function () { panel.dataset.was = ''; drawPanel(); }, 'again', true)); box_.append(r2); }); return;
      }
      var x = applying && applying.card && applying.card(j.id), ours = x && /^(sent|not confirmed)$/.test(x.state) ? x : null, gave = sentWords(j), res = j.resumeId && o.resumes().filter(function (r) { return r.id === j.resumeId; })[0], C = ours && applying.calls || {}; if (!drawnBy) { panel.replaceChildren(); drawnBy = true; } panel.dataset.was = ''; panel.setAttribute('aria-label', M.nameOf(j));
      P.open(Object.assign({ link: M.webLink(j.url) || '' }, ours, { id: j.id, title: titleOf(j), company: j.title ? j.company : '', job: j }), {
        host: panel, close: leavePanel, words: noPro && !ours && !gave ? { sent: 'Applied', used: 'What you used' } : null, byHand: noPro, save: function (id, c) { fresh[id] = Date.now(); return store.save(id, c); }, told: function (what, day, words) { news(store.get(j.id) || j, what, day, words); },
        copy: C.copy, resume: C.resume, picture: C.picture, paper: ours && applying.paper, kept: gave && !(ours && ours.copy) ? gave.rows : null, resumeOf: res && !(j.stage === 'saved' && askSent !== j.id) ? {      /* a saved one shows both in assets/apply-plan.js */
          name: o.nameOf(res).main, letter: o.hasLetter(res.id), open: function () { o.show(res.id); } } : null,
        facts: function () { return JSON.stringify([askSent, today(), res && res.id, late7(j), !!applying, note_ === j.id, wrote_(j), j.stage === 'saved' && plan() && plan().facts(j)]); }, top: function (node) { topOf(j, node); }, end: function (node) { endOf(j, node); }
      });
    }
    function go_(words, press, key, main) { var x = button('job-btn' + (main ? ' bc__go' : ''), words, function () { press(x); }); x.dataset.key = key; return x; }
    function acts_(list) { var r = el('div', 'pn-acts'); list.forEach(function (n) { if (n) r.append(n); }); return r; }
    function boxOf(node, name, words, list) { var b = el('div', 'pn-box pn-box--top'); if (name) b.append(el('b', '', name)); if (words) b.append(el('p', '', words)); if (list) b.append(acts_(list)); node.append(b); return b; }
    function wrote_(j) { return root.ATSReplyMail ? root.ATSReplyMail.said(j.id) : null; }      // what the company's email said (assets/reply-mail.js)
    // what stands right under the chip
    function topOf(j, node) {
      var wrote = wrote_(j); if (wrote) boxOf(node, wrote.head, wrote.who + ', ' + new Date(wrote.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + (wrote.subject ? ': \u201c' + wrote.subject + '\u201d' : '') + '. The email is in your inbox, ' + wrote.inbox + '.' + (wrote.first ? ' It starts: \u201c' + wrote.first + '\u201d' : ''));
      var d = dueOf(j);
      if (asked(j)) boxOf(node, 'They asked a question', 'Answer it where they asked, in your email or on their page. Then tell us.', [go_('I answered', function () { answered(j); }, 'answered', true)]);
      else if (d && d.kind !== 'interview') boxOf(node, dueWords(j, d), '', [go_('Write it', function () { openMails(j.id); }, 'write', true), go_('Done', function () { doneWith({ job: j, due: d }); }, 'done')]);
      else if (late7(j) && !(wrote && wrote.kind !== 'received')) followUp(j, node);
      else if (j.follow_up && j.stage !== 'closed' && !noPro) { var p = el('p', 'pn-soft', 'We remind you here on ' + sayDay(j.follow_up) + '.'); p.style.marginTop = '12px'; node.append(p); }
      if (j.stage !== 'saved') return;
      if (askSent === j.id) boxOf(node, 'Did you apply?', j.url ? 'You opened their page.' : '', [go_('Yes, I applied', function () { askSent = ''; keep('ask', ''); applied_(j); }, 'yes', true), go_('Not yet', function () { askSent = ''; keep('ask', ''); drawPanel(); }, 'no')]);
      else if (plan()) node.append(plan().node(j));
    }
    // after a week without a word: we write the note, they send it from their own email. Copied, it asks again in a week
    function followUp(j, node) {
      if (note_ !== j.id) return void boxOf(node, -daysTo(j.applied) + ' days and no answer yet', 'A short, friendly note is normal now. We write it, you send it from your email.', [go_('Write a follow-up', function () { note_ = j.id; drawPanel(); var t = panel.querySelector('[data-key=note]'); if (t) t.focus({ preventScroll: true }); }, 'follow', true)]);
      var b = boxOf(node, 'Your follow-up', '', null), t = el('textarea'); t.rows = 7; t.dataset.key = 'note'; t.setAttribute('aria-label', 'Follow-up'); t.value = drafts_[j.id] || ['Hi,', 'I applied for the ' + (j.title || 'open') + ' job' + (j.company && j.title ? ' at ' + j.company : '') + ' on ' + M.moment(j.applied).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) + ' and I am still very interested. I would be glad to answer any questions.', 'Thank you,\n' + (o.profile().display_name || '')].join('\n\n').trim(); t.addEventListener('input', function () { drafts_[j.id] = t.value; });
      b.append(t, acts_([go_('Copy it', function (x) { hold(x, async function () {
        try { await root.navigator.clipboard.writeText(t.value); } catch (e) { t.focus(); t.select(); var done = false; try { done = document.execCommand('copy'); } catch (e2) {} if (!done) return o.say('Your browser did not let us copy it. It is marked, press Ctrl C or hold it to copy.'); }
        note_ = null; delete drafts_[j.id]; told(j, { follow_up: inAWeek() }, 'Copied. We remind you here again in a week.');
      }); }, 'copynote', true)]));
    }
    var drafts_ = {};
    // ---- under everything, closed until it is pressed: their notes, the emails, the match, the posting, where it stands. One node for each job, so nothing that is typed or open goes with a redraw
    function parted(j) {      // what the person wrote, and behind it what we keep in the same notes: the questions of the company, and what was sent
      var t = j.notes.replace(SAID_LINE, ''), i = t.search(/^What was sent on /m); return { mine: plainNotes(i < 0 ? t : t.slice(0, i)), ours: [(j.notes.match(SAID_LINE) || []).join('\n\n'), i < 0 ? '' : t.slice(i).trim()].filter(Boolean).join('\n\n') };
    }
    function endOf(j, node) { var e = ends[j.id] = ends[j.id] || makeEnd(j.id); e.draw(j); node.append(e.node); if (e.want) unfold(e); }
    function unfold(e) { e.want = false; e.mails.open = true; setTimeout(function () { if (!e.mails.isConnected) return; e.mails.scrollIntoView({ block: 'start', behavior: 'instant' }); e.mails.firstChild.focus({ preventScroll: true }); }, 60); }
    function openMails(id) { var e = ends[id] = ends[id] || makeEnd(id); if (e.node.isConnected) return unfold(e); e.want = true; openPanel(id); }
    function makeEnd(id) {
      var n = el('div', 'pn-more'), clock = 0, due = null, box = null, match = null, E = { node: n }, acts = el('div', 'pn-acts');
      function part(words, key, fill) { var d = el('details'), s = el('summary', '', words), small = el('small'), in_ = el('div', 'pn-more__in'), made = false; s.dataset.key = 'more-' + key; s.append(small); d.append(s, in_); d.say = function (t) { if (small.textContent !== t) small.textContent = t; }; d.in_ = in_; function first() { if (made || !d.open) return; made = true; fill(in_, d); } d.addEventListener('toggle', first); n.append(d); return d; }
      function field(words, key, input) { var l = el('label', '', words); input.dataset.key = key; input.id = 'pn_' + key; l.htmlFor = input.id; return [l, input]; }
      function job() { return store.get(id); }
      // notes: kept while they type
      var area = el('textarea'), told_ = el('p', 'pn-soft'), noteD = part('Notes', 'notes', function (in_) { in_.append(area, told_); }); area.rows = 4; area.maxLength = 15000; area.dataset.key = 'notes'; area.setAttribute('aria-label', 'Your notes'); area.placeholder = 'Anything you want to remember'; told_.setAttribute('role', 'status');
      function put() { clearTimeout(clock); if (due === null) return Promise.resolve(); var j = job(), v = due; if (!j) return Promise.resolve(); told_.textContent = 'Saving'; return saveFrom(id, { notes: [v.trim(), parted(j).ours].filter(Boolean).join('\n\n') }).then(function () { if (due === v) due = null; told_.textContent = 'Saved'; }, function () { told_.textContent = 'Not saved yet. Your words are still here.'; }); }
      area.addEventListener('input', function () { due = area.value; told_.textContent = ''; clearTimeout(clock); clock = setTimeout(put, 700); }); area.addEventListener('blur', put);
      E.mails = part('Emails to send', 'mails', function (in_, d) { var w = el('p', 'pn-soft', 'One moment'); in_.append(w); need(MAILS).then(function () { var h = el('div'); w.replaceWith(h); box = root.ATSJobEmails.mount(h, matchJob(job()), { name: o.profile().display_name || '', plan: o.pro ? 'pro' : 'free', openOnly: noPro }); }, function () { w.textContent = 'This did not load. Check your connection, then open it again.'; }); });
      var fit = part('What they ask for', 'match', function (in_) { var w = el('p', 'pn-soft', 'One moment'), j = job(), r = j.resumeId || (o.lastResume() || {}).id; in_.append(w); Promise.all([need(MATCH), o.texts([r])]).then(function () { var h = el('div'); w.replaceWith(h); match = root.ATSJobMatch.mount(h, matchJob(job()), { resumeText: latest(), onPosting: function (text, x) { return store.save(x.id, { posting: text }); } }); }, function () { w.textContent = 'This did not load. Check your connection, then open it again.'; }); });
      var post = part('The posting', 'posting', function (in_) { var t = el('p', 'pn-notes'); in_.append(t); post.text = t; E.draw(job()); });
      // where it stands: every stage, also back
      var stage = el('select'), why = el('select'), day = el('input'), again = el('input'), whyF, dayF, againF; M.STAGES.forEach(function (x) { stage.append(new Option(noPro || x[0] !== 'applied' ? x[1] : 'Sent', x[0])); }); M.REASONS.forEach(function (x) { why.append(new Option(x[1], x[0])); }); day.type = again.type = 'date';
      var stand = part('Stage and dates', 'stage', function (in_) { whyF = field('Why it closed', 'reason', why); dayF = field('Applied on', 'appliedon', day); againF = field('Follow up on', 'followon', again); in_.append.apply(in_, field('Stage', 'stage', stage).concat(whyF, dayF, noPro ? [] : againF)); E.draw(job()); });
      function change(c) { saveFrom(id, c).then(function () { if (shownId === id) o.say('Saved.'); }, function () { var j = job(); if (j) E.draw(j); }); }
      stage.addEventListener('change', function () { var c = { stage: stage.value, reason: '' }, j = job(); if (stage.value !== 'saved' && !j.applied) c.applied = today(); change(c); }); why.addEventListener('change', function () { change({ stage: 'closed', reason: why.value }); });
      day.addEventListener('change', function () { if (day.value) change({ applied: day.value }); }); again.addEventListener('change', function () { if (!again.validity.badInput) change({ follow_up: again.value }); });
      var see = el('a', 'g-btn pn-plain', 'See the posting'), pen = go_('Edit details', function () { details(id); }, 'details'), out_ = go_('Remove', function () { remove(id); }, 'remove'); see.target = '_blank'; see.rel = 'noopener noreferrer'; see.dataset.key = 'out'; pen.className = out_.className = 'g-btn pn-plain'; acts.append(see, pen, out_); n.append(acts);
      function value(i, v) { if (i !== document.activeElement && i.value !== v) i.value = v; }
      E.dirty = function () { return due !== null; }; E.flush = put;
      E.draw = function (j) {
        if (!j) return; var mine = parted(j).mine, url = M.webLink(j.url); if (due === null) value(area, mine); noteD.say(mine && !noteD.open ? mine.split('\n')[0].slice(0, 32) + (mine.length > 32 ? '\u2026' : '') : '');
        fit.hidden = j.posting.trim().length < 100; post.hidden = !j.posting.trim(); if (post.text && post.text.textContent !== j.posting) post.text.textContent = j.posting; E.mails.hidden = j.stage === 'closed' && j.reason !== 'rejected';
        value(stage, j.stage); value(why, j.reason); value(day, j.applied); value(again, j.follow_up); if (whyF) { whyF.forEach(function (x) { x.hidden = j.stage !== 'closed'; }); dayF.forEach(function (x) { x.hidden = j.stage === 'saved'; }); againF.forEach(function (x) { x.hidden = j.stage === 'closed'; }); }
        if (url) see.href = url; see.hidden = !url; if (box) box.update(matchJob(j)); if (match) match.update(matchJob(j), { resumeText: latest() });
      };
      return E;
    }
    // one answer of the person: what changes, and what we say
    function news(j, what, day, words) {
      if (what === 'day') return told(j, { interview_at: day }, 'Saved. The interview is on ' + words + '.');
      var fits = +String($('feedCount') && $('feedCount').textContent).replace(/\D/g, '') || 0;
      var N = { wait: [{ follow_up: inAWeek() }, 'We remind you here in a week.'], interview: [{ stage: 'interview', reason: '' }, 'You got an interview. Nice work!', [['Add the date', function () { openPanel(j.id); }]], 'interview'], offer: [{ stage: 'offer', reason: '' }, 'You got an offer. Congratulations!', null, 'offer'], no: [{ stage: 'closed', reason: 'rejected' }, 'Sorry about this one.' + (fits ? ' ' + fits + (fits === 1 ? ' job fits' : ' jobs fit') + ' you in Jobs.' : ' It stands under Past now.')], up: [{ stage: 'applied', reason: '' }, 'It stands under ' + (noPro ? 'Applied' : 'Sent') + ' again.'] }[what]; if (N) told(j, N[0], N[1], N[2], N[3]);
    }
    root.addEventListener('hashchange', function (e) { if (/#jobs\//.test(e.newURL) && !/#jobs\//.test(e.oldURL)) cameHere = true; routePanel(); });

    function hold(b, f) { if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true'); Promise.resolve(f()).then(end, end); function end() { b.removeAttribute('aria-disabled'); } }
    function matchJob(j) {      // what the match and the job's page are given
      var t = j.resumeId ? o.text(j.resumeId) : '', r = j.resumeId && o.resumes().filter(function (x) { return x.id === j.resumeId; })[0];
      return Object.assign({}, j, { resume: r ? { id: r.id, title: o.nameOf(r).main, created_at: r.created_at, text: t } : null, letter: r && o.hasLetter(r.id) ? { text: o.letter(r.id) || '' } : null });
    }
    function latest() { var r = o.lastResume(); return r ? o.text(r.id) : ''; }
    $('jobsRetry').addEventListener('click', function () {
      var b = this; if (o.trouble === 'plan') return location.reload();
      b.disabled = true; b.textContent = 'Loading'; store.reload().catch(function () { store.failed = true; }).then(function () { b.disabled = false; b.textContent = 'Try again'; draw(); warm(); });
    });

    // ================================================================ a saved resume and its job (the Resumes page asks for this, assets/saved-resumes.js)
    function linkedJob(id) { return store.jobs().filter(function (j) { return j.resumeId === id; })[0]; }
    function second(r) {
      if (!o.open || store.failed) return null; var j = linkedJob(r.id); if (j) return { words: 'Open the job', run: function () { location.hash = hash(j.id); } };
      return o.trouble || o.nameOf(r).derived ? null : { words: 'Save it as a job', run: function (b) { hold(b, function () { return fromResume(r); }); } };      // a resume for no job in particular is not a job
    }
    async function fromResume(r) {
      if (linkedJob(r.id)) return;
      var n = o.nameOf(r), id = store.newId(), title = ATSSavedResumes.storedRole(r.target_role) || n.main || '';
      try { await store.add(id, { title: title.slice(0, 200), company: r.target_company || '', stage: 'saved', resumeId: r.id }); o.say('Saved to your jobs.', [['Open it', function () { location.hash = hash(id); }]]); }
      catch (e) { o.say('The job was not saved. ' + trouble(e), [['Try again', function () { fromResume(r); }]]); }
    }

    // ================================================================ Find jobs like this
    var finder = null;
    function findWords() { var j = store.jobs()[0], r = o.lastResume(), p = o.profile(); return { title: (j && j.title) || p.target_role || (r && r.target_role) || '', place: p.target_location || '' }; }
    // never for who has the Jobs tab: there a search that nothing fits shows our own closest jobs (12-31). Without that tab, at the end of this one
    function drawFind() {
      var part = $('findPart'), feed = document.documentElement.hasAttribute('data-feed'), w = feed ? null : findWords(), home_ = $('jobsHome'); if (part.parentNode !== home_) home_.append(part);
      part.hidden = feed || !w.title || !emptyBox.hidden;
      if (part.hidden || !root.ATSFindJobs) return;
      if (finder) finder.update(w); else finder = root.ATSFindJobs.mount($('findHost'), w);
    }
    $('emptyFind').addEventListener('click', function () { if (document.documentElement.hasAttribute('data-feed')) { location.hash = '#feed'; return; } openAdd(true); if (!o.open) box.focus(); });
    function draw() {
      drawList(); drawPanel(); drawFind();
    }

    // ================================================================ what the page of one job had (until 01-01) stands in its panel. Its old address leads there
    function saveFrom(id, patch) {
      fresh[id] = Date.now(); return store.save(id, patch, true).catch(function (e) {
        if (store.isLeaving(id)) return;                    // it is being removed: its last words went first, nothing to say
        var j = store.get(id), name = j ? M.nameOf(j) : 'This job';
        if (e.message === 'gone') o.say('This job was deleted in another tab, so the change was not saved.');
        else if (e.message === 'changed') o.say(name + ' was also changed in another tab. Your words are still here.', [['Keep mine', function () { store.save(id, patch, true).catch(function () {}); }]]);
        else if (shownId !== id) o.say(name + ': your last change is not saved yet.', ways(e, function () { saveFrom(id, patch); }), true);
        else if (root.ATSSignedOut(e)) o.say(trouble(e) + ' Your words are still here.', [['Sign in', signIn]], true);
        throw e;
      });
    }
    function route() { var m = /^#job\/(.+)$/.exec(location.hash); if (m) location.replace('#jobs/' + m[1]); }
    root.addEventListener('hashchange', route);

    // ---- Edit details: what was found when the job was added, and the two things a job seldom needs changed
    function details(id) {
      var j = store.get(id); if (!j) return;
      var d = el('dialog', 'job-dlg'), f = el('form'), start = {}, inputs = {}, busy = false, body = el('div', 'job-dlg__body'), head = el('header', 'modal__head'), h = el('h2', 'modal__title', 'Edit details'), x = button('modal__close', '\u00d7', leave), note = el('p', 'job-dlg__msg'), ok = el('button', 'job-btn job-btn--main', 'Save'), acts = el('div', 'job-dlg__acts'), ask = el('div', 'job-dlg__acts');
      function field(key, label, input, hint) { var w = el('div', 'field'), l = el('label', 'field-label', label); l.htmlFor = input.id = 'job_' + key; if (hint) l.append(' ', el('span', 'field-hint', hint)); input.value = start[key] = j[key]; inputs[key] = input; w.append(l, input); return w; }
      function text(type, max) { var i = el('input'); i.type = type; if (max) i.maxLength = max; i.autocomplete = 'off'; return i; }
      f.noValidate = true; h.id = 'jobDlgTitle'; d.setAttribute('aria-labelledby', h.id); x.setAttribute('aria-label', 'Close'); note.setAttribute('role', 'alert'); ok.type = 'submit';
      var two = el('div', 'job-dlg__two'), link = text('text'), post = el('textarea'), pick = el('select'); two.append(field('title', 'Job title', text('text', 200)), field('company', 'Company', text('text', 200)));
      link.inputMode = 'url'; link.spellcheck = false; link.placeholder = 'https://'; post.rows = 7; post.maxLength = M.MAX_POSTING;
      pick.append(new Option('None', '')); var there = false; o.resumes().forEach(function (r) { var n = o.nameOf(r); there = there || r.id === j.resumeId; pick.append(new Option([n.main, n.sub, o.fmtDate(r.created_at)].filter(Boolean).join(', '), r.id)); }); if (j.resumeId && !there) pick.append(new Option('The resume saved with this job', j.resumeId));
      body.append(two, field('url', 'Link to the posting', link, 'optional'), field('posting', 'Text of the posting', post, 'optional'), field('resumeId', 'Resume for this job', pick, 'optional'));
      if (j.stage !== 'saved') body.append(field('applied', 'Applied on', text('date')));
      acts.append(button('job-btn', 'Cancel', leave), ok); ask.append(el('strong', '', 'Leave without saving?'), button('job-btn', 'Leave', shutIt), button('job-btn job-btn--main', 'Keep editing', function () { swap(false); })); ask.hidden = true;
      var foot = el('div', 'job-dlg__foot'); foot.append(note, acts, ask); head.append(h, x); f.append(head, body, foot); d.append(f); document.body.append(d);
      function changed() { var c = {}; Object.keys(inputs).forEach(function (k) { if (inputs[k].value !== start[k]) c[k] = inputs[k].value; }); return c; }
      function swap(on) { acts.hidden = on; ask.hidden = !on; (on ? ask.lastChild : ok).focus({ preventScroll: true }); }
      function leave() { if (busy) return; if (Object.keys(changed()).length) swap(true); else shutIt(); }
      function shutIt() { d.close(); d.remove(); document.body.style.overflow = ''; var b = panel.querySelector('[data-key=details]'); if (b) b.focus({ preventScroll: true }); }
      d.addEventListener('cancel', function (e) { e.preventDefault(); leave(); });
      f.addEventListener('input', function (e) { note.textContent = ''; e.target.removeAttribute('aria-invalid'); });
      function bad(k, words) { note.textContent = words; inputs[k].setAttribute('aria-invalid', 'true'); inputs[k].focus(); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (busy) return; var c = changed();
        ['title', 'company'].forEach(function (k) { if (k in c) c[k] = c[k].trim(); });
        if (!inputs.title.value.trim()) return bad('title', 'A job needs a title.');
        if ('url' in c) { var u = M.webLink(c.url); if (u === null) return bad('url', 'That link does not look right. Copy it from the address bar, or leave it empty.'); c.url = u; }
        if (inputs.applied && inputs.applied.validity.badInput) return bad('applied', 'Finish the date first.');
        if ('applied' in c && !c.applied) delete c.applied;
        if (!Object.keys(c).length) return shutIt();
        busy = true; ok.textContent = 'Saving'; ok.disabled = true;
        try { if (c.resumeId) await o.texts([c.resumeId]); await store.save(id, c); busy = false; shutIt(); o.say('Saved.'); }
        catch (er) { busy = false; ok.disabled = false; ok.textContent = 'Save'; note.textContent = er.message === 'gone' ? 'This job was deleted in another tab. Copy anything you need before you close this.' : er.message === 'changed' ? 'This job was also changed in another tab. Your words are still here. Press Save to keep yours.' : trouble(er) + ' Nothing you typed is lost.'; }
      });
      document.body.style.overflow = 'hidden'; d.showModal(); inputs.title.focus({ preventScroll: true });
    }

    // ---- after the page is on the screen: the words of the resumes, then the match for the rows, then the rest
    function warm() {
      var jobs = store.jobs(), some = o.open && jobs.some(function (j) { return j.posting.trim().length >= 100; });
      var later = o.later || function (tabs, f) { f(); };      // fetched ahead of need: after the tab that is open
      if (!document.documentElement.hasAttribute('data-feed')) later(['jobs', 'job'], function () { load('/assets/find-jobs.js').then(drawFind, function () {}); });
      o.texts(jobs.map(function (j) { return j.resumeId; })).then(function () { drawPanel(); if (some) later(['jobs'], function () { need(MATCH.concat(MAILS)).catch(function () {}); }); }).catch(function () {});
    }

    // Signing out asks here first (assets/account-menu.js): is something not on the server, one more try to save it (a few seconds at most), and letting go of it.
    root.ATSJobsPage.leaving = {
      unsaved: function () { return !!(store.unsaved().length || Object.keys(ends).some(function (id) { return ends[id] && ends[id].dirty(); })); },
      settle: function () {
        if (root.navigator.onLine === false) return Promise.resolve();
        return Promise.race([(async function () { await Promise.all(Object.keys(ends).map(function (id) { return ends[id] && !store.conflict(id) ? ends[id].flush() : null; })); await store.settle(); })().catch(function () {}), new Promise(function (ok) { setTimeout(ok, 5000); })]);
      },
      quit: function () { quit = true; went = []; try { localStorage.removeItem(WENT); localStorage.removeItem(CHEERED); } catch (e) {} store.quit(); }
    };

    need(['app-panel.css']).catch(function () {}); (o.later || function (t, f) { f(); })(['jobs', 'job', 'feed'], function () { need(PANEL).catch(function () {}); });      // the panel of assets/apply.js needs its look too, and the first card pressed finds the panel there
    store.onChange(function () { draw(); });
    draw();
    return { draw: draw, second: second, went: function (id) { return noPro && went.filter(function (x) { return x.id === String(id); })[0] || null; }, answer: answerWent, live: live, route: function () { route(); routePanel(); }, changed: function () { draw(); }, warm: warm, ask: function (q) { asks = q; drawList(); }, plain: function () { return board.rest() && !kept.past && !query && !shownId && !waiting && $('addPart').hidden; }, refresh: function () { draw(); } };
  }
  root.ATSJobsPage = { mount: mount };
})(window);
