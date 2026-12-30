/* pay-quote.js (12-30): one short customer quote beside a pay button, word for word as it already stands on the site.
 *
 *   var q = ATSQuote.mount(host, { pay: button });      q.destroy();
 *
 * pay  the pay button it stands next to; a click there counts as a click for the quote. Left out: the [data-pay] button of the same form or section.
 *
 * QUOTES holds only what the home page shows under "What people told us after they sent theirs." Never write, shorten or improve one here:
 * scripts/test-sell-lines.mjs fails when a text or a name is not on that page exactly as it is below.
 * The same one stays for the whole visit. Needs ats-tokens.css and sell-lines.css. No network calls.
 */
(function (root) {
  'use strict';
  var SHOW = 'a';   // the one switch: 'a' ("Kris S., sent to ATSHack", as on the pricing page), 'b' ("Kris S.", as on the home page), '' = off

  var QUOTES = [
    { id: 'kris', text: '\u201cI didn\u2019t expect this to actually turn out so good!\u201d', name: 'Kris S.' },
    { id: 'malik', text: '\u201cman i wish i found this sooner\u201d', name: 'Malik B.' },
    { id: 'myah', text: '\u201cwooow this is cool!\u201d', name: 'Myah D.' }
  ];
  // Also on the site, left out here on purpose: Cameron S. (long, and about job offers) and Lonnie S. (about getting a job), because beside a
  // price they read like a promise; Jay G. (says nothing about the resume).
  var KEY = 'atshack:quote', here = null;

  function pick() {
    if (here) return here;
    var id = '';
    try { id = sessionStorage.getItem(KEY) || ''; } catch (e) {}
    here = QUOTES.filter(function (q) { return q.id === id; })[0] || QUOTES[Math.floor(Math.random() * QUOTES.length)];
    try { sessionStorage.setItem(KEY, here.id); } catch (e) {}
    return here;
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }

  function mount(host, opts) {
    if (!SHOW) return { destroy: function () {} };
    var q = pick(), box = el('figure', 'sl-quote'), said = el('blockquote'), seen = null;
    var near = (opts && opts.pay) || (host.closest && host.closest('form,section') || document).querySelector('[data-pay]');
    function count(what) { try { root.ATSAnalytics.track('sell_line_' + what, { block: 'quote', wording: SHOW, state: q.id }); } catch (e) {} }
    function clicked() { count('clicked'); }
    said.append(el('p', '', q.text));
    box.append(said, el('figcaption', '', SHOW === 'b' ? q.name : q.name + ', sent to ATSHack'));
    host.append(box);
    if (near) near.addEventListener('click', clicked);
    if (root.IntersectionObserver) {
      seen = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { seen.disconnect(); count('shown'); } }, { threshold: 0.5 });
      seen.observe(box);
    }
    return { destroy: function () { if (seen) seen.disconnect(); if (near) near.removeEventListener('click', clicked); box.remove(); } };
  }

  root.ATSQuote = { mount: mount, quotes: QUOTES };
})(typeof window === 'undefined' ? globalThis : window);
