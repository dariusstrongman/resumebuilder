/* account-api.js (12-28): the API section of the account page (#api): create a key, see the balance, buy credits, replace the key.
   The API checks the visitor's Supabase login on every call and emails an 8-digit code before it shows or makes a key.
   A full key lives only in this page's memory: never in the address, storage, analytics or the console.
   account.html calls ATSAccountApi.open(sb, {paid}) when the section opens and .close() when it is left. */
(function () {
    'use strict';
    // One constant (api.html shows the same address in its quickstart).
    var API_BASE = 'https://api.atshack.com';
    var LIMIT = 10000;           // reading the account, all tries together: after this the page shows the details or a message
    var WRITE_LIMIT = 30000;     // one write, sent once
    var EMAIL_LIMIT = 75000;     // sending the code by email can take a while
    var TRIES = 3, PAUSES = [1000, 2500];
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
        email_not_confirmed: 'Confirm your account email first, then come back here.',
        renewed: 'We had to refresh your sign-in. Press the button again.'
    };
    // Why there is no answer. Each has its own words: [heading, text on the card, text next to a button].
    var NO_ANSWER = {
        offline: ['You are offline', 'Connect to the internet. This page tries again by itself when you are back online.', 'You are offline. Connect to the internet, then try again.'],
        down: ['Our API is not answering', 'This is most likely a problem on our side. Wait a minute, then try again.', 'Our API is not answering. Wait a minute, then try again.'],
        signin: ['We could not check your sign-in', 'This is usually a weak connection, not a problem with your account. Try again.', 'We could not check your sign-in. Check your connection, then try again.']
    };
    var OOPS = 'Something went wrong on our side. Try again in a few minutes.';

    var sb, root, note, account = null, newKey = null, idle = false, run = 0, pollTimer = null;
    var isOpen = false, reading = null;     // the section is on screen; the read under way
    var again = null;                       // what to load by itself when the tab is visible or the network is back
    var paidWaiting = false, stuck = 0;     // back from paying, credits not looked for yet; sign-in checks in a row that never ended
    var renewedToken = '', renewedAt = 0;

    function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML.replace(/"/g, '&quot;'); }
    function $(sel) { return root.querySelector(sel); }
    function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
    function day(iso) { return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); }
    function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
    function problem(e) { return TEXT[e && e.code] || (noAnswer(e) ? NO_ANSWER[e.code][2] : OOPS); }
    function noAnswer(e) { return !!e && NO_ANSWER.hasOwnProperty(e.code); }
    function offline() { return navigator.onLine === false; }
    function button(id, label, kind) {
        return '<button type="button" class="submit-btn submit-btn--inline' + (kind || '') + '" id="' + id + '"><span class="submit-btn__label">' + label + '</span></button>';
    }
    var LIGHT = ' submit-btn--light';

    // ---- talking to the API ------------------------------------------------------------
    /* The promise's own result, or a rejection with `late` after ms. */
    function limited(promise, ms, late) {
        var timer;
        return Promise.race([promise, new Promise(function (_, no) { timer = setTimeout(function () { no(late); }, Math.max(0, ms)); })])
            .finally(function () { clearTimeout(timer); });
    }
    /* Only a clear no from the sign-in server means "signed out". No network, a 5xx or a hang does not. */
    function refused(err) {
        if (err.name === 'AuthRetryableFetchError') return false;
        return err.name === 'AuthSessionMissingError' || (err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429);
    }
    async function loginToken(fresh, ends) {
        var res, ms = ends - Date.now(), late = { code: 'signin', hung: true };
        try { res = await limited(fresh ? sb.auth.refreshSession() : sb.auth.getSession(), offline() ? Math.min(ms, 3000) : ms, late); }
        catch (e) { throw e === late ? late : { code: e && refused(e) ? 'login' : 'signin' }; }
        var token = res && res.data && res.data.session && res.data.session.access_token;
        if (token) return token;
        throw { code: res && (!res.error || refused(res.error)) ? 'login' : 'signin' };
    }
    /* One request. Resolves with {status, data}; rejects with {code: 'down', sent: true} when no usable answer came. */
    async function send(method, path, body, token, ends) {
        var ctl = new AbortController(), headers = { Authorization: 'Bearer ' + token };
        if (body) headers['Content-Type'] = 'application/json';
        if (method === 'GET') reading = ctl;
        try {
            return await limited((async function () {
                var res = await fetch(API_BASE + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal, credentials: 'omit', cache: 'no-store' });
                if (res.status === 401) return { status: 401 };
                return { status: res.status, ok: res.ok, data: await res.json() };
            })(), ends - Date.now(), null);
        } catch (e) {
            ctl.abort();
            throw { code: 'down', sent: true };
        } finally { if (reading === ctl) reading = null; }
    }
    /* Resolves with the JSON body; rejects with {code}. `sent` on the error means the request went out and may have worked.
       A read gets a few tries inside LIMIT, none while the tab is hidden. A write is sent once: after a 401 the API has done
       nothing, so it goes again with a new sign-in, except for a write that makes or replaces a key: the person presses again. */
    async function call(method, path, body, opts) {
        var read = method === 'GET', keyWrite = !read && path.indexOf('/v1/account/key') === 0;
        var start = Date.now(), ends = start + (read ? LIMIT : path === '/v1/account/code' ? EMAIL_LIMIT : WRITE_LIMIT);
        var tries = (opts && opts.tries) || TRIES, alive = (opts && opts.alive) || function () { return true; };
        var token = '', renewed = false;
        for (var n = 1; ; n++) {
            try {
                if (keyWrite && offline()) throw { code: 'offline' };
                if (!token) token = await loginToken(false, Math.min(ends, start + LIMIT));
                if (!alive()) throw { code: 'left' };
                if (read && document.hidden) throw { code: 'signin' };     // nobody is looking: wake() starts over
                var got = await send(method, path, body, token, ends);
                if (got.status === 401) {
                    if (renewed || (keyWrite && token === renewedToken && Date.now() - renewedAt < 300000)) throw { code: 'login' };
                    token = '';
                    token = renewedToken = await loginToken(true, Math.min(ends, Date.now() + LIMIT));
                    renewed = true; renewedAt = Date.now();
                    if (keyWrite) throw { code: 'renewed' };
                    if (read && n >= tries) throw { code: 'down' };
                    continue;
                }
                if (got.ok && got.data) return got.data;
                if (got.data && got.data.error && !(read && got.status >= 500)) throw { code: got.data.error.code, unsure: got.status >= 500 };
                throw { code: 'down', sent: true };
            } catch (e) {
                if (!noAnswer(e)) throw e;
                if (offline()) throw { code: 'offline', sent: e.sent };
                var pause = PAUSES[n - 1];
                if (!read || n >= tries || document.hidden || Date.now() + pause >= ends) throw e;
                await wait(pause);
                if (!alive()) throw { code: 'left' };
                if (document.hidden) throw e;
            }
        }
    }
    function setAccount(got) {
        account = got;
        // The key was replaced somewhere else: the full key in memory is the old one.
        var last4 = got && got.key && got.key.last4;
        if (newKey && last4 && newKey.slice(-4) !== last4) newKey = null;
    }

    // ---- screens -----------------------------------------------------------------------
    function say(text, bad) { note.textContent = text || ''; note.className = 'api-note' + (bad ? ' is-err' : ''); }
    function show(html, isIdle) { idle = !!isIdle; root.style.minHeight = ''; root.innerHTML = html; }
    /* A write that takes long says so on its own button, where nothing can move. */
    function stillAt(label, text) { return setTimeout(function () { label.textContent = text; }, LIMIT); }

    // Same skeleton as the one already in account.html, so opening the tab is one swap. The words appear only when the wait is long.
    var SKELETON = '<div class="account-section sk-api" aria-hidden="true"><i class="sk sk--h"></i><i class="sk"></i><i class="sk sk--mid"></i><i class="sk sk--btn"></i></div><div class="account-section sk-api sk-api--more" aria-hidden="true"><i class="sk sk--h"></i><i class="sk sk--box"></i><i class="sk sk--mid"></i><i class="sk sk--box"></i></div>';
    function showWaiting() {
        var tall = root.style.minHeight;
        if (!$('.api-wait')) { show('<div class="api-wait">' + SKELETON + '<p class="api-wait__msg" id="apiWaitMsg" role="status"></p></div>'); root.style.minHeight = tall; }
        var mine = run;
        setTimeout(function () {
            if (mine === run && $('#apiWaitMsg')) $('#apiWaitMsg').textContent = 'Still loading your API details.';
        }, 3000);
    }

    function showProblem(e, retry) {
        var login = e && e.code === 'login', words = noAnswer(e) ? NO_ANSWER[e.code] : null;
        var fixed = e && (e.code === 'email_not_allowed' || e.code === 'email_not_confirmed');
        stuck = e && e.hung ? stuck + 1 : 0;
        // A sign-in check that never ends twice in a row stays stuck in this page: only a new page helps.
        var reload = stuck > 1;
        // The message takes the exact room of the skeleton, so nothing under it moves.
        var tall = $('.api-wait') ? root.offsetHeight : 0, card = $('.sk-api') ? $('.sk-api').offsetHeight : 0;
        show('<div class="account-section settings-card"' + (card ? ' style="min-height:' + card + 'px"' : '') + '><h2 class="settings-card__h">' +
            (login ? 'Sign in again' : fixed ? 'This account cannot have a key yet' : words ? words[0] : 'We could not load your API details') + '</h2>' +
            '<p class="api-p" role="alert">' + (login ? 'Your sign-in has expired.' : words ? words[1] : problem(e)) + '</p>' +
            (login ? '<a class="submit-btn submit-btn--inline" href="/login.html?next=' + encodeURIComponent('/account.html?view=api') + '">Sign in</a>'
                : fixed ? '' : button('apiRetry', reload ? 'Reload the page' : 'Try again')) + '</div>');
        if (tall) root.style.minHeight = tall + 'px';
        if (words) again = retry;
        if ($('#apiRetry')) $('#apiRetry').addEventListener('click', function () {
            if (reload) window.location.reload(); else retry();
        });
    }
    /* The tab is visible again or the network is back: load once by itself. */
    function wake() {
        if (!again || !isOpen || document.hidden) return;
        var go = again; again = null; go();
    }
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);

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
        var still = stillAt(label, 'Still sending');
        try {
            await call('POST', '/v1/account/code', { action: purpose });
            if (mine === run) showCode(purpose);
        } catch (e) {
            if (mine !== run) return;
            if (e.code === 'login') return showProblem(e);
            btn.disabled = false; label.textContent = before; msg.textContent = problem(e);
        } finally { clearTimeout(still); }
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
            // From here the key on show may stop working at any moment, so it is put away until the API says no.
            var old = newKey, still = stillAt(label, 'Still checking');
            newKey = null;
            try {
                var done = await call('POST', swap ? '/v1/account/key/replace' : '/v1/account/key', { code: input.value });
                account = done.account; newKey = done.api_key;
                if (mine !== run) {
                    // The person left the tab and came back: a key is shown once, so it goes before whatever is loading.
                    if (!isOpen || !newKey) return;
                    leaveLoad();
                }
                say(newKey ? '' : 'This email already had a key, so nothing changed. If you lost it, replace it below.');
                showAccount();
                if ($('#apiNewKey')) $('#apiNewKey').focus();
            } catch (err) {
                if (!err.sent && !err.unsure && !newKey) newKey = old;
                if (mine !== run) return;
                if (err.code === 'login') return showProblem(err);
                // No answer: the key may have been made. Read the account again instead of guessing.
                if (err.sent) { say('We lost the connection. If your key was changed and you did not see it, replace it below.', true); return load(true); }
                btn.disabled = false; $('#apiCancel').disabled = $('#apiResend').disabled = false; label.textContent = before;
                msg.textContent = problem(err); input.select();
            } finally { clearTimeout(still); }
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
        var before = null, tries = 0, failed = 0, mine = run;
        try { before = sessionStorage.getItem(CREDITS_BEFORE); sessionStorage.removeItem(CREDITS_BEFORE); } catch (e) {}
        function arrived() { return before !== null && account && account.key && account.key.credits > Number(before); }
        function done() { say('Your credits are here.'); }
        if (arrived()) return done();
        say('Thanks. Your credits arrive within a minute. This page updates by itself.');
        (function next() {
            pollTimer = setTimeout(async function () {
                try {
                    if (document.hidden) return next();      // nobody is looking: ask later
                    var fresh = await call('GET', '/v1/account/key', null, { tries: 1, alive: function () { return mine === run; } });
                    if (mine !== run) return;
                    setAccount(fresh); failed = 0;
                    if (idle) showAccount();
                } catch (e) { if (mine !== run) return; failed = e.code === 'login' ? TRIES : failed + 1; }
                if (arrived()) return done();
                if (++tries < 18 && failed < TRIES) return next();
                say('If your new credits are not in the balance below, email contact@atshack.com with your Stripe receipt.');
            }, 5000 * (1 + failed));
        })();
    }

    /* Stops whatever is loading; a late answer is thrown away. */
    function leaveLoad() {
        run++; again = null;
        clearTimeout(pollTimer);
        if (reading) reading.abort();
        return run;
    }
    async function load(keepNote) {
        var mine = leaveLoad();
        function retry() { load(keepNote); }
        if (!keepNote) say('');
        showWaiting();
        if (document.hidden) { again = retry; return; }     // opened in the background: starts when it is looked at
        try {
            var got = await call('GET', '/v1/account/key', null, { alive: function () { return mine === run; } });
            if (mine !== run) return;
            stuck = 0; setAccount(got);
            showAccount();
            if (paidWaiting) { paidWaiting = false; watchCredits(); }
        } catch (e) { if (mine === run) showProblem(e, retry); }
    }

    window.ATSAccountApi = {
        open: function (client, opts) {
            sb = client; root = document.getElementById('apiBody'); note = document.getElementById('apiNote');
            isOpen = true;
            if (opts && opts.paid) paidWaiting = true;
            if (newKey && account) { showAccount(); return; }   // still this page view: the new key is still on show
            load();
        },
        close: function () { isOpen = false; leaveLoad(); }
    };
})();
