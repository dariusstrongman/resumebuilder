(function () {
  const tag = document.currentScript?.dataset.ga;
  if (tag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    // Some public utility pages receive private links with query strings or fragments.
    window.gtag('config', tag, {
      page_location: location.origin + location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin : ''
    });
    // The Google tag comes after the page has loaded, as on the pages with the data-ga-tag line, so it never competes with it; earlier events
    // wait in dataLayer. A page that only sends you on is left at load, so it still gets the tag before that.
    let added = false;
    const add = () => {
      if (added) return;
      added = true;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(tag);
      document.head.append(script);
    };
    addEventListener('load', () => setTimeout(add, 1));
    document.addEventListener('DOMContentLoaded', () => { if (document.querySelector('meta[http-equiv="refresh" i]')) add(); });
  }

  const started = new Set();
  const reported = new Set();
  const checkoutPrefix = 'atshack.ga.checkout:';

  const log = [];   // read once by path.js, which loads later
  function track(event, params) {
    if (window.ATSPath) window.ATSPath.heard(event, params); else if (log.length < 40) log.push([event, params]);
    try { window.gtag?.('event', event, params); } catch (_) {}
  }

  function toolStart(tool) {
    if (started.has(tool)) return;
    started.add(tool);
    track('tool_start', { tool });
  }

  function rememberCheckout(session, details) {
    if (!session) return;
    try { sessionStorage.setItem(checkoutPrefix + session, JSON.stringify(details)); } catch (_) {}
  }

  function checkoutDetails(session) {
    try { return JSON.parse(sessionStorage.getItem(checkoutPrefix + session)); }
    catch (_) { return null; }
  }

  function startTailorCheckout(url, body, inputMethod, source) {
    const tool = body.job_posting ? 'tailor' : 'cleanup';
    const session = url.match(/\bcs_(?:live|test)_[A-Za-z0-9]+\b/)?.[0];
    rememberCheckout(session, { tool, value: body.amount / 100, source });
    track('begin_checkout', { tool, with_cover_letter: body.include_cover_letter, input_method: inputMethod, source });
  }

  async function trackPurchase(session, tool, value, itemId, itemName) {
    if (!/^cs_(?:live|test)_[A-Za-z0-9]+$/.test(session) || typeof window.gtag !== 'function') return;
    try {
      const id = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(session));
      const transactionId = Array.from(new Uint8Array(id), (byte) => byte.toString(16).padStart(2, '0')).join('');
      const key = 'atshack.ga.purchase:' + transactionId;
      if (reported.has(key)) return;
      for (const storage of ['localStorage', 'sessionStorage']) {
        try {
          if (window[storage].getItem(key)) return;
          window[storage].setItem(key, '1');
          break;
        } catch (_) {}
      }
      reported.add(key);
      track('purchase', {
        tool,
        source: checkoutDetails(session)?.source, // which page sent the resume over: 'builder', 'grader' or 'direct'
        transaction_id: transactionId,
        value,
        currency: 'USD',
        items: [{ item_id: itemId, item_name: itemName, price: value, quantity: 1 }]
      });
    } catch (_) {}
  }

  window.ATSAnalytics = { log, track, toolStart, rememberCheckout, checkoutDetails, startTailorCheckout, trackPurchase };
})();
