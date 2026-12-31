/* assets/jobs-page.js (12-30): the tab Applications of the dashboard: which card stands in which column of the board (assets/apps-board.js draws it), the panel of one
 * card (#jobs/<id>), Past under the board, and the page of one job (#job/<id>). What is going out right now comes from assets/apply.js. It draws from the one store in assets/jobs.js and never reads or writes a table itself. The pieces it puts in place:
 *   job-page.js (one job), job-match.js + posting-match.js (the match), job-emails.js + job-emails-texts.js (the emails), find-jobs.js.
 * They load after the page is on the screen, so the list does not wait for them.
 *
 * ATSJobsPage.mount(o): o = { store, open: may this person use the tracker, trouble: '' | 'plan' | 'jobs', pro, profile(), resumes(), lastResume(),
 *   text(id) -> the words of a saved resume or '', hasLetter(id), letter(id), nameOf(r), price() -> '' | ', $1' | ', 1 credit', cost() a line,
 *   files(id) -> Promise of a resume's made files, tailor({ job, posting, resume }), show(id) opens a resume, download(id, format), edit(id), plan(), fmtDate, say(text, actions), steps() }
 *   applyOn: applications go through our server for this person, so the board waits a moment for its first answer (live(applying) gives it, live(null) says there is none)
 * All stored text is set as text, never as HTML. */
