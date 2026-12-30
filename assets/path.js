/* path.js (12-30): how a visit goes, in one list of steps for every page: visit, tailor, resume, job, pay, error, stripe, back, paid, files, offer_shown,
   offer_pressed, and the answer to "What stopped you?". Loaded by so-attrib.js on every page that has it, after the page itself.
   Each step goes out once per visit (this tab) as a few fixed words: the step, the product, the kind of source. Never a name, an email, a file name, resume
   or posting text, an order number or a page address. Same words to our own daily totals (n8n_v2/path_counts.sql) and to Google Analytics (path_...).
   ATSPath.step(name, product, detail)   ATSPath.pay(body, answer)  called by so-attrib.js around every checkout and delivery call */
(function (root) {
  if (root.ATSPath) return;
  var COUNT = 'https://n8n.stromation.com/webhook/atshack-count', WEEK = 7 * 864e5, off = root.__atsOurs === true;
  function get(k, s) { try { return (s || sessionStorage).getItem(k); } catch (e) { return null; } }
  function put(k, v, s) { try { if (v === null) (s || sessionStorage).removeItem(k); else (s || sessionStorage).setItem(k, v); return true; } catch (e) { return false; } }
  var HOSTS = [['chatgpt', /(^|\.)(chatgpt|openai)\.com$/], ['other_ai', /(^|\.)(perplexity\.ai|claude\.ai|gemini\.google\.com|copilot\.microsoft\.com|you\.com|poe\.com|deepseek\.com|grok\.com|meta\.ai|mistral\.ai)$/],
    ['google', /(^|\.)google\.[a-z.]{2,6}$/], ['bing', /(^|\.)bing\.com$/], ['other_search', /(^|\.)(duckduckgo\.com|search\.yahoo\.com|yahoo\.com|ecosia\.org|search\.brave\.com|baidu\.com|yandex\.[a-z]{2,3}|startpage\.com|qwant\.com)$/],
    ['reddit', /(^|\.)(reddit\.com|redd\.it)$/], ['tiktok', /(^|\.)tiktok\.com$/], ['youtube', /(^|\.)(youtube\.com|youtu\.be)$/], ['email', /^(mail\.google\.com|outlook\.(live|office)\.com|mail\.yahoo\.com)$/],
    ['social', /(^|\.)(instagram|facebook|linkedin|pinterest|threads|twitter|x|lnkd|snapchat)\.(com|net|in)$|^t\.co$/]];
  function kind(host) { if (HOSTS[8][1].test(host)) return 'email'; for (var i = 0; i < HOSTS.length; i++) if (HOSTS[i][1].test(host)) return HOSTS[i][0]; return ''; }
  function source() {
    var was = get('ats:src'); if (was) return was;
    var now = 'direct';
    try {
      if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1') now = 'private';
      else {
        var q = root.__atsQuery || new URLSearchParams(location.search), tag = String(q.get('utm_source') || '').toLowerCase(), med = String(q.get('utm_medium') || '').toLowerCase(), host = '';
        try { host = new URL(document.referrer).hostname.toLowerCase(); } catch (e) {}
        if (/(^|\.)(atshack\.com|stripe\.com|stripe\.network)$/.test(host) || host === location.hostname) host = '';
        if (med === 'email' || /^drip|^email/.test(q.get('ref') || '')) now = 'email';
        else if (q.has('gclid') || q.has('gbraid') || q.has('wbraid')) now = 'google_ads';
        else if (tag) { now = 'other'; ['chatgpt', 'google', 'bing', 'reddit', 'tiktok', 'youtube'].forEach(function (k) { if (tag.indexOf(k) === 0) now = k; }); if (/^(perplexity|claude|gemini|copilot)/.test(tag)) now = 'other_ai'; if (/^(instagram|ig|facebook|fb|linkedin|pinterest|threads|twitter|x)$/.test(tag)) now = 'social'; }
        else if (host) now = kind(host) || 'other';
      }
    } catch (e) {}
    put('ats:src', now); return now;
  }
  var said = {};
  function send(body) {
    if (off) return;
    // plain text and not JSON: the browser then sends it in one go, also while the page is leaving for Stripe
    try { fetch(COUNT, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(function () {}); } catch (e) {}
  }
  function step(name, product, detail) {
    try {
      var id = [name, product || '', detail || ''].join('.'), from = source();
      if (said[id] || get('ats:p:' + id)) return;
      said[id] = 1; put('ats:p:' + id, '1');
      send({ step: name, product: product || '', source: from, detail: detail || '' });
      if (!off && root.gtag) root.gtag('event', name === 'left' ? 'path_left_' + detail : 'path_' + name + (detail ? '_' + detail : ''), { product: product || '', visit_source: from });
    } catch (e) {}
  }
  // ---- checkout and delivery, read from the calls themselves, so every page and button says the same
  function productOf(b) { return b.mode === 'tailor' ? (b.buy === 'pack' ? 'pack' : 'single') : b.mode === 'buy_pack' ? (b.deal_session || b.deal_order ? 'deal' : 'pack') : b.mode === 'create_subscription' ? 'pro' : 'builder'; }
  function why(text) { return /busy|too many|wait a|try again in/i.test(text) ? 'busy' : /offline|network|failed to fetch|load failed/i.test(text) ? 'offline' : /e-?mail/i.test(text) ? 'email' : /posting|job/i.test(text) ? 'job' : /resume/i.test(text) ? 'resume' : /stripe|checkout|charge/i.test(text) ? 'stripe' : 'other'; }
  var latest = '';
  function leaving(product) { step('pay', product); step('stripe', product); put('ats:left', JSON.stringify({ p: product, t: Date.now() })); }
  var DONE = { fulfill: 'single', fulfill_pack: 'pack', fulfill_subscription: 'pro' };
  function pay(b, answer) {
    if (DONE[b.mode]) return answer.then(function (a) {
      if (!a || a.error || !(a.resume_text || a.code || a.ok === true)) return;
      var key = 'ats:paid:' + sum(String(b.session_id || '')); if (get(key, localStorage)) return;   // a refreshed page is not a second sale; the mark is a short sum, kept here only
      put(key, '1', localStorage); put('ats:left', null); step('paid', b.mode === 'fulfill_pack' && Number(a.uses_total) === 9 ? 'deal' : b.mode === 'fulfill' && a.pack_code ? 'pack' : DONE[b.mode]);
    }).catch(function () {});
    var product = latest = productOf(b);
    if (b.mode !== 'tailor') step('pay', product);
    answer.then(function (a) {
      if (a && a.payment_url) leaving(product);
      else if (!a || !(a.resume_text || a.processing || a.deal_over)) { step('pay', product); step('error', product, why(String((a && a.error) || ''))); }
    }, function () { step('pay', product); step('error', product, navigator.onLine === false ? 'offline' : 'stripe'); });
  }
  function sum(s) { for (var h = 5381, i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

  // ---- back from Stripe without paying: one quiet line on Tailor, once a week, below everything that was filled in
  var ANSWERS = [['price', 'Price'], ['trust', 'Didn’t trust it'], ['looking', 'Just looking'], ['broke', 'Something broke']];
  function ask(product) {
    var after = document.querySelector('.trust-line'); if (!after || document.getElementById('whyLeft')) return;
    var last = Number(get('ats:why', localStorage)) || 0; if (Date.now() - last < WEEK || !put('ats:why', String(Date.now()), localStorage)) return;
    var box = document.createElement('section'); box.id = 'whyLeft'; box.setAttribute('aria-labelledby', 'whyLeftName');
    box.innerHTML = '<style>#whyLeft{margin-top:14px;padding:14px 0 0;border-top:1px solid var(--line,#dfe4ee);font-size:15px}#whyLeft p{margin:0}#whyLeft h2{margin:0!important;font:700 16px/1.4 var(--f-text,inherit)!important;letter-spacing:0!important}'
      + '#whyLeft .why__row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}#whyLeft button{min-height:44px;padding:0 14px;border:1.5px solid var(--line-2,#cbd3e3);border-radius:10px;background:#fff;color:inherit;font:600 15px/1.2 inherit;font-family:inherit;cursor:pointer}'
      + '#whyLeft button:hover{border-color:currentColor}#whyLeft button:focus-visible,#whyLeft textarea:focus-visible{outline:3px solid var(--focus,#2f6fed);outline-offset:2px}#whyLeft .why__no{border-color:transparent;background:none;text-decoration:underline;font-weight:500}'
      + '#whyLeft textarea{box-sizing:border-box;width:100%;min-height:72px;margin-top:10px;padding:10px 12px;border:1.5px solid var(--line-2,#cbd3e3);border-radius:10px;background:#fff;color:inherit;font:16px/1.45 inherit;font-family:inherit}</style>'
      + '<h2 id="whyLeftName" tabindex="-1">What stopped you?</h2><div class="why__row"></div>';
    var row = box.querySelector('.why__row'), head = box.querySelector('h2');
    function button(words, run, cls) { var b = document.createElement('button'); b.type = 'button'; b.textContent = words; if (cls) b.className = cls; b.onclick = run; return b; }
    function thanks() { box.replaceChildren(box.querySelector('style'), Object.assign(document.createElement('p'), { textContent: 'Thank you. Everything you filled in is still here.' })); box.lastChild.setAttribute('role', 'status'); }
    ANSWERS.forEach(function (a) {
      row.append(button(a[1], function () {
        step('left', product, a[0]);
        head.textContent = 'Thank you. Want to say more?'; head.focus({ preventScroll: true });
        var more = document.createElement('textarea'); more.maxLength = 300; more.setAttribute('aria-label', 'Say more, optional'); more.placeholder = 'Optional. Please leave out names and emails.';
        row.replaceChildren(button('Send', function () { var v = more.value.trim(); if (v) send({ step: 'left', product: product, source: source(), detail: a[0], note: v }); thanks(); }), button('No thanks', thanks, 'why__no'));
        row.before(more);
      }));
    });
    row.append(button('Skip', function () { box.remove(); }, 'why__no'));
    after.after(box);
  }
  function returned() {
    var left; try { left = JSON.parse(get('ats:left')); } catch (e) {}
    if (!left || !left.p) return;
    put('ats:left', null);
    if (/^\/success/.test(location.pathname) || /[?&](upgrade=1|paid=1|pro=1)/.test(root.__atsHref || location.search)) return;   // came back paid
    step('back', left.p);
    if (/^\/tailor\/?$/.test(location.pathname)) ask(left.p);
  }

  root.ATSStep = step;
  root.ATSPath = { heard: function () {}, step: step, pay: pay, source: source, why: why, ours: off };
  step('visit'); if (/^\/tailor(\/|\.html|$)/.test(location.pathname)) step('tailor');
  returned();
  addEventListener('pageshow', function (e) { if (e.persisted) returned(); });
  (root.__atsSteps || []).splice(0).forEach(function (c) { step(c[0], c[1], c[2]); });
  (root.__atsPay || []).splice(0).forEach(function (c) { pay(c[0], c[1]); });
  // the line that shows at a pay button when something is missing or went wrong (need.js): which kind, never the words
  var need = root.ATSNeed, say = need && need.say;
  if (say) need.say = function (button, words, options) {
    try {
      var pick = root.ATSSell && root.ATSSell.pick && root.ATSSell.pick(), product = pick === 'pack' || pick === 'pro' ? pick : 'single', w = String(words || '');
      if (/^\/tailor/.test(location.pathname) && !(options && options.tone)) { step('pay', product); if (!/^add /i.test(w)) step('error', product, why(w)); else ['resume', 'job', 'email'].forEach(function (k) { if ((k === 'job' ? /posting/i : new RegExp(k, 'i')).test(w)) step('error', product, k); }); }
    } catch (e) {}
    return say.apply(this, arguments);
  };
  // steps other scripts already report to Google Analytics
  function also(event, p) {
    p = p || {};
    if (event === 'begin_checkout') leaving(latest || (/^(pack|pro|builder)$/.test(p.tool) ? p.tool : 'single'));   // said in the same moment the page leaves for Stripe
    if (event === 'download' && /^(tailor|cleanup)$/.test(p.tool || '')) step('files', 'single');
    if (/^sell_(shown|click)$/.test(event) && /^(deal|third)$/.test(p.offer || '')) step(event === 'sell_click' ? 'offer_pressed' : 'offer_shown', p.offer === 'deal' ? 'deal' : 'pro');
  }
  root.ATSPath.heard = function (event, p) { try { also(event, p); } catch (e) {} };
  ((root.ATSAnalytics || {}).log || []).splice(0).forEach(function (c) { root.ATSPath.heard(c[0], c[1]); });
})(window);
