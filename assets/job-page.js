/* job-page.js (12-30): the page for one job on the dashboard. Where you stand with it, and what to do next.
   Needs ats-tokens.css, paper.css, job-page.css, dates.js (ATSDate) and paper.js (ATSPaper) on the page.

   var page = ATSJobPage.mount(host, job, { plan: 'free' | 'pro', save, tailor, openResume, remove, back });
     save(patch)            -> Promise. The patch has only what changed: stage, follow_up, interview_at or notes. A rejection, false or
                               { error } counts as not saved. One save at a time; changes made meanwhile go together in the next one.
     tailor(job)               the main button while there is no tailored resume
     openResume(id, format)    format: 'pdf', 'word', 'edit', and for the letter 'letter-pdf', 'letter-word', 'letter-edit', 'letter-add'
     remove(job)            the host removes it at once, leaves this page and offers Undo.
     edit(job)                 optional: an "Edit details" button beside the posting's link (title, company, link, posting, resume)
     back()                    show the list again and call page.destroy()
   More options: price ('' or ', $1'), said after the main button; reasons [[key, words]], asked when a job is closed; thanks: true asks whether the
   thank-you note is sent (job.thanked, a day); addLetter: false and editLetter: false take away what the site cannot do yet; quietPosting: true leaves
   out the posting's card when there is no text, because the match asks for it.
   page.update(job)            newer data for the SAME job. What the person has changed and not saved yet always wins. Another job: destroy, mount.
   page.destroy()              sends what is still unsaved, empties the host, and puts the list back at the place it was scrolled to.
   Show the host, call mount(), then hide the list: that way its place can be read and the title gets the focus. Mount points: [data-job-match] and [data-job-emails]; update() never touches them.
   Optional: resume.pdf or letter.pdf (base64) draws the file's own pages; without it the saved words are shown on paper.
   This file never calls the network. All stored text goes in as text, never as HTML. */
