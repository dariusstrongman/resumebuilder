/* assets/plan-page.js (12-31): Plan and billing: what the person has, what it costs, checkout, Stripe's pages, 10-packs and their codes, and the plan in the bar on every tab.
 * It draws its own page into #planView as soon as this file is read (frame), in the shape of the approved master; #planPicker and #resumeModal stand in account.html.
 *
 * ATSPlanPage.mount(o)    o = { sb, user, sub: the newest row of subscriptions or null, isPro, proLeft, failed: the plan did not load, payFailed, packs: rows with uses left, credits: their sum, lifetime: every tailoring so far,
 *   wantsCancel: came from the link in the renewal notice, webhook, token() -> Promise of the sign-in token, rests() -> true while the writer rests (it says so itself), say(text, actions), fmtDate(d), windowStart(start, plan) -> start of the running month,
 *   left(n): how many are left was read again, jobs() -> the person's jobs or null while they are not known, drawn(): the plan was drawn anew }
 * It also paints #planTag (bar), #planLine, #proBadge and, in Settings, #goneCredits and #gonePro. #planTag carries data-say: the line or two about the plan for the menu under the picture.
 * The look: assets/glide-account.css. */
(function(root) {
  'use strict';
  // The page itself. The remembered first frame of the last visit may already hold it (assets/so-attrib.js): then it stays as it is.
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>', GO = '<svg class="pl-go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  function frame() {
    var view = document.getElementById('planView'); if (!view || view.querySelector('.pl')) return;
    view.querySelector('.page-h h1').textContent = 'Plan and billing'; view.querySelector('.page-h p').id = 'planValue'; view.querySelector('.page-h p').textContent = '\u00a0';
    view.querySelector('.plan-real').innerHTML = '<div class="pl">'
      // Pro: what is left, and what came of it
      + '<section class="pl-have g-card" id="packCreditsCard" aria-label="What you have"><div class="pl-left">'
      + '<p class="pl-big" id="haveBig"><strong id="haveNum"></strong> <span id="haveOf"></span></p><div class="pl-bar" id="haveBar" role="progressbar" aria-labelledby="haveBig" aria-valuemin="0" hidden><i id="haveFill"></i></div><p id="haveWhen"></p>'
      + '<div class="pl-note" id="haveNote" hidden><b id="noteH"></b><span id="noteP"></span><button type="button" class="g-btn g-btn--main" id="noteBuy" data-pay="covered" hidden>Get 10 for $5</button><button type="button" class="g-btn g-btn--main" id="payFix" hidden>Fix my payment</button></div>'
      + '<div class="pl-note pl-note--calm" id="packMore" hidden><b id="packMoreH"></b><span id="packMoreP"></span></div></div>'
      + '<div class="pl-got" id="gotPart" aria-label="So far"><p>So far</p><div id="gotSentBox" hidden><b id="gotSent"></b><span id="gotSentW"></span></div><div><b id="gotMade"></b><span id="gotMadeW"></span></div><div id="gotTalkBox" hidden><b id="gotTalk"></b><span id="gotTalkW"></span></div></div></section>'
      // a 10-pack
      + '<section class="pl-ten g-card" id="packLeft" aria-label="What you have" hidden><div><b id="tenNum"></b><span id="tenSay"></span></div><a class="g-btn" id="haveGo" href="/tailor/" data-pay="covered">Tailor for a job</a></section>'
      // Pro: what is in it, and the bill
      + '<div class="pl-pro" id="billPart" hidden><section class="pl-list g-card" id="inclCard" aria-labelledby="inclH"><h2 class="g-h2" id="inclH">Included in your plan</h2><div id="inclList"></div></section>'
      + '<section class="pl-bill g-card" id="bill" aria-labelledby="billH"><h2 class="g-h2" id="billH">Billing</h2><p class="pl-next"><strong id="planDetail"></strong><span id="billNext"></span></p>'
      + '<div class="pl-act"><button type="button" class="g-btn" id="billGo">Manage billing</button><button type="button" class="pl-link" id="planStop">Cancel Pro</button><p id="planMore"></p></div></section></div>'
      // no plan or a 10-pack: the two things to buy
      + '<div class="pl-offers" id="buys" hidden><section class="pl-offer pl-offer--pro g-card" id="planCard" aria-labelledby="planCardH"><h2 class="g-h2" id="planCardH">Pro</h2><p class="pl-lead" id="proLead"></p>'
      + '<div class="pl-seg" role="group" aria-label="How you pay"><button type="button" data-plan="pro_monthly" aria-pressed="true">Monthly</button><button type="button" data-plan="pro_yearly" aria-pressed="false">Yearly, save $81</button></div>'
      + '<p class="pl-usd"><strong id="proUsd">$15</strong><span id="proPer">a month</span></p><button type="button" class="g-btn g-btn--go" id="planCta">Go Pro</button><p class="pl-fine" id="proTerms">Cancel anytime. Renews each month until then. Past months are not refunded.</p><ul id="proList"></ul></section>'
      + '<section class="pl-offer g-card" id="packCard" aria-labelledby="packCardH"><h2 class="g-h2" id="packCardH">10-pack</h2><p class="pl-lead" id="packLead"></p><div id="packSell"><p class="buy__price pl-usd"><strong>$5</strong><span>once</span></p></div>'
      + '<button type="button" class="g-btn" id="buyPackBtn" data-pay="covered">Get 10 resumes</button><div class="pl-code" id="codePart"><div class="pl-code__do"><button type="button" class="pl-link" id="packCreditsView" hidden>Show my code</button><button type="button" class="pl-link" id="codeOpen" aria-expanded="false" aria-controls="settingsClaimForm">I have a code</button></div>'
      + '<form id="settingsClaimForm" hidden><label class="visually-hidden" for="claimCode">10-pack code</label><div class="pl-code__row"><input type="text" id="claimCode" class="g-field" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="PACK-XXXX-XXXX" aria-describedby="claimMsg"><button type="submit" class="g-btn" id="claimPackBtn">Add</button></div><p class="pl-code__say" id="claimMsg" aria-live="polite">It is in your receipt email. The resumes then belong to this account.</p></form></div>'
      + '<p class="pl-what" id="packDetail">10 tailored resumes, each with a cover letter. They never expire.</p></section></div>'
      // which one costs least
      + '<section class="pl-pick g-card" id="pickPart" aria-labelledby="pickH" hidden><div><h2 class="g-h2" id="pickH"><label for="pickN">How many resumes this month?</label></h2><div class="pl-rng"><output id="pickOut" for="pickN">10</output><input type="range" id="pickN" min="1" max="50" step="1" value="10"></div><p id="pickSay"></p></div>'
      + '<div class="pl-cols" id="pickCols"><div id="colOne"><span>One at a time</span><div><i></i></div><b></b></div><div id="colPack"><span>10-pack</span><div><i></i></div><b></b></div><div id="colPro"><span>Pro</span><div><i></i></div><b></b></div></div><p class="visually-hidden" id="pickBest" aria-live="polite"></p></section>'
      + '<p class="trust-line" id="planTrust">Secure checkout by Stripe. Free fix or refund if it breaks. Questions? <a href="mailto:contact@atshack.com">contact@atshack.com</a></p></div>';
  }
  frame();

  function mount(o) {
    var sb = o.sb, user = o.user, sub = o.sub, isPro = o.isPro, proLeft = o.proLeft, planFailed = o.failed, payFailed = o.payFailed, lifetimeCount = o.lifetime, wantsCancel = o.wantsCancel, WEBHOOK = o.webhook, packToken = o.token, rests = o.rests, say = o.say, fmtDate = o.fmtDate, getCapWindowStart = o.windowStart;
    var packs = o.packs, totalCredits = o.credits, packTotalUses = packs.reduce(function(s, p) { return s + (p.uses_total || 10); }, 0) || 10;
    var planCta = document.getElementById('planCta'), billGo = document.getElementById('billGo'), marks = user.app_metadata || {};
    // what may be said about applying and about Jobs: only what this account has, or what is open to everybody with Pro
    var applies = !!window.ATS_APPLY && marks.apply === true || window.ATS_APPLY_LAUNCHED === true, finds = !!window.ATS_JOB_FEED && (window.ATS_JOB_FEED_FOR === 'everyone' || marks.job_feed === true);

    // Read the count again on tab return so a tailoring done in another
    // tab (or after navigating back from /success) shows up without a
    // manual reload. Throttled so rapid visibility flips don't hammer n8n.
    var lastCount = Date.now();
    async function refreshCount() {
        try {
            if (isPro) {
                var capWS = getCapWindowStart(sub && sub.current_period_start, sub && sub.plan);
                if (capWS) {
                    var proR = await sb.from('resumego_sessions').select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id).like('stripe_session_id', 'PRO:%').gte('created_at', capWS);
                    if (typeof proR.count === 'number') {
                        o.left(proLeft = Math.max(0, 50 - proR.count));
                        paintPlan();
                    }
                }
            }
        } catch (e) { /* keep last known values on failure */ }
    }
    document.addEventListener('atshack:made', refreshCount);      // a resume was tailored in this page (Tailor and apply): the number left is read again
    function maybeRefreshCount() {
        if (document.visibilityState !== 'visible') return;
        if (Date.now() - lastCount < 5000) return;
        lastCount = Date.now();
        refreshCount();
    }
    document.addEventListener('visibilitychange', maybeRefreshCount);
    window.addEventListener('pageshow', function(e) {
        // bfcache restore: visibilitychange may not fire
        if (e.persisted) maybeRefreshCount();
    });

    var planPicker = document.getElementById('planPicker');

    async function startPlanCheckout(plan, srcBtn) {
        if (rests()) return;
        var origHTML = srcBtn ? srcBtn.innerHTML : '';
        if (srcBtn) { srcBtn.disabled = true; srcBtn.innerHTML = '<span class="submit-btn__label">Redirecting…</span>'; }
        try {
            var r = await fetch(WEBHOOK, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'create_subscription', plan: plan, user_id: user.id, user_email: user.email, site_url: window.location.origin, access_token: await packToken() })
            });
            var d = await r.json();
            if (d.payment_url) {
                window.ATSAnalytics?.track('begin_checkout', { tool: 'pro', plan: plan, source: 'account' });
                window.location.href = d.payment_url;
                return;
            }
            // bought in another tab, or renewed without the row knowing (the server has just asked Stripe): the page opens on the plan it now has
            if (d.has_pro) { try { sessionStorage.setItem('atshack:has-pro', '1'); } catch (e2) {} window.location.hash = '#plan'; window.location.reload(); return; }
            ATSFail.box(ATSFriendlyError(d?.error, 'pay'));
        } catch(e) {
            ATSFail.box(ATSFriendlyError(e, 'pay'));
        }
        if (srcBtn) { srcBtn.disabled = false; srcBtn.innerHTML = origHTML; }
    }

    var planLastFocus = null;
    function openPlan(src) {
        planLastFocus = src || document.activeElement;
        planPicker.hidden = false;
        document.body.style.overflow = 'hidden';
        var c = planPicker.querySelector('input[name="planChoice"]:checked');
        if (c) c.focus();
    }
    function closePlan() {
        planPicker.hidden = true;
        document.body.style.overflow = '';
        if (planLastFocus && planLastFocus.focus) planLastFocus.focus();
    }
    window.addEventListener('hashchange', function() { if (!planPicker.hidden) closePlan(); });      // Back leaves the page: the window goes with it, never over another tab
    planPicker.addEventListener('click', function(e) { if (e.target.closest('[data-plan-close]')) closePlan(); });
    document.addEventListener('keydown', function(e) { if (!planPicker.hidden && e.key === 'Escape') closePlan(); });
    document.getElementById('planContinue').addEventListener('click', function() {
        var c = planPicker.querySelector('input[name="planChoice"]:checked');
        startPlanCheckout(c ? c.value : 'pro_monthly', this);
    });

    async function openPortal(btn, flow) {
        var lab = btn.querySelector('.submit-btn__label') || btn, orig = lab.textContent;
        btn.disabled = true; lab.textContent = 'Loading…';
        try {
            var r2 = await fetch(WEBHOOK, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'customer_portal', flow: flow, user_id: user.id, site_url: window.location.origin, access_token: await packToken() })
            });
            var d2 = await r2.json();
            if (d2.portal_url) { window.location.href = d2.portal_url; return; }
            ATSFail.box(ATSFriendlyError(d2?.error, 'billing'));
        } catch (e) {
            ATSFail.box(ATSFriendlyError(e, 'billing'));
        }
        btn.disabled = false; lab.textContent = orig;
    }
    // Same $5 pack checkout as the pricing page (mode buy_pack).
    async function buyPack(btn) {
        if (rests()) return;
        var lab = btn.querySelector('.submit-btn__label') || btn, orig = lab.textContent;
        btn.disabled = true; lab.textContent = 'Redirecting…';
        try {
            var r3 = await fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'buy_pack', access_token: await packToken() }) });
            var d3 = await r3.json();
            if (d3.payment_url) {
                window.ATSAnalytics?.track('begin_checkout', { tool: 'pack', source: 'account' });
                window.location.href = d3.payment_url;
                return;
            }
            ATSFail.box(ATSFriendlyError(d3?.error, 'pay'));
        } catch (e) {
            ATSFail.box(ATSFriendlyError(e, 'pay'));
        }
        btn.disabled = false; lab.textContent = orig;
    }

    document.getElementById('payFix').addEventListener('click', function() { openPortal(this); });
    billGo.addEventListener('click', function() { openPortal(billGo); });
    // canceling has its own words on the page: nobody has to guess that it is behind Manage billing. Canceled already: the same place turns it back on
    document.getElementById('planStop').addEventListener('click', function() { openPortal(this, sub && sub.cancel_at_period_end ? undefined : 'cancel'); });
    // Monthly or yearly: the choice and its refund terms stand on the page, and the button goes to the checkout with it
    var seg = document.querySelectorAll('.pl-seg button');
    function period(plan) { var y = plan === 'pro_yearly'; seg.forEach(function(b) { b.setAttribute('aria-pressed', String(b.dataset.plan === plan)); }); document.getElementById('proUsd').textContent = y ? '$99' : '$15'; document.getElementById('proPer').textContent = y ? 'a year' : 'a month'; document.getElementById('proTerms').textContent = y ? 'Cancel anytime. Renews each year until then. 10-day money-back guarantee.' : 'Cancel anytime. Renews each month until then. Past months are not refunded.'; var r = planPicker.querySelector('input[value="' + plan + '"]'); if (r) r.checked = true; }
    seg.forEach(function(b) { b.addEventListener('click', function() { period(b.dataset.plan); }); }); period('pro_monthly');
    planPicker.addEventListener('change', function(e) { if (e.target.name === 'planChoice') period(e.target.value); });
    planCta.addEventListener('click', function() { var on = document.querySelector('.pl-seg [aria-pressed=true]'); startPlanCheckout(on ? on.dataset.plan : 'pro_monthly', planCta); });      // chosen on this page already: not asked again
    if (wantsCancel && isPro && !sub.cancel_at_period_end) openPortal(billGo, 'cancel');
    document.getElementById('settingsClaimForm').addEventListener('submit', async function(ev) {
        ev.preventDefault();
        var btn = document.getElementById('claimPackBtn'), msg = document.getElementById('claimMsg'), code = (document.getElementById('claimCode').value || '').trim();
        msg.classList.remove('is-err'); if (!code) { msg.textContent = 'Paste the code from your receipt email first.'; msg.classList.add('is-err'); document.getElementById('claimCode').focus(); return; }
        btn.disabled = true;
        try {
            var cr = await fetch(WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'claim_pack', access_token: await packToken(), code: code }) });
            var cd = await cr.json();
            if (cd && cd.ok) { msg.textContent = 'Your 10-pack code is now on this account.'; setTimeout(function() { window.location.reload(); }, 900); return; }
            msg.textContent = ATSFriendlyError(cd?.error, 'codeClaim'); msg.classList.add('is-err');
        } catch (e) { msg.textContent = ATSFriendlyError(e, 'codeClaim'); msg.classList.add('is-err'); }
        btn.disabled = false;
    });
    ['buyPackBtn', 'noteBuy'].forEach(function(id) { document.getElementById(id).addEventListener('click', function() { buyPack(this); }); });
    document.getElementById('codeOpen').addEventListener('click', function() {
        var form = document.getElementById('settingsClaimForm'), on = form.hidden; glides(form.closest('.g-card'), function() { form.hidden = !on; }); this.setAttribute('aria-expanded', String(on)); if (on) document.getElementById('claimCode').focus();
    });
    function glides(node, change) { return window.ATSGlide ? ATSGlide.height(node, change) : change(); }
    // Which one costs least for so many a month. The prices are the ones on /pricing.html, without a cover letter for the single ones.
    var pickN = document.getElementById('pickN');
    function paintPick() {
        var want = +pickN.value, n = Math.max(0, want - totalCredits), packs_ = Math.ceil(n / 10), pack = packs_ * 5, pro = 15, least = Math.min(n, pack, pro), on = n > 0 && !document.getElementById('pickPart').hidden, tie = on && [n, pack, pro].filter(function(x) { return x === least; }).length > 1, say = '';
        if (!n) say = 'You have enough. Your ' + totalCredits + (totalCredits === 1 ? ' resume covers' : ' resumes cover') + ' that.';
        else if (totalCredits) say = 'Your ' + totalCredits + (totalCredits === 1 ? ' covers' : ' cover') + ' the first ' + (totalCredits === 1 ? 'one' : 'ones') + '. This is for the other ' + (n === 1 ? 'one' : n) + '.';
        document.getElementById('pickSay').textContent = say; document.getElementById('pickSay').classList.toggle('is-bare', !say); if (tie) { var same = document.createElement('span'); same.id = 'pickTie'; same.textContent = (say ? ' ' : '') + 'Two cost the same.' + (pack === least && packs_ * 10 > n ? ' What is left of a 10-pack never expires.' : ''); document.getElementById('pickSay').append(same); }      // on a phone the two green bars say it alone, so nothing under the slider moves
        document.getElementById('pickOut').textContent = want; pickN.setAttribute('aria-valuetext', want + (want === 1 ? ' resume' : ' resumes') + ' this month'); pickN.style.setProperty('--at', (want - 1) / 49);
        [['colOne', n], ['colPack', pack], ['colPro', pro]].forEach(function(c) {
            var row = document.getElementById(c[0]); row.classList.toggle('is-low', on && c[1] === least); row.querySelector('i').style.width = Math.max(2, c[1] / 50 * 100) + '%'; row.querySelector('b').textContent = '$' + c[1];
            if (c[0] === 'colPack') row.querySelector('span').textContent = packs_ > 1 ? packs_ + ' 10-packs' : '10-pack';
        });
        // for a screen reader: the bars in one sentence
        document.getElementById('pickBest').textContent = !on ? '' : 'Costs least: ' + [['one at a time', n], [packs_ > 1 ? packs_ + ' 10-packs' : 'a 10-pack', pack], ['Pro', pro]].filter(function(x) { return x[1] === least; }).map(function(x) { return x[0]; }).join(' or ') + ', $' + least + '.';
    }
    pickN.addEventListener('input', paintPick);

    // Auto-fire checkout when arriving from /success.html or /login.html with ?intent=
    (function() {
        var over = isPro && Date.parse(sub.current_period_end) < Date.now(), told = false;
        try { told = !!sessionStorage.getItem('atshack:has-pro'); sessionStorage.removeItem('atshack:has-pro'); } catch(e) {}
        var kept = document.getElementById('planAgain'); if (kept) kept.remove();   // the remembered first frame may still show it
        if (told) { say('You have Pro. Nothing was charged. This is your plan.'); return; }
        // The paid period is over: ended, or renewed without this row knowing. "Manage subscription" stays, and Pro can be bought; the server asks Stripe.
        if (over) {
            var again = document.createElement('button'); again.type = 'button'; again.id = 'planAgain'; again.className = 'g-btn g-btn--main'; again.textContent = 'Start Pro again'; again.setAttribute('data-pay', 'covered');
            again.addEventListener('click', function() { openPlan(again); }); billGo.after(again);
        }
        var intent = new URLSearchParams(window.location.search).get('intent');
        if (intent !== 'pro_monthly' && intent !== 'pro_yearly') return;
        try {
            var url = new URL(window.location.href);
            url.searchParams.delete('intent');
            window.history.replaceState({}, '', url.toString());
        } catch(e) {}
        if (isPro && !over) { window.location.hash = '#plan'; say('You have Pro, ' + (sub.plan === 'pro_yearly' ? 'yearly' : 'monthly') + '. This is your plan.'); return; }
        startPlanCheckout(intent, isPro ? billGo : planCta);
    })();


    // ── THE WINDOW FOR 10-PACK CODES ──────────────────────────────────────
    var modal = document.getElementById('resumeModal');
    var modalBody = document.getElementById('modalBody');
    var modalTitle = document.getElementById('modalTitle');
    var modalDate = document.getElementById('modalDate');

    function openModal() { modal.hidden = false; document.body.style.overflow = 'hidden'; }
    function closeModal() { modal.hidden = true; document.body.style.overflow = ''; }

    modal.addEventListener('click', function(e) {
        if (e.target.dataset && e.target.dataset.close) closeModal();
    });
    document.addEventListener('keydown', function(e) {
        if (modal.hidden) return;
        if (e.key === 'Escape') closeModal();
    });
    function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML.replace(/"/g, '&quot;'); }
    function openPacks() {
        modalTitle.textContent = 'Your 10-pack codes';
        modalDate.textContent = 'Resumes left';
        modal.querySelector('.modal__panel').classList.add('modal__panel--pack');
        var rows = packs.map(function(p) {
            return '<div class="pack-list__row">'
                + '<div class="pack-list__main">'
                +   '<code class="pack-list__code">' + esc(p.code) + '</code>'
                +   '<span class="pack-list__uses">' + p.uses_remaining + ' of ' + (p.uses_total || 10) + ' resumes left\u00a0· Never expires</span>'
                + '</div>'
                + '<button type="button" class="pack-list__copy" data-code="' + esc(p.code) + '">Copy code</button>'
                + '</div>';
        }).join('');
        modalBody.innerHTML = '<p class="pack-sum"><strong>' + totalCredits + ' of ' + packTotalUses + ' resumes left</strong><span class="pack-sum__tag">Never expire</span></p>'
            + '<p class="modal__hint">You do not need to type it while you are signed in: Tailor uses your 10-pack by itself, one for each resume.</p>'
            + '<div class="pack-list">' + rows + '</div>';
        modalBody.querySelectorAll('.pack-list__copy').forEach(function(b) {
            b.addEventListener('click', function() {
                navigator.clipboard.writeText(b.dataset.code).then(function() {
                    b.textContent = 'Copied';
                    b.classList.add('copied');
                    setTimeout(function() { b.textContent = 'Copy code'; b.classList.remove('copied'); }, 1500);
                });
            });
        });
        openModal();
    }
    document.getElementById('packCreditsView').addEventListener('click', openPacks);

    // "So far" is everything since the first day, all three counted the same way. What is not known is left out.
    function paintGot() {
        var $ = function(id) { return document.getElementById(id); }, list = null; try { list = o.jobs && o.jobs(); } catch (e) {}
        var sent = list && list.filter(function(j) { return j.stage !== 'saved' && (j.stage !== 'closed' || j.applied || j.reason); }).length, talk = list && list.filter(function(j) { return j.stage === 'interview' || j.stage === 'offer' || j.interview_at; }).length;
        $('gotMade').textContent = lifetimeCount; $('gotMadeW').textContent = (lifetimeCount === 1 ? 'resume' : 'resumes') + ' tailored';
        $('gotSentBox').hidden = $('gotTalkBox').hidden = !list; if (!list) return;
        $('gotSent').textContent = sent; $('gotSentW').textContent = (sent === 1 ? 'application' : 'applications') + ' in all'; $('gotTalk').textContent = talk; $('gotTalkW').textContent = talk === 1 ? 'interview' : 'interviews';
    }
    document.addEventListener('atshack:up', paintGot); document.addEventListener('atshack:tab', function(e) { if (e.detail === 'plan') paintGot(); });

    // Everything that shows the plan, drawn from one place so every screen says the same thing (12-11 frozen review 1-5).
    function paintPlan() {
        var $ = function(id) { return document.getElementById(id); }, show = function(id, on) { $(id).hidden = !on; };
        var hasPack = totalCredits > 0, yearly = !!sub && sub.plan === 'pro_yearly';
        var renew = sub && Date.parse(sub.current_period_end) > Date.now() ? fmtDate(sub.current_period_end) : ''; // a past date is a row not refreshed yet
        var ends = isPro && !!sub.cancel_at_period_end, packName = packs.length > 1 ? packs.length + ' × 10-pack codes' : '10-pack code';
        // A year is counted month by month (getCapWindowStart): the 50 come back a month after the count began, not when the year is over.
        var back = renew;
        if (isPro && yearly && renew) {
            var from = new Date(getCapWindowStart(sub.current_period_start, sub.plan)), next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, new Date(sub.current_period_start).getUTCDate(), from.getUTCHours(), from.getUTCMinutes()));
            if (next < new Date(sub.current_period_end)) back = fmtDate(next);
        }
        var day = function(d) { return Date.parse(d) - Date.now() < 300 * 864e5 ? d.replace(/, \d{4}$/, '') : d; };      // the year only when it is far away
        var soon = back ? day(back) : 'your next billing month', stops = ends && back === renew, member = isPro || payFailed, resumes = function(n) { return n === 1 ? ' resume' : ' resumes'; }, applyWords = !document.documentElement.hasAttribute('data-auto') ? ' Applying keeps going.' : ' Applying and Autopilot keep going.';
        // the line under the title
        $('planValue').textContent = planFailed ? '\u00a0' : payFailed ? 'Pro is paused.' : ends ? 'Pro, canceled. It stays on until ' + (renew ? day(renew) : 'your paid time is over') + '.' : isPro ? 'Pro, ' + (yearly ? '$99 a year' : '$15 a month') + '.' + (renew ? ' Next payment ' + day(renew) + '.' : '')
            : hasPack ? 'You have ' + (packs.length > 1 ? packs.length + ' 10-packs' : 'a 10-pack') + '. Nothing renews.' : 'You have no plan. Nothing renews.';
        show('packCreditsCard', member); show('billPart', member); show('packLeft', !member && hasPack); show('buys', !member); show('pickPart', !member);
        // Pro: what is left, one note when it matters, and the pack beside it
        $('haveBig').classList.toggle('is-words', payFailed); $('haveNum').textContent = payFailed ? 'Your last payment didn\u2019t go through' : isPro ? proLeft : ''; $('haveOf').textContent = isPro ? 'resume' + (proLeft === 1 ? '' : 's') + ' left of your 50 this month' : '';
        show('haveBar', isPro); $('haveBar').setAttribute('aria-valuemax', 50); $('haveBar').setAttribute('aria-valuenow', proLeft || 0); $('haveFill').style.width = (proLeft || 0) * 2 + '%';
        $('haveWhen').textContent = payFailed ? 'Update your card and pay the open bill on Stripe\u2019s page. Pro comes back once it is paid.' : stops ? 'What is left is yours to use until ' + soon + '.' : back ? '50 new ones on ' + soon : '50 new ones each billing month';
        var note = payFailed ? ['Pro is paused', 'Your saved resumes stay here.'] : ends ? ['You canceled', 'Pro stays on until ' + (renew ? day(renew) : 'your paid time is over') + ', and you won\u2019t be charged again.'] : isPro && proLeft <= 5 && !hasPack ? [proLeft ? proLeft + ' left until ' + soon : 'You used all 50', (proLeft ? 'After that, each' : 'Until ' + soon + ', each') + ' extra resume is $1.' + (applies ? applyWords : '')] : null;
        show('haveNote', !!note); if (note) { $('noteH').textContent = note[0]; $('noteP').textContent = note[1]; } $('haveNote').classList.toggle('pl-note--calm', ends); show('noteBuy', !!note && isPro && !ends); show('payFix', payFailed);
        show('packMore', member && hasPack); $('packMoreH').textContent = 'Plus ' + totalCredits + ' from your ' + (packs.length > 1 ? '10-packs' : '10-pack');
        $('packMoreP').textContent = (payFailed ? 'These still work.' : proLeft ? 'We use your 50 first, then these.' : 'Your 50 are used, so we use these now.') + ' They never expire, even if you cancel Pro. Tailor uses them by itself.';
        paintGot();
        // what is in Pro: only what this account has. The bill
        var incl = [applies ? ['We apply for you', 'Press Apply. We fill in the form and send it.', '#jobs'] : ['Every resume saved', 'Read it, change it or download it again.', '#resumes'], ['A resume for each job', '50 a month, PDF and Word, all saved.', finds ? '#resumes' : '/tailor/'], ['A cover letter with each', 'Included every time.', '#resumes'], finds ? ['Every job that fits', 'All of them, not 3 a day.', '#feed'] : ['A list that updates itself', 'Sent, replies and interviews, with a reminder to follow up.', '#jobs']];
        $('inclList').innerHTML = incl.map(function(x) { return '<a href="' + x[2] + '"><b>' + x[0] + '</b><span>' + x[1] + '</span>' + GO + '</a>'; }).join(''); show('inclCard', isPro);
        $('planDetail').textContent = payFailed ? 'Open bill' : ends ? 'Nothing more' : yearly ? '$99' : '$15'; $('billNext').textContent = payFailed ? 'Waiting for your card' : ends ? 'Pro ends' + (renew ? ' on ' + day(renew) : ' when your paid time is over') : renew ? 'Next payment on ' + day(renew) : 'See your next payment on Stripe';
        $('planMore').textContent = ends ? 'After that, your resumes stay until you delete them, and you can download them anytime. Your Applications list stays too, and you keep it up to date yourself. Changed your mind? Press Keep Pro.' : (payFailed ? '' : 'Renews each ' + (yearly ? 'year' : 'month') + ' until you cancel. ') + 'Your card and receipts are on Stripe, our payment company.'; show('planStop', isPro); $('planStop').textContent = ends ? 'Keep Pro' : 'Cancel Pro';
        // a 10-pack, and the two things to buy
        $('tenNum').textContent = totalCredits + ' of ' + packTotalUses + ' resumes left'; $('tenSay').textContent = totalCredits <= 2 ? 'Nearly used up. ' + (totalCredits === 1 ? 'It never expires' : 'They never expire') : 'They never expire'; $('haveGo').href = finds ? '#feed' : '/tailor/';
        $('proLead').textContent = applies ? 'We apply for you.' : 'A resume for every job you want.'; $('packLead').textContent = applies ? 'You send them yourself.' : 'For a few jobs.';
        $('proList').innerHTML = [finds ? 'Every job that fits, not 3 a day' : 'Every resume saved here, ready to edit or send again', '50 tailored resumes a month', 'A cover letter with each one', applies && 'We fill in the form and send it', 'Your Applications list updates itself and reminds you to follow up'].filter(Boolean).map(function(x) { return '<li>' + CHECK + x + '</li>'; }).join('');
        $('packDetail').textContent = '10 tailored resumes, each with a cover letter. They never expire.' + (finds ? ' Jobs stay at 3 a day.' : '') + ' Your Applications list is free.';      // who comes from a locked job must not buy this one for it
        $('buyPackBtn').textContent = hasPack ? 'Get 10 more' : 'Get 10 resumes';
        // codes: beside the thing they belong to
        var code = $('codePart'), home = member ? $('bill') : $('packCard'), after = member ? null : $('packDetail'); if (code.parentNode !== home) home.insertBefore(code, after); show('packCreditsView', hasPack); $('packCreditsView').textContent = packs.length > 1 ? 'Show my codes' : 'Show my code';
        planPicker.querySelector('.plan-modal__lead').textContent = (finds ? 'Every job that fits is open, and you get' : 'You get') + ' 50 tailored resumes a month, each with a cover letter.';
        paintPick();
        // Settings: what goes with the account
        show('goneCredits', hasPack); $('goneCredits').textContent = 'You have ' + totalCredits + (totalCredits === 1 ? ' resume' : ' resumes') + ' left in your 10-pack. Use ' + (totalCredits === 1 ? 'it' : 'them') + ' first.';
        show('gonePro', member && !ends); $('gonePro').textContent = 'You still have Pro. Cancel it first under Plan, Manage billing, so no new payment starts.';
        document.getElementById('proBadge').hidden = !isPro;
        // the one plan line, in the band
        var packLeft = totalCredits + ' of ' + packTotalUses + ' left in your 10-pack';
        document.getElementById('planLine').textContent = planFailed ? 'We could not load your plan.'
            : isPro ? proLeft + ' of 50 resumes left' + (hasPack ? '\u00a0· ' + packLeft : '')
            : hasPack ? packName + '\u00a0· ' + totalCredits + ' of ' + packTotalUses + ' resumes left' : 'No plan\u00a0· $1 for each resume';
        // the plan at the top, on every tab. Unknown: nothing stands there, never a wrong plan. The prices are the ones on the Plan tab
        // Pro with a pack: the month's 50 are counted first, once they are used it is the pack
        var onPack = isPro && !proLeft && hasPack, left = isPro && !onPack ? proLeft : totalCredits, tag = $('planTag'), kind = planFailed ? '' : isPro ? 'pro' : hasPack ? 'pack' : payFailed ? 'late' : 'free'; tag.hidden = !kind; tag.className = 'plan-tag plan-tag--' + kind + (isPro && !hasPack && proLeft <= 5 ? ' is-low' : '');
        tag.textContent = kind === 'pro' ? left + ' left' : kind === 'pack' ? left + (left === 1 ? ' resume left' : ' resumes left') : kind === 'late' ? 'Pro is paused' : '10 resumes for $5';
        if (kind === 'pro') { var word = document.createElement('i'); word.textContent = 'Pro'; tag.prepend(word, ' '); }
        tag.setAttribute('aria-label', onPack ? 'Pro, your 50 are used, ' + left + ' left in your 10-pack. Your plan' : kind === 'pro' ? 'Pro, ' + left + ' left this month. Your plan' : kind === 'free' ? 'Get 10 resumes for $5. Plans' : tag.textContent + '. Your plan');
        tag.dataset.say = kind === 'pro' ? proLeft + ' of 50 resumes left' + (hasPack ? '\n' + totalCredits + ' more in your ' + (packs.length > 1 ? '10-packs' : '10-pack') : '') : kind === 'pack' ? totalCredits + resumes(totalCredits) + ' left' : kind === 'late' ? 'Pro is paused' : kind ? 'No plan' : '';
        if (root.ATSDashTabs && ATSDashTabs.keep) ATSDashTabs.keep('plan', kind ? { cls: tag.className, pro: kind === 'pro', words: tag.lastChild.textContent, label: tag.getAttribute('aria-label'), say: tag.dataset.say } : null, o.user.id);
        o.drawn();
    }
    paintPlan(); root.ATSPlanPage.pro = isPro;      // for My answers in Settings
  }
  root.ATSPlanPage = { mount: mount };
})(window);
