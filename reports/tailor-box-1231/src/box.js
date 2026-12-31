// box.js: the clicking. The page behind the box is the live one, kept as it stood (window.LIVE); nothing is sent, read or paid here.
(function () {
  'use strict';
  var L = window.LIVE, $ = function (q, n) { return (n || document).querySelector(q); }, timers = [], shown = '';
  var EXCEL = /microsoft excel|\bexcel\b/i;
  // who stands there: the page before, after one, after ten
  var WHO = { free: { one: 'freeDone', pack: 'packDone', saved: true }, none: { one: 'freeDone', pack: 'packDone' }, pro: { one: 'proDone', saved: true, pro: 46 }, out: { one: 'outDone', pack: 'outDone', saved: true, over: 'You have Pro, and this month\u2019s 50 are used. New ones start ' + L.until + '.' } };
  var S = {};
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }
  function add(p) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.append(arguments[i]); return p; }
  function btn(c, x, f) { var b = el('button', c, x); b.type = 'button'; b.addEventListener('click', f); return b; }
  function link(x, f) { return btn('js-link', x, f); }
  function later(ms, f) { timers.push(setTimeout(f, ms)); }
  function phone() { return innerWidth <= 900; }
  function say(x) { var t = $('#toast'); if (!t) return; t.replaceChildren(el('span', '', x)); t.classList.add('is-on'); clearTimeout(say.t); say.t = setTimeout(function () { t.classList.remove('is-on'); }, 4000); }
  function tell(name) { parent.postMessage({ at: name }, '*'); }

  // ---- the live page, as it stands for this person
  function page(k) {
    var p = L.pages[k + (phone() ? 390 : 1440)], h = document.documentElement; shown = k; document.querySelectorAll('dialog').forEach(function (d) { d.remove(); });
    [].slice.call(h.attributes).forEach(function (a) { h.removeAttribute(a.name); }); for (var a in p.html) h.setAttribute(a, p.html[a]); document.body.className = p.body.class || ''; document.body.innerHTML = p.inner; live();
  }
  function live() {
    var one = $('.jf-one'), sw = $('.jf-switch input', one), main = $('.jf-main .jf-go:not([hidden])', one);
    if (sw) sw.addEventListener('change', function () { var p = L.pages[shown + (phone() ? 390 : 1440)]; if (!p.other) { sw.checked = false; return S.did || openBox(); } var now = one.outerHTML; S.flip = !S.flip; one.outerHTML = p.other; p.other = now; live(); $('.jf-switch input').focus({ preventScroll: true }); });
    if (main && /^Tailor/.test(main.textContent.trim())) main.onclick = function () { openBox(); };
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a, button'); if (!a) return; if (a.tagName === 'A') e.preventDefault(); if (a.closest('dialog, .tb-out, .tb-files') || a.onclick) return;
    if (a.matches('.jf-go') && /Apply/.test(a.textContent)) return say(/their site/.test(a.textContent) ? 'Their own page opens here.' : 'Applying starts here, as today.');
    if (a.closest('.jf-main')) return; say('This preview is only about the box. The rest works as today.');
  }, true);

  ['dragover', 'drop'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); }); });      // a file let go beside the box never replaces the page

  // ---- the match, from the words of the resume that is picked. In the real page our server answers this
  var ASKS = [['cash handling', /cash handling/i], ['inventory management', /inventory/i], ['payroll', /payroll/i], ['scheduling', /schedul/i], ['Microsoft Excel', EXCEL, /google sheets|spreadsheet/i], ['visual merchandising', /visual merchandising/i, /displays|planogram/i], ['P&L', /p&l|profit and loss/i]];
  var N = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  function names(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
  function match(text) {
    var m = { have: 0, near: 0, miss: [] }; ASKS.forEach(function (a) { if (a[1].test(text)) m.have++; else if (a[2] && a[2].test(text)) m.near++; else m.miss.push(a[0]); }); return m;
  }
  function fit() {
    var d = el('div', 'tb-fit'); if (!S.cv) return add(d, el('p', '', 'They ask for 8 things. Add your resume, and what you have for this job goes up top, in their words.'));
    var m = match(S.cv.text), t = ASKS.length, all = m.have + m.near, miss = m.miss.length === 1 ? m.miss[0] : names(m.miss.length > 4 ? m.miss.slice(0, 3).concat((m.miss.length - 3) + ' more') : m.miss);
    if (all >= t && !m.near) add(d, el('b', '', 'Your resume already shows all ' + t + ' things they ask for'), el('p', '', 'No need to tailor it for this one.'));
    else if (m.near) add(d, el('b', '', 'You have ' + all + ' of the ' + t + ' things they ask for'), el('p', '', (m.have ? 'Your resume only shows ' + m.have + '. Tailoring can show the other ' + (m.near === 1 ? 'one' : m.near) + '.' : 'Your resume shows none of them clearly. Tailoring can show ' + (m.near === 1 ? 'that one' : 'those ' + m.near) + '.') + (m.miss.length ? ' We do not add ' + miss + ', because your resume does not have it.' : '')));
    else add(d, el('b', '', 'They ask for ' + m.miss.length + (m.miss.length === 1 ? ' thing' : ' things') + ' your resume does not show'), el('p', '', miss.charAt(0).toUpperCase() + miss.slice(1) + '. Tailoring cannot add what you have not done.'));
    var b = el('div', 'jf-things'); b.setAttribute('aria-hidden', 'true'); for (var i = 0; i < t; i++) { var x = el('i', i < m.have ? 'has' : i < all ? 'add' : ''); x.style.setProperty('--k', 0); b.append(x); } return add(d, b);
  }

  // ---- a resume as a page, drawn like the sheets under Resumes
  function sheet(text) {
    var w = el('div', 'svr'), s = el('div', 'svr-sheet'), first = true, top = true; text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).forEach(function (l) {
      var t = l.replace(/\*\*/g, ''), caps = t === t.toUpperCase() && /[A-Z]{3}/.test(t) && t.length < 60, post = /^\*\*(.+)\*\* \| (.+)$/.exec(l);
      if (first) { first = false; return s.append(el('p', 'svr-sheet__name', t)); } if (caps) { top = false; return s.append(el('h3', 'svr-sheet__head', t)); }
      if (post) return s.append(add(el('p', 'svr-sheet__job'), el('b', '', post[1]), el('span', 'svr-sheet__when', post[2])));
      s.append(el('p', top && t.length < 90 ? /[@|]/.test(t) ? 'svr-sheet__contact' : 'svr-sheet__role' : /^[-*\u2022] /.test(t) ? 'svr-sheet__item' : '', t.replace(/^[-*\u2022] /, '')));
    }); w.append(s); return w;
  }
  var DOC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6"/></svg>';
  function card(title, small, end, on) { var c = el('div', 'tb-card tb-row' + (on ? ' is-on' : '')); c.innerHTML = DOC; return add(c, add(el('div'), el('b', '', title), el('small', '', small)), end); }
  var SAVED = { name: 'Store Supervisor resume', small: 'Saved 3 days ago', text: L.text, saved: true };

  // ---- the box
  function price() { return S.many === 10 ? '$5' : S.letter ? '$1.50' : '$1'; }
  function shell(title, cls, close) {
    document.querySelectorAll('dialog').forEach(function (d) { d.remove(); }); var d = el('dialog', 'js-win tb ' + (cls || '')), b = el('div', 'js-box is-plain'), h = el('header'), t = el('h2', '', title), x = btn('js-hit js-x', '', close); t.id = 'tbh'; t.tabIndex = -1; d.setAttribute('aria-labelledby', 'tbh'); x.setAttribute('aria-label', 'Close'); x.append(el('span', 'js-face', '\u00D7'));
    add(h, t, x); d.addEventListener('cancel', function (e) { e.preventDefault(); close(); }); d.addEventListener('mousedown', function (e) { if (e.target === d) close(); }); add(b, h, d.mid = el('div', 'js-form'), d.foot = el('footer', 'js-foot')); d.append(b); document.body.append(d); return d;
  }
  function part(name, more) { var s = el('section'); if (name) s.append(add(el('h3', '', name), more)); return s; }
  function openBox() { var d = shell('Tailor my resume', '', function () { d.close(); d.remove(); }); S.box = d; draw(); d.showModal(); $('#tbh', d).focus({ preventScroll: true }); }
  function draw(focus) {
    var d = S.box, y = d.mid.scrollTop, w = WHO[S.who]; d.mid.replaceChildren(); d.foot.replaceChildren();
    var s1 = part(), r = el('div', 'tb-row'); add(d.mid, s1); add(s1, add(r, el('span', 'js-tile', 'N'), add(el('div'), el('b', '', 'Store Manager'), el('small', '', 'Northgate Home & Garden, Dallas, TX'))));
    if (S.back) { var c = el('p', 'tb-calm', 'Checkout canceled. Nothing was charged. Everything is still here.'); c.setAttribute('role', 'status'); s1.append(c); }
    var other = function () { S.mode = 'other'; draw(true); }, s2, m = S.mode;
    // the resume: the saved one, another one, or the one that was just added
    if (m === 'saved') { s2 = part('Your resume'); s2.append(card(S.cv.name, S.cv.small, link('Use another', other), true)); }
    else if (m === 'look') { s2 = part('Looks right?', link('Use another', other)); var k = el('div', 'tb-look'); k.tabIndex = 0; k.setAttribute('aria-label', 'What we read from your resume'); k.append(sheet(S.cv.text)); add(s2, k, add(el('div', 'tb-under'), el('span', '', S.cv.name + '. We save it to Resumes when you go on.'))); }
    else if (m === 'reading') { s2 = part('Your resume'); s2.append(card('Reading your file', L.file, null, false)); s2.setAttribute('aria-busy', 'true'); }
    else if (m === 'bad') { s2 = part('Your resume'); var bad = add(el('div', 'tb-warn'), el('b', '', 'We couldn\u2019t read that file.'), el('span', '', 'It may be a scan or a picture. Paste the text instead, or try a Word file.')); bad.setAttribute('role', 'alert'); add(s2, bad, el('p', 'tb-or')); s2.lastChild.append(link('Choose another file', file)); if (w.saved) s2.lastChild.append(link('Use my saved one', saved)); }
    else if (m === 'paste') {
      s2 = part('Paste your resume', link('Upload a file', other)); var ta = el('textarea'); ta.placeholder = 'Paste your resume text here'; ta.setAttribute('aria-label', 'Your resume text'); ta.value = S.typed || ''; add(s2, ta, S.short && el('p', 'tb-bad', 'Paste your full resume (at least 100 characters).'));
      ta.addEventListener('input', function (e) { S.typed = ta.value; if (e.inputType === 'insertFromPaste' && ta.value.trim().length >= 100) pasted(); });
    } else {
      s2 = part(w.saved ? 'Use another resume' : 'Your resume'); var g = el('div', 'tb-pick'); if (w.saved) g.append(card(SAVED.name, SAVED.small, link('Use this', saved), false));
      var z = el('div', 'tb-drop'); add(z, el('b', '', 'Upload your resume'), el('small', '', phone() ? 'PDF or Word, up to 5 MB.' : 'Drop a PDF or Word file here, up to 5 MB.'), add(el('div', 'tb-two'), btn('g-btn g-btn--main', 'Choose file', file), btn('g-btn', 'Paste text', function () { S.mode = 'paste'; draw(true); }))); z.addEventListener('dragover', function (e) { e.preventDefault(); }); z.addEventListener('drop', function (e) { e.preventDefault(); file(); }); s2.append(add(g, z));
    }
    d.mid.append(s2); var ok = m === 'saved' || m === 'look';
    if (ok || m === 'other' && !w.saved) { var s3 = part(); s3.append(fit()); d.mid.append(s3); }
    if (ok) {
      var s4 = part(), l = el('label', 'tb-check'), i = el('input'); i.type = 'checkbox'; i.checked = S.letter; i.id = 'tbLetter'; i.addEventListener('change', function () { S.letter = i.checked; draw(); $('#tbLetter').focus({ preventScroll: true }); });
      add(s4, add(l, i, add(el('span'), el('b', '', 'Add a matching cover letter'), el('small', '', 'Written for this exact job. Ready at the same time.')), el('em', '', w.pro || S.many === 10 ? 'included' : '+$0.50'))); d.mid.append(s4);
      if (!w.pro) {
        var s5 = part('How many jobs?'), seg = el('div', 'js-seg js-seg--wide'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'How many jobs?');
        [[1, '1 resume, $1'], [10, '10 resumes, $5']].forEach(function (x) { var b = btn('js-hit', '', function () { S.many = x[0]; draw(); $('[data-n="' + x[0] + '"]').focus({ preventScroll: true }); }); b.dataset.n = x[0]; b.setAttribute('aria-pressed', String(S.many === x[0])); b.append(el('span', 'js-face', x[1])); seg.append(b); });
        add(s5, w.over && el('p', 'tb-note', w.over), seg, el('p', 'tb-note', S.many === 10 ? 'This resume is the first of your 10. The code for the rest never expires.' : S.letter ? 'With the letter that is $1.50. All 10 with letters are $5.' : 'Secure checkout by Stripe \u00B7 Free fix or refund if it breaks')); if (w.over) s5.children[1].style.marginBottom = '10px'; d.mid.append(s5);
      }
    }
    var kept = el('p', 'js-kept', ok ? w.pro ? 'Included, ' + w.pro + ' left' : 'Opens the secure card page' : m === 'other' || m === 'bad' ? w.pro ? 'Included, ' + w.pro + ' left' : '$1, or 10 for $5' : ''), go;
    if (ok) go = btn('g-btn g-btn--go', S.many === 10 ? 'Tailor this + 9 more, $5' : 'Tailor my resume' + (w.pro ? '' : ', ' + price()), function () { if (go.disabled) return; go.disabled = true; w.pro ? making() : cardPage(); });
    else if (m === 'bad') go = btn('g-btn g-btn--main', 'Paste the text', function () { S.mode = 'paste'; draw(true); });
    else if (m === 'paste') go = btn('g-btn g-btn--main', 'Use this text', pasted); else go = null; d.foot.classList.toggle('is-low', !go);
    add(d.foot, ok && link('Edit first', editFirst), kept, go); d.mid.scrollTop = y;
    if (focus) { var f = m === 'paste' ? $('textarea', d) : $('.g-btn--go, .g-btn--main', d) || $('#tbh', d); if (f) f.focus({ preventScroll: true }); }
  }
  function saved() { S.cv = SAVED; S.mode = 'saved'; draw(true); }
  function file() { S.mode = 'reading'; draw(); later(900, function () { if (!S.box || !S.box.open) return; if (S.fails) { S.fails = false; S.mode = 'bad'; } else { S.cv = { name: L.file, text: L.text }; S.mode = 'look'; } draw(true); }); }
  function pasted() { var t = (S.typed || '').trim(); S.short = t.length < 100; if (S.short) return draw(true); S.cv = { name: 'Pasted text', text: t }; S.mode = 'look'; draw(true); }

  // ---- outside: the card page and the Tailor page, only named here
  function outside(title, text, buttons) { document.querySelectorAll('dialog').forEach(function (d) { d.remove(); }); var o = el('div', 'tb-out'), b = el('div'), h = el('h2', '', title); h.tabIndex = -1; add(b, h, el('p', '', text)); buttons.forEach(function (x) { b.append(x); }); o.append(b); document.body.append(o); h.focus(); return o; }
  function cardPage() { var o = outside('The secure card page opens here', 'It is the same one as today: ' + (S.many === 10 ? '10 resumes, $5' : S.letter ? 'one resume with a cover letter, $1.50' : 'one resume, $1') + '. This preview takes no card and no money.', [btn('g-btn g-btn--go', 'Go on as if ' + price() + ' was paid', function () { o.remove(); making(); }), btn('g-btn', 'Go back without paying', function () { o.remove(); halfway(); })]); }
  function editFirst() { var o = outside('The Tailor page opens here', 'It is the page of today, with this job and this resume already filled in. You can change every word there before you pay.', [btn('g-btn g-btn--main', 'Back to the job', function () { o.remove(); openBox(); })]); }
  function halfway() { S.back = true; if (S.cv && !S.cv.saved) { S.cv.small = 'Saved today'; S.cv.saved = true; } S.mode = 'saved'; openBox(); tell('left'); }

  // ---- being made, and ready: on the same job, where the offer stood
  function making(stay) {
    document.querySelectorAll('dialog').forEach(function (d) { d.remove(); }); S.box = null; var one = $('.jf-one'), up = $('.jf-up', one), tall = up.offsetHeight, now = el('div', 'jf-up is-go is-calm'), w = $('.jf-main', one), main = $('.jf-go:not(.jf-go--out)', w);
    now.setAttribute('role', 'status'); add(now, add(el('div', 'jf-up__w'), el('b', '', S.letter ? 'We are making your resume and cover letter' : 'We are making your resume for this job'), el('p', '', 'It takes about 60 seconds. You can leave this page. You will find it on this job, in Resumes and in your email.'))); if (!phone()) now.style.minHeight = tall + 'px'; up.replaceWith(now);
    w.className = 'jf-main is-run'; $('.jf-go--out', w).hidden = true; main.hidden = false; main.onclick = null; main.disabled = false; $('.jf-go__w > span', main).textContent = 'Making'; main.setAttribute('aria-label', 'Making your resume'); $('.jf-step', w).textContent = 'Making your resume'; S.did = true; tell('making'); if (!stay) later(4500, ready);
  }
  function ready() {
    var k = WHO[S.who][S.many === 10 ? 'pack' : 'one'], old = $('.jf-one .jf-up'), tall = old ? old.offsetHeight : 0; page(k); S.did = true; var up = $('.jf-one .jf-up'), s = $('.jf-up__s', up), f = el('div', 'tb-files'); up.style.minHeight = ''; if (!phone()) up.style.minHeight = Math.max(tall, 129) + 'px';
    add(f, btn('g-btn', 'Open it', finished), add(el('div'), link('PDF', got('PDF')), link('Word', got('Word')), S.letter && link('Letter', got('cover letter')))); s.replaceChildren(f); if (S.many !== 10) say('Your resume is ready. It is in Resumes too.'); else say('Your resume is ready. 9 left.'); tell('ready');
  }
  function got(x) { return function () { say('The ' + x + ' downloads here.'); }; }
  function finished() {
    var d = shell('Store Manager, Northgate Home & Garden', 'tb-sheet', function () { d.close(); d.remove(); }), main = $('.jf-main .jf-go:not([hidden])').textContent.trim(); d.mid.append(sheet(L.made)); add(d.foot, link('PDF', got('PDF')), link('Word', got('Word')), el('span', 'js-kept'), btn('g-btn g-btn--go', main, function () { d.close(); d.remove(); say(/site/.test(main) ? 'Their own page opens here.' : 'Applying starts here, as today.'); })); d.showModal();
  }

  // ---- the states of the bar on top
  function start(k, closed) {
    timers.forEach(clearTimeout); timers = []; var who = { free: 'free', none: 'none', pro: 'pro', out: 'out', bad: 'none', left: 'free', making: 'free', ready: 'free' }[k]; S = { who: who, many: 1, letter: false, cv: WHO[who].saved ? SAVED : null, mode: WHO[who].saved ? 'saved' : 'other' }; S.key = k; page(who); scrollTo(0, 0);
    if (closed) return; if (k === 'making') return making(true); if (k === 'ready') return ready(); if (k === 'left') return halfway(); if (k === 'bad') S.mode = 'bad'; openBox();
  }
  addEventListener('message', function (e) { if (e.source === parent && e.data && e.data.go) start(e.data.go, e.data.closed); });
  var was = phone(); addEventListener('resize', function () { if (phone() !== was) { was = phone(); start(S.key || 'free', false); } });
  tell('here');
})();
