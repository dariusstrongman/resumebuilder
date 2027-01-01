/* own-resume.js (12-31): the one resume a member brought along, kept in their account. Free on every plan.
   One for each person, in the table own_resumes: its words, its name and the day, never the file. The row rule lets a person read and write only their own.
   var own = ATSOwnResume.make({ sb, user, first, say, fmtDate })   first: what ATSOwnResume.first(sb, id) answered at page load
   own.ok            false: the table did not answer. Then nothing of this is shown and the page is as it was without it
   own.row()         null, or { id, own: true, name, added_at }       own.is(id)   own.text() -> Promise of its words
   own.add()         the box, over the page one is on -> Promise of true when one was saved      own.card(host)   the part on the Resumes page
   own.onChange(f)
   ATSOwnResume.read()   the same resume on a page without the dashboard (Tailor): Promise of { name, text }, false when there is none, null when nobody could say
   window.ATSOwnFile   not there on the site: only the words are kept. The demo brings one (scripts/demo_own_file.js) that also holds the file, so View shows the
   person's own layout:   put(row, file) -> Promise      show(host, row, text) -> Promise of true, or of false when it has no such file      docs/demo-1231/original-file.md
   Files are read by assets/file-reader.js in the browser. Nothing of the words goes into an address, a log or analytics. */
