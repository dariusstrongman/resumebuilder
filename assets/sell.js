/* sell.js (12-30): the offers around an order. One switch per offer; nothing here decides a price or a deadline, the server does. */
(function () {
  var ON = { deal: true, choice: true, third: true };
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
  /* deal: { until, letter: true when the letter for this job comes with it } from the server's answer for this order, or nothing. buy(): starts the $4 checkout. */
  function deal(box, offer, buy) {
    if (!box || !ON.deal || !offer || !(new Date(offer.until) > new Date())) return false;
    box.className = 'offer'; box.dataset.sell = 'deal';
    box.setAttribute('aria-labelledby', 'dealTitle');
    box.innerHTML = '<div><h2 id="dealTitle">That’s 1 job. Do your next 9 for $0.44 each.</h2>'
      + '<p class="offer__lead">' + (offer.letter ? 'We also write the matching letter for this job. ' : '') + 'One code for 9 more resumes. It never expires.</p>' + spots(1) + '</div>'
      + '<div class="offer__buy"><p class="offer__price"><b>$4</b><span><strong>9 more resumes</strong>letters included</span></p>'
      + '<button type="button" class="offer__btn" data-pay>Get 9 more for $4</button>'
      + '<p class="offer__err" role="alert" hidden></p><p class="offer__end">Ends ' + when(offer.until) + '. After that a 10-pack is $5.</p>'
      + '<p class="offer__pay">Pay once. Nothing renews. Free fix or refund if it breaks.</p></div>';
    var button = box.querySelector('button'), error = box.querySelector('.offer__err');
    button.addEventListener('click', function () {
      button.disabled = true; error.hidden = true; count('click', 'deal');
      Promise.resolve(buy()).catch(function (e) {
        error.textContent = (e && e.message) || 'Checkout did not open. Nothing was charged. Try again.'; error.hidden = false;
        if (e && e.over) button.hidden = true; else button.disabled = false;   // ended: nothing left to press
      });
    });
    setTimeout(function () { box.hidden = true; }, Math.min(new Date(offer.until) - new Date(), 2147483000));
    box.hidden = false; count('shown', 'deal');
    return true;
  }
  /* Pro needs an account: signed in goes to Stripe, everyone else signs in first and the account page opens the checkout */
  async function startPro(source) {
    var saved = null, plan = 'pro_monthly';
    try { saved = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')); saved = saved && (saved.currentSession || saved); } catch (e) {}
    if (!saved || !saved.access_token) return location.assign('/login.html?next=' + encodeURIComponent('/account.html?intent=' + plan));
    if (!saved.user || !saved.user.id || !(saved.expires_at * 1000 > Date.now() + 30000)) return location.assign('/account.html?intent=' + plan);
    var res = await fetch('https://n8n.stromation.com/webhook/resume-tailor', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'create_subscription', plan: plan, user_id: saved.user.id, user_email: saved.user.email, site_url: location.origin, access_token: saved.access_token }) });
    var out = await res.json().catch(function () { return {}; });
    if (!out.payment_url) throw new Error(out.error || 'Checkout did not open. Nothing was charged. Try again.');
    if (window.ATSAnalytics) ATSAnalytics.track('begin_checkout', { tool: 'pro', plan: plan, source: source || 'checkout_choice' });
    location.assign(out.payment_url);
  }
  /* third: this person's third single in 7 days, as the server counted it. Pro first, the pack beside it. One offer on the page. */
  function third(box, offer, buyPack) {
    if (!box || !ON.third || !offer || !(offer.bought >= 3)) return false;
    box.className = 'offer'; box.dataset.sell = 'third'; box.setAttribute('aria-labelledby', 'thirdTitle');
    box.innerHTML = '<div><h2 id="thirdTitle">You’ve bought ' + Number(offer.bought) + ' this week.</h2>'
      + '<p class="offer__lead">Pro is 50 tailored resumes a month, letters included, plus every job email.</p></div>'
      + '<div class="offer__buy"><p class="offer__price"><b>$15</b><span><strong>a month</strong>$0.30 each</span></p>'
      + '<button type="button" class="offer__btn" data-pay>Get Pro for $15 a month</button>'
      + '<button type="button" class="offer__btn offer__btn--line" data-pay>Or 10 resumes, $5 once</button>'
      + '<p class="offer__err" role="alert" hidden></p><p class="offer__pay">Pro renews each month. Cancel anytime. The 10-pack never renews.</p></div>';
    var buttons = box.querySelectorAll('button'), error = box.querySelector('.offer__err');
    [function () { return startPro('third_single'); }, buyPack].forEach(function (go, i) {
      buttons[i].addEventListener('click', function () {
        buttons[0].disabled = buttons[1].disabled = true; error.hidden = true; count('click', 'third', { choice: i ? 'pack' : 'pro' });
        Promise.resolve(go()).catch(function (e) {
          error.textContent = (e && e.message) || 'Checkout did not open. Nothing was charged. Try again.'; error.hidden = false; buttons[0].disabled = buttons[1].disabled = false;
        });
      });
    });
    box.hidden = false; count('shown', 'third');
    return true;
  }
  window.ATSSell = { on: ON, deal: deal, third: third, startPro: startPro, spots: spots, count: count, when: when };
})();
/* choice: how many resumes. On /tailor/ the three tiles; on the checkout page behind it (tailor.html) the choice made there, with a way back to one.
   Single stays chosen until the person taps another one, and a choice is carried one step only: a reload starts at single again. */
