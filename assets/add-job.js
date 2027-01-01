/* assets/add-job.js (01-01): "Add a job" on Applications. One field for the link, nothing else: pasted, it starts by itself, the field gives way to a small card of the job,
 * and under it stand the ways a person may want: the one that goes on (its words say what it does for this person, o.way), their site, Save for later, I already applied. One press each. Nothing is saved before one of them.
 * Only what could not be read is asked, with the link kept. A whole posting pasted instead of a link works too. Its HTML: #addPart in account.html. Styles: assets/apps-board.css.
 *   ATSAddJob.mount({ user, jobs(), nameOf(job), save(fields) -> Promise(id), done(kind, id), there(job), why(error), open(on) })
 *     save    one job, kept for good; done: what comes next ('apply', 'saved' or 'applied'); there: they have this very job already
 *     plan(fields): what Apply does for this job, as a Promise of one line; null when it can't start by itself
 *   -> { start(), reset(), quit() }      reset: the panel was closed, all of it is forgotten */
(function (root) {
  'use strict';
  var DRAFT = 'atsAddJob', PAUSE = 900, OFTEN = { slow: 1, away: 1, often: 1 }, NO = {
    never: 'This site does not let us read its jobs.', closed: 'We could not find this job there. It is probably closed.', link: 'We could not open this link.', 'no-job': 'We could not find the job behind this link.', off: 'We can\u2019t read this link right now.',
    slow: 'The site did not answer.', away: 'We could not read this link just now.', often: 'That was a lot of links. Wait a minute.' }; NO.refused = NO.robots = NO.never;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, words) { var n = document.createElement(tag); if (cls) n.className = cls; if (words) n.textContent = words; return n; }
  function one(v) { return String(v || '').replace(/\s+/g, ' ').trim(); }
  /** The link in what was pasted: alone, or one link in one line of words. Else ''. */
  function linkIn(v) {
    var t = String(v || '').trim(), lone = root.ATSReadLink ? root.ATSReadLink.lone(t) : ''; if (lone) return lone; if (!t || /\n/.test(t)) return '';
    var all = t.match(/https?:\/\/[^\s<>"]+/gi) || []; return all.length === 1 ? all[0].replace(/[.,;:!?)\]]+$/, '') : '';
  }
  /** The same job behind two links: what only says where the person came from does not count. */
  function same(a, b) {
    function flat(v) { try { var u = new URL(v), q = [];  u.searchParams.forEach(function (x, k) { if (!/^(utm_.*|gh_src|gclid|fbclid|ref|refid|trk|trackingid|source|src)$/i.test(k)) q.push(k + '=' + x); }); return (u.hostname.replace(/^www\./, '') + u.pathname.replace(/\/+$/, '')).toLowerCase() + '?' + q.sort().join('&'); } catch (e) { return String(v); } }
    return !!a && !!b && flat(a) === flat(b);
  }
  function host(v) { try { return new URL(v).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }

  function mount(o) {
    var M = root.ATSJobs.model, form = $('addForm'), box = $('addText'), hint = $('addHint'), place = $('addCard'), turn = 0, soon = 0, job = null, busy = false, gone = false;      // turn: an answer for an older link is no answer
    // A reload starts from the picture of the last visit (assets/so-attrib.js): what stood in the card goes first
    place.replaceChildren(); place.hidden = true; form.hidden = false; say('');

    function say(words, kind) { hint.textContent = words; hint.dataset.kind = kind || ''; if (kind === 'reading') box.setAttribute('aria-busy', 'true'); else box.removeAttribute('aria-busy'); }
    function draft() {      // for a reload while the panel is open, and for the question before signing out (assets/account-menu.js)
      if (gone) return; var d = job ? { text: job.raw || job.url, title: job.title, company: job.company, typed: !job.raw && !job.url } : { text: box.value.trim() };
      try { if (d.text || d.title || d.company) root.sessionStorage.setItem(DRAFT, JSON.stringify(Object.assign({ user: o.user }, d))); else root.sessionStorage.removeItem(DRAFT); } catch (e) {}
    }

    // ---- the link
    /** What stands in the field, or was pasted: a link is opened, a posting is taken as it is, a few words are the title. */
    function take(v, sure) {
      var link = linkIn(v), r; clearTimeout(soon); if (link) return read(link); if (!String(v || '').trim()) return say('');
      r = M.readPaste(v); if (r.kind === 'posting') { turn++; if (r.url && twin(r.url)) return; return show({ url: r.url, title: one(r.title), company: one(r.company), raw: r.posting, line: r.title && r.company ? '' : 'We could not find the ' + (!r.title && !r.company ? 'title and the company' : r.title ? 'company' : 'title') + ' in this text.' }); }
      if (sure) show({ typed: true, title: one(r.title), company: one(r.company) });
    }
    function twin(url) { var j = o.jobs().filter(function (x) { return same(x.url, url); })[0]; if (!j) return false; turn++; o.there(j); return true; }
    async function read(link, had) {
      var url = M.webLink(link), me, p, a; if (!url) return say('That link does not look right. Copy it again.', 'bad'); if (twin(url)) return;
      me = ++turn; box.value = link; say('Reading the job', 'reading'); draft(); p = root.ATSReadLink && root.ATSReadLink.read ? root.ATSReadLink.read(url) : null;
      a = p ? await p.catch(function () { return { why: 'away' }; }) : { why: 'off' }; if (me !== turn) return; say('');
      var j = a.job, guess = j ? {} : M.readPaste(url); had = had || {};
      show(j ? { url: url, title: had.title || one(j.title), company: had.company || one(j.company), place: one(j.place), pay: one(j.pay), body: String(j.text || ''), closed: !!j.closed, line: one(j.title) && one(j.company) ? '' : 'We could not read all of it.' }
        : { url: url, title: had.title || one(guess.title), company: had.company || one(guess.company), line: NO[a.why] || NO.away, again: !!OFTEN[a.why] });
    }
    box.addEventListener('paste', function (e) { var t = (e.clipboardData || root.clipboardData || { getData: function () { return ''; } }).getData('text'); if (!t.trim()) return; e.preventDefault(); var l = linkIn(t); box.value = l || one(t).slice(0, 200); take(t, true); if (!l && !job) box.value = ''; });      // the field itself never holds a posting
    box.addEventListener('input', function (e) {
      turn++; clearTimeout(soon); say(''); draft(); var v = box.value, at_once = /^insertFrom(Paste|Drop)$|^insertReplacementText$/.test(e.inputType || '') || v.length > 300;
      if (at_once) return take(v, true); if (linkIn(v)) soon = setTimeout(function () { take(box.value); }, PAUSE);      // typed by hand: not before they stop
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); take(box.value, true); });
    $('addType').addEventListener('click', function () { turn++; show({ typed: true, title: '', company: '' }); });

    // ---- the card, what is missing, and the three choices
    function text(words, key, press) { var b = el('button', 'aj-text', words); b.type = 'button'; b.dataset.key = key; b.addEventListener('click', press); return b; }
    function field(words, key) {
      var l = el('label', '', words), i = el('input'), w = el('div', 'aj-f'); i.type = 'text'; i.maxLength = 200; i.id = 'add_' + key; i.dataset.key = key; l.htmlFor = i.id; i.value = job[key] || ''; i.setAttribute('aria-describedby', 'addLine');
      i.addEventListener('input', function () { job[key] = one(i.value); said(''); if (job.seen) head(); draft(); }); w.append(l, i); return w;
    }
    var letter, card, name, sub, pay, mark, fields, note, msg;
    function said(words, more) { msg.textContent = words; if (more) msg.append(' ', more); }
    function head() {
      var t = job.title || host(job.url) || 'Your job', s = [job.company, job.place].filter(Boolean).join(', '); name.textContent = t; sub.textContent = job.title ? s : s || job.url; pay.textContent = job.pay || ''; pay.hidden = !job.pay; sub.hidden = !sub.textContent;
      mark.textContent = (job.company || t).charAt(0).toUpperCase(); card.setAttribute('aria-label', [t, sub.textContent, job.pay].filter(Boolean).join('. '));
      var twin_ = job.title && job.company && o.jobs().filter(function (x) { return M.plain(x.title) === M.plain(job.title) && M.plain(x.company) === M.plain(job.company); })[0]; note.replaceChildren();
      if (job.closed) note.textContent = 'This job is closed. They do not take applications any more.';
      else if (twin_) note.append('You already have a job with this name and company. ', text('Open it', 'twin', function () { o.there(twin_); }));
      note.hidden = !note.firstChild;
    }
    function show(j) {
      job = j; busy = false; var miss = ['title', 'company'].filter(function (k) { return !job[k]; }); job.seen = !job.typed && !miss.length;
      form.hidden = true; place.hidden = false; place.replaceChildren(); card = el('div', 'aj-card'); mark = el('span', 'aj-mark'); mark.setAttribute('aria-hidden', 'true'); name = el('h3'); sub = el('p'); pay = el('p'); note = el('p', 'aj-note'); msg = el('p', 'aj-bad'); msg.id = 'addMsg'; msg.setAttribute('role', 'alert'); fields = el('div', 'aj-fields'); fields.id = 'addFields';
      var words = el('div', 'aj-w'), row = el('div', 'aj-row'), line = el('p', 'aj-line', job.typed ? 'What is this job called?' : job.line); line.id = 'addLine'; card.tabIndex = -1; card.setAttribute('role', 'group');
      words.append(name, sub, pay); card.append(mark, words, row);
      var full = job.raw || (job.body && root.ATSReadLink ? job.body.trim() : ''), post = el('div', 'aj-post', full), see; post.hidden = true; post.id = 'addPost'; post.tabIndex = 0; post.setAttribute('role', 'region'); post.setAttribute('aria-label', 'The posting');
      if (full) { see = text('See the posting', 'see', function () { post.hidden = !post.hidden; see.textContent = post.hidden ? 'See the posting' : 'Hide the posting'; see.setAttribute('aria-expanded', String(!post.hidden)); }); see.setAttribute('aria-expanded', 'false'); see.setAttribute('aria-controls', 'addPost'); row.append(see); }
      var all = [['Job title', 'title'], ['Company', 'company'], ['Place', 'place']], fix = text('Not right? Fix it', 'fix', function () { if (see && !post.hidden) see.click(); all.forEach(function (f) { fields.append(field(f[0], f[1])); }); fix.hidden = true; fields.querySelector('input').focus(); });
      if (job.seen) row.append(fix); else all.slice(0, 2).forEach(function (f) { if (job.typed || miss.indexOf(f[1]) >= 0) fields.append(field(f[1] === 'company' ? 'Company, if you know it' : f[0], f[1])); });
      if (job.again) line.append(' ', text('Try again', 'again', function () { var u = job.url; job = null; back(); read(u); }));
      var acts = el('div', 'aj-go'), w = !job.closed && o.way ? o.way({ title: job.title, company: job.company, url: job.url || '', posting: posting() }) : null, let_ = null, main; letter = undefined;
      if (!job.closed) {
        main = go(w ? w.words + (w.price || '') : 'Apply', w ? w.kind : 'apply', true); acts.append(main);
        if (w && w.url && w.kind === 'tailor') { var site = el('a', 'g-btn aj-site', 'Apply on their site'); site.href = w.url; site.target = '_blank'; site.rel = 'noopener noreferrer'; site.dataset.key = 'site'; site.addEventListener('click', function (e) { if (busy || !job.title) e.preventDefault(); choose('site', site); }); acts.append(site); }
        if (w && w.both) { let_ = el('label', 'aj-let'); var tick = el('input'); tick.type = 'checkbox'; tick.dataset.key = 'letter'; letter = false; tick.addEventListener('change', function () { letter = tick.checked; main.textContent = w.words + (letter ? w.both : w.price); }); let_.append(tick, el('span', '', 'Add a cover letter')); }
      }
      if (root.ATS_ONE_YES === true && job.typed && w && w.kind === 'tailor') { main.classList.remove('aj-main'); acts.replaceChildren(go('I already applied', 'applied', true), go('Save for later', 'saved'), main); }      // no link and no posting: it is typed in to keep track of it
      else acts.append(go('Save for later', 'saved'), go('I already applied', 'applied'));
      var pro = w && w.pro ? el('p', 'aj-pro') : null; if (pro) { var pa = el('a', '', 'Pro applies for you.'); pa.href = '#plan'; pa.dataset.key = 'pro'; pa.addEventListener('click', function () { o.open(false); }); pro.append(pa); }
      var will = el('p', 'aj-will'), p = job.seen && !job.closed && o.plan ? o.plan({ title: job.title, company: job.company, url: job.url || '', posting: posting() }) : null, mine = job; will.id = 'addWill'; will.hidden = !p;      // its room is there from the start, so nothing moves when the words come
      if (p) p.then(function (t) { if (job === mine) will.textContent = t || ''; }, function () {});
      if (!job.typed) place.append(card, post); if (line.textContent) place.append(line); place.append.apply(place, [fields, note, will, let_, acts, msg, pro].filter(Boolean)); place.append( text(job.typed ? 'Paste a link instead' : 'Use another link', 'other', function () { reset(); box.focus(); }));
      head(); draft(); place.closest('#addPart').scrollTop = 0; (fields.querySelector('input') || card).focus({ preventScroll: true });
    }
    function go(words, kind, main) { var b = el('button', 'g-btn' + (main ? ' aj-main' : ''), words); b.type = 'button'; b.dataset.key = kind; b.addEventListener('click', function () { choose(kind, b); }); return b; }
    /** The posting as it is kept: of a link what was read, with the title, company and place as they stand here now. */
    function posting() { return job.raw || (job.body && root.ATSReadLink ? root.ATSReadLink.text({ title: job.title, company: job.company, place: job.place, pay: job.pay, text: job.body }) : ''); }
    async function choose(kind, b) {
      if (busy) return; if (!job.title) { var t = place.querySelector('[data-key=title]'); said('Add the job title first.'); if (t) t.focus(); return; }
      busy = true; said(''); b.setAttribute('aria-disabled', 'true'); var me = turn, id;
      try { id = await o.save({ title: job.title, company: job.company || '', stage: kind === 'applied' ? 'applied' : 'saved', url: job.url || '', posting: posting() }, kind); }
      catch (e) { if (me !== turn) return; busy = false; b.removeAttribute('aria-disabled'); return said('The job was not saved. ' + o.why(e) + ' Press it again.'); }
      o.done(kind, id, letter);
    }

    function back() { form.hidden = false; place.hidden = true; place.replaceChildren(); }
    function reset() { turn++; clearTimeout(soon); job = null; busy = false; box.value = ''; say(''); back(); draft(); }
    return {
      start: function () {      // what was there before this file: a draft of this browser tab, or a link pasted while the page was loading
        var d = null, v = box.value; try { d = JSON.parse(root.sessionStorage.getItem(DRAFT) || 'null'); if (d && d.user !== o.user) { root.sessionStorage.removeItem(DRAFT); d = null; } } catch (e) {}
        if (!v.trim() && d) { if (d.typed) { o.open(true); return show({ typed: true, title: d.title || '', company: d.company || '' }); } v = d.text || ''; }
        if (!v.trim()) return; o.open(true); var l = linkIn(v); if (l) { if (d && d.text === l && d.title) return read(l, d); return read(l); } box.value = one(v).slice(0, 200); take(v);
      }, reset: reset, quit: function () { gone = true; }
    };
  }
  root.ATSAddJob = { mount: mount, linkIn: linkIn, same: same };
})(window);
