var WEBHOOK_URL       = 'https://n8n.stromation.com/webhook/resume-tailor';
// Re-grade lift: if user lands here from a tailor result email
// (?regrade=1&prev=NN#grader), stash the prev score so renderGraderResult
// can show the change once they grade the new resume.
(function(){
  try {
    var p = new URLSearchParams(window.location.search);
    if (p.get('regrade') === '1') {
      var prev = parseInt(p.get('prev'), 10);
      if (isFinite(prev) && prev >= 0 && prev <= 100) {
        window._regradePrev = prev;
      }
    }
  } catch(e) {}
})();
var HEALTH_URL        = 'https://n8n.stromation.com/webhook/health';
// Server relay (12-15): adds the shared token + visitor IP, then calls the n8n lead workflow.
var GRADER_EMAIL_VARIANT = 'named_problems_1231'; // GA param: which grader result layout a visitor saw
var GRADER_EMAIL_URL  = 'https://jjiizicwjldusuteffnb.supabase.co/functions/v1/grader-relay';
var MAX_RESUME_CHARS = 50000;
var MAX_GRADE_CHARS = 15000; // the grader reads this much (n8n "Grader & Reports", __GRADE_CAP__)
var MAX_JOB_CHARS = 20000;
var uploadedFile = null;
var uploadedResumeName = '';
var uploadedResumeText = '';
var uploadRead = null;

function track(event, params) {
    if (window.gtag) gtag('event', event, params || {});
}

// ========== TOAST (replaces alert) ==========
var _toastEl = null;
var _toastTimer = null;
function toast(message, type) {
    if (!_toastEl) {
        _toastEl = document.createElement('div');
        _toastEl.className = 'toast';
        document.body.appendChild(_toastEl);
    }
    _toastEl.className = 'toast toast--' + (type || 'error');
    _toastEl.setAttribute('role', type === 'success' ? 'status' : 'alert');
    _toastEl.textContent = message;
    void _toastEl.offsetWidth;
    _toastEl.classList.add('show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function() { _toastEl.classList.remove('show'); }, 4500);
}

// ONE_FAILED_STATE (12-29): every message on the order forms goes through fail.js: a calm panel in the place kept for the page advice, so it
// covers nothing and moves nothing. error = a sentence of ours, a server answer or an Error; '' clears it.
function showTailorFailure(form, info, acts, o) {
    var host = form.querySelector('[data-fail-host]');
    if (!host || !window.ATSFail) return;
    ATSFail.show(host, info, acts || {}, Object.assign({ slim: true }, o));
}
function showTailorError(form, error, paste, o) {
    if (!error) return showTailorFailure(form, null);
    if (error.file && uploadedFile) reportFile(error, uploadedFile, 'tailor');
    var act = paste ? function() { showTailorFailure(form, null); paste(); } : undefined;
    showTailorFailure(form, ATSFail.read(error, Object.assign({ paste: !!paste }, o)), { paste: act }, o);
}

function tailorErrorAllowsPaste(message) {
    return /could not be verified/i.test(String(message || ''));
}

function useTailorPaste(text) {
    var resume = document.getElementById('resumeText');
    document.querySelector('.is-carried [data-carried-edit]')?.click();
    if (text) resume.value = text;
    switchResumeTab('paste');
    resume.focus();
}

// ========== TAILOR FORM TABS ==========
var resumeMode = 'upload';

function switchResumeTab(tab) {
    resumeMode = tab;
    document.querySelectorAll('.form-panel .ri-tab').forEach(function(b) { b.classList.remove('active'); });
    var target = document.querySelector('.form-panel [data-tab="' + tab + '"]');
    if (target) target.classList.add('active');
    document.getElementById('resumeUploadTab').style.display = tab === 'upload' ? 'block' : 'none';
    document.getElementById('resumePasteTab').style.display = tab === 'paste' ? 'block' : 'none';
    document.dispatchEvent(new Event('tailor:resume-change'));
}

// ========== GRADER TABS ==========
var graderMode = 'upload';
var graderFile = null;

function switchGraderTab(tab) {
    graderMode = tab;
    document.querySelectorAll('#graderInput .ri-tab').forEach(function(b) { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
    var target = document.querySelector('#graderInput [data-tab="' + tab + '"]');
    if (target) { target.classList.add('active'); target.setAttribute('aria-pressed', 'true'); }
    document.getElementById('graderUploadTab').style.display = tab === 'upload' ? 'block' : 'none';
    document.getElementById('graderPasteTab').style.display = tab === 'paste' ? 'block' : 'none';
    if (window.ATSNeed && document.getElementById('graderBtn')) ATSNeed.clear(document.getElementById('graderBtn')); // the other way in: its own message, if any
}

// Mobile menu
var mobileToggle = document.getElementById('mobileToggle');
if (mobileToggle) {
    mobileToggle.addEventListener('click', function() {
        var nl = document.getElementById('navLinks'); if (nl) nl.classList.toggle('open');
    });
}

// Job posting URL detection
var jobText = document.getElementById('jobText');
var jobHint = document.getElementById('jobHint');
var linkReader = jobText && window.ATSReadLink ? ATSReadLink.mount(jobText, { asks: 'Paste the full job posting, or its link.' }) : null;   // assets/read-link.js; null while it is off
if (jobText) {
    jobText.addEventListener('input', function() {
        var val = this.value.trim();
        if (!linkReader && val.match(/^https?:\/\//i) && val.length < 200) {
            jobHint.textContent = 'Tip: pasting the full job description text gives better results than a URL.';
        } else {
            jobHint.textContent = '';
        }
    });
}

// Mode picker (tailor vs cleanup): shows/hides JD field, updates the cover-letter note
var jobField = document.getElementById('jobField');
var coverLetterWrap = document.getElementById('coverLetterWrap');
var formCardLabel = document.getElementById('formCardLabel');
var formCardStep = document.getElementById('formCardStep');
var coverNoteTailor = coverLetterWrap && (coverLetterWrap.querySelector('[data-cover-note]')?.dataset.coverNote || coverLetterWrap.querySelector('[data-cover-note]')?.textContent);
function getResumeMode() {
    var checked = document.querySelector('input[name="resumeMode"]:checked');
    return checked ? checked.value : 'tailor';
}
function applyModeUI() {
    var mode = getResumeMode();
    var cleanup = (mode === 'cleanup');
    if (jobField) jobField.style.display = cleanup ? 'none' : '';
    // NO_SHIFT: the cover-letter row stays the same size in both modes (the pay button would jump); only its note changes.
    var coverNote = coverLetterWrap && coverLetterWrap.querySelector('[data-cover-note]');
    if (coverNote) coverNote.textContent = cleanup ? 'Written for your line of work. Ready at the same time.' : coverNoteTailor;
    // LETTER_FACT: the study is about letters written for one job, so it stands only beside a tailored order
    var coverFact = coverLetterWrap && coverLetterWrap.querySelector('[data-fact]');
    if (coverFact && coverNote) { coverFact.hidden = cleanup || !coverFact.dataset.ready; coverNote.hidden = !coverFact.hidden; }
    if (formCardLabel) formCardLabel.textContent = cleanup ? 'CLEAN UP A RESUME' : 'TAILOR A RESUME';
    if (formCardStep)  formCardStep.textContent  = cleanup ? '2 STEPS · 60 SECONDS' : '3 STEPS · 60 SECONDS';
    var submitBtnLabel = document.querySelector('#submitBtn .submit-btn__label');
    if (submitBtnLabel) submitBtnLabel.textContent = (window.ATSSell && ATSSell.label && ATSSell.label(cleanup)) || (cleanup ? 'Clean up my resume' : 'Tailor my resume');
    if (typeof refreshPriceLabel === 'function') refreshPriceLabel();
    syncTailorPosting();
}
document.querySelectorAll('input[name="resumeMode"]').forEach(function(r) {
    r.addEventListener('change', applyModeUI);
});

// Price toggle
var coverCheck = document.getElementById('coverLetter');
var proStatus = { isPro: false, periodUsed: 0, periodLimit: 50, periodEnd: null, capReset: null };
var proFull = false;      // the server said this month's 50 are used, whatever the count here says
function isProUnderCap() { return proStatus.isPro && !proFull && proStatus.periodUsed < proStatus.periodLimit; }
// BUTTON_PRICE_TRUTH: use the same validated code and Pro status for the label and submit flow.
function currentPriceLabel() {
    if (getPromoCode()) return isOwnPack(getPromoCode()) ? 'Uses 1 of your ' + ownPack.left : 'Free with code';
    if (isProUnderCap()) return 'Free with Pro';
    var chosen = window.ATSSell && ATSSell.price && ATSSell.price();   // a pack or Pro picked at checkout, letter included
    if (chosen) return chosen;
    return coverCheck && coverCheck.checked ? '$1.50' : '$1.00';
}
// FIRST_FRAME: a refresh opens on the price it had ("Free with Pro", "Free with code"). It stays until the plan or the code has been read
// again, so the button never says $1.00 in between. Any change by the person, or 5 seconds, ends the wait.
var priceHold = !!(window.ATSFirstFrame && window.ATSFirstFrame.painted && document.querySelector('form[data-free-tailoring]'));
function endPriceHold() { if (priceHold) { priceHold = false; refreshPriceLabel(); } }
if (priceHold) {
    ['input', 'change', 'click'].forEach(function(type) { document.addEventListener(type, function(e) { if (e.isTrusted) endPriceHold(); }, true); });
    setTimeout(endPriceHold, 5000);
}
function refreshPriceLabel() {
    if (priceHold) return;
    var totalEl = document.getElementById('btnPrice');
    if (totalEl) totalEl.textContent = currentPriceLabel();
    var tailorForm = document.getElementById('resumeForm') || document.querySelector('form[data-go]');
    var code = getPromoCode();
    var free = !!code || isProUnderCap();
    if (tailorForm) tailorForm.toggleAttribute('data-free-tailoring', free);
    // PRO_USED_UP (12-30): a Pro member whose 50 are used is told so where the price stands, and is never offered Pro again (sell.js)
    if (tailorForm) { if (proStatus.isPro && !free) tailorForm.dataset.proUsed = proResetText(); else delete tailorForm.dataset.proUsed; }
    var coverPrice = document.getElementById('coverLetterPrice');
    if (coverPrice) {
        coverPrice.textContent = code ? (isOwnPack(code) ? 'included' : 'Free with code') : (free || (window.ATSSell && ATSSell.price && ATSSell.price()) ? 'included' : '+$0.50');
    }
    // SAME_WORDS: nothing goes to a checkout for a code or a Pro run, so the Stripe line goes while the price says free
    var payNote = document.querySelector('.pay-bar-note');
    if (payNote) {
        if (!payNote.dataset.plain) payNote.dataset.plain = payNote.innerHTML;
        if (!payNote.dataset.free) payNote.dataset.free = payNote.dataset.plain.replace(/^Secure checkout by Stripe · /, '');
        payNote.innerHTML = free ? payNote.dataset.free : payNote.dataset.plain;
    }
    var hint = document.getElementById('proHint');
    if (!hint) return;
    if (proStatus.isPro) {
        var left = Math.max(0, proStatus.periodLimit - proStatus.periodUsed);
        if (left > 0) {
            hint.textContent = 'Pro · free with your plan · ' + left + ' of ' + proStatus.periodLimit + ' left this period';
            hint.classList.remove('pro-hint--cap');
        } else {
            var resetTxt = proStatus.capReset
                ? new Date(proStatus.capReset).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                : 'soon';
            hint.textContent = "Pro · you've used your 50 this period. Pay-as-you-go from here, resets " + resetTxt + '.';
            hint.classList.add('pro-hint--cap');
        }
        hint.hidden = false;
    } else {
        hint.hidden = true;
    }
}
if (coverCheck) {
    coverCheck.addEventListener('change', refreshPriceLabel);
}

// Pro status check: runs once after auth resolves on the page.
// Caches result to localStorage so subsequent page loads can pre-render
// "FREE" before paint without waiting for the network round-trip.
function cacheProStatus() {
    try {
        localStorage.setItem('resumegoProStatus', JSON.stringify({
            user_id: window.RESUMEGO_USER_ID || null,
            isPro: proStatus.isPro,
            periodUsed: proStatus.periodUsed,
            periodLimit: proStatus.periodLimit,
            periodEnd: proStatus.periodEnd,
            ts: Date.now()
        }));
    } catch(e) {}
}

// the 50 Pro orders are counted per month, also on a yearly plan (same rule as account.html and the Tailor server)
function proCapStart(periodStart, plan) {
    if (!periodStart || plan !== 'pro_yearly') return periodStart || null;
    var ps = new Date(periodStart), now = new Date();
    var at = function(back) {
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, ps.getUTCDate(), ps.getUTCHours(), ps.getUTCMinutes(), ps.getUTCSeconds()));
    };
    var anchor = at(0) > now ? at(1) : at(0);
    return anchor < ps ? periodStart : anchor.toISOString();
}

// when the monthly count of 50 starts again: the period end on a monthly plan, the next monthly anniversary on a yearly one
function proCapReset(periodStart, plan, periodEnd) {
    if (plan !== 'pro_yearly' || !periodStart) return periodEnd || null;
    var d = new Date(proCapStart(periodStart, plan));
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds())).toISOString();
}
function proResetText() {
    return proStatus.capReset
        ? 'on ' + new Date(proStatus.capReset).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : 'at the start of your next period';
}

