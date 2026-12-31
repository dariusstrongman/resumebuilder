/* assets/plan-page.js (12-31): Plan and billing: what the person has, what it costs, checkout, Stripe's pages, 10-packs and their codes, and the plan in the bar on every tab. Moved out of account.html as it was. Its HTML is #planView, #planPicker and #resumeModal in account.html.
 *
 * ATSPlanPage.mount(o)    o = { sb, user, sub: the newest row of subscriptions or null, isPro, proLeft, failed: the plan did not load, payFailed, packs: rows with uses left, credits: their sum, lifetime: every tailoring so far,
 *   wantsCancel: came from the link in the renewal notice, webhook, token() -> Promise of the sign-in token, rests() -> true while the writer rests (it says so itself), say(text, actions), fmtDate(d), windowStart(start, plan) -> start of the running month,
 *   left(n): how many are left was read again, drawn(): the plan was drawn anew }
 * It also paints #planTag (bar), #planLine, #proBadge and, in Settings, #goneCredits and #gonePro.
 * The look: assets/glide-account.css, assets/dash-plan.css. */
(function(root) {
  'use strict';
  function mount(o) {
    var sb = o.sb, user = o.user, sub = o.sub, isPro = o.isPro, proLeft = o.proLeft, planFailed = o.failed, payFailed = o.payFailed, lifetimeCount = o.lifetime, wantsCancel = o.wantsCancel, WEBHOOK = o.webhook, packToken = o.token, rests = o.rests, say = o.say, fmtDate = o.fmtDate, getCapWindowStart = o.windowStart;
    var packs = o.packs, totalCredits = o.credits, packTotalUses = packs.reduce(function(s, p) { return s + (p.uses_total || 10); }, 0) || 10;
    var planValue = document.getElementById('planValue');
    var planDetail = document.getElementById('planDetail');
    var planCta = document.getElementById('planCta');
    planCta.dataset.action = isPro || payFailed ? 'manage' : 'upgrade';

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
    planCta.addEventListener('click', function() {
        if (planCta.dataset.action === 'manage') openPortal(planCta); else openPlan(planCta);
    });
    if (wantsCancel && isPro && !sub.cancel_at_period_end) openPortal(planCta, 'cancel');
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
    document.getElementById('buyPackBtn').addEventListener('click', function() { buyPack(this); });
    document.getElementById('codeOpen').addEventListener('click', function() {
        var form = document.getElementById('settingsClaimForm'), on = form.hidden; form.hidden = !on; this.setAttribute('aria-expanded', String(on)); if (on) document.getElementById('claimCode').focus();
    });
    // Which one costs least for so many a month. The prices are the ones on /pricing.html, without a cover letter for the single ones.
    var pickN = document.getElementById('pickN');
    function paintPick() {
        var want = +pickN.value, n = Math.max(0, want - totalCredits), packs_ = Math.ceil(n / 10), one = n, pack = packs_ * 5, pro = 15, least = Math.min(one, pack, pro), spare = packs_ * 10 - n, say;
        var of = '$' + one + ' one at a time, $' + pack + ' with ' + (packs_ === 1 ? 'a 10-pack' : packs_ + ' 10-packs') + ', $15 with Pro.';
        if (!n) say = ['You have enough. ', 'Your ' + totalCredits + (totalCredits === 1 ? ' credit covers' : ' credits cover') + ' that, so there is nothing to buy.'];
        else if (one === least) say = ['Pay $1 each time. ', one === pack ? 'A 10-pack costs the same and leaves you ' + spare + ' credits.' : of];
        else if (pack === least && pro === least) say = ['Three 10-packs or Pro: $15 either way. ', (spare ? 'Packs leave you ' + spare + (spare === 1 ? ' credit. ' : ' credits. ') : '') + 'Pro also saves every resume here.'];
        else if (pack === least) say = [packs_ === 1 ? 'Take a 10-pack. ' : 'Take ' + packs_ + ' 10-packs. ', of + (spare ? ' Credits left over never expire.' : '')];
        else say = ['Go Pro. ', of];
        if (n && totalCredits) say[1] = 'For the ' + n + ' your credits don\u2019t cover: ' + say[1];
        var words = document.getElementById('pickSay'), strong = document.createElement('strong'); strong.textContent = say[0]; words.replaceChildren(strong, say[1]);
        document.getElementById('pickOut').textContent = want; pickN.setAttribute('aria-valuetext', want + (want === 1 ? ' resume' : ' resumes') + ' this month');
        [['packBest', 'packCard', n > 0 && pack === least && one !== least], ['proBest', 'planCard', n > 0 && pro === least]].forEach(function(b) { var on = b[2] && !document.getElementById('pickPart').hidden; document.getElementById(b[0]).hidden = !on; document.getElementById(b[1]).classList.toggle('is-best', on); });
        pickN.style.setProperty('--at', (want - 1) / 49);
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
            var again = document.createElement('button'); again.type = 'button'; again.id = 'planAgain'; again.className = 'submit-btn submit-btn--inline'; again.textContent = 'Start Pro again'; again.setAttribute('data-pay', 'covered');
            again.addEventListener('click', function() { openPlan(again); }); planCta.after(again);
        }
        var intent = new URLSearchParams(window.location.search).get('intent');
        if (intent !== 'pro_monthly' && intent !== 'pro_yearly') return;
        try {
            var url = new URL(window.location.href);
            url.searchParams.delete('intent');
            window.history.replaceState({}, '', url.toString());
        } catch(e) {}
        if (isPro && !over) { window.location.hash = '#plan'; say('You have Pro, ' + (sub.plan === 'pro_yearly' ? 'yearly' : 'monthly') + '. This is your plan.'); return; }
        startPlanCheckout(intent, planCta);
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
        modalDate.textContent = 'Uses remaining';
        modal.querySelector('.modal__panel').classList.add('modal__panel--pack');
        var rows = packs.map(function(p) {
            return '<div class="pack-list__row">'
                + '<div class="pack-list__main">'
                +   '<code class="pack-list__code">' + esc(p.code) + '</code>'
                +   '<span class="pack-list__uses">' + p.uses_remaining + ' of ' + (p.uses_total || 10) + ' uses remaining\u00a0· Never expires</span>'
                + '</div>'
                + '<button type="button" class="pack-list__copy" data-code="' + esc(p.code) + '">Copy code</button>'
                + '</div>';
        }).join('');
        modalBody.innerHTML = '<p class="pack-sum"><strong>' + totalCredits + ' of ' + packTotalUses + ' uses remaining</strong><span class="pack-sum__tag">Never expire</span></p>'
            + '<p class="modal__hint">To use a credit, paste a code into the promo field on the tailoring form. Each tailoring uses one credit.</p>'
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
        var soon = back ? back.replace(/, \d{4}$/, '') : 'your next billing month', stops = ends && back === renew, each = hasPack ? '1 credit' : '$1', note = '', num, of, when, plan, next;
        // what you have
        if (isPro) {
            plan = yearly ? 'Pro, yearly' : 'Pro, monthly'; num = proLeft; of = 'of 50 resumes left';
            when = (proLeft === 50 ? 'None used yet.' : (50 - proLeft) + ' used.') + (stops ? '' : back ? ' You get 50 new ones on ' + back + '.' : ' You get 50 new ones each billing month.');
            if (ends) note = 'You canceled. Pro stays on until ' + (renew || 'your paid time is over') + ', and you won\u2019t be charged again.';
            else if (proLeft === 0) note = 'You used all 50. Until ' + soon + ', each extra resume is ' + each + '.';
            next = ends ? (proLeft > 0 ? 'What is left is yours to use' + (renew ? ' until ' + renew.replace(/, \d{4}$/, '') : '') + '.' : '') : proLeft > 0 ? 'Found a job? Tailor your resume for it. It is included.' : '';
            if (!ends && proLeft > 0 && proLeft <= 5) note = proLeft + ' left. If you use ' + (proLeft === 1 ? 'it' : 'them') + ' up before ' + soon + ', each extra resume is ' + each + '.';
        } else if (payFailed) {
            plan = 'Pro, paused'; num = 'Your last payment didn\u2019t go through'; of = ''; when = 'Update your card and pay the open bill on Stripe\u2019s page. Pro comes back once it is paid.' + (hasPack ? ' Your ' + totalCredits + ' 10-pack credits still work.' : '');
        } else if (hasPack) { plan = packName; num = totalCredits; of = 'of ' + packTotalUses + ' credits left'; when = 'One credit is one tailored resume, with a cover letter if you want one. Credits never expire and nothing renews.'; next = totalCredits <= 2 ? 'Nearly used up. Use ' + (totalCredits === 1 ? 'it' : 'them') + ' when you find a job you like.' : 'Found a job? Use a credit on it.'; }
        else { plan = 'Pay as you go'; num = '$1'; of = 'for each tailored resume'; next = lifetimeCount ? 'Found another job? Tailor your resume for that one too.' : 'Start with one job you want.'; when = (lifetimeCount ? 'You have tailored ' + lifetimeCount + (lifetimeCount === 1 ? ' resume' : ' resumes') + ' so far. ' : '') + 'You have no plan, so nothing renews. Your PDF and Word file come by email.'; }
        $('planValue').textContent = plan; $('haveNum').textContent = num; $('haveOf').textContent = of; $('haveWhen').textContent = when; $('haveBig').classList.toggle('is-words', payFailed);
        $('haveNote').textContent = note; show('haveNote', !!note); $('haveNext').textContent = next || ''; show('haveNext', !!next); show('inclCard', isPro);
        var full = isPro ? 50 : packTotalUses, has = (isPro ? proLeft : totalCredits) || 0, bar = $('haveBar'); show('haveBar', isPro || hasPack && !payFailed); bar.setAttribute('aria-valuemax', full); bar.setAttribute('aria-valuenow', has); $('haveFill').style.width = Math.round(has / full * 100) + '%';
        show('payFix', payFailed); show('haveGo', !payFailed); $('haveGo').textContent = 'Tailor my resume' + (isPro && proLeft > 0 ? '' : hasPack ? '\u00a0· 1 credit' : '\u00a0· $1');
        // Pro: what it adds, or its bill
        var member = isPro || payFailed; $('buys').classList.toggle('is-bill', member); show('proSell', !member); show('bill', member); show('pickPart', !member); show('planMore', member); $('planCardH').textContent = member ? 'Your bill' : 'Pro';
        $('planDetail').textContent = ends ? 'Nothing more' : yearly ? '$99 a year' : '$15 a month';
        $('billNextL').textContent = payFailed ? 'Open bill' : ends ? 'Pro ends' : 'Next payment'; $('billNext').textContent = payFailed ? 'Waiting for your card' : renew ? (ends ? renew : (yearly ? '$99' : '$15') + ' on ' + renew) : 'See your bill on Stripe';
        $('planMore').textContent = ends ? 'After that, files are deleted 30 days after they were saved. Your saved resumes stay. To keep Pro, press Manage billing and turn it back on.' : 'Manage billing opens Stripe\u2019s secure page. Change your card, get receipts or cancel there.';
        planCta.textContent = member ? 'Manage billing' : 'Upgrade to Pro';
        // 10-packs
        show('packHave', hasPack); show('packSell', !hasPack && !member); show('buyPackBtn', !member); show('packCreditsView', hasPack); show('packDetail', hasPack || member);
        $('packCredits').textContent = totalCredits; $('packTotal').textContent = packTotalUses; $('packCardH').textContent = packs.length > 1 ? '10-packs' : '10-pack';
        $('packDetail').textContent = hasPack ? 'They never expire. To use one, paste your code when you tailor.' : 'Got a code from a receipt or a friend? Add it here and the credits belong to this account.';
        $('buyPackBtn').textContent = hasPack ? 'Buy another 10-pack\u00a0· $5' : 'Buy a 10-pack\u00a0· $5'; $('packCreditsView').textContent = packs.length > 1 ? 'Show my codes' : 'Show my code'; $('codeOpen').textContent = hasPack ? 'Add another code' : 'I have a code';
        paintPick();
        // Settings: what goes with the account
        show('goneCredits', hasPack); $('goneCredits').textContent = 'You have ' + totalCredits + ' unused 10-pack ' + (totalCredits === 1 ? 'credit' : 'credits') + '. Use them first.';
        show('gonePro', member && !ends); $('gonePro').textContent = 'You still have Pro. Cancel it first under Plan, Manage billing, so no new payment starts.';
        document.getElementById('proBadge').hidden = !isPro;
        // the one plan line, in the band
        var packLeft = totalCredits + ' of ' + packTotalUses + ' pack uses left';
        document.getElementById('planLine').textContent = planFailed ? 'We could not load your plan.'
            : isPro ? proLeft + ' of 50 tailorings left' + (hasPack ? '\u00a0· ' + packLeft : '')
            : hasPack ? packName + '\u00a0· ' + totalCredits + ' of ' + packTotalUses + ' uses left' : 'Pay as you go\u00a0· $1 per tailoring';
        // the plan at the top, on every tab. Unknown: nothing stands there, never a wrong plan. The prices are the ones on the Plan tab
        var tag = $('planTag'), left = isPro ? proLeft : totalCredits, kind = planFailed ? '' : isPro ? 'pro' : hasPack ? 'pack' : payFailed ? 'late' : 'free'; tag.hidden = !kind; tag.className = 'plan-tag plan-tag--' + kind;
        tag.textContent = kind === 'pro' ? left + ' left' : kind === 'pack' ? left + (left === 1 ? ' resume left' : ' resumes left') : kind === 'late' ? 'Pro is paused' : 'Get 10 for $5';
        if (kind === 'pro') { var word = document.createElement('i'); word.textContent = 'Pro'; tag.prepend(word, ' '); }
        tag.setAttribute('aria-label', kind === 'pro' ? 'Pro, ' + left + ' left this month. Your plan' : kind === 'free' ? 'Get 10 resumes for $5. Plans' : tag.textContent + '. Your plan');
        o.drawn();
    }
    paintPlan();
  }
  root.ATSPlanPage = { mount: mount };
})(window);
