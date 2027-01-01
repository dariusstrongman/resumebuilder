/* own-resume.js (12-31): the one resume a member brought along, kept in their account. Free on every plan.
   One for each person, in the table own_resumes: its words, its name and the day, never the file. The row rule lets a person read and write only their own.
   var own = ATSOwnResume.make({ sb, user, first, say, fmtDate })   first: what ATSOwnResume.first(sb, id) answered at page load
   own.ok            false: the table did not answer. Then nothing of this is shown and the page is as it was without it
   own.row()         null, or { id, own: true, name, added_at }       own.is(id)   own.text() -> Promise of its words
   own.add()         the box, over the page one is on -> Promise of true when one was saved      own.card(host)   the part on the Resumes page
   own.onChange(f)
   ATSOwnResume.read()   the same resume on a page without the dashboard (Tailor): Promise of { name, text } or null
   Files are read by assets/file-reader.js in the browser. Nothing of the words goes into an address, a log or analytics. */
(function (root) {
  'use strict';
  var TABLE = 'own_resumes', META = 'id, name, added_at', MIN = 100, MAX = 50000;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(cls, text, go) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', go); return b; }
  function add(e) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) e.append(arguments[i]); return e; }
  function nameOf(file) { return String(file && file.name || '').replace(/[\x00-\x1F]/g, '').trim().slice(0, 120) || 'Pasted text'; }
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
    document.addEventListener('visibilitychange', function () { if (ok && document.visibilityState === 'visible') reload(); });
    async function text() {
      if (!row) return ''; if (words !== null) return words;
      var id = row.id, at = row.added_at, r = await mine(o.sb.from(TABLE).select('id, body')).maybeSingle(); if (r.error) throw r.error;
      var t = r.data && r.data.body || ''; if (row && row.id === id && row.added_at === at) words = t; return t;
    }
    /** over: the person said yes to replacing. Answers 'there' when one is saved already and nobody was asked */
    async function save(name, body, over) {
      var v = { name: name, body: body, added_at: new Date().toISOString() }, r = null;
      if (over) { r = await mine(o.sb.from(TABLE).update(v)).select(META); if (r.error) throw r.error; }
      if (!r || !r.data || !r.data.length) r = await o.sb.from(TABLE).insert(Object.assign({ user_id: o.user.id }, v)).select(META);
      if (r.error && r.error.code === '23505') { await reload(); return 'there'; }
      if (r.error) throw r.error; if (!r.data || !r.data.length) throw new Error('not saved');
      row = r.data[0]; words = body; changed(); return 'saved';
    }
    async function remove() { var r = await mine(o.sb.from(TABLE).delete()).select('id'); if (r.error) throw r.error; row = words = null; changed(); }

    // ---- choose a file or paste: the same form on the Resumes page and in the box
    function form(done, over) {
      var f = el('div', 'own-form'), id = 'own' + (++n), pick = el('input'), drop = el('div', 'own-drop'), note = el('div', 'own-note'), paste = el('div', 'own-paste'), area = el('textarea'), label = el('label', '', 'Paste all the text of your resume'), busy = false;
      pick.type = 'file'; pick.accept = '.pdf,.doc,.docx'; pick.hidden = true; note.setAttribute('role', 'alert'); note.hidden = true; paste.hidden = true; area.id = id; label.htmlFor = id; area.spellcheck = false; area.maxLength = MAX + 1000;
      var choose = button('g-btn g-btn--main', 'Choose a file', function () { if (!busy) pick.click(); }), swap = button('g-btn', 'Paste the text', function () { if (!busy) { say(); typing(true); } }), keep = button('g-btn g-btn--main', 'Save my resume', function () { if (!busy) take('Pasted text', area.value.trim()); }), back = button('g-btn', 'Choose a file instead', function () { if (!busy) { say(); typing(false); choose.focus(); } });
      add(f, add(drop, add(el('div', 'own-acts'), choose, swap), el('p', 'own-hint', 'PDF or Word, up to 5 MB.'), pick), add(paste, label, area, add(el('div', 'own-acts'), keep, back)), note);
      function typing(yes) { paste.hidden = !yes; drop.hidden = yes; if (yes) area.focus(); }
      function say(title, line, acts) { note.replaceChildren(); note.hidden = !title; if (title) add(note, el('b', '', title), line && el('p', '', line), acts); }
      function wait(b, words_) { busy = !!words_; f.setAttribute('aria-busy', String(busy)); if (words_) { b.dataset.was = b.textContent; b.textContent = words_; } else if (b.dataset.was) { b.textContent = b.dataset.was; delete b.dataset.was; } }
      async function take(name, body, yes) {
        if (body.length < MIN) return say('That is too short to be a resume.', 'Paste all of it: your name, jobs, dates and education.');
        if (body.length > MAX) return say('That text is too long.', 'Keep your resume under 50,000 characters.');
        var b = paste.hidden ? choose : keep; say(); wait(b, 'Saving');
        try {
          if (await save(name, body, over || yes) === 'there') return say('You already saved a resume.', (row ? row.name : 'It') + ' is in your account. Use this one instead?', add(el('div', 'own-acts'), button('g-btn g-btn--main', 'Replace it', function () { take(name, body, true); }), button('g-btn', 'Keep the saved one', function () { done(false); })));
          done(true);
        } catch (e) { say('Your resume was not saved.', navigator.onLine === false ? 'You are offline. Connect to the internet, then try again.' : 'Try again in a minute.', button('g-btn', 'Try again', function () { take(name, body, yes); })); } finally { wait(b); }
      }
      async function open(file) {
        if (!file || busy) return; say(); wait(choose, 'Reading your file'); var got = null;
        try { got = await root.ATSReader.read(file); } catch (e) {
          root.ATSReader.report(e, file, 'own-resume'); wait(choose); area.value = e.resumeText || ''; typing(true); return say(e.title, e.line);
        }
        wait(choose); take(nameOf(file), got.display);
      }
      pick.addEventListener('change', function () { var x = pick.files[0]; pick.value = ''; open(x); });
      ['dragover', 'dragleave', 'drop'].forEach(function (k) { drop.addEventListener(k, function (e) { e.preventDefault(); drop.classList.toggle('is-over', k === 'dragover'); if (k === 'drop') open(e.dataTransfer.files[0]); }); });
      return f;
    }

    // ---- one window for adding, looking and deleting
    function box(title, cls) {
      var d = el('dialog', 'own-box' + (cls ? ' ' + cls : '')), h = el('h2', '', title), shut = button('own-x', '', function () { d.close(); }), from = document.activeElement, id = 'ownh' + (++n), down = null; h.id = id; h.tabIndex = -1;
      shut.setAttribute('aria-label', 'Close'); shut.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; d.setAttribute('aria-labelledby', id); add(d, add(el('header'), h, shut));
      d.addEventListener('pointerdown', function (e) { down = e.target; }); d.addEventListener('click', function (e) { if (e.target === d && down === d && !(d.querySelector('textarea') || {}).value) d.close(); });      // pasted words are not lost by a press beside the box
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
    function thanks(had) { o.say(had ? 'Your new resume is saved.' : 'Your resume is saved. Your jobs now show how well you fit.'); }
    async function look() {
      var d = box(row.name, 'own-box--look'), p = el('div', 'own-text', 'Opening'); p.tabIndex = 0; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'The text of your resume'); add(d, el('p', 'own-why', 'This is the text we read from it.'), p); d.start();
      try { p.textContent = await text() || 'This resume is no longer here.'; } catch (e) { p.textContent = 'Your resume did not open. Try again in a minute.'; }
    }
    function gone() {
      var d = box('Delete your resume?'), oops = el('p', 'own-oops'), yes = button('g-btn own-del', 'Delete it', async function () { yes.disabled = true; oops.textContent = ''; try { await remove(); d.close(); o.say('Your resume is deleted.'); } catch (e) { yes.disabled = false; oops.textContent = 'It was not deleted. Try again in a minute.'; } });
      oops.setAttribute('role', 'alert'); add(d, el('p', 'own-why', row.name + ' and its text leave your account, and your jobs stop showing how well it fits. Resumes we made for you stay.'), add(el('div', 'own-acts'), yes, button('g-btn', 'Keep it', function () { d.close(); })), oops); d.start();
    }
    function card(host) {
      var last = null;
      function draw() {
        var key = JSON.stringify(row); if (key === last) return; last = key; host.hidden = !ok; host.classList.toggle('is-empty', !row); if (!ok) return;
        var h = el('h2', '', row ? 'Your resume' : 'Add your resume');
        if (!row) return host.replaceChildren(h, el('p', 'own-why', 'See how well each job fits you, and tailor faster. It is free.'), form(function (yes) { if (yes) thanks(false); }));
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
      var x = r.ok ? (await r.json())[0] : null; return x && x.body ? { name: x.name || '', text: x.body } : null;
    } catch (e) { return null; }
  }
  root.ATSOwnResume = { make: make, first: first, read: read };
})(window);
