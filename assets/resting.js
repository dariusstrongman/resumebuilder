/* resting.js (12-30): while the writer rests (the server's own check says so), no page offers a paid order it can't deliver.
   The server is the only source: POST webhook/health answers { ok, resting, message }. No answer or no "resting" = everything as always.
   ATSResting.check() -> promise of '' or the words to show (asked at most once a minute).
   Every button marked data-pay goes grey with the words and "Build one free" above it, also buttons drawn later; asked again every minute, so it ends by itself. */
(function () {
  if (window.ATSResting) return;
  var ASK = 'https://n8n.stromation.com/webhook/health', words = '', asked = 0, open = null;
  function check() {
    if (open) return open;
    if (Date.now() - asked < 55000) return Promise.resolve(words);
    var stop = window.AbortController ? new AbortController() : null, over = setTimeout(function () { if (stop) stop.abort(); }, 8000);
    open = fetch(ASK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: stop ? stop.signal : undefined, credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (a) { words = a && a.resting === true && typeof a.message === 'string' ? a.message.slice(0, 200) : a && a.ok ? '' : words; }, function () {})
      .then(function () { clearTimeout(over); asked = Date.now(); open = null; draw(); return words; });
    return open;
  }
  var css = document.createElement('style');
  css.textContent = '[data-pay].is-resting{filter:grayscale(1);opacity:.5;cursor:not-allowed}'
    + '.resting{box-sizing:border-box;flex:1 1 100%;width:100%;margin:8px 0;padding:9px 12px;border-radius:10px;background:#EEF1F8;color:#141A2C;font:650 14px/1.4 var(--f-text,system-ui,sans-serif);text-align:left}'
    + '.resting a{color:#1F3F7A;font-weight:700;text-decoration:underline;text-underline-offset:2px;white-space:nowrap}';
  document.head.appendChild(css);
  function pays() { return [].slice.call(document.querySelectorAll('button[data-pay],a[data-pay]')); }
  function note() {
    var p = document.createElement('p'), a = document.createElement('a');
    p.className = 'resting'; p.setAttribute('role', 'status'); a.href = '/builder/'; a.textContent = 'Build one free'; p.append(words + ' ', a); return p;
  }
  function draw() {
    pays().forEach(function (b) {
      var on = !!words, held = b.previousElementSibling;
      if (b.classList.contains('is-resting') !== on) { b.classList.toggle('is-resting', on); if (on) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); }
      var mine = held && held.classList.contains('resting') ? held : null;
      // two pay buttons side by side share one line
      var pair = held && held.matches('[data-pay]') && held.previousElementSibling && held.previousElementSibling.classList.contains('resting');
      if (on && !mine && !pair) b.before(note()); if (!on && mine) mine.remove();
    });
  }
  function held(e, b) { if (!words || !b) return; e.preventDefault(); e.stopImmediatePropagation(); draw(); }
  window.addEventListener('click', function (e) { held(e, e.target.closest && e.target.closest('[data-pay]')); }, true);
  window.addEventListener('submit', function (e) { held(e, e.target.querySelector && e.target.querySelector('button[type="submit"][data-pay]')); }, true);
  new MutationObserver(function () { if (words) draw(); }).observe(document.documentElement, { childList: true, subtree: true });
  setInterval(function () { if (!document.hidden) check(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  window.ATSResting = { check: check, words: function () { return words; } };
  check();
})();