// PLAN_FIRST (12-29): an order by a signed-in person waits for the plan answer, or a Pro member is asked for $1 and told "You weren't charged"
// about an order the server ran as Pro. '' = not read yet, 'known', 'failed'.
var planState = '';
function savedSignIn() {
    try { var t = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')); t = t && (t.currentSession || t); return !!(t && t.access_token); } catch (e) { return false; }
}
// an order that is being looked up says so beside the button when no order window is open
window.addEventListener('atshack:tailor-late', function() {
    var f = document.getElementById('resumeForm');
    if (f && !document.querySelector('.tailor-progress[open]')) showTailorError(f, 'Your resume will show here when it finishes.', null, { run: true, focus: false });
});
window.addEventListener('atshack:tailor-late-end', function() { var f = document.getElementById('resumeForm'); if (f) showTailorError(f, ''); });
function planUnknown() { return planState !== 'known'; }
// NEVER_A_SILENT_DOLLAR (12-31): the plan, the packs or the code could not be checked, so nobody knows that this order costs $1. The page says so and offers to try again.
function packUnsure() {
    if (promoFailed) return true;
    if (!window.RESUMEGO_USER_ID && !savedSignIn()) return false;
    if (!planState || planState === 'failed') return true;
    var input = document.getElementById('promoCode');
    return !packOut && !!(packUnread || input && isOwnPack(input.value) && !getPromoCode());
}
async function planAnswer() {
    var typed = document.getElementById('promoCode');
    if (typed && isOwnPack(typed.value) && !getPromoCode() && !promoChecking) ownPackUsed();       // their pack did not pass the check: read the packs again
    else if (promoFailed) typed.dispatchEvent(new Event('input', { bubbles: true }));
    while (promoChecking && !window.RESUMEGO_USER_ID && !savedSignIn()) await new Promise(function(done) { setTimeout(done, 100); });      // ends by itself: a code check has 8 seconds
    if (!window.RESUMEGO_USER_ID && !savedSignIn()) return;
    if ((planState === 'failed' || packUnread) && window.RESUMEGO_USER_ID) updateProStatus(window.RESUMEGO_USER_ID);
    // PLAN_LINE (12-30): nobody looks at a dimmed button without a word. After half a second the button says what it waits for.
    var label = document.querySelector('[data-main-action] .go__lab:not([hidden]), #submitBtn .submit-btn__label'), said = label && label.textContent, began = Date.now();
    for (var until = began + 10000; (!planState || promoChecking) && Date.now() < until;) {
        await new Promise(function(done) { setTimeout(done, 100); });
        if (label && Date.now() - began > 500) label.textContent = 'Checking your plan…';
    }
    if (label && label.textContent === 'Checking your plan…') label.textContent = said;
}

// OWN_PACK (12-31): a 10-pack on the account of the person who is signed in is used by itself, the oldest first, so this page never asks that person for $1.
// Pro's 50 go first. A code they typed, or took out here, stays as they left it. The server still checks the code.
var ownPack = null, packOut = false, packUnread = false;
var draftBack = new Promise(function(done) { document.addEventListener('DOMContentLoaded', done); });      // the draft is back in the boxes by then, its code too
function isOwnPack(code) { return !!ownPack && ownPack.code === normalizePromoCode(code || ''); }      // not kept in a draft: it is found again each time, and with Pro the 50 go first
async function useOwnPack(userId) {
    var input = document.getElementById('promoCode');
    if (ownPack || packOut || !input) return;
    packUnread = false;
    try {
        var r = await window.__sb.from('resumego_packs').select('code,uses_remaining').eq('user_id', userId).order('created_at', { ascending: true });
        if (!r || r.error) throw new Error('packs not read');
        await draftBack;
        var all = r.data || [], rows = all.filter(function(p) { return p.uses_remaining > 0; }), typed = normalizePromoCode(input.value);
        var typedIn = function(list) { return list.findIndex(function(p) { return normalizePromoCode(p.code) === typed; }); };
        // a code is in the box already: one of theirs counts as their pack (a used-up one gives way to the next), another one stays what it is
        var at = !typed ? 0 : typedIn(rows) >= 0 ? typedIn(rows) : typedIn(all) >= 0 ? 0 : -1;
        if (!rows.length || ownPack || packOut || at < 0) return;
        ownPack = { code: normalizePromoCode(rows[at].code), left: rows.reduce(function(n, p) { return n + p.uses_remaining; }, 0) };
        document.getElementById('promoInputWrap').hidden = false;
        document.getElementById('promoToggle').setAttribute('aria-expanded', 'true');
        input.value = ownPack.code;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    } catch (e) { packUnread = true; document.dispatchEvent(new Event('atshack:pack-unread')); }
}
// one of their 10 was just used: count again, and when that pack is used up take the next one
function ownPackUsed() {
    if (!window.RESUMEGO_USER_ID) return;
    var input = document.getElementById('promoCode');
    if (!ownPack && proStatus.isPro) updateProStatus(window.RESUMEGO_USER_ID);      // it may have been the last of Pro's 50
    if (!isOwnPack(input.value)) return;      // another code they typed stays
    ownPack = null;
    packOut = false;
    input.value = '';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    updateProStatus(window.RESUMEGO_USER_ID);
}

// the server would not run it as Pro: from here on their pack is used, when they have one
async function packAfterPro() {
    if (!window.RESUMEGO_USER_ID) return '';
    proFull = true;
    updateProStatus(window.RESUMEGO_USER_ID);
    await planAnswer();
    return getPromoCode();
}

async function updateProStatus(userId) {
    planState = '';
    if (!userId || !window.__sb) {
        planState = userId ? 'failed' : 'known';
        try { localStorage.removeItem('resumegoProStatus'); } catch(eR) {}
        return;
    }
    try {
        var subR = await window.__sb.from('subscriptions')
            .select('plan,status,current_period_start,current_period_end')
            .eq('user_id', userId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
        if (!subR || subR.error) throw new Error('plan not read');
        var sub = subR.data;
        // a paid period that is over says nothing by itself: Pro can be bought again, and the server asks Stripe on every order
        var over = !!(sub && sub.current_period_end && Date.parse(sub.current_period_end) < Date.now());
        var isPro = !!(sub && !over && sub.status === 'active' && (sub.plan === 'pro_monthly' || sub.plan === 'pro_yearly'));
        if (!isPro) {
            proStatus.isPro = false;
            await useOwnPack(userId);
            // an active row past its period: the server may find it renewed and run the order at once, so the page waits as for a plan it could not read
            planState = over && sub.status === 'active' ? 'over' : 'known';
            cacheProStatus();
            refreshPriceLabel();
            if (!promoChecking) endPriceHold();
            return;
        }
        proStatus.periodEnd = sub.current_period_end || null;
        proStatus.capReset = proCapReset(sub.current_period_start, sub.plan, sub.current_period_end);
        try {
            var periodStart = proCapStart(sub.current_period_start, sub.plan);
            if (periodStart) {
                var cR = await window.__sb.from('resumego_sessions')
                    .select('id', { count: 'exact', head: true })
                    .eq('user_id', userId)
                    .like('stripe_session_id', 'PRO:%')
                    .eq('status', 'complete')
                    .gte('created_at', periodStart);
                if (typeof cR.count === 'number') proStatus.periodUsed = cR.count;
            }
        } catch(ePsf) {}
        proStatus.isPro = true;
        if (!isProUnderCap()) await useOwnPack(userId);
        planState = 'known';
        cacheProStatus();
        refreshPriceLabel();
        endPriceHold();
    } catch(eFetch) { planState = 'failed'; }
}

document.addEventListener('resumego:auth-ready', function(e) {
    updateProStatus(e.detail.user && e.detail.user.id);
});
// Deferred scripts on /tailor/ can load after auth-nav has already resolved.
if (window.RESUMEGO_USER_ID) updateProStatus(window.RESUMEGO_USER_ID);

// NO_CLIENT_ENTITLEMENT: only a successful validate_promo response can apply a code.
var validatedPromoCode = '';
var promoChecking = false;
var promoFailed = false;      // the last check got no answer, which says nothing about the code
function normalizePromoCode(value) { return value.replace(/\s/g, '').toUpperCase(); }
function getPromoCode() {
    var el = document.getElementById('promoCode');
    return el && normalizePromoCode(el.value) === validatedPromoCode ? validatedPromoCode : '';
}
(function wirePromo() {
    var wrap = document.getElementById('promoInputWrap');
    var input = document.getElementById('promoCode');
    var status = document.getElementById('promoStatus');
    var toggle = document.getElementById('promoToggle');
    if (!wrap || !input || !status) return;
    var closeBtn = document.getElementById('promoClose');
    var workspace = wrap.parentElement.classList.contains('promo-row');

    if (toggle) {
        var toggled = false;
        function setOpen(open) {
            wrap.hidden = !open;
            toggle.setAttribute('aria-expanded', String(open));
        }
        function openForPackOwner() {
            if (toggled || !window.RESUMEGO_USER_ID) return;
            try {
                var plan = JSON.parse(localStorage.getItem('atsPlan'));
                if (plan && plan.uid === window.RESUMEGO_USER_ID && plan.packCredits > 0) setOpen(true);
            } catch (_) {}
        }
        toggle.addEventListener('click', function() {
            toggled = true;
            setOpen(wrap.hidden);
            if (!wrap.hidden) input.focus({ preventScroll: true });
        });
        // Cancel or Escape closes the code editor and returns focus to its toggle.
        function closeBox() {
            setOpen(false);
            if (workspace) {
                if (getPromoCode() || promoChecking || promoFailed || isOwnPack(input.value)) {
                    packOut = true;
                    input.value = '';
                    input.dispatchEvent(new Event('input', { bubbles: true }));
                }
                document.dispatchEvent(new Event('atshack:promo'));
            }
            toggle.focus({ preventScroll: true });
        }
        (workspace ? wrap : input).addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && !wrap.hidden) closeBox();
        });
        if (closeBtn) closeBtn.addEventListener('click', closeBox);
        document.addEventListener('atshack:pack-unread', openForPackOwner);      // their pack could not be read: the place for the code opens instead
    }

    function setUI(message, valid, invalid) {
        if (priceHold && message === 'Checking…') return;   // the code that was already accepted is read again in the background
        status.textContent = message;
        input.classList.toggle('is-valid', !!valid);
        status.classList.toggle('is-valid', !!valid);
        status.classList.toggle('is-invalid', !!invalid);
        if (workspace) {
            var focusRemove = valid && document.activeElement === input;
            input.hidden = !!valid;
            closeBtn.textContent = valid ? 'Remove' : 'Cancel';
            if (focusRemove) closeBtn.focus({ preventScroll: true });
        }
        if (message) endPriceHold();
        refreshPriceLabel();
    }

    var debounceTimer;
    var request;
    input.addEventListener('input', function() {
        var code = normalizePromoCode(input.value);
        // NO_LOST_INPUT: Keep multiword drafts as entered, while validating the normalized code.
        var looksLikeCode = /^PACK-/.test(code) || !/\s/.test(input.value.trim());
        if (looksLikeCode && code !== input.value) {
            var caret = normalizePromoCode(input.value.slice(0, input.selectionStart)).length;
            input.value = code;
            input.setSelectionRange(caret, caret);
        }
        clearTimeout(debounceTimer);
        if (request) request.abort();
        validatedPromoCode = '';
        promoChecking = !!code;
        promoFailed = false;
        setUI(code ? 'Checking…' : '');
        if (!code) return;

        var controller = new AbortController();
        request = controller;
        var timedOut = false;
        // ERROR_IN_VIEW: a code check that hangs must not leave Submit silently stuck (8 s limit)
        var limit = setTimeout(function() { timedOut = true; controller.abort(); }, 8350);
        debounceTimer = setTimeout(function() {
            fetch(WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ mode: 'validate_promo', code: code }),
                signal: controller.signal
            })
            .then(async function(response) {
                var result = await response.json();
                if (controller.signal.aborted) return;
                promoChecking = false;
                if (response.ok && result && result.valid === true) {
                    validatedPromoCode = code;
                    var left = result.uses_remaining;
                    var message = workspace ? 'Code applied' + (left != null ? ', ' + left + ' left' : '') : code + ' applied';
                    if (!workspace && left != null) message += ' · ' + left + (left === 1 ? ' use left' : ' uses left');
                    if (isOwnPack(code)) message = 'From your 10-pack, ' + ownPack.left + ' left';
                    setUI(message, true);
                } else {
                    promoFailed = !response.ok || result?.reason === 'try_again';
                    setUI(result?.reason === 'try_again' ? ATSFriendlyError('', 'codeCheck') : 'Code not found', false, true);
                }
            })
            .catch(function(error) {
                if (controller.signal.aborted && !timedOut) return;
                promoChecking = false;
                promoFailed = true;
                setUI(ATSFriendlyError(error, 'codeCheck'), false, true);
            })
            .finally(function() { clearTimeout(limit); document.dispatchEvent(new Event('atshack:promo')); });
        }, 350);
    });
})();

