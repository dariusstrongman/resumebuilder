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
    return arguments.length > 1 ? orig.call(window, input, init) : orig.call(window, input);
  };
  wrapped.__soAttrib = true;
  window.fetch = wrapped;
})();
