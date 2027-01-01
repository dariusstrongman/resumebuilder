/* have-pro.js (12-30): a person who already has Pro is never sold Pro and never gets an error for asking.
   Known from the last visit (atshack:member) at the first frame, then read from their own subscription row; signed-out people are not touched.
   ATSMember.get()        -> promise of null or { plan: 'pro_monthly' | 'pro_yearly' | '', ends: 'Jan 14' or '' }
   ATSMember.tell(info)   the server just said has_pro: the page swaps to the plan now
   ATSMember.words(info)  "You have Pro, monthly."     ATSMember.change(info)  what is possible today for the other plan
   Pro buttons ([data-buy="pro"], #goProBtn) become "See your plan"; a second one beside it offers the other plan and says how that goes.
   Changing between monthly and yearly is off in the Stripe billing page (portal_config.py, read 12-30), so nothing here promises it. */
(function () {
  if (window.ATSMember) return;
  var KEY = 'sb-jjiizicwjldusuteffnb-auth-token', URL_ = 'https://jjiizicwjldusuteffnb.supabase.co', HOME = '/account.html#plan', SEEN = 'atshack:member', info = null, asked = null, sure = false, undo = [];
  function saved() { try { var t = JSON.parse(localStorage.getItem(KEY)); t = t && (t.currentSession || t); return t && t.access_token && t.user && t.user.id ? t : null; } catch (e) { return null; } }
  function load(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
  function other(i) { return i.plan === 'pro_yearly' ? 'pro_monthly' : 'pro_yearly'; }
  function name(p) { return p === 'pro_yearly' ? 'yearly' : p === 'pro_monthly' ? 'monthly' : ''; }
  function words(i) { var n = name(i && i.plan); return n ? 'You have Pro, ' + n + '.' : 'You have Pro.'; }
  function change(i) {
    var now = name(i.plan), next = name(other(i));
    if (i.ends) return 'Your ' + now + ' plan ends ' + i.ends + '. You can start ' + next + ' after that.';
    return 'You can’t change to ' + next + ' online yet. Cancel ' + now + ' in your account; you keep Pro until it ends, then start ' + next + '.';
  }
  async function read() {
    var t = saved(); if (!t) return null;
    if (!window.SUPABASE_PUBLISHABLE_KEY) await load('/auth-config.js');
    if (t.expires_at * 1000 < Date.now() + 30000) {   // an old sign-in is refreshed by Supabase itself, never by hand
      if (!window.supabase) await load('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
      var c = window.__sb || (window.__sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY)), s = await c.auth.getSession();
      t = s.data && s.data.session; if (!t) return null;
    }
    var r = await fetch(URL_ + '/rest/v1/subscriptions?select=plan,current_period_end,cancel_at_period_end&status=eq.active&order=created_at.desc&limit=1&user_id=eq.' + encodeURIComponent(t.user.id), { headers: { apikey: window.SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + t.access_token } });
    if (!r.ok) throw new Error('plan not read');
    var row = (await r.json())[0];
    if (!row || (row.plan !== 'pro_monthly' && row.plan !== 'pro_yearly')) return null;
    // the paid period is over: Pro may have ended, or renewed without this row hearing of it. Only the server can ask Stripe, so the buttons stay and it answers the press
    if (!sure && row.current_period_end && Date.parse(row.current_period_end) < Date.now()) return null;
    return { plan: row.plan, ends: row.cancel_at_period_end && row.current_period_end ? new Date(row.current_period_end).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '' };
  }
  function get() {
    if (!asked) asked = read().then(function (i) {
      if (!i && sure) return info;   // the server's word stands, whatever the row says
      if (!i) back(); info = i;
      try { if (i) localStorage.setItem(SEEN, JSON.stringify({ uid: saved().user.id, plan: i.plan, ends: i.ends })); else localStorage.removeItem(SEEN); } catch (e) {}
      if (i) draw(); return i;
    }, function () { asked = null; return info; });
    return asked;
  }
  // Pro has ended since the last visit: everything goes back to the buttons that sell it
  function back() { undo.splice(0).reverse().forEach(function (f) { f(); }); if (info) { info = null; document.dispatchEvent(new CustomEvent('atshack:member', { detail: null })); } }
  // The address of the plan instead of a checkout. Same look, same place; a resting or busy state goes with the old button.
  function link(b, text, quiet) {
    var a = document.createElement('a'), note = b.previousElementSibling, after = b.nextElementSibling;
    a.className = b.className.replace(/\bis-resting\b/, '').trim(); a.href = HOME; a.textContent = text; a.dataset.member = quiet ? 'other' : 'plan'; if (b.id) a.id = b.id;
    if (window.ATSNeed) ATSNeed.clear(b);
    if (note && note.matches('.resting,[data-buy-say]')) note.remove();
    if (after && after.matches('.trust-line')) { after.hidden = true; undo.push(function () { after.hidden = false; }); }
    b.memberLink = a; b.replaceWith(a); undo.push(function () { a.replaceWith(b); }); return a;
  }
  function say(at, text) { if (window.ATSNeed) return ATSNeed.say(at, text + ' ', { tone: 'info', stay: true }); load('/assets/need.js?v=20261230zz5').then(function () { ATSNeed.say(at, text + ' ', { tone: 'info', stay: true }); }); }
  function draw() {
    if (!info) return [];
    var made = [];
    if (!document.getElementById('memberCss')) {   // a member buys nothing here, so the checkout line goes with the button
      var css = document.createElement('style'); css.id = 'memberCss';
      css.textContent = '[data-member]+.trust-line,[data-member-line]~.trust-line,:has(>[data-member])+.trust-line{display:none!important}'; document.head.append(css); undo.push(function () { css.remove(); });
    }
    document.querySelectorAll('[data-buy="pro"],#goProBtn').forEach(function (b) {
      if (b.dataset.member || b.matches('fieldset')) return;
      var before = b.previousElementSibling, second = before && before.dataset && before.dataset.member === 'plan' || b.matches('.plan__more');
      if (second && !info.plan) return;
      var a = link(b, second ? 'Change to ' + name(other(info)) : 'See your plan', second);
      if (second) a.addEventListener('click', function (e) { e.preventDefault(); say(a, change(info)); });
      made.push(a);
    });
    document.querySelectorAll('.plan--pro,.pcard--pro').forEach(function (card) {
      var line = card.querySelector('.plan__for,.pcard__for'), own = card.querySelector('.pricing-toggle__btn[data-plan="' + info.plan + '"]'), toggle = card.querySelector('.pricing-toggle');
      if (line) { if (!line.dataset.member) { line.dataset.member = '1'; var was = line.textContent; undo.push(function () { line.textContent = was; line.removeAttribute('style'); delete line.dataset.member; }); } line.textContent = words(info); line.style.fontWeight = '700'; line.style.color = '#1D5C3A'; }
      if (!toggle || toggle.dataset.member) return;
      toggle.dataset.member = '1'; if (own && !own.matches('.pricing-toggle__btn--active')) own.click();
      toggle.addEventListener('click', function (e) {
        if (!info) return;
        var b = e.target.closest('[data-plan]'), a = card.querySelector('[data-member="plan"]'); if (!b || !a) return;
        if (b.dataset.plan === info.plan || !info.plan) { if (window.ATSNeed) ATSNeed.clear(a); } else say(a, change(info));
      });
    });
    var hero = document.querySelector('.phead .acts [data-member="plan"]');
    var said = document.querySelector('[data-member-line]'); if (said) said.textContent = words(info);
    if (hero && !said) { var p = document.createElement('p'); p.dataset.memberLine = ''; p.style.cssText = 'margin:0 0 12px;font-weight:700'; p.textContent = words(info); hero.closest('.acts').before(p); undo.push(function () { p.remove(); }); }
    var end = document.querySelector('.close [data-member="plan"]'), ask = end && end.closest('.close').querySelector('p');
    if (ask && !ask.dataset.member) { var asks = ask.textContent; ask.dataset.member = 'line'; ask.textContent = words(info) + ' Your resumes, your applications and your plan are in your account.'; undo.push(function () { ask.textContent = asks; delete ask.dataset.member; }); }
    document.dispatchEvent(new CustomEvent('atshack:member', { detail: info }));
    return made;
  }
  function tell(more) { sure = true; info = more || info || { plan: '', ends: '' }; asked = null; draw(); return get().then(function (i) { return i || info; }); }
  window.ATSMember = { get: get, tell: tell, words: words, change: change, now: function () { return info; } };
  function start() {
    var t = saved(); if (!t) return;
    try { var p = JSON.parse(localStorage.getItem(SEEN)); if (p && p.plan && p.uid === t.user.id) info = { plan: p.plan, ends: p.ends || '' }; } catch (e) {}
    if (info) draw(); get();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
