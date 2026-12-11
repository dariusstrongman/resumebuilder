/* menubar.js (12-11): loads /assets/menubar.html (the v3 site nav) into <div id="atsMenubarMount"> and wires it exactly as the v3 pages do:
   scroll shadow, mega menus (click, Esc, outside, focus-out), phone menu, Sign in -> Account for a signed-in visitor.
   Page needs: <link rel="stylesheet" href="/assets/menubar.css">, <div id="atsMenubarMount"></div> first in <body>, <script src="/assets/menubar.js" defer></script>.
   Optional data-auth="in|out" on the mount forces the state. */
(function () {
  var mount = document.getElementById('atsMenubarMount');
  if (!mount) return;
  function localIn() {
    var f = mount.getAttribute('data-auth');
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
    if (localIn()) swap(true);
    document.addEventListener('resumego:auth-ready', function (e) { swap(!!(e.detail && e.detail.user)); });
    // 12-11 Tailor button by plan, on every page with this bar: Pro = "Tailor a resume" (no price, while Pro
    // tailorings are left), pack holder = credits left, everyone else = $1. The dashboard sends its exact numbers
    // (atshack:plan); other signed-in pages read the same two rows (subscriptions, resumego_packs) themselves.
    var ctas = [h.querySelector('.nav2__cta'), h.querySelector('.pm .btn--main')].filter(Boolean);
    function setCta(p) {
      if (!p) return;
      var long = 'Tailor my resume \u00b7 $1', short = 'Tailor \u00b7 $1', kind = 'pay';
      if (p.pro && p.proLeft !== 0) { long = 'Tailor a resume'; short = 'Tailor'; kind = 'pro'; }
      else if (p.packCredits > 0) { long = 'Tailor \u00b7 ' + p.packCredits + ' credit' + (p.packCredits === 1 ? '' : 's') + ' left'; short = 'Tailor \u00b7 ' + p.packCredits + ' left'; kind = 'pack'; }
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
          fetch(base + 'resumego_packs?select=uses_remaining&uses_remaining=gt.0&user_email=eq.' + encodeURIComponent((u.email || '').toLowerCase()), { headers: hd }).then(function (r) { return r.ok ? r.json() : []; })
        ]).then(function (x) {
          if (window.__atsPlan) return;  // the dashboard's own numbers win
          var pro = x[0].some(function (r) { return r.plan === 'pro_monthly' || r.plan === 'pro_yearly'; });
          setCta({ pro: pro, proLeft: null, packCredits: x[1].reduce(function (n, r) { return n + (r.uses_remaining || 0); }, 0) });
        }).catch(function () {});
      } catch (e) {}
    }
    // scroll state
    h.setAttribute('data-live', '');
    function s() { h.toggleAttribute('data-scrolled', window.scrollY > 8); }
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
  // One slow or dropped request must not leave the page with no menu bar: retry up to 3 times.
  var injected = false;
  function load(n) {
    fetch('/assets/menubar.html', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function (h) { mount.outerHTML = h; injected = true; wire(); })
      .catch(function () { if (!injected && n < 3) setTimeout(function () { load(n + 1); }, 400 * n); });
  }
  load(1);
})();
