/* assets/jobs-page.js (12-30): the tab Applications of the dashboard: what needs the person, what is going out (assets/apply.js), then Sent, Saved and Closed, and
 * the page of one job. It draws from the one store in assets/jobs.js and never reads or writes a table itself. The pieces it puts in place:
 *   job-page.js (one job), job-match.js + posting-match.js (the match), job-emails.js + job-emails-texts.js (the emails), find-jobs.js.
 * They load after the page is on the screen, so the list does not wait for them.
 *
 * ATSJobsPage.mount(o): o = { store, open: may this person use the tracker, trouble: '' | 'plan' | 'jobs', pro, profile(), resumes(), lastResume(),
 *   text(id) -> the words of a saved resume or '', hasLetter(id), letter(id), nameOf(r), price() -> '' | ', $1' | ', 1 credit', cost() a line,
 *   files(id) -> Promise of a resume's made files, tailor({ job, posting, resume }), show(id) opens a resume, download(id, format), edit(id), plan(), fmtDate, say(text, actions), steps() }
 * All stored text is set as text, never as HTML. */
(function (root) {
  'use strict';
  var M = root.ATSJobs.model, FEW = root.innerWidth < 640 ? 6 : 10, DUE_FEW = 3, SEARCH_FROM = 8, V = '?v=20261230pdf';
  var ICON = {
    go: 'M5 12h13M13 6l6 6-6 6', day: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
    find: 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.5-4.5', check: 'm5 12 5 5 9-10', page: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5'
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
      if (css) { e.rel = 'stylesheet'; e.href = src + V; } else { e.async = false; e.src = src + V; }
      e.onload = yes; e.onerror = function () { delete got[src]; e.remove(); no(new Error('piece')); };
      document.head.append(e);
    });
  }
  function need(list) { return Promise.all(list.map(function (n) { return load('/assets/' + n); })); }
  var MATCH = ['posting-match.js', 'job-match.js'], PAGE = ['job-page.css', 'job-emails.css', 'job-page.js', 'job-emails-texts.js', 'job-emails.js'].concat(MATCH);

  function mount(o) {
    var store = o.store, uid = o.uid, filter = 'all', query = '', more_ = {}, closedOpen = false, asked = '', allDue = false, rows = {}, matchOn = false, openId = '', page = null, blocks = null, turn = 0, came = false;
    var today = function () { return root.ATSDate.today(); }, sayDay = function (v) { return o.fmtDate(M.moment(v)); };
    var trouble = function (e) { return root.ATSFriendlyError(e, 'save'); };

    // ================================================================ changes, with a way back
    function set(id, changes, done, again) {
      return store.save(id, changes).then(function () { if (done) done(); }, function (e) {
        var j = store.get(id);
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
      var name = M.nameOf(job), at = store.jobs().findIndex(function (j) { return j.id === id; });
      store.drop(id).catch(function (e) { if (!store.isLeaving(id)) o.say(name + ' was not removed. ' + root.ATSFriendlyError(e, 'delete'), ways(e, function () { remove(id); }), true); });
      if (openId === id) back();
      setTimeout(function () { var f = document.activeElement; if (!f || f === document.body || f.getAttribute('role') === 'tab') focusNear(at); }, 120);
      o.say(name + ' is removed.', [['Undo', function () { putBack(id, name); }]]);
    }
    function putBack(id, name) {
      store.undrop(id).catch(function (e) { o.say(name + ' did not come back yet. ' + trouble(e), ways(e, function () { putBack(id, name); }), true); });
      var a = rows[id] && rows[id].name; if (a && a.isConnected) a.focus({ preventScroll: true }); o.say('It is back in your list.');
    }
    function focusNear(at) { var all = groupsEl.querySelectorAll('.jr__name'), a = all[Math.min(at, all.length - 1)]; if (a) a.focus({ preventScroll: true }); }

    // ================================================================ what needs doing today
    var todayPart = $('todayPart'), todayList = $('todayList'), asks = [], dueN = 0;
    function dueWords(j, d, brief) {
      if (brief && d.kind === 'interview' && j.stage === 'interview') return d.days ? 'Tomorrow' : 'Today';
      if (d.kind === 'interview') { var t = !brief && j.interview_at.length > 10 ? ' at ' + M.moment(j.interview_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') : ''; return (d.days ? 'Interview tomorrow' : 'Interview today') + t; }
      if (d.kind === 'thank') return 'Send a thank-you note';
      return d.days ? 'Follow up, ' + (d.days === -1 ? '1 day' : -d.days + ' days') + ' late' : 'Follow up today';
    }
    function drawToday() {
      var due = o.open && !store.failed ? M.dueList(store.jobs(), today()) : [], had = todayPart.contains(document.activeElement) && document.activeElement.dataset.key;
      todayPart.hidden = !due.length && !asks.length; dueN = due.length + asks.length; count();
      if (todayPart.hidden) { todayList.replaceChildren(); return; }
      var items = asks.map(askItem).concat((allDue ? due : due.slice(0, DUE_FEW)).map(function (x) {
        var j = x.job, li = el('li', 'due due--' + x.due.kind), text = el('span', 'due__text'), a = el('a', 'due__job', M.nameOf(j)), acts = el('span', 'due__acts');
        a.href = hash(j.id); a.dataset.key = 'due-' + j.id; text.append(el('strong', '', dueWords(j, x.due)), a);
        var pic = el('span', 'due__icon'); pic.append(icon(x.due.kind === 'interview' ? 'day' : 'mail'));
        if (x.due.kind === 'interview') { var p = el('a', 'job-btn', 'Open'); p.href = hash(j.id); p.setAttribute('aria-label', 'Open: ' + M.nameOf(j)); acts.append(p); }
        else {
          var w = el('a', 'job-btn job-btn--main', 'Write it'); w.href = hash(j.id); w.dataset.email = '1'; w.setAttribute('aria-label', 'Write it: ' + M.nameOf(j));
          var d = button('job-btn', 'Done', function () { doneWith(x); }); d.dataset.key = 'done-' + j.id; d.setAttribute('aria-label', 'Done: ' + M.nameOf(j)); acts.append(w, d);
        }
        li.append(pic, text, acts); return li;
      }));
      todayList.replaceChildren.apply(todayList, items);
      var more = $('todayMore'); more.hidden = due.length <= DUE_FEW; more.textContent = allDue ? 'Show fewer' : 'Show ' + (due.length - DUE_FEW) + ' more'; more.setAttribute('aria-expanded', String(allDue));
      if (had) { var to = todayPart.querySelector('[data-key="' + root.CSS.escape(had) + '"]') || todayPart.querySelector('[data-key]') || $('todayTitle'); to.focus({ preventScroll: true }); }
    }
    $('todayMore').addEventListener('click', function () { allDue = !allDue; drawToday(); });
    // a resume that may belong to a job: the person says so
    function askItem(q) {
      var li = el('li', 'due due--ask'), text = el('span', 'due__text'), acts = el('span', 'due__acts'), pic = el('span', 'due__icon'), n = o.nameOf(q.resume), a = button('due__job', [n.main, n.sub].filter(Boolean).join(', ') + ', ' + o.fmtDate(q.resume.created_at), function () { o.show(q.resume.id); }); a.classList.toggle('name-wait', !!n.pending);
      pic.append(icon('page')); text.append(el('strong', '', 'Is this your resume for ' + M.nameOf(q.job) + '?'), a);
      acts.append(button('job-btn job-btn--main', 'Yes, add it', function () { q.yes(); }), button('job-btn', 'No', function () { q.no(); }));
      li.append(pic, text, acts); return li;
    }

    // ================================================================ Add a job. The box works before the account is in; this gives it its meaning.
    var box = $('addText'), more = $('addMore'), tIn = $('addTitle_'), cIn = $('addCompany'), hint = $('addHint'), msg = $('addMsg'), go = $('addGo'), form = $('addForm'), DRAFT = 'atsAddJob', mine = { title: false, company: false }, read = M.readPaste(''), adding = false, quit = false;
    function keepDraft() {
      if (quit) return;
      try { if (box.value.trim() || tIn.value || cIn.value) sessionStorage.setItem(DRAFT, JSON.stringify({ user: uid, text: box.value, title: tIn.value, company: cIn.value, mine: mine, sent: form.elements.sent.value })); else sessionStorage.removeItem(DRAFT); } catch (e) {}
    }
    function grow() { box.style.height = ''; if (box.value) box.style.height = Math.min(260, box.scrollHeight + 4) + 'px'; }
    function readBox() {
      read = M.readPaste(box.value); msg.textContent = '';
      if (!mine.title) tIn.value = read.title;
      if (!mine.company) cIn.value = read.company;
      var some = !!read.kind, link = read.kind === 'link';
      more.hidden = !some; $('addFields').hidden = !o.open;
      if (!o.open) {
        go.textContent = 'Tailor my resume' + o.price();
        hint.textContent = !some ? '' : link ? 'We can\u2019t open links from here. Open the posting, copy its text and paste it here.' : read.kind === 'title' ? 'Paste the posting itself, so your resume can use its words.' : read.title ? 'We read this as ' + M.nameOf(read) + '.' : 'Got it. We bring this posting along.';
      } else {
        go.textContent = 'Save this job';
        hint.textContent = !some ? '' : read.cut ? 'This is very long, so we keep the first 20,000 characters.' : link ? 'Now paste the posting\u2019s text under the link. Your match needs it.'
          : read.kind === 'title' ? 'You can add the posting later, on the job\u2019s own page.' : read.title && read.company ? 'We read these from the posting. Correct them if they are off.' : read.title ? 'We could not find the company. Add it if you know it.' : read.company ? 'We could not find the job title. Add it here.' : 'We could not find the title or the company. Add them here.';
      }
      grow(); keepDraft();
    }
    function openAdd(on) { $('addPart').hidden = !on; $('addOpen').setAttribute('aria-expanded', String(on)); }
    function clearBox() { box.value = tIn.value = cIn.value = ''; mine = { title: false, company: false }; form.elements.sent.value = 'no'; readBox(); }
    box.addEventListener('input', readBox);
    // A link alone holds no posting: the next line is ready for the text, right after the paste.
    box.addEventListener('paste', function () { setTimeout(function () {
      if (read.kind !== 'link' || /\n$/.test(box.value)) return;
      box.value = box.value.trim() + '\n'; readBox(); box.style.height = '104px'; box.focus(); box.setSelectionRange(box.value.length, box.value.length);
    }); });
    [[tIn, 'title'], [cIn, 'company']].forEach(function (x) { x[0].addEventListener('input', function () { mine[x[1]] = !!x[0].value.trim(); msg.textContent = ''; keepDraft(); }); });
    form.addEventListener('change', keepDraft);
    $('addClear').addEventListener('click', function () { clearBox(); box.focus(); });
    form.addEventListener('submit', async function (e) {
      e.preventDefault(); if (adding) return;
      if (!o.open) {
        if (read.kind !== 'posting' || read.posting.length < 50) { msg.textContent = 'Paste the posting\u2019s text first, at least a paragraph.'; box.focus(); return; }
        adding = true; go.disabled = true; try { await o.tailor({ posting: read.posting }); } finally { adding = false; go.disabled = false; } return;
      }
      var title = tIn.value.trim(), company = cIn.value.trim();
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
        await store.add(id, fields); delete form.dataset.id; delete form.dataset.twin; clearBox(); filter = 'all'; query = findIn.value = ''; more_ = {}; draw(); openAdd(false);
        o.say(sent ? 'Saved as applied.' : 'Job saved.', [sent ? ['Follow up in a week', function () { set(id, { follow_up: inAWeek() }, function () { o.say('Follow-up set for ' + sayDay(store.get(id).follow_up) + '.'); }); }] : ['Open it', function () { location.hash = hash(id); }]]);
        if (rows[id]) rows[id].name.focus();
      } catch (er) { msg.textContent = 'The job was not saved. ' + trouble(er) + ' Nothing you typed is lost.'; }
      adding = false; go.removeAttribute('aria-disabled'); go.textContent = 'Save this job';
    });
    (function () {
      var d = null; try { d = JSON.parse(sessionStorage.getItem(DRAFT) || 'null'); if (d && d.user !== uid) { sessionStorage.removeItem(DRAFT); d = null; } } catch (e) {}
      if (d && (!box.value || box.value === box.defaultValue)) { box.value = d.text; tIn.value = d.title; cIn.value = d.company; mine = d.mine || mine; if (d.sent) form.elements.sent.value = d.sent; }
      readBox(); if (!o.open) { openAdd(true); $('addOpen').hidden = true; } else if (box.value) openAdd(true);
    })();

    // ================================================================ the list
    var listPart = $('listPart'), groupsEl = $('jobsGroups'), chips = $('stageChips'), findIn = $('jobsFind'), noneEl = $('jobsNone');
    var GROUPS = [['sent', 'Sent', ['offer', 'interview', 'applied']], ['saved', 'Saved', ['saved']], ['closed', 'Closed', ['closed']]], groups = {}, PILL_FROM = 8;
    // One button for each row, the one that fits: saved, the way to apply; sent, "Any news?"; everything else opens the job
    function doFor(j) {
      if (j.stage === 'applied') return ['news', 'Any news?']; if (j.stage !== 'saved') return ['open', 'Open'];
      if (o.applyFor && o.applyFor.can(j)) return ['apply', 'Apply']; if (!j.resumeId) return ['tailor', 'Tailor my resume' + o.price()]; return j.url ? ['site', 'Apply'] : ['open', 'Open'];
    }
    function when(j) {
      if (j.stage === 'saved') return 'Saved ' + o.fmtDate(j.created_at);
      if (j.stage === 'closed') return j.reason ? M.labelOf(M.REASONS, j.reason) : j.applied ? 'Sent ' + sayDay(j.applied) : '';
      if (j.interview_at && j.stage === 'interview') return sayDay(j.interview_at);
      return j.applied ? 'Sent ' + sayDay(j.applied) : '';
    }
    function standOf(j) { return j.stage === 'applied' ? 'No news yet' : j.stage === 'interview' ? 'Interview' : j.stage === 'offer' ? 'Offer' : ''; }
    function rowFor(j) {
      var r = rows[j.id];
      if (!r) {
        r = rows[j.id] = { node: el('li', 'jr'), name: el('a', 'jr__name'), title: el('span', 'jr__title'), co: el('span', 'jr__co'), match: el('span', 'jr__match'), stand: el('span', 'jr__stand'), stage: el('span', 'jr__stage'), when: el('span', 'jr__when'), act: el('span', 'jr__act'), box: null, kind: '' };
        r.node.dataset.job = j.id; r.name.href = hash(j.id); r.name.dataset.key = 'open-' + j.id; r.name.append(r.title, r.co); r.stand.append(r.stage, r.when); r.node.append(r.name, r.match, r.stand, r.act);
      }
      var d = M.dueOf(j, today()), todo_ = doFor(j), kind = todo_.join('|');
      r.title.textContent = j.title || (j.company ? 'Job at ' + j.company : 'Untitled job'); r.co.textContent = j.title ? j.company : ''; r.co.hidden = !r.co.textContent;
      r.node.className = 'jr jr--' + j.stage; r.stage.textContent = standOf(j); r.stage.hidden = !r.stage.textContent;
      r.when.textContent = d ? dueWords(j, d, true) : when(j); r.when.classList.toggle('is-due', !!d);
      var no = store.notRemoved(j.id) || store.notBack(j.id), undone = !!store.notBack(j.id); if (r.no && r.no.why !== no) { r.no.remove(); r.no = null; }
      if (no && !r.no) { r.no = el('p', 'jr__no'); r.no.why = no; r.no.setAttribute('role', 'status'); r.no.append(el('span', '', undone ? 'Not saved again yet. ' + trouble(no) + ' ' : 'Not removed. ' + root.ATSFriendlyError(no, 'delete') + ' ')); ways(no, function () { if (undone) putBack(j.id, M.nameOf(j)); else remove(j.id); }).forEach(function (w) { r.no.append(button('jobs-more', w[0], w[1])); }); r.node.append(r.no); }
      if (r.kind !== kind) {
        var had = r.act.contains(document.activeElement), b;
        if (todo_[0] === 'open') { b = el('a', 'job-btn jr__btn', todo_[1]); b.href = hash(j.id); }
        else if (todo_[0] === 'site') { b = el('a', 'job-btn jr__btn', todo_[1]); b.href = M.webLink(j.url) || hash(j.id); b.target = '_blank'; b.rel = 'noopener noreferrer'; b.addEventListener('click', function () { setTimeout(function () { ask(j.id, 'sent'); }, 300); }); }
        else b = button('job-btn jr__btn', todo_[1], function () { var x = store.get(j.id); if (todo_[0] === 'news') return ask(j.id, asked === j.id ? '' : 'news'); hold(b, function () { return todo_[0] === 'apply' ? o.applyFor.press(x) : o.tailor({ job: x }); }); });
        r.act.replaceChildren(b); r.kind = kind; if (had) b.focus({ preventScroll: true });
      }
      r.act.firstChild.setAttribute('aria-label', r.act.firstChild.textContent + ': ' + M.nameOf(j));
      if (todo_[0] === 'news') r.act.firstChild.setAttribute('aria-expanded', String(asked === j.id && askKind === 'news')); drawAsk(r, j);
      if (j.stage === 'saved') { r.match.hidden = false; drawMatch(r, j); } else { r.match.hidden = true; if (r.box) { r.box.destroy(); r.box = null; } }
      return r;
    }
    // "Any news?": the answers stand under the row, one tap each, and every one has a way back
    var askKind = '';
    function ask(id, kind) { var was = asked; asked = kind ? id : ''; askKind = kind; [was, id].forEach(function (x) { var j = x && store.get(x); if (j && rows[x]) rowFor(j); }); if (kind && rows[id] && rows[id].ask) rows[id].ask.querySelector('button').focus({ preventScroll: true }); }
    function drawAsk(r, j) {
      var on = asked === j.id && (askKind === 'news' ? j.stage === 'applied' : j.stage === 'saved'), key = on ? askKind : ''; if ((r.askKey || '') === key) return; r.askKey = key; if (r.ask) { r.ask.remove(); r.ask = null; } if (!on) return;
      var box_ = r.ask = el('div', 'jr__ask'), was = { stage: j.stage, reason: j.reason, follow_up: j.follow_up, applied: j.applied };
      function said(changes, words, more) { asked = ''; set(j.id, changes, function () { o.say(words, (more || []).concat([['Undo', function () { set(j.id, was); }]])); var b = rows[j.id] && rows[j.id].name; if (b && b.isConnected) b.focus({ preventScroll: true }); }, function () { said(changes, words, more); }); }
      box_.setAttribute('role', 'group'); box_.setAttribute('aria-label', askKind === 'news' ? 'Any news from ' + (j.company || 'them') + '?' : 'Did you apply?');
      if (askKind === 'news') box_.append(button('job-btn', 'Nothing yet', function () { said({ follow_up: inAWeek() }, 'We remind you in a week.'); }), button('job-btn', 'They want to talk', function () { said({ stage: 'interview' }, 'Good news. It stands as an interview now.', [['Add the day', function () { location.hash = hash(j.id); }]]); }), button('job-btn', 'They made an offer', function () { said({ stage: 'offer' }, 'Congratulations. It stands as an offer now.'); }), button('job-btn', 'They said no', function () { said({ stage: 'closed', reason: 'rejected' }, 'Moved to Closed.'); }));
      else box_.append(el('strong', '', 'Did you apply?'), button('job-btn', 'Yes', function () { said({ stage: 'applied', applied: today() }, 'Moved to Sent.'); }), button('job-btn', 'Not yet', function () { ask(j.id, ''); rows[j.id].act.firstChild.focus({ preventScroll: true }); }));
      r.node.append(box_);
    }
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
    function drawMatch(r, j) {
      if (j.posting.trim().length < 100) { if (r.box) { r.box.destroy(); r.box = null; } if (r.match.dataset.none !== j.stage) { r.match.dataset.none = j.stage; r.match.replaceChildren(el('span', 'jr__nomatch', 'Add the posting to see your match')); } return; }
      if (!matchOn) { delete r.match.dataset.none; if (!r.box) r.match.replaceChildren(); return; }
      if (r.box) return r.box.update(matchJob(j), { resumeText: latest(), small: true });
      delete r.match.dataset.none; r.match.replaceChildren(); r.box = root.ATSJobMatch.mount(r.match, matchJob(j), { resumeText: latest(), small: true });
    }
    function drawList() {
      var jobs = store.jobs().filter(function (j) { return !(o.apart && o.apart(j.id)); }), on = o.open && !store.failed && !o.trouble && jobs.length > 0;
      listPart.hidden = !on && !(o.trouble || (o.open && store.failed));
      $('jobsTrouble').hidden = !(o.trouble || (o.open && store.failed)); $('jobsReal').hidden = !on;
      $('jobsCount').textContent = '';
      if (!on) { $('jobsTroubleWords').textContent = o.trouble === 'plan' ? 'We could not check your plan, so your jobs are not shown. Nothing was changed.' : 'We could not load your jobs. They are still saved.'; return; }
      var many = {}; jobs.forEach(function (j) { many[j.stage] = (many[j.stage] || 0) + 1; }); var kinds = Object.keys(many).length;
      if (filter !== 'all' && !many[filter] && !query) filter = 'all'; if (jobs.length < PILL_FROM && !query) filter = 'all';
      [].forEach.call(chips.children, function (c) { var k = c.dataset.stage, n = k === 'all' ? jobs.length : many[k] || 0; c.lastChild.textContent = n; c.setAttribute('aria-pressed', String(k === filter)); c.hidden = !n; });
      chips.hidden = jobs.length < PILL_FROM || kinds < 2; $('jobsFindRow').hidden = jobs.length < SEARCH_FROM && !query; $('jobsTools').hidden = chips.hidden && $('jobsFindRow').hidden;
      var hits = jobs.filter(function (j) { return (filter === 'all' || j.stage === filter) && M.matches(j, query); }).sort(function (a, b) { return !!(store.notRemoved(b.id) || store.notBack(b.id)) - !!(store.notRemoved(a.id) || store.notBack(a.id)); });
      GROUPS.forEach(function (d) {
        var g = groups[d[0]], mine_ = []; d[2].forEach(function (s) { mine_ = mine_.concat(hits.filter(function (j) { return j.stage === s; })); });      // what moves first: an offer, an interview, then the rest
        var shut_ = d[0] === 'closed' && !closedOpen && filter !== 'closed' && !query, few = shut_ ? [] : more_[d[0]] ? mine_ : mine_.slice(0, FEW); g.node.hidden = !mine_.length; g.n.textContent = mine_.length; g.list.hidden = shut_; if (g.fold) g.fold.setAttribute('aria-expanded', String(!shut_));
        few.forEach(function (j, i) { var n = rowFor(j).node; if (g.list.children[i] !== n) g.list.insertBefore(n, g.list.children[i] || null); }); while (g.list.children.length > few.length) g.list.lastElementChild.remove();
        g.more.hidden = shut_ || mine_.length <= FEW; g.more.textContent = more_[d[0]] ? 'Show fewer' : 'Show all ' + mine_.length; g.more.setAttribute('aria-expanded', String(!!more_[d[0]]));
      });
      Object.keys(rows).forEach(function (id) { if (!store.get(id)) { if (rows[id].box) rows[id].box.destroy(); delete rows[id]; } });
      noneEl.hidden = !!hits.length; if (!hits.length) $('jobsNoneWords').textContent = 'No job matches \u201c' + query + '\u201d' + (filter === 'all' ? '' : ' in ' + pill(filter)) + '. ';
    }
    function pill(s) { return s === 'applied' ? 'Sent' : s === 'all' ? 'All' : M.labelOf(M.STAGES, s); }
    chips.replaceChildren(); groupsEl.replaceChildren();      // a refresh starts from the last frame (so-attrib.js), so what was drawn then goes
    ['all', 'applied', 'interview', 'offer', 'saved', 'closed'].forEach(function (s) { var b = button('stage-chip', pill(s) + ' ', function () { filter = s; more_ = {}; drawList(); }); b.dataset.stage = s; b.setAttribute('data-off-at-rest', ''); b.append(el('b', '', '0')); chips.append(b); });
    GROUPS.forEach(function (d) {
      var g = groups[d[0]] = { node: el('section', 'grp grp--' + d[0]), n: el('span', 'grp__n'), list: el('ul', 'jobs-list') }, h = el('h2'); h.id = 'grp-' + d[0]; g.node.setAttribute('aria-labelledby', h.id); g.list.id = 'list-' + d[0];
      if (d[0] === 'closed') { g.fold = button('grp__fold', d[1] + ' ', function () { closedOpen = g.list.hidden; if (!closedOpen && filter === 'closed') filter = 'all'; drawList(); }); g.fold.setAttribute('aria-controls', g.list.id); g.fold.append(g.n); h.append(g.fold); } else h.append(d[1] + ' ', g.n);
      g.more = button('jobs-more', '', function () { more_[d[0]] = !more_[d[0]]; drawList(); if (!more_[d[0]]) g.node.scrollIntoView({ block: 'start', behavior: 'instant' }); }); g.node.append(h, g.list, g.more); groupsEl.append(g.node);
    });
    findIn.addEventListener('input', function () { query = findIn.value; more_ = {}; drawList(); });
    $('jobsShowAll').addEventListener('click', function () { query = findIn.value = ''; filter = 'all'; drawList(); findIn.focus(); });
    $('jobsRetry').addEventListener('click', function () {
      var b = this; if (o.trouble === 'plan') return location.reload();
      b.disabled = true; b.textContent = 'Loading'; store.reload().catch(function () { store.failed = true; }).then(function () { b.disabled = false; b.textContent = 'Try again'; draw(); warm(); });
    });

    // ================================================================ the last resume
    function linkedJob(id) { return store.jobs().filter(function (j) { return j.resumeId === id; })[0]; }
    function drawLast() {
      var r = o.lastResume(), part = $('lastPart'), second = $('lastSecond'); part.hidden = !r; if (!r) return;
      var n = o.nameOf(r), j = o.open && !store.failed ? linkedJob(r.id) : null, can = o.open && !store.failed && !o.trouble && !n.derived;      // a resume for no job in particular is not a job
      $('lastTitle').textContent = n.main; $('lastTitle').classList.toggle('name-wait', !!n.pending); $('lastSub').textContent = [n.sub, 'Saved ' + o.fmtDate(r.created_at), o.hasLetter(r.id) ? 'With cover letter' : ''].filter(Boolean).join('\u00a0\u00b7 '); $('lastCost').textContent = o.cost();
      second.textContent = j ? 'Open the job' : can ? 'Save it as a job' : 'Open it';
      second.onclick = function () { if (j) location.hash = hash(j.id); else if (can) hold(second, function () { return fromResume(r); }); else o.show(r.id); };
    }
    $('lastTailor').addEventListener('click', function () { var b = this; hold(b, function () { return o.tailor({ resume: o.lastResume().id }); }); });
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
    // the part on top belongs to assets/apply.js. From here we only read how many need the person, for the number on the tab and for the order
    var top_ = $('applyTop'), wait_ = document.documentElement;
    function count() { var up = top_.hidden ? 0 : top_.querySelectorAll('.ap-list .ap__state--you').length, n = up + dueN, c = $('appsCount'), w = n ? String(n) : ''; if (c.textContent !== w) { c.textContent = w; $('tabJobs').setAttribute('aria-label', 'Applications' + (n ? ', ' + n + (n === 1 ? ' needs you' : ' need you') : '')); } $('jobsHome').classList.toggle('apps-you', !!up); $('todayTitle').textContent = up ? 'Also today' : 'Needs you'; }
    new MutationObserver(function () { if (!top_.hidden) wait_.removeAttribute('data-apply-wait'); count(); if (!store.jobs().length) draw(); }).observe(top_, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
    if (wait_.hasAttribute('data-apply-wait')) setTimeout(function () { wait_.removeAttribute('data-apply-wait'); }, 5000);

    function draw() {
      o.steps.draw(); drawToday(); drawList(); drawLast(); drawFind();
      $('proLine').hidden = o.open || !!o.trouble;
      $('jobsEmpty').hidden = !(o.open && !o.trouble && !store.failed && !store.jobs().length && top_.hidden);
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
      return store.save(id, patch, true).catch(function (e) {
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
      o.texts(jobs.map(function (j) { return j.resumeId; })).then(function () { return some ? new Promise(function (ok) { later(['jobs', 'job'], ok); }).then(function () { return need(MATCH); }) : null; }).then(function () { if (root.ATSJobMatch) { matchOn = true; drawList(); } refreshJob(); if (o.open && jobs.length) later(['jobs', 'job'], function () { need(PAGE).catch(function () {}); }); }).catch(function () {});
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

    store.onChange(function () { draw(); refreshJob(); if (!matchOn && store.jobs().some(function (j) { return j.posting.trim().length >= 100; })) need(MATCH).then(function () { matchOn = true; drawList(); }, function () {}); });
    draw();
    return { draw: draw, route: route, changed: function (rid) { delete pdfs[rid]; delete askedFor[rid]; draw(); refreshJob(); }, warm: warm, ask: function (q) { asks = q; drawToday(); }, plain: function () { return !Object.keys(more_).some(function (k) { return more_[k]; }) && !closedOpen && !asked && !allDue && !query && filter === 'all' && !openId && $('addPart').hidden; }, refresh: function () { draw(); refreshJob(); } };
  }
  root.ATSJobsPage = { mount: mount };
})(window);
