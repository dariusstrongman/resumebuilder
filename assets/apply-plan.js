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
 *   plan.ready(job): can it start with one press, without this panel      plan.decide(job) -> Promise of what apply() takes      plan.preview(job) -> Promise of the line under Apply on the card of a new job
 * ATSApplyPlan.papers(...)   a resume or a letter with Open and Edit, also for the last look in assets/apply.js
 * Every stored text goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var NEW = root.ATS_ONE_YES === true, LEAST = 50, ONE = '$1', BOTH = '$1.50';      // the prices of today, as on /tailor/ and Plan
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined && x !== null) e.textContent = x; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function button(cls, words, key, f) { var b = el('button', cls, words); b.type = 'button'; if (key) b.dataset.key = key; b.addEventListener('click', function () { if (!b.getAttribute('aria-disabled')) f(b); }); return b; }
  function plain(v) { return root.ATSJobs.model.plain(v); }
  function link(v) { return root.ATSJobs.model.webLink(v) || ''; }
  function offline() { return root.navigator.onLine === false; }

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
    function load(words, format) { var g = button('g-btn pn-plain', words, format + '-' + what, async function (b) { b.setAttribute('aria-disabled', 'true'); try { await x.download(x.id, (x.kind === 'letter' ? 'letter-' : '') + format); } catch (e) { if (x.say) x.say('The ' + words + (NEW ? ' file' : '') + ' did not come. Try again.'); } b.removeAttribute('aria-disabled'); }); g.setAttribute('aria-label', 'Download the ' + what + ' as ' + words); return g; }
    var get = x.download && load('PDF', 'pdf'), doc = NEW && x.download && load('Word', 'docx');      // some company pages take only one of the two
    add(row, add(el('div'), el('b', '', x.title), x.name && el('small', '', x.name)), add(el('span', 'apl-paper__b'), see, pen, get, doc)); return add(w, row, box);
  }

  function make(o) {
    var byHand = !o.pro;      // free, or a pack: we write, they send it on the company's page. Only Pro is applied for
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
    function facts(j) { var s = st(j); return JSON.stringify([offer(), o.fills(j), o.waits(), o.resumes().length, j.title, j.company, j.url, j.posting.length, j.resumeId, j.resumeId && o.has(j.resumeId), s.place, s.making, s.going, s.no, s.reading, o.writing(j.id), o.no(j.id), s.closed, s.scored, s.change, s.all]); }

    // ---- we choose. Every resume of this person is counted against this posting by our server, the same way as on the Jobs page (o.match), so it is one number everywhere.
    // Not counted: a resume in another name, and the same words a second time. Good enough to go as it is: what the Jobs page calls a strong match (ATSJobs.model.fits). Everything else is tailored from the best one.
    function mKey(j) { return [o.resumes().map(function (r) { return r.id; }).join(), j.posting.length, j.url, j.title].join('|'); }
    async function score(s) {
      var j = s.job, key = mKey(j), all = o.resumes().slice(0, 40); if (s.mKey === key || !all.length) return; s.mKey = key; if (!s.pct) s.pct = {}; s.scored = false; var out = {}, twin = {}, seen = {}, text = {}, a = null, best = '';
      try {
        await Promise.all(all.map(async function (r) { text[r.id] = String(await o.text(r.id) || ''); })); await o.known();
        all.forEach(function (r) { var t = text[r.id].replace(/\s+/g, ' ').trim(); if (!r.own && !o.mine(text[r.id])) return void (out[r.id] = 1); if (t && seen[t]) { out[r.id] = 1; twin[r.id] = seen[t]; } else if (t) seen[t] = r.id; });
        if (j.posting.trim().length >= LEAST || link(j.url)) a = await Promise.race([Promise.resolve(o.match(j)).catch(function () { return null; }), new Promise(function (ok) { setTimeout(ok, 9000); })]);
      } catch (e) {}
      if (s.mKey !== key) return; var pct = {}, full = {}; ((a && a.matches) || []).forEach(function (m) { if (typeof m.pct === 'number') { pct[m.resume] = Math.round(m.pct); full[m.resume] = m; } });
      var left = all.filter(function (r) { return !out[r.id]; }); if (!left.length) left = all; best = a && a.best ? twin[a.best] || a.best : ''; if (!best || out[best] || !left.some(function (r) { return r.id === best; })) best = left.slice().sort(function (x, y) { return (pct[y.id] || 0) - (pct[x.id] || 0); })[0].id;
      if (!Object.keys(pct).length) best = (await nearest(j, left, text)) || best; if (s.mKey !== key) return;
      s.pct = pct; s.out = out; s.full = full; s.best = best; s.scored = true; if (!s.picked) { s.from = best; s.own = !byHand && !madeFor(s.job) && !(root.ATS_ONE_YES === true && offer().kind === 'pro') && root.ATSJobs.model.fits(full[best]);      // Pro: the tailoring is ours to do, also where the resume fits well (01-01)
        s.letter = null; } draw(s);
    }
    /** No number from our server: the one that shows most of what they ask for, counted in this page. No percent is shown then. */
    async function nearest(j, left, text) {
      if (left.length < 2 || j.posting.trim().length < LEAST) return ''; try { await o.matcher(); } catch (e) { return ''; } var top = null;
      left.forEach(function (r) { var x = root.ATSPosting.check(j.posting, text[r.id]), n = (x.skills || []).concat(x.conds || []).reduce(function (a, y) { return a + (y.status === 'have' ? 1 : y.status === 'near' ? .5 : 0); }, 0); if (!top || n > top.n) top = { id: r.id, n: n }; }); return top && top.n > 0 ? top.id : '';
    }
    /** A name a person can tell apart: what it was written as, for whom and when. */
    function nameOf(r) { return r.own ? 'Your own resume' : r.role || r.name; }
    function subOf(r) { return [r.own ? 'The one you gave us' : r.company && 'Written for ' + r.company, r.day].filter(Boolean).join(', '); }
    function spoken(s, r) { var same = !r.own && r.company && o.resumes().some(function (x) { return x.id !== r.id && !x.own && !(s.out && s.out[x.id]) && plain(nameOf(x)) === plain(nameOf(r)); }); return r.own ? 'your own resume' : 'your ' + nameOf(r) + ' resume' + (same ? ' for ' + r.company : ''); }
    // a form without a place for a letter: none is written. Nobody knows yet: the letter stays, and is left out later if there is no place
    function place(s) { var u = link(s.job.url); if (s.place !== undefined || !u || !o.fills(s.job)) return; s.place = null; Promise.resolve(o.look(u)).then(function (a) { if (a && a.closed) s.closed = true; s.place = a && typeof a.letter === 'string' ? a.letter : null; if (s.place === '') s.letter = false; draw(s); }, function () {}); }
    /** A link that was saved without its title or its text (an old one): read once more, and only what is empty is filled in. */
    function heal(j) {
      var u = link(j.url), s = st(j); if (!u || tried[j.id] || j.title && j.posting.trim().length >= LEAST || !o.read) return; var p = o.read(u); if (!p) return; tried[j.id] = 1; s.reading = true;
      p.then(function (a) { s.reading = false; var x = a && a.job, c = {}; if (x) { if (!j.title && x.title) c.title = x.title.slice(0, 200); if (x.company && (!j.company || !j.title)) c.company = x.company.slice(0, 200); if (j.posting.trim().length < LEAST && x.all) c.posting = x.all; s.closed = !!x.closed; } if (Object.keys(c).length) return o.save(j.id, c).catch(function () {}); }).then(function () { s.job = o.get(j.id) || s.job; draw(s); });
    }

    function field(name, key, value, tag) { var l = el('label', '', name), i = el(tag || 'input'); if (tag) { i.rows = 7; i.maxLength = 20000; } else { i.type = 'text'; i.maxLength = 200; } i.autocomplete = 'off'; i.value = value || ''; i.dataset.key = key; i.id = 'apl' + key; l.htmlFor = i.id; return { l: l, i: i }; }
    function ask(s, title, words, fields, ok, save) {      // what has to be known first
      var f = el('form'), bad = el('p', 'pn-bad', s.bad || ''), b = el('button', 'g-btn g-btn--main', ok); f.noValidate = true; b.type = 'submit'; b.dataset.key = 'keep'; bad.hidden = !s.bad; bad.setAttribute('role', 'alert'); add(f, el('b', 'apl-h', title), words && el('p', 'pn-soft', words)); fields.forEach(function (x) { f.append(x.l, x.i); x.i.addEventListener('input', function () { s.typing = s.typing || {}; s.typing[x.i.dataset.key] = x.i.value; bad.hidden = true; }); }); add(f, bad, add(el('div', 'pn-acts'), b));
      f.addEventListener('submit', async function (e) { e.preventDefault(); if (b.getAttribute('aria-disabled')) return; var c = save(); if (typeof c === 'string') { bad.textContent = c; bad.hidden = false; return fields[0].i.focus(); } b.setAttribute('aria-disabled', 'true'); b.textContent = 'Saving'; s.bad = ''; var was = s.typing; try { await o.save(s.id, c); s.typing = null; } catch (er) { s.typing = was; s.bad = 'It was not saved. What you typed is still here. ' + (offline() ? 'You are offline.' : 'Try again.'); s.drawn = ''; } s.job = o.get(s.id) || s.job; draw(s); }); return f;
    }
    function typed(s, k, v) { return s.typing && s.typing[k] !== undefined ? s.typing[k] : v; }

    function draw(s) {
      var j = s.job, n = s.node, made = madeFor(j), have = o.resumes(), ours = !byHand && o.fills(j), waits = !byHand && o.waits() && !ours, url = link(j.url), x = offer(), paid = o.writing(j.id), key; if (!s.from || !row(s.from)) { s.from = first(); s.best = ''; s.picked = false; }
      if (s.letter === null) s.letter = made ? o.has(made.id) : !s.own && (x.kind !== 'one' || !!x.unknown);      // a letter that costs extra is never chosen for them
      if (paid) s.letter = !!paid.letter; if (s.place === '') s.letter = false;
      var tailored = !s.own, letterHere = made && o.has(made.id), need = tailored && !made || s.letter && !letterHere, included = x.kind === 'pro' || x.kind === 'pack', making = s.making || !!paid, pays = need_(tailored, made, s, letterHere) && !included, posting = j.posting.trim().length >= LEAST;
      key = JSON.stringify([facts(j), s.from, s.best, s.own, s.letter, s.closed, s.paste, have.length, made && made.id]); if (key === s.drawn && n.firstChild) return; s.drawn = key;
      var held = n.contains(document.activeElement) && document.activeElement.dataset.key; n.replaceChildren(); n.dataset.state = making ? 'making' : 'ready';
      function back() { if (!held) return; var f = n.querySelector('[data-key="' + held + '"]'); if (f) f.focus({ preventScroll: true }); }

      function did() { return NEW && byHand && o.applied ? button('g-btn pn-plain apl-did', 'I already applied', 'did', function () { o.applied(o.get(s.id) || j); }) : ''; }      // also before there is a resume or a posting: somebody may only keep track
      if (s.reading) { add(n, el('b', 'apl-h', 'Reading the posting'), el('p', 'pn-soft', 'A few seconds.')); return; }
      if (!j.title) { var t = field('Job title', 'title', typed(s, 'title', '')), c = field('Company', 'company', typed(s, 'company', j.company)); n.append(ask(s, 'What is this job called?', url ? 'We could not read it from the link.' : '', [t, c], 'Save', function () { var v = t.i.value.trim(); return v ? { title: v, company: c.i.value.trim() } : 'Type the job title first.'; })); return back(); }
      if (s.closed) { add(n, el('b', 'apl-h', 'This job has closed'), el('p', 'pn-soft', named(j) + ' does not take applications for it any more.'), add(el('div', 'pn-acts'), button('g-btn g-btn--main', 'See other jobs', 'feed', o.feed))); return; }
      if (s.going && !making) { add(n, el('b', 'apl-h', pays ? 'Opening the checkout' : 'Getting ready'), el('p', 'pn-soft', pays ? 'You pay there. The price stands on top.' : 'A few seconds.')); return; }
      if (making) {
        var wants = s.making ? s.wants : { tailor: true, letter: paid.letter }, l = el('ol', 'pn-steps'); [wants.tailor ? 'Writing your resume for this job' : 'Getting ready', wants.letter && 'Writing your cover letter'].filter(Boolean).forEach(function (w, i) { var li = el('li', i ? '' : 'is-now', w); if (!i) li.setAttribute('aria-current', 'step'); l.append(li); });
        add(n, l, el('p', 'pn-soft', '' + (paid ? 'It is paid. About a minute. It is kept in Resumes too, also when you leave.' : 'About a minute. Keep this page open until then. You can look at other jobs.'))); return;
      }
      if (!have.length) { add(n, el('b', 'apl-h', 'First, your resume'), el('p', 'pn-soft', 'We write the one for this job from it. Only what is true in it goes in.'), add(el('div', 'pn-acts'), button('g-btn g-btn--main', 'Add my resume', 'add-resume', async function (b) { b.setAttribute('aria-disabled', 'true'); try { await o.addResume(); } catch (e) {} b.removeAttribute('aria-disabled'); s.drawn = ''; draw(s); }), NEW && byHand && url ? site(s, url, 'site') : null), did()); return back(); }
      if (need && !posting && s.paste !== 'skip') {
        var p = field('Text of the posting', 'posting', typed(s, 'posting', j.posting), 'textarea'); n.append(ask(s, 'Paste the text of the posting', 'We write your resume for it, so we need what they ask for.', [p], 'Save it', function () { var v = p.i.value.trim(); return v.length >= LEAST ? { posting: v.slice(0, 20000) } : 'That is too short. Copy the whole posting.'; }));
        n.append(add(el('div', 'pn-acts'), url && out('Open the posting', url, 'see'), button('g-btn pn-plain', 'Use my resume as it is', 'asis', function () { s.own = true; s.letter = false; s.paste = 'skip'; draw(s); })), did()); return back();
      }

      // ---- one line for the resume, one for the letter, one for the plan, one button. Everything else waits behind Change
      var from = row(s.from) || {}, best = s.pct && s.pct[s.from], mineN = have.filter(function (r) { return !(s.out && s.out[r.id]); }).length, wait = !s.scored && !made, say = el('p', 'apl-say'), head = add(el('div', 'apl-head'), say), now_ = made && tailored ? s.pct && s.pct[made.id] : best;
      if (wait) { say.textContent = 'Choosing the resume that fits best'; say.classList.add('is-wait'); }
      else if (tailored && made) { say.append('Your resume for this job is ready.'); var g = gain(o.before(j.id), now_); if (g) say.append(' ', el('b', 'apl-pct', g)); }
      else if (tailored && byHand && !far(s) && root.ATSJobs.model.fits(s.full && s.full[s.best])) say.append(mineN > 1 ? 'Your best resume already matches ' : 'Your resume already matches ', el('b', 'apl-pct', best + '%'), '. You can send it as it is, or tailor it.');
      else if (tailored) say.append('We\u2019ll tailor your resume to this job.' + (best === undefined ? '' : mineN > 1 ? ' Your best one matches ' : ' Yours matches '), best === undefined ? '' : el('b', 'apl-pct', best + '%'), best === undefined ? '' : ' now.');
      else { say.append('We\u2019ll send ' + spoken(s, from) + '.'); if (best !== undefined) say.append(' ', el('b', 'apl-pct', best + '% match'), '.'); }
      if (!wait && far(s)) say.prepend(FAR + ' ');
      if (!wait) { var ch = button('g-btn pn-plain apl-ch', s.change ? 'Close' : 'Change', 'change', function () { s.change = !s.change; draw(s); }); ch.setAttribute('aria-expanded', String(!!s.change)); ch.setAttribute('aria-label', s.change ? 'Close the choices' : 'Change the resume or the letter'); head.append(ch); }
      var what = el('div', 'apl-what'), few = s.letter ? need && !included && !x.unknown && NEW && tailored && made ? 'The letter comes with a newly written resume, ' + BOTH + ' for both.' : 'With a cover letter.' : s.place === '' ? 'Their form has no place for a cover letter.' : 'Without a cover letter.' + (need && !included && !x.unknown ? ' With one it is ' + BOTH + '.' : ''); add(n, head);
      if (s.change && !wait) n.append(choices(s, made, tailored, letterHere));
      if (!wait) { add(what, el('p', '', few), byHand && !x.unknown ? null : cost(s, need, x)); n.append(what); } else n.append(add(what, el('p', '', '\u00a0'), el('p', '', '\u00a0')));
      // what is ready can be opened here, and taken along where they apply on the company's own page
      if (!wait && tailored && made) n.append(papers({ kind: 'resume', id: made.id, title: 'Your resume', name: '', files: function () { return o.files(made.id); }, paper: o.paper, edit: o.edit, download: ours ? null : o.download, say: o.say }));
      else if (!wait && !tailored && !ours) n.append(papers({ kind: 'resume', id: s.from, title: 'Your resume', name: '', files: function () { return o.files(s.from); }, paper: o.paper, edit: from.own ? null : o.edit, download: from.own ? null : o.download, say: o.say }));
      if (!wait && s.letter && letterHere) n.append(papers({ kind: 'letter', id: made.id, title: 'Your cover letter', name: '', files: function () { return o.files(made.id); }, letter: function () { return o.letter(made.id); }, paper: o.paper, saveLetter: o.saveLetter, download: ours ? null : o.download, say: o.say }));
      var no_ = s.no || o.no(j.id); if (no_) { var no = el('p', 'pn-note', no_); no.setAttribute('role', 'alert'); n.append(no); }

      var acts = el('div', 'pn-acts apl-go'), main, keepB = function () { if (need && tailored && best !== undefined) o.keepBefore(j.id, best); };
      if (waits || wait) { main = button('g-btn g-btn--main is-pay', waits ? 'One moment' : ours ? 'Apply' : 'Tailor my resume', 'go', function () {}); main.setAttribute('aria-disabled', 'true'); }
      else if (need && !included) main = button('g-btn g-btn--main is-pay', (tailored && !made ? 'Tailor my resume' : NEW && tailored && made ? 'Write both again' : 'Write the letter') + (x.unknown ? '' : ', ' + (s.letter ? BOTH : ONE)), 'go', function (b) { s.no = ''; keepB(); hold(b, 'Opening', function () { return o.buy({ job: o.get(s.id) || j, from: s.from, letter: s.letter }); }); });
      else if (ours) main = button('g-btn g-btn--main is-pay', 'Apply', 'go', function (b) { s.no = ''; keepB(); hold(b, 'Starting', function () { return o.apply({ job: o.get(s.id) || j, from: s.from, tailor: need, own: s.own, made: made && made.id, letter: s.letter }); }); });
      else if (need) main = button('g-btn g-btn--main is-pay', (tailored && !made ? 'Tailor my resume' : 'Write the letter') + (byHand ? price(x) : ''), 'go', function () { keepB(); write(s); });
      else if (url) main = site(s, url, 'go', true);
      else { var u = field('Link to the job', 'url', typed(s, 'url', '')); n.append(ask(s, 'Where do you apply?', 'Add the link and we open their page from here.', [u], 'Save the link', function () { var v = root.ATSJobs.model.webLink(u.i.value); return v ? { url: v } : 'That link does not look right. Copy it from the address bar.'; })); }
      add(acts, main, need && !ours && !wait && !waits && url ? site(s, url, 'site') : null); acts.classList.toggle('apl-go--two', acts.children.length > 1);
      add(n, acts, !wait && !ours && !waits && url ? el('p', 'pn-soft apl-then', need || NEW ? 'Their site opens in a new tab, and we ask if you applied.' : 'Their page opens in a new tab. Tell us after if you applied.') : null);
      if (!wait && o.applied) n.append(button('g-btn pn-plain apl-did', 'I already applied', 'did', function () { o.applied(o.get(s.id) || j); }));
      if (!wait && byHand && proCan(j)) n.append(proLine());
      if (main && main.dataset.key === 'go' && held === 'go') main.focus({ preventScroll: true }); back();
    }
    /** Behind Change: tailored, or one of their resumes, the best first; the letter on or off. What we would do is marked, and nothing here is needed to go on. */
    function choices(s, made, tailored, letterHere) {
      var w = el('div', 'apl-change'), g = el('div', 'apl-opts'), MOST = 4, ours_ = o.resumes().filter(function (r) { return (!s.out || !s.out[r.id]) && !(made && r.id === made.id); }), fits = !made && root.ATSJobs.model.fits(s.full && s.full[s.best]); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', 'Which resume');
      ours_.sort(function (a, b) { return (a.id === s.best ? -1 : b.id === s.best ? 1 : 0) || ((s.pct || {})[b.id] === undefined ? -1 : s.pct[b.id]) - ((s.pct || {})[a.id] === undefined ? -1 : s.pct[a.id]); });
      function opt(key, name, sub, pct, on, best, set) {
        var l = el('label', 'apl-opt'), i = el('input'), t = el('span', 'apl-opt__t'); i.type = 'radio'; i.name = 'apl-' + s.id; i.checked = on; i.dataset.key = 'pick-' + key; i.addEventListener('change', function () { s.picked = true; set(); draw(s); });
        add(t, add(el('b', '', name), best && el('i', '', 'Recommended')), sub && el('small', '', sub)); add(l, i, t, pct === undefined ? null : el('span', 'apl-opt__p', pct + '%')); g.append(l);
      }
      opt('tailored', 'Tailored to this job', made ? 'Ready' : 'From your best one, only what is true', made ? s.pct && s.pct[made.id] : undefined, tailored, !fits, function () { s.own = false; s.from = s.best || s.from; s.letter = null; });
      (s.all ? ours_ : ours_.slice(0, MOST)).forEach(function (r) { opt(r.id, nameOf(r), subOf(r), s.pct && s.pct[r.id], !tailored && s.from === r.id, fits && r.id === s.best, function () { s.own = true; s.from = r.id; s.letter = false; }); });
      w.append(g); if (!s.all && ours_.length > MOST) w.append(button('g-btn pn-plain', 'Show all ' + ours_.length, 'all', function () { s.all = true; draw(s); }));
      if (s.place !== '') { var lab = el('label', 'apl-let'), c = el('input'); c.type = 'checkbox'; c.checked = !!s.letter; c.dataset.key = 'letter'; c.addEventListener('change', function () { s.letter = c.checked; draw(s); }); add(lab, c, el('span', '', 'Add a cover letter')); w.append(lab); }
      return w;
    }
    function need_(tailored, made, s, letterHere) { return tailored && !made || s.letter && !letterHere; }
    // ---- a button says what it does for this person. "Apply" alone: we apply (Pro, a form we fill in). Else the resume is written, with its price on the button, and their own site is the second way
    function price(x) { return x.unknown ? '' : x.kind === 'one' ? ', ' + ONE : x.kind === 'pack' ? ', uses 1 of ' + x.left : ''; }
    /** kind: 'apply' | 'tailor' | 'site'. price: what one press takes, '' where the next screen says it. both: with a letter, where that costs more. */
    function way(j) {
      var x = offer(), url = link(j.url), made = madeFor(j), go = !!(o.resumes().length && String(j.posting || '').trim().length >= LEAST && !x.unknown);
      if (!byHand && (o.fills(j) || o.waits())) return { kind: 'apply', words: 'Apply', url: url };
      if (made && url) return { kind: 'site', words: 'Apply on their site', url: url };
      return { kind: 'tailor', words: 'Tailor my resume', go: go, price: go ? price(x) : '', both: go && x.kind === 'one' ? ', ' + BOTH : '', url: url, pro: byHand && proCan(j) };
    }
    function proCan(j) { var u = link(j.url); return !!root.ATS_APPLY_LAUNCHED && !!u && (o.fills(j) || ghost(u)); }      // said only where it is true
    function proLine() { var p = el('p', 'pn-soft apl-pro'), a = el('a', '', 'Pro applies for you.'); a.href = '#plan'; a.dataset.key = 'pro'; p.append(a); return p; }
    function site(s, url, key, main) { var a = out('Apply on their site', url, key, main); if (!main) a.classList.remove('pn-plain'); a.addEventListener('click', function () { setTimeout(function () { o.went(s.id); }, 300); }); return a; }
    /** Pressed where the price stood on the button: nothing is asked a second time. One resume: the checkout opens. A pack or Pro: it is written. */
    async function start(id, letter) {
      var j = o.get(id); if (!j) return; var s = st(j), x = offer(); s.job = j; s.own = false; s.picked = false; if (s.going || s.making || x.unknown || !o.resumes().length || j.posting.trim().length < LEAST || madeFor(j)) return draw(s);
      s.going = true; s.no = ''; draw(s);
      try {
        await weigh(j); s.own = false; s.letter = letter === undefined ? x.kind !== 'one' && s.place !== '' : !!letter; var pct = s.pct && s.pct[s.from]; if (pct !== undefined) o.keepBefore(id, pct);
        if (x.kind === 'one') await o.buy({ job: o.get(id) || j, from: s.from, letter: s.letter }); else { s.going = false; return write(s); }
      } catch (e) { s.no = offline() ? 'You are offline. Nothing was paid. Try again when you are back.' : 'The checkout did not open. Nothing was paid. Try again.'; }
      s.going = false; draw(s);
    }
    function ghost(url) { return /^https:\/\/(job-boards|boards)\.greenhouse\.io\/[\w-]+\/jobs\/\d+/.test(url); }
    function out(words, url, key, main) { var a = el('a', 'g-btn' + (main ? ' g-btn--main' : ' pn-plain'), words); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dataset.key = key; return a; }
    // what it takes from their plan, before it is taken
    function cost(s, need, x) {
      if (!need) return el('p', '', 'Uses nothing from your plan.'); if (x.unknown) return el('p', '', 'We could not check your plan. You see the price before you pay.');
      if (x.kind === 'pro') return el('p', '', 'Uses 1 of your ' + x.left + ' tailored resume' + (x.left === 1 ? '' : 's') + ' this month.'); if (x.kind === 'pack') return el('p', '', 'Uses 1 of your ' + x.left + ' tailored resume' + (x.left === 1 ? '' : 's') + '.');
      return el('p', '', (o.pro ? 'This month\u2019s 50 are used. ' : '') + (s.letter ? 'The resume with its letter is ' + BOTH + '.' : 'The tailored resume is ' + ONE + '.'));
    }
    async function hold(b, words, f) { var was = b.textContent; b.setAttribute('aria-disabled', 'true'); b.textContent = words; try { await f(); } catch (e) { o.say(offline() ? 'You are offline. Connect to the internet, then try again.' : 'That did not work. Nothing was sent. Try again.'); } b.removeAttribute('aria-disabled'); if (b.isConnected) b.textContent = was; }
    // a form we can't fill in: the papers are written right here, then their page opens
    async function write(s) {
      if (s.making) return; var j = o.get(s.id) || s.job; s.wants = { tailor: !s.own, letter: s.letter }; s.no = ''; s.making = true; draw(s);
      try { await o.write({ job: j.id, from: s.from, posting: j.posting, letter: s.letter }); } catch (e) { s.no = /none left/.test(e.message) ? 'You used all your tailored resumes for this month. Your own resume still works.' : offline() ? 'You are offline. Nothing was made. Try again when you are back.' : 'It was not made this time. Try again, or use your resume as it is.'; }
      s.making = false; s.job = o.get(s.id) || s.job; if (!s.no) s.letter = s.wants.letter; draw(s);
    }
    // ---- without this panel: pressed on the card of a new job, it starts at once and chooses on the way
    /** Everything is there to go by itself: a form we fill in, a resume, the posting, and a plan that pays for it. */
    function ready(j) { var x = offer(); return !!(!byHand && j && j.title && o.fills(j) && o.resumes().length && j.posting.trim().length >= LEAST && (x.kind === 'pro' || x.kind === 'pack')); }
    async function weigh(j) {
      var s = st(j); s.job = j; place(s); await score(s); if (!s.from || !row(s.from)) { s.from = first(); s.own = false; } var made = madeFor(j); if (s.letter === null) s.letter = made ? o.has(made.id) : !s.own; if (s.place === '') s.letter = false;
      s.need = !s.own && !made || s.letter && !(made && o.has(made.id)); return s;
    }
    async function decide(j) {
      var s = await weigh(j), made = madeFor(j), pct = s.pct && s.pct[s.from]; if (s.need && !s.own && pct !== undefined) o.keepBefore(j.id, pct);
      return { job: j, from: s.from, tailor: s.need, own: s.own, made: made && made.id, letter: s.letter, say: s.own ? 'We send ' + spoken(s, row(s.from)) + '.' : s.need ? 'We tailor your resume' + (s.letter ? ' and write a letter.' : '.') : 'We send the resume made for it.' };
    }
    var FAR = 'This one is a long shot. Most of what they ask for is not on your resume.'; function far(s) { return root.ATSJobs.model.far(s.full && s.full[s.best]); }
    async function preview(j) { var s = await weigh(Object.assign({ id: 'new ' + j.url + j.title, resumeId: '' }, j)), x = offer(), pct = s.pct && s.pct[s.from], low = far(s), hand = byHand || !(o.fills(j) || o.waits()), left = hand && !byHand && x.kind === 'pro' ? ' Uses 1 of your ' + x.left + '.' : '', fit_ = hand && pct !== undefined && root.ATSJobs.model.fits(s.full && s.full[s.best]), many = o.resumes().filter(function (r) { return !(s.out && s.out[r.id]); }).length > 1; if (hand) return (low && pct !== undefined ? FAR.replace('shot', 'shot (' + pct + '%)') + ' Tailoring can\u2019t add what you have not done.' : pct === undefined ? 'We write your resume for this job. Only what is true in yours goes in.' : (many ? 'Your best resume' : 'Your resume') + (fit_ ? ' already matches ' + pct + '%. You can send it as it is, or tailor it.' : ' matches ' + pct + '% now. Tailoring shows what fits this job first.')) + left; return low && !s.own ? FAR.replace('shot', 'shot (' + pct + '%)') + ' We\u2019ll tailor your resume. Uses 1 of your ' + x.left + '.' : s.own ? (low ? FAR + ' ' : '') + 'We\u2019ll send ' + spoken(s, row(s.from)) + '.' + (pct === undefined ? '' : ' ' + pct + '% match.') : 'We\u2019ll tailor your resume to this job.' + (pct === undefined ? '' : (many ? ' Your best one matches ' : ' Yours matches ') + pct + '% now.') + ' Uses 1 of your ' + x.left + '.'; }
    return { way: way, start: start, facts: facts, heal: heal, madeFor: madeFor, ready: ready, decide: decide, preview: preview, making: function (id) { return !!(S[id] && S[id].making); },
      node: function (j) { var s = st(j); s.job = j; heal(j); draw(s); if (!s.reading && j.title) { score(s); place(s); } return s.node; } };
  }
  /** What tailoring did, in real numbers: before is the resume it was made from, now the new one. '' while nobody has counted. */
  function gain(before, now) { return now === undefined || now === null ? '' : typeof before !== 'number' ? now + '% match' : before === now ? (root.ATS_ONE_YES && now >= 85 ? now + '% match' : 'Still ' + now + '%') : before + '% to ' + now + '%'; }
  root.ATSApplyPlan = { make: make, papers: papers, gain: gain };
})(window);