(function (root) {
  var STAGES = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']];
  var KEYS = ['stage', 'reason', 'thanked', 'follow_up', 'interview_at', 'notes'], TYPING = 700, SLOW = 4000, GIVE_UP = 30000, serial = 0, place = null;
  var ICON = {
    back: 'M15 5l-7 7 7 7', out: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5', down: 'M12 4v11M7 11l5 5 5-5M5 20h14',
    file: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4', pen: 'M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', plus: 'M12 5v14M5 12h14', go: 'M5 12h14M13 6l6 6-6 6', fold: 'M6 9l6 6 6-6'
  };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function icon(name) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'jp__icon'); p.setAttribute('d', ICON[name]); s.append(p); return s;
  }
  function button(cls, words, pic) { var b = el('button', cls); b.type = 'button'; if (pic) b.append(icon(pic)); b.append(el('span', '', words)); return b; }
  function words(v) { return typeof v === 'string' ? v.trim() : ''; }
  function set(node, text) { if (node.textContent !== text) node.textContent = text; }

  // only a web address becomes a link
  function link(v) {
    v = words(v); if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#]|$)/i.test(v)) v = 'https://' + v;
    try { var u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : ''; } catch (_) { return ''; }
  }

  // ---- dates: days are local calendar days (ATSDate); an interview is a moment
  function dayOf(v) { var d = v ? root.ATSDate.parse(v) : null; return d && !isNaN(d) ? d : null; }
  function moment(v) { if (!v) return null; if (/^\d{4}-\d\d-\d\d$/.test(v)) return dayOf(v); var d = new Date(v); return isNaN(d) ? null : d; }
  function away(d) { var n = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5); }
  function say(d, long) {
    var o = long ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' };
    if (d.getFullYear() !== new Date().getFullYear() && Math.abs(away(d)) > 120) o.year = 'numeric';
    return d.toLocaleDateString('en-US', o);
  }
  function dayEnd(v) { var d = dayOf(v); return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) : 0; }
  function days(n) { return n === 1 ? '1 day' : n + ' days'; }
  function clock(v) { return /^\d{4}-\d\d-\d\d$/.test(v) ? '' : ' at ' + moment(v).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' '); }
  function local(v) { var d = moment(v); if (!d) return ''; function p(n) { return (n < 10 ? '0' : '') + n; } return root.ATSDate.format(d) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  function inAWeek() { var d = new Date(); d.setDate(d.getDate() + 7); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; }

  // Where the job stands (the line under the stages) and what to do next. tone: '', 'soon' or 'late'
  function standing(job) {
    var f = dayOf(job.follow_up), n = f ? away(f) : null, i = moment(job.interview_at), w = i ? away(i) : null, has = !!job.resume, made = moment(job.created_at);
    if (job.stage === 'closed') return { now: 'This job is closed.', next: 'Nothing left to do here.', more: 'Your notes and files stay on this page.' };
    if (job.stage === 'offer') return { now: 'You have an offer.', next: 'Read the offer and reply on time.', more: 'Put the pay, the start date and the reply date in your notes.' };
    if (job.stage === 'interview') {
      if (!i) return { now: 'Interview stage. No date added yet.', next: 'Add your interview date.', more: 'Then this page shows how long you have.' };
      var at = clock(job.interview_at), past = at ? i < new Date() : w < 0;
      if (past && job.thanked && i <= dayEnd(job.thanked)) return { now: 'Interviewed ' + (w === 0 ? 'today' : w === -1 ? 'yesterday' : say(i)) + '. Thank-you note sent.', next: !f ? 'Pick a day to follow up.' : n < 0 ? 'Follow up now.' : n === 0 ? 'Send a short follow-up note.' : 'Nothing to do until ' + (n === 1 ? 'tomorrow' : say(f)) + '.', more: f ? n > 0 ? 'If they write first, move the stage above.' : 'Ask where they are with the role.' : 'About a week after the interview works well.', offer: !f, tone: n !== null && n < 0 ? 'late' : n === 0 ? 'soon' : '' };
      if (past) return { thank: true, now: 'Interviewed ' + (w === 0 ? 'today' : w === -1 ? 'yesterday' : say(i)) + '.', next: 'Send a thank-you note.', more: n !== null && n < 0 ? 'Your follow-up is ' + days(-n) + ' late too.' : f ? 'Then follow up ' + (n === 0 ? 'today' : say(f)) + ' if you have not heard back.' : 'Then pick a day to follow up.', tone: n !== null && n < 0 ? 'late' : '' };
      return { now: 'Interview ' + (w === 0 ? 'today' : w === 1 ? 'tomorrow' : say(i, true)) + at + '.', next: w <= 1 ? 'Get ready for your interview.' : 'You have ' + days(w) + ' to prepare.', more: has ? 'Read your resume and the posting once more.' : 'Read the posting once more and note your questions.', tone: w <= 1 ? 'soon' : '' };
    }
    if (job.stage === 'applied') {
      if (!f) return { now: 'Applied. No follow-up date yet.', next: 'Pick a day to follow up.', more: 'About a week after you apply works well.', offer: true };
      if (n < 0) return { now: 'Applied. Your follow-up is ' + days(-n) + ' late.', next: 'Follow up now.', more: 'Send a short note, then pick a new date or clear this one.', tone: 'late' };
      if (n === 0) return { now: 'Applied. Follow up today.', next: 'Send a short follow-up note.', more: 'Ask where they are with the role.', tone: 'soon' };
      return { now: 'Applied. Follow up ' + (n === 1 ? 'tomorrow' : say(f, true)) + '.', next: 'Nothing to do until ' + (n === 1 ? 'tomorrow' : say(f)) + '.', more: 'If they write first, move the stage above.' };
    }
    return { now: 'Saved' + (made ? ' ' + say(made) : '') + (has ? '. Your resume is ready.' : '. No tailored resume yet.'), next: has ? 'Apply with this resume.' : 'Tailor your resume, then apply.', more: 'When you have applied, tap Applied above.' };
  }

  // ---- the saved words on ATSPaper's sheet. It draws 90 lines at a time and makes the first one the name, so longer text goes in by parts.
  function onPaper(host, text, letter) {
    var lines = text.split(/\r\n?|\n/).filter(function (l) { return l.trim(); }), sheet;
    for (var at = 0; at < lines.length; at += 80) {
      var part = lines.slice(at, at + 80).join('\n'), skip = letter || at > 0, box = at ? el('div') : host;
      root.ATSPaper.wait(box, { text: skip ? 'x\n' + part : part }).stop();
      var own = box.querySelector('.paper__own'); if (skip) own.firstChild.remove();
      if (!sheet) sheet = own; else while (own.firstChild) sheet.append(own.firstChild);
    }
    sheet.removeAttribute('aria-hidden'); sheet.setAttribute('role', 'document'); sheet.setAttribute('aria-label', letter ? 'Your cover letter' : 'Your resume');
    host.dataset.paper = 'text';
  }

  function mount(host, first, o) {
    var id = 'jp' + (++serial), job = Object.assign({}, first), gone = false, off = [], timers = {};
    var spot = place || { x: root.scrollX, y: root.scrollY, focus: document.activeElement };          // the list's place; kept when one job follows another
    if (place) { cancelAnimationFrame(place.frame); place = null; }
    function on(target, type, fn) { target.addEventListener(type, fn); off.push(function () { target.removeEventListener(type, fn); }); }

    // ---- saving: one at a time, the newest value of each field wins, and nothing typed is ever dropped
    var waiting = {}, sending = null, failed = {}, saved = {}, slow = false, run = 0, idle = [], flight = Promise.resolve();
    function some(x) { for (var k in x) return true; return false; }
    function put(key, value, wait) {
      job[key] = value; waiting[key] = value; delete saved[key]; if (!wait) delete failed[key];
      clearTimeout(timers.save); timers.save = setTimeout(send, wait || 0); show();
    }
    function send(force) {
      clearTimeout(timers.save);
      if (sending || !some(waiting)) return;
      if (root.navigator.onLine === false && force !== true) { Object.assign(failed, waiting); show(); settle(false); return; }
      var patch = waiting, mine = ++run, done = false; waiting = {}; sending = patch; slow = false; show();
      function end(good) {
        if (done || mine !== run) return; done = true; clearTimeout(timers.slow); clearTimeout(timers.late); sending = null; slow = false;
        for (var k in patch) if (good) { delete failed[k]; if (!(k in waiting)) saved[k] = true; } else if (!(k in waiting)) { waiting[k] = patch[k]; failed[k] = true; }
        if (gone) return;
        show(); if (good && some(waiting)) { clearTimeout(timers.save); send(); } else settle(good);
      }
      timers.slow = setTimeout(function () { slow = true; show(); }, SLOW);
      timers.late = setTimeout(function () { end(false); }, GIVE_UP);
      flight = call(function () { return o.save(patch); }).then(function (r) { end(r !== false && !(r && r.error)); }, function () { end(false); });
    }
    function settle(good) { idle.splice(0).forEach(function (f) { f(good); }); }
    function call(fn) { return new Promise(function (yes) { yes(fn()); }); }

    // ---- the page: built once, then only its words change, so nothing flashes and the other blocks stay as they are
    var page = el('article', 'jp'), title = el('h1', 'jp__title'), facts = el('p', 'jp__facts'), top = el('header', 'jp__card jp__top');
    page.setAttribute('aria-labelledby', id + 'title'); title.id = id + 'title'; title.tabIndex = -1;
    var bar = el('div', 'jp__bar'), backBtn = button('jp__back', 'All applications', 'back'), leave = el('div', 'jp__leave'); leave.setAttribute('role', 'status'); bar.append(backBtn, leave);
    var who = el('span', 'jp__who'), out = el('a', 'jp__out'); out.target = '_blank'; out.rel = 'noopener noreferrer'; out.append(icon('out'), el('span', '', 'View posting')); facts.append(who, out);
    var change = button('jp__change', 'Edit details', 'pen'); if (o.edit) { facts.append(change); on(change, 'click', function () { o.edit(Object.assign({}, job)); }); }
    var stages = el('fieldset', 'jp__stages'), legend = el('legend', 'jp__hide', 'Stage'), radios = {}, row = el('div', 'jp__row'); stages.append(legend, row);
    STAGES.forEach(function (s) {
      var l = el('label', 'jp__stage'), r = el('input'); r.type = 'radio'; r.name = id + 'stage'; r.value = s[0]; radios[s[0]] = r; l.append(r, el('span', '', s[1])); row.append(l);
      on(r, 'change', function () { if (r.checked) { put('stage', s[0], 300); if (o.reasons && job.reason) put('reason', '', 300); draw(); } });
    });
    var stand = el('p', 'jp__stand'), standWords = el('span'), stageSay = saying('jp__say--stage'); stand.append(el('i', 'jp__dot'), standWords);
    var under = el('div', 'jp__under'); under.append(stand, stageSay.box); top.append(title, facts, stages, under);

    var docs = el('div', 'jp__docs'), side = el('div', 'jp__side');
    // no tailored resume yet
    var ask = el('section', 'jp__card jp__ask'), askTitle = el('h2', 'jp__h', 'Your resume for this job'), askText = el('p', 'jp__text'), askWords = el('div', 'jp__askwords');
    var askBtn = button('btn btn--main jp__main', '', 'go'), askSay = el('p', 'jp__note'), askPic = el('div', 'jp__blank'); askSay.setAttribute('role', 'status');
    askBtn.dataset.pay = 'covered'; askBtn.append(askBtn.firstChild); askWords.append(askTitle, askText, askBtn, askSay); askPic.setAttribute('aria-hidden', 'true'); ask.append(askWords, askPic);
    on(askBtn, 'click', function () { act(askBtn, askSay, function () { return o.tailor(Object.assign({}, job)); }); });
    var resume = paperCard('resume', 'Your tailored resume', ''), letter = paperCard('letter', 'Your cover letter', 'letter-');
    var add = el('section', 'jp__card jp__add'), addWords = el('div'), addBtn = button('btn btn--out jp__small', 'Add a cover letter', 'plus'), addSay = el('p', 'jp__note'); addSay.setAttribute('role', 'status');
    addWords.append(el('h2', 'jp__h', 'Cover letter'), el('p', 'jp__text', 'None for this job yet.')); add.append(addWords, addBtn, addSay);
    on(addBtn, 'click', function () { act(addBtn, addSay, function () { return o.openResume(job.resume.id, 'letter-add'); }); });
    docs.append(ask, resume.box, letter.box, add);

    var next = el('section', 'jp__card jp__next'), nextLine = el('p', 'jp__do'), nextMore = el('p', 'jp__text'), dateSay = saying();
    var meet = dateField('Interview', 'datetime-local', 'interview_at'), follow = dateField('Follow-up date', 'date', 'follow_up'), quick = button('jp__quick', ''), sent = button('jp__quick jp__sent', 'I sent it'), why = el('div', 'jp__field'), whyPick = el('select', 'jp__input'), whyName = el('label', 'jp__label', 'How it ended');
    whyName.htmlFor = whyPick.id = id + 'reason'; why.append(whyName, whyPick); (o.reasons || []).forEach(function (r) { var x = el('option', '', r[1]); x.value = r[0]; whyPick.append(x); });
    on(whyPick, 'change', function () { put('reason', whyPick.value); });
    on(sent, 'click', function () { put('thanked', root.ATSDate.format(new Date())); draw(); title.focus({ preventScroll: true }); });
    on(quick, 'click', function () { var d = root.ATSDate.format(inAWeek()); put('follow_up', d); follow.input.value = d; draw(); follow.input.focus({ preventScroll: true }); });
    follow.box.append(quick);
    next.append(el('h2', 'jp__kick', 'Next step'), nextLine, nextMore, sent, why, meet.box, follow.box, dateSay.box);

    var notes = el('section', 'jp__card jp__notes'), notesHead = el('div', 'jp__head'), notesLabel = el('label', 'jp__h', 'Notes'), area = el('textarea', 'jp__area'), notesSay = saying();
    notesLabel.htmlFor = area.id = id + 'notes'; area.rows = 5; area.placeholder = 'Names, pay, questions to ask'; notesHead.append(notesLabel, notesSay.box); notes.append(notesHead, area);
    on(area, 'input', function () { put('notes', area.value, TYPING); grow(); });
    on(area, 'blur', function () { if ('notes' in waiting && !failed.notes) send(); });
    function grow() { if (!area.offsetWidth) return; var y = root.scrollY; area.style.height = 'auto'; area.style.height = area.scrollHeight + 2 + 'px'; if (root.scrollY !== y) root.scrollTo(root.scrollX, y); }
    side.append(next, notes);

    var match = el('div', 'jp__slot'), emails = el('div', 'jp__slot'); match.setAttribute('data-job-match', ''); emails.setAttribute('data-job-emails', '');
    var post = el('section', 'jp__card jp__post'), fold = el('details'), sum = el('summary'), postText = el('div', 'jp__posting'), shut = button('jp__quick', 'Hide the posting'), none = el('p', 'jp__text', 'No posting text saved for this job.');
    sum.append(el('h2', 'jp__h', 'The posting'), el('span', 'jp__foldword', ''), icon('fold')); fold.append(sum, postText, shut); post.append(fold, none);
    on(fold, 'toggle', function () { set(sum.children[1], fold.open ? 'Hide' : 'Show'); });
    on(shut, 'click', function () { fold.open = false; sum.focus({ preventScroll: true }); post.scrollIntoView({ block: 'nearest' }); });

    // One press: the host takes the job out of the list, goes back there and offers Undo. What was typed last goes first, so Undo brings it back too.
    var end = el('div', 'jp__end'), del = button('jp__del', 'Remove this job'); end.append(del);
    on(del, 'click', function () { if (gone || del.disabled) return; del.disabled = true; send(true); waiting = {}; clearTimeout(timers.save); o.remove(Object.assign({}, job)); });

    var grid = el('div', 'jp__grid'); grid.append(docs, side, match, post, emails); page.append(bar, top, grid, end);

    // a place for "Saving", "Saved" and "Not saved. Try again": always there, so nothing moves
    function saying(cls) {
      var box = el('span', 'jp__say ' + (cls || '')), text = el('span'), again = el('button', 'jp__again', 'Try again'); text.setAttribute('role', 'status'); again.type = 'button'; again.hidden = true; box.append(text, again);
      on(again, 'click', function () { send(true); });
      return { box: box, tell: function (state, line) { box.dataset.state = state; set(text, line); var had = document.activeElement === again; again.hidden = state !== 'failed'; if (had && again.hidden) (box === notesSay.box ? area : box === stageSay.box ? radios[job.stage] : follow.input).focus({ preventScroll: true }); } };
    }
    function tell(spot, keys, good, rest) {
      function any(x) { return keys.some(function (k) { return k in x; }); }
      var offline = root.navigator.onLine === false;
      if (sending && any(sending)) spot.tell('saving', slow ? 'Still saving. Keep this open.' : 'Saving');
      else if (any(failed)) spot.tell('failed', offline ? 'You are offline. Not saved yet.' : 'Not saved.');
      else if (any(waiting)) spot.tell('saving', 'Saving');
      else if (any(saved)) spot.tell('saved', good);
      else spot.tell('', rest);
    }
    function show() {
      tell(notesSay, ['notes'], 'Saved', words(job.notes) ? 'Saved' : 'Saves as you type');
      tell(stageSay, ['stage'], 'Moved to ' + STAGES.filter(function (s) { return s[0] === job.stage; })[0][1], '');
      tell(dateSay, ['follow_up', 'interview_at', 'reason', 'thanked'], 'Saved', '');
      if (leave.firstChild && !some(waiting) && !sending) leave.replaceChildren();
    }

    function dateField(name, type, key) {
      var box = el('div', 'jp__field'), l = el('label', 'jp__label', name), input = el('input', 'jp__input'), clear = button('jp__quick jp__clear', 'Clear'), line = el('div', 'jp__inputs'), top = el('div', 'jp__labels'), unset = el('span', 'jp__unset', 'Not set');       // Safari shows today, pale, in an empty field
      input.type = type; l.htmlFor = input.id = id + key; clear.setAttribute('aria-label', 'Clear: ' + name); unset.id = id + key + 'unset'; input.setAttribute('aria-describedby', unset.id); top.append(l, unset); line.append(input, clear); box.append(top, line);
      // a date half typed on the keyboard is left alone until it is a real one
      on(input, 'input', function () {
        if (input.validity.badInput || input.value && +input.value.slice(0, 4) < 2000 || !input.value && document.activeElement === input && type === 'datetime-local' && !job[key]) return;
        var v = !input.value ? null : type === 'date' ? input.value : new Date(input.value).toISOString();
        put(key, v, TYPING); draw(true);
      });
      on(clear, 'click', function () { input.value = ''; put(key, null); draw(); input.focus({ preventScroll: true }); });
      return { box: box, input: input, clear: clear, fill: function (typing) { var v = key === 'follow_up' ? root.ATSDate.format(dayOf(job[key]) || '') : local(job[key]); if (!typing && input.value !== v) input.value = v; clear.hidden = !job[key]; set(unset, v ? '' : 'Not set'); } };
    }

    // the resume or the letter: its buttons, then the paper on its desk, folded to the first part of the page
    function paperCard(kind, name, pre) {
      var box = el('section', 'jp__card jp__paper jp__paper--' + kind), head = el('div', 'jp__paperhead'), h = el('h2', 'jp__h', name), sub = el('p', 'jp__sub'), acts = el('div', 'jp__acts'), note = el('p', 'jp__note');
      var pdf = button('btn ' + (pre ? 'btn--out' : 'btn--main') + ' jp__small', 'Download PDF', 'down'), word = button('btn btn--out jp__small', 'Word', 'file'), edit = button('btn btn--out jp__small', 'Edit', 'pen');
      var desk = el('div', 'jp__desk is-cut'), sheet = el('div', 'jp__sheet'), more = button('jp__more', pre ? 'Show the whole letter' : 'Show the whole resume', 'fold'), last = null, what = pre ? 'cover letter' : 'resume';
      word.setAttribute('aria-label', 'Word, ' + what); edit.setAttribute('aria-label', 'Edit, ' + what); edit.hidden = !!pre && o.editLetter === false; pdf.setAttribute('aria-label', 'Download PDF, ' + what);
      desk.id = id + kind; more.setAttribute('aria-controls', desk.id); more.setAttribute('aria-expanded', 'false'); note.setAttribute('role', 'status');
      var ht = el('div'); ht.append(h, sub); acts.append(pdf, word, edit); head.append(ht, acts); desk.append(sheet, more); box.append(head, note, desk);
      [[pdf, 'pdf'], [word, 'word'], [edit, 'edit']].forEach(function (x) { on(x[0], 'click', function () { act(x[0], note, function () { return o.openResume(job.resume ? job.resume.id : null, pre + x[1]); }); }); });
      on(more, 'click', function () { var cut = desk.classList.toggle('is-cut'); more.setAttribute('aria-expanded', String(!cut)); set(more.lastChild, cut ? 'Show the whole ' + (pre ? 'letter' : 'resume') : 'Show less'); if (cut) box.scrollIntoView({ block: 'nearest' }); fit(); });
      function fit() { desk.classList.toggle('is-short', desk.classList.contains('is-cut') && sheet.offsetTop + sheet.offsetHeight < desk.clientHeight - 10); }
      if (root.ResizeObserver) { var watch = new ResizeObserver(fit); watch.observe(sheet); off.push(function () { watch.disconnect(); }); }
      return { box: box, fill: function (d) {
        box.hidden = !d; if (!d) return;
        var made = moment(d.created_at), text = words(d.text), key = text + '\u0000' + (d.pdf || '');
        set(sub, [words(d.title), made ? 'Made ' + say(made) : ''].filter(Boolean).join('\u00a0\u00b7 ')); sub.hidden = !sub.textContent;
        if (key === last) return; last = key;
        desk.hidden = !text && !d.pdf; desk.classList.toggle('is-words', !d.pdf);
        if (d.pdf) root.ATSPaper.pages(sheet, { pdf: d.pdf, text: text, label: name }).then(function (r) { if (!r.ok && text && !gone && last === key) onPaper(sheet, text, !!pre); fit(); });
        else if (text) onPaper(sheet, text, !!pre);
      } };
    }

    // a button the host answers: it may return a promise
    function act(btn, note, fn) {
      if (btn.getAttribute('aria-disabled')) return;
      btn.setAttribute('aria-disabled', 'true'); note.replaceChildren(); send();
      var late = setTimeout(function () { set(note, 'One moment'); }, 500);
      function end() { clearTimeout(late); btn.removeAttribute('aria-disabled'); note.replaceChildren(); }
      call(fn).then(function (r) { if (r === false || r && r.error) throw r && r.error || 0; end(); }).catch(function (e) {
        end(); if (gone) return;
        var again = el('button', 'jp__again', 'Try again'); again.type = 'button'; again.onclick = function () { btn.focus({ preventScroll: true }); btn.click(); };
        var late = e && e.message === 'no file' && /PDF/.test(btn.textContent) ? (e.answer && e.answer.pdf_notice && !/letter/.test(btn.getAttribute('aria-label') || '') ? String(e.answer.pdf_notice).slice(0, 400) : 'The PDF can\u2019t be made right now. You can download the Word file instead.') + ' ' : '';
        note.append(el('span', '', root.navigator.onLine === false ? 'You are offline. ' : late || 'That did not work. '), again);
      });
    }

    // Back waits for the last save. When it does not go through, the person chooses, right here on the page.
    function goBack() {
      send(true);
      if (!some(waiting) && !sending) { o.back(); return; }
      if (idle.length) return;
      var ask = setTimeout(function () { choice('Still saving.'); }, 900);
      idle.push(function (good) { clearTimeout(ask); if (gone) return; if (good) o.back(); else choice('Not saved.', true); });
    }
    function choice(line, again) {
      if (gone) return;
      var stay = el('button', 'jp__again', 'Try again'), go = el('button', 'jp__again', 'Leave anyway'); stay.type = go.type = 'button'; stay.onclick = goBack; go.onclick = function () { if (again) waiting = {}; clearTimeout(timers.save); o.back(); };
      leave.replaceChildren(el('span', '', line)); if (again) leave.append(stay); else go.textContent = 'Leave now'; leave.append(go);
    }

    // kept by hand (no Pro): the page names no follow-up day, asks for none and is never late
    function byHand(s) {
      if (!o.byHand) return s; var i = job.stage === 'interview' && moment(job.interview_at);
      if (job.stage === 'applied') return { now: 'Applied' + (moment(job.applied) ? ' ' + say(moment(job.applied)) : '') + '.', next: '', more: '' };
      return i && (s.thank || / sent\.$/.test(s.now)) ? { now: s.now.replace(/ Thank-you note sent\.$/, ''), next: 'How did it go?', more: 'Move the stage above when you hear from them.' } : s;
    }
    function draw(typing) {
      if (!STAGES.some(function (s) { return s[0] === job.stage; })) job.stage = 'saved';
      var name = words(job.title), where = [words(job.company), words(job.place)].filter(Boolean), url = link(job.url), s = byHand(standing(job)), has = !!job.resume, posting = words(job.posting);
      page.dataset.stage = job.stage; set(title, name || 'Untitled job'); title.classList.toggle('is-long', name.length > 70); if (name.length > 160) title.title = name; else title.removeAttribute('title');
      set(who, where.join('\u00a0\u00b7 ')); who.hidden = !where.length; out.hidden = !url; if (url) out.href = url; else out.removeAttribute('href'); facts.hidden = !url && !where.length && !o.edit;
      radios[job.stage].checked = true;
      set(standWords, s.now); stand.dataset.tone = s.tone || ''; set(nextLine, s.next); set(nextMore, s.more); next.dataset.tone = s.tone || '';
      ask.hidden = has; set(askBtn.firstChild, 'Tailor my resume for this job' + (o.price !== undefined ? o.price : o.plan === 'pro' ? '' : ', $1')); askBtn.classList.toggle('btn--main', job.stage !== 'closed'); askBtn.classList.toggle('btn--out', job.stage === 'closed');
      set(askText, 'Your own experience, in the words this posting uses. You get a PDF and a Word file.');
      if (!has && !askPic.firstChild) root.ATSPaper.wait(askPic, { text: '' }).stop();
      resume.fill(job.resume); letter.fill(job.letter && (words(job.letter.text) || job.letter.pdf) ? job.letter : null); add.hidden = !has || !letter.box.hidden || o.addLetter === false;
      meet.box.hidden = job.stage !== 'interview'; meet.fill(typing); follow.fill(typing); next.hidden = !!o.byHand && !(job.stage === 'interview' || job.stage === 'closed'); sent.hidden = !(s.thank && o.thanks); why.hidden = !(o.reasons && job.stage === 'closed'); if (whyPick.value !== (job.reason || '')) whyPick.value = job.reason || ''; follow.box.hidden = !!o.byHand || !!o.reasons && job.stage === 'closed'; quick.hidden = !s.offer; set(quick.lastChild, 'Use ' + say(inAWeek(), true));
      if (area.value !== (job.notes || '') && !('notes' in waiting)) { area.value = job.notes || ''; if (page.isConnected) grow(); }
      fold.hidden = !posting; none.hidden = !!posting; post.hidden = !posting && !!o.quietPosting; set(postText, posting); set(sum.children[1], fold.open ? 'Hide' : 'Show'); shut.hidden = posting.length < 1500;
      show();
    }

    on(backBtn, 'click', goBack);
    on(root, 'online', function () { if (some(failed)) send(); else show(); });
    on(root, 'offline', show);
    on(root, 'pagehide', function () { send(); });
    on(document, 'visibilitychange', function () { if (document.hidden) { if (!some(failed)) send(); } else draw(true); });          // a new day changes "tomorrow"
    var wide = 0;                                                                                            // also when a hidden host is shown
    if (root.ResizeObserver) { var sized = new ResizeObserver(function () { if (notes.clientWidth !== wide) { wide = notes.clientWidth; grow(); } }); sized.observe(notes); off.push(function () { sized.disconnect(); }); }
    draw(); host.replaceChildren(page); grow();
    root.scrollTo({ left: 0, top: 0, behavior: 'instant' }); title.focus({ preventScroll: true });

    return {
      update: function (fresh) {
        if (gone || !fresh || fresh.id !== undefined && fresh.id !== job.id) return;
        var kept = {}; KEYS.forEach(function (k) { if (k in waiting) kept[k] = waiting[k]; else if (sending && k in sending) kept[k] = sending[k]; });
        job = Object.assign({}, job, fresh, kept); draw(document.activeElement === follow.input || document.activeElement === meet.input);
      },
      // signing out: words that are not saved yet, and one more try to save them (true: all saved)
      waiting: function () { return !!sending || some(waiting); },
      flush: async function () { for (var i = 0; i < 3 && (sending || some(waiting)); i++) { if (!sending) send(true); await flight; if (!sending && some(failed)) break; } return !sending && !some(waiting); },
      destroy: function () {
        if (gone) return; gone = true;
        if (sending) flight.then(function () { if (some(waiting)) return o.save(waiting); }).catch(function () {});     // after the one on its way, once
        else if (some(waiting)) call(function () { return o.save(waiting); }).catch(function () {});
        for (var t in timers) clearTimeout(timers[t]);
        off.splice(0).forEach(function (f) { f(); }); page.remove();
        function restore() { root.scrollTo({ left: spot.x, top: spot.y, behavior: 'instant' }); }
        place = spot; restore();
        spot.frame = requestAnimationFrame(function () { restore(); if (spot.focus && spot.focus.isConnected && spot.focus !== document.body) spot.focus.focus({ preventScroll: true }); place = null; });
      }
    };
  }
  root.ATSJobPage = { mount: mount };
})(window);