// File upload
var uploadZone = document.getElementById('uploadZone');
var fileInput = document.getElementById('fileInput');
var uploadDefault = document.getElementById('uploadDefault');
var uploadDone = document.getElementById('uploadDone');
var fileNameEl = document.getElementById('fileName');
var removeBtn = document.getElementById('removeFile');

function setTailorUpload(file, text, name) {
    uploadedFile = file;
    uploadedResumeText = text || '';
    uploadedResumeName = name || file?.name || '';
    uploadRead = null;
    fileNameEl.textContent = uploadedResumeName;
    uploadDefault.style.display = uploadedResumeName ? 'none' : 'block';
    uploadDone.style.display = uploadedResumeName ? 'flex' : 'none';
    uploadZone.classList.toggle('has-file', !!uploadedResumeName);
    uploadZone.classList.remove('file-error');
    document.dispatchEvent(new Event('tailor:resume-change'));
}

function readTailorUpload() {
    if (uploadedResumeText || !uploadedFile) return Promise.resolve(uploadedResumeText);
    if (uploadRead) return uploadRead;
    var file = uploadedFile;
    uploadRead = extractTextFromFile(file).then(function(text) {
        if (file !== uploadedFile) return '';
        uploadedResumeText = text.slice(0, MAX_RESUME_CHARS);
        document.dispatchEvent(new Event('tailor:resume-change'));
        return uploadedResumeText;
    }).finally(function() {
        if (file === uploadedFile) uploadRead = null;
    });
    return uploadRead;
}

if (uploadZone) {
    uploadZone.addEventListener('click', function() {
        if (!uploadedResumeName) fileInput.click();
    });

    uploadZone.addEventListener('dragover', function(e) {
        e.preventDefault();
        this.classList.add('drag-over');
    });

    uploadZone.addEventListener('dragleave', function() {
        this.classList.remove('drag-over');
    });

    uploadZone.addEventListener('drop', function(e) {
        e.preventDefault();
        this.classList.remove('drag-over');
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });

    fileInput.addEventListener('change', function() {
        if (this.files.length) handleFile(this.files[0]);
    });

    removeBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        setTailorUpload(null);
        fileInput.value = '';
        showTailorError(form, '');
    });
}

function handleFile(file) {
    if (!window.ATSReader) { fileReader().then(function() { handleFile(file); }, function(err) { showTailorError(form, err, useTailorPaste); }); return; }
    var validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (validTypes.indexOf(file.type) === -1 && !file.name.match(/\.(pdf|doc|docx)$/i)) {
        showTailorError(form, ATSReader.error('type'), useTailorPaste);
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showTailorError(form, ATSReader.error('size'), useTailorPaste);
        return;
    }
    if (/\.doc$/i.test(file.name)) {
        showTailorError(form, ATSReader.error('doc'), useTailorPaste);
        return;
    }
    showTailorError(form, '');
    setTailorUpload(file);
    if (window.ATSTailorSession) readTailorUpload().catch(function() {});
    var tool = getResumeMode();
    if (tool !== window.ATSHandoffMode) window.ATSAnalytics?.toolStart(tool);
    track('resume_uploaded', { tool: tool, file_type: file.name.split('.').pop().toLowerCase(), file_size_kb: Math.round(file.size/1024) });
}

// ========== GRADER UPLOAD ==========
(function wireGraderUpload() {
    var zone = document.getElementById('graderUploadZone');
    if (!zone) return;
    var input = document.getElementById('graderFileInput');
    var def = document.getElementById('graderUploadDefault');
    var done = document.getElementById('graderUploadDone');
    var nameEl = document.getElementById('graderFileName');
    var removeBtn = document.getElementById('graderRemoveFile');

    // The file input itself is the tab stop (Enter or Space opens the picker). A click anywhere in the zone does the same.
    zone.addEventListener('click', function(e) { if (!graderFile && e.target !== input) input.click(); });
    // A file dropped beside the zone must not make the browser open it and drop the page.
    ['dragover', 'drop'].forEach(function(t) {
        window.addEventListener(t, function(e) {
            var types = e.dataTransfer && e.dataTransfer.types;
            if (types && Array.prototype.indexOf.call(types, 'Files') !== -1) e.preventDefault();
        });
    });
    zone.addEventListener('dragover', function(e) { e.preventDefault(); zone.classList.add('drag-over'); });
    zone.addEventListener('dragleave', function() { zone.classList.remove('drag-over'); });
    zone.addEventListener('drop', function(e) {
        e.preventDefault(); zone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) handleGraderFile(e.dataTransfer.files[0]);
    });
    input.addEventListener('change', function() { if (this.files.length) handleGraderFile(this.files[0]); });
    removeBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        graderFile = null;
        input.value = '';
        def.style.display = 'block';
        done.style.display = 'none';
        nameEl.textContent = '';
        zone.classList.remove('has-file');
        input.focus({ preventScroll: true });
    });
    if (input.files && input.files.length) handleGraderFile(input.files[0]); // picked before this script had loaded

    function handleGraderFile(file) {
        if (!window.ATSReader) {
            picked(file); // kept and named, so a press now reads it or says why not, never "choose a file"
            fileReader().then(function() { if (graderFile === file) handleGraderFile(file); }, function(err) { if (graderFile === file) graderNote(err, graderPaste); });
            return;
        }
        var problem = ATSReader.check(file);
        if (problem) { if (window.ATSNeed) ATSNeed.clear(document.getElementById('graderBtn')); ATSReader.report(problem, file, 'grader'); graderNote(problem, graderPaste); return; }
        ATSReader.take(file); // its bytes now, so a file that moves or changes before the press can still be read
        picked(file);
    }
    function picked(file) {
        graderFile = file;
        graderNote('');
        if (window.ATSNeed) ATSNeed.clear(document.getElementById('graderBtn'));
        nameEl.textContent = file.name;
        def.style.display = 'none';
        done.style.display = 'flex';
        zone.classList.add('has-file');
        graderSay(file.name + ' is ready to grade.');
    }
})();
// One line for screen readers, in a place that is always on the page.
function graderSay(words) {
    var el = document.getElementById('graderSay');
    if (el) el.textContent = words;
}

// ========== GRADER SUBMIT ==========
// Why a grade failed stays under the button until the next try, in the shared failed state (fail.js).
function graderNote(error, paste) {
    var host = document.getElementById('graderError');
    if (!host) {
        if (!error) return;
        host = document.createElement('div');
        host.id = 'graderError';
        document.getElementById('graderBtn').insertAdjacentElement('afterend', host);
    }
    if (!window.ATSFail) { host.textContent = error ? ATSFriendlyError(error, 'grade') : ''; return; }
    ATSFail.show(host, error ? ATSFail.read(error, { free: true, paste: !!paste }) : null, { paste: paste, retry: gradeResume });
    if (error) host.style.marginTop = '12px';
}
function graderPaste() { graderNote(''); switchGraderTab('paste'); document.getElementById('graderResumeText').focus(); }
// The form comes back first, so the message has a place on the screen to be read and to take the focus.
function graderFailed(error) {
    document.getElementById('graderLoading').style.display = 'none';
    document.getElementById('graderInput').style.display = 'block';
    graderSay('');
    resetGraderBtn();
    graderNote(error);
}
// Not a resume: say what it looks like when we know, keep what they typed, show no score.
function showGraderRefusal(data) {
    graderFailed(/job|posting/i.test(String(data.not_resume)) ? 'That looks like a job posting, not a resume.' : 'That does not look like a resume.');
    track('grader_not_resume', { kind: displayText(data.not_resume) });
}
// Nothing in it yet: the line stands at the button, the empty box is outlined and gets the cursor (need.js)
function graderNeed(words) {
    var btn = document.getElementById('graderBtn'), text = document.getElementById('graderResumeText'), paste = graderMode === 'paste';
    if (!window.ATSNeed) { graderNote(words); return; }
    ATSNeed.say(btn, words, {
        fields: [paste ? text : { box: document.getElementById('graderUploadZone'), focus: document.getElementById('graderFileInput') }],
        filled: function() { return graderMode === 'paste' ? text.value.trim().length >= 50 : !!graderFile; }
    });
}
// A message from the last try stays where it is until the answer differs, and the button is busy for at least 600 ms, so pressing again never
// makes the page flash or jump (12-31). The waiting panel takes the place of the form only when the answer takes longer than that.
function gradeResume() {
    var began = Date.now(), panel = 0;
    function settle(then) { clearTimeout(panel); setTimeout(then, Math.max(0, 600 - (Date.now() - began))); }
    var btn = document.getElementById('graderBtn');
    if (window.ATSNeed) ATSNeed.clear(btn);
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>Reading&hellip;';

    function submit(text) {
        if (!text || text.length < 50) {
            resetGraderBtn();
            graderNote('');
            graderNeed(text ? 'That is too short to grade. Paste your whole resume.' : 'Paste your resume first.');
            return;
        }
        if (text.length > MAX_GRADE_CHARS) {
            text = text.substring(0, MAX_GRADE_CHARS);
            toast('Only the first 15,000 characters of your resume are graded.', 'error');
        }

        window._graderResumeText = text;
        window._graderResumeFile = graderFile;

        graderSay('Reading your resume.');
        panel = setTimeout(function() {
            graderNote('');
            document.getElementById('graderInput').style.display = 'none';
            document.getElementById('graderLoading').style.display = 'block';
            graderWait(text);
        }, Math.max(0, 600 - (Date.now() - began)));

        // A hung server must not leave the spinner up forever: give up after 90 seconds.
        var gradeCtl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var gradeTimer = setTimeout(function() { if (gradeCtl) gradeCtl.abort(); }, 90000);
        // a signed-in person has their own daily count (assets/grade-who.js)
        import('/assets/grade-who.js?v=20261230w').then(function(m) { return m.gradeWho(); }).catch(function() { return {}; }).then(function(who) {
            return fetch(WEBHOOK_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.assign({ mode: 'grade', resume: text }, who)),
                signal: gradeCtl ? gradeCtl.signal : undefined
            });
        })
        .then(function(r) { return r.json(); })
        .then(function(data) {
            clearTimeout(gradeTimer);
            settle(function() {
            document.getElementById('graderLoading').style.display = 'none';
            if (data && data.not_resume) { showGraderRefusal(data); return; }
            if (data && data.error) { graderFailed(data.error); return; }
            graderNote('');
            document.getElementById('graderInput').style.display = 'none';
            renderGraderResult(data);
            if (data && data.score !== null && data.score !== '' && isFinite(Number(data.score))) import('/assets/grade-who.js?v=20261230w').then(function(m) { return m.noteGrade(); }).catch(function() {});
            });
        })
        .catch(function(error) {
            clearTimeout(gradeTimer);
            settle(function() { graderFailed(error); });
        });
    }

    if (graderMode === 'paste') {
        submit(document.getElementById('graderResumeText').value.trim());
    } else {
        if (!graderFile) {
            resetGraderBtn();
            graderNote('');
            graderNeed('Choose your resume file first.');
            return;
        }
        var file = graderFile;
        extractTextFromFile(file).then(submit, function(err) {
            reportFile(err, file, 'grader');
            settle(function() { resetGraderBtn(); graderNote(err, graderPaste); });
        });
    }
}

