/* buy.js (12-30): the pack and Pro buttons outside Tailor, in one place: straight to Stripe, no resume needed (pro-step.js does the buying).
   Any element with data-buy="pack" or data-buy="pro" (+ data-plan) works. #buyPackBtn and #goProBtn too: home and pricing.
   A press always shows something: the button says it is opening, and a failed answer puts one line at the button (need.js), with "Try again" only where that can help.
   A person who already has Pro gets their plan instead (have-pro.js), never an error. */
(function () {
  var STEPS = ['/assets/need.js?v=20261230p', '/assets/friendly-error.js?v=20261230p', '/auth-config.js', 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', '/assets/pro-step.js?v=20261230p', '/assets/have-pro.js?v=20261230p'];
  var ready = null, busy = null;
  function load(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script'), t = setTimeout(no, 15000);
      s.src = src; s.onload = function () { clearTimeout(t); ok(); }; s.onerror = function () { clearTimeout(t); s.remove(); no(); };
      document.head.append(s);
    });
  }
  function have(src) { return /need/.test(src) ? window.ATSNeed : /friendly/.test(src) ? window.ATSFriendlyError : /auth/.test(src) ? window.SUPABASE_URL : /supabase/.test(src) ? window.supabase : /have-pro/.test(src) ? window.ATSMember : window.ATSPro; }
  function tools() {
    if (!ready) ready = Promise.all(STEPS.map(function (s) { return have(s) || load(s); })).catch(function () { ready = null; throw new Error('Checkout did not load. Check your connection.'); });
    return ready;
  }
  function free(b) { if (busy && busy.b === b) { b.innerHTML = busy.was; b.removeAttribute('aria-busy'); b.style.minWidth = ''; if ('disabled' in b) b.disabled = false; busy = null; } }
  function problem(b, words) {
    // need.js itself may be what failed to load, so this one line can stand without it
    if (window.ATSNeed) return ATSNeed.say(b, words + ' ', { retry: window.ATSFriendlyError && !ATSFriendlyError.retry(words) ? null : function () { buy(b); } });
    var p = b.previousElementSibling; if (!p || !p.matches('[data-buy-say]')) { p = document.createElement('p'); p.dataset.buySay = ''; p.setAttribute('role', 'alert'); p.style.cssText = 'margin:0 0 8px;padding:9px 12px;border-radius:10px;background:#F7E3DF;color:#7E2A1E;font-weight:650;font-size:14px'; b.before(p); }
    p.textContent = words + ' Try again.';
  }
  async function buy(b) {
    if (busy) return;
    var pack = b.dataset.buy === 'pack' || b.id === 'buyPackBtn', source = location.pathname.replace(/^\/|\.html$/g, '') || 'home';
    if (window.ATSNeed) ATSNeed.clear(b);
    var old = b.previousElementSibling; if (old && old.matches('[data-buy-say]')) old.remove();
    busy = { b: b, was: b.innerHTML }; b.style.minWidth = b.offsetWidth + 'px'; b.innerHTML = '<span class="submit-btn__label">Opening checkout…</span>'; b.setAttribute('aria-busy', 'true'); if ('disabled' in b) b.disabled = true;
    try {
      await tools();
      await (pack ? ATSPro.pack({ source: source }) : ATSPro.start(b.dataset.plan === 'pro_yearly' ? 'pro_yearly' : 'pro_monthly', { source: source }));
    } catch (e) {
      free(b);
      if (e && e.closed) { b.focus({ preventScroll: true }); return; }
      if (e && e.hasPro) {   // only the server knew: the button becomes the plan right now, with a calm line that goes by itself
        var id = b.id, i = await ATSMember.tell(), now = (id && document.getElementById(id)) || document.querySelector('[data-member="plan"]');
        if (now) { ATSNeed.say(now, ATSMember.words(i) + ' Nothing was charged.', { tone: 'info' }); now.focus({ preventScroll: true }); }
        return;
      }
      var words = String((e && e.message) || '');
      problem(b, words && !/error|undefined|null|exception|failed|not found/i.test(words) ? words : 'Stripe did not open. Nothing was charged.');   // a server's own code words are never shown
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-buy],#buyPackBtn,#goProBtn');
    if (!b || b.dataset.member || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); buy(b);
  });
  // back from Stripe: the browser shows the page as it was left, so the button is put back
  window.addEventListener('pageshow', function (e) { if (e.persisted && busy) free(busy.b); });
})();
