/* account-api.js (12-28): the API section of the account page (#api): create a key, see the balance, buy credits, replace the key.
   The API checks the visitor's Supabase login on every call and emails an 8-digit code before it shows or makes a key.
   A full key lives only in this page's memory: never in the address, storage, analytics or the console.
   account.html calls ATSAccountApi.open(sb, {paid}) when the section opens and .close() when it is left. */
(function () {
    'use strict';
    // One constant (api.html shows the same address in its quickstart).
    var API_BASE = 'https://atshack-api.mangoocean-8a40e460.eastus2.azurecontainerapps.io';
    var WAIT = 75000;            // the server sleeps when idle and needs about 30 s to wake
    var CREDITS_BEFORE = 'atshack.apiCreditsBefore';
    var NAMES = { tailor: 'Tailor', cover: 'Cover letter', grade: 'Grade' };
    var TEXT = {
        wrong_code: 'That code is not right. Check the email and try again.',
        code_expired: 'That code has expired. Send a new one.',
        mail_unavailable: 'We could not send the email. Try again in a minute.',
        rate_limited: 'Too many tries. Wait a while, then try again.',
        paid_blocked: 'Paid calls are stopped on this key after a refund or dispute. Email contact@atshack.com.',
        key_revoked: 'This key was turned off. Email contact@atshack.com.',
        billing_opens_soon: 'Buying credits opens soon.',
        billing_unavailable: 'Checkout is not available right now. Try again in a few minutes.',
        email_not_allowed: 'This account uses a throwaway email address. API keys need a permanent one.',
        email_not_confirmed: 'Confirm your account email first, then come back here.'
    };
    var OOPS = 'Something went wrong on our side. Try again in a few minutes.';
    var UNREACHED = 'We could not reach the API. Check your connection and try again.';

    var sb, root, note, account = null, newKey = null, idle = false, run = 0, pollTimer = null;

    function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML.replace(/"/g, '&quot;'); }
    function $(sel) { return root.querySelector(sel); }
    function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
    function day(iso) { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    function problem(e) { return TEXT[e && e.code] || (e && e.code === 'unreached' ? UNREACHED : OOPS); }
    function button(id, label, kind) {
        return '<button type="button" class="submit-btn submit-btn--inline' + (kind || '') + '" id="' + id + '"><span class="submit-btn__label">' + label + '</span></button>';
    }
    var LIGHT = ' submit-btn--light';

    // ---- talking to the API ------------------------------------------------------------
    async function loginToken(fresh) {
        var res = fresh ? await sb.auth.refreshSession() : await sb.auth.getSession();
        return (res && res.data && res.data.session && res.data.session.access_token) || '';
    }
    /* Resolves with the JSON body; rejects with {code}. A read is retried until the server is awake. A write is sent once. */
    async function call(method, path, body) {
        var ends = Date.now() + WAIT, refreshed = false;
        for (;;) {
            var token = await loginToken(false);
            if (!token) throw { code: 'login' };
            var ctl = new AbortController();
            var timer = setTimeout(function () { ctl.abort(); }, Math.max(0, ends - Date.now()));
            var headers = { Authorization: 'Bearer ' + token };
            if (body) headers['Content-Type'] = 'application/json';
            var res = null, data = null;
            try {
                res = await fetch(API_BASE + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal, credentials: 'omit', cache: 'no-store' });
                data = await res.json();
            } catch (e) { data = null; }
            clearTimeout(timer);
            if (res && res.ok && data) return data;
            if (res && res.status === 401) {
                if (refreshed) throw { code: 'login' };
                refreshed = true;
                await loginToken(true);
                continue;
            }
            if (data && data.error) throw { code: data.error.code };
            if (method !== 'GET' || Date.now() + 3000 >= ends) throw { code: 'unreached' };
            await wait(3000);
        }
    }

    // ---- screens -----------------------------------------------------------------------
    function say(text, bad) { note.textContent = text || ''; note.className = 'api-note' + (bad ? ' is-err' : ''); }
    function show(html, isIdle) { idle = !!isIdle; root.innerHTML = html; }

    // Same skeleton as the one already in account.html, so opening the tab is one swap. The words appear only when the wait is long.
    var SKELETON = '<div class="account-section sk-api" aria-hidden="true"><i class="sk sk--h"></i><i class="sk"></i><i class="sk sk--mid"></i><i class="sk sk--btn"></i></div><div class="account-section sk-api sk-api--more" aria-hidden="true"><i class="sk sk--h"></i><i class="sk sk--box"></i><i class="sk sk--mid"></i><i class="sk sk--box"></i></div>';
    function showWaiting() {
        if (!$('.api-wait')) show('<div class="api-wait">' + SKELETON + '<p class="api-wait__msg" id="apiWaitMsg" role="status"></p></div>');
        var mine = run;
        setTimeout(function () {
            if (mine === run && $('#apiWaitMsg')) $('#apiWaitMsg').textContent = 'Waking up the API. This can take about 30 seconds.';
        }, 3000);
    }

    function showProblem(e) {
        var login = e && e.code === 'login';
        var fixed = e && (e.code === 'email_not_allowed' || e.code === 'email_not_confirmed');
        show('<div class="account-section settings-card"><h2 class="settings-card__h">' +
            (login ? 'Sign in again' : fixed ? 'This account cannot have a key yet' : 'The API did not answer') + '</h2>' +
            '<p class="api-p" role="alert">' + (login ? 'Your sign-in has expired.' : problem(e)) + '</p>' +
            (login ? '<a class="submit-btn submit-btn--inline" href="/login.html?next=' + encodeURIComponent('/account.html?view=api') + '">Sign in</a>'
                : fixed ? '' : button('apiRetry', 'Try again')) + '</div>');
        if ($('#apiRetry')) $('#apiRetry').addEventListener('click', function () { load(); });
    }

    function showEmpty() {
        show('<div class="account-section settings-card"><h2 class="settings-card__h">Use ATSHack from your own app</h2>' +
            '<p class="api-p">Send a resume and a job posting. Get back a tailored resume, a grade or a cover letter.</p>' +
            '<p class="api-p"><b>20 free calls, no card.</b> We email you a code first, to check the address is yours.</p>' +
            '<div class="api-acts">' + button('apiCreate', 'Create my API key') + '<a class="api-a" href="/api#quickstart" target="_blank" rel="noopener">See the quickstart</a></div>' +
            '<p class="api-msg" id="apiMsg" role="alert"></p>' +
            '<p class="api-fine">Already have a key from an email link? This opens the same key and balance.</p></div>', true);
        $('#apiCreate').addEventListener('click', function (e) { sendCode(e.currentTarget, 'open'); });
    }

    async function sendCode(btn, purpose) {
        var label = btn.querySelector('.submit-btn__label') || btn, before = label.textContent, mine = run, msg = $('#apiMsg');
        idle = false; btn.disabled = true; label.textContent = 'Sending the code'; msg.textContent = '';
        try {
            await call('POST', '/v1/account/code', { action: purpose });
            if (mine === run) showCode(purpose);
        } catch (e) {
            if (mine !== run) return;
            if (e.code === 'login') return showProblem(e);
            btn.disabled = false; label.textContent = before; msg.textContent = problem(e);
        }
    }

    function showCode(purpose) {
        var swap = purpose === 'replace';
        show('<form class="account-section settings-card" id="apiCodeForm" novalidate><h2 class="settings-card__h">Enter your code</h2>' +
            (swap ? '<p class="api-p">We emailed an 8-digit code to the address your key was made with. It works for 15 minutes. Your old key stops working when you enter it.</p>'
                // True with and without a key: the page never says whether one exists, or shows another address.
                : '<p class="api-p">We emailed you an 8-digit code. It works for 15 minutes.</p><p class="api-p">If you already made a key, it goes to the email you used for that key. If not, it goes to <b class="api-break">' + esc(account.email) + '</b>.</p>') +
            '<label class="account-row__label" for="apiCode">Code</label>' +
            '<div class="api-code"><input type="text" id="apiCode" class="email-input" inputmode="numeric" autocomplete="one-time-code" maxlength="8" spellcheck="false" aria-describedby="apiMsg">' +
            '<button type="submit" class="submit-btn submit-btn--inline"><span class="submit-btn__label">' + (swap ? 'Replace key' : 'Continue') + '</span></button></div>' +
            '<p class="api-msg" id="apiMsg" role="alert"></p>' +
            '<div class="api-links"><button type="button" class="api-text" id="apiResend">Send a new code</button><button type="button" class="api-text" id="apiCancel">Cancel</button></div><p class="api-fine">No email after a few minutes? Check spam, or write to contact@atshack.com.</p></form>');
        var input = $('#apiCode'), msg = $('#apiMsg'), btn = $('#apiCodeForm button[type=submit]'), label = btn.firstChild, mine = run;
        input.focus();
        input.addEventListener('input', function () { input.value = input.value.replace(/\D/g, ''); });
        $('#apiCancel').addEventListener('click', function () { showAccount(); });
        $('#apiResend').addEventListener('click', function (e) { sendCode(e.currentTarget, purpose); });
        $('#apiCodeForm').addEventListener('submit', async function (e) {
            e.preventDefault();
            if (btn.disabled) return;
            if (!/^\d{8}$/.test(input.value)) { msg.textContent = 'Enter the 8 digits from the email.'; input.focus(); return; }
            var before = label.textContent;
            btn.disabled = true; $('#apiCancel').disabled = $('#apiResend').disabled = true; label.textContent = 'Checking'; msg.textContent = '';
            try {
                var done = await call('POST', swap ? '/v1/account/key/replace' : '/v1/account/key', { code: input.value });
                account = done.account; newKey = done.api_key;
                if (mine !== run) return;
                say(newKey ? '' : 'This email already had a key, so nothing changed. If you lost it, replace it below.');
                showAccount();
                if ($('#apiNewKey')) $('#apiNewKey').focus();
            } catch (err) {
                if (mine !== run) return;
                if (err.code === 'login') return showProblem(err);
                // No answer: the key may have been made. Read the account again instead of guessing.
                if (err.code === 'unreached') { say('We lost the connection. If your key was changed and you did not see it, replace it below.', true); return load(true); }
                btn.disabled = false; $('#apiCancel').disabled = $('#apiResend').disabled = false; label.textContent = before;
                msg.textContent = problem(err); input.select();
            }
        });
    }

    function callRow(c) {
        var cost = !c.succeeded ? 'Not charged' : c.free_call ? 'Free call' : plural(c.credits, 'credit');
        return '<li><span class="api-call__what">' + esc(NAMES[c.type] || c.type) + (c.succeeded ? '' : ' <em>failed</em>') + '</span>' +
            '<span class="api-call__when">' + esc(day(c.at)) + '</span><span class="api-call__cost">' + cost + '</span></li>';
    }

    function showAccount() {
        var k = account && account.key;
        if (window.ATSDashShape) window.ATSDashShape({ key: k ? 1 : 0 });
        if (!k) return showEmpty();
        var html = '<div class="account-section settings-card"><h2 class="settings-card__h">Your key</h2>';
        if (newKey) {
            html += '<div class="api-new"><p class="api-new__h"><b>Copy your key now.</b> It is shown once. When you leave or refresh this page, it is gone.</p>' +
                '<div class="api-new__row"><code id="apiNewKey" tabindex="-1">' + esc(newKey) + '</code>' + button('apiCopy', 'Copy') + '</div></div>';
        }
        html += '<div class="account-row api-keyrow"><div><p class="account-row__label">API key</p><p class="account-row__value"><code>' + esc(k.prefix) + '&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;' + esc(k.last4 || '') + '</code></p>' +
            (k.created_at ? '<p class="api-fine">Created ' + esc(day(k.created_at)) + '</p>' : '') + '</div>' +
            (k.active ? button('apiReplace', 'Replace key', LIGHT) : '') + '</div>';
        if (k.active) {
            html += '<div class="api-confirm" id="apiConfirm" hidden><p class="api-p"><b>Replace this key?</b> Apps that use the old key stop working. Your balance and history stay. We email you a code to confirm.</p>' +
                '<div class="api-acts">' + button('apiReplaceGo', 'Email me a code') + button('apiReplaceNo', 'Keep my key', LIGHT) + '</div><p class="api-msg" id="apiMsg" role="alert"></p></div>' +
                '<p class="api-p api-start">New to the API? <a class="api-a" href="/api#quickstart" target="_blank" rel="noopener">Make your first call</a></p>';
        } else html += '<p class="api-msg">' + TEXT.key_revoked + '</p>';
        html += '</div>';

        var out = k.free_calls_left === 0 && k.credits === 0;
        html += '<div class="account-section settings-card"><h2 class="settings-card__h">Balance</h2><dl class="api-bal">' +
            '<div><dt>Free calls left</dt><dd>' + k.free_calls_left + '</dd></div><div><dt>Credits</dt><dd id="apiCredits">' + k.credits + '</dd></div></dl>' +
            (k.credits_reserved ? '<p class="api-fine">' + plural(k.credits_reserved, 'more credit') + ' held by calls that are still running.</p>' : '') +
            (k.paid_blocked ? '<p class="api-msg">' + TEXT.paid_blocked + '</p>'
                : out && k.active ? '<p class="api-p api-out"><b>You are out of calls.</b> Load credits to keep going.</p>' : '');
        if (k.active && !k.paid_blocked) {
            html += '<h3 class="api-h3">Load credits</h3>';
            if (k.can_buy) {
                html += '<ul class="api-packs">' + account.packs.map(function (p) {
                    var usd = '$' + p.usd_cents / 100;
                    return '<li><span class="api-pack__usd">' + usd + '</span><span class="api-pack__cr">' + p.credits + ' credits</span>' +
                        '<button type="button" class="submit-btn submit-btn--inline" data-pack="' + esc(p.pack) + '" aria-label="Buy ' + p.credits + ' credits for ' + usd + '"><span class="submit-btn__label">Buy</span></button></li>';
                }).join('') + '</ul><p class="api-msg" id="apiBuyMsg" role="alert"></p>';
            } else html += '<p class="api-p">' + TEXT.billing_opens_soon + '</p>';
            html += '<p class="api-fine">1 credit is $0.25. A tailored resume uses ' + account.credit_cost.tailor + ', a grade ' + account.credit_cost.grade + ', a cover letter ' + account.credit_cost.cover +
                '. Free calls go first. Failed calls are free. You pay once through Stripe. No subscription.</p>';
        }
        html += '</div><div class="account-section settings-card"><h2 class="settings-card__h">Recent calls</h2>' +
            (k.recent.length ? '<ul class="api-calls">' + k.recent.map(callRow).join('') + '</ul>' : '<p class="api-p api-none">No calls yet.</p>') + '</div>';
        show(html, true);
        wire();
    }

    function wire() {
        if ($('#apiCopy')) $('#apiCopy').addEventListener('click', copyKey);
        if ($('#apiReplace')) {
            var box = $('#apiConfirm');
            $('#apiReplace').addEventListener('click', function () { box.hidden = false; idle = false; this.disabled = true; $('#apiReplaceGo').focus(); });
            $('#apiReplaceNo').addEventListener('click', function () { box.hidden = true; idle = true; $('#apiReplace').disabled = false; $('#apiReplace').focus(); });
            $('#apiReplaceGo').addEventListener('click', function (e) { sendCode(e.currentTarget, 'replace'); });
        }
        root.querySelectorAll('[data-pack]').forEach(function (b) { b.addEventListener('click', function () { buy(b); }); });
    }

    async function copyKey() {
        var label = $('#apiCopy .submit-btn__label'), code = $('#apiNewKey'), done = false;
        try { await navigator.clipboard.writeText(newKey); done = true; } catch (e) { /* select it instead */ }
        if (!done) { var r = document.createRange(); r.selectNodeContents(code); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        label.textContent = done ? 'Copied' : 'Selected';
        setTimeout(function () { label.textContent = 'Copy'; }, 2500);
    }

    async function buy(btn) {
        var all = root.querySelectorAll('[data-pack]'), label = btn.querySelector('.submit-btn__label'), msg = $('#apiBuyMsg'), mine = run;
        idle = false; msg.textContent = ''; label.textContent = 'Opening';
        all.forEach(function (b) { b.disabled = true; });
        try {
            var out = await call('POST', '/v1/account/checkout', { pack: btn.getAttribute('data-pack') });
            if (mine !== run) return;
            try { sessionStorage.setItem(CREDITS_BEFORE, String(account.key.credits)); } catch (e) {}
            window.location.href = out.checkout_url;
        } catch (e) {
            if (mine !== run) return;
            if (e.code === 'login') return showProblem(e);
            idle = true; label.textContent = 'Buy'; msg.textContent = problem(e);
            all.forEach(function (b) { b.disabled = false; });
        }
    }
    // Back from Stripe with the Back button: the browser can show the page as it was left.
    window.addEventListener('pageshow', function (e) { if (e.persisted && root && account && !idle && root.querySelector('[data-pack]:disabled')) showAccount(); });

    // ---- after paying: the credits come from Stripe's message to the API, so look a few times --------------
    function watchCredits() {
        var before = null, tries = 0, mine = run;
        try { before = sessionStorage.getItem(CREDITS_BEFORE); sessionStorage.removeItem(CREDITS_BEFORE); } catch (e) {}
        function arrived() { return before !== null && account && account.key && account.key.credits > Number(before); }
        function done() { say('Your credits are here.'); }
        if (arrived()) return done();
        say('Thanks. Your credits arrive within a minute. This page updates by itself.');
        (function next() {
            pollTimer = setTimeout(async function () {
                try {
                    var fresh = await call('GET', '/v1/account/key');
                    if (mine !== run) return;
                    account = fresh;
                    if (idle) showAccount();
                } catch (e) { if (mine !== run) return; }
                if (arrived()) return done();
                if (++tries < 18) return next();
                say('If your new credits are not in the balance below, email contact@atshack.com with your Stripe receipt.');
            }, 5000);
        })();
    }

    async function load(keepNote, paid) {
        var mine = ++run;
        clearTimeout(pollTimer);
        if (!keepNote) say('');
        showWaiting();
        try {
            var got = await call('GET', '/v1/account/key');
            if (mine !== run) return;
            account = got;
            showAccount();
            if (paid) watchCredits();
        } catch (e) { if (mine === run) showProblem(e); }
    }

    window.ATSAccountApi = {
        open: function (client, opts) {
            sb = client; root = document.getElementById('apiBody'); note = document.getElementById('apiNote');
            if (newKey && account) { showAccount(); return; }   // still this page view: the new key is still on show
            load(false, !!(opts && opts.paid));
        },
        close: function () { run++; clearTimeout(pollTimer); }
    };
})();