(function (root) {
  'use strict';
  var M = root.ATSJobs.model, SEARCH_FROM = 10, WAIT = 2500, at = root.ATSFile ? function (src) { return root.ATSFile(src.replace('/assets/', '')); } : function (src) { return src + '?v=20261230pdf'; };      // the page's one list of versions (account.html)
  var ICON = {
    go: 'M5 12h13M13 6l6 6-6 6', day: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
    find: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.5-4.5', check: 'm5 12 5 5 9-10', back: 'M15 5l-7 7 7 7', page: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5'
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function icon(name) { var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ji'); p.setAttribute('d', ICON[name]); s.append(p); return s; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; if (f) b.addEventListener('click', f); return b; }
  function $(id) { return document.getElementById(id); }
  function hash(id) { return '#job/' + encodeURIComponent(id); }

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
  var MATCH = ['posting-match.js', 'job-match.js'], PAGE = ['job-page.css', 'job-emails.css', 'job-page.js', 'job-emails-texts.js', 'job-emails.js'].concat(MATCH);

  function mount(o) {
    var store = o.store, uid = o.uid, query = '', KEPT = 'atshack:apps', kept = {}, fresh = {}, pastShut = false, matchOn = false, openId = '', page = null, blocks = null, turn = 0, came = false;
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
      if (openId === id) back();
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
      try { if (box.value.trim() || tIn.value || cIn.value) sessionStorage.setItem(DRAFT, JSON.stringify({ user: uid, text: box.value, title: tIn.value, company: cIn.value, mine: mine, sent: form.elements.sent.value })); else sessionStorage.removeItem(DRAFT); } catch (e) {}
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
      more.hidden = !some; $('addFields').hidden = !o.open;
      if (!o.open) {
        go.textContent = 'Tailor my resume' + o.price();
        hint.textContent = !some ? '' : link ? 'We can\u2019t open links from here. Open the posting, copy its text and paste it here.' : read.kind === 'title' ? 'Paste the posting itself, so your resume can use its words.' : own.title ? 'We read this as ' + M.nameOf(own) + '.' : 'Got it. We bring this posting along.';
      } else {
        go.textContent = 'Save this job';
        hint.textContent = !some ? '' : read.cut ? 'This is very long, so we keep the first 20,000 characters.' : link ? 'Now paste the posting\u2019s text under the link. Your match needs it.'
          : read.kind === 'title' ? 'You can add the posting later, on the job\u2019s own page.' : own.title && own.company ? 'We read these from the posting. Correct them if they are off.' : own.title ? 'We could not find the company. Add it if you know it.' : own.company ? 'We could not find the job title. Add it here.' : 'We could not find the title or the company. Add them here.';
      }
      if (reader) { var told = !!(readSays && (link || fits())); hint.classList.toggle('rl-say', told); if (told) readSays(); }
      grow(); keepDraft();
    }
    function openAdd(on) { $('addPart').hidden = !on; $('addOpen').setAttribute('aria-expanded', String(on)); }
    function clearBox() { box.value = tIn.value = cIn.value = ''; mine = { title: false, company: false }; form.elements.sent.value = 'no'; readBox(); }
    box.addEventListener('input', readBox);
    // A link alone: the reader opens it. While that is off, the next line is ready for the text, right after the paste.
    var readSays = null; reader = root.ATSReadLink ? root.ATSReadLink.mount(box, {
      say: function (words, state, again) { if (!words) { readSays = null; hint.removeAttribute('data-state'); hint.classList.remove('rl-say'); return; } readSays = function () { root.ATSReadLink.write(hint, words, state, again); }; hint.classList.add('rl-say'); readSays(); },
      fill: function (link, job, text) { got = { url: M.readPaste(link).url, title: job.title, company: job.company }; return link + '\n' + text; }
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
      if (!title && !company) { msg.textContent = 'Add the job title first.'; tIn.focus(); return; }
      var twin = store.jobs().filter(function (j) { return (read.url && j.url === read.url) || (title && company && M.plain(j.title) === M.plain(title) && M.plain(j.company) === M.plain(company)); })[0];
      if (twin && form.dataset.twin !== twin.id) {
        form.dataset.twin = twin.id; var a = el('a', '', 'Open it'); a.href = hash(twin.id);
        msg.replaceChildren('You already have ' + M.nameOf(twin) + '. ', a, '. Press Save again to add it a second time.'); return;
      }
      adding = true; go.textContent = 'Saving'; go.setAttribute('aria-disabled', 'true'); msg.textContent = '';
      var sent = form.elements.sent.value === 'yes', fields = { title: title, company: company, stage: sent ? 'applied' : 'saved', url: read.url, posting: read.posting }, id = form.dataset.id = form.dataset.id || store.newId();
      if (sent) fields.applied = today();
      try {
        fresh[id] = Date.now(); await store.add(id, fields); delete form.dataset.id; delete form.dataset.twin; clearBox(); query = findIn.value = ''; draw(); openAdd(false);
        o.say(sent ? 'Saved as applied.' : 'Job saved.', [sent ? ['Follow up in a week', function () { set(id, { follow_up: inAWeek() }, function () { o.say('Follow-up set for ' + sayDay(store.get(id).follow_up) + '.'); }); }] : ['Open it', function () { location.hash = hash(id); }]]);
        focusOn(id);
      } catch (er) { msg.textContent = 'The job was not saved. ' + trouble(er) + ' Nothing you typed is lost.'; }
      adding = false; go.removeAttribute('aria-disabled'); go.textContent = 'Save this job';
    });
    (function () {
      var d = null; try { d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (d && d.user !== uid) { sessionStorage.removeItem(DRAFT); d = null; } } catch (e) {}
      if (d && (!box.value || box.value === box.defaultValue)) { box.value = d.text; tIn.value = d.title; cIn.value = d.company; mine = d.mine || mine; if (d.sent) form.elements.sent.value = d.sent; }
      readBox(); if (!o.open) { openAdd(true); $('addOpen').hidden = true; } else if (box.value) openAdd(true);
    })();

    // ================================================================ the board
    // Every application is one card, in the column of its state: what needs them (first), what is going out, sent, interview and offer; saved ones are the row under these. In a column the newest stands first, and a job that was changed counts from that change. Past is a closed drawer under the board: they said no, or 30 days went by without an answer. Nothing is deleted; any change (touched) brings a job up again.
    var listPart = $('listPart'), findIn = $('jobsFind'), noneEl = $('jobsNone'), pastEl = $('jobsPast'), pastGo = $('pastGo'), pastList = $('pastList'), pastFan = $('pastFan'), QUIET = 30, board = root.ATSAppsBoard.mount($('board'), $('boardTabs'), { get: function () { return kept.stacks; }, set: function (v) { keep('stacks', v); } }), inPast = {}, applying = null, drawnPast = '', waiting = !!o.applyOn && o.open && !store.failed && !o.trouble;
    if (waiting) setTimeout(function () { live(applying); }, WAIT);
    function live(a) { applying = a || applying; if (waiting) { waiting = false; } draw(); }
    // One button for each card, the one that fits its state
    function doFor(j) {
      if (j.stage !== 'saved') return ['open', 'Open'];
      if (o.applyFor && o.applyFor.can(j)) return ['apply', 'Apply']; if (!j.resumeId) return ['tailor', 'Tailor my resume' + o.price()]; return j.url ? ['site', 'Apply'] : ['open', 'Open'];
    }
    function short(v) { var d = M.moment(v), far = d && Math.abs(d - Date.now()) > 300 * 864e5; return far ? sayDay(v) : sayDay(v).replace(/, \d{4}$/, ''); }      // the year only when it says something
    function near(v) { var d = M.moment(v), n = d ? Math.round((M.moment(today()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5) : null; return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : short(v); }
    function meet(j) { var d = M.moment(j.interview_at); return d ? { '0': 'Today', '-1': 'Tomorrow' }[Math.round((M.moment(today()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5)] || short(j.interview_at) : ''; }
    function low(s) { return s.replace(/^(T|Y)/, function (c) { return c.toLowerCase(); }); }
    function clock(j) { return j.interview_at.length > 10 ? M.moment(j.interview_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') : ''; }
    function ago(v) { var d = v ? M.moment(v) : null; return d && !isNaN(d) ? (Date.now() - d) / 864e5 : 0; }
    // sent, and 30 days without an answer, a change by the person or a day to follow up. A new mail that is kept with the job changes it too, so it comes up again
    function quiet(j) { return j.stage === 'applied' && !fresh[j.id] && ago(j.applied || j.created_at) > QUIET && ago(j.touched) > QUIET && !(j.follow_up && ago(j.follow_up) < QUIET); }
    function ms(v) { var d = v ? +M.moment(v) : 0; return isNaN(d) ? 0 : d; }
    // the higher, the nearer to the top of its column: something went wrong with it, changed just now, an interview today or tomorrow, an offer, then the newest
    function place(j, d) { return Math.max(ms(j.applied || j.created_at), ms(j.touched)) + (store.notRemoved(j.id) || store.notBack(j.id) ? 4e15 : 0) + (fresh[j.id] ? 2e15 + fresh[j.id] : d && d.kind === 'interview' ? 1e15 : j.stage === 'offer' ? 5e14 : 0); }
    function failed(j) { var no = store.notRemoved(j.id) || store.notBack(j.id), undone = !!store.notBack(j.id); return no ? { words: undone ? 'Not saved again yet. ' + trouble(no) : 'Not removed. ' + root.ATSFriendlyError(no, 'delete'), ways: ways(no, function () { if (undone) putBack(j.id, M.nameOf(j)); else remove(j.id); }) } : null; }
    function titleOf(j) { return j.title || (j.company ? 'Job at ' + j.company : 'Untitled job'); }
    function doIt(j, kind, b) { if (kind === 'site') return setTimeout(function () { askSent = j.id; openPanel(j.id); }, 300); hold(b, function () { return kind === 'apply' ? o.applyFor.press(store.get(j.id) || j) : o.tailor({ job: store.get(j.id) || j }); }); }
    function actFor(j) { var k = doFor(j); return k[0] === 'open' ? null : k[0] === 'site' ? { words: k[1], href: M.webLink(j.url) || panelHash(j.id), out: true, press: function () { doIt(j, 'site'); } } : { words: k[1], press: function (b) { doIt(j, k[0], b); } }; }      // open: the whole card opens the job, with "Any news?" inside. A second button for that would only be in the way
    function cardOf(j) {
      var d = M.dueOf(j, today()), late = d && d.kind !== 'interview', z = { id: j.id, title: titleOf(j), company: j.title ? j.company : '', href: panelHash(j.id), open: function () { openPanel(j.id); }, step: -1, act: actFor(j), at: place(j, d) };
      z.col = late ? 'needs' : j.stage === 'applied' ? 'sent' : j.stage === 'saved' ? 'saved' : 'talk';
      if (late) { z.line = dueWords(j, d); z.tag = 'wait'; z.act = { words: 'Write it', main: true, href: hash(j.id), mail: true }; }
      else if (j.stage === 'applied') { z.line = j.applied ? 'Sent ' + low(near(j.applied)) : 'Sent'; z.tag = 'ok'; }
      else if (j.stage === 'saved') z.small = 'Saved ' + low(near(j.created_at));
      else if (j.stage === 'offer') { z.line = 'Offer'; z.tag = 'ok'; z.offer = true; }
      else { z.line = [meet(j), clock(j)].filter(Boolean).join(', '); z.tag = z.line ? 'wait' : ''; if (!z.line) z.small = 'No day yet'; }
      z.no = failed(j); return z;
    }
    // what our server has in hand (assets/apply.js, cards())
    function liveCard(x) {
      var you = x.kind === 'you', run = x.kind === 'run' || x.kind === 'later', sent = x.kind === 'sent';
      return { id: x.id, col: run ? 'run' : sent ? 'sent' : 'needs', title: x.title || 'Your application', company: x.company, href: x.href, open: x.open, step: x.kind === 'run' ? x.step : -1, line: sent ? 'Sent ' + low(near(root.ATSDate.format(new Date(x.at || Date.now())))) : x.word === 'In line' && x.more ? x.more : x.word, tag: sent ? 'ok' : run ? '' : 'wait', small: x.word === 'In line' ? '' : x.more, at: sent ? x.at || Date.now() : 9e15 + (/code/i.test(x.word + x.go) ? 1e12 : 0), act: run || sent ? null : { words: x.go, main: you, press: x.open } };
    }
    // a resume that may belong to a job: the person says so
    function askCard(q) { var n = o.nameOf(q.resume); return { id: 'ask-' + q.resume.id, col: 'needs', title: 'Is this your resume for ' + M.nameOf(q.job) + '?', company: [n.main, n.sub].filter(Boolean).join(', ') + ', ' + o.fmtDate(q.resume.created_at), href: '#resumes', plain: true, at: -1, open: function () { o.show(q.resume.id); }, step: -1, act: { words: 'Yes, add it', main: true, press: function () { q.yes(); } }, two: { words: 'No', press: function () { q.no(); } } }; }
    function finds(z) { var hay = [z.title, z.company, z.notes].join('\n'); return M.matches({ title: hay, company: '', notes: '', url: '' }, query); }
    var stopAll = null, runFoot = el('div', 'bd__say');
    function drawList() {
      var bad = !!(o.trouble || (o.open && store.failed)), flying = applying && o.open ? applying.cards() : [], have = {}; flying = flying.filter(function (x) { var j = store.get(x.id); return x.kind !== 'sent' || !j || j.stage === 'saved'; }); flying.forEach(function (x) { have[x.id] = 1; });
      var jobs = o.open && !bad ? store.jobs().filter(function (j) { return !have[j.id]; }) : [], past = jobs.filter(function (j) { return j.stage === 'closed' || quiet(j); }), open_ = jobs.filter(function (j) { return past.indexOf(j) < 0; }), on = o.open && !bad && !waiting && jobs.length + flying.length + asks.length > 0;
      listPart.hidden = !on && !bad && !waiting; listPart.classList.toggle('is-wait', waiting && !bad); $('jobsTrouble').hidden = !bad; $('jobsReal').hidden = !on; if (!on) { if (!waiting || bad) count(0); facts([]); }      // still waiting: the number of the last visit stays
      if (bad) $('jobsTroubleWords').textContent = o.trouble === 'plan' ? 'We could not check your plan, so your jobs are not shown. Nothing was changed.' : 'We could not load your jobs. They are still saved.'; if (!on) return;
      var all = jobs.length + flying.length; if (all < SEARCH_FROM && query) query = findIn.value = ''; $('jobsFindRow').hidden = all < SEARCH_FROM;
      var due = M.dueList(open_, today()).map(function (x) { return x.job.id; }), rank = {}; due.forEach(function (id, i) { rank[id] = i + 1; });
      var cards = open_.map(function (j) { var z = cardOf(j); z.notes = j.notes; if (z.col === 'needs' && !z.no) z.at = 1e9 - rank[z.id]; return z; }), items = flying.map(liveCard).concat(cards, asks.map(askCard)).sort(function (a, b) { return b.at - a.at; }), needs = items.filter(function (z) { return z.col === 'needs'; }).length;
      var hits = query ? items.filter(finds) : items, gone_ = query ? past.filter(function (j) { return M.matches(j, query); }) : past, running = flying.filter(function (x) { return x.kind === 'run'; }).length, room = applying && applying.today ? applying.today() : '';
      if (running > 1 && !stopAll) stopAll = button('jobs-more', '', function () { applying.stopAll(stopAll); }); if (stopAll && !stopAll.disabled) { var w = 'Stop all ' + running; if (stopAll.textContent !== w) stopAll.textContent = w; }
      var foot = [el('p', '', ['You can close this page, we go on.', room].filter(Boolean).join(' '))].concat(running > 1 ? stopAll : []); if (runFoot.dataset.was !== foot[0].textContent + (running > 1)) { runFoot.dataset.was = foot[0].textContent + (running > 1); runFoot.replaceChildren.apply(runFoot, foot); }
      $('board').hidden = !hits.length && !!query; if (!$('board').hidden) board.draw(hits, { all: !!query, talk: open_.some(function (j) { return j.stage === 'offer'; }) ? 'Interview and offer' : 'Interview', foot: { run: flying.some(function (x) { return x.kind === 'run' || x.kind === 'later'; }) ? runFoot : null } }); count(needs); facts(items);
      inPast = {}; past.forEach(function (j) { inPast[j.id] = 1; }); pastEl.hidden = !gone_.length; if (gone_.length) drawPast(gone_);
      noneEl.hidden = !!(hits.length + gone_.length); if (!noneEl.hidden) $('jobsNoneWords').textContent = 'No job matches \u201c' + query + '\u201d. ';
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
      pastList.replaceChildren.apply(pastList, jobs.map(function (j) { var li = el('li'), w = el('span', 'bd-past__w'), a = el('a', '', titleOf(j)); a.href = panelHash(j.id); a.dataset.key = 'open-' + j.id; w.append(a); if (j.title && j.company) w.append(el('span', '', j.company)); w.append(el('span', '', quiet(j) ? 'No answer, sent ' + low(near(j.applied || j.created_at)) : ({ rejected: 'They said no', ghosted: 'No answer' }[j.reason] || (j.reason ? M.labelOf(M.REASONS, j.reason) : 'Closed')) + (j.applied ? ', sent ' + low(near(j.applied)) : ''))); li.append(tile(j), w); var bad = failed(j); if (bad) { var p = el('span', 'bd-past__no', bad.words + ' '); p.setAttribute('role', 'status'); bad.ways.forEach(function (x) { p.append(button('jobs-more', x[0], x[1])); }); w.append(p); } return li; })); if (held) { var b = pastList.querySelector('[data-key="' + root.CSS.escape(held) + '"]'); if (b) b.focus({ preventScroll: true }); }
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
    var html = document.documentElement, panel = el('section', 'view view--check jp-side'), shownId = '', askSent = '', cameHere = false, sideWas = false, wide = root.matchMedia('(min-width:861px)'), dim = el('div', 'side-dim'), lastKey = '', yWas = 0, small_ = null; panel.hidden = true; panel.id = 'jobPanel'; $('applyHost').after(panel); dim.hidden = true; document.body.append(dim);
    function panelHash(id) { return '#jobs/' + encodeURIComponent(id); }
    function openPanel(id) { location.hash = panelHash(id); }
    var leftAt = 0;      // two quick taps on Back are one
    function leavePanel() { if (Date.now() - leftAt < 500) return; leftAt = Date.now(); if (cameHere) { history.back(); return; } history.replaceState({}, '', location.pathname + location.search + '#jobs'); routePanel(); }
    function routePanel() {
      var m = /^#jobs\/(.+)$/.exec(location.hash), id = ''; try { id = m ? decodeURIComponent(m[1]) : ''; } catch (e) {} if (id === shownId) return;
      if (!id) { shownId = ''; askSent = ''; cameHere = false; panel.hidden = true; if (small_) { small_.destroy(); small_ = null; } panel.replaceChildren(); panel.dataset.was = ''; if (html.getAttribute('data-view') === 'panel') html.removeAttribute('data-view'); if (!wide.matches) root.scrollTo({ top: yWas, left: 0, behavior: 'instant' }); side(); return; }
      if (!shownId) yWas = root.scrollY; shownId = id; html.setAttribute('data-view', 'panel'); panel.hidden = false; panel.scrollTop = 0; if (!wide.matches) root.scrollTo(0, 0); side(); drawPanel(); var h = panel.querySelector('h1'); if (h) h.focus({ preventScroll: true });
    }
    function sideHost() { return wide.matches ? overHost() : null; }
    function overHost() { var v = html.getAttribute('data-view'); if (html.getAttribute('data-tab') !== 'jobs') return null; return v === 'panel' ? panel : v === 'apply' ? $('applyHost') : v === 'autopilot' && html.hasAttribute('data-do') ? $('autopilotHost') : null; }
    function side() {
      var h = sideHost(), on = !!h; [$('jobsHome'), document.querySelector('.bar'), document.querySelector('.ap-bar'), document.querySelector('.dash-foot')].forEach(function (n) { if (n) n.inert = on; }); dim.hidden = !on;
      [panel, $('applyHost'), $('autopilotHost')].forEach(function (n) { if (!n) return; if (n === h) { n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); } else { n.removeAttribute('role'); n.removeAttribute('aria-modal'); } });
      if (sideWas && !on || !on && !html.hasAttribute('data-view') && lastKey) { var k = lastKey; setTimeout(function () { var f = document.activeElement; if (html.hasAttribute('data-view') || html.getAttribute('data-tab') !== 'jobs' || f && f !== document.body && f.getAttribute('role') !== 'tab') return; focusOn(k.replace(/^(open|do)-/, '')); }, 30); lastKey = ''; } sideWas = on;
    }
    ['focusin', 'click'].forEach(function (n) { document.addEventListener(n, function (e) { var b = e.target.closest && e.target.closest('#jobsReal [data-key]'); if (b) lastKey = b.dataset.key; }, true); });      // Safari gives a pressed button no focus
    new MutationObserver(side).observe(html, { attributes: true, attributeFilter: ['data-view', 'data-tab', 'data-do'] }); if (wide.addEventListener) wide.addEventListener('change', side);
    function away() { var h = overHost(), b = h && h.querySelector('.view__back'); if (h === panel) leavePanel(); else if (b) b.click(); }
    dim.addEventListener('click', away);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !html.hasAttribute('data-live') && !document.querySelector('dialog[open]') && overHost()) { e.preventDefault(); away(); } }, true);
    // what the person says about a job: one tap, kept at once, with a way back. The panel closes and the card goes to its new place
    function told(j, changes, words, more) {
      var was = { stage: j.stage, reason: j.reason, follow_up: j.follow_up, applied: j.applied }; lastKey = 'open-' + j.id; leavePanel();
      set(j.id, changes, function () { o.say(words, (more || []).concat([['Undo', function () { set(j.id, was); }]])); }, function () { told(store.get(j.id) || j, changes, words, more); });
    }
    function sentWords(j) { var i = j.notes.search(/^What was sent on /m); return i < 0 ? null : { head: j.notes.slice(i).split('\n')[0], rows: j.notes.slice(i).split('\n').slice(1).filter(Boolean).map(function (l) { var k = l.indexOf(': '); return k < 0 ? [l, ''] : [l.slice(0, k), l.slice(k + 2)]; }), rest: j.notes.slice(0, i).trim() }; }
    function drawPanel() {
      if (!shownId) return; var j = o.open && !o.trouble && !store.failed ? store.get(shownId) : null, key = JSON.stringify([j, askSent, today(), matchOn && !!j]); if (panel.dataset.was === key) return; panel.dataset.was = key;
      var f = document.activeElement, held = panel.contains(f) && f.dataset.key, bar = el('div', 'view__bar'), b = button('view__back', '', leavePanel), box_ = el('div', 'ck jp-side__in'), h = el('h1', '', j ? titleOf(j) : 'This job is not in your list'); b.append(icon('back'), el('span', '', 'Back')); b.dataset.key = 'back'; bar.append(b); h.tabIndex = -1; h.dataset.key = 'title';
      if (small_) { small_.destroy(); small_ = null; } panel.setAttribute('aria-label', j ? M.nameOf(j) : 'Job'); box_.append(h);
      function part(name, nodes, cls) { var s = el('section', 'jp-part' + (cls ? ' ' + cls : '')); if (name) s.append(el('h2', '', name)); nodes.forEach(function (n) { if (n) s.append(n); }); box_.append(s); return s; }
      function row(list) { var r = el('div', 'jp-row'); list.forEach(function (n) { if (n) r.append(n); }); return r; }
      function go_(words, press, key, main) { var x = button('job-btn' + (main ? ' bc__go' : ''), words, function () { press(x); }); x.dataset.key = key; return x; }
      function to(words, href, key, main) { var a = el('a', 'job-btn' + (main ? ' bc__go' : ''), words); a.href = href; a.dataset.key = key; return a; }
      function off(words, url, main) { var a = to(words, url, 'out', main); a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; }
      if (!j) { box_.append(el('p', 'jp-side__co', o.trouble || store.failed ? 'We could not load it. It is still saved.' : 'It may have been removed.'), row([go_('All applications', leavePanel, 'all', true)])); panel.replaceChildren(bar, box_); if (held) h.focus({ preventScroll: true }); return; }
      var d = M.dueOf(j, today()), stands = el('p', 'jp-side__now'), url = M.webLink(j.url), gave = sentWords(j), rest = gave ? gave.rest : j.notes.trim(), res = j.resumeId && o.resumes().filter(function (x) { return x.id === j.resumeId; })[0], k = doFor(j);
      if (j.title && j.company) box_.append(el('p', 'jp-side__co', j.company));
      stands.append(el('span', 'bc__tag bc__tag--' + (j.stage === 'interview' ? 'wait' : j.stage === 'closed' || j.stage === 'saved' ? 'none' : 'ok'), j.stage === 'applied' ? 'Sent' : j.stage === 'closed' ? (j.reason ? M.labelOf(M.REASONS, j.reason) : 'Closed') : M.labelOf(M.STAGES, j.stage)), el('span', '', j.stage === 'saved' ? 'Saved ' + low(near(root.ATSDate.format(new Date(j.created_at)))) : j.applied ? (j.stage === 'applied' ? near(j.applied) : 'Sent ' + low(near(j.applied))) : '')); box_.append(stands);
      if (d && d.kind !== 'interview') part(dueWords(j, d), [row([(function () { var a = to('Write it', hash(j.id), 'write', true); a.dataset.email = '1'; return a; })(), go_('Done', function () { doneWith({ job: j, due: d }); }, 'done')])]);
      if (j.stage === 'interview') part('The interview', [el('p', '', j.interview_at ? [meet(j), clock(j)].filter(Boolean).join(', ') : 'No day yet.'), row([to(j.interview_at ? 'Change the day' : 'Add the day', hash(j.id), 'day', !j.interview_at)])]);
      if (j.stage === 'saved') {
        if (askSent === j.id) part('Did you apply?', [row([go_('Yes', function () { told(j, { stage: 'applied', applied: today() }, 'Moved to Sent.'); }, 'yes', true), go_('Not yet', function () { askSent = ''; panel.dataset.was = ''; drawPanel(); }, 'no')])]);
        else part('Next step', [k[0] === 'open' ? el('p', '', 'Your resume is ready. Add the link to the posting and you can apply from here.') : null, row([k[0] === 'site' ? (function () { var a = off('Apply', url, true); a.addEventListener('click', function () { setTimeout(function () { askSent = j.id; drawPanel(); }, 300); }); return a; })() : k[0] === 'open' ? to('Add the link', hash(j.id), 'link', true) : go_(k[1], function (b) { if (k[0] === 'apply') leavePanel(); doIt(j, k[0], b); }, 'go', true), go_('I applied already', function () { told(j, { stage: 'applied', applied: today() }, 'Moved to Sent.'); }, 'did')])]);
      }
      var NEWS = { none: ['Nothing yet', { follow_up: inAWeek() }, 'We remind you in a week.'], talk: ['They want to talk', { stage: 'interview' }, 'Good news. It stands under Interview now.', [['Add the day', function () { location.hash = hash(j.id); }]]], offer: ['They made an offer', { stage: 'offer' }, 'Congratulations. It stands as an offer now.'], no: ['They said no', { stage: 'closed', reason: 'rejected' }, 'Moved to Past.'], up: ['Move it back to Sent', { stage: 'applied', reason: '' }, 'It stands under Sent again.'] };
      var news = { applied: ['none', 'talk', 'offer', 'no'], interview: ['offer', 'no'], offer: [], closed: ['talk', 'offer', 'up'] }[j.stage] || []; if (news.length) part(j.stage === 'closed' ? 'Did they write back?' : 'Any news?', [row(news.map(function (x) { var a = NEWS[x]; return go_(a[0], function () { told(j, a[1], a[2], a[3]); }, 'news-' + x); }))], 'jp-news');
      if (j.follow_up && !d && j.stage !== 'closed') part('', [el('p', '', 'We remind you on ' + sayDay(j.follow_up) + '.')]);
      if (j.stage === 'saved' && matchOn && root.ATSJobMatch && j.posting.trim().length >= 100) { var m = el('div'); part('Your match', [m]); small_ = root.ATSJobMatch.mount(m, matchJob(j), { resumeText: latest(), small: true }); }
      if (gave) { var dl = el('dl', 'ap__sent'), det = el('details', 'jp-sent'), sum = el('summary', '', 'See the answers'); gave.rows.forEach(function (r) { var w = el('div'); w.append(el('dt', '', r[0]), el('dd', r[1] === 'Left empty' ? 'is-empty' : '', r[1])); dl.append(w); }); det.append(sum, dl); }
      if (res || gave) part(gave ? 'What we sent' : 'Your resume', [res ? el('p', '', o.nameOf(res).main + (o.hasLetter(res.id) ? ', with a cover letter' : '')) : null, res ? row([go_('Open the resume', function () { o.show(res.id); }, 'res')]) : null, gave ? det : null]);
      if (rest) part('Your notes', [el('p', 'jp-notes', rest)]);
      part('', [row([url && !(k[0] === 'site' && askSent !== j.id) ? off('See the posting', url) : null, to('Open the full page', hash(j.id), 'page')])], 'jp-end');
      panel.replaceChildren(bar, box_); if (held) { var n = panel.querySelector('[data-key="' + held + '"]') || h; n.focus({ preventScroll: true }); }
    }
    root.addEventListener('hashchange', function (e) { if (/#jobs\//.test(e.newURL) && !/#jobs\//.test(e.oldURL)) cameHere = !/#job\//.test(e.oldURL) || cameHere; routePanel(); });

    function hold(b, f) { if (b.getAttribute('aria-disabled')) return; b.setAttribute('aria-disabled', 'true'); Promise.resolve(f()).then(end, end); function end() { b.removeAttribute('aria-disabled'); } }
    function matchJob(j) {      // what the match and the job's page are given
      var t = j.resumeId ? o.text(j.resumeId) : '', r = j.resumeId && o.resumes().filter(function (x) { return x.id === j.resumeId; })[0];
      return Object.assign({}, j, { resume: r ? { id: r.id, title: o.nameOf(r).main, created_at: r.created_at, text: t, pdf: pdfs[r.id] && pdfs[r.id].resume_pdf_base64 } : null, letter: r && o.hasLetter(r.id) ? { text: o.letter(r.id) || '', pdf: pdfs[r.id] && pdfs[r.id].cover_pdf_base64 } : null });
    }
    // the real pages of the resume, the same file the download gives. Until they are here, and when they cannot come, the page shows the words.
    // Asked once for each resume in a visit, also when it fails: then the words stay, without a message.
    var pdfs = {}, askedFor = {};
    function pages(rid) { if (!rid || askedFor[rid] || !o.files) return; askedFor[rid] = true; o.files(rid).then(function (d) { pdfs[rid] = d; refreshJob(); }, function () {}); }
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
    var wantFind = false;      // under Jobs for you when the person has that tab, else at the end of this one
    function drawFind() {
      var part = $('findPart'), w = findWords(), feed = document.documentElement.hasAttribute('data-feed'), home_ = feed ? $('feedView').parentNode : $('jobsHome'); if (part.parentNode !== home_) { if (feed) $('feedView').after(part); else home_.append(part); }
      part.hidden = !w.title && !wantFind || !feed && !wantFind && o.steps.on();
      if (part.hidden || !root.ATSFindJobs) return;
      if (finder) finder.update(w); else finder = root.ATSFindJobs.mount($('findHost'), w);
    }
    $('emptyFind').addEventListener('click', function () { if (document.documentElement.hasAttribute('data-feed')) { location.hash = '#feed'; return; } wantFind = true; load('/assets/find-jobs.js').then(function () { drawFind(); var i = $('findHost').querySelector('input'); $('findPart').scrollIntoView({ block: 'center', behavior: 'instant' }); if (i) i.focus({ preventScroll: true }); }, function () { o.say('That did not load. Check your connection and try again.'); }); });
    function draw() {
      drawList(); o.steps.draw(); drawPanel(); drawFind();
      $('proLine').hidden = o.open || !!o.trouble;
      $('jobsEmpty').hidden = !(o.open && !o.trouble && !store.failed && !waiting && listPart.hidden);
    }

    // ================================================================ the page of one job
    var home = $('jobsHome'), jobHost = $('jobHost'), wait = $('jobWait'), gone = $('jobGone');
    function shut() {
      turn++; if (blocks) { blocks.match.destroy(); blocks.emails.destroy(); blocks = null; }
      if (page) { var p = page; page = null; home.hidden = false; p.destroy(); }
      openId = ''; jobHost.hidden = true; wait.hidden = true; gone.hidden = true; home.hidden = false;
    }
    async function openJob(id, email, from) {
      if (openId === id && (page || !gone.hidden)) return; if (openId) shut();
      var me = ++turn; openId = id;
      var j = o.open && !o.trouble && !store.failed ? store.get(id) : null;
      if (!j) {
        home.hidden = true; gone.hidden = false; wait.hidden = true;
        $('jobGoneWords').textContent = o.trouble || store.failed ? 'We could not load this job. It is still saved.' : !o.open ? 'The list of jobs is part of Pro.' : 'This job is not in your list. It may have been removed.';
        return;
      }
      var ready = root.ATSJobPage && root.ATSJobEmails && root.ATSJobMatch, texts = o.texts([j.resumeId]);
      if (!ready || !o.has(j.resumeId)) {
        home.hidden = true; wait.hidden = false;
        try { await Promise.all([need(PAGE), Promise.race([texts, new Promise(function (r) { setTimeout(r, 4000); })])]); } catch (e) { if (me !== turn) return; wait.hidden = true; gone.hidden = false; $('jobGoneWords').textContent = 'This page did not load. Check your connection and try again.'; return; }
        if (me !== turn) return;
        wait.hidden = true; if (!(j = store.get(id))) { openId = ''; return openJob(id); }
      }
      // the page notes where the list was scrolled to, so the list is back in its place for that moment (nothing is painted in between)
      var mark = document.documentElement; mark.removeAttribute('data-job'); home.hidden = false; root.scrollTo({ top: from, left: 0, behavior: 'instant' });
      jobHost.hidden = false;
      page = root.ATSJobPage.mount(jobHost, matchJob(j), {
        plan: o.pro ? 'pro' : 'free', price: o.price(), reasons: M.REASONS, thanks: true, addLetter: false, editLetter: false, quietPosting: true,
        save: function (patch) { return saveFrom(id, patch); },
        tailor: function () { return o.tailor({ job: store.get(id) }); },
        openResume: function (rid, format) { return format === 'edit' ? o.edit(rid) : o.download(rid, { pdf: 'pdf', word: 'docx', 'letter-pdf': 'letter-pdf', 'letter-word': 'letter-docx' }[format]); },
        remove: function () { remove(id); }, back: back, edit: function () { details(id); }
      });
      home.hidden = true; mark.setAttribute('data-job', ''); root.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (o.applySlot && jobHost.querySelector('.jp__under')) { var ap = el('div'); jobHost.querySelector('.jp__under').after(ap); o.applySlot(ap, j); }
      var m = el('div', 'jp__card'), em = el('div', 'jp__card'); jobHost.querySelector('[data-job-match]').append(m); jobHost.querySelector('[data-job-emails]').append(em);
      blocks = { match: root.ATSJobMatch.mount(m, matchJob(j), { resumeText: latest(), onPosting: function (text, job) { return store.save(job.id, { posting: text }); } }),
        emails: root.ATSJobEmails.mount(em, matchJob(j), { name: o.profile().display_name || '', plan: o.pro ? 'pro' : 'free', upgrade: o.plan }), mail: em };
      pages(j.resumeId);
      if (email) { em.scrollIntoView({ block: 'start', behavior: 'instant' }); var h = em.querySelector('.je-h'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); } }
    }
    function saveFrom(id, patch) {
      fresh[id] = Date.now(); return store.save(id, patch, true).catch(function (e) {
        if (store.isLeaving(id)) return;                    // it is being removed: its last words went first, nothing to say
        var j = store.get(id), name = j ? M.nameOf(j) : 'This job';
        if (e.message === 'gone') o.say('This job was deleted in another tab, so the change was not saved.');
        else if (e.message === 'changed') o.say(name + ' was also changed in another tab. Your words are still here.', [['Keep mine', function () { store.save(id, patch, true).catch(function () {}); }]]);
        else if (openId !== id) o.say(name + ': your last change is not saved yet.', ways(e, function () { saveFrom(id, patch); }), true);
        else if (root.ATSSignedOut(e)) o.say(trouble(e) + ' Your words are still here.', [['Sign in', signIn]], true);
        throw e;
      });
    }
    function back() {
      if (openId && jobHost.querySelector('.jp__leave button')) store.forget(openId);
      // the list is back at the press; the address follows (Safari takes a third of a second for it)
      var here = came; if (openId) { document.documentElement.removeAttribute('data-job'); shut(); }
      if (here) history.back(); else { history.replaceState({}, '', location.pathname + location.search); route(); }
    }
    $('jobGoneBack').addEventListener('click', back);
    function refreshJob() { if (!page) return; var j = store.get(openId); if (!j) { if (!store.isLeaving(openId)) back(); return; } pages(j.resumeId); j = matchJob(j); page.update(j); blocks.match.update(j, { resumeText: latest() }); blocks.emails.update(j); }
    var wantEmail = false;
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#job/"]'); if (a) wantEmail = !!a.dataset.email; }, true);
    function route() {
      if (/^#edit\//.test(location.hash)) return;            // the editor lies over it (assets/dash-view.js): the job stays as it is
      var m = /^#job\/(.+)$/.exec(location.hash), id = ''; try { id = m ? decodeURIComponent(m[1]) : ''; } catch (e) {}
      var from = openId ? 0 : root.scrollY; document.documentElement.toggleAttribute('data-job', !!id);
      if (!id) { came = false; if (openId) shut(); return; }
      var email = wantEmail; wantEmail = false; openJob(id, email, from);
    }
    root.addEventListener('hashchange', function (e) { if (/#job\//.test(e.newURL) && !/#(job|edit)\//.test(e.oldURL)) came = true; route(); });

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
      function shutIt() { d.close(); d.remove(); document.body.style.overflow = ''; var b = jobHost.querySelector('.jp__change'); if (b) b.focus({ preventScroll: true }); }
      d.addEventListener('cancel', function (e) { e.preventDefault(); leave(); });
      f.addEventListener('input', function (e) { note.textContent = ''; e.target.removeAttribute('aria-invalid'); });
      function bad(k, words) { note.textContent = words; inputs[k].setAttribute('aria-invalid', 'true'); inputs[k].focus(); }
      f.addEventListener('submit', async function (e) {
        e.preventDefault(); if (busy) return; var c = changed();
        ['title', 'company'].forEach(function (k) { if (k in c) c[k] = c[k].trim(); });
        if (!inputs.title.value.trim() && !inputs.company.value.trim()) return bad('title', 'A job needs a title or a company.');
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
      later(['jobs', 'job', 'feed'], function () { load('/assets/find-jobs.js').then(drawFind, function () {}); });
      o.texts(jobs.map(function (j) { return j.resumeId; })).then(function () { return some ? new Promise(function (ok) { later(['jobs', 'job'], ok); }).then(function () { return need(MATCH); }) : null; }).then(function () { if (root.ATSJobMatch) { matchOn = true; drawPanel(); } refreshJob(); if (o.open && jobs.length) later(['jobs', 'job'], function () { need(PAGE).catch(function () {}); }); }).catch(function () {});
    }

    // Signing out asks here first (assets/account-menu.js): is something not on the server, one more try to save it (a few seconds at most), and letting go of it.
    root.ATSJobsPage.leaving = {
      unsaved: function () { return !!(store.unsaved().length || page && page.waiting && page.waiting()); },
      settle: function () {
        if (root.navigator.onLine === false) return Promise.resolve();
        return Promise.race([(async function () { if (page && page.flush && !store.conflict(openId)) await page.flush(); await store.settle(); })().catch(function () {}), new Promise(function (ok) { setTimeout(ok, 5000); })]);
      },
      quit: function () { quit = true; store.quit(); }
    };

    store.onChange(function () { draw(); refreshJob(); if (!matchOn && store.jobs().some(function (j) { return j.posting.trim().length >= 100; })) need(MATCH).then(function () { matchOn = true; drawPanel(); }, function () {}); });
    draw();
    return { draw: draw, second: second, live: live, route: function () { route(); routePanel(); }, changed: function (rid) { delete pdfs[rid]; delete askedFor[rid]; draw(); refreshJob(); }, warm: warm, ask: function (q) { asks = q; drawList(); }, plain: function () { return board.rest() && !kept.past && !query && !openId && !shownId && !waiting && $('addPart').hidden; }, refresh: function () { draw(); refreshJob(); } };
  }
  root.ATSJobsPage = { mount: mount };
})(window);
