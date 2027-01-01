/* assets/apply-plan.js (01-01): what we get ready for one saved job before it goes out, in the panel of that job (assets/jobs-page.js puts it there, assets/app-panel.js is the panel).
 * The resume (written for this job, or theirs as it is), the cover letter (or none), what it uses from their plan, and one main button. After the press assets/apply.js goes on in the same place.
 * Anything that is missing is asked first, in this order: what the job is called, its text, a resume. Nothing starts without them, so our server never has to refuse for it.
 *
 * var plan = ATSApplyPlan.make(o)    o = {
 *   resumes() -> [{ id, name, own, role, company }], text(id) -> Promise, files(id) -> Promise of the made files, letter(id) -> its words or '', has(id): does it have a letter, edit(id) the editor, download(id, format), paper(node, { pdf, label }),
 *   saveLetter(id, words) -> Promise, addResume() -> Promise of true, offer() -> { kind: 'pro' | 'pack' | 'one', left } or null (the plan did not load), pro,
 *   fills(job): can we fill in this company's form for this person, waits(): that is not known yet, look(url) -> Promise of { letter: 'file' | 'text' | '' }: has the form a place for a letter,
 *   write({ job, from, posting, letter }) -> Promise of the new resume's id (included in Pro or paid with the pack), buy({ job, from, letter }) the checkout, and from there back to this panel (account.html),
 *   writing(id) -> { letter } while a paid one is being written, no(id) -> what went wrong with it or '', apply({ job, from, tailor, own, made, letter }) hands it over,
 *   mine(text): is this resume theirs, by the name on it,
 *   get(id) the job as it is now, save(id, changes) -> Promise, read(url) -> Promise of { job } or { why } (assets/read-link.js) or null, matcher() -> Promise: assets/posting-match.js is there, went(id): they opened the company's page, applied(job), feed(): go to Jobs, seePro(), say }
 *   plan.node(job) -> the node, always the same one for a job      plan.facts(job)      plan.heal(job): a saved link without a title is read again
 * ATSApplyPlan.way(at, { letter, ours })   the five steps as one quiet line      ATSApplyPlan.papers(...)   a resume or a letter with Open and Edit, also for the last look in assets/apply.js
 * Every stored text goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var LEAST = 50, ONE = '$1', BOTH = '$1.50';      // the prices of today, as on /tailor/ and Plan
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined && x !== null) e.textContent = x; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, key, f) { var b = el('button', cls, words); b.type = 'button'; if (key) b.dataset.key = key; b.addEventListener('click', function () { if (!b.getAttribute('aria-disabled')) f(b); }); return b; }
  function plain(v) { return root.ATSJobs.model.plain(v); }
  function link(v) { return root.ATSJobs.model.webLink(v) || ''; }
  function offline() { return root.navigator.onLine === false; }

  // ---- the way from here to sent, one line: what is done, where we are. ours: we fill in their form
  function way(at, x) {
    var all = [['resume', 'Resume'], x.letter !== false && ['letter', 'Letter']].concat(x.ours === false ? [['site', 'Their page']] : [['answers', 'Answers'], ['look', 'Look it over']], [['send', x.ours === false ? 'Applied' : 'Send']]).filter(Boolean), i = all.findIndex(function (s) { return s[0] === at; }), l = el('ol', 'apl-way'); if (at === 'sent') i = all.length;
    l.setAttribute('aria-label', 'The steps'); all.forEach(function (s, k) { var li = el('li', k < i ? 'is-done' : k === i ? 'is-now' : '', s[1]); if (k === i) li.setAttribute('aria-current', 'step'); l.append(li); }); return l;
  }

  // ---- one paper, the resume or the letter: open it here, change it here
  // x: { kind, id, name, files() -> Promise, letter() -> words, paper, edit(id), saveLetter(id, words), download(id, format), say, files_: show the download }
  function papers(x) {
    var w = el('div', 'apl-paper'), row = el('div', 'apl-paper__l'), box = el('div', 'apl-paper__in'), open = '', what = x.kind === 'letter' ? 'letter' : 'resume'; box.hidden = true;
    function shut() { open = ''; box.hidden = true; box.replaceChildren(); see.textContent = 'Open'; see.setAttribute('aria-expanded', 'false'); if (pen) pen.hidden = false; }
    var see = button('g-btn pn-plain', 'Open', 'open-' + what, async function (b) {
      if (open) return shut(); open = 'see'; b.textContent = 'Hide'; b.setAttribute('aria-expanded', 'true'); box.hidden = false; box.replaceChildren(el('p', 'pn-soft', 'Opening'));
      try { var d = await x.files(), pdf = d[x.kind === 'letter' ? 'cover_pdf_base64' : 'resume_pdf_base64'], node = el('div', 'apl-sheet'); if (open !== 'see') return; if (!pdf) throw new Error('no file'); box.replaceChildren(node); await x.paper(node, { pdf: pdf, label: x.kind === 'letter' ? 'Your cover letter' : 'Your resume' }); }
      catch (e) { if (open !== 'see') return; var t = x.kind === 'letter' && x.letter(); if (t) box.replaceChildren(el('p', 'apl-words', t)); else box.replaceChildren(el('p', 'pn-bad', offline() ? 'You are offline. Open it again when you are back.' : 'It did not open. Press Hide, then Open again.')); }
    }), pen = null;
    see.setAttribute('aria-expanded', 'false'); see.setAttribute('aria-label', 'Open the ' + what);
    if (x.kind === 'letter' && x.saveLetter) pen = button('g-btn pn-plain', 'Edit', 'edit-letter', function () {
      var t = el('textarea'), ok = button('g-btn g-btn--main', 'Save', 'save-letter', async function (b) {
        var v = t.value.trim(); if (v.length < 20) { bad.textContent = 'The letter is almost empty. Write it, or choose \u201cNo letter\u201d.'; bad.hidden = false; return t.focus(); } b.setAttribute('aria-disabled', 'true'); b.textContent = 'Saving';
        try { await x.saveLetter(x.id, v); shut(); if (x.say) x.say('Your letter is saved.'); } catch (e) { b.removeAttribute('aria-disabled'); b.textContent = 'Save'; bad.textContent = 'It was not saved. Your words are still here. ' + (offline() ? 'You are offline.' : 'Try again.'); bad.hidden = false; }
      }), bad = el('p', 'pn-bad'); bad.hidden = true; bad.setAttribute('role', 'alert'); open = 'edit'; t.rows = 14; t.maxLength = 6000; t.value = x.letter(); t.dataset.key = 'letter-words'; t.setAttribute('aria-label', 'Your cover letter'); see.textContent = 'Cancel'; pen.hidden = true; box.hidden = false; box.replaceChildren(t, bad, add(el('div', 'pn-acts'), ok)); t.focus({ preventScroll: true }); });
    else if (x.kind !== 'letter' && x.edit) pen = button('g-btn pn-plain', 'Edit', 'edit-resume', function () { x.edit(x.id); });
    if (pen) pen.setAttribute('aria-label', 'Edit the ' + what);
    var get = x.download && button('g-btn pn-plain', 'PDF', 'pdf-' + what, async function (b) { b.setAttribute('aria-disabled', 'true'); try { await x.download(x.id, x.kind === 'letter' ? 'letter-pdf' : 'pdf'); } catch (e) { if (x.say) x.say('The PDF did not come. Try again.'); } b.removeAttribute('aria-disabled'); }); if (get) get.setAttribute('aria-label', 'Download the ' + what + ' as PDF');
    add(row, add(el('div'), el('b', '', x.title), x.name && el('small', '', x.name)), add(el('span', 'apl-paper__b'), see, pen, get)); return add(w, row, box);
  }

  function make(o) {
    var S = {}, tried = {};      // for each job: what they chose, and what is being made
    function st(j) { return S[j.id] = S[j.id] || { id: j.id, node: el('section', 'apl'), from: '', own: false, letter: null, place: undefined, making: false, no: '', job: j, drawn: '' }; }
    function named(j) { return j.company || 'this company'; }
    function row(id) { return o.resumes().filter(function (r) { return r.id === id; })[0]; }
    /** The resume that was written for this very job: it is tied to the job and carries its company or its title. A resume of another job that was only picked for it is not that. */
    function madeFor(j) {
      var r = j.resumeId && row(j.resumeId); if (!r || r.own) return null; var a = plain(r.company), b = plain(j.company), c = plain(r.role), d = plain(j.title), near = function (x, y) { return !!x && !!y && (x === y || (' ' + x + ' ').indexOf(' ' + y + ' ') >= 0 || (' ' + y + ' ').indexOf(' ' + x + ' ') >= 0); };
      return (a && b ? near(a, b) : near(c, d)) ? r : null;
    }
    function first() { var all = o.resumes(); return (all.filter(function (r) { return r.own; })[0] || all[0] || {}).id || ''; }
    function offer() { return o.offer() || { kind: 'one', unknown: true }; }
    function facts(j) { var s = st(j); return JSON.stringify([offer(), o.fills(j), o.waits(), o.resumes().length, j.title, j.company, j.url, j.posting.length, j.resumeId, j.resumeId && o.has(j.resumeId), s.place, s.making, s.no, s.reading, o.writing(j.id), o.no(j.id), s.closed]); }

    // ---- which of their resumes fits this job best: the same check as everywhere, in this browser
    async function best(s) {
      var j = s.job, all = o.resumes().slice(0, 30); if (s.fit || s.picked || all.length < 2 || j.posting.trim().length < LEAST) return; s.fit = 'wait';
      try {
        await o.matcher(); var top = null, made = madeFor(j);
        for (var i = 0; i < all.length; i++) { if (made && all[i].id === made.id) continue; var t = String(await o.text(all[i].id) || ''); if (t.trim().length < LEAST || !all[i].own && !o.mine(t)) continue; var r = root.ATSPosting.check(j.posting, t), l = (r.skills || []).concat(r.conds || []), n = l.reduce(function (a, x) { return a + (x.status === 'have' ? 1 : x.status === 'near' ? .5 : 0); }, 0); if (!top || n > top.n || n === top.n && all[i].own && !top.own) top = { id: all[i].id, n: n, own: all[i].own }; }
        s.fit = 'done'; if (top && top.n > 0 && !s.picked) { s.from = top.id; s.best = top.id; draw(s); }
      } catch (e) { s.fit = ''; }
    }
    // a form without a place for a letter: none is written. Nobody knows yet: the letter stays, and is left out later if there is no place
    function place(s) { var u = link(s.job.url); if (s.place !== undefined || !u || !o.fills(s.job)) return; s.place = null; Promise.resolve(o.look(u)).then(function (a) { if (a && a.closed) s.closed = true; s.place = a && typeof a.letter === 'string' ? a.letter : null; if (s.place === '') s.letter = false; draw(s); }, function () {}); }
    /** A link that was saved without its title or its text (an old one): read once more, and only what is empty is filled in. */
    function heal(j) {
      var u = link(j.url), s = st(j); if (!u || tried[j.id] || j.title && j.posting.trim().length >= LEAST || !o.read) return; var p = o.read(u); if (!p) return; tried[j.id] = 1; s.reading = true;
      p.then(function (a) { s.reading = false; var x = a && a.job, c = {}; if (x) { if (!j.title && x.title) c.title = x.title.slice(0, 200); if (x.company && (!j.company || !j.title)) c.company = x.company.slice(0, 200); if (j.posting.trim().length < LEAST && x.all) c.posting = x.all; s.closed = !!x.closed; } if (Object.keys(c).length) return o.save(j.id, c).catch(function () {}); }).then(function () { s.job = o.get(j.id) || s.job; draw(s); });
    }

    function choice(name, list, value, set, off) {
      var g = el('div', 'apl-pick'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', name);
      list.forEach(function (x) { var b = button('', x[1], name.toLowerCase().replace(/\W+/g, '-') + '-' + x[0], function () { set(x[0]); }); b.setAttribute('aria-pressed', String(x[0] === value)); if (off) b.setAttribute('aria-disabled', 'true'); g.append(b); }); return g;
    }
    function field(name, key, value, tag) { var l = el('label', '', name), i = el(tag || 'input'); if (tag) { i.rows = 7; i.maxLength = 20000; } else { i.type = 'text'; i.maxLength = 200; } i.autocomplete = 'off'; i.value = value || ''; i.dataset.key = key; i.id = 'apl' + key; l.htmlFor = i.id; return { l: l, i: i }; }
    function ask(s, title, words, fields, ok, save) {      // what has to be known first
      var f = el('form'), bad = el('p', 'pn-bad'), b = el('button', 'g-btn g-btn--main', ok); f.noValidate = true; b.type = 'submit'; b.dataset.key = 'keep'; bad.hidden = true; bad.setAttribute('role', 'alert'); add(f, el('b', 'apl-h', title), words && el('p', 'pn-soft', words)); fields.forEach(function (x) { f.append(x.l, x.i); x.i.addEventListener('input', function () { s.typing = s.typing || {}; s.typing[x.i.dataset.key] = x.i.value; bad.hidden = true; }); }); add(f, bad, add(el('div', 'pn-acts'), b));
      f.addEventListener('submit', async function (e) { e.preventDefault(); if (b.getAttribute('aria-disabled')) return; var c = save(); if (typeof c === 'string') { bad.textContent = c; bad.hidden = false; return fields[0].i.focus(); } b.setAttribute('aria-disabled', 'true'); b.textContent = 'Saving'; try { await o.save(s.id, c); s.typing = null; s.job = o.get(s.id) || s.job; draw(s); } catch (er) { b.removeAttribute('aria-disabled'); b.textContent = ok; bad.textContent = 'It was not saved. What you typed is still here. ' + (offline() ? 'You are offline.' : 'Try again.'); bad.hidden = false; } }); return f;
    }
    function typed(s, k, v) { return s.typing && s.typing[k] !== undefined ? s.typing[k] : v; }

    function draw(s) {
      var j = s.job, n = s.node, made = madeFor(j), have = o.resumes(), ours = o.fills(j), waits = o.waits() && !ours, url = link(j.url), x = offer(), paid = o.writing(j.id), key; if (!s.from || !row(s.from)) { s.from = first(); s.best = ''; }
      if (s.letter === null) s.letter = made ? o.has(made.id) : x.kind !== 'one' || !!x.unknown;      // a letter that costs extra is never chosen for them
      if (paid) s.letter = !!paid.letter; if (s.place === '') s.letter = false;
      var tailored = !s.own, letterHere = made && o.has(made.id), need = tailored && !made || s.letter && !letterHere, included = x.kind === 'pro' || x.kind === 'pack', making = s.making || !!paid, posting = j.posting.trim().length >= LEAST;
      key = JSON.stringify([facts(j), s.from, s.best, s.own, s.letter, s.closed, s.paste, have.length, made && made.id]); if (key === s.drawn && n.firstChild) return; s.drawn = key;
      var held = n.contains(document.activeElement) && document.activeElement.dataset.key; n.replaceChildren(); n.dataset.state = making ? 'making' : 'ready';
      function back() { if (!held) return; var f = n.querySelector('[data-key="' + held + '"]'); if (f) f.focus({ preventScroll: true }); }

      if (s.reading) { add(n, el('b', 'apl-h', 'Reading the posting'), el('p', 'pn-soft', 'A few seconds.')); return; }
      if (!j.title) { var t = field('Job title', 'title', typed(s, 'title', '')), c = field('Company', 'company', typed(s, 'company', j.company)); n.append(ask(s, 'What is this job called?', url ? 'We could not read it from the link.' : '', [t, c], 'Save', function () { var v = t.i.value.trim(); return v ? { title: v, company: c.i.value.trim() } : 'Type the job title first.'; })); return back(); }
      if (s.closed) { add(n, el('b', 'apl-h', 'This job has closed'), el('p', 'pn-soft', named(j) + ' does not take applications for it any more.'), add(el('div', 'pn-acts'), button('g-btn g-btn--main', 'See other jobs', 'feed', o.feed))); return; }
      if (making) {
        var wants = s.making ? s.wants : { tailor: true, letter: paid.letter }, l = el('ol', 'pn-steps'); [wants.tailor ? 'Writing your resume for this job' : 'Getting ready', wants.letter && 'Writing your cover letter'].filter(Boolean).forEach(function (w, i) { var li = el('li', i ? '' : 'is-now', w); if (!i) li.setAttribute('aria-current', 'step'); l.append(li); });
        add(n, way('resume', { letter: s.letter, ours: ours }), l, el('p', 'pn-soft', '' + (paid ? 'It is paid. About a minute. It is kept in Resumes too, also when you leave.' : 'About a minute. Keep this page open until then. You can look at other jobs.'))); return;
      }
      if (!have.length) { add(n, el('b', 'apl-h', 'First, your resume'), el('p', 'pn-soft', 'We write the one for this job from it. Only what is true in it goes in.'), add(el('div', 'pn-acts'), button('g-btn g-btn--main', 'Add my resume', 'add-resume', async function (b) { b.setAttribute('aria-disabled', 'true'); try { await o.addResume(); } catch (e) {} b.removeAttribute('aria-disabled'); s.drawn = ''; draw(s); })), already()); return back(); }
      if (need && !posting && s.paste !== 'skip') {
        var p = field('Text of the posting', 'posting', typed(s, 'posting', j.posting), 'textarea'); n.append(ask(s, 'Paste the text of the posting', 'We write your resume for it, so we need what they ask for.', [p], 'Save it', function () { var v = p.i.value.trim(); return v.length >= LEAST ? { posting: v.slice(0, 20000) } : 'That is too short. Copy the whole posting.'; }));
        n.append(add(el('div', 'pn-acts'), url && out('Open the posting', url, 'see'), button('g-btn pn-plain', 'Use my resume as it is', 'asis', function () { s.own = true; s.letter = false; s.paste = 'skip'; draw(s); }))); return back();
      }

      // ---- what goes along
      n.append(way(need || !ours ? 'resume' : 'answers', { letter: s.letter, ours: ours }));
      var r1 = el('div', 'apl-r'), r2 = el('div', 'apl-r'), from = row(s.from) || {};
      add(r1, el('b', 'apl-n', 'Resume'), choice('Resume', [['tailored', 'Written for this job'], ['own', 'Mine as it is']], tailored ? 'tailored' : 'own', function (v) { s.own = v === 'own'; if (s.own && !letterHere) s.letter = false; else if (!s.own && !made && s.place !== '') s.letter = true; draw(s); }));
      if (tailored && made) r1.append(papers({ kind: 'resume', id: made.id, title: 'Ready', name: 'Written for ' + named(j), files: function () { return o.files(made.id); }, paper: o.paper, edit: o.edit, download: ours ? null : o.download, say: o.say }));
      else {
        if (have.length > 1) { var w = el('label', 'apl-from'), pick = el('select'); pick.dataset.key = 'from'; have.forEach(function (r) { pick.append(new Option(r.name + (r.id === s.best ? ' (fits best)' : ''), r.id)); }); pick.value = s.from; pick.addEventListener('change', function () { s.from = pick.value; s.picked = true; draw(s); }); add(w, el('span', '', tailored ? 'Made from' : 'We send'), pick); r1.append(w); }
        else r1.append(el('p', 'pn-soft', tailored ? 'Made from ' + (from.own ? 'your resume' : from.name) + '.' : from.own ? 'The one you gave us.' : from.name + '.'));
        if (tailored) r1.append(el('p', 'pn-soft', 'Your own experience in their words. We add nothing that is not in it.'));
        else r1.append(papers({ kind: 'resume', id: s.from, title: 'Your resume', name: '', files: function () { return o.files(s.from); }, paper: o.paper, edit: from.own ? null : o.edit, download: ours || from.own ? null : o.download, say: o.say }));
      }
      add(r2, el('b', 'apl-n', 'Cover letter')); if (s.place === '') r2.append(el('p', 'pn-soft', 'Their form has no place for a letter, so we leave it out.'));
      else {
        r2.append(choice('Cover letter', [['yes', 'With a letter'], ['no', 'No letter']], s.letter ? 'yes' : 'no', function (v) { s.letter = v === 'yes'; draw(s); }));
        if (s.letter && letterHere) r2.append(papers({ kind: 'letter', id: made.id, title: 'Ready', name: 'Written for ' + named(j), files: function () { return o.files(made.id); }, letter: function () { return o.letter(made.id); }, paper: o.paper, saveLetter: o.saveLetter, download: ours ? null : o.download, say: o.say }));
        else if (s.letter) r2.append(el('p', 'pn-soft', made && tailored ? 'It is written together with a new resume for this job.' : 'Written for this job, from the same resume.'));
      }
      add(n, r1, r2, cost(s, need, x, included, ours));
      var no_ = s.no || o.no(j.id); if (no_) { var no = el('p', 'pn-note', no_); no.setAttribute('role', 'alert'); n.append(no); }

      // ---- one main button, and the small second choice
      var acts = el('div', 'pn-acts apl-go'), price = x.unknown ? '' : ', ' + (s.letter ? BOTH : ONE), words = tailored ? s.letter ? 'Write my resume and letter' : 'Write my resume' : 'Write the letter', main;
      if (waits) { main = button('g-btn g-btn--main is-pay', 'One moment', 'go', function () {}); main.setAttribute('aria-disabled', 'true'); }
      else if (need && !included) main = button('g-btn g-btn--main is-pay', words + price, 'go', function (b) { s.no = ''; hold(b, 'Opening', function () { return o.buy({ job: o.get(s.id) || j, from: s.from, letter: s.letter }); }); });
      else if (ours) main = button('g-btn g-btn--main is-pay', 'Apply', 'go', function (b) { s.no = ''; hold(b, 'Starting', function () { return o.apply({ job: o.get(s.id) || j, from: s.from, tailor: need, own: s.own, made: made && made.id, letter: s.letter }); }); });
      else if (need) main = button('g-btn g-btn--main is-pay', words, 'go', function () { write(s); });
      else if (url) { main = out('Apply on their site', url, 'go', true); main.addEventListener('click', function () { setTimeout(function () { o.went(s.id); }, 300); }); }
      else { var u = field('Link to the job', 'url', typed(s, 'url', '')); n.append(ask(s, 'Where do you apply?', 'Add the link and we open their page from here.', [u], 'Save the link', function () { var v = root.ATSJobs.model.webLink(u.i.value); return v ? { url: v } : 'That link does not look right. Copy it from the address bar.'; })); }
      add(acts, main); add(n, acts, el('p', 'pn-soft apl-then', waits ? '' : need && !included ? ours ? 'You pay on the next page, come back here and press Apply.' : 'You pay on the next page and come back here. Then their page opens and you apply there.' : ours ? 'We fill in their form. You see everything before it is sent.' : need ? 'Then their page opens and you apply there.' : url ? 'We can\u2019t fill in this company\u2019s form' + (o.pro ? '' : ' for you without Pro') + '. Take your ' + (s.letter ? 'papers' : 'resume') + ' along, then tell us if you applied.' : ''), already(), !o.pro && ghost(url) && button('g-btn pn-plain', 'With Pro we fill in their form for you', 'pro', o.seePro)); back();
      function already() { return add(el('div', 'pn-acts apl-did'), button('g-btn pn-plain', 'I already applied', 'did', function () { o.applied(o.get(s.id) || j); })); }
    }
    function ghost(url) { return /^https:\/\/(job-boards|boards)\.greenhouse\.io\/[\w-]+\/jobs\/\d+/.test(url); }
    function out(words, url, key, main) { var a = el('a', 'g-btn' + (main ? ' g-btn--main' : ' pn-plain'), words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.key = key; return a; }
    // what it takes from their plan, before it is taken
    function cost(s, need, x, included, ours) {
      if (!need) return s.own ? el('p', 'apl-cost', 'This uses nothing from your plan.') : null; if (x.unknown) return el('p', 'apl-cost', 'We could not check your plan. You see the price before you pay.');
      if (x.kind === 'pro') return el('p', 'apl-cost', 'Included in Pro: uses 1 of the ' + x.left + ' tailored resume' + (x.left === 1 ? '' : 's') + ' you have left this month.' + (s.letter ? ' The letter comes with it.' : ''));
      if (x.kind === 'pack') return el('p', 'apl-cost', 'Uses 1 of the ' + x.left + ' tailored resumes you have left.' + (s.letter ? ' The letter comes with it.' : '')); return el('p', 'apl-cost', (o.pro ? 'This month\u2019s 50 are used. ' : '') + '' + (s.letter ? 'The resume with its letter is ' + BOTH + '.' : 'The resume is ' + ONE + (s.place === '' ? '.' : ', with a letter ' + BOTH + '.')));
    }
    async function hold(b, words, f) { var was = b.textContent; b.setAttribute('aria-disabled', 'true'); b.textContent = words; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Nothing was sent. Try again.'); } b.removeAttribute('aria-disabled'); if (b.isConnected) b.textContent = was; }
    // a form we can't fill in: the papers are written right here, then their page opens
    async function write(s) {
      if (s.making) return; var j = o.get(s.id) || s.job; s.wants = { tailor: !s.own, letter: s.letter }; s.no = ''; s.making = true; draw(s);
      try { await o.write({ job: j.id, from: s.from, posting: j.posting, letter: s.letter }); } catch (e) { s.no = /none left/.test(e.message) ? 'You used all your tailored resumes for this month. Your own resume still works.' : offline() ? 'You are offline. Nothing was made. Try again when you are back.' : 'It was not made this time. Try again, or use your resume as it is.'; }
      s.making = false; s.job = o.get(s.id) || s.job; if (!s.no) s.letter = s.wants.letter; draw(s);
    }
    return { facts: facts, heal: heal, madeFor: madeFor, making: function (id) { return !!(S[id] && S[id].making); },
      node: function (j) { var s = st(j); s.job = j; heal(j); draw(s); if (!s.reading && j.title) { best(s); place(s); } return s.node; } };
  }
  root.ATSApplyPlan = { make: make, way: way, papers: papers };
})(window);
