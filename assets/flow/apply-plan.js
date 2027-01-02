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
 *   pickKeep(id, value): which resume they chose, kept with the job as j.pick ('tailored', or the id of one that goes as it is),
 *   get(id) the job as it is now, save(id, changes) -> Promise, read(url) -> Promise of { job } or { why } (assets/read-link.js) or null, matcher() -> Promise: assets/posting-match.js is there, went(id): they opened the company's page, applied(job), feed(): go to Jobs, seePro(), say }
 *   plan.node(job) -> the node, always the same one for a job      plan.facts(job)      plan.heal(job): a saved link without a title is read again
 *   plan.ready(job): can it start with one press, without this panel      plan.decide(job) -> Promise of what apply() takes
 *   plan.picker(job, tell) -> { node, value(sure), line() }: the same choice for a job that is not kept yet (assets/add-job.js)      plan.warm(): which of their resumes count, before a job is there
 * ATSApplyPlan.papers(...)   a resume or a letter with Open and Edit, also for the last look in assets/apply.js
 * Every stored text goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var MOST = 3, LEAST = 50, ONE = '$1', BOTH = '$1.50';      // the prices of today, as on /tailor/ and Plan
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
    var get = x.download && button('g-btn pn-plain', 'PDF', 'pdf-' + what, async function (b) { b.setAttribute('aria-disabled', 'true'); try { await x.download(x.id, x.kind === 'letter' ? 'letter-pdf' : 'pdf'); } catch (e) { if (x.say) x.say('The PDF did not come. Try again.'); } b.removeAttribute('aria-disabled'); }); if (get) get.setAttribute('aria-label', 'Download the ' + what + ' as PDF');
    add(row, add(el('div'), el('b', '', x.title), x.name && el('small', '', x.name)), add(el('span', 'apl-paper__b'), see, pen, get)); return add(w, row, box);
  }

  function make(o) {
    var S = {}, tried = {};      // for each job: what they chose, and what is being made
    function st(j) {
      if (S[j.id]) return S[j.id]; var s = S[j.id] = { id: j.id, node: el('section', 'apl'), from: '', own: false, letter: null, place: undefined, making: false, no: '', job: j, drawn: '' };
      if (j.pick === 'tailored') s.picked = true; else if (j.pick && row(j.pick)) { s.picked = s.own = true; s.from = j.pick; s.letter = false; } return s;      // chosen before, in the box of a new job or here, and kept with the job
    }
    function named(j) { return j.company || 'this company'; }
    function row(id) { return o.resumes().filter(function (r) { return r.id === id; })[0]; }
    /** The resume that was written for this very job: it is tied to the job and carries its company or its title. A resume of another job that was only picked for it is not that. */
    function madeFor(j) {
      var r = j.resumeId && row(j.resumeId); if (!r || r.own) return null; var a = plain(r.company), b = plain(j.company), c = plain(r.role), d = plain(j.title), near = function (x, y) { return !!x && !!y && (x === y || (' ' + x + ' ').indexOf(' ' + y + ' ') >= 0 || (' ' + y + ' ').indexOf(' ' + x + ' ') >= 0); };
      return (a && b ? near(a, b) : near(c, d)) ? r : null;
    }
    function first() { var all = o.resumes(); return (all.filter(function (r) { return r.own; })[0] || all[0] || {}).id || ''; }
    function offer() { return o.offer() || { kind: 'one', unknown: true }; }
    function facts(j) { var s = st(j); return JSON.stringify([offer(), o.fills(j), o.waits(), o.resumes().length, j.title, j.company, j.url, j.posting.length, j.resumeId, j.resumeId && o.has(j.resumeId), s.place, s.making, s.no, s.reading, o.writing(j.id), o.no(j.id), s.closed, s.scored, s.all, j.pick]); }

    // ---- we choose. Every resume of this person is counted against this posting by our server, the same way as on the Jobs page (o.match), so it is one number everywhere.
    // Not counted: a resume in another name, and the same words a second time. Good enough to go as it is: what the Jobs page calls a strong match (ATSJobs.model.fits). Everything else is tailored from the best one.
    function mKey(j) { return [o.resumes().map(function (r) { return r.id; }).join(), j.posting.length, j.url, j.title].join('|'); }
    /** Which of their resumes count at all: known without any job, so the list has its right length before the numbers come. */
    var use = { key: '', known: false, n: 0 };
    function warm() {
      var all = o.resumes().slice(0, 40), key = all.map(function (r) { return r.id; }).join(); if (use.key === key && use.p) return use.p; var u = use = { key: key, known: false, n: all.length };
      return u.p = (async function () {
        var out = {}, twin = {}, seen = {}, text = {}; await Promise.all(all.map(async function (r) { text[r.id] = String(await o.text(r.id) || ''); })); await o.known();
        all.forEach(function (r) { var t = text[r.id].replace(/\s+/g, ' ').trim(); if (!r.own && !o.mine(text[r.id])) return void (out[r.id] = 1); if (t && seen[t]) { out[r.id] = 1; twin[r.id] = seen[t]; } else if (t) seen[t] = r.id; });
        u.n = all.filter(function (r) { return !out[r.id]; }).length || all.length; u.known = true; return { out: out, twin: twin, text: text };
      })().catch(function (e) { if (use === u) use = { key: '', known: false, n: 0 }; throw e; });
    }
    async function score(s) {
      var j = s.job, key = mKey(j), all = o.resumes().slice(0, 40); if (s.mKey === key) return s.going; if (!all.length) return; s.mKey = key; if (!s.pct) s.pct = {}; s.scored = false; return s.going = count(s, j, key, all);
    }
    async function count(s, j, key, all) {
      var out = {}, twin = {}, text = {}, a = null, best = '';
      try {
        var w_ = await warm(); out = w_.out; twin = w_.twin; text = w_.text;
        if (j.posting.trim().length >= LEAST || link(j.url)) a = await Promise.race([Promise.resolve(o.match(j)).catch(function () { return null; }), new Promise(function (ok) { setTimeout(ok, 9000); })]);
      } catch (e) {}
      if (s.mKey !== key) return; var pct = {}, full = {}; ((a && a.matches) || []).forEach(function (m) { if (typeof m.pct === 'number') { pct[m.resume] = Math.round(m.pct); full[m.resume] = m; } });
      var left = all.filter(function (r) { return !out[r.id]; }); if (!left.length) left = all; best = a && a.best ? twin[a.best] || a.best : ''; if (!best || out[best] || !left.some(function (r) { return r.id === best; })) best = left.slice().sort(function (x, y) { return (pct[y.id] || 0) - (pct[x.id] || 0); })[0].id;
      if (!Object.keys(pct).length) best = (await nearest(j, left, text)) || best; if (s.mKey !== key) return;
      s.pct = pct; s.out = out; s.full = full; s.best = best; var adds = !s.picked && o.adds && await Promise.resolve(o.adds(s.job)).catch(function () { return false; }); if (s.mKey !== key) return;      // they told us something this job asks for and no resume shows: then one is made, also where theirs is strong
      s.scored = true; if (s.picked && !s.own) s.from = best; if (!s.picked) { s.from = best; s.own = !madeFor(s.job) && !adds && root.ATSJobs.model.fits(full[best]); s.letter = null; } draw(s);
    }
    /** No number from our server: the one that shows most of what they ask for, counted in this page. No percent is shown then. */
    async function nearest(j, left, text) {
      if (left.length < 2 || !text[left[0].id] || j.posting.trim().length < LEAST) return ''; try { await o.matcher(); } catch (e) { return ''; } var top = null;
      left.forEach(function (r) { var x = root.ATSPosting.check(j.posting, text[r.id]), n = (x.skills || []).concat(x.conds || []).reduce(function (a, y) { return a + (y.status === 'have' ? 1 : y.status === 'near' ? .5 : 0); }, 0); if (!top || n > top.n) top = { id: r.id, n: n }; }); return top && top.n > 0 ? top.id : '';
    }
    /** A name a person can tell apart: what it was written as, for whom and when. */
    function nameOf(r) { return r.own ? 'Your own resume' : r.role || r.name; }
    function subOf(r) { return [r.own ? 'The one you gave us' : r.company && 'For ' + r.company, r.day].filter(Boolean).join(', '); }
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
      if (s.paint) return s.paint(); var j = s.job, n = s.node, made = madeFor(j), have = o.resumes(), ours = o.fills(j), waits = o.waits() && !ours, url = link(j.url), x = offer(), paid = o.writing(j.id), key; if (!s.from || !row(s.from)) { s.from = first(); s.best = ''; s.picked = false; }
      if (s.letter === null) s.letter = made ? o.has(made.id) : !s.own && (x.kind !== 'one' || !!x.unknown);      // a letter that costs extra is never chosen for them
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
        add(n, l, el('p', 'pn-soft', '' + (paid ? 'It is paid. About a minute. It is kept in Resumes too, also when you leave.' : 'About a minute. Keep this page open until then. You can look at other jobs.'))); return;
      }
      if (!have.length) { add(n, el('b', 'apl-h', 'First, your resume'), el('p', 'pn-soft', 'We write the one for this job from it. Only what is true in it goes in.'), add(el('div', 'pn-acts'), button('g-btn g-btn--main', 'Add my resume', 'add-resume', async function (b) { b.setAttribute('aria-disabled', 'true'); try { await o.addResume(); } catch (e) {} b.removeAttribute('aria-disabled'); s.drawn = ''; draw(s); }))); return back(); }
      if (need && !posting && s.paste !== 'skip') {
        var p = field('Text of the posting', 'posting', typed(s, 'posting', j.posting), 'textarea'); n.append(ask(s, 'Paste the text of the posting', 'We write your resume for it, so we need what they ask for.', [p], 'Save it', function () { var v = p.i.value.trim(); return v.length >= LEAST ? { posting: v.slice(0, 20000) } : 'That is too short. Copy the whole posting.'; }));
        n.append(add(el('div', 'pn-acts'), url && out('Open the posting', url, 'see'), button('g-btn pn-plain', 'Use my resume as it is', 'asis', function () { s.own = s.picked = true; s.letter = false; s.paste = 'skip'; keep(s); draw(s); }))); return back();
      }

      // ---- which resume, with a letter or without, what it takes from their plan, and one button. Every part has its room from the start, so Apply stands still while the numbers come
      var from = row(s.from) || {}, best = s.pct && s.pct[s.from], wait = !s.scored && !made; n.append(choices(s, made));
      n.append(letterRow(s, made, need && !included && !x.unknown && !letterHere)); n.append(add(el('div', 'apl-what'), wait ? el('p', '', '\u00a0') : cost(s, need, x)));
      var no_ = s.no || o.no(j.id); if (no_) { var no = el('p', 'pn-note', no_); no.setAttribute('role', 'alert'); n.append(no); }

      var acts = el('div', 'pn-acts apl-go'), main, keepB = function () { if (need && tailored && best !== undefined) o.keepBefore(j.id, best); };
      if (waits || wait) { main = button('g-btn g-btn--main is-pay', waits ? 'One moment' : 'Apply', 'go', function () {}); main.setAttribute('aria-disabled', 'true'); }
      else if (need && !included) main = button('g-btn g-btn--main is-pay', (tailored && !made ? 'Tailor my resume' : 'Write the letter') + (x.unknown ? '' : ', ' + (s.letter ? BOTH : ONE)), 'go', function (b) { s.no = ''; keepB(); hold(b, 'Opening', function () { return o.buy({ job: o.get(s.id) || j, from: s.from, letter: s.letter }); }); });
      else if (ours) main = button('g-btn g-btn--main is-pay', need && tailored ? 'Tailor and apply' : 'Apply', 'go', function (b) { s.no = ''; keepB(); hold(b, 'Starting', function () { return o.apply({ job: o.get(s.id) || j, from: s.from, tailor: need, own: s.own, made: made && made.id, letter: s.letter }); }); });
      else if (need) main = button('g-btn g-btn--main is-pay', tailored ? 'Tailor and apply' : 'Write the letter', 'go', function () { keepB(); write(s); });
      else if (url) { main = out('Apply on their site', url, 'go', true); main.addEventListener('click', function () { setTimeout(function () { o.went(s.id); }, 300); }); }
      else { var u = field('Link to the job', 'url', typed(s, 'url', '')); n.append(ask(s, 'Where do you apply?', 'Add the link and we open their page from here.', [u], 'Save the link', function () { var v = root.ATSJobs.model.webLink(u.i.value); return v ? { url: v } : 'That link does not look right. Copy it from the address bar.'; })); }
      add(acts, main); add(n, acts, !wait && !ours && !waits && url ? el('p', 'pn-soft apl-then', need ? 'Then their page opens and you send it there.' : 'Their page opens in a new tab. Tell us after if you applied.') : null);
      // what is ready can be opened here, and taken along where they apply on the company's own page. Under Apply, so the button never moves for it
      if (!wait && tailored && made) n.append(papers({ kind: 'resume', id: made.id, title: 'Your resume', name: '', files: function () { return o.files(made.id); }, paper: o.paper, edit: o.edit, download: ours ? null : o.download, say: o.say }));
      else if (!wait && !tailored) n.append(papers({ kind: 'resume', id: s.from, title: 'Your resume', name: '', files: function () { return o.files(s.from); }, paper: o.paper, edit: from.own ? null : o.edit, download: ours || from.own ? null : o.download, say: o.say }));
      if (!wait && s.letter && letterHere) n.append(papers({ kind: 'letter', id: made.id, title: 'Your cover letter', name: '', files: function () { return o.files(made.id); }, letter: function () { return o.letter(made.id); }, paper: o.paper, saveLetter: o.saveLetter, download: ours ? null : o.download, say: o.say }));
      if (!o.pro && ghost(link(j.url))) n.append(button('g-btn pn-plain', 'With Pro we fill in their form for you', 'pro', o.seePro));
      if (main && main.dataset.key === 'go' && held === 'go') main.focus({ preventScroll: true }); back();
    }
    /** Tailored to this job, or one of their own as it is: the three that match best, the best one first. What we would do is marked and chosen already. Every line has the same height and the list its length from the start. */
    function choices(s, made) {
      var w = el('div', 'apl-pick'), g = el('div', 'apl-opts'), P = s.pct || {}, wait = !s.scored, tailored = !s.own, fits = !made && root.ATSJobs.model.fits(s.full && s.full[s.best]), all = o.resumes(), ours_ = all.filter(function (r) { return (!s.out || !s.out[r.id]) && !(made && r.id === made.id); }), h = el('p', 'apl-pick__h'), many = Object.keys(P).length > 0;
      var room = Math.min(MOST, Math.max(0, (use.known ? use.n : all.length) - (made && !(s.out && s.out[made.id]) ? 1 : 0))); h.id = 'aplh-' + (s.key = s.key || Math.random().toString(36).slice(2, 8)); add(h, el('b', '', 'Which resume'), el('span', '', wait ? 'Checking the match' : many ? 'Match' : '')); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-labelledby', h.id); if (wait) g.setAttribute('aria-busy', 'true');
      ours_.sort(function (a, b) { return (a.id === s.best ? -1 : b.id === s.best ? 1 : 0) || (P[b.id] === undefined ? -1 : P[b.id]) - (P[a.id] === undefined ? -1 : P[a.id]); });
      var few = s.all ? ours_ : ours_.slice(0, MOST), now = s.own && row(s.from); if (now && !wait && !few.some(function (r) { return r.id === now.id; })) few[few.length < MOST ? few.length : MOST - 1] = now;      // chosen before, and no longer among the best: it still stands here
      function opt(key, name, sub, pct, on, best, set) {
        var l = el('label', 'apl-opt'), i = el('input'), t = el('span', 'apl-opt__t'), small = el('small'); i.type = 'radio'; i.name = 'apl-' + s.key; i.checked = on; i.dataset.key = 'pick-' + key; i.addEventListener('change', function () { s.picked = true; set(); keep(s); draw(s); });
        if (best) small.append(el('i', '', 'Recommended'), sub ? ', ' + sub.charAt(0).toLowerCase() + sub.slice(1) : ''); else small.textContent = sub; t.title = name; add(t, el('b', '', name), small); add(l, i, t, pct === undefined ? null : el('span', 'apl-opt__p is-' + (pct >= root.ATSJobs.model.GOOD ? 'strong' : pct >= 40 ? 'fair' : 'low'), pct + '%')); g.append(l);
      }
      var did = made && gain(o.before(s.job.id), P[made.id]); opt('tailored', 'Tailored to this job', made ? 'Ready' + (did && !/match$/.test(did) ? ', ' + did : '') : 'From your best one', made ? P[made.id] : undefined, tailored && (!wait || !!made || !!s.picked), !wait && !fits, function () { s.own = false; s.paste = ''; s.from = s.best || s.from; s.letter = null; });
      if (wait) for (var k_ = 0; k_ < room; k_++) { var b_ = el('div', 'apl-opt is-wait'); b_.setAttribute('aria-hidden', 'true'); add(b_, el('i'), add(el('span', 'apl-opt__t'), el('b'), el('small'))); g.append(b_); }
      else few.forEach(function (r) { opt(r.id, nameOf(r), subOf(r), P[r.id], !tailored && s.from === r.id, fits && r.id === s.best, function () { s.own = true; s.from = r.id; s.letter = false; }); });
      s.room = Math.max(s.room || 0, room + 1); g.style.minHeight = s.room * 58 + 'px'; add(w, h, g); if (!s.paint && !wait && !s.all && ours_.length > MOST) w.append(button('g-btn pn-plain apl-all', 'Show all ' + ours_.length, 'all', function () { s.all = true; draw(s); })); else if (!s.paint && !s.all && room === MOST && (use.known ? use.n - (made ? 1 : 0) : all.length) > MOST) w.append(el('div', 'apl-all')); return w;
    }
    /** The letter: on or off, or why there is none. One line of the same height either way. */
    function letterRow(s, made, costs) {
      if (s.place === '') return el('p', 'apl-let', 'Their form has no place for a cover letter.'); var lab = el('label', 'apl-let'), c = el('input'); c.type = 'checkbox'; c.checked = !!s.letter; c.dataset.key = 'letter'; c.addEventListener('change', function () { s.letter = c.checked; draw(s); }); return add(lab, c, el('span', '', 'Add a cover letter' + (costs && !s.letter ? ', ' + BOTH + ' with it' : '')));
    }
    function value(s) { return s.own ? s.from : 'tailored'; }
    function keep(s) { if (!s.paint && o.pickKeep && o.get(s.id)) Promise.resolve(o.pickKeep(s.id, value(s))).catch(function () {}); }      // not kept this time: it still counts on this page
    /** The same choice for a job that is not in the list yet. What Apply takes stands in tell(words), under the buttons. */
    function picker(j, tell) {
      var id = 'new ' + Math.random(), box = el('div'), s = st(Object.assign({}, j, { id: id })), was = '';
      function line() { if (!s.scored) return ''; var x = offer(), c = cost(s, s.need, x).textContent; return s.need && !s.own && s.letter ? c.replace(/\.$/, ', with a cover letter.').replace('The resume with its letter is ' + BOTH + ', with a cover letter.', 'The resume with its letter is ' + BOTH + '.') : c; }
      s.paint = function () {
        if (s.letter === null) s.letter = !s.own && offer().kind !== 'one'; if (s.place === '') s.letter = false; s.need = !s.own || !!s.letter; var key = JSON.stringify([s.scored, s.own, s.from, s.best, s.pct, use.known, use.n, s.letter]); if (key !== was) { was = key; var held = box.contains(document.activeElement) && document.activeElement.dataset.key; box.replaceChildren(choices(s, null)); var f = held && box.querySelector('[data-key="' + root.CSS.escape(held) + '"]'); if (f) f.focus({ preventScroll: true }); } tell(line());
      };
      s.paint(); warm().then(function () { if (!s.scored) s.paint(); }, function () {}); score(s); place(s);
      return { node: box, line: line, value: function (sure) { return s.picked || sure && s.scored ? value(s) : ''; } };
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
      try { await o.write({ job: j.id, from: s.from, posting: s.words || j.posting, letter: s.letter }); } catch (e) { s.no = /none left/.test(e.message) ? 'You used all your tailored resumes for this month. Your own resume still works.' : offline() ? 'You are offline. Nothing was made. Try again when you are back.' : 'It was not made this time. Try again, or use your resume as it is.'; }
      s.making = false; s.job = o.get(s.id) || s.job; if (!s.no) s.letter = s.wants.letter; draw(s);
    }
    // ---- without this panel: pressed on the card of a new job, it starts at once and chooses on the way
    /** Everything is there to go by itself: a form we fill in, a resume, the posting, and a plan that pays for it. */
    function ready(j) { var x = offer(); return !!(j && j.title && o.fills(j) && o.resumes().length && j.posting.trim().length >= LEAST && (x.kind === 'pro' || x.kind === 'pack')); }
    async function weigh(j) {
      var s = st(j); s.job = j; place(s); await score(s); if (!s.from || !row(s.from)) { s.from = first(); s.own = false; } var made = madeFor(j); if (s.letter === null) s.letter = made ? o.has(made.id) : !s.own; if (s.place === '') s.letter = false;
      s.need = !s.own && !made || s.letter && !(made && o.has(made.id)); return s;
    }
    /** What goes out: the choice they made, or saw made, before they pressed Apply (j.pick). The card of the job says while it lasts that we match it. */
    function tell_(id, step) { document.dispatchEvent(new CustomEvent('atshack:step', { detail: { id: id, step: step } })); }
    /** "Tailor and apply on their site" (assets/job-feed.js): this panel opens and the resume is being written already. What has to be paid first stands here with its price and waits for a press. */
    async function prepare(j, words, from) {      // from: the resume that job was checked against. It is written from that one, also when one was made before: they pressed Tailor
      var s = st(j), x = offer(); if (s.making) return; s.job = j; s.words = words || ''; s.from = from && row(from) ? from : s.from || first(); s.picked = true; s.own = false; s.letter = null; await weigh(j); if (from && row(from)) s.from = from; if ((s.need || from) && (x.kind === 'pro' || x.kind === 'pack')) return write(s); s.drawn = ''; draw(s);
    }
    // want: { way: 'tailor' | 'asis', from }, pressed on a job in the list (assets/job-feed.js). Then nothing is ours to choose: the resume is written from that one, or that one goes unchanged and nothing is taken from the plan
    async function decide(j, want) {
      if (want && row(want.from)) {
        var t = st(j), m_ = madeFor(j); t.job = j; t.picked = true; t.from = want.from;
        if (want.way === 'asis') { var same = !!m_ && m_.id === want.from; t.own = !same; t.letter = same && t.place !== '' && o.has(m_.id); t.need = false; return { job: j, from: t.from, tailor: false, own: !same, made: same && m_.id, letter: t.letter, say: same ? 'We send the resume made for it.' : 'We send ' + spoken(t, row(t.from)) + '.' }; }
        t.own = false; t.letter = null; await weigh(j); t.from = want.from; t.letter = t.place !== ''; if (t.pct && t.pct[t.from] !== undefined) o.keepBefore(j.id, t.pct[t.from]);
        return { job: j, from: t.from, tailor: true, own: false, letter: t.letter, say: 'We tailor your resume' + (t.letter ? ' and write a letter.' : '.') };
      }
      tell_(j.id, 'match'); var s = await weigh(j); tell_(j.id, 'matched'); var made = madeFor(j), pct = s.pct && s.pct[s.from]; if (s.need && !s.own && pct !== undefined) o.keepBefore(j.id, pct);
      return { job: j, from: s.from, tailor: s.need, own: s.own, made: made && made.id, letter: s.letter, say: s.own ? 'We send ' + spoken(s, row(s.from)) + '.' : s.need ? 'We tailor your resume' + (s.letter ? ' and write a letter.' : '.') : 'We send the resume made for it.' };
    }
    return { facts: facts, warm: function () { warm().catch(function () {}); }, picker: picker, heal: heal, madeFor: madeFor, ready: ready, decide: decide, prepare: prepare, making: function (id) { return !!(S[id] && S[id].making); },
      node: function (j) { var s = st(j); s.job = j; heal(j); draw(s); if (!s.reading && j.title) { score(s); place(s); } return s.node; } };
  }
  /** What tailoring did, in real numbers: before is the resume it was made from, now the new one. '' while nobody has counted. */
  function gain(before, now) { return now === undefined || now === null ? '' : typeof before !== 'number' ? now + '% match' : before === now ? 'Still ' + now + '%' : before + '% to ' + now + '%'; }
  root.ATSApplyPlan = { make: make, papers: papers, gain: gain };
})(window);
