/* pro-step.js (12-30): "Start Pro" goes straight on, from any page. Signed in: to Stripe. Not signed in: a small step on top of the page, then Stripe.
   ATSPro.start(plan, { email, back }) - plan 'pro_monthly' or 'pro_yearly'; back 'tailor' returns to /tailor/ after paying (default: the account page).
   Rejects with words for the person. Nothing on the page behind it is touched. ATSPro.pack({ email }) - the 10-pack, no account needed. */
(function () {
  if (window.ATSPro) return;
  var HOOK = 'https://n8n.stromation.com/webhook/resume-tailor', KEY = 'sb-jjiizicwjldusuteffnb-auth-token', SLOW = 'Stripe did not open. Nothing was charged.';
  function client() { return window.__sb || (window.__sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_PUBLISHABLE_KEY)); }
  async function session() {
    var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); saved = saved && (saved.currentSession || saved); } catch (e) {}
    if (!saved || !saved.access_token) return null;
    if (saved.expires_at * 1000 > Date.now() + 30000 && saved.user && saved.user.id) return saved;
    try { var fresh = await client().auth.getSession(); return (fresh.data && fresh.data.session) || null; } catch (e) { return null; }   // an old sign-in is refreshed, never sent expired
  }
  async function open(body, track) {
    var out;
    try {
      var res = await fetch(HOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ site_url: location.origin, return_to: /^\/tailor/.test(location.pathname) ? 'tailor' : '' }, body)), signal: AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined });
      out = await res.json();
    } catch (e) { throw new Error(SLOW); }
    // signed in to an account that already has Pro: nothing is sold, the page opens again with the plan on (what was typed is kept in its draft)
    if (out && out.has_pro) {
      if (body.return_to === 'tailor') { try { sessionStorage.setItem('atshack:has-pro', '1'); } catch (e) {} location.reload(); return new Promise(function () {}); }
      throw Object.assign(new Error('You have Pro.'), { hasPro: true });
    }
    if (!out || !out.payment_url) throw new Error((out && typeof out.error === 'string' && out.error.length < 160 && out.error) || SLOW);
    if (window.ATSAnalytics) ATSAnalytics.track('begin_checkout', track);
    location.assign(out.payment_url);
    await new Promise(function (done) { setTimeout(done, 20000); });   // the button stays busy until the page leaves
  }
  function ask(email, plan) {
    return new Promise(function (done, stop) {
      var box = document.createElement('dialog'), making = true, price = plan === 'pro_yearly' ? '$99 a year' : '$15 a month';
      box.className = 'pro-step'; box.setAttribute('aria-labelledby', 'proStepTitle');
      box.innerHTML = '<style>.pro-step{box-sizing:border-box;width:min(420px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;padding:26px 24px 22px;border:0;border-radius:16px;background:#fff;color:#141A2C;font:400 16px/1.5 var(--f-text,system-ui,sans-serif);box-shadow:0 30px 80px -20px rgba(11,31,58,.6)}'
        + '.pro-step::backdrop{background:rgba(11,31,58,.6)}.pro-step h2{margin:0 36px 6px 0;color:#0B1F3A;font:600 27px/1.15 var(--f-disp,Georgia,serif)}.pro-step p{margin:0}.pro-step label{display:block;margin:14px 0 5px;font-size:14px;font-weight:700}'
        + '.pro-step input{box-sizing:border-box;width:100%;min-height:48px;padding:10px 12px;border:1.5px solid #b6c1d4;border-radius:10px;font:inherit}.pro-step input:focus-visible,.pro-step button:focus-visible{outline:3px solid #FFB547;outline-offset:2px}'
        + '.pro-step__go{width:100%;min-height:52px;margin-top:16px;border:0;border-radius:12px;background:#FFB547;color:#0B1F3A;font-size:17px;font-weight:750;line-height:1.1;font-family:inherit;cursor:pointer}.pro-step__go:disabled{cursor:wait;filter:saturate(.6)}'
        + '.pro-step__line{display:flex;justify-content:space-between;gap:12px;margin-top:12px}.pro-step__line button{min-height:44px;padding:0;border:0;background:none;color:#2B4C86;font-size:14.5px;font-weight:600;font-family:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
        + '.pro-step__x{position:absolute;top:12px;right:12px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#4A546B;font-size:24px;line-height:1;cursor:pointer}</style>'
        + '<button type="button" class="pro-step__x" aria-label="Close">&times;</button><h2 id="proStepTitle">Start Pro, ' + price + '</h2><p>Pro is saved to your account, so make one first.</p>'
        + '<form novalidate><label for="proStepEmail">Email</label><input id="proStepEmail" type="email" autocomplete="email" autocapitalize="none" spellcheck="false"><label for="proStepPass">Password</label><input id="proStepPass" type="password" autocomplete="new-password">'
        + '<button class="pro-step__go" type="submit"></button><div class="pro-step__line"><button type="button" data-swap></button><button type="button" data-forgot hidden>Forgot password?</button></div></form>';
      document.body.append(box);
      var form = box.querySelector('form'), mail = box.querySelector('#proStepEmail'), pass = box.querySelector('#proStepPass'), go = box.querySelector('.pro-step__go'), swap = box.querySelector('[data-swap]'), forgot = box.querySelector('[data-forgot]'), finished = false;
      mail.value = email || '';
      function draw() { go.textContent = making ? 'Create account and continue' : 'Sign in and continue'; swap.textContent = making ? 'I have an account' : 'I need an account'; pass.autocomplete = making ? 'new-password' : 'current-password'; forgot.hidden = making; box.querySelector('p').textContent = making ? 'Pro is saved to your account, so make one first.' : 'Pro is saved to your account.'; }
      function mailOk() { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail.value.trim()); }
      function tell(words, field) { ATSNeed.say(go, words, { fields: field ? [field] : [], filled: function () { return field === mail ? mailOk() : field === pass ? pass.value.length >= 8 : false; } }); }
      swap.addEventListener('click', function () { making = !making; ATSNeed.clear(go); draw(); (mail.value ? pass : mail).focus(); });
      forgot.addEventListener('click', async function () {
        if (!mailOk()) return tell('Add your email, then press "Forgot password?" again.', mail);
        var res = await client().auth.resetPasswordForEmail(mail.value.trim(), { redirectTo: location.origin + '/reset-password.html' }).catch(function (e) { return { error: e }; });
        if (res.error) ATSNeed.say(go, 'The reset link was not sent. Try again in a minute.');
        else ATSNeed.say(go, 'Reset link sent. Check your email.', { tone: 'ok', stay: true });
      });
      form.addEventListener('submit', async function (event) {
        event.preventDefault();
        if (!mailOk()) return tell('Add your email to continue', mail);
        if (pass.value.length < (making ? 8 : 1)) return tell(making ? 'Choose a password with at least 8 characters' : 'Add your password to continue', pass);
        ATSNeed.clear(go); go.disabled = true; go.textContent = making ? 'Creating your account...' : 'Signing in...';
        var who = { email: mail.value.trim(), password: pass.value }, res;
        try {
          res = making ? await client().auth.signUp(who) : await client().auth.signInWithPassword(who);
          // someone who already has an account and typed its password is simply signed in
          if (making && (res.error || !(res.data && res.data.session))) { var known = await client().auth.signInWithPassword(who); if (!known.error) res = known; }
        } catch (e) { res = { error: e }; }
        go.disabled = false; draw();
        if (!res.error && res.data && res.data.session) { finished = true; box.close(); return done(res.data.session); }
        if (making && /already|registered|exists/i.test(String(res.error && res.error.message))) { making = false; draw(); return tell('This email has an account. Add its password.', pass); }
        tell(res.error && window.ATSFriendlyError ? ATSFriendlyError(res.error, making ? 'signUp' : 'signIn') : 'That did not work. Try again.', null);
      });
      box.querySelector('.pro-step__x').addEventListener('click', function () { box.close(); });
      box.addEventListener('close', function () { box.remove(); if (!finished) stop(Object.assign(new Error(''), { closed: true })); });   // closed by the person: no error to show
      draw(); box.showModal(); (mail.value ? pass : mail).focus();
    });
  }
  window.ATSPro = {
    start: async function (plan, options) {
      options = options || {};
      var who = (await session()) || (await ask(options.email, plan));
      await open({ mode: 'create_subscription', plan: plan, user_id: who.user.id, user_email: who.user.email, access_token: who.access_token, return_to: options.back || '' }, { tool: 'pro', plan: plan, source: options.source || 'button' });
    },
    pack: async function (options) {
      options = options || {}; var who = await session();
      await open({ mode: 'buy_pack', user_email: options.email || '', access_token: who ? who.access_token : '' }, { tool: 'pack', source: options.source || 'button' });
    }
  };
})();
