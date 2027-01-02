/* assets/email-switch.js (01-01): "Emails about your applications" in Settings, under My answers: one switch for the two emails of our apply server. With and without Pro, because whoever once got such an email must
 * be able to switch it off. Shown only when that server sends them (choices.mail of GET me). The link in the emails, account.html?to=emails#answers, leads right here.
 * ATSEmailSwitch.open({ host, calls })   calls: assets/apply-calls.js */
(function (root) {
  'use strict';
  function el(tag, cls, words) { var n = document.createElement(tag); if (cls) n.className = cls; if (words) n.textContent = words; return n; }
  function sent() { return new URLSearchParams(root.location.search).get('to') === 'emails'; }
  function clean() { var q = new URLSearchParams(root.location.search); q.delete('to'); root.history.replaceState(root.history.state, '', root.location.pathname + (q.size ? '?' + q : '') + root.location.hash); }
  // in the middle of the screen and with the cursor. What loads above it pushes it down: it is brought back until the person does something, 20 seconds at most
  function land(card, field) {
    var on = true, seen = new ResizeObserver(go), acts = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    function go() { if (on && card.isConnected && card.getClientRects().length) card.scrollIntoView({ block: 'center', behavior: 'instant' }); }
    function stop() { on = false; seen.disconnect(); acts.forEach(function (a) { root.removeEventListener(a, stop, true); }); root.removeEventListener('hashchange', stop); }
    acts.forEach(function (a) { root.addEventListener(a, stop, { capture: true, passive: true }); }); root.addEventListener('hashchange', stop); setTimeout(stop, 20000);
    go(); field.focus({ preventScroll: true }); seen.observe(card.parentNode.parentNode);
  }
  var busy = null;
  function open(o) {
    if (busy || o.host.dataset.on) return busy || Promise.resolve();
    return busy = o.calls.me().then(function (a) { var c = a && a.choices; if (c && c.mail === true) { o.host.dataset.on = '1'; draw(o, c); } else if (sent()) clean(); }, function () {
      if (!sent()) return; var card = el('div', 'st-card g-card'), b = el('button', 'g-btn', 'Try again'); b.type = 'button'; b.addEventListener('click', function () { b.disabled = true; open(o); }); card.append(el('p', '', 'Your setting for emails did not load.'), b); o.host.replaceChildren(card); land(card, b);
    }).finally(function () { busy = null; });
  }
  function draw(o, c) {
    var card = el('div', 'st-card g-card'), tick = el('label', 'an-tick'), i = el('input'), said = el('p', 'pn-soft'); i.type = 'checkbox'; i.checked = c.mails !== false; i.dataset.key = 'mails'; said.setAttribute('role', 'status');
    i.addEventListener('change', async function () {
      var on = i.checked; i.disabled = true; said.textContent = '';
      try { var a = await o.calls.choices({ mails: on }); if (!a || a.ok !== true) throw 0; said.textContent = on ? 'On. At most one of each a day.' : 'Off. You get no more of these emails.'; } catch (e) { i.checked = !on; said.textContent = 'That was not saved. Check your connection and try again.'; }
      i.disabled = false; i.focus({ preventScroll: true });
    });
    tick.append(i, el('span', '', 'Send me these emails')); card.append(el('h2', 'g-h2', 'Emails about your applications'), el('p', '', 'One in the evening when we applied for you, and one when an application needs something from you. At most one of each a day.'), tick, said); o.host.replaceChildren(card);
    if (sent()) { clean(); land(card, i); }
  }
  root.ATSEmailSwitch = { open: open };
})(window);
