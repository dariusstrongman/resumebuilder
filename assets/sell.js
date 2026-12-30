/* sell.js (12-30): the offers around an order. One switch per offer; nothing here decides a price or a deadline, the server does. */
(function () {
  var ON = { deal: true, choice: true };
  var TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.4 3.2 3.2L13 4.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function count(step, offer, more) { if (window.ATSAnalytics) ATSAnalytics.track('sell_' + step, Object.assign({ offer: offer }, more || {})); }
  function spots(used, light) {
    var html = '<ol class="spots' + (light ? ' spots--light' : '') + '" aria-label="' + used + ' of 10 resumes used">';
    for (var i = 1; i <= 10; i++) html += '<li' + (i <= used ? ' class="is-used"' : '') + ' aria-hidden="true">' + (i <= used ? TICK : i) + '</li>';
    return html + '</ol>';
  }
  /* "Thursday at 1:12 AM", in the reader's own time; the deal is never longer than a day, so the day's name says it all */
  function when(iso) {
    var d = new Date(iso);
    return d.toLocaleDateString('en-US', { weekday: 'long' }) + ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }
  /* deal: { until, credit: '$1' | '$1.50' } from the server's answer for this order, or nothing. buy(): starts the $4 checkout. */
  function deal(box, offer, buy) {
    if (!box || !ON.deal || !offer || !(new Date(offer.until) > new Date())) return false;
    box.className = 'offer'; box.dataset.sell = 'deal';
    box.setAttribute('aria-labelledby', 'dealTitle');
    box.innerHTML = '<div><h2 id="dealTitle">That’s 1 job. Most people need more than 1.</h2>'
      + '<p class="offer__lead">Your ' + (offer.credit || '$1') + ' counts toward a 10-pack, today only. The code never expires.</p>' + spots(1) + '</div>'
      + '<div class="offer__buy"><p class="offer__price"><b>$4</b><span><strong>9 more resumes</strong>$0.44 each, letters included</span></p>'
      + '<button type="button" class="offer__btn" data-pay>Get 9 more for $4</button>'
      + '<p class="offer__err" role="alert" hidden></p><p class="offer__end">Ends ' + when(offer.until) + '. After that a 10-pack is $5.</p>'
      + '<p class="offer__pay">Pay once. Nothing renews. Free fix or refund if it breaks.</p></div>';
    var button = box.querySelector('button'), error = box.querySelector('.offer__err');
    button.addEventListener('click', function () {
      button.disabled = true; error.hidden = true; count('click', 'deal');
      Promise.resolve(buy()).catch(function (e) {
        error.textContent = (e && e.message) || 'Checkout did not open. Nothing was charged. Try again.'; error.hidden = false; button.disabled = false;
      });
    });
    setTimeout(function () { box.hidden = true; }, Math.min(new Date(offer.until) - new Date(), 2147483000));
    box.hidden = false; count('shown', 'deal');
    return true;
  }
  window.ATSSell = { on: ON, deal: deal, spots: spots, count: count, when: when };
})();
/* choice: how many resumes, on /tailor/. Single stays chosen until the person taps another one. */
(function () {
  var box = document.querySelector('[data-buy]');
  if (!box) return;
  if (!ATSSell.on.choice) { box.hidden = true; return; }
  var form = box.closest('form'), note = box.querySelector('.buy__note');
  var NOTES = {
    single: 'Pay once. Nothing renews.',
    pack: 'This resume is the first of your 10. Pay once. Nothing renews. Your code never expires.',
    pro: 'This resume is included. $15 renews each month. Cancel anytime.'
  };
  var LABEL = { pack: ['Tailor this + 9 more', 'Clean up this + 9 more', '$5.00'], pro: ['Start Pro', 'Start Pro', '$15 a month'] };
  function free() { return form.hasAttribute('data-free-tailoring'); }
  /* null while a code or a plan already covers this order: then nobody is asked how many to buy */
  ATSSell.pick = function () { return free() ? null : box.querySelector('input:checked').value; };
  ATSSell.price = function () { var p = ATSSell.pick(); return p && p !== 'single' ? LABEL[p][2] : ''; };
  ATSSell.label = function (cleanup) { var p = ATSSell.pick(); return p && p !== 'single' ? LABEL[p][cleanup ? 1 : 0] : ''; };
  function draw() {
    box.hidden = free();
    var pick = ATSSell.pick() || 'single';
    note.textContent = NOTES[pick];
    form.querySelectorAll('[data-lab]').forEach(function (lab) {
      if (!lab.dataset.plain) lab.dataset.plain = lab.textContent;
      lab.textContent = ATSSell.label(lab.dataset.lab === 'cleanup') || lab.dataset.plain;
    });
  }
  box.addEventListener('change', function () {
    ATSSell.count('click', 'choice', { choice: ATSSell.pick() });
    if (window.refreshPriceLabel) window.refreshPriceLabel();
    draw();
  });
  new MutationObserver(draw).observe(form, { attributes: true, attributeFilter: ['data-free-tailoring'] });
  draw();
  if (!box.hidden) ATSSell.count('shown', 'choice');
})();