// GRADER_WAIT (12-29): the same wait as an order: their own resume on paper with a light moving down it (paper.js)
function graderWait(text) {
    var box = document.getElementById('graderLoading');
    if (!window.ATSPaper) return;
    box.innerHTML = '<p class="grader-loading-title">Reading your resume</p><p class="grader-loading-hint" role="status">Checking wording, headings, dates and contact details.</p><div class="grader-paper"></div>';
    var say = box.querySelector('.grader-loading-hint'), wait = ATSPaper.wait(box.querySelector('.grader-paper'), { text: text, file: graderMode === 'paste' ? null : graderFile, say: say });
    setTimeout(function() { if (say.isConnected && box.style.display !== 'none') wait.say('This one is taking a bit longer. Your score will show here.'); }, 25000);
}

function resetGraderBtn() {
    var btn = document.getElementById('graderBtn');
    if (!btn) return;
    btn.disabled = false;
    btn.innerHTML = '<span class="submit-btn__label">Grade my resume</span><span class="submit-btn__price">FREE</span>';
    // The button was disabled (and its panel hidden) while grading: give focus back so keyboard users are not dropped on the page.
    if (btn.offsetParent !== null && (!document.activeElement || document.activeElement === document.body)) btn.focus({ preventScroll: true });
}
// Clicks made before this script finished loading (resume-grader.html keeps a stub until now): replay them.
if (window.__graderTab) switchGraderTab(window.__graderTab);
if (window.__graderQueued) { window.__graderQueued = 0; setTimeout(gradeResume, 0); }

