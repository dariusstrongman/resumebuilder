/* ATSHack resume editor (/dashboard/edit). Preview, PDF and Word all come from resume-core.js (one template).
   Wired: load saved resume, inline edit, bullets/jobs reorder + delete, 1/2 page fit, the resume check (resume-check.js, plain code), save, PDF + Word through the export webhook.
   Test hooks: ?demo=1 loads a made-up resume; window.EDITOR_CFG can override exportUrl. */
(function () {
  'use strict';
  // The dashboard also loads this editor as a standalone classic script.
  var friendlyReady = import('../friendly-error.js').then(function () { return window.ATSFriendlyError; }, function () {
    return function () { return 'Something went wrong. Reload the page and try again.'; };
  });
  var RC = window.ResumeCore, RK = window.ResumeCheck;
  var CFG = Object.assign({ exportUrl: 'https://n8n.stromation.com/webhook/resume-editor-export-v2' }, window.EDITOR_CFG || {});
  var $ = function (id) { return document.getElementById(id); };
  var qs = new URLSearchParams(location.search);
  var GAP = 24, PAGE = 1056, PITCH = PAGE + GAP, PT = 96 / 72;
  function size() { return RC.sizeAt(S.idx); }
  var S = { d: null, id: qs.get('id') || '', title: 'Resume', pref: 1, idx: 4, air: 0, pages: 1, fill: 0, fitState: 'ok', fitNotes: [], dirty: false, saving: false, hist: [], redo: [], sel: null, sb: null, session: null, field: { added: [], ask: [] }, exporting: false, exp: null, fixes: [], demo: qs.get('demo') === '1', lastSnap: '', scale: 1 };
  var frame = $('edFrame'), doc = null,
    // pages are tried out here, out of sight, so the page in view never jumps while a size is chosen
    probe = (function () { var f = document.createElement('iframe'); f.title = ''; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;left:-9999px;top:0;width:816px;height:1080px;border:0;visibility:hidden;pointer-events:none'; document.body.appendChild(f); return f; })(), editing = null, sheetRef = null;
  var mobile = function () { return window.innerWidth < 768; };

  /* ---------- small helpers ---------- */
  function toast(msg, tone) { var t = $('edToast'); t.textContent = msg; t.dataset.tone = tone || ''; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 4200); }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function setState(s, text) { var el = $('edState'); el.dataset.s = s; el.textContent = text; $('btnSave').dataset.s = s; }
  function esc(s) { return RC.esc(s); }
  function clean(d) { return RC.cleanData(d).data; }
  var DEMO = { name: 'Jordan Alvarez', headline: 'CUSTOMER SUCCESS MANAGER | ONBOARDING | RETENTION', contact: ['Denver, CO', '303-555-0142', 'jordan.alvarez@example.com', 'linkedin.com/in/jordan-alvarez-demo'], summary: 'Customer success manager who runs onboarding for mid-size software accounts and keeps renewals on track.', certifications: [{ name: 'Certified Customer Success Manager, Success Academy (2022)' }], competencies: ['Customer Success: Account Onboarding, Renewal Forecasting, Churn Analysis, Customer Training', 'Tools: Zendesk, Salesforce'], experience: [{ title: 'Customer Success Manager', company: 'Brightline Software', location: 'Denver, CO', dates: 'Mar 2021 - Present', bullets: ['Onboard about 30 new accounts a quarter, from kickoff call to first report', 'Raised renewals on a 60 account book from 84% to 91% by adding a 90 day check-in call', 'Wrote the help-center guides used by the whole support team', 'Run weekly calls with account owners to review usage and open tickets'] }, { title: 'Support Specialist', company: 'Northpeak Telecom', location: 'Aurora, CO', dates: 'Jun 2018 - Feb 2021', bullets: ['Resolved about 40 chat and phone tickets a day with a 96% satisfaction score', 'Trained 6 new hires on the ticket system and escalation steps', 'Tracked repeat issues in a shared sheet that led to 3 fixes in the billing flow'] }], education: [{ degree: 'B.A. Communication', school: 'Colorado State University', dates: '2018', details: '' }], additional: [], notes: [], achievements: [] };

  /* ---------- load ---------- */
  function setGate(html) { document.body.classList.add('ed-gated'); var g = $('edGate'); g.innerHTML = html; g.hidden = false; $('edPaper').style.display = 'none'; $('edBar').style.display = 'none'; ['btnSave', 'btnWord', 'btnPdf', 'pg1', 'pg2'].forEach(function (i) { $(i).disabled = true; $(i).setAttribute('data-off-at-rest', ''); }); }
  async function boot() {
    if (!RC || !RK) { setGate('<h1 class="is-err">Editor could not start</h1><p>Reload the page and try again.</p>'); return; }
    // sizes and gaps of the finished resume: one file for the PDF, the Word file, the resume builder and this page
    try { var spec = await fetch('/assets/editor/look-spec.json?v=1231pages'); if (!spec.ok) throw new Error('look'); RC.setLook(await spec.json()); } catch (e) { setGate('<h1 class="is-err">Editor could not start</h1><p>Reload the page and try again.</p>'); return; }
    await Promise.all([frame, probe].map(function (f) { return new Promise(function (res) { f.addEventListener('load', res, { once: true }); f.srcdoc = baseDoc(); }); }));
    doc = frame.contentDocument; bindDoc();
    if (window.supabase && window.SUPABASE_URL) { S.sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY, window.ATSMemberFetch ? { global: { fetch: ATSMemberFetch(window.SUPABASE_PUBLISHABLE_KEY) } } : undefined); try { var r = await S.sb.auth.getSession(); S.session = r && r.data && r.data.session; } catch (e) {} if (window.ATSMemberFetch) ATSMemberFetch.who(S.session && S.session.user && S.session.user.id); }
    var draft = null; try { draft = JSON.parse(localStorage.getItem('atshack_edit_draft_' + (S.id || 'new')) || 'null'); } catch (e) {}
    if (S.demo) { S.d = clean(clone(DEMO)); S.title = 'Sample resume'; $('edDemo').hidden = false; document.body.classList.add('ed-sample'); }
    else if (!S.session) { var next = encodeURIComponent(location.pathname + location.search); return setGate('<h1>Sign in to edit</h1><p>Your saved resumes live in your account. Sign in and we bring you straight back here.</p><a class="btn" href="/login.html?next=' + next + '">Sign in</a>'); }
    else if (!S.id && qs.get('src') === 'latest') { // "just tailored": the pipeline saves each new resume to the account, so the newest row is the one just made
      try { var lq = await S.sb.from('resumes').select('id').order('created_at', { ascending: false }).limit(1); S.id = lq && lq.data && lq.data[0] ? lq.data[0].id : ''; } catch (e) {}
      if (!S.id) return pickList(); history.replaceState(null, '', '/dashboard/edit/?id=' + encodeURIComponent(S.id)); return boot2();
    }
    else if (!S.id) { return pickList(); }
    else { var ok = await openRow(draft); if (!ok) return; }
    finishBoot();
  }
  function finishBoot() {
    $('edName').textContent = S.title; document.title = 'Edit ' + S.title + ' | ATSHack';
    S.pref = RC.pageWant(S.saved, RC.yearsOf(S.d)); if (qs.get('pages') === '2' || qs.get('pages') === '1') S.pref = +qs.get('pages');
    S.lastSnap = JSON.stringify(S.d);
    document.body.classList.remove('ed-gated');      // signed in after all: a page that is not drawn cannot be measured
    render(); updatePrefUi(); setState(S.dirty ? 'dirty' : 'saved', S.dirty ? 'Unsaved' : 'Saved');
  }
  // the name the dashboard shows for it: a label of ours ("Resume cleanup") is never one (assets/saved-resumes.js)
  function nameIt(row) {
    var R = window.ATSSavedResumes, up = ''; try { up = /[?&]in=dash/.test(location.search) && window.parent.ATSDashName ? window.parent.ATSDashName(row.id) : ''; } catch (e) {} if (up) return up;
    if (R.toRead([row]).length && 'tailored_resume_text' in row) R.learn([row]); return R.nameOf(row).main;
  }
  // the numbers added for this person (the column `check`): asked for on its own, so a table without it, a slow or an odd answer never keeps the resume from opening
  function readCheck() {
    return S.sb.from('resumes').select('check').eq('id', S.id).maybeSingle().then(function (q) { S.field = RK.readField(q && !q.error && q.data && q.data.check, RC); if (S.d && doc) showCheck(); }).catch(function () {});
  }
  async function openRow(draft) {
    var row = null, extra = null; try { extra = readCheck(); } catch (e) {}
    try { var q = await S.sb.from('resumes').select('id, title, target_role, target_company, tailored_resume_text, job_description, page_pref').eq('id', S.id).maybeSingle(); row = q && q.data; } catch (e) {}
    if (!row || !row.tailored_resume_text) { setGate('<h1 class="is-err">We could not open that resume</h1><p>It may have been deleted, or it belongs to another account.</p><a class="btn" href="/account.html">Back to dashboard</a>'); return false; }
    await Promise.race([extra, new Promise(function (ok) { setTimeout(ok, 700); })]);      // both answers come together: then the panel is drawn once, whole
    S.title = nameIt(row);
    S.base = row.tailored_resume_text; S.saved = row.page_pref; S.d = clean(RC.textToResume(row.tailored_resume_text));
    if (draft && draft.text && draft.text !== RC.resumeToText(S.d)) { S.d = clean(RC.textToResume(draft.text)); S.dirty = true; if (draft.base) S.base = draft.base; toast('Restored your unsaved edits from this browser.'); }
    return true;
  }
  async function boot2() { var draft = null; try { draft = JSON.parse(localStorage.getItem('atshack_edit_draft_' + S.id) || 'null'); } catch (e) {} if (await openRow(draft)) finishBoot(); }
  async function pickList() {
    var h = '<h1>Pick a resume to edit</h1><p>Your saved resumes, newest first.</p>', items = [];
    try { var q = await window.ATSSavedResumes.fetchList(S.sb, S.session.user.id); items = ((q && q.data) || []).slice(0, 20);
      var R = window.ATSSavedResumes, ids = R.toRead(items); if (ids.length) { var w = null; try { w = await S.sb.from('resumes').select('id, tailored_resume_text, job_description').in('id', ids).eq('user_id', S.session.user.id); } catch (e) {} R.learn(w && w.data, ids); } } catch (e) {}  /* one saved-resumes data source: assets/saved-resumes.js */
    var fmt = function (iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    h += items.length ? '<ul class="ed-pick">' + items.map(function (r) { return '<li><a href="/dashboard/edit/?id=' + encodeURIComponent(r.id) + '"><span>' + esc(window.ATSSavedResumes.nameOf(r).main) + '</span><span class="ed-pick__sub">' + esc(fmt(r.created_at)) + '</span></a></li>'; }).join('') + '</ul><p style="margin-top:1rem"><a class="btn btn-outline btn-sm" href="/#tailor">Tailor a new resume</a></p>' : '<p>You have no saved resumes yet.</p><a class="btn" href="/#tailor">Tailor a resume</a>';
    setGate(h);
  }

  /* ---------- the preview document (same CSS as the PDF) ---------- */
  function baseDoc() {
    var extra = 'html{background:repeating-linear-gradient(to bottom,#fff 0,#fff ' + PAGE + 'px,#dfe4ee ' + PAGE + 'px,#dfe4ee ' + PITCH + 'px)}body{background:transparent!important}'
      + '[data-ref]{cursor:text;border-radius:2px}@media (hover:hover){[data-ref]:hover{background:rgba(0,0,0,.055)}}[data-ref][data-added]{background:#E4F4EA;box-shadow:0 0 0 3px #E4F4EA}[data-ref][data-look]{background:#EAF1FD;box-shadow:0 0 0 3px #EAF1FD}[data-ref]:focus,[data-ref].sel{outline:2px solid #2B4C86;outline-offset:2px;background:rgba(43,76,134,.1)}body{text-rendering:geometricPrecision}.over{opacity:.5}.over.sel,.over:focus{opacity:1}#pgmark{position:absolute;left:0;right:0;border-top:2px dashed #d64545;height:0;z-index:5;pointer-events:none}#pgmark b{position:absolute;right:72px;top:6px;font:600 10px Arial,sans-serif;color:#d64545;background:#fff;padding:0 4px;text-transform:uppercase;letter-spacing:.06em}'
      // a phone: the same words at reading size, one under the other. Only how they are shown: the page is always measured without it (fit)
      + '.flow{background:#fff;-webkit-text-size-adjust:100%;text-size-adjust:100%}.flow body{width:auto!important;height:auto!important;padding:26px 20px 24px!important;font-size:14px;line-height:21px}.flow .top,.flow .h,.flow .ln{padding-top:0!important}'
      + '.flow .name{font-size:25px;line-height:30px;margin-bottom:2px}.flow .headline,.flow .contact,.flow .org,.flow .bar,.flow .dates{font-size:14px;line-height:21px}.flow .headline{margin-bottom:0}.flow .h{font-size:15.5px;line-height:21px;margin-bottom:8px}.flow .top,.flow .sec{margin-bottom:22px}.flow .sec:last-child{margin-bottom:0}.flow .grp:not(:last-child){margin-bottom:14px}'
      + '.flow .head{display:block}.flow .head:not(:last-child),.flow .head2:not(:last-child){margin-bottom:5px}.flow .head.tall{margin-bottom:0}.flow .dates{text-align:left}.flow .bar{white-space:pre-wrap}.flow .li:not(:last-child),.flow .row:not(:last-child){margin-bottom:4px}.flow .dot{width:18px}.flow .row{display:block}.flow .lab,.flow .its{display:inline}.flow .lab{width:auto!important;font-weight:700}.flow #pgmark{display:none}';
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><style id="lay"></style><style id="ed">' + extra + '</style></head><body class="layout"></body></html>';
  }
  function renderDoc() {
    doc.getElementById('lay').textContent = RC.layoutCss(S.idx, S.air);
    doc.body.innerHTML = RC.resumeHtml(S.d, S.idx); S.shape = shapeOf(doc.body);
    doc.querySelectorAll('[data-ref]').forEach(function (el) { el.setAttribute('contenteditable', 'plaintext-only'); if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'true'); });
    markAdded();
  }
  // which lines there are and how they stand, without their words: only a change here needs the page drawn again
  function shapeOf(body) { return [].map.call(body.querySelectorAll('.ln,[data-ref]'), function (e) { return e.className + '|' + (e.dataset.ref || ''); }).join(); }
  // phone taps land on tiny lines: take the closest line within about 16 screen px
  function nearEl(e) {
    var best = null, bd = 1e9, tol = 16 / (S.scale || 1), y = e.clientY;
    doc.querySelectorAll('[data-ref]').forEach(function (el) { var r = el.getBoundingClientRect(), d = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0; if (d < bd) { bd = d; best = el; } });
    return best && bd <= tol ? best : null;
  }
  function refEl(e) { return e.target && e.target.closest ? e.target.closest('[data-ref]') : null; }
  function bindDoc() {
    doc.addEventListener('focusin', function (e) { var el = refEl(e); if (!el) return; editing = el; if (el.dataset.orig == null) el.dataset.orig = el.textContent; select(el.dataset.ref); });
    doc.addEventListener('input', function (e) { var el = refEl(e); if (!el) return; RC.setRef(S.d, el.dataset.ref, el.innerText.replace(/\n/g, ' ')); touch(true); });
    doc.addEventListener('focusout', function (e) { var el = refEl(e); if (!el) return; setTimeout(function () { var a = doc.activeElement; if (!(a && a.closest && a.closest('[data-ref]') === el) && el.isConnected) { if (editing === el) editing = null; commit(el); } }, 0); });
    doc.addEventListener('keydown', function (e) {
      var el = refEl(e); if (!el) return; var isB = /:b:\d+$/.test(el.dataset.ref);
      if (e.key === 'Enter') { e.preventDefault(); if (isB) { var ref = el.dataset.ref; addBulletAfter(ref); } else el.blur(); }
      else if (e.key === 'Escape') { e.preventDefault(); RC.setRef(S.d, el.dataset.ref, el.dataset.orig || ''); el.textContent = el.dataset.orig || ''; el.blur(); }
      else if (e.key === 'Backspace' && isB && !el.textContent.trim()) { e.preventDefault(); delBullet(el.dataset.ref); }
    });
    doc.addEventListener('paste', function (e) { e.preventDefault(); var t = (e.clipboardData || window.clipboardData).getData('text').replace(/\s+/g, ' '); doc.execCommand('insertText', false, t); });
    doc.addEventListener('mousedown', function (e) { if (mobile() && refEl(e)) e.preventDefault(); });
    doc.addEventListener('click', function (e) { if (mobile()) { var el = refEl(e) || nearEl(e); if (el) { e.preventDefault(); openSheet(el.dataset.ref); } } });
  }
  var PLACE = 'New bullet point';
  // leaving a line: apply the copy rules, drop empty or untouched new bullets, and re-draw only when something changed
  // (a plain edit needs no re-draw, so clicking straight from one line to another keeps the new cursor)
  function commit(el) {
    var ref = el.dataset.ref, removed = null; delete el.dataset.orig;
    if (/:b:\d+$/.test(ref) && RC.getRef(S.d, ref) === PLACE) { removed = ref; listOf(ref).splice(+parts(ref)[3], 1); }
    finish(removed);
  }
  function finish(removedRef) {
    var a = doc.activeElement, keepEl = a && a.closest ? a.closest('[data-ref]') : null, keep = keepEl ? keepEl.dataset.ref : null, before = JSON.stringify(S.d);
    dropHeld(); var r = RC.cleanData(S.d); r.fixes.forEach(addFix); S.d = r.data;
    var changed = removedRef || JSON.stringify(S.d) !== before || r.fixes.length;
    if (keep && removedRef) { var rp = parts(removedRef), kp = parts(keep); if (kp[0] === rp[0] && kp[1] === rp[1] && kp[2] === 'b' && +kp[3] > +rp[3]) { kp[3] = String(+kp[3] - 1); keep = kp.join(':'); } }
    pushHist();
    if (changed) { S.sel = keep; render(); if (keep && !mobile()) focusRef(keep); } else { fit(); }
    if (!keep) { S.sel = null; syncBar(); }
  }
  function addFix(f) { S.fixes.unshift(f); S.fixes = S.fixes.slice(0, 6); $('fixList').innerHTML = S.fixes.map(function (x) { return '<li>' + esc(x.where) + ': a dash or semicolon became a comma.</li>'; }).join(''); $('cardFixes').hidden = false; }

  /* ---------- fit: choose the layout, then split into pages the way the PDF will ---------- */
  // the renderer's page rule: a heading stays with its first entry and a job stands whole on one page, unless it is very long
  function units(body) {
    var out = [], long = RC.look().longJob + 1;
    body.querySelectorAll('.top,.sec').forEach(function (sec) {
      if (sec.className === 'top') { out.push([sec, sec]); return; }
      var head = sec.querySelector('.h');
      sec.querySelectorAll('.grp,.rows').forEach(function (g, n) {
        var ls = g.querySelectorAll('.ln'), first = n ? ls[0] : head, last = ls[ls.length - 1];
        if (ls.length <= long) { out.push([first, last]); return; }
        out.push([first, ls[2]]); for (var i = 3; i < ls.length - 2; i++) out.push([ls[i], ls[i]]); out.push([ls[ls.length - 2], last]);
      });
    });
    return out;
  }
  // turn: the unit that opens page 2 although it would still fit on page 1, as the renderer moves a job to a thin page 2
  function paginate(d, a, turn) {
    var body = d.body, win = d.defaultView, off = win.pageYOffset, all = units(body), fills = [], opens = 0, room = RC.look().pageRule.one.indexOf(a) < 0 ? 0.5 : 2;   // one full page: the file fits a hair more than the screen measures
    all.forEach(function (u) { u[0].style.paddingTop = ''; });
    all.forEach(function (u, n) {
      var top = u[0].getBoundingClientRect().top + off, end = u[1].getBoundingClientRect().bottom + off, page = Math.max(0, Math.floor((top + 1) / PITCH));
      if ((n && n === turn && page === 0 || end > page * PITCH + PAGE - a.bottom * PT + room) && top > page * PITCH + a.top * PT + 1) { page += 1; var push = page * PITCH + a.top * PT - top; u[0].style.paddingTop = push + 'px'; end += push; }
      page = Math.max(page, Math.floor((end - 1) / PITCH)); fills[page] = (end - page * PITCH) / PAGE; if (page === 1 && !opens) opens = n;
    });
    for (var i = 0; i < fills.length; i++) fills[i] = fills[i] || 0;
    return { pages: Math.max(1, fills.length), fills: fills, opens: opens, h: Math.max(1, fills.length) * PITCH - GAP };
  }
  function tryPage(index, air, turn) {
    var d = probe.contentDocument; d.getElementById('lay').textContent = RC.layoutCss(index, air); d.body.innerHTML = RC.resumeHtml(S.d, index);
    var m = paginate(d, RC.sizeAt(index), turn); m.index = index; m.air = air || 0; m.turn = turn || 0; return m;
  }
  // the size the renderer picks (the same rule as the resume builder, builder-app/src/house/fit.ts)
  function choose(want) {
    var spec = RC.look(), all = spec.layouts, long = all.map(function (_, i) { return RC.longHeads(S.d, i); }), least = Math.min.apply(null, long.filter(function (_, i) { return all[i].body >= 10.5; }));
    var sizes = all.map(function (_, i) { return i; }).filter(function (i) { return long[i] <= least; });
    var airiest = function (pages) { var low = 0, high = sizes.length - 1; while (low < high) { var mid = (low + high) >> 1; if (tryPage(sizes[mid]).pages <= pages) high = mid; else low = mid + 1; } return tryPage(sizes[low]); };
    if (want === 1) return onePage(least, long) || airiest(1);
    var normal = tryPage(spec.start);
    if (normal.pages === 1) { var one = onePage(least, long) || airiest(1); if (one.pages === 1 && RC.sizeAt(one.index).body >= 10) return one; }
    // a second page that would be less than half full: one page when everything fits it well; else two, never over 11 pt
    var rule = spec.pageRule, first = tryPage(200);
    if (first.pages === 1) return first;
    if (first.pages === 2 && first.fills[1] < rule.half) for (var o = 0; o < rule.one.length; o++) { var whole = tryPage(300 + o); if (whole.pages === 1) return whole; }
    var cost = function (m, look) { return m.pages !== 2 ? Infinity : look + 4 * Math.max(0, spec.fullPage - m.fills[0]) + 4 * Math.max(0, rule.half - m.fills[1]); };
    var best = first, price = cost(first, 0), looks = rule.two.map(function (l, i) { return { index: 200 + i, cost: l.cost }; }).slice(1).concat(rule.also.filter(function (l) { return long[l.index] <= least; })).sort(function (a, b) { return a.cost - b.cost; });
    looks.some(function (l) { if (price <= l.cost) return true; var m = tryPage(l.index), c = cost(m, l.cost); if (c < price) { best = m; price = c; } return false; });
    if (price === Infinity) { sizes = sizes.filter(function (i) { return all[i].body <= 11; }); return airiest(2); }
    for (var turn = best.opens - 1, look = price - cost(best, 0); turn > 0 && best.fills[1] < rule.half; turn--) {
      var tight = tryPage(best.index, 0, turn), moved = null; if (tight.pages !== 2 || tight.fills[0] < 0.68) break;
      [0, 1.2, 2.4].some(function (air) { var m = tryPage(best.index, air, turn); if (m.pages === 2 && m.fills[0] >= spec.fullPage - 0.04) moved = m; return moved; });
      if (moved && cost(moved, look + 0.06 * moved.air) < price) { best = moved; price = cost(moved, look + 0.06 * moved.air); }
    }
    if (price < Infinity && !best.air && best.fills[0] < spec.fullPage) for (var air of [2, 1.2, 0.6]) { var open = tryPage(best.index, air, best.turn); if (open.pages === 2 && open.fills[0] > best.fills[0] && open.fills[0] <= 0.957 && Math.abs(open.fills[1] - best.fills[1]) < 0.25) return open; }
    return best;
  }
  // one page: the size that fills it best, a little open when the text is short
  function onePage(least, long) {
    var rule = RC.look().onePage, sizes = rule.sizes.filter(function (i) { return long[i] <= least; }), best = null, price = null;
    sizes.forEach(function (i) { var m = tryPage(i); if (m.pages > 1) return; var f = m.fills[0], c = (f >= rule.low && f <= rule.high ? 0 : 1) + Math.abs(f - rule.target); if (best === null || c < price) { best = m; price = c; } });
    if (!best || RC.sizeAt(best.index).body < 10) return null;
    if (best.fills[0] < 0.8 && (RC.sizeAt(best.index).body >= 13 || best.index === sizes[0]) && RC.longHeads(S.d, 100) <= least)
      for (var i = 0; i < rule.roomy.length; i++) { var m = tryPage(100 + i); if (m.pages === 1 && m.fills[0] <= 0.9) return m; }
    return best;
  }
  function fit() {
    var lim = S.pref === 2 ? 2 : 1, m = choose(lim), notes = [], state = m.pages > lim ? 'bad' : m.pages === 1 && m.fills[0] < 0.7 ? 'thin' : 'ok';
    var resized = S.idx !== m.index, tried; S.idx = m.index; S.air = m.air; S.turn = m.turn; tried = probeAt(m);
    if (shapeOf(tried.body) !== S.shape || (resized && !editing)) { var at = editing && editing.dataset.ref, caret = at ? caretIn(editing) : 0; renderDoc(); if (at && !mobile()) focusAt(at, caret); if (S.sel) markSel(); }
    else { doc.getElementById('lay').textContent = RC.layoutCss(S.idx, S.air); var labs = tried.querySelectorAll('.lab'); doc.querySelectorAll('.lab').forEach(function (e, i) { if (labs[i]) e.style.width = labs[i].style.width; }); }
    flow(false); m = paginate(doc, size(), S.turn); m.fill = m.fills[m.pages - 1];
    if (lim === 2 && m.pages === 1) notes.push(KEPT);
    doc.body.style.height = (m.h - (size().top * PT)) + 'px';
    S.pages = m.pages; S.fill = m.fill; S.fitState = state; S.fitNotes = notes; S.snap = (S.pref === 2 && m.pages === 1 && state !== 'bad'); updatePrefUi();
    var line, tone, sub, lim = S.pref === 2 ? 2 : 1, pct = Math.min(100, Math.round(m.fill * 100));
    var lines = 0; if (state === 'bad') { lines = Math.max(1, Math.round(((m.pages - lim - 1) * PAGE + m.fill * PAGE - size().top * PT) / (size().line * PT))); line = 'Over ' + lim + (lim === 1 ? ' page' : ' pages') + ' by about ' + lines + ' line' + (lines === 1 ? '' : 's'); tone = 'bad'; sub = 'Cut a bullet or a line' + (S.pref === 1 ? ', or choose 2 pages' : '') + '. We never trim your words for you.'; pct = 100; }
    else if (state === 'thin') { line = '1 page, ' + pct + '% full'; tone = 'warn'; sub = 'Room for more real detail: tools, certifications, duties.'; }
    else { line = m.pages + (m.pages === 1 ? ' page' : ' pages') + ', ' + (m.pages === 2 ? 'page 2 is ' : '') + pct + '% full'; tone = 'ok'; sub = notes.join(' ') || (m.pages === 2 ? 'Balanced across both pages.' : 'Fits on one page.'); if (m.pages === 2) pct = Math.round(m.fill * 100); }
    $('fitLine').textContent = line; $('fitLine').dataset.tone = tone; $('fitSub').textContent = sub; $('fitFill').style.width = pct + '%'; $('cardFit').title = 'Preview estimate. The file is checked on the real page when you download.';
    $('chipFit').textContent = line; markOver(state === 'bad' ? lim : 0);
    sizeFrame(m.h); S.over = lines; showCheck();
  }
  function probeAt(m) { var d = probe.contentDocument; d.body.innerHTML = RC.resumeHtml(S.d, m.index); return d; }
  function caretIn(el) { try { var sel = doc.defaultView.getSelection(), g = sel.getRangeAt(0).cloneRange(); g.selectNodeContents(el); g.setEnd(sel.focusNode, sel.focusOffset); return g.toString().length; } catch (e) { return -1; } }
  function focusAt(ref, at) { focusRef(ref); if (at < 0) return; var el = doc.querySelector('[data-ref="' + ref + '"]'), node = el && el.firstChild; if (!node || node.nodeType !== 3) return; var g = doc.createRange(), sel = doc.defaultView.getSelection(); g.setStart(node, Math.min(at, node.length)); g.collapse(true); sel.removeAllRanges(); sel.addRange(g); }
  // too long: draw where the page really ends and dim what spills past it
  function markOver(lim) {
    var old = doc.getElementById('pgmark'); if (old) old.remove(); doc.querySelectorAll('.over').forEach(function (e) { e.classList.remove('over'); });
    if (!lim) return; var edge = (lim - 1) * PITCH + PAGE - size().bottom * PT, win = doc.defaultView;
    var mk = doc.createElement('div'); mk.id = 'pgmark'; mk.style.top = (edge + 6) + 'px'; mk.innerHTML = '<b>Page ' + lim + ' ends here</b>'; doc.body.appendChild(mk);
    doc.querySelectorAll('.ln').forEach(function (e) { if (e.getBoundingClientRect().bottom + win.pageYOffset > edge) e.classList.add('over'); });
  }
  function flow(on) { doc.documentElement.classList.toggle('flow', on); frame.style.width = on ? Math.max(280, $('edStage').clientWidth - 2) + 'px' : ''; }
  function sizeFrame(h) {
    var read = mobile() && !S.whole; flow(read); S.frameH = h;
    // phone: the empty side margins are cropped on screen only (text wraps exactly as in the file), so the writing is bigger
    var crop = mobile() ? 64 : 0, cw = 816 - 2 * crop, avail = Math.max(280, $('edStage').clientWidth - 2), s = Math.min(mobile() ? 2 : 1, avail / cw), paper = $('edPaper'); if (read) { crop = 0; cw = avail; s = 1; h = Math.ceil(doc.body.getBoundingClientRect().height); }
    frame.style.height = h + 'px'; frame.style.transform = 'scale(' + s + ')'; frame.style.marginLeft = (-crop * s) + 'px';
    $('edHint').textContent = S.hintMsg || 'Tap any line to edit'; $('edChips').classList.toggle('ed-hint-on', !!S.hintMsg);
    paper.style.width = (cw * s) + 'px'; paper.style.height = (h * s) + 'px'; S.scale = s;
  }
  function placeUndo() {
    var g = document.querySelector('.ed-bar__undo'), host = mobile() ? $('edTop') : $('edBar'); if (g.parentNode !== host) { if (mobile()) host.insertBefore(g, $('btnSave')); else host.appendChild(g); }
    $('btnZoom').hidden = !mobile();
  }
  placeUndo(); window.addEventListener('resize', placeUndo);
  $('btnZoom').onclick = function () { S.whole = !S.whole; $('btnZoom').textContent = S.whole ? 'Read' : 'Whole page'; if (S.frameH) sizeFrame(S.frameH); };
  function render() { renderDoc(); fit(); if (S.sel) markSel(); syncBar(); updateUndo(); }
  window.addEventListener('resize', function () { if (doc && S.frameH) { if (S.fill > 0) sizeFrame(S.frameH); else fit(); } });

  /* ---------- history, dirty, autosave ---------- */
  function pushHist() { var snap = JSON.stringify(S.d); if (snap === S.lastSnap) return; if (S.lastSnap) { S.hist.push(S.lastSnap); if (S.hist.length > 40) S.hist.shift(); } S.redo = []; S.lastSnap = snap; touch(false); updateUndo(); }
  function undo() { if (!S.hist.length) return; dropHeld(); S.redo.push(JSON.stringify(S.d)); S.d = JSON.parse(S.hist.pop()); S.lastSnap = JSON.stringify(S.d); S.sel = null; touch(false); render(); }
  function redo() { if (!S.redo.length) return; dropHeld(); S.hist.push(JSON.stringify(S.d)); S.d = JSON.parse(S.redo.pop()); S.lastSnap = JSON.stringify(S.d); S.sel = null; touch(false); render(); }
  function updateUndo() { $('btnUndo').disabled = !S.hist.length; $('btnRedo').disabled = !S.redo.length; }
  $('btnUndo').onclick = undo; $('btnRedo').onclick = redo;
  document.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); }
    else if ((e.ctrlKey || e.metaKey) && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
  });
  var saveTimer = null;
  function whoIsIn() { try { var t = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null'); t = t && (t.currentSession || t); return t && t.user && t.user.id || ''; } catch (e) { return ''; } }
  // the words on this computer, only while their owner is signed in: after a sign-out in another tab nothing is written down any more
  function keepDraft() { if (!S.session || !S.session.user || whoIsIn() !== S.session.user.id) return false; try { localStorage.setItem('atshack_edit_draft_' + (S.id || 'new'), JSON.stringify({ text: ownText(), base: S.base, at: Date.now() })); return true; } catch (e) { return false; } }      // true: they really are kept
  function touch(typing) {
    S.dirty = true; S.exp = null; setState('dirty', 'Unsaved');
    clearTimeout(saveTimer); saveTimer = setTimeout(keepDraft, 800);
    if (typing && doc) { clearTimeout(touch._f); touch._f = setTimeout(fit, 300); }
  }
  window.addEventListener('beforeunload', function (e) { if (S.dirty && !S.demo) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- selection toolbar + structure actions ---------- */
  function parts(ref) { return ref.split(':'); }
  function labelFor(ref) {
    var p = parts(ref), d = S.d;
    if (ref === 'name') return 'Name'; if (ref === 'headline') return 'Headline'; if (ref === 'contact') return 'Contact line'; if (ref === 'summary') return 'Summary'; if (ref === 'certs') return 'Certifications (separate with ;)'; if (ref === 'earlier') return 'Earlier jobs (separate with ;)';
    if (p[0] === 'skill') return p[2] === 'label' ? 'Name of this skills row' : 'Skills (separate with commas)';
    if (p[0] === 'job') return p[2] === 'title' ? 'Job title' : p[2] === 'org' ? 'Employer and city (separate with |)' : p[2] === 'dates' ? 'Dates' : 'Bullet ' + (+p[3] + 1) + ' of ' + d.experience[+p[1]].bullets.length;
    if (p[0] === 'add') return 'Bullet ' + (+p[3] + 1) + ' in ' + d.additional[+p[1]].heading; if (p[0] === 'addh') return 'Section heading';
    if (p[0] === 'edu') return p[2] === 'degree' ? 'Degree' : p[2] === 'org' ? 'School and place (separate with |)' : 'Dates';
    if (p[0] === 'note') return 'Education details'; if (p[0] === 'ach') return 'Achievement';
    return '';
  }
  function safeLabel(ref) { try { return labelFor(ref); } catch (e) { return ''; } }
  function actionsFor(ref) {
    var p = parts(ref), d = S.d, A = [], add = function (t, fn, o) { A.push({ t: t, fn: fn, danger: o && o.danger, off: o && o.off }); };
    if ((p[0] === 'job' || p[0] === 'add') && p[2] === 'b') { var L = listOf(ref), k = +p[3]; add('Move up', function () { moveBullet(ref, -1); }, { off: k === 0 }); add('Move down', function () { moveBullet(ref, 1); }, { off: k === L.length - 1 }); add('Add bullet below', function () { addBulletAfter(ref); }); add('Delete bullet', function () { delBullet(ref); }, { danger: true }); }
    else if (p[0] === 'job') { var ji = +p[1], near = function (dir) { for (var n = ji + dir; d.experience[n]; n += dir) if (d.experience[n].section === d.experience[ji].section) return n; return -1; }; add('Move job up', function () { swapItem('experience', ji, near(-1), 'job:%:title'); }, { off: near(-1) < 0 }); add('Move job down', function () { swapItem('experience', ji, near(1), 'job:%:title'); }, { off: near(1) < 0 }); add('Add bullet', function () { addBulletAfter('job:' + ji + ':b:' + (d.experience[ji].bullets.length - 1)); }); add('Delete job', function () { delItem('experience', ji); }, { danger: true }); }
    else if (p[0] === 'skill') { var ci = +p[1]; add('Move up', function () { moveItem('competencies', ci, -1, 'skill:%:items'); }, { off: ci === 0 }); add('Move down', function () { moveItem('competencies', ci, 1, 'skill:%:items'); }, { off: ci === d.competencies.length - 1 }); add('Add row below', function () { structural(function () { d.competencies.splice(ci + 1, 0, 'New row: New skill'); }, 'skill:' + (ci + 1) + ':items', true); }); add('Delete row', function () { delItem('competencies', ci); }, { danger: true }); }
    else if (p[0] === 'note' || p[0] === 'ach') { var key = p[0] === 'note' ? 'notes' : 'achievements', ni = +p[1]; add('Delete', function () { delItem(key, ni); }, { danger: true }); }
    else if (p[0] === 'edu') { var ei = +p[1]; add('Move up', function () { moveItem('education', ei, -1, 'edu:%:degree'); }, { off: ei === 0 }); add('Move down', function () { moveItem('education', ei, 1, 'edu:%:degree'); }, { off: ei === d.education.length - 1 }); add('Delete', function () { delItem('education', ei); }, { danger: true }); }
    return A;
  }
  function renderBtns(host, ref) { host.innerHTML = ''; actionsFor(ref).forEach(function (a) { var b = document.createElement('button'); b.type = 'button'; b.className = 'ed-act' + (a.danger ? ' ed-act--danger' : ''); b.textContent = a.t; b.disabled = !!a.off; b.onmousedown = function (e) { e.preventDefault(); }; b.onclick = a.fn; host.appendChild(b); }); }
  function select(ref) { S.sel = ref; markSel(); syncBar(); }
  function markSel() { if (!doc) return; doc.querySelectorAll('.sel').forEach(function (e) { e.classList.remove('sel'); }); var e = S.sel && doc.querySelector('[data-ref="' + S.sel + '"]'); if (e && mobile()) e.classList.add('sel'); }
  function syncBar() {
    var has = S.sel && S.d && safeLabel(S.sel);
    $('barHint').hidden = !!has; $('barSel').hidden = !has;
    if (has) { $('barLabel').textContent = safeLabel(S.sel); renderBtns($('barBtns'), S.sel); }
  }
  function focusRef(ref, selectAll) { var el = doc.querySelector('[data-ref="' + ref + '"]'); if (!el) return; el.focus(); var r = doc.createRange(); r.selectNodeContents(el); if (!selectAll) r.collapse(false); var s = doc.defaultView.getSelection(); s.removeAllRanges(); s.addRange(r); }
  // run a structure change, then re-draw and put the cursor on `focus`
  function structural(fn, focus, selectAll) {
    if (editing) { var el = editing; editing = null; delete el.dataset.orig; }
    dropHeld(); fn(); var cr = RC.cleanData(S.d); cr.fixes.forEach(addFix); S.d = cr.data; pushHist(); S.sel = focus || null; render();
    if (focus) { if (!mobile()) focusRef(focus, selectAll); else if (!$('edSheet').hidden) openSheet(focus); }
  }
  function listOf(ref) { var p = parts(ref); return p[0] === 'job' ? S.d.experience[+p[1]].bullets : S.d.additional[+p[1]].bullets; }
  function withIdx(ref, k) { var p = parts(ref); p[3] = String(k); return p.join(':'); }
  function moveBullet(ref, dir) { var L = listOf(ref), k = +parts(ref)[3], n = k + dir; if (n < 0 || n >= L.length) return; structural(function () { var t = L[k]; L[k] = L[n]; L[n] = t; }, withIdx(ref, n)); }
  function addBulletAfter(ref) { var L = listOf(ref); if (L.length >= 20) { toast('That section already has 20 bullets. Remove one to add another.'); return; } var at = +parts(ref)[3] + 1; structural(function () { L.splice(at, 0, PLACE); }, withIdx(ref, at), true); }
  function delBullet(ref) { var L = listOf(ref), k = +parts(ref)[3], nxt = L.length > 1 ? withIdx(ref, Math.max(0, k - 1)) : null; structural(function () { L.splice(k, 1); }, nxt); if (!nxt) { S.sel = null; syncBar(); closeSheet(); } }
  function moveItem(key, i, dir, tmpl) { swapItem(key, i, i + dir, tmpl); }
  function swapItem(key, i, n, tmpl) { var L = S.d[key]; if (n < 0 || n >= L.length) return; structural(function () { var t = L[i]; L[i] = L[n]; L[n] = t; }, tmpl.replace('%', n)); }
  function delItem(key, i) { structural(function () { S.d[key].splice(i, 1); }, null); S.sel = null; syncBar(); closeSheet(); }

  /* ---------- phone: bottom sheet ---------- */
  function openSheet(ref) {
    if (!safeLabel(ref)) return; sheetRef = ref; S.sel = ref; markSel();
    $('sheetLabel').textContent = safeLabel(ref); var ta = $('sheetText'); ta.value = RC.getRef(S.d, ref) || ''; $('edSheet').hidden = false; document.body.classList.add('ed-sheet-open'); $('edChips').classList.add('ed-hint-done'); renderBtns($('sheetBtns'), ref);
    ta.oninput = function () { RC.setRef(S.d, sheetRef, ta.value); touch(false); var el = doc.querySelector('[data-ref="' + sheetRef + '"]'); if (el) el.textContent = ta.value.replace(/\s+/g, ' '); clearTimeout(touch._f); touch._f = setTimeout(fit, 250); };
    var el0 = doc.querySelector('[data-ref="' + ref + '"]');
    if (el0) requestAnimationFrame(function () { var sh = $('edSheet').offsetHeight, top = 16, room = window.innerHeight - sh - top, r = el0.getBoundingClientRect(), pageY = frame.getBoundingClientRect().top + window.scrollY + r.top * S.scale, want = top + Math.max(0, (room - r.height * S.scale) / 2); window.scrollTo({ top: Math.max(0, pageY - want), behavior: 'auto' }); });
  }
  function closeSheet() { $('edSheet').hidden = true; sheetRef = null; document.body.classList.remove('ed-sheet-open'); }
  $('sheetDone').onclick = function () { closeSheet(); S.sel = null; finish(); S.sel = null; markSel(); syncBar(); };

  /* ---------- page choice ---------- */
  var KEPT = 'You picked 2 pages. Everything fit on 1, so we kept it to 1.';
  function updatePrefUi() { var snap = !!S.snap; $('pg1').setAttribute('aria-pressed', String(S.pref === 1 || snap)); $('pg2').setAttribute('aria-pressed', String(S.pref === 2 && !snap)); $('pg2').classList.toggle('ed-seg__btn--snap', snap); $('pg2').title = snap ? KEPT : ''; }
  [$('pg1'), $('pg2')].forEach(function (b) { b.onclick = function () { S.pref = +b.dataset.pref; updatePrefUi(); S.exp = null; render(); if (S.pref === 2 && S.snap) { var msg = KEPT; if (mobile()) { S.hintMsg = msg; sizeFrame(S.frameH); clearTimeout(S._hm); S._hm = setTimeout(function () { S.hintMsg = ''; sizeFrame(S.frameH); }, 6000); } /* a wide screen says it in the Page fit card, once */ } }; });

  /* ---------- the resume check: six checks, lines with a number, the numbers added (resume-check.js). Drawn again at the end of every fit(). ---------- */
  var held = null;      // words put in to type over ("Your phone"): gone again when nobody typed over them
  function takeOut(d, h) {
    if (!h) return false; if (h.ref === 'contact') { var i = d.contact.indexOf(h.text); if (i < 0) return false; d.contact.splice(i, 1); return true; }
    if (RC.getRef(d, h.ref) !== h.text || h.was === h.text) return false; RC.setRef(d, h.ref, h.was); return true;
  }
  function dropHeld() { var h = held; held = null; return takeOut(S.d, h); }
  // a new bullet nobody typed into is our word too, wherever it came back from (Done on a phone, Undo)
  function noPlace(d) { var n = 0; d.experience.concat(d.additional || []).forEach(function (x) { var L = x.bullets || []; for (var i = L.length; i--;) if (L[i] === PLACE) { L.splice(i, 1); n++; } }); return n > 0; }
  // nothing leaves this page with words of ours in it. settle: before a save and before a file is made. ownText: for the draft, while somebody may still be typing over them
  function settle() { var a = dropHeld(), b = noPlace(S.d); if (!a && !b) return; editing = null; closeSheet(); S.sel = null; if (b) pushHist(); render(); }
  function ownText(tidy) { var d = JSON.parse(JSON.stringify(S.d)); takeOut(d, held); noPlace(d); return RC.resumeToText(tidy ? RC.cleanData(d).data : d); }
  // the way to one line: the cursor on a computer, the sheet on a phone. all: its words are marked, so typing replaces them
  function goTo(fix) {
    var ref = fix.ref, over = !ref && doc.querySelector('.over [data-ref], .over[data-ref]'); if (over) ref = over.dataset.ref; if (!ref) return;
    if (fix.hold) { dropHeld(); held = { ref: ref, text: fix.hold, was: ref === 'contact' ? '' : RC.getRef(S.d, ref) || '' }; RC.setRef(S.d, ref, ref === 'contact' ? S.d.contact.concat(fix.hold).join(' | ') : fix.hold); render(); }
    var el = doc.querySelector('[data-ref="' + ref + '"]'); if (!el) return;
    if (mobile()) { openSheet(ref); var ta = $('sheetText'); ta.focus({ preventScroll: true }); if (fix.hold) ta.setSelectionRange(ta.value.length - fix.hold.length, ta.value.length); else if (fix.all) ta.select(); return; }
    var box = el.getBoundingClientRect(), y = frame.getBoundingClientRect().top + box.top * S.scale; if (y < 160 || y > window.innerHeight - 80) window.scrollBy({ top: y - window.innerHeight / 2, behavior: 'auto' });
    frame.focus({ preventScroll: true }); focusRef(ref, !!(fix.all || fix.hold));
    if (fix.hold && ref === 'contact' && el.firstChild) { var g = doc.createRange(), sel = doc.defaultView.getSelection(), n = el.firstChild.length; g.setStart(el.firstChild, n - fix.hold.length); g.setEnd(el.firstChild, n); sel.removeAllRanges(); sel.addRange(g); }
  }
  function doFix(fix) {
    if (fix.kind === 'pages') { $('pg2').click(); touch(false); }
    else if (fix.kind === 'edit') structural(function () { fix.edits.forEach(function (e) { RC.setRef(S.d, e.ref, e.to); }); }, null);
    else goTo(fix);
  }
  function setLine(ref, text) { structural(function () { RC.setRef(S.d, ref, text); }, null); }
  // the green lines are a mark on this page only: never in S.d, which is what is saved and what the PDF and the Word file are made from
  function markAdded() { var on = S.d && RK ? RK.numbers(S.d, S.field).marks : []; doc.querySelectorAll('[data-ref]').forEach(function (e) { if (on.indexOf(e.dataset.ref) >= 0) e.setAttribute('data-added', ''); else if (e.hasAttribute('data-added')) e.removeAttribute('data-added'); }); }
  function put(el, words) { if (el.textContent !== words) el.textContent = words; }
  function showCheck() {
    if (!S.d || !doc) return;
    var r = RK.review(S.d, RC, { pages: S.fill > 0 ? S.pages : 0, limit: S.pref, over: S.over, busy: S.sel }), n = RK.numbers(S.d, S.field), one = r.first; S.review = r; markAdded(); $('cardCheck').parentNode.setAttribute('data-on', '');
    var top = $('ckTop'), fix = $('ckFix'); top.dataset.ok = String(r.ready); put($('ckTitle'), one ? one.label : 'Ready to send'); $('ckTitle').title = one ? one.label : '';
    put($('ckSub'), one ? (one.fix ? '' : one.say) : 'Nothing here needs you.'); $('ckSub').hidden = !!(one && one.fix); fix.hidden = !(one && one.fix); if (one && one.fix) { put(fix, one.fix.say); fix.onclick = function () { doFix(one.fix); }; }
    put($('ckCount'), r.passed + ' of ' + r.total); $('ckCount').dataset.ok = String(r.ready);
    r.items.forEach(function (it, i) { var li = $('ckList').children[i]; put(li, it.label); li.dataset.ok = String(it.ok); });
    var has = n.own + n.green, html = ''; $('ckResults').hidden = !n.lines; put($('ckLines'), has + ' of ' + n.lines + (n.lines === 1 ? ' line' : ' lines'));
    for (var i = 0; i < n.lines; i++) html += '<i' + (i < n.own ? ' class="h"' : i < has ? ' class="n"' : '') + '></i>'; var track = $('ckTrack'); track.classList.toggle('is-many', n.lines > 30);
    if (track.children.length !== n.lines) track.innerHTML = html; else [].forEach.call(track.children, function (e, k) { e.className = k < n.own ? 'h' : k < has ? 'n' : ''; });
    var on = n.added.filter(function (a) { return a.on; }), use = on.length ? on : n.added, k = use.length; $('ckAdded').hidden = !k;
    if (k) { put($('ckAddedT'), on.length ? 'We added ' + k + (k === 1 ? ' number' : ' numbers') + ' for you' : k + (k === 1 ? ' number' : ' numbers') + ' left out'); put($('ckAddedB'), (on.length ? 'Take ' : 'Put ') + (k === 1 ? 'it ' : 'them ') + (on.length ? 'out' : 'back')); put($('ckFrom'), RK.source(use)); $('ckAddedB').onclick = function () { structural(function () { use.forEach(function (a) { RC.setRef(S.d, a.ref, on.length ? a.was : a.line); }); }, null); }; }
    $('ckAsk').hidden = !n.ask.length; asks(n.ask);
  }
  // one row for each number somebody may know. A row is only drawn again when it changed, so what is being typed stays.
  function asks(list) {
    var host = $('ckItems'), keep = {}; list.forEach(function (a) { keep[a.key] = 1; });
    [].slice.call(host.children).forEach(function (e) { if (!keep[e.dataset.key]) { light(''); e.remove(); } });
    list.forEach(function (a, at) {
      var box = host.querySelector('[data-key="' + a.key + '"]'); if (!box) { box = document.createElement('div'); box.className = 'ck-it'; box.dataset.key = a.key; host.insertBefore(box, host.children[at] || null); }
      box._a = a; if (box.dataset.n === a.n) return;
      var focus = box.contains(document.activeElement), id = 'ckN' + a.key; box.dataset.n = a.n;
      box.innerHTML = '<p>' + esc(a.short) + '</p>' + (a.n ? '<div class="ck-in"><span class="ck-ok">Added: about ' + esc(a.n + ' ' + a.unit) + '</span><button type="button" class="ck-btn" aria-label="Undo: ' + esc(a.short) + '">Undo</button></div>'
        : '<form class="ck-in" novalidate><label for="' + id + '">About</label><input id="' + id + '" inputmode="numeric" maxlength="7" autocomplete="off" aria-describedby="' + id + 'u"><span id="' + id + 'u" role="status">' + esc(a.unit) + '</span><button class="ck-btn" aria-label="Add: ' + esc(a.short) + '">Add</button></form>');
      var form = box.querySelector('form'), input = box.querySelector('input');
      if (!form) box.querySelector('button').onclick = function () { setLine(box._a.ref, box._a.line); };
      else {
        var say = box.querySelector('[role=status]'), wrong = function (on) { put(say, on ? 'Whole number' : a.unit); input.setAttribute('aria-invalid', String(on)); };
        form.onsubmit = function (e) { e.preventDefault(); if (!input.value.trim()) { input.focus(); return; } var v = RK.number(input.value); if (!v) { wrong(true); input.focus(); return; } light(''); setLine(box._a.ref, box._a.with.replace('{n}', v)); };
        input.oninput = function () { wrong(false); }; input.onfocus = function () { light(box._a.ref); }; input.onblur = function () { light(''); };
      }
      if (focus) (input || box.querySelector('button')).focus({ preventScroll: true });
    });
  }
  function light(ref) { if (!doc) return; doc.querySelectorAll('[data-look]').forEach(function (e) { e.removeAttribute('data-look'); }); var el = ref && doc.querySelector('[data-ref="' + ref + '"]'); if (el) el.setAttribute('data-look', ''); }

  /* ---------- save ---------- */
  var going = null, CHANGED = 'This resume was also changed in another tab. Your words are still here. Save again to keep yours.';
  function save() { return going || (going = saveNow().finally(function () { going = null; })); }
  // true only when the words are on the server: after a refused save nobody may save again by itself, that would write over the other tab
  async function saveNow() {
    if (S.demo) { toast('Demo mode: nothing is saved.'); return false; }
    if (!S.sb || !S.session || !S.id) { toast('Sign in to save.', 'err'); return false; }
    if (S.saving) return false; settle(); S.saving = true; var good = false; setState('dirty', 'Saving...'); $('btnSave').disabled = true;
    S.d = RC.cleanData(S.d).data; var text = RC.resumeToText(S.d), pref = S.pref;
    try {
      // saved in another tab since it was opened here: say so once, and write over it only when Save is pressed again
      var now = await S.sb.from('resumes').select('tailored_resume_text').eq('id', S.id).eq('user_id', S.session.user.id).maybeSingle(); if (now.error || !now.data) throw now.error || new Error('not saved');
      if (now.data.tailored_resume_text !== S.base && now.data.tailored_resume_text !== text) { S.base = now.data.tailored_resume_text; S.clash = Date.now(); throw new Error('changed'); }
      var q = await S.sb.from('resumes').update({ tailored_resume_text: text, page_pref: pref }).eq('id', S.id).eq('user_id', S.session.user.id).select('id');
      if (q.error || !q.data || !q.data.length) throw q.error || new Error('not saved');
      S.base = text; S.clash = 0; good = true;
      try { window.ATSResumePictures.say(S.session.user.id, S.id, window.ATSSavedResumes.stampOf({ tailored_resume_text: text, page_pref: pref })); } catch (x) {}      // another tab that shows this resume does not start with its old page
      if (ownText(true) !== text || S.pref !== pref) setState('dirty', 'Unsaved');      // typed on while it was saving: those words are not saved yet
      else { clean_(); setState('saved', 'Saved'); toast('Saved.'); }
      if (window.parent !== window) window.parent.postMessage({ ats: 'resume-saved', id: S.id }, location.origin);
    } catch (e) {
      var kept = keepDraft(); setState('err', 'Not saved');
      toast(e && e.message === 'changed' ? CHANGED : kept ? 'Could not save. Your edits are kept in this browser.' : whoIsIn() !== S.session.user.id ? 'Could not save, because you are signed out. Your edits are only on this page. Sign in again in another tab, then press Save.' : 'Could not save. Your edits are only on this page, so keep it open and try again.', 'err');
    }
    S.saving = false; $('btnSave').disabled = false; return good;
  }
  function clean_() { S.dirty = false; clearTimeout(saveTimer); try { localStorage.removeItem('atshack_edit_draft_' + S.id); } catch (e) {} }      // and no late draft: it would come back over newer words
  $('btnSave').onclick = save;
  // inside the dashboard (assets/dash-view.js): it asks before it leaves unsaved words behind
  // asked: when its question was put. A save refused since then was refused behind the question: this press says so first, it does not write over the other tab.
  window.ATSEditor = { dirty: function () { return !!(S.dirty && !S.demo); }, save: async function (asked) { if (S.clash > asked) { S.clash = 0; toast(CHANGED, 'err'); return false; } var before = going, good = await save(); if (!good) S.clash = 0; if (before && good && S.dirty) await save(); return !S.dirty; }, forget: clean_ };

  /* ---------- downloads (the export webhook builds the real PDF and Word file from the same template) ---------- */
  function b64blob(b64, type) { var bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: type }); }
  async function exportFiles() {
    settle();
    var key = JSON.stringify([S.d, S.pref]); if (S.exp && S.exp.key === key) return S.exp.res;
    S.d = RC.cleanData(S.d).data; key = JSON.stringify([S.d, S.pref]);
    var headers = { 'Content-Type': 'application/json' }; if (S.session) headers.Authorization = 'Bearer ' + S.session.access_token;
    var resp = await fetch(CFG.exportUrl, { method: 'POST', headers: headers, body: JSON.stringify({ resume_text: RC.resumeToText(S.d), resume_json: S.d, page_pref: S.pref }) });
    var j = await resp.json().catch(function () { return {}; });
    if (!resp.ok || !j.ok) { var e = new Error(j.error || 'Download failed'); e.code = j.error_code; throw e; }
    S.exp = { key: key, res: j }; return j;
  }
  async function download(kind) {
    if (S.exporting) return;
    if (!S.session && !CFG.allowAnon) { toast('Sign in to download.', 'err'); return; }
    S.exporting = true; var btn = $(kind === 'pdf' ? 'btnPdf' : 'btnWord'), old = btn.textContent; $('btnPdf').disabled = $('btnWord').disabled = true; btn.textContent = 'Preparing...';
    try {
      var j = await exportFiles(), ext = kind === 'pdf' ? 'pdf' : 'docx', name = window.ATSFileNames ? ATSFileNames.fromName(S.d.name).resume[ext] : 'Resume.' + ext;
      var blob = kind === 'pdf' ? b64blob(j.resume_pdf_base64, 'application/pdf') : b64blob(j.resume_docx_base64, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
      window.ATSAnalytics?.track('download', { tool: 'tailor', source: 'dashboard_editor', file_extension: kind === 'pdf' ? 'pdf' : 'docx' });
      var note = j.pages === S.pages ? '' : ' (the real file is ' + j.pages + ' page' + (j.pages === 1 ? '' : 's') + ', the preview showed ' + S.pages + ')';
      toast((kind === 'pdf' ? 'PDF' : 'Word file') + ' ready: ' + j.pages + ' page' + (j.pages === 1 ? '' : 's') + note + '.');
      (j.edit_fixes || []).forEach(addFix);
    } catch (e) {
      var friendlyError = await friendlyReady;
      toast(e?.code === 'login_required' ? 'Sign in again to download.' : friendlyError(e, 'download'), 'err');
    }
    btn.textContent = old; $('btnPdf').disabled = $('btnWord').disabled = false; S.exporting = false;
  }
  $('btnPdf').onclick = function () { download('pdf'); }; $('btnWord').onclick = function () { download('word'); };

  window.__editor = { S: S, RC: RC, get doc() { return doc; }, fit: fit, render: render };
  boot();
})();
