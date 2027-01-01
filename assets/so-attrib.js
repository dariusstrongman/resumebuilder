/* FIRST_FRAME (12-29): a refresh goes straight to what was on the screen. This file is the first script of every page, so it runs before
   anything is painted. Nothing is hidden: the page's own HTML starts in its last state, in this tab, for this sign-in, and the scripts then
   find it as they would have left it. Checked frame by frame by scripts/refresh_frames.py.
   - html[data-again] on a refresh: entrance animations and transitions do not play again (rules in ats-site.css and menubar.css).
   - --clock: endless animations follow the clock, so a refresh does not send them back to their start.
   - the menu bar is already in its scrolled look when the page comes back scrolled.
   - ATSFirstFrame.keep(element): called right after a part that scripts fill in (form, dashboard). */
(function () {
  // CODE_LINK (12-30): "Use my code" in the pack mail. Read and removed before anything else runs, so the code never reaches analytics or a shared link.
  var pack = /^#code=(PACK-[A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(location.hash);
  if (pack) { window.__atsCode = pack[1].toUpperCase(); try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} }
  // OURS (12-30): our own visits and our test browsers are not counted. Open any page once with #ours to mark a browser, #notours to undo it.
  try {
    if (/^#(not)?ours$/.test(location.hash)) { if (location.hash === '#ours') localStorage.setItem('ats:ours', '1'); else localStorage.removeItem('ats:ours'); history.replaceState(history.state, '', location.pathname + location.search); }
    window.__atsOurs = navigator.webdriver === true || /Headless/.test(navigator.userAgent) || localStorage.getItem('ats:ours') === '1' || !/(^|\.)atshack\.com$/.test(location.hostname);
  } catch (e) { window.__atsOurs = navigator.webdriver === true; }
  if (window.__atsOurs) window['ga-disable-G-RW4Z3ETF5P'] = window['ga-disable-G-B6Z6XV02RT'] = window['ga-disable-AW-18121492223'] = true;
  // CLEAN_ADDRESS (12-30): Google Analytics gets the page without private parts. Only the campaign marks stay; emails, keys, codes and # parts never go out.
  try {
    var asked = window.__atsQuery = new URLSearchParams(location.search), sent = new URLSearchParams(), from = '';
    window.__atsHref = location.search;
    asked.forEach(function (v, k) { if (/^(utm_[a-z]+|gclid|gbraid|wbraid|fbclid|msclkid|ttclid|srsltid)$/.test(k) && !/@|%40/.test(v)) sent.append(k, v.slice(0, 200)); });
    try { from = document.referrer ? new URL(document.referrer) : ''; from = !from ? '' : /(^|\.)(atshack\.com|stripe\.com)$/.test(from.hostname) ? 'https://www.atshack.com' + (/stripe/.test(from.hostname) ? '/' : from.pathname) : from.origin + '/'; } catch (e) { from = ''; }
    window.dataLayer = window.dataLayer || [];
    (function () { window.dataLayer.push(arguments); })('set', { page_location: location.origin + location.pathname + (String(sent) ? '?' + sent : ''), page_referrer: from });
  } catch (e) {}
  var html = document.documentElement, nav = (typeof performance !== 'undefined' && performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
  var again = nav.type === 'reload', here = location.pathname + location.search + location.hash, KEEP = 'ats:keep:', Y = 'ats:y:' + here, MAX = 1500000;
  function store(k, v) { try { if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function load(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function who() {
    try { var t = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null'); t = t && (t.currentSession || t); return t && t.access_token ? (t.user && t.user.id) || 'in' : 'out'; } catch (e) { return 'out'; }
  }
  function sum(s) { for (var h = 5381, i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) | 0; return s.length + '.' + (h >>> 0); }
  html.style.setProperty('--clock', '-' + (Date.now() % 1980000) + 'ms');
  if (again) {
    html.setAttribute('data-again', '');
    addEventListener('load', function () { setTimeout(function () { html.removeAttribute('data-again'); }, 1200); });
  }
  // The bar shrinks once the page is scrolled. The browser puts the scroll position back only after the first layout: hold the look until then.
  if (again && +load(Y) > 24) {
    var hold = true, set = function () { var n = document.querySelector('.nav2'); if (hold && n && !n.hasAttribute('data-scrolled')) n.setAttribute('data-scrolled', ''); };
    var watch = new MutationObserver(set), let_go = function () { if (!hold) return; hold = false; watch.disconnect(); dispatchEvent(new Event('scroll')); };
    watch.observe(html, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-scrolled'] });
    addEventListener('scroll', function () { if (scrollY > 24) let_go(); }, { passive: true });
    addEventListener('load', function () { setTimeout(let_go, 300); });
  }
  // held: a page that opened signed out got a sign-in later (the link in a sign-up mail). What is drawn from then on is that person's, so after the sign-out nothing of it may be kept as "out".
  var kept = [], came = who(), held = false, later = came === 'out' && new MutationObserver(function () { if (who() !== 'out') { held = true; later.disconnect(); } });
  // what this tab kept belongs to one sign-in: signed out, or somebody else signed in without a sign-out, and it goes. The name stands at the front, so a long frame is not read for it
  function framesGone() { var me = who(); try { Object.keys(sessionStorage).forEach(function (k) { var m; if (k.indexOf(KEEP) === 0 && !((m = /^\{"at":\d+,"who":("(?:[^"\\]|\\.)*")/.exec(load(k).slice(0, 300))) && JSON.parse(m[1]) === me)) store(k, null); }); } catch (e) {} }
  framesGone();
  // the resume pages in the kept frame, decoded while the rest of the head loads: Safari draws a picture that is new to it one moment late
  var drawn = {}; if (again) try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf(KEEP + here + ' ') === 0) (JSON.parse(load(k)).html.match(/data:image\/(?:webp|png);base64,[\w+\/=]+/g) || []).forEach(function (u) { (drawn[u] = new Image()).src = u; }); }); } catch (e) {}
  function freeze(el) {   // the element's HTML with what was typed and chosen written into it
    var copy = el.cloneNode(true), a = el.querySelectorAll('input,textarea,select'), b = copy.querySelectorAll('input,textarea,select');
    for (var i = 0; i < a.length; i++) {
      var f = a[i], t = b[i];
      if (f.type === 'checkbox' || f.type === 'radio') t.toggleAttribute('checked', f.checked);
      else if (f.tagName === 'SELECT') [].forEach.call(t.options, function (o, n) { o.toggleAttribute('selected', n === f.selectedIndex); });
      else if (f.tagName === 'TEXTAREA') t.textContent = (f.value[0] === '\n' ? '\n' : '') + f.value;
      else if (f.type !== 'password' && f.type !== 'file') t.setAttribute('value', f.value);
    }
    var c = el.querySelectorAll('.jf-roll,.jf-one'), d = copy.querySelectorAll('.jf-roll,.jf-one'); for (var k = 0; k < c.length; k++) if (c[k].scrollTop > 0) d[k].setAttribute('data-at', Math.round(c[k].scrollTop));      // how far the list and the job were scrolled (assets/job-feed.js)
    // the first page on a resume card is a drawing, and a drawing has no HTML: the picture of it that
    // assets/resume-pictures.js made beforehand goes along while it is on the screen (making one here held the page for 0.3 s), else the empty page under it is what is kept
    var e = el.querySelectorAll('.svr-pic__file'), g = copy.querySelectorAll('.svr-pic__file'), room = 700000, shots = [];
    for (var m = 0; m < e.length; m++) {
      var from = e[m].querySelector('canvas,img'), as = ''; if (from && e[m].classList.contains('is-in') && from.getClientRects().length) as = from.tagName === 'IMG' ? from.src : from.__shot || '';
      if (as && as.length < room) { room -= as.length; var img = document.createElement('img'); img.className = 'paper__page'; img.alt = ''; img.setAttribute('decoding', 'sync'); img.setAttribute('data-shot', shots.push(as) - 1); if (from.__of) { g[m].setAttribute('data-of', from.__of); g[m].setAttribute('data-stamp', from.__stamp); } g[m].replaceChildren(img); } else g[m].remove();
    }
    copy.querySelectorAll('script,dialog,.toast,#whyLeft').forEach(function (n) { n.remove(); });
    copy.querySelectorAll('[data-never-kept]').forEach(function (n) { n.textContent = ''; });       // an API key that is shown once stays out of storage
    copy.querySelectorAll('[data-fail]').forEach(function (n) { n.hidden = true; });          // a message about something that went wrong is not kept
    copy.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    copy.querySelectorAll('[data-behind]').forEach(function (n) { n.remove(); });       // a part made behind its own picture is not ready: the picture goes on (assets/jobs-page.js)
    copy.querySelectorAll('[data-picture]').forEach(function (n) { ['data-picture', 'inert', 'aria-hidden'].forEach(function (a) { n.removeAttribute(a); }); });
    return copy.innerHTML.replace(/ data-shot="(\d+)"/g, function (all, i) { return shots[i] ? ' src="' + shots[i] + '"' : all; });      // put in as text: an img with it would be decoded right here
  }
  // Only a page at rest is kept (12-29). Anything that was in the middle of something (a button switched off while it works, a wait) or that
  // showed a problem is left out as a whole, so the next page starts fresh. When in doubt nothing is kept: a short redraw beats a dead button.
  function seen(n) { return n.getClientRects().length > 0 && n.textContent.trim() !== ''; }
  function unsettled(el) {
    return !!el.querySelector('button:disabled:not([data-off-at-rest]), input[type=submit]:disabled, [aria-disabled=true], dialog[open]')
      || el.matches('.is-loading, [aria-busy=true]') || !!el.querySelector('.is-loading, [aria-busy=true], .spinner, [aria-invalid=true]')
      || [].some.call(el.querySelectorAll('[role=alert], [data-fail], .is-err, [class*="--error"], [data-tone=err]'), seen);
  }
  function save() {
    var rest = !held && came === who() && !kept.some(function (k) { return unsettled(k.el); });   // after a sign-out nothing of that person is kept
    store(Y, scrollY > 24 ? String(Math.round(scrollY)) : null);
    var now = location.pathname + location.search + location.hash;      // the address a refresh will have: a tab or a job opened since then is part of it
    kept.forEach(function (k) {
      if (now !== here) { store(k.key, null); k.key = KEEP + now + ' ' + k.of; }
      var text = !rest ? '' : freeze(k.el), attrs = !rest ? '' : [].map.call(k.el.attributes, function (x) { return [x.name, x.value]; });
      store(k.key, text && text.length < MAX ? JSON.stringify({ at: Date.now(), who: who(), page: k.page, html: text, attrs: attrs, body: document.body.hasAttribute('data-keep-class') ? document.body.className : null }) : null);
    });
  }
  addEventListener('pagehide', save);
  // The first pages of the saved resumes that this browser remembers (assets/resume-pictures.js) belong to one sign-in. Whichever way it ended (Sign out, here or in another tab, a sign-in that
  // ran out, a deleted account, somebody else): all of them go. -> Promise, never waits longer than a second.
  function picturesGone() {
    var of; try { var k = JSON.parse(localStorage.getItem('atsPictureOf')); if (k && k.user !== who()) localStorage.removeItem('atsPictureOf'); } catch (e) {}
    try { of = localStorage.getItem('atsPictures'); if (!of || of === who()) return Promise.resolve(); } catch (e) { return Promise.resolve(); }
    return new Promise(function (done) {
      setTimeout(done, 1000);
      try { var q = indexedDB.deleteDatabase('atshack-pictures'); q.onerror = done; q.onsuccess = function () { try { if (localStorage.getItem('atsPictures') === of) localStorage.removeItem('atsPictures'); } catch (e) {} done(); }; } catch (e) { done(); }
    });
  }
  window.ATSPicturesGone = picturesGone; picturesGone(); addEventListener('storage', function (e) { if (!e.key || /auth-token$/.test(e.key)) { framesGone(); picturesGone(); } });
  window.ATSFirstFrame = {
    again: again,
    painted: false,
    keep: function (selector) {
      var el = document.querySelector(selector); if (!el) return false;
      var key = KEEP + here + ' ' + selector, page = sum(el.innerHTML), old = null;
      el.querySelectorAll('button:disabled').forEach(function (b) { b.setAttribute('data-off-at-rest', ''); });   // off in the page's own HTML (Undo)
      kept.push({ el: el, key: key, page: page, of: selector }); if (later && !held) later.observe(el, { childList: true, subtree: true, characterData: true, attributes: true });
      try { old = again && JSON.parse(load(key)); } catch (e) {}
      // only for the same sign-in, the same version of the page, and at most 30 minutes old
      if (!old || old.who !== who() || old.page !== page || Date.now() - old.at > 1800000) return false;
      el.innerHTML = old.html.replace(/ loading="lazy"/g, '').replace(/ decoding="async"/g, ' decoding="sync"');   // pictures that were there are drawn with the frame
      // a resume whose words this browser knows to be others by now (saved in another tab): the empty page, never the old one
      try { var known = JSON.parse(localStorage.getItem('atsPictureOf')) || {}; if (known.user === who()) el.querySelectorAll('.svr-pic__file[data-of]').forEach(function (n) { var s = known.of[n.getAttribute('data-of')]; if (s && s !== n.getAttribute('data-stamp')) n.remove(); }); } catch (e) {}
      el.querySelectorAll('.svr-pic__file img').forEach(function (n) { var had = drawn[n.src]; if (!had) return; had.className = n.className; had.alt = ''; had.decoding = 'sync'; delete drawn[n.src]; n.replaceWith(had); }); drawn = {};
      old.attrs.forEach(function (x) { if (el.getAttribute(x[0]) !== x[1]) el.setAttribute(x[0], x[1]); });
      [].slice.call(el.attributes).forEach(function (x) { if (!old.attrs.some(function (o) { return o[0] === x.name; })) el.removeAttribute(x.name); });
      if (typeof old.body === 'string' && document.body.hasAttribute('data-keep-class')) document.body.className = old.body;
      el.querySelectorAll('[data-at]').forEach(function (n) { n.scrollTop = +n.getAttribute('data-at'); });
      return (window.ATSFirstFrame.painted = true);
    }
  };
})();

/* SAFE_EXTRAS (12-29): the paper, the file names, the gap report and the failed-state style are extras; an order is not. Each has a plain stand-in
   here that its own file replaces when it loads, so a file that does not arrive never stops an order, a download or a message.
   Checked by scripts/order_safety_check.py. */
(function (root) {
  var plain = { resume: { pdf: 'Resume.pdf', docx: 'Resume.docx' }, cover_letter: { pdf: 'Cover-Letter.pdf', docx: 'Cover-Letter.docx' } };
  root.ATSPaper = {
    wait: function (host, o) { return { say: function (w) { if (o && o.say) o.say.textContent = w; }, stop: function () {} }; },
    pages: function (host, o) {
      var p = document.createElement('pre'); p.style.cssText = 'white-space:pre-wrap;margin:0;padding:24px;background:#fff;color:#1a2436;font:14px/1.5 Figtree,system-ui,sans-serif;text-align:left';
      p.textContent = (o && o.text) || ''; host.replaceChildren(p); host.dataset.paper = 'none';
      return Promise.resolve({ pages: 0 });
    }
  };
  root.ATSFileNames = { fromName: function () { return plain; }, nameLine: function () { return ''; }, forOrder: function () { return plain; } };
  root.ATSGapReport = { mount: function () {} };
  function words(e) { var t = typeof e === 'string' ? e : (e && (e.error || e.message)) || ''; return root.ATSFriendlyError ? root.ATSFriendlyError(t, 'tailorRun') : t || 'That did not go through. Please try again.'; }
  root.ATSFail = {
    read: function (e) { return { cause: 'other', title: 'That didn\u2019t go through.', line: words(e), act: '' }; },
    show: function (host, info) { host.hidden = !info; host.textContent = info ? info.title + ' ' + info.line : ''; if (info) host.setAttribute('role', 'alert'); },
    support: function () { return 'mailto:contact@atshack.com'; },
    box: function (line, title) { alert((title ? title + ' ' : '') + line); }
  };
})(window);

/* Keep the first visit for 30 days and attach it to checkout and grader email requests.
   SelfOperate link attribution is tracked independently for n8n checkout requests.
   Run: node scripts/test-so-attrib.mjs */
(function () {
  var KEY = 'atshack.so_attrib', FT_KEY = 'atshack.first_touch', TTL = 30 * 864e5;
  var low = function (v, n) { v = String(v == null ? '' : v).trim().toLowerCase().slice(0, n); return /^[a-z0-9][a-z0-9_.-]*$/.test(v) ? v : ''; };
  var job = function (v) { v = String(v == null ? '' : v).trim().slice(0, 64); return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(v) ? v : ''; };
  var read = function () {
    try {
      var t = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (t && t.so_src && typeof t.t === 'number' && Date.now() - t.t < TTL) return t;
      if (t) localStorage.removeItem(KEY);
    } catch (e) {}
    return null;
  };
  try {
    var q = new URLSearchParams(location.search);
    var src = low(q.get('so_src') || q.get('utm_source'), 40);
    if (src && !read()) {
      localStorage.setItem(KEY, JSON.stringify({ so_src: src, so_campaign: low(q.get('so_campaign') || q.get('utm_campaign'), 60), so: job(q.get('so')), t: Date.now() }));
    }
  } catch (e) {}

  // Match FT_CLEAN in n8n_v2/first_touch_patch.py.
  var ftTag = function (v, n) {
    v = String(v == null ? '' : v).trim().toLowerCase().slice(0, n);
    return /^[a-z0-9][a-z0-9_.+-]*$/.test(v) ? v : '';
  };
  var ftUrl = function (v, n) {
    v = String(v == null ? '' : v).trim().slice(0, n);
    return /^[\x21-\x7e]+$/.test(v) && !/[?#]/.test(v) ? v : '';
  };
  var cleanFirstTouch = function (f) {
    var ref = ftUrl(f.ref, 200), land = ftUrl(f.land, 120);
    return {
      src: ftTag(f.src, 40), med: ftTag(f.med, 40), camp: ftTag(f.camp, 60),
      ref: /^https?:\/\//.test(ref) ? ref : '', land: land.charAt(0) === '/' ? land : ''
    };
  };
  var privateVisit = function () {
    return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  };
  var storedFirstTouch = function () {
    try {
      var f = JSON.parse(localStorage.getItem(FT_KEY) || 'null');
      if (f && typeof f === 'object' && !Array.isArray(f) && typeof f.t === 'number' && Date.now() - f.t < TTL) return f;
    } catch (e) {}
    return null;
  };
  var outsideReferrer = function () {
    try {
      var ref = new URL(document.referrer);
      if (ref.protocol !== 'http:' && ref.protocol !== 'https:') return '';
      if (ref.hostname === location.hostname || /(^|\.)atshack\.com\.?$/.test(ref.hostname)) return '';
      return ref.origin + ref.pathname;
    } catch (e) { return ''; }
  };
  try {
    if (!privateVisit() && !storedFirstTouch()) {
      var params = new URLSearchParams(location.search);
      var touch = cleanFirstTouch({
        src: params.get('utm_source'), med: params.get('utm_medium'), camp: params.get('utm_campaign'),
        ref: outsideReferrer(), land: location.pathname
      });
      touch.t = Date.now();
      localStorage.setItem(FT_KEY, JSON.stringify(touch));
    }
  } catch (e) {}

  var firstTouch = function () {
    if (privateVisit()) return null;
    var f = storedFirstTouch();
    if (!f) return null;
    try {
      var clean = cleanFirstTouch(f), out = {};
      Object.keys(clean).forEach(function (key) { if (clean[key]) out[key] = clean[key]; });
      return Object.keys(out).length ? out : null;
    } catch (e) { return null; }
  };
  window.SelfOperate = window.SelfOperate || {};
  window.SelfOperate.firstTouch = firstTouch;
  window.soFirstTouch = firstTouch;

  var CHECKOUT_MODES = { tailor: 1, create_subscription: 1, buy_pack: 1 }, CHECKOUT_ACTIONS = { create_session: 1 };
  var GRADER_RELAY = 'https://jjiizicwjldusuteffnb.supabase.co/functions/v1/grader-relay';
  var isN8n = function (u) { return /^https:\/\/n8n\.stromation\.com\/webhook\//.test(u); };
  window.soAttribBody = function (url, body) {
    if (typeof body !== 'string') return body;
    url = String(url || '');
    var isGrader = url === GRADER_RELAY;
    if (!isGrader && !isN8n(url)) return body;
    try {
      var b = JSON.parse(body);
      if (!b || typeof b !== 'object' || Array.isArray(b)) return body;
      var hasFt = Object.prototype.hasOwnProperty.call(b, 'ft');
      if (isGrader) {
        if (b.mode !== 'grade-email' || hasFt) return body;
        var graderFt = firstTouch();
        if (!graderFt) return body;
        b.ft = graderFt;
        return JSON.stringify(b);
      }
      if (!CHECKOUT_MODES[b.mode] && !CHECKOUT_ACTIONS[b.action]) return body;
      var tag = read(), ft = firstTouch();
      if ((!tag || b.so_src) && !ft && !hasFt) return body;
      if (tag && !b.so_src) {
        b.so_src = tag.so_src;
        if (tag.so_campaign) b.so_campaign = tag.so_campaign;
        if (tag.so) b.so = tag.so;
      }
      if (ft) b.ft = ft;
      else if (hasFt) delete b.ft;
      return JSON.stringify(b);
    } catch (e) { return body; }
  };
  var orig = window.fetch;
  if (typeof orig !== 'function' || orig.__soAttrib) return;
  var wrapped = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : (input && input.href) || '';
      if (init && typeof init.body === 'string' && String(init.method || 'GET').toUpperCase() === 'POST') {
        var nb = window.soAttribBody(url, init.body);
        if (nb !== init.body) init = Object.assign({}, init, { body: nb });
      }
    } catch (e) {}
    var going = arguments.length > 1 ? orig.call(window, input, init) : orig.call(window, input);
    try {   // PATH (12-30): checkout and delivery calls tell path.js how they went. It reads a copy; the page's own answer is untouched.
      var b = init && typeof init.body === 'string' && isN8n(url) ? JSON.parse(init.body) : null;
      if (b && ((CHECKOUT_MODES[b.mode] && !b.promo_code) || CHECKOUT_ACTIONS[b.action] || /^fulfill(_pack|_subscription)?$/.test(b.mode || ''))) {
        var heard = going.then(function (r) { return r.clone().json(); });
        heard.catch(function () {});
        if (window.ATSPath) window.ATSPath.pay(b, heard); else (window.__atsPay = window.__atsPay || []).push([b, heard]);
      }
    } catch (e) {}
    return going;
  };
  wrapped.__soAttrib = true;
  window.fetch = wrapped;
  window.ATSStep = function () { (window.__atsSteps = window.__atsSteps || []).push(arguments); };   // path.js takes over and reads what waited
  var later = function () { var s = document.createElement('script'); s.async = true; s.src = '/assets/path.js?v=20261230a'; document.head.append(s); };
  if (document.readyState === 'complete') later(); else addEventListener('load', later);
})();