// ---------- The result (GRADER_GATE, 12-31): the score and what it means, one of their own lines fixed, every problem by name, then two ways on:
// we fix it for $1, or an email address opens every fix on the page. Only the fixes wait for that, and the page says so and how many there are;
// they are put in the page when they open, never hidden in it. Only what the server returned is shown.
// GRADE_LETTERS (12-31): the normal school scale, worked out from the score on the page. The server's own letter is never shown.
function graderLetter(score) {
    return score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
}
function graderMeaning(score) {
    if (score >= 90) return 'Excellent on its own. Stop polishing and match it to each job.';
    if (score >= 80) return 'Good. A few fixes would make it stronger.';
    if (score >= 70) return 'Fair. The base is there, with gaps to fix.';
    if (score >= 60) return 'Mixed. Some parts work, others need a rewrite.';
    if (score >= 40) return 'It needs real work before you send it.';
    return 'It is hard to follow as it stands. Start with the basics.';
}
var GRADER_STEP = /^(?:add|aim|ask|avoid|break|bring|change|check|choose|clarify|combine|condense|connect|convert|correct|count|create|cut|define|delete|describe|drop|emphasize|ensure|expand|explain|fill|finish|fix|focus|give|group|highlight|identify|include|insert|keep|label|limit|link|list|make|mention|merge|move|name|organize|pick|place|prioritize|proofread|provide|put|quantify|reduce|remove|rename|reorder|replace|rephrase|rewrite|reword|say|separate|shorten|show|simplify|specify|spell|split|standardize|start|state|summarize|swap|tailor|tie|tighten|translate|trim|try|turn|update|use|write)\b(?!\s+(?:of|is|are|was|were)\b)/i;
// Used only when an issue came without a next step of its own.
var GRADER_STEPS = [
    [/clarif|unclear|vague|ambiguous/i, 'Rewrite this part so someone outside your job would understand it.'],
    [/contact|e-?mail|phone/i, 'Put your phone number and email at the top of the page.'],
    [/\bdates?\b|timeline/i, 'Write the month and year you started and left each job.'],
    [/number|metric|quantif|result|outcome|impact|measur|scope/i, 'Add a number you can back up: how many, how often or how much.'],
    [/verb|wording|phras|tense|passive|dut(?:y|ies)/i, 'Start the line with what you did, then say what came of it.'],
    [/summary|objective|profile/i, 'Write two lines: the job you want and the experience you bring to it.'],
    [/skill|keyword/i, 'List the tools and skills you really use, and show each one in a job line.']
];
// One issue as { title, level, problem, step }. The grader writes "what is wrong; what to do", so the step is taken from its own words.
function graderIssue(it) {
    var o = it && typeof it === 'object' && !Array.isArray(it) ? it : null;
    var title = o ? displayText(o.title || o.name || o.label || o.issue) : '';
    var body = o ? displayText(o.description || o.detail || o.details || o.text || o.message || o.notes) : displayText(it);
    var step = o ? displayText(o.next_step || o.fix) : '', cut = /(?:;|[.!?]["\u201d\u2019]?)\s+/g, m;
    if (!step && GRADER_STEP.test(body)) { step = body; body = ''; }
    while (!step && (m = cut.exec(body))) {
        if (GRADER_STEP.test(body.slice(cut.lastIndex))) {
            step = body.slice(cut.lastIndex);
            body = body.slice(0, m.index) + m[0].trim().replace(';', '.');
        }
    }
    if (!step) {
        var known = GRADER_STEPS.filter(function(s) { return s[0].test(title); })[0] || GRADER_STEPS.filter(function(s) { return s[0].test(body); })[0];
        step = known ? known[1] : 'Fix this part in your resume, then grade it again to check.';
    }
    var real = !/^Fix this part in your resume/.test(step); // false = we have no fix to give, so nothing is held back
    if (body === title) body = '';
    step = step.charAt(0).toUpperCase() + step.slice(1);
    // the line of their resume the problem is about, when the grader says which (grader_quote_patch.py)
    var quote = o && typeof o.quote === 'string' ? o.quote.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    return { title: title, quote: quote, level: o ? displayText(o.severity).toLowerCase() : '', problem: body, real: real, step: /[.!?]["\u201d\u2019]?$/.test(step) ? step : step + '.' };
}
var GRADER_TAG = { high: 'Fix first', medium: 'Worth fixing', low: 'Small fix' };
function graderRows(issues) { // worst first
    var rank = { high: 0, medium: 1, low: 2 };
    var place = function(i) { return Object.hasOwn(rank, i.level) ? rank[i.level] : 1; };
    return issues.map(graderIssue).sort(function(a, b) { return place(a) - place(b); });
}
function graderCount(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }
function graderRowHtml(i, n, open) {
    var name = i.title || (i.problem ? '' : 'Problem ' + n), shut = !open && i.real;
    return (name ? '<p class="grader-issue-head"><strong>' + escapeHtml(name) + '</strong>'
            + (Object.hasOwn(GRADER_TAG, i.level) ? ' <span class="grader-issue-tag is-' + i.level + '">' + GRADER_TAG[i.level] + '</span>' : '') + '</p>' : '')
        + (i.quote ? '<p class="grader-issue-line">Your line: \u201c' + escapeHtml(i.quote) + '\u201d</p>' : '')
        + (i.problem ? '<p>' + escapeHtml(i.problem) + '</p>' : '')
        + (shut ? '<button type="button" class="grader-how" aria-label="How to fix it: ' + escapeHtml(name || i.problem) + '. Closed.">How to fix it</button>'
                : '<p class="grader-issue-step"><b>How to fix it:</b> ' + escapeHtml(i.step) + '</p>');
}
// The list. open = with every fix. more = the worst problem already stands above it.
function graderListHtml(view, open) {
    var n = view.list.length, count = n + (view.more ? ' more' : '') + (n === 1 ? ' problem' : ' problems');
    return '<h4 id="graderListHead" tabindex="-1">' + count + (open ? (n === 1 ? ' and how to fix it' : ' and how to fix each') : ' to fix') + '</h4>'
        + (open ? '' : '<p class="grader-list-note">' + (n === 1 ? '' : 'Worst first. ') + (view.member ? 'One press opens ' + (view.shut === 1 ? 'the fix.' : 'the fixes.') : (view.shut === 1 ? 'The fix opens' : 'The fixes open') + ' with your email.') + '</p>')
        + '<ol>' + view.list.map(function(i, k) { return '<li>' + graderRowHtml(i, k + (view.more ? 2 : 1), open) + '</li>'; }).join('') + '</ol>';
}
function graderPaidButton(view, id) {
    return '<button type="button" class="submit-btn" id="' + id + '"><span class="submit-btn__label">' + (view.fixes ? 'Fix it for me' : 'Match it to a job') + '</span><span class="submit-btn__price">$1.00</span></button>';
}
// The $1 way. Below 80 we fix the resume; from 80 there is little to fix, so it is matched to a job.
function graderPaidHtml(view) {
    return '<section class="grader-now">'
        + (view.fixes ? '<h5>We fix it for you</h5>' : '<h5>' + (view.score >= 80 ? 'Good on its own. ' : '') + 'Is it right for the job you want?</h5><p>An employer reads it next to the posting. Paste the posting and we match your resume to it.</p>')
        + '<ul>'
          + '<li>Rewritten from what you already wrote, nothing made up</li>'
          + '<li>A PDF and a Word file, in about a minute</li>'
          + '<li>Free fix or refund if it breaks</li>'
        + '</ul>'
        + graderPaidButton(view, 'graderNextBtn')
        + '<p class="grader-now-note">Your resume comes with you.' + (view.fixes ? ' If a fix needs a number only you know, you add that yourself.' : '') + '</p>'
    + '</section>';
}
// The free way: an address opens the fixes. A signed-in person only presses the button.
function graderSelfHtml(view) {
    var n = view.shut, them = n === 1 ? 'the fix' : n === 2 ? 'both fixes' : 'all ' + n + ' fixes';
    var head = '<section class="grader-self" id="graderEmailCapture" tabindex="-1" data-variant="' + GRADER_EMAIL_VARIANT + '"><h5>Fix it yourself, free</h5>';
    if (view.member) return head + '<p>This opens ' + them + ' right here. No email is sent.</p>'
        + '<button type="button" class="submit-btn" id="graderOpenBtn"><span class="submit-btn__label">Show the full breakdown</span></button></section>';
    return head + '<p>Your email opens ' + them + ' right here, and we send you a copy' + (view.total > 5 ? ' with the 5 that matter most' : '') + '.</p>'
        + '<form class="grader-email-form" novalidate onsubmit="openWithEmail(event); return false;">'
          + '<label class="grader-label" for="graderEmailInput">Email address</label>'
          + '<div class="grader-email-field"><input type="text" inputmode="email" id="graderEmailInput" placeholder="you@email.com" required autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="graderEmailNote"></div>'
          // Never ticked for them: the report goes out either way, the tips only with the box (lead_tips_patch.py keeps to it).
          + '<label class="grader-tips"><input type="checkbox" id="graderTips"><span>Also send me up to three tips</span></label>'
          + '<button type="submit" class="submit-btn" id="graderEmailBtn"><span class="submit-btn__label">Show me how to fix it myself</span></button>'
        + '</form>'
        // What we keep: exactly what the email workflow stores (privacy.html says the same).
        + '<p class="grader-email-note" id="graderEmailNote">You get one email with your report. If you tick the box for tips, we also keep ' + (view.fix ? 'one line, its fix and ' : '') + 'up to 4 of the problems, for 10 days at most, and you can unsubscribe anytime. We keep your email and score until you ask us to delete them.</p>'
    + '</section>';
}
// ---- who is not asked: a signed-in person, someone who opened it before in this browser, a re-grade from our own email
var GRADER_OPEN_KEY = 'atshack_grader_open', graderOpened = false;
function graderMember() {
    try {
        var s = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null');
        s = (s && s.currentSession) || s;
        return s && s.access_token ? { email: (s.user && s.user.email) || '' } : null;
    } catch (_) { return null; }
}
function graderWasOpened() {
    if (graderOpened || typeof window._regradePrev === 'number') return true;
    try { return localStorage.getItem(GRADER_OPEN_KEY) === '1'; } catch (_) { return false; }
}
function graderTell(event, more) {
    var view = window._graderView;
    track(event, Object.assign({ variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(view.score), offer: view.fixes ? 'fix' : 'match' }, more));
}
function graderPay() {
    var view = window._graderView;
    // the same count as before: a click on the $1 offer while a fixed line is shown, below 80
    if (view.fix && view.score < 80) track('grader_fix_click', { variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(view.score) });
    if (view.gate) graderTell(view.open ? 'grader_paid_after_open' : 'grader_paid_instead');
    upsellFromGrader(view.fixes ? 'cleanup' : 'tailor');
}
// Every fix goes into the list, the two ways make room for one quiet line, and the view stands at the list. One change, no movement after it.
function openGraderFixes(how) {
    var view = window._graderView, list = document.getElementById('graderList'), ways = document.getElementById('graderWays');
    if (!view || view.open || !list || !ways) return;
    view.open = graderOpened = true;
    try { localStorage.setItem(GRADER_OPEN_KEY, '1'); } catch (_) {}
    list.innerHTML = graderListHtml(view, true)
        + '<p class="grader-left">' + (view.fixes ? (view.total === 1 ? '1 fix' : view.total + ' fixes') + ' to make by hand. Rather not?' : 'Done with these?')
        + ' <button type="button" id="graderLaterBtn">' + (view.fixes ? 'We can do the rewrite for $1' : 'Match it to a job for $1') + '</button></p>';
    var head = document.getElementById('graderListHead'), sent = document.createElement('p');
    sent.className = 'grader-sent'; sent.id = 'graderSent'; sent.setAttribute('role', 'status');
    head.after(sent);
    ways.remove();
    var jump = document.querySelector('.grader-jump');
    if (jump) jump.style.visibility = 'hidden'; // its place stays, so nothing above the list moves
    document.getElementById('graderLaterBtn').addEventListener('click', graderPay);
    var at = head.getBoundingClientRect();
    if (at.top < 90 || at.top > innerHeight / 2) head.scrollIntoView({ behavior: 'instant', block: 'start' });
    head.focus({ preventScroll: true });
    graderTell('grader_unlocked', { how: how });
}
function graderSentLine(words, button, press) {
    var line = document.getElementById('graderSent');
    if (!line) return;
    line.textContent = words;
    if (!button) return;
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = button;
    b.addEventListener('click', press);
    line.append(' ', b);
}
// Parts of the grade, each only if the server returned it. The text check comes as ats_compatibility.
function graderParts(d) {
    var from = Object.assign({}, d.categories && typeof d.categories === 'object' && !Array.isArray(d.categories) ? d.categories : null);
    if (d.ats_compatibility) from.readability = d.ats_compatibility;
    return Object.keys(from).map(function(key) {
        var v = from[key], raw = v && typeof v === 'object' ? v.score : v;
        var score = (typeof raw === 'number' || typeof raw === 'string' && raw.trim()) && isFinite(Number(raw)) ? Math.round(Math.min(100, Math.max(0, Number(raw)))) : null;
        var name = key.replace(/_/g, ' ');
        return { name: name.charAt(0).toUpperCase() + name.slice(1), score: score, note: v && typeof v === 'object' ? displayText(v.notes || v.note || v.description || v.summary) : '' };
    }).filter(function(p) { return p.score !== null || p.note; });
}
function graderPartsHtml(d) {
    var parts = graderParts(d);
    return parts.length ? '<ul class="grader-parts" aria-label="Parts of the grade">' + parts.map(function(p) {
        return '<li><p class="grader-part-head"><strong>' + escapeHtml(p.name) + '</strong>' + (p.score === null ? '' : ' <span>' + p.score + ' out of 100</span>') + '</p>'
            + (p.note ? '<p>' + escapeHtml(p.note) + '</p>' : '') + '</li>';
    }).join('') + '</ul>' : '';
}
function graderLiftHtml(score) {
    var prev = window._regradePrev;
    if (typeof prev !== 'number' || !isFinite(prev)) return '';
    var delta = score - prev, points = Math.abs(delta) === 1 ? ' point' : ' points';
    return '<p class="grader-lift">Last time ' + prev + ', now ' + score + ': ' + (delta ? Math.abs(delta) + points + (delta > 0 ? ' up.' : ' down.') : 'the same.') + '</p>';
}
// The free check against one job: on this page where the page has it, else on its own page.
function graderJobCheckHtml() {
    var here = document.querySelector('[data-posting-match]'), id = here ? (document.querySelector('[data-jm-after] a[href^="#"]') || here).getAttribute('href') : '';
    return '<p class="grader-now-quiet"><a href="' + (id || '/keyword-extractor.html') + '">Try the free Resume-to-Job Check</a></p>';
}

function renderGraderResult(d) {
    var resultEl = document.getElementById('graderResult');
    d = d || {};
    var score = Number(d.score);
    if (d.score === null || d.score === '' || !isFinite(score)) {
        // No real score came back. Say so plainly instead of showing a fake 0.
        graderFailed('We could not grade that resume. Please try again.');
        return;
    }
    score = Math.round(Math.min(100, Math.max(0, score)));
    // Issues arrive as {title, severity, description} objects (older
    // responses used plain strings). Keep only items with real text.
    var issues = (Array.isArray(d.issues) ? d.issues : []).filter(function(it) { return displayText(it) !== ''; });
    var strengths = (Array.isArray(d.strengths) ? d.strengths : []).filter(function(it) { return displayText(it) !== ''; });
    var gradeLetter = d.grade = graderLetter(score); // d also goes into the emailed report
    var summary = displayText(d.summary);
    var fix = graderFix(d); // one of their own weak lines, fixed (12-28). Optional.
    var rows = graderRows(issues), top = !fix && rows.length ? rows[0] : null, list = top ? rows.slice(1) : rows; // no fixed line: the worst problem with its fix is the free proof
    var shut = rows.length > 1 ? list.filter(function(i) { return i.real; }).length : 0, member = graderMember();
    var view = window._graderView = { score: score, fix: fix, total: rows.length, list: list, more: !!top, shut: shut, member: member,
        fixes: score < 80 && rows.length > 0, gate: shut > 0 && !graderWasOpened(), open: false };
    var CIRC = 2 * Math.PI * 52; // 326.726

    resultEl.innerHTML = '<div class="grader-result-grid">'
        + '<div class="grader-gauge-side"><div class="grader-gauge-col">'
          + '<h3 class="grader-sr" id="graderResultHead" tabindex="-1">Your resume scored ' + score + ' out of 100' + ', grade ' + gradeLetter + '.</h3>'
          + '<div class="gauge" aria-hidden="true">'
            + '<svg viewBox="0 0 120 120" class="gauge-svg">'
              + '<circle cx="60" cy="60" r="52" class="gauge-track"/>'
              + (score ? '<circle cx="60" cy="60" r="52" class="gauge-fill grade--' + gradeLetter + '" style="stroke-dasharray:' + CIRC.toFixed(2) + ';stroke-dashoffset:' + (CIRC * (1 - score / 100)).toFixed(2) + ';"/>' : '')
            + '</svg>'
            + '<div class="gauge-center"><div class="gauge-score">' + score + '</div><div class="gauge-label">out of 100</div></div>'
          + '</div>'
          + '<div class="grader-read">'
            + '<div class="gauge-grade-badge" aria-hidden="true">Grade ' + gradeLetter + '</div>'
            + '<p class="grader-meaning">' + graderMeaning(score) + '</p>'
          + '</div>'
          + (summary ? '<p class="gauge-summary">' + escapeHtml(summary) + '</p>' : '')
          + graderLiftHtml(score)
          + '<div class="grader-offer">' + graderPaidButton(view, 'graderTopBtn') + (view.gate ? '<p class="grader-jump"><a href="#graderEmailCapture">or see how to fix it yourself</a></p>' : '') + '</div>'
          + '<p class="grader-honest">This is our score. Employers do not see it, and there is no single ATS score.</p>'
        + '</div></div>'
        + '<div class="grader-details-col">'
          + (fix ? graderFixHtml(fix) : '')
          + (top ? '<section class="grader-top" aria-labelledby="graderTopHead"><h4 id="graderTopHead">' + (rows.length === 1 ? 'The one thing to fix' : 'Start with this one') + '</h4>' + graderRowHtml(top, 1, true) + '</section>' : '')
          + (list.length ? '<section class="grader-issues" id="graderList">' + graderListHtml(view, !view.gate) + '</section>' : '')
          + (rows.length ? '' : '<section class="grader-issues"><h4>No problems to list</h4><p>Nothing in the text stood out. The next step is a job posting.</p></section>')
        + '</div>'
        + '<section class="grader-ways" id="graderWays" tabindex="-1" aria-labelledby="graderWaysHead">'
          + '<h4 id="graderWaysHead">' + (view.gate ? (view.fixes ? 'Two ways to fix them' : 'Two ways on from here') : 'What to do now') + '</h4>'
          + '<div class="grader-ways-in">' + graderPaidHtml(view) + (view.gate ? graderSelfHtml(view) : '') + '</div>'
        + '</section>'
        + '<div class="grader-more">'
          + (strengths.length ? '<section class="grader-keep"><h4>Worth keeping</h4><ul>' + strengths.map(function(s) { return '<li>' + displayItemHtml(s) + '</li>'; }).join('') + '</ul></section>' : '')
          + graderPartsHtml(d)
          + graderJobCheckHtml()
        + '</div></div>'
        + '<div class="grader-reset-wrap"><button type="button" class="grader-reset" onclick="resetGrader()">Grade another resume</button></div>';
    resultEl.style.display = 'block';
    resultEl.scrollIntoView({ behavior: 'instant', block: 'start' });

    // Stash for the email-report handler.
    window._graderLastResult = d;
    track('resume_graded', { method: graderMode });
    track('grader_result', { score: score, issues: issues.length, variant: GRADER_EMAIL_VARIANT });
    // Screen readers: the focus on the heading reads out the score, the status line says what follows.
    document.getElementById('graderResultHead').focus({ preventScroll: true });
    graderSay(issues.length ? 'Your grade is ready, with ' + graderCount(issues.length, 'problem') + '.' + (view.gate ? ' The fixes are closed. You can open them ' + (member ? 'with one button' : 'with your email') + ', further down.' : '') : 'Your grade is ready.');
    if (view.gate) {
        if (!member) watchGraderEmailAsk(score);
        whenHalfSeen(document.getElementById('graderList') || document.getElementById('graderWays'), function() { graderTell('grader_problems_shown', { problems: rows.length }); });
        document.getElementById('graderList').addEventListener('click', function(e) {
            if (!e.target.closest('.grader-how')) return;
            graderTell('grader_fix_asked');
            if (member) { openGraderFixes('account'); graderOfferCopy(); return; }
            var box = document.getElementById('graderEmailCapture');
            box.scrollIntoView({ behavior: 'instant', block: 'center' });
            document.getElementById('graderEmailInput').focus({ preventScroll: true });
        });
        if (member) document.getElementById('graderOpenBtn').addEventListener('click', function() { openGraderFixes('account'); graderOfferCopy(); });
    }
    whenHalfSeen(document.getElementById('graderWays'), function() { graderTell('grader_ways_shown', { asked: view.gate ? (member ? 'press' : 'email') : 'no' }); });
    if (fix) whenHalfSeen(document.getElementById('graderFix'), function() {
        track('grader_fix_shown', { variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(score) });
    });
    document.getElementById('graderNextBtn').addEventListener('click', graderPay);
    document.getElementById('graderTopBtn').addEventListener('click', function() { graderTell('grader_top_offer_click'); graderPay(); });
}

// One GA event when the email ask is really seen (half of it on screen), so
// 'gave email / saw the ask' is measurable per layout variant.
function graderScoreBand(score) {
    return score >= 90 ? '90+' : score >= 60 ? '60-89' : score >= 40 ? '40-59' : '0-39';
}
// Runs seen() once, when at least half of the box is on screen.
function whenHalfSeen(box, seen) {
    if (!box) return;
    if (!('IntersectionObserver' in window)) { seen(); return; }
    var io = new IntersectionObserver(function(entries) {
        if (entries.some(function(en) { return en.isIntersecting; })) { io.disconnect(); seen(); }
    }, { threshold: 0.5 });
    io.observe(box);
}
function watchGraderEmailAsk(score) {
    whenHalfSeen(document.getElementById('graderEmailCapture'), function() {
        track('grader_email_ask_shown', { variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(score) });
    });
}

// ---------- One of their lines, fixed. The rewrite rules live with the grader (scripts/grade_fix.js).
function graderFix(d) {
    var f = d && d.fix;
    if (!f || typeof f.before !== 'string' || typeof f.after !== 'string') return null;
    var before = f.before.trim(), after = f.after.trim();
    if (!before || !after || before === after) return null;
    return { before: before, after: after, why: typeof f.why === 'string' ? f.why.trim() : '' };
}
// Both lines as HTML: words that are gone are struck, new words are marked. A word that only moved is neither.
function markLineChanges(before, after) {
    var words = function(t) { return t.split(/\s+/); };
    var key = function(w) { return w.toLowerCase().replace(/^[^a-z0-9$]+|[^a-z0-9%]+$/g, ''); };
    function side(text, other, tag) {
        var known = words(other).map(key), html = [], run = [];
        function close() { if (run.length) html.push('<' + tag + '>' + escapeHtml(run.join(' ')) + '</' + tag + '>'); run = []; }
        words(text).forEach(function(w) {
            // the small word right after a dropped opening goes with it: "Responsible for", "In charge of"
            var tail = tag === 's' && run.length && !html.length && /^(?:for|of|with|on|in)$/i.test(w);
            if (tail || known.indexOf(key(w)) === -1) run.push(w);
            else { close(); html.push(escapeHtml(w)); }
        });
        close();
        return html.join(' ');
    }
    return [side(before, after, 's'), side(after, before, 'mark')];
}
function graderFixHtml(fix) {
    var lines = markLineChanges(fix.before, fix.after);
    return '<section class="grader-fix" id="graderFix" aria-labelledby="graderFixHead">'
        + '<h4 id="graderFixHead">One of your lines, fixed</h4>'
        + '<div class="grader-fix-lines">'
          + '<div class="grader-fix-line"><p class="grader-fix-tag">Your line now</p><p class="grader-fix-text">' + lines[0] + '</p></div>'
          + '<div class="grader-fix-line is-fixed"><p class="grader-fix-tag">Fixed</p><p class="grader-fix-text">' + lines[1] + '</p></div>'
        + '</div>'
        + (fix.why ? '<p class="grader-fix-why">' + escapeHtml(fix.why) + '</p>' : '')
    + '</section>';
}

// What the emailed report is built from: the grade with its issues and the fixed line, each cut to a sane size.
// Sent only when the person asks for the report.
function graderReport(grade) {
    var cut = function(v, n) { return displayText(v).slice(0, n); };
    var out = Object.assign({}, grade), fix = graderFix(grade);
    // Worst first, since the email shows the first 5, and each with the same fix as the page.
    out.issues = graderRows((Array.isArray(grade.issues) ? grade.issues : []).filter(function(it) { return displayText(it) !== ''; })).slice(0, 8).map(function(i) {
        var words = cut((i.problem ? i.problem + ' ' : '') + (i.real ? i.step : ''), 400);
        return i.title ? { title: cut(i.title, 120), severity: cut(i.level, 10), description: words } : words;
    });
    if (fix) out.fix = { before: fix.before.slice(0, 450), after: fix.after.slice(0, 600), why: fix.why.slice(0, 200) };
    else delete out.fix;
    return out;
}
// A good address opens every fix at once; the copy by email goes out behind it and never decides what they see.
function openWithEmail(e) {
    if (e && e.preventDefault) e.preventDefault();
    var input = document.getElementById('graderEmailInput');
    if (!input || !window._graderLastResult) return;
    input.value = input.value.trim();
    if (window.ATSEmail ? !window.ATSEmail.validateField(input) : !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(input.value)) { input.focus(); return; }
    var email = input.value;
    var box = document.getElementById('graderTips'), tips = !!box && box.checked; // read before the form makes room for the fixes
    openGraderFixes('email');
    sendGraderReport(email, tips);
}
function graderOfferCopy() {
    var email = window._graderView.member.email;
    if (email) graderSentLine('Want it in your inbox too? We send this one email.', 'Email me a copy', function() {
        sendGraderReport(email);
        document.getElementById('graderListHead').focus({ preventScroll: true });
    });
}
function sendGraderReport(email, tips) {
    var grade = window._graderLastResult, view = window._graderView, band = graderScoreBand(Number(grade.score));
    var body = { mode: 'grade-email', email: email, grade: graderReport(grade), resume: window._graderResumeText || '', tips: tips === true };
    var so = window.SelfOperate;
    var ft = so && typeof so.firstTouch === 'function' ? so.firstTouch() : null;
    if (ft) body.ft = ft;
    var say = function(words, button, press) { if (window._graderView === view) graderSentLine(words, button, press); }; // not on a later grade
    function failed() {
        say('We could not email the copy. Every fix is open here, so you have it all.', 'Try again', function() {
            document.getElementById('graderListHead').focus({ preventScroll: true });
            sendGraderReport(email, tips);
        });
        track('grader_email_failed', { variant: GRADER_EMAIL_VARIANT, score_band: band });
    }
    say('Sending a copy to ' + email + '\u2026');
    fetch(GRADER_EMAIL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    })
    .then(function(r) { return r.json().catch(function() { return {}; }).then(function(data) { return r.ok && data && data.ok === true && !data.error; }); })
    .then(function(sent) {
        // The relay answers {"ok":true} only when the lead workflow ran; any other status or body is a failed send.
        if (!sent) { failed(); return; }
        track('grader_email_capture', { email_domain: email.split('@')[1] || '', variant: GRADER_EMAIL_VARIANT, score_band: band });
        track('grader_email_given', { variant: GRADER_EMAIL_VARIANT, score_band: band });
        say('We sent a copy to ' + email + '. Check spam if you don\u2019t see it in a minute.');
    }, failed);
}

function resetGrader() {
    var resultEl = document.getElementById('graderResult');
    resultEl.style.display = 'none';
    resultEl.innerHTML = '';
    document.getElementById('graderInput').style.display = 'block';
    resetGraderBtn();
    document.getElementById('grader').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// mode 'cleanup' = the whole resume without a job posting; default = tailored to a posting.
function upsellFromGrader(mode) {
    mode = mode === 'cleanup' ? 'cleanup' : 'tailor';
    var text = window._graderResumeText;
    var file = window._graderResumeFile;
    var lastScore = (window._graderLastResult && typeof window._graderLastResult.score === 'number') ? window._graderLastResult.score : null;
    window._checkoutSource = 'grader';
    track('grader_upsell_click', lastScore !== null ? { score: lastScore, variant: GRADER_EMAIL_VARIANT } : { variant: GRADER_EMAIL_VARIANT });

    if (!uploadZone && window.ATSHandoff) {
        var go = function() { location.assign('/tailor/'); };   // the workspace asks before it replaces a different draft
        if (!text && !file) return go();
        window.ATSHandoff.putTailor({ source: 'grader', mode: mode, resumeText: text,
            file: file || null, fileName: file?.name || '', at: Date.now() }).then(go, go);
        return;
    }

    if (file && uploadZone) {
        setTailorUpload(file, text);
        switchResumeTab('upload');
    } else if (text) {
        var pasteEl = document.getElementById('resumeText');
        if (pasteEl) pasteEl.value = text;
        switchResumeTab('paste');
    }

    var genEl = document.getElementById('generate');
    if (genEl) genEl.scrollIntoView({ behavior: 'smooth', block: 'start' });

    setTimeout(function() {
        var jobEl = document.getElementById('jobText');
        if (jobEl) jobEl.focus();
    }, 900);

    toast('Resume loaded. Paste a job posting to continue.', 'success');
}

// Form submit
var form = document.getElementById('resumeForm');
var postingRequired = document.getElementById('postingRequired');
function needsTailorPosting() {
    return getResumeMode() === 'tailor' && jobText.value.replace(/https?:\/\/\S+/gi, '').trim().length < 50;
}
function syncTailorPosting() {
    if (!postingRequired) return;
    var missing = form.dataset.handoff === 'true' && needsTailorPosting();
    var submit = document.getElementById('submitBtn');
    postingRequired.hidden = !missing;
    if (missing) submit.setAttribute('aria-describedby', postingRequired.id);
    else submit.removeAttribute('aria-describedby');
    submit.disabled = missing || form.hasAttribute('aria-busy') ||
        document.body.classList.contains('has-maintenance-banner');
}
function setTailorSubmitting(busy) {
    if (busy) form.setAttribute('aria-busy', 'true');
    else form.removeAttribute('aria-busy');
    if (postingRequired) syncTailorPosting();
    else document.getElementById('submitBtn').disabled = busy;
}
if (form) {
    form.addEventListener('input', function() { showTailorError(form, ''); });
    jobText.addEventListener('input', syncTailorPosting);
    syncTailorPosting();
    form.addEventListener('submit', function(e) {
        e.preventDefault();
        if (document.getElementById('submitBtn').disabled || promoChecking) return;
        var promo = getPromoCode();
        showTailorError(form, '');
        var cleanupOnly = (getResumeMode() === 'cleanup');
        var job = document.getElementById('jobText').value.trim();
        if (!cleanupOnly) {
            if ((!job || job.length < 50) && !(linkReader && linkReader.words())) {
                showTailorError(form, 'Paste the full job description (at least 50 characters).');
                return;
            }
            // A link alone is no posting: the reader fills the box, or says what to do; GPT only ever sees the text in it
            var jobStripped = job.replace(/https?:\/\/\S+/g, '').trim();
            if (jobStripped.length < 50) {
                var linkSays = linkReader && linkReader.words();
                if (linkSays) showTailorFailure(form, { cause: 'need', title: 'The posting is not here yet.', line: linkSays });
                else showTailorError(form, 'Paste the text of the job description. We cannot open links.');
                return;
            }
            if (job.length > MAX_JOB_CHARS) {
                showTailorError(form, 'Job posting too long. Maximum ' + MAX_JOB_CHARS + ' characters.');
                return;
            }
        } else {
            job = '';
        }
        var wantCover = document.getElementById('coverLetter').checked;
        var btn = document.getElementById('submitBtn');

        if (resumeMode === 'paste') {
            var resumeTextVal = document.getElementById('resumeText').value.trim();
            if (!resumeTextVal || resumeTextVal.length < 100) {
                showTailorError(form, 'Paste your full resume (at least 100 characters).');
                return;
            }
            if (resumeTextVal.length > MAX_RESUME_CHARS) {
                showTailorError(form, 'Resume too long. Maximum ' + MAX_RESUME_CHARS + ' characters.');
                return;
            }
            setTailorSubmitting(true);
            btn.innerHTML = '<span class="spinner"></span>Preparing your resume...';
            sendPayload({ resume: resumeTextVal, job_posting: job, include_cover_letter: wantCover }, btn, 'paste', promo);
        } else {
            if (!uploadedResumeName) {
                showTailorError(form, 'Upload your resume or paste its text.', useTailorPaste);
                return;
            }
            setTailorSubmitting(true);
            btn.innerHTML = '<span class="spinner"></span>Reading your resume...';
            readTailorUpload().then(function(text) {
                if (!text || text.length < 50) {
                    resetBtn(btn);
                    showTailorError(form, window.ATSReader ? ATSReader.error('scan') : 'We could not read enough text from your file.', function() {
                        useTailorPaste(text);
                    });
                    return;
                }
                if (text.length > MAX_RESUME_CHARS) {
                    text = text.substring(0, MAX_RESUME_CHARS);
                }
                btn.innerHTML = '<span class="spinner"></span>Preparing your resume...';
                sendPayload({ resume: text, job_posting: job, include_cover_letter: wantCover }, btn, 'upload', promo);
            }).catch(function(err) {
                if (window.ATSReader) err = ATSReader.known(err);
                resetBtn(btn);
                showTailorError(form, err, function() {
                    useTailorPaste(err.resumeText);
                });
            });
        }
    });
}

// The text of a PDF or Word file, with its line breaks. Opening it, and every reason it can fail: assets/file-reader.js.
function extractTextFromFile(file) {
    return fileReader().then(function(reader) { return reader.read(file); }).then(function(got) { return got.text; });
}
// An older copy of a page can run with this script and without file-reader.js, or that file did not arrive: fetch it now, each time it is asked for.
function fileReader() {
    if (window.ATSReader) return Promise.resolve(window.ATSReader);
    return new Promise(function(resolve, reject) {
        var s = document.createElement('script'), timer = setTimeout(done, 15000);
        function done() {
            clearTimeout(timer);
            if (window.ATSReader) return resolve(window.ATSReader);
            s.remove();
            var title = 'The file reader did not load.', line = 'Check your connection, or paste the text.';
            reject(Object.assign(new Error(title + ' ' + line), { file: 'reader', title: title, line: line }));
        }
        s.onload = s.onerror = done;
        s.src = '/assets/file-reader.js?v=1231read';
        document.head.appendChild(s);
    });
}
function reportFile(err, file, tool) {
    if (window.ATSReader) return ATSReader.report(err, file, tool);
    var type = /\.(pdf|docx|doc)$/i.exec(file.name || '');
    track('file_read_failed', { reason: 'reader', file_type: type ? type[1].toLowerCase() : 'other', tool: tool });
}

async function sendPayload(data, btn, inputMethod, promo) {
    data.mode = 'tailor';
    data.amount = data.include_cover_letter ? 150 : 100;
    var pageRadio = document.querySelector('input[name="page_pref"]:checked');
    data.page_pref = (pageRadio && pageRadio.value === '2') ? '2' : '1';
    var email = document.getElementById('userEmail');
    if (!window.ATSEmail.validateForRun(email, { code: promo, cover: data.include_cover_letter })) {
        resetBtn(btn);
        return;
    }
    // JOB_AD_ASK: a posting in the resume box (or the same text in both) is asked about before anything is sent or paid.
    try {
        var adFlow = await import('/assets/job-ad-ask.js?v=20261222a');
        var adAnswer = await adFlow.askAboutJobAd({
            resume: data.resume, job: data.job_posting,
            before: function() { resetBtn(btn); },
            after: function() {
                setTailorSubmitting(true);
                btn.innerHTML = '<span class="spinner"></span>Preparing your resume...';
            }
        });
        if (adAnswer !== 'ok' && adAnswer !== 'continue') {
            adFlow.applyOnTailorPage(adAnswer, data.resume, data.job_posting, form);
            return;
        }
    } catch (eAd) { /* the question is a courtesy; never block an order if it cannot load */ }
    data.user_email = email.value;
    var tool = data.job_posting ? 'tailor' : 'cleanup';
    if (tool !== window.ATSHandoffMode) window.ATSAnalytics?.toolStart(tool);
    if (window.RESUMEGO_USER_ID) {
        data.user_id = window.RESUMEGO_USER_ID;
        // the server trusts only the verified sign-in (Pro quota, saved resume); getSession refreshes an expired token
        try { var gsT = window.__sb && await window.__sb.auth.getSession(); data.access_token = (gsT && gsT.data && gsT.data.session && gsT.data.session.access_token) || ''; } catch (eT) {}
        if (!data.access_token) { try { var lsT = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')); data.access_token = (lsT && (lsT.access_token || (lsT.currentSession && lsT.currentSession.access_token))) || ''; } catch (eL) {} }
    }
    if (promo) data.promo_code = promo;

    var progress;
    var leaving = false;
    try {
        var flow = await import('/assets/tailor-flow.js?v=1231pack');
        if (!promo) await planAnswer();
        if (promo || isProUnderCap()) {
            var view = await import('/assets/tailor-progress.js?v=1231pack');
            progress = view.showWorkspaceProgress(data, true, { file: uploadedFile });
        }
        var resp = await flow.requestTailoring(data);
        if (resp?.payment_url) {
            progress?.close();
            if (resp.pro_cap_reached) {
                var amt = data.buy === 'pack' ? '$5.00 (10 resumes)' : data.include_cover_letter ? '$1.50' : '$1.00';
                var ok = confirm(
                    "You've used your 50 monthly Pro tailorings. Resets " + proResetText() + ".\n\n" +
                    "Continue with this one for " + amt + "? You can also buy a 10-pack code for $5 from the Pricing page."
                );
                if (!ok) { showTailorError(form, flow.CHECKOUT_CANCELED); return; }
            } else if (progress && !flow.confirmCheckoutPrice(data)) {
                showTailorError(form, flow.CHECKOUT_CANCELED);
                return;
            }
            // DOUBLE_CHECKOUT: the button stays off until the page really leaves (released after 20 s if the browser stayed)
            leaving = true;
            setTimeout(function() { resetBtn(btn); }, 20000);
            flow.goToCheckout(resp.payment_url, data, inputMethod, window._checkoutSource || 'direct');
        } else if (resp?.resume_text) {
            var result = { ...resp, email: resp.email ?? data.user_email };
            if (!progress) {
                window.ATSTailorSession?.set('atshack:tailor:inline-result', result);
                showResult(result);
                return;
            }
            // Keep the existing results page for direct code and Pro runs.
            try {
                sessionStorage.setItem('resumegoPromoResult', JSON.stringify({ result: result, tool: tool, pages: data.page_pref }));
                sessionStorage.removeItem('resumegoPromoPayload');
                sessionStorage.removeItem('resumegoPromoInputMethod');
            } catch (_) {
                progress.done(result);
                return;
            }
            progress.done(result, function() { window.location.href = '/success.html?promo=1'; });
        } else {
            var paste = tailorErrorAllowsPaste(resp?.error) ? function() {
                useTailorPaste(inputMethod === 'upload' ? data.resume : '');
            } : null;
            if (progress) progress.fail(form, resp || {}, paste);
            else showTailorError(form, resp || {}, paste);
        }
    } catch (error) {
        if (progress) progress.fail(form, error);
        else showTailorError(form, error);
    } finally {
        if (!leaving) resetBtn(btn);
    }
}

function resetBtn(btn) {
    var label = getResumeMode() === 'cleanup' ? 'Clean up my resume' : 'Tailor my resume';
    btn.innerHTML = '<span class="submit-btn__label">' + label + '</span><span class="submit-btn__price" id="btnPrice"></span>';
    refreshPriceLabel();
    setTailorSubmitting(false);
}

// === PRICING CTAs (10-pack + Pro) ===
// Stripe collects the anonymous 10-pack buyer's email. Pro uses the account email.
// ========== BACKEND HEALTH CHECK ==========
// Pings n8n on page load. If the webhook is unreachable (502, timeout,
// network error), shows a maintenance banner and disables the Generate
// button so users don't submit into a void during deploys / restarts.
function showMaintenanceBanner() {
    if (document.querySelector('.maintenance-banner')) return;
    var b = document.createElement('div');
    b.className = 'maintenance-banner';
    var freeToolsOnly = document.getElementById('graderBtn') && !document.getElementById('resumeForm');
    b.innerHTML = freeToolsOnly
        ? '<strong>Maintenance in progress.</strong> The free tools are paused for a few minutes while we update the system. Refresh in a bit.'
        : '<strong>Maintenance in progress.</strong> Resume tailoring is paused for a few minutes while we update the system. Refresh in a bit.';
    document.body.appendChild(b);
    document.body.classList.add('has-maintenance-banner');
    requestAnimationFrame(function() { b.classList.add('show'); });
    // Disable any submit / generate buttons on the page
    var ids = ['tailorSubmitBtn', 'generateBtn', 'submitBtn', 'buyPackBtn', 'goProBtn', 'graderBtn'];
    ids.forEach(function(id) {
        var el = document.getElementById(id);
        if (el) { el.disabled = true; el.style.opacity = '0.55'; el.style.cursor = 'not-allowed'; }
    });
    // Generic catch: any button with type=submit inside a form
    Array.prototype.forEach.call(document.querySelectorAll('form button[type="submit"], form button:not([type])'), function(el) {
        if (el.closest('#generate')?.querySelector('[data-buy]')) return;   // the Tailor page's button stays alive and says at the button what is wrong, with "Try again"
        el.disabled = true; el.style.opacity = '0.55'; el.style.cursor = 'not-allowed';
    });
}

// The notice locks every button, the paying one too, so one lost or slow answer on a phone is not enough: ask twice, the second time patiently.
function checkBackendHealth(again) {
    // Throttle: if a recent ping confirmed n8n is up, skip. Cuts the homepage
    // health-ping load on the tailor webhook ~80% (most visitors return inside 5min).
    var TTL_MS = 5 * 60 * 1000;
    try {
        var raw = localStorage.getItem('atshack:health:ts');
        var ts = raw ? parseInt(raw, 10) : 0;
        if (ts && (Date.now() - ts) < TTL_MS) return;
    } catch(_) {}
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function() { if (ctrl) ctrl.abort(); }, again ? 12000 : 4500);
    fetch(HEALTH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        signal: ctrl ? ctrl.signal : undefined
    }).then(function(r) {
        clearTimeout(timer);
        if (!r.ok && (r.status === 502 || r.status === 503 || r.status === 504)) {
            showMaintenanceBanner();
            try { localStorage.removeItem('atshack:health:ts'); } catch(_) {}
        } else {
            // any 200 / 4xx response means n8n is reachable; cache the OK.
            try { localStorage.setItem('atshack:health:ts', String(Date.now())); } catch(_) {}
        }
    }).catch(function() {
        clearTimeout(timer);
        if (!again) { setTimeout(function() { checkBackendHealth(true); }, 3000); return; }
        showMaintenanceBanner();
        try { localStorage.removeItem('atshack:health:ts'); } catch(_) {}
    });
}

document.addEventListener('DOMContentLoaded', function() {
    checkBackendHealth();
    // the pack and Pro buttons: assets/buy.js
});

function showResult(data) {
    var names = ATSFileNames.forOrder(data);
    window._lastResult = data;
    var area = document.getElementById('resultArea');
    var content = document.getElementById('resultContent');
    var btn = document.getElementById('submitBtn');

    var html = '<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:1.25rem;">';
    if (data.resume_pdf_base64) {
        html += '<a href="data:application/pdf;base64,' + data.resume_pdf_base64 + '" download="' + names.resume.pdf + '" class="btn">Download Resume PDF</a>';
    }
    // the Word file, and plain words when there is no PDF: no page makes a PDF of its own
    if (data.resume_docx_base64) {
        html += '<a href="data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,' + data.resume_docx_base64 + '" download="' + names.resume.docx + '" class="btn">Download Resume Word</a>';
    }
    if (data.cover_pdf_base64) {
        html += '<a href="data:application/pdf;base64,' + data.cover_pdf_base64 + '" download="' + names.cover_letter.pdf + '" class="btn" style="background:var(--green)">Download Cover Letter PDF</a>';
    }
    html += '</div>';
    var late = ATSFileNames.lateNote ? ATSFileNames.lateNote(data) : '';
    if (late) html += '<p id="pdfNote" role="status" style="margin:0 0 1.25rem;">' + escapeHtml(late) + '</p>';

    if (data.resume_text) {
        if (data.gap || data.ats_report) html += '<section class="gap" id="gapReport"></section>';
        html += '<p id="readyLine" role="status" style="margin:0 0 10px;min-height:24px;line-height:24px"></p><div id="resultPaper"></div>';
        html += '<button onclick="copyResume()" class="btn btn-sm" style="margin-top:.75rem;background:var(--bg-card);color:var(--text-mid);border:1px solid var(--border);" id="copyBtn">Copy Resume Text</button>';
    }
    if (data.cover_letter_text) {
        html += '<details style="margin-top:1.25rem;"><summary style="cursor:pointer;font-weight:600;font-size:.88rem;color:var(--text-mid);">View Cover Letter</summary>';
        html += '<div id="letterPaper" style="margin-top:.75rem;"></div></details>';
    }

    var userEmail = (data.email || '').trim();
    if (userEmail) {
        html += '<div style="margin-top:1rem;padding:.85rem 1.25rem;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius);display:flex;align-items:center;gap:.75rem;">'
            + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366F1" stroke-width="2"><path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>'
            + '<div><span style="font-size:.88rem;color:var(--text);">Resume delivered to <strong>' + escapeHtml(userEmail) + '</strong></span><br><span style="font-size:.75rem;color:var(--text-dim);">Usually about 60 seconds. If you do not see it, check your spam or promotions folder.</span></div></div>';
    }

    content.innerHTML = html;
    ATSPaper.pages(document.getElementById('resultPaper'), { pdf: data.resume_pdf_base64, text: data.resume_text, label: 'Your finished resume' }).then(function(shown) {
        var line = document.getElementById('readyLine');
        if (line && shown && shown.ok && !(data.check_before_send || []).length) return import('/assets/ready-line.js?v=1231pages').then(function(m) { return m.readyLine(line, { text: data.resume_text, pages: shown.pages }); });
    }).catch(function() {});
    var letterPaper = document.getElementById('letterPaper');
    if (letterPaper) ATSPaper.pages(letterPaper, { pdf: data.cover_pdf_base64, text: data.cover_letter_text, label: 'Your cover letter' });
    var gapBox = document.getElementById('gapReport');
    if (gapBox && window.ATSGapReport) ATSGapReport.mount(gapBox, { result: data });
    content.onclick = function(event) {
        if (event.target.closest('a[download]')) window.ATSAnalytics?.track('download', {
            tool: getResumeMode(), file_extension: event.target.closest('a[download]').download.split('.').pop()
        });
    };
    area.style.display = 'block';
    area.scrollIntoView({ behavior: 'smooth' });
    resetBtn(btn);

    window._resumeText = data.resume_text;
}


// The two PDF libraries (130 KB) load when a PDF is asked for, on every page, never with the page (01-01).
var pdfTools;
function loadPdfTools() {
    if (window.jspdf && window.html2canvas) return Promise.resolve();
    if (!pdfTools) pdfTools = Promise.all(['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'].map(function(src) {
        return new Promise(function(done, failed) {
            var s = document.createElement('script');
            s.src = src; s.onload = done; s.onerror = function() { s.remove(); failed(new Error('The PDF tool did not load.')); };
            document.head.appendChild(s);
        });
    })).catch(function(e) { pdfTools = null; throw e; });
    return pdfTools;
}
function printResume() {
    if (!window._resumeText) return;
    if (!(window.jspdf && window.html2canvas)) return loadPdfTools().then(printResume, function() { toast('The PDF could not be made. Check your connection and try again.', 'error'); });
    var text = window._resumeText;
    var lines = text.split('\n');

    // Build HTML for rendering
    var html = '';
    for (var i = 0; i < lines.length; i++) {
        var l = lines[i].trim();
        if (!l) { html += '<div style="height:4px;"></div>'; continue; }
        if (i === 0) { html += '<div style="text-align:center;font-size:22px;font-weight:bold;font-family:Georgia,serif;letter-spacing:1px;">' + escapeHtml(l) + '</div>'; continue; }
        if (i <= 2 && (l.indexOf('|') !== -1 || l.indexOf('@') !== -1)) { html += '<div style="text-align:center;font-size:9px;color:#333;margin-bottom:6px;font-family:Georgia,serif;">' + escapeHtml(l) + '</div>'; continue; }
        if (l.match(/^[A-Z][A-Z &]+$/) && l.length > 3) { html += '<div style="font-size:11px;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-top:10px;padding-bottom:2px;border-bottom:1.5px solid #000;margin-bottom:6px;font-family:Georgia,serif;">' + escapeHtml(l) + '</div>'; continue; }
        var cleaned = escapeHtml(l).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
        if (l.startsWith('* ') || l.startsWith('- ')) { html += '<div style="font-size:10.5px;margin-left:14px;margin-bottom:1px;font-family:Georgia,serif;text-indent:-10px;padding-left:10px;line-height:1.45;">&#8226; ' + cleaned.substring(2) + '</div>'; continue; }
        if (l.indexOf(':') !== -1 && l.match(/^[A-Z]/)) { cleaned = cleaned.replace(/^([^:]+:)/, '<b>$1</b>'); }
        html += '<div style="font-size:10.5px;font-family:Georgia,serif;line-height:1.45;">' + cleaned + '</div>';
    }

    // Create hidden container, render, capture to PDF
    var container = document.createElement('div');
    container.style.cssText = 'position:fixed;left:-9999px;top:0;width:8.5in;padding:0.4in 0.55in;background:#fff;color:#1a1a1a;font-family:Georgia,serif;';
    container.innerHTML = html;
    document.body.appendChild(container);

    html2canvas(container, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(function(canvas) {
        var imgData = canvas.toDataURL('image/jpeg', 0.95);
        var pdf = new jspdf.jsPDF({ orientation: 'portrait', unit: 'in', format: 'letter' });
        var pageWidth = 8.5;
        var pageHeight = 11;
        var imgWidth = pageWidth;
        var imgHeight = (canvas.height * imgWidth) / canvas.width;

        var heightLeft = imgHeight;
        var position = 0;
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        while (heightLeft > 0) {
            position = -pageHeight + (imgHeight - heightLeft - pageHeight);
            pdf.addPage();
            pdf.addImage(imgData, 'JPEG', 0, -(pageHeight * (Math.ceil(imgHeight / pageHeight) - Math.ceil(heightLeft / pageHeight))), imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        pdf.save(window.ATSFileNames ? ATSFileNames.forOrder(window._lastResult, text).resume.pdf : 'Resume.pdf');
        window.ATSAnalytics?.track('download', { tool: getResumeMode(), file_extension: 'pdf' });
        document.body.removeChild(container);
    }).catch(function() {
        document.body.removeChild(container);
        // Fallback to print
        var w = window.open('', '_blank');
        if (!w) return;
        w.document.write('<html><head><style>body{margin:0.4in 0.55in;font-family:Georgia,serif;color:#1a1a1a;}</style></head><body>' + html + '</body></html>');
        w.document.close();
        setTimeout(function() {
            window.ATSAnalytics?.track('download', { tool: getResumeMode(), file_extension: 'pdf' });
            w.print();
        }, 500);
    });
}

function copyResume() {
    if (window._resumeText) {
        navigator.clipboard.writeText(window._resumeText).then(function() {
            var btn = document.getElementById('copyBtn');
            btn.textContent = 'Copied!';
            setTimeout(function() { btn.textContent = 'Copy Resume Text'; }, 2000);
        });
    }
}

function escapeHtml(str) {
    var div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

// Turn an API value (string, number, or an {title, description}-style object
// from the AI endpoints) into plain display text. Never returns
// "[object Object]", "undefined", "null" or "NaN"; returns '' when there is
// nothing real to show, so callers can skip the item.
function displayText(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'string') return v.trim();
    if (typeof v === 'number') return isFinite(v) ? String(v) : '';
    if (typeof v === 'boolean') return '';
    if (Array.isArray(v)) return v.map(displayText).filter(Boolean).join(', ');
    if (typeof v === 'object') {
        var head = displayText(v.title || v.name || v.label || v.issue || v.strength || '');
        var body = displayText(v.description || v.detail || v.details || v.text || v.message || v.fix || v.notes || '');
        if (head && body && head !== body) return head + ': ' + body;
        return head || body;
    }
    return '';
}

// Same, but as HTML with a bold lead-in when the item has a title.
function displayItemHtml(v) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
        var head = displayText(v.title || v.name || v.label || v.issue || v.strength || '');
        var body = displayText(v.description || v.detail || v.details || v.text || v.message || v.fix || v.notes || '');
        if (head && body && head !== body) return '<strong>' + escapeHtml(head) + '.</strong> ' + escapeHtml(body);
        return escapeHtml(head || body);
    }
    return escapeHtml(displayText(v));
}

// FAQ toggle
function toggleFaq(btn) {
    var item = btn.parentElement;
    var wasOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item').forEach(function(el) { el.classList.remove('open'); });
    if (!wasOpen) item.classList.add('open');
}

// Smooth scroll
document.querySelectorAll('a[href^="#"]').forEach(function(a) {
    a.addEventListener('click', function(e) {
        var target = document.querySelector(this.getAttribute('href'));
        if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            var nl = document.getElementById('navLinks'); if (nl) nl.classList.remove('open');
        }
    });
});
