/* so-attrib.js (12-20): SelfOperate sales attribution, first touch, 30 days.
   A SelfOperate link carries ?utm_source=selfoperate&utm_campaign=<employee>-<job>&so=<job id> (or so_src / so_campaign / so).
   1) On any page: if the URL has a source tag and nothing valid is stored yet, store it in localStorage for 30 days.
   2) Checkout calls to n8n (Tailor $1, Builder $1, 10-pack, Pro) get so_src / so_campaign / so added to the JSON body.
   No stored tag = every request is exactly as before. Only POSTs to n8n.stromation.com/webhook/ with a checkout mode change.
   Same clean-up rules as the n8n side (n8n_v2/attribution_patch.py). Check: scripts/so_attrib_check.mjs */
(function () {
  var KEY = 'atshack.so_attrib', TTL = 30 * 864e5;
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

  var CHECKOUT_MODES = { tailor: 1, create_subscription: 1, buy_pack: 1 }, CHECKOUT_ACTIONS = { create_session: 1 };
  var isN8n = function (u) { return /^https:\/\/n8n\.stromation\.com\/webhook\//.test(u); };
  window.soAttribBody = function (url, body) {
    if (!isN8n(String(url || '')) || typeof body !== 'string') return body;
    var tag = read();
    if (!tag) return body;
    try {
      var b = JSON.parse(body);
      if (!b || typeof b !== 'object' || Array.isArray(b)) return body;
      if (!CHECKOUT_MODES[b.mode] && !CHECKOUT_ACTIONS[b.action]) return body;
      if (b.so_src) return body;
      b.so_src = tag.so_src;
      if (tag.so_campaign) b.so_campaign = tag.so_campaign;
      if (tag.so) b.so = tag.so;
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
