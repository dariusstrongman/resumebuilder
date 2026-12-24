/* assets/strip-pay-ids.js (12-12, pay review P2): payment ids never reach a third party.
   Load it as the FIRST element in <head>, before any tracking tag. It moves session_id / pay_session out of the address
   (history.replaceState) into window.__atshackSid, plus sessionStorage so a refresh on the same tab still finds the order.
   Checked by the send check in _tools (pay ids: no third-party request URL, body or Referer may carry one). */
(function () {
  try {
    var u = new URL(location.href), v = null, hit = false;
    ["session_id", "pay_session"].forEach(function (k) {
      var x = u.searchParams.get(k);
      if (x) {
        if (k === 'pay_session') window.__atshackPaySession = x;
        v = v || x;
        u.searchParams.delete(k);
        hit = true;
      }
    });
    var key = "atshack.paysid:" + location.pathname;
    if (hit) {
      try { sessionStorage.setItem(key, v); } catch (e) {}
      history.replaceState(history.state, "", u.pathname + u.search + u.hash);
    } else {
      // T-18: a fresh visit (link, typed address, new tab) must not reuse an old order id; only reload / back-forward does (an unknown type, as in browsers without navigation timing, counts as a reload).
      var nt = '';
      try { var nav = performance.getEntriesByType('navigation')[0]; nt = nav ? nav.type : ''; } catch (e) {}
      if (nt !== 'navigate') { try { v = sessionStorage.getItem(key); } catch (e) {} }
      else { try { sessionStorage.removeItem(key); } catch (e) {} }
    }
    window.__atshackSid = v || null;
  } catch (e) {}
})();
