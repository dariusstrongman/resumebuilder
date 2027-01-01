/* account-menu.js (12-11): the signed-in Account menu in the top bar, on EVERY page (shared menu bar + the v3 inline nav).
   Desktop: the "Account" link (#navAuthLink) opens a small menu: Dashboard, Settings, Sign out (#logoutBtnNav).
   Phone menu: under "Account" (.pm__signin) it adds Settings and Sign out (#logoutBtnNavPhone).
   Sign out = the same Supabase auth.signOut() the dashboard uses, then home. Signed out visitors see nothing new.
   Words that are not saved are never dropped without a word: job changes get one more try, and what is left is asked about once, before the sign-out.
   Pages: <script src="/assets/account-menu.js" defer></script> after the nav (added to every page by script);
   menubar.js calls window.ATSAccountMenu.init() after it injects the bar. Idempotent. */
(function () {
  if (window.ATSAccountMenu) { window.ATSAccountMenu.init(); return; }
  var KEY = 'sb-jjiizicwjldusuteffnb-auth-token';
  var desktopEvents = new WeakMap();
  var signingOut = false;
  function signedIn() {
    if (window.__atsAuthUser !== undefined) return !!window.__atsAuthUser;
    try {
      var p = JSON.parse(localStorage.getItem(KEY) || 'null');
      return !!(p && (p.access_token || (p.currentSession && p.currentSession.access_token)));
    } catch (e) { return false; }
  }
  function css() {
    if (document.getElementById('acctMenuCss')) return;
    var s = document.createElement('style');
    s.id = 'acctMenuCss';
    s.textContent =
      '.acct{position:relative;display:inline-flex}' +
      '.acct__menu{position:absolute;top:calc(100% + 8px);right:0;z-index:60;min-width:200px;padding:6px;background:#fff;border:1px solid var(--line,#E3E7F0);' +
      'border-radius:12px;box-shadow:0 18px 40px -18px rgba(11,31,58,.45);display:flex;flex-direction:column}' +
      '.acct__menu[hidden]{display:none}' +
      '.acct__item{display:flex;align-items:center;min-height:44px;padding:0 14px;border:0;border-radius:8px;background:transparent;color:var(--ink,#141A2C)!important;' +
      'font:600 15px/1 var(--f-text,"Figtree",system-ui,sans-serif);text-decoration:none!important;text-align:left;cursor:pointer;width:100%}' +
      '.acct__item:hover,.acct__item:focus-visible{background:var(--tint,#EEF1F8);outline:none}' +
      '.acct__item--out{border-top:1px solid var(--line,#E3E7F0);border-radius:0 0 8px 8px;margin-top:4px;color:var(--ink-2,#4A546B)!important}' +
      '.acct__who{margin:0 0 6px;padding:8px 14px 12px;border-bottom:1px solid var(--line,#E3E7F0);width:236px;box-sizing:border-box;overflow-wrap:anywhere;font:400 14px/1.4 var(--f-text,"Figtree",system-ui,sans-serif);color:var(--ink-2,#4A546B)}.acct__who b,.acct__who span{display:block}.acct__who b{color:var(--ink,#141A2C);font-size:16px}.acct__who[hidden],.acct__who [hidden]{display:none}' +
      '.acct::after{content:"";position:absolute;top:100%;right:0;width:200px;height:10px}' +
      '.pm__acct{grid-column:1/-1;display:flex;gap:8px}' +
      '.pm__acct a,.pm__acct button{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:44px;border-radius:10px;border:1.5px solid var(--line-2,#D5DCE7);' +
      'background:#fff;color:var(--ink,#141A2C)!important;font:600 15px/1 var(--f-text,"Figtree",system-ui,sans-serif);text-decoration:none!important;cursor:pointer}' +
      '.acct-ask{box-sizing:border-box;width:min(440px,calc(100vw - 32px));margin:auto;padding:24px;border:0;border-radius:var(--r-lg,16px);background:#fff;color:var(--ink,#141A2C);box-shadow:0 24px 70px rgba(11,31,58,.3);text-align:left}' +
      '.acct-ask::backdrop{background:rgba(11,31,58,.55)}' +
      '.acct-ask h2{margin:0;color:var(--ink,#141A2C);font:600 23px/1.25 var(--f-disp,Newsreader,Georgia,serif)}' +
      '.acct-ask p{margin:8px 0 22px;color:var(--ink-2,#4A546B);font:400 16px/1.5 var(--f-text,"Figtree",system-ui,sans-serif)}' +
      '.acct-ask div{display:flex;justify-content:flex-end;gap:10px}' +
      '.acct-ask button{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border:1.5px solid var(--line-2,#D5DCE7);border-radius:10px;background:#fff;color:var(--ink,#141A2C);font:700 14.5px/1.2 var(--f-text,"Figtree",system-ui,sans-serif);cursor:pointer}' +
      '.acct-ask button:hover{border-color:var(--field,#0B1F3A)}.acct-ask button:focus-visible{outline:3px solid #4C7DF0;outline-offset:2px}' +
      '.acct-ask .acct-ask__out,.acct-ask .acct-ask__out:hover{border-color:var(--bad,#9B3A26);background:var(--bad,#9B3A26);color:#fff}';
    document.head.appendChild(s);
  }
  function load(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    });
  }
  function read(box, k) { try { return JSON.parse(box.getItem(k) || 'null'); } catch (e) { return null; } }
  // What signing out would delete, in words; '' when there is nothing. open: the resume in the dashboard's editor, which asks by itself when it is the only thing.
  function unsaved(jobs, open) {
    var me = read(localStorage, KEY), what = [], resume = false; me = me && (me.currentSession || me); me = me && me.user && me.user.id;
    function mine(d) { return d && !(d.user && me && d.user !== me); }
    try { resume = Object.keys(localStorage).some(function (k) { if (!/^atshack_edit_draft_/.test(k) || open && k === 'atshack_edit_draft_' + open) return false; var d = read(localStorage, k); return !d || !!d.text; }); } catch (e) {}
    var left = read(sessionStorage, 'atsJobsUnsaved'), add = read(sessionStorage, 'atsAddJob');
    var job = !!(jobs && jobs.unsaved()) || !!(mine(left) && left.jobs && Object.keys(left.jobs).length), half = !!(mine(add) && [add.text, add.title, add.company].some(function (v) { return String(v || '').trim(); }));
    if (open && (resume || job || half)) resume = true;
    if (resume) what.push('resume edits'); if (job) what.push('job changes');
    if (!what.length) return half ? 'You have a half-added job in this browser. Signing out deletes it.' : '';
    return 'You have unsaved ' + what.join(half ? ', ' : ' and ') + (half ? ' and a half-added job' : '') + ' in this browser. Signing out deletes them.';
  }
  // the one question: true = sign out. Esc and a press beside it mean Stay.
  function ask(words, by) {
    css();
    return new Promise(function (done) {
      var d = document.createElement('dialog'), h = document.createElement('h2'), p = document.createElement('p'), acts = document.createElement('div'), stay = document.createElement('button'), go = document.createElement('button');
      d.className = 'acct-ask'; h.id = 'acctAskTitle'; p.id = 'acctAskWords'; d.setAttribute('aria-labelledby', h.id); d.setAttribute('aria-describedby', p.id);
      h.textContent = 'Sign out?'; p.textContent = words; stay.type = go.type = 'button'; stay.textContent = 'Stay'; go.textContent = 'Sign out'; go.className = 'acct-ask__out';
      acts.append(stay, go); d.append(h, p, acts); document.body.append(d);
      stay.onclick = function () { d.close(); }; go.onclick = function () { d.close('out'); };
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      d.addEventListener('close', function () {
        var out = d.returnValue === 'out'; d.remove();
        if (!out) { var to = [by, document.getElementById('navAuthLink')].filter(function (b) { return b && b.getClientRects().length; })[0]; if (to) to.focus({ preventScroll: true }); }      // the menu closed meanwhile: back to its button
        done(out);
      });
      d.showModal(); stay.focus();
    });
  }
  async function signOut(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (signingOut) return;
    signingOut = true;
    var by = e && e.currentTarget, jobs = window.ATSJobsPage && ATSJobsPage.leaving, view = window.ATSDashView, open = function () { return view && view.editing ? view.editing() : ''; };
    try {
      if (jobs && jobs.unsaved()) { var was = by && by.textContent; if (by) by.textContent = 'Saving'; try { await jobs.settle(); } finally { if (by) by.textContent = was; } }
      var words = unsaved(jobs, open());
      if (!words && view && view.hold && view.hold(function () { signOut(); })) { signingOut = false; return; }      // only the open editor has unsaved words: it offers to save them
      if (words && !(await ask(words, by))) { signingOut = false; return; }
      if (jobs) jobs.quit(); if (open()) view.forget();      // from here on nothing of it is written down again
    } catch (e0) { signingOut = false; throw e0; }
    try {
      var sb = window.__atsSb || window.__sb;
      if (!sb) {
        if (!window.SUPABASE_URL) await load('/auth-config.js');
        if (!(window.supabase && window.supabase.createClient)) await load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
        sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
      }
      var result = await Promise.race([sb.auth.signOut(), new Promise(function (_, no) { setTimeout(function () { no(new Error('timeout')); }, 5000); })]);      // no answer: the sign-in in this browser goes all the same
      if (result && result.error) throw result.error;
    } catch (err) {
      try { localStorage.removeItem(KEY); } catch (e2) {}
    }
    try { localStorage.removeItem('atsPlan'); localStorage.removeItem('atsMe'); localStorage.removeItem('atsAutopilot'); localStorage.removeItem('atsTabNums'); localStorage.removeItem('atshack:went'); localStorage.removeItem('atshack:cheered'); } catch (e3) {}
    // a shared computer: resumes, drafts and results this tab still holds go with the sign-out
    try { Object.keys(sessionStorage).forEach(function (k) { if (/^(atshack[:-]|resumegoPromo|ats:keep:|atsJobsUnsaved$|atsAddJob$)/.test(k)) sessionStorage.removeItem(k); }); } catch (e4) {}
    try { Object.keys(localStorage).forEach(function (k) { if (/^atshack_edit_draft_/.test(k)) localStorage.removeItem(k); }); } catch (e5) {}      // whole resumes: the editor's unsaved words
    try { if (window.ATSPicturesGone) await ATSPicturesGone(); } catch (e6) {}      // the remembered first pages (assets/resume-pictures.js)
    window.location.href = '/';
  }
  function close(menu, link) { if (menu && !menu.hidden) { menu.hidden = true; link.setAttribute('aria-expanded', 'false'); } }
  function buildDesktop(link) {
    if (link.getAttribute('data-acct') === '1') return;
    link.setAttribute('data-acct', '1');
    var wrap = document.createElement('span'); wrap.className = 'acct';
    var events = new AbortController();
    desktopEvents.set(wrap, events);
    var options = { signal: events.signal };
    link.parentNode.insertBefore(wrap, link); wrap.appendChild(link);
    var menu = document.createElement('div');
    menu.className = 'acct__menu'; menu.id = 'acctMenu'; menu.hidden = true;
    var inside = /^\/account(\.html)?$/.test(location.pathname);
    menu.innerHTML = inside ? '<p class="acct__who" hidden><b></b><span></span></p><a class="acct__item" href="#answers" data-can="answers" hidden>My answers<span class="acct__n" hidden></span></a><a class="acct__item" href="#plan">Plan and billing</a><a class="acct__item" href="#search" data-can="search" hidden>Job search</a><a class="acct__item" href="#settings">Settings</a><a class="acct__item" href="#api">API</a><a class="acct__item" href="/help.html">Help</a>' +
      '<a class="acct__item" href="/">Back to atshack.com</a>' +
      '<button type="button" class="acct__item acct__item--out" id="logoutBtnNav">Sign out</button>' : '<a class="acct__item" href="/account.html">Dashboard</a>' +
      '<a class="acct__item" href="/account.html#api">API</a>' +
      '<a class="acct__item" href="/account.html#settings">Settings</a>' +
      '<button type="button" class="acct__item acct__item--out" id="logoutBtnNav">Sign out</button>';
    wrap.appendChild(menu);
    // in the dashboard: who is signed in and what is left of the plan, as soon as the account is read (account.html: ATSMe, __atsPlan), and only what this person can open (ATSDash.can)
    function left() {
      var said = (document.getElementById('planTag') || { dataset: {} }).dataset.say; if (said) return said.split('\n');      // assets/plan-page.js says it in the same words as the plan's own page
      var p = window.__atsPlan; if (!p) return []; if (p.late) return ['Pro is paused'].concat(p.packCredits ? pack(p.packCredits) : []);
      return p.pro ? [p.proLeft + ' of 50 resumes left'].concat(p.packCredits ? p.packCredits + ' more in your 10-pack' : []) : p.packCredits ? [pack(p.packCredits)] : ['No plan'];
    }
    function pack(n) { return n + (n === 1 ? ' resume left' : ' resumes left'); }
    function who() {
      var p = menu.querySelector('.acct__who'), me = window.ATSMe, lines = left(), s = p.lastChild; if (!me) return;
      p.firstChild.textContent = me.name || me.email; p.title = me.email; s.replaceChildren(); lines.forEach(function (t, i) { if (i) s.append(document.createElement('br')); s.append(t); }); s.hidden = !lines.length; p.hidden = false;
    }
    function can() {
      var d = window.ATSDash; if (!d) return; menu.querySelectorAll('[data-can]').forEach(function (a) { a.hidden = !d.can(a.getAttribute('data-can')); });
      var n = d.missing(), c = menu.querySelector('.acct__n'); c.hidden = !(n > 0); c.textContent = n > 0 ? n : ''; c.parentNode.setAttribute('aria-label', 'My answers' + (n > 0 ? ', ' + n + ' missing' : ''));
    }
    if (inside) { who(); can(); document.addEventListener('atshack:me', who, options); document.addEventListener('atshack:plan', who, options); document.addEventListener('atshack:can', can, options); }
    function opened() { if (inside) { can(); document.dispatchEvent(new CustomEvent('atshack:menu')); } }
    // Same feel as the other top menus: a mouse opens it by hovering, and pressing "Account" goes to the dashboard.
    // Inside the dashboard there is nowhere to go: there a press opens and closes it, the mouse alone does nothing (the approved page, 12-31).
    // Touch and keyboard have no hover, so there the press opens the menu.
    var timer, mouse = false, hovered = false;
    function show() { if (menu.hidden) { hovered = true; opened(); } clearTimeout(timer); menu.hidden = false; link.setAttribute('aria-expanded', 'true'); }
    wrap.addEventListener('pointerenter', function (e) { mouse = e.pointerType === 'mouse'; if (mouse && !inside && link.getAttribute('data-auth') === 'in') show(); });
    wrap.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !inside) timer = setTimeout(function () { close(menu, link); }, 160); });
    link.setAttribute('aria-haspopup', 'true'); link.setAttribute('aria-expanded', 'false'); link.setAttribute('aria-controls', 'acctMenu');
    link.addEventListener('click', function (e) {
      if (link.getAttribute('data-auth') !== 'in') return;   // signed out: plain Sign in link
      var byMouse = mouse && e.detail > 0, first = hovered; if (byMouse && (!inside || e.ctrlKey || e.metaKey || e.shiftKey)) { link.href = '/account.html'; return; }
      e.preventDefault(); hovered = false; if (byMouse && first && !menu.hidden) return;
      var open = menu.hidden; menu.hidden = !open; link.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) opened();
      if (open && !byMouse) { var f = menu.querySelector('.acct__item:not([hidden])'); if (f) f.focus(); }
    }, options);
    menu.querySelectorAll('a.acct__item').forEach(function (a) { a.addEventListener('click', function () { close(menu, link); }); });
    menu.querySelector('#logoutBtnNav').addEventListener('click', signOut);
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(menu, link); }, options);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { close(menu, link); link.focus(); } }, options);
    wrap.addEventListener('focusout', function (e) { if (!wrap.contains(e.relatedTarget)) close(menu, link); });
  }
  function buildPhone(a) {
    if (a.getAttribute('data-acct') === '1') return;
    a.setAttribute('data-acct', '1');
    var row = document.createElement('div'); row.className = 'pm__acct';
    row.innerHTML = '<a href="/account.html#settings">Settings</a><button type="button" id="logoutBtnNavPhone">Sign out</button>';
    a.parentNode.appendChild(row);
    row.querySelector('button').addEventListener('click', signOut);
    row.querySelector('a').addEventListener('click', function () {
      var m = a.closest('details'); if (m) m.open = false;
    });
  }
  function teardown() {
    document.querySelectorAll('.pm__acct').forEach(function (r) { r.remove(); });
    document.querySelectorAll('.acct').forEach(function (w) {
      var events = desktopEvents.get(w); if (events) events.abort();
      var l = w.querySelector('#navAuthLink'); if (l) { l.removeAttribute('data-acct'); l.removeAttribute('aria-haspopup'); l.removeAttribute('aria-expanded'); l.removeAttribute('aria-controls'); w.parentNode.insertBefore(l, w); }
      w.remove();
    });
    document.querySelectorAll('.pm__signin[data-acct]').forEach(function (a) { a.removeAttribute('data-acct'); });
  }
  function init() {
    if (!signedIn()) return;
    css();
    var link = document.getElementById('navAuthLink');
    if (link) buildDesktop(link);
    document.querySelectorAll('.pm__signin').forEach(buildPhone);
  }
  window.ATSAccountMenu = { init: init, signOut: signOut };
  // SIGNOUT_IN_MENU: confirmed auth takes precedence over the cached session.
  document.addEventListener('resumego:auth-ready', function (e) {
    window.__atsAuthUser = e.detail && e.detail.user || null;
    if (window.__atsAuthUser) init(); else teardown();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
