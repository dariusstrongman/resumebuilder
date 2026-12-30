/* account-menu.js (12-11): the signed-in Account menu in the top bar, on EVERY page (shared menu bar + the v3 inline nav).
   Desktop: the "Account" link (#navAuthLink) opens a small menu: Dashboard, Settings, Sign out (#logoutBtnNav).
   Phone menu: under "Account" (.pm__signin) it adds Settings and Sign out (#logoutBtnNavPhone).
   Sign out = the same Supabase auth.signOut() the dashboard uses, then home. Signed out visitors see nothing new.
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
      '.acct::after{content:"";position:absolute;top:100%;right:0;width:200px;height:10px}' +
      '.pm__acct{grid-column:1/-1;display:flex;gap:8px}' +
      '.pm__acct a,.pm__acct button{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:44px;border-radius:10px;border:1.5px solid var(--line-2,#D5DCE7);' +
      'background:#fff;color:var(--ink,#141A2C)!important;font:600 15px/1 var(--f-text,"Figtree",system-ui,sans-serif);text-decoration:none!important;cursor:pointer}';
    document.head.appendChild(s);
  }
  function load(src) {
    return new Promise(function (ok, bad) {
      var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = bad; document.head.appendChild(s);
    });
  }
  async function signOut(e) {
    if (e) e.preventDefault();
    if (signingOut) return;
    if (window.ATSDashView && ATSDashView.hold && ATSDashView.hold(function () { signOut(); })) return;      // unsaved words in the editor: signed out, they could not be saved any more
    signingOut = true;
    try {
      var sb = window.__atsSb || window.__sb;
      if (!sb) {
        if (!window.SUPABASE_URL) await load('/auth-config.js');
        if (!(window.supabase && window.supabase.createClient)) await load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
        sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY);
      }
      var result = await sb.auth.signOut();
      if (result && result.error) throw result.error;
    } catch (err) {
      try { localStorage.removeItem(KEY); } catch (e2) {}
    }
    try { localStorage.removeItem('atsPlan'); } catch (e3) {}
    // a shared computer: resumes, drafts and results this tab still holds go with the sign-out
    try { Object.keys(sessionStorage).forEach(function (k) { if (/^(atshack[:-]|resumegoPromo|ats:keep:|atsJobsUnsaved$|atsAddJob$)/.test(k)) sessionStorage.removeItem(k); }); } catch (e4) {}
    try { Object.keys(localStorage).forEach(function (k) { if (/^atshack_edit_draft_/.test(k)) localStorage.removeItem(k); }); } catch (e5) {}      // whole resumes: the editor's unsaved words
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
    menu.innerHTML = '<a class="acct__item" href="/account.html">Dashboard</a>' +
      '<a class="acct__item" href="/account.html#api">API</a>' +
      '<a class="acct__item" href="/account.html#settings">Settings</a>' +
      '<button type="button" class="acct__item acct__item--out" id="logoutBtnNav">Sign out</button>';
    wrap.appendChild(menu);
    // Same feel as the other top menus: a mouse opens it by hovering, and pressing "Account" goes to the account page.
    // Touch and keyboard have no hover, so there the press opens the menu.
    var timer, mouse = false;
    function show() { clearTimeout(timer); menu.hidden = false; link.setAttribute('aria-expanded', 'true'); }
    wrap.addEventListener('pointerenter', function (e) { mouse = e.pointerType === 'mouse'; if (mouse && link.getAttribute('data-auth') === 'in') show(); });
    wrap.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') timer = setTimeout(function () { close(menu, link); }, 160); });
    link.setAttribute('aria-haspopup', 'true'); link.setAttribute('aria-expanded', 'false'); link.setAttribute('aria-controls', 'acctMenu');
    link.addEventListener('click', function (e) {
      if (link.getAttribute('data-auth') !== 'in') return;   // signed out: plain Sign in link
      if (mouse && e.detail > 0) { link.href = '/account.html'; return; }
      e.preventDefault();
      var open = menu.hidden; menu.hidden = !open; link.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) { var f = menu.querySelector('.acct__item'); if (f) f.focus(); }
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
