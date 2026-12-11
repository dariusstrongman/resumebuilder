/* menubar.js (12-11): loads /assets/menubar.html into <div id="atsMenubarMount"> and wires it.
   Page needs only: <link rel="stylesheet" href="/assets/menubar.css">, <div id="atsMenubarMount"></div> as first child of <body>,
   <script src="/assets/menubar.js" defer></script>. Optional data-auth="in|out" on the mount forces the signed-in state.
   Sign out fires a cancelable "ats:signout" event on document; a page that handles it calls preventDefault. Otherwise the session is cleared and the visitor goes home. */
(function () {
  var mount = document.getElementById('atsMenubarMount');
  if (!mount) return;
  function signedIn() {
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
    var bar = document.getElementById('atsMenubar');
    var tg = document.getElementById('mbToggle');
    var panel = document.getElementById('mbPanel');
    var inn = signedIn();
    bar.querySelectorAll('[data-when]').forEach(function (el) { el.hidden = (el.getAttribute('data-when') === 'in') !== inn; });
    function set(open) {
      panel.classList.toggle('is-open', open);
      tg.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    tg.addEventListener('click', function () { set(!panel.classList.contains('is-open')); });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('click', function (e) { if (!bar.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('is-open')) { set(false); tg.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) set(false); });
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('#logoutBtnNav');
    if (!a) return;
    e.preventDefault();
    var ev = new CustomEvent('ats:signout', { cancelable: true });
    if (document.dispatchEvent(ev)) {
      try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); }); } catch (x) {}
      location.href = '/';
    }
  });
  fetch('/assets/menubar.html', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
    .then(function (h) { mount.innerHTML = h; wire(); })
    .catch(function () {});
})();