(function () {
  var CARRY = 'atshack:buy';
  var LABEL = { pack: ['Tailor this + 9 more', 'Clean up this + 9 more', '$5.00'], pro: ['Start Pro', 'Start Pro', '$15 a month'] };
  var form = document.querySelector('form[data-go]') || document.getElementById('resumeForm');
  if (!form) return;
  var box = form.querySelector('[data-buy]'), carried = null;
  if (!ATSSell.on.choice) { if (box) box.hidden = true; return; }
  try { if (!box) carried = sessionStorage.getItem(CARRY) === 'pack' ? 'pack' : null; sessionStorage.removeItem(CARRY); } catch (e) {}
  if (!box && !carried) return;
  function free() { return form.hasAttribute('data-free-tailoring'); }
  /* null while a code or a plan already covers this order: then nobody is asked how many to buy */
  ATSSell.pick = function () { return free() ? null : box ? box.querySelector('input:checked').value : carried || 'single'; };
  ATSSell.price = function () { var p = ATSSell.pick(); return LABEL[p] ? LABEL[p][2] : ''; };
  ATSSell.label = function (cleanup) { var p = ATSSell.pick(); return LABEL[p] ? LABEL[p][cleanup ? 1 : 0] : ''; };
  ATSSell.carry = function () { try { if (ATSSell.pick() === 'pack') sessionStorage.setItem(CARRY, 'pack'); else sessionStorage.removeItem(CARRY); } catch (e) {} };
  if (!box) {   // the checkout page: what was chosen, and one press back to a single
    var line = document.createElement('p'), back = document.createElement('button');
    line.className = 'buy__note'; line.textContent = 'You chose 10 resumes: this one + 9 more, letters included. ';
    back.type = 'button'; back.className = 'buy__back'; back.textContent = 'Only this one';
    back.addEventListener('click', function () { carried = null; line.remove(); redraw(); });
    line.append(back); document.getElementById('submitBtn').before(line);
  }
  function redraw() { if (window.applyModeUI) window.applyModeUI(); else if (window.refreshPriceLabel) window.refreshPriceLabel(); if (box) draw(); }
  var NOTES = {
    single: '',
    letter: 'With the letter that is $1.50. All 10 with letters are $5.',
    pack: 'This resume is the first of your 10. The code for the rest never expires.',
    pro: 'This resume is included. $15 renews each month. Cancel anytime.'
  };
  function draw() {
    var code = !!(window.getPromoCode && window.getPromoCode());
    box.hidden = free() && !code;                 // Pro covers it: nothing to choose
    box.toggleAttribute('data-covered', code);    // a code covers it: the cards give way to "Code applied, 9 left"
    var pick = ATSSell.pick() || 'single', letter = form.querySelector('#coverLetter');
    box.querySelector('.buy__note').textContent = NOTES[pick === 'single' && letter && letter.checked ? 'letter' : pick];
    form.dataset.pick = pick;
    form.querySelectorAll('[data-lab]').forEach(function (lab) {
      if (!lab.dataset.plain) lab.dataset.plain = lab.textContent;
      lab.textContent = ATSSell.label(lab.dataset.lab === 'cleanup') || lab.dataset.plain;
    });
  }
  if (box) {
    box.addEventListener('change', function () { ATSSell.count('click', 'choice', { choice: ATSSell.pick() }); redraw(); });
    form.addEventListener('change', function (e) { if (e.target.id === 'coverLetter') draw(); });
    new MutationObserver(draw).observe(form, { attributes: true, attributeFilter: ['data-free-tailoring'] });
    document.addEventListener('atshack:promo', draw);
    if (!free()) ATSSell.count('shown', 'choice');
  }
  redraw();
})();