(function (root) {
  'use strict';
  var TABLE = 'own_resumes', META = 'id, name, added_at', MIN = 100, MAX = 50000;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(cls, text, go) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; }
  function add(e) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) e.append(arguments[i]); return e; }
  function nameOf(file) { return String(file && file.name || '').replace(/[\x00-\x1F]/g, '').trim().slice(0, 120) || 'Your resume'; }
  function first(sb, id) { return Promise.resolve(sb.from(TABLE).select(META).eq('user_id', id).maybeSingle()); }

  function make(o) {
    var row = o.first && !o.first.error ? o.first.data || null : null, words = null, told = [], ok = !!o.first && !o.first.error, n = 0;
    function changed() { told.forEach(function (f) { f(); }); }
    function mine(q) { return q.eq('user_id', o.user.id); }
    async function reload() {
      var r = await first(o.sb, o.user.id).catch(function (e) { return { error: e }; }); if (r.error) return;
      var was = JSON.stringify(row); row = r.data || null; if (JSON.stringify(row) !== was) { words = null; changed(); }
    }
    // another tab may have added, replaced or deleted it
    document.addEventListener('visibilitychange', function () { if (ok && document.visibilityState === 'visible') reload(); }); root.addEventListener('focus', function () { if (ok) reload(); });
    async function text() {
      if (!row) return ''; if (words !== null) return words;
      var id = row.id, at = row.added_at, r = await mine(o.sb.from(TABLE).select('id, body')).maybeSingle(); if (r.error) throw r.error;
      var t = r.data && r.data.body || ''; if (row && row.id === id && row.added_at === at) words = t; return t;
    }
    /** over: the person said yes to replacing. Answers 'there' when one is saved already and nobody was asked */
    async function save(name, body, over, file) {
      var v = { name: name, body: body, added_at: new Date().toISOString() }, r = null;
      if (over) { r = await mine(o.sb.from(TABLE).update(v)).select(META); if (r.error) throw r.error; }
      if (!r || !r.data || !r.data.length) r = await o.sb.from(TABLE).insert(Object.assign({ user_id: o.user.id }, v)).select(META);
      if (r.error && r.error.code === '23505') { await reload(); return 'there'; }
      if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('not saved');
      row = r.data[0]; words = body; if (root.ATSOwnFile) await root.ATSOwnFile.put(row, file).catch(function () {}); changed(); return 'saved';      // without its file View shows the words
    }
    async function remove() { var r = await mine(o.sb.from(TABLE).delete()).select('id'); if (r.error) throw r.error; row = words = null; forget(); changed(); }
    // Tailor in this tab may still hold its words: the picture it kept for going back, and the draft as long as nobody changed it
    function forget() {
      try {
        Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('ats:keep:/tailor') === 0) sessionStorage.removeItem(k); });
        var K = 'atshack:tailor:workspace-draft', d = JSON.parse(sessionStorage.getItem(K) || 'null'); if (d && d.accountText && d.text === d.accountText && !d.editing) { d.text = d.displayText = d.accountText = d.fileName = d.editorText = ''; sessionStorage.setItem(K, JSON.stringify(d)); }
      } catch (e) {}
    }

    // ---- choose or drop a file: the same form on the Resumes page and in the box. Only files, no text box (12-31). One sentence says what is wrong and what to do
    var WRONG = {
      picture: 'That is a picture, so choose your resume as a PDF or Word file.',
      type: 'That is not a PDF or Word file, so save your resume as one of those first.',
      doc: 'That is an old Word file (.doc), so save it as a .docx or PDF first.',
      size: 'That file is over the limit of 5 MB, so choose a smaller one.',
      empty: 'That file is empty, so choose another copy.',
      gone: 'Your device would not open that file, so download it to this device first.',
      locked: 'That file has a password, so remove the password and save it again.',
      oldword: 'That Word file has a password or an old format, so save it as a .docx without a password.',
      scan: 'That file is a picture or a scan, so save your resume as a PDF or Word file with real text.',
      jumbled: 'The letters in that file come out mixed up, so save your resume again as a Word file.',
      broken: 'That file would not open, so save it again as a PDF or Word file.',
      little: 'There is very little text in that file, so choose your full resume.',
      long: 'That file is longer than 50,000 characters, so choose a shorter resume.'
    }, OURS = 'Something went wrong on our side, so please try again.', OFF = 'You are offline, so connect to the internet and try again.';
    // our own failures are counted where file-reader.js counts its own, so a bug shows up: the kind of failure and nothing else, never a word, a name or a file
    function count(why) { try { if (navigator.onLine !== false && root.ATSAnalytics) root.ATSAnalytics.track('own_resume_failed', { reason: why }); } catch (e) {} }
    // is-live: a file is being read or saved, or a question waits for an answer. What another tab saved meanwhile must not take the form away
    function form(end, over) {
      function done(yes) { f.classList.remove('is-live'); end(yes); }
      var f = el('div', 'own-form'), pick = el('input'), drop = el('div', 'own-drop'), note = el('div', 'own-note'), acts = el('div', 'own-acts'), busy = false;
      pick.type = 'file'; pick.accept = '.pdf,.docx'; pick.hidden = true; note.setAttribute('role', 'alert'); note.hidden = true;
      var choose = button('g-btn g-btn--main', 'Choose a file', function () { if (!busy) pick.click(); });
      add(f, add(drop, note, add(acts, choose), add(el('p', 'own-hint'), el('span', 'own-here', 'Or drop it here. '), 'PDF or Word, up to 5 MB.'), pick));
      // again: what Try again does, only where the same press can work the next time
      function say(text, again) {
        note.textContent = text || ''; note.hidden = !text; acts.replaceChildren(choose); choose.textContent = text ? 'Choose another file' : 'Choose a file'; choose.className = 'g-btn' + (again ? '' : ' g-btn--main');
        if (again) acts.prepend(button('g-btn g-btn--main', 'Try again', again));
      }
      function ours(why, again) { if (navigator.onLine === false) return say(OFF, again); count(why); say(OURS, again); }
      function wait(words_) { busy = !!words_; f.classList.toggle('is-live', busy); f.setAttribute('aria-busy', String(busy)); choose.disabled = busy; if (words_) choose.textContent = words_; }
      async function take(name, body, file, yes) {
        body = body.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').trim();
        if (body.length < MIN) return say(WRONG.little);
        if (body.length > MAX) return say(WRONG.long);
        say(); wait('Saving'); var got = '', bad = false;
        try { got = await save(name, body, over || yes, file); } catch (e) { bad = true; }
        wait();
        if (bad) return ours('save', function () { take(name, body, file, yes); });
        if (got !== 'there') return done(true);
        say((row ? row.name : 'A resume') + ' is already in your account.'); f.classList.add('is-live'); acts.replaceChildren(button('g-btn g-btn--main', 'Replace it', function () { take(name, body, file, true); }), button('g-btn', 'Keep that one', function () { done(false); }));
      }
      async function open(file) {
        if (!file || busy) return; if (file.type === 'application/pdf' && !/\.pdf$/i.test(file.name)) file = new File([file], file.name + '.pdf', { type: file.type });      // some phones leave the ending off
        say(); wait('Reading your file'); var got = null, no = null;
        try { got = await root.ATSReader.read(file); } catch (e) { no = e || {}; }
        wait(); if (!no) return take(nameOf(file), got.display, file);
        try { root.ATSReader.report(no, file, 'own-resume'); } catch (e) {}
        if (!WRONG[no.file]) return ours('read', function () { open(file); });
        if (no.file === 'broken') count('open'); say(no.file === 'type' && /^image\//.test(file.type) ? WRONG.picture : WRONG[no.file]);      // a file that should open and does not may be our bug
      }
      pick.addEventListener('change', function () { var x = pick.files[0]; pick.value = ''; open(x); });
      // dropped anywhere on the page counts: next to the box the browser would open the file and leave the page
      var moves = ['dragover', 'dragleave', 'drop'];
      function moved(e) {
        if (!f.isConnected) return moves.forEach(function (k) { document.removeEventListener(k, moved); });
        if (!f.getClientRects().length || !e.dataTransfer || [].indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
        e.preventDefault(); drop.classList.toggle('is-over', e.type === 'dragover'); if (e.type === 'drop') open(e.dataTransfer.files[0]);
      }
      moves.forEach(function (k) { document.addEventListener(k, moved); });
      return f;
    }

    // ---- one window for adding, looking and deleting
    function box(title, cls) {
      var d = el('dialog', 'own-box' + (cls ? ' ' + cls : '')), h = el('h2', '', title), shut = button('own-x', '', function () { d.close(); }), from = document.activeElement, id = 'ownh' + (++n), down = null; h.id = id; h.tabIndex = -1;
      shut.setAttribute('aria-label', 'Close'); shut.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; d.setAttribute('aria-labelledby', id); add(d, add(el('header'), h, shut));
      d.addEventListener('pointerdown', function (e) { down = e.target; }); d.addEventListener('click', function (e) { if (e.target === d && down === d) d.close(); });
      d.addEventListener('close', function () { d.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); });
      d.start = function () { (document.getElementById('searchHost') && document.getElementById('searchHost').parentNode || document.body).append(d); d.showModal(); h.focus({ preventScroll: true }); }; return d;
    }
    function adding() {
      return new Promise(function (end) {
        var had = !!row, saved = false, d = box(had ? 'Replace your resume' : 'Add your resume');
        add(d, el('p', 'own-why', had ? 'The new one takes the place of ' + row.name + '. Resumes we made for you stay.' : 'See how well each job fits you, and tailor faster. It is free.'), form(function (yes) { saved = yes; d.close(); if (yes) thanks(had); }, had));
        d.addEventListener('close', function () { end(saved); }); d.start();
      });
    }
    function thanks(had) { o.say(had ? 'Your new resume is saved.' : root.ATS_ONE_YES === true && !hasJobs() ? 'Your resume is saved.' : 'Your resume is saved. Your jobs now show how well you fit.'); }
    function hasJobs() { try { return localStorage.getItem('atsSearch') === o.user.id; } catch (e) { return true; } }      // a list of jobs is only there after the first search
    async function look() {
      var d = box(row.name, 'own-box--look'), at = row, p = el('div', 'own-text', 'Opening'); p.tabIndex = 0; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'Your resume'); add(d, p); d.start();
      try {
        var t = await text(); if (!t) { p.textContent = 'This resume is no longer here.'; return; }
        if (root.ATSOwnFile) { var page = el('div', 'own-page'); d.classList.add('has-page'); p.textContent = ''; p.append(page); if (await root.ATSOwnFile.show(page, at, t).catch(function () { return false; })) return; d.classList.remove('has-page'); }
        p.textContent = t; p.before(el('p', 'own-why', 'This is the text we read from it.'));
      } catch (e) { count('look'); p.textContent = 'Your resume did not open. Try again in a minute.'; }
    }
    function gone() {
      var d = box('Delete your resume?'), oops = el('p', 'own-oops'), yes = button('g-btn own-del', 'Delete it', async function () { yes.disabled = true; oops.textContent = ''; try { await remove(); d.close(); o.say('Your resume is deleted.'); } catch (e) { count('delete'); yes.disabled = false; oops.textContent = 'It was not deleted. Try again in a minute.'; } });
      oops.setAttribute('role', 'alert'); add(d, el('p', 'own-why', row.name + ' and its text leave your account, and your jobs stop showing how well it fits. Resumes we made for you stay.'), add(el('div', 'own-acts'), yes, button('g-btn', 'Keep it', function () { d.close(); })), oops); d.start();
    }
    function card(host) {
      var last = null;
      function draw() {
        var key = JSON.stringify(row); if (key === last || host.querySelector('.own-form.is-live')) return; last = key; host.hidden = !ok; host.classList.toggle('is-empty', !row); host.classList.remove('is-wait'); try { localStorage.setItem('atshack:own', !ok ? 'off' : row ? 'has' : 'none'); } catch (e) {}      /* the next visit keeps the right room for it before it is read */ if (!ok) return;
        var h = el('h2', '', row ? 'Your resume' : 'Add your resume');
        if (!row) return host.replaceChildren(h, el('p', 'own-why', 'See how well each job fits you, and tailor faster. It is free.'), form(function (yes) { draw(); if (yes) thanks(false); }));
        var day = row.added_at ? 'Added ' + o.fmtDate(row.added_at) : '', w = el('div', 'own-row'), i = el('span', 'own-i'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>';
        add(w, i, add(el('div', 'own-what'), el('b', '', row.name), el('span', '', day)), add(el('div', 'own-acts'), button('g-btn', 'View', look), button('g-btn', 'Replace', adding), button('g-btn', 'Delete', gone))); host.replaceChildren(h, w);
      }
      told.push(draw); draw();
    }
    return { ok: ok, row: function () { return row && Object.assign({ own: true }, row); }, is: function (id) { return !!row && row.id === id; }, text: text, add: adding, card: card, onChange: function (f) { told.push(f); } };
  }

  // ---- Tailor: read once, with the sign-in that is in this browser. No sign-in, an old one or no answer: the page is as it always was
  async function read() {
    try {
      var s = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null'); s = s && (s.currentSession || s); if (!s || !s.access_token || !s.user || s.expires_at * 1000 < Date.now() + 5000) return null;
      var r = await fetch(root.SUPABASE_URL + '/rest/v1/' + TABLE + '?select=name,body&limit=1&user_id=eq.' + encodeURIComponent(s.user.id), { headers: { apikey: root.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + s.access_token } });
      if (!r.ok) return null; var x = (await r.json())[0]; return x && x.body ? { name: x.name || '', text: x.body } : false;
    } catch (e) { return null; }
  }
  root.ATSOwnResume = { make: make, first: first, read: read };
})(window);
