/* menubar.js (12-11): wires the shared menu bar (the v3 site nav). Pages carry the bar in their HTML, stamped from
   /assets/menubar.html by _tools/atshack_menubar_stamp.py; an unstamped <div id="atsMenubarMount"> still gets it fetched. Wired exactly as the v3 pages do:
   scroll shadow, mega menus (click, Esc, outside, focus-out), phone menu, Sign in -> Account for a signed-in visitor.
   Page needs: <link rel="stylesheet" href="/assets/menubar.css">, <div id="atsMenubarMount"></div> first in <body>, <script src="/assets/menubar.js" defer></script>.
   Optional data-auth="in|out" on the mount forces the state. */
(function () {
  var mount = document.getElementById('atsMenubarMount');
  if (!mount && !document.querySelector('.nav2')) return;
  function localIn() {
    if (window.__atsAuthUser !== undefined) return !!window.__atsAuthUser;
    var f = mount && mount.getAttribute('data-auth');
    if (f === 'in') return true;
    if (f === 'out') return false;
    try {
      var r = localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token');
      if (!r) return false;
      var p = JSON.parse(r);
      return !!(p && (p.access_token || (p.currentSession && p.currentSession.access_token)));
    } catch (e) { return false; }
  }
  function wire() {
    var h = document.querySelector('.nav2');
    if (!h) return;
    // signed-in swap: desktop link + phone link
    var links = [document.getElementById('navAuthLink'), h.querySelector('.pm__signin')].filter(Boolean);
    function swap(i) {
      links.forEach(function (a) {
        if (i) { a.textContent = 'Account'; a.href = '/account.html'; a.setAttribute('data-auth', 'in'); }
        else if (a.getAttribute('data-auth') === 'in') { a.textContent = 'Sign in'; a.href = '/login.html'; a.removeAttribute('data-auth'); }
      });
    }
    swap(localIn());
    document.addEventListener('resumego:auth-ready', function (e) {
      window.__atsAuthUser = e.detail && e.detail.user || null;
      swap(!!window.__atsAuthUser);
    });
    // 12-11 Tailor button by plan, on every page with this bar: Pro = "Tailor a resume" (no price, while Pro
    // tailorings are left), pack holder = uses left, everyone else = $1. The dashboard sends its exact numbers
    // (atshack:plan); other signed-in pages read the same two rows (subscriptions, resumego_packs) themselves.
    var ctas = [h.querySelector('.nav2__cta'), h.querySelector('.pm .btn--main')].filter(Boolean);
    function setCta(p) {
      if (!p) return;
      try {  // remembered for the pre-paint script in menubar.html, so the next page shows the right button from frame 1
        var tk = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null');
        var uu = tk && (tk.user || (tk.currentSession && tk.currentSession.user));
        if (uu) localStorage.setItem('atsPlan', JSON.stringify({ uid: uu.id, pro: !!p.pro, proLeft: p.proLeft, packCredits: p.packCredits || 0 }));
      } catch (e) {}
      var long = 'Tailor my resume', short = 'Tailor', kind = 'pay';  // 12-13 Darius: the bar button says Tailor my resume and opens /tailor/
      if (p.pro && p.proLeft !== 0) { long = 'Tailor a resume'; short = 'Tailor'; kind = 'pro'; }
      else if (p.packCredits > 0) { long = 'Tailor \u00b7 ' + p.packCredits + ' use' + (p.packCredits === 1 ? '' : 's') + ' left'; short = 'Tailor \u00b7 ' + p.packCredits + ' left'; kind = 'pack'; }
      ctas.forEach(function (b) {
        b.setAttribute('data-plan', kind);
        var l = b.querySelector('.long'), s = b.querySelector('.short');
        if (l) { l.textContent = long; if (s) s.textContent = short; }
        else b.textContent = long;
      });
    }
    document.addEventListener('atshack:plan', function (e) { setCta(e.detail); });
    if (window.__atsPlan) setCta(window.__atsPlan);
    else if (localIn() && window.SUPABASE_URL && window.SUPABASE_PUBLISHABLE_KEY) {
      try {
        var tok = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token'));
        var at = tok.access_token || (tok.currentSession && tok.currentSession.access_token);
        var u = tok.user || (tok.currentSession && tok.currentSession.user) || {};
        var hd = { apikey: window.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + at };
        var base = window.SUPABASE_URL + '/rest/v1/';
        Promise.all([
          fetch(base + 'subscriptions?select=plan&status=eq.active&user_id=eq.' + encodeURIComponent(u.id), { headers: hd }).then(function (r) { return r.ok ? r.json() : []; }),
          fetch(base + 'resumego_packs?select=uses_remaining&uses_remaining=gt.0&user_id=eq.' + encodeURIComponent(u.id), { headers: hd }).then(function (r) { return r.ok ? r.json() : []; })
        ]).then(function (x) {
          if (window.__atsPlan) return;  // the dashboard's own numbers win
          var pro = x[0].some(function (r) { return r.plan === 'pro_monthly' || r.plan === 'pro_yearly'; });
          var packCredits = x[1].reduce(function (n, r) { return n + (r.uses_remaining || 0); }, 0);
          document.dispatchEvent(new CustomEvent('atshack:plan', { detail: { pro: pro, proLeft: null, packCredits: packCredits } }));
        }).catch(function () {});
      } catch (e) {}
    }
    // scroll state
    h.setAttribute('data-live', '');
    // on past 24px, off under 4px: the gap is wider than the bar's 13px shrink, so the shrink can't flip it back (12-13 jitter loop)
    function s() { var y = window.scrollY, o = h.hasAttribute('data-scrolled'); if (!o && y > 24) h.setAttribute('data-scrolled', ''); else if (o && y < 4) h.removeAttribute('data-scrolled'); }
    s(); addEventListener('scroll', s, { passive: true });
    // mega menus + phone menu (v3 behavior)
    var its = [].slice.call(h.querySelectorAll('.has-mega'));
    function shut(i) { i.classList.remove('open'); i.querySelector('.nav2__trig').setAttribute('aria-expanded', 'false'); }
    function close(x) { its.forEach(function (i) { if (i !== x) shut(i); }); }
    its.forEach(function (i) {
      var b = i.querySelector('.nav2__trig');
      b.addEventListener('click', function () { var o = !i.classList.contains('open'); close(i); i.classList.toggle('open', o); b.setAttribute('aria-expanded', o ? 'true' : 'false'); });
      i.addEventListener('mouseleave', function () { if (i.classList.contains('open') && !i.contains(document.activeElement)) shut(i); });
      i.addEventListener('focusout', function (e) { if (!i.contains(e.relatedTarget)) shut(i); });
    });
    var m = h.querySelector('.nav__menu');
    document.addEventListener('click', function (e) { if (!h.contains(e.target)) { close(null); if (m && m.open) m.open = false; } });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var o = its.filter(function (i) { return i.classList.contains('open'); })[0];
      if (o) { close(null); o.querySelector('.nav2__trig').focus(); }
      else if (m && m.open) { m.open = false; m.querySelector('summary').focus(); }
    });
    if (m) m.addEventListener('toggle', function () { document.documentElement.classList.toggle('pm-open', m.open); });
  }
  // 12-11: signed-in Account menu (Dashboard / Settings / Sign out), shared with the v3 pages: assets/account-menu.js
  function acct() {
    if (window.ATSAccountMenu) { window.ATSAccountMenu.init(); return; }
    if (document.querySelector('script[src="/assets/account-menu.js"]')) return;
    var s = document.createElement('script'); s.src = '/assets/account-menu.js'; s.defer = true; document.head.appendChild(s);
  }
  // One slow or dropped request must not leave the page with no menu bar: retry up to 3 times.
  var injected = false;
  // 12-11: pages carry the bar in their HTML (stamped by _tools/atshack_menubar_stamp.py), so it paints with the page;
  // this script only wires it. The fetch below is the fallback for a page that was not stamped.
  if (!document.getElementById('atsMenubarMount') || document.querySelector('.nav2')) {
    injected = true; wire(); acct(); return;
  }
  function load(n) {
    fetch('/assets/menubar.html', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function (h) { mount.outerHTML = h; injected = true; wire(); acct(); })
      .catch(function () { if (!injected && n < 3) setTimeout(function () { load(n + 1); }, 400 * n); });
  }
  load(1);
})();
