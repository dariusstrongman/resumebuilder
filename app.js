var WEBHOOK_URL       = 'https://n8n.stromation.com/webhook/resume-tailor';
// Re-grade lift: if user lands here from a tailor result email
// (?regrade=1&prev=NN#grader), stash the prev score so renderGraderResult
// can show the lift badge once they grade the new resume.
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
var GRADER_EMAIL_VARIANT = 'answer_first_1230'; // GA param: which grader result layout a visitor saw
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
if (jobText) {
    jobText.addEventListener('input', function() {
        var val = this.value.trim();
        if (val.match(/^https?:\/\//i) && val.length < 200) {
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
    if (coverNote) coverNote.textContent = cleanup ? 'A general letter for your line of work' : coverNoteTailor;
    if (formCardLabel) formCardLabel.textContent = cleanup ? 'CLEAN UP A RESUME' : 'TAILOR A RESUME';
    if (formCardStep)  formCardStep.textContent  = cleanup ? '2 STEPS · 60 SECONDS' : '3 STEPS · 60 SECONDS';
    var submitBtnLabel = document.querySelector('#submitBtn .submit-btn__label');
    if (submitBtnLabel) submitBtnLabel.textContent = cleanup ? 'Clean up my resume' : 'Tailor my resume';
    if (typeof refreshPriceLabel === 'function') refreshPriceLabel();
    syncTailorPosting();
}
document.querySelectorAll('input[name="resumeMode"]').forEach(function(r) {
    r.addEventListener('change', applyModeUI);
});

// Price toggle
var coverCheck = document.getElementById('coverLetter');
var proStatus = { isPro: false, periodUsed: 0, periodLimit: 50, periodEnd: null, capReset: null };
function isProUnderCap() { return proStatus.isPro && proStatus.periodUsed < proStatus.periodLimit; }
// BUTTON_PRICE_TRUTH: use the same validated code and Pro status for the label and submit flow.
function currentPriceLabel() {
    if (getPromoCode()) return 'Free with code';
    if (isProUnderCap()) return 'Free with Pro';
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
    var coverPrice = document.getElementById('coverLetterPrice');
    if (coverPrice) {
        coverPrice.textContent = code ? 'Free with code' : (free ? 'included' : '+$0.50');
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
async function planAnswer() {
    if (!window.RESUMEGO_USER_ID && !savedSignIn()) return;
    if (planState === 'failed' && window.RESUMEGO_USER_ID) updateProStatus(window.RESUMEGO_USER_ID);
    // PLAN_LINE (12-30): nobody looks at a dimmed button without a word. After half a second the button says what it waits for.
    var label = document.querySelector('[data-main-action] .go__lab:not([hidden]), #submitBtn .submit-btn__label'), said = label && label.textContent, began = Date.now();
    for (var until = began + 10000; !planState && Date.now() < until;) {
        await new Promise(function(done) { setTimeout(done, 100); });
        if (label && Date.now() - began > 500) label.textContent = 'Checking your plan…';
    }
    if (label && label.textContent === 'Checking your plan…') label.textContent = said;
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
        var isPro = !!(sub && sub.status === 'active' && (sub.plan === 'pro_monthly' || sub.plan === 'pro_yearly'));
        if (!isPro) {
            proStatus.isPro = false;
            planState = 'known';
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
                if (getPromoCode() || promoChecking) {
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
        document.addEventListener('resumego:auth-ready', openForPackOwner);
        document.addEventListener('atshack:plan', openForPackOwner);
        openForPackOwner();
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
                    var message = code + ' applied';
                    if (left != null) message += ' · ' + left + (left === 1 ? ' use left' : ' uses left');
                    setUI(message, true);
                } else {
                    setUI(result?.reason === 'try_again' ? ATSFriendlyError('', 'codeCheck') : 'Code not found', false, true);
                }
            })
            .catch(function(error) {
                if (controller.signal.aborted && !timedOut) return;
                promoChecking = false;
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
    var validTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (validTypes.indexOf(file.type) === -1 && !file.name.match(/\.(pdf|doc|docx)$/i)) {
        showTailorError(form, 'Choose a PDF or Word file for your resume.', useTailorPaste);
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showTailorError(form, 'That file is over 5 MB. Choose a smaller file.', useTailorPaste);
        return;
    }
    if (/\.doc$/i.test(file.name)) {
        showTailorError(form, 'Save this Word file as .docx or PDF.', useTailorPaste);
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
        var problem = graderFileProblem(file);
        if (problem) { toast(problem, 'error'); return; }
        graderFile = file;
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

// Why a grader file cannot be used, in plain words ('' = fine). Same rules as the tailor upload: PDF or .docx only.
function graderFileProblem(file) {
    var name = (file && file.name) || '';
    if (/\.doc$/i.test(name)) return 'Save this Word file as .docx or PDF.';
    if (!/\.(pdf|docx)$/i.test(name)) return 'Please upload a PDF or Word document.';
    if (file.size > 5 * 1024 * 1024) return 'File is too large. Maximum 5MB.';
    return '';
}
// The specific reason a file could not be read (scanned PDF, unreadable Word file...), never a raw error.
function graderReadMessage(err) {
    var m = String((err && err.message) || '');
    if (/scanned|image-based/i.test(m)) return 'This PDF has no readable text layer. It may be scanned. Please paste your resume text instead.';
    if (/\.doc format/i.test(m)) return 'Please save your .doc file as .docx or PDF, or paste your text.';
    if (/Word/i.test(m)) return 'This Word file could not be read. Please paste your text instead.';
    if (/couldn't read this PDF|Could not parse PDF|PDF parser/i.test(m)) return 'We could not read this file. Try saving it again, or paste your resume text.';
    return 'Could not read the file. Try the Paste text tab.';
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
    ATSFail.show(host, error ? ATSFail.read(error, { free: true, paste: !!paste }) : null, { paste: paste, retry: function() { graderNote(''); gradeResume(); } });
    if (error) host.style.marginTop = '12px';
}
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
function gradeResume() {
    graderNote('');
    var btn = document.getElementById('graderBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span>Reading&hellip;';

    function submit(text) {
        if (!text || text.length < 50) {
            resetGraderBtn();
            graderNote('Paste or upload a resume (at least 50 characters).');
            return;
        }
        if (text.length > MAX_GRADE_CHARS) {
            text = text.substring(0, MAX_GRADE_CHARS);
            toast('Only the first 15,000 characters of your resume are graded.', 'error');
        }

        window._graderResumeText = text;
        window._graderResumeFile = graderFile;

        document.getElementById('graderInput').style.display = 'none';
        document.getElementById('graderLoading').style.display = 'block';
        graderWait(text);
        graderSay('Reading your resume.');

        // A hung server must not leave the spinner up forever: give up after 90 seconds.
        var gradeCtl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        var gradeTimer = setTimeout(function() { if (gradeCtl) gradeCtl.abort(); }, 90000);
        // a signed-in person has their own daily count (assets/grade-who.js)
        import('/assets/grade-who.js?v=1229').then(function(m) { return m.gradeWho(); }).catch(function() { return {}; }).then(function(who) {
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
            document.getElementById('graderLoading').style.display = 'none';
            if (data && data.not_resume) { showGraderRefusal(data); return; }
            if (data && data.error) { graderFailed(data.error); return; }
            renderGraderResult(data);
        })
        .catch(function(error) {
            clearTimeout(gradeTimer);
            graderFailed(error);
        });
    }

    if (graderMode === 'paste') {
        submit(document.getElementById('graderResumeText').value.trim());
    } else {
        if (!graderFile) {
            resetGraderBtn();
            graderNote('Paste or upload a resume first.');
            return;
        }
        extractTextFromFile(graderFile).then(submit).catch(function(err) {
            resetGraderBtn();
            graderNote(graderReadMessage(err), function() { graderNote(''); switchGraderTab('paste'); document.getElementById('graderResumeText').focus(); });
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

// ---------- The result, answer first (12-30): the score and what it means, every issue with its next step, what else the answer holds,
// what to do now, and only then the optional email. Nothing is held back for the email. Only what the server returned is shown.
function graderMeaning(score) {
    if (score >= 90) return 'Excellent on its own. Stop polishing and match it to each job.';
    if (score >= 75) return 'Good. A few fixes would make it stronger.';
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
    if (body === title) body = '';
    step = step.charAt(0).toUpperCase() + step.slice(1);
    return { title: title, level: o ? displayText(o.severity).toLowerCase() : '', problem: body, step: /[.!?]["\u201d\u2019]?$/.test(step) ? step : step + '.' };
}
function graderIssuesHtml(issues) {
    if (!issues.length) return '<section class="grader-issues"><h4>No issues to list</h4><p>Nothing in the text stood out as a problem. The next step is a job posting.</p></section>';
    var rank = { high: 0, medium: 1, low: 2 }, tag = { high: 'Fix first', medium: 'Worth fixing', low: 'Small fix' };
    var place = function(i) { return Object.hasOwn(rank, i.level) ? rank[i.level] : 1; };
    var rows = issues.map(graderIssue).sort(function(a, b) { return place(a) - place(b); });
    return '<section class="grader-issues">'
        + '<h4>' + (rows.length === 1 ? '1 issue and how to fix it' : rows.length + ' issues and how to fix each') + '</h4><ol>'
        + rows.map(function(i) {
            return '<li>' + (i.title ? '<p class="grader-issue-head"><strong>' + escapeHtml(i.title) + '</strong>'
                    + (Object.hasOwn(tag, i.level) ? ' <span class="grader-issue-tag is-' + i.level + '">' + tag[i.level] + '</span>' : '') + '</p>' : '')
                + (i.problem ? '<p>' + escapeHtml(i.problem) + '</p>' : '')
                + '<p class="grader-issue-step"><b>Next step:</b> ' + escapeHtml(i.step) + '</p></li>';
        }).join('') + '</ol></section>';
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
    var gradeLetter = displayText(d.grade);
    var summary = displayText(d.summary);
    var fix = graderFix(d); // one of their own weak lines, fixed (12-28). Optional.
    var gradeClass = score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
    var CIRC = 2 * Math.PI * 52; // 326.726

    resultEl.innerHTML = '<div class="grader-result-grid">'
        + '<div class="grader-gauge-col">'
          + '<h3 class="grader-sr" id="graderResultHead" tabindex="-1">Your resume scored ' + score + ' out of 100' + (gradeLetter ? ', grade ' + escapeHtml(gradeLetter) : '') + '.</h3>'
          + '<div class="gauge" aria-hidden="true">'
            + '<svg viewBox="0 0 120 120" class="gauge-svg">'
              + '<circle cx="60" cy="60" r="52" class="gauge-track"/>'
              + (score ? '<circle cx="60" cy="60" r="52" class="gauge-fill grade--' + gradeClass + '" style="stroke-dasharray:' + CIRC.toFixed(2) + ';stroke-dashoffset:' + (CIRC * (1 - score / 100)).toFixed(2) + ';"/>' : '')
            + '</svg>'
            + '<div class="gauge-center"><div class="gauge-score">' + score + '</div><div class="gauge-label">out of 100</div></div>'
          + '</div>'
          + '<div class="grader-read">'
            + (gradeLetter ? '<div class="gauge-grade-badge" aria-hidden="true">Grade ' + escapeHtml(gradeLetter) + '</div>' : '')
            + '<p class="grader-meaning">' + graderMeaning(score) + '</p>'
          + '</div>'
          + graderLiftHtml(score)
          + (summary ? '<p class="gauge-summary">' + escapeHtml(summary) + '</p>' : '')
          + '<p class="grader-honest">This is our score. Employers do not see it, and there is no single ATS score.</p>'
        + '</div>'
        + '<div class="grader-details-col">'
          + graderIssuesHtml(issues)
          + (fix ? graderFixHtml(fix) : '')
          + graderPartsHtml(d)
          + (strengths.length ? '<section class="grader-keep"><h4>Worth keeping</h4><ul>' + strengths.map(function(s) { return '<li>' + displayItemHtml(s) + '</li>'; }).join('') + '</ul></section>' : '')
          + '<section class="grader-now"><h4>What to do now</h4>'
            + '<p>' + (issues.length ? 'Fix what you can from the list. Then match your resume to one job.' : 'Match your resume to one job.')
              + ' This score looked at your resume on its own. An employer reads it next to a job posting.</p>'
            + '<button type="button" class="submit-btn" id="graderNextBtn"><span class="submit-btn__label">Tailor my resume</span><span class="submit-btn__price">$1.00</span></button>'
            + '<p class="grader-now-note">Your resume comes with you. Paste the posting and get a PDF and a Word file, using only what is true for you. No posting yet? Choose Clean up on the next page.</p>'
            + graderJobCheckHtml()
          + '</section>'
          + '<section class="grader-email-capture" id="graderEmailCapture" data-variant="' + GRADER_EMAIL_VARIANT + '">'
            + '<h4>Want a copy by email? <span class="grader-optional">Optional</span></h4>'
            + '<p>You get one email with this report as soon as you ask. After that, up to three follow-up tips, and no more. You can unsubscribe anytime.</p>'
            + '<form class="grader-email-form" novalidate onsubmit="sendGraderReport(event); return false;">'
              + '<label class="grader-label" for="graderEmailInput">Email address</label>'
              + '<div class="grader-email-field"><input type="text" inputmode="email" id="graderEmailInput" placeholder="you@email.com" required autocomplete="email" autocapitalize="none" spellcheck="false" aria-describedby="graderEmailNote"></div>'
              + '<button type="submit" class="submit-btn" id="graderEmailBtn"><span class="submit-btn__label">Email my report</span></button>'
              // The note sits in a band that is always reserved; a typo hint takes its place, so nothing moves.
              // What we keep for the tips: exactly what the email workflow stores (privacy.html says the same).
              + '<p class="grader-email-note" id="graderEmailNote">For the tips we keep ' + (fix ? 'one line, its fix and ' : '') + 'up to 4 of the issues, for 10 days at most.</p>'
            + '</form>'
          + '</section>'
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
    graderSay(issues.length ? 'Your grade is ready, with ' + issues.length + (issues.length === 1 ? ' issue' : ' issues') + ' and what to do next.' : 'Your grade is ready.');
    watchGraderEmailAsk(score);
    if (fix) whenHalfSeen(document.getElementById('graderFix'), function() {
        track('grader_fix_shown', { variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(score) });
    });
    document.getElementById('graderNextBtn').addEventListener('click', function() {
        // the same count as before: a click on the $1 offer while a fixed line is shown, below 80
        if (fix && score < 80) track('grader_fix_click', { variant: GRADER_EMAIL_VARIANT, score_band: graderScoreBand(score) });
        upsellFromGrader();
    });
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
    out.issues = (Array.isArray(grade.issues) ? grade.issues : []).slice(0, 8).map(function(it) {
        return it && typeof it === 'object' && !Array.isArray(it)
            ? { title: cut(it.title, 120), severity: cut(it.severity, 10), description: cut(it.description, 400) } : cut(it, 400);
    }).filter(function(it) { return displayText(it) !== ''; });
    if (fix) out.fix = { before: fix.before.slice(0, 450), after: fix.after.slice(0, 600), why: fix.why.slice(0, 200) };
    else delete out.fix;
    return out;
}
function sendGraderReport(e) {
    if (e && e.preventDefault) e.preventDefault();
    var capture = document.getElementById('graderEmailCapture');
    var input = document.getElementById('graderEmailInput');
    var btn = document.getElementById('graderEmailBtn');
    if (!capture || !input || !btn) return;

    if (!window.ATSEmail.validateField(input)) return;
    var email = input.value;

    var grade = window._graderLastResult || null;
    var resumeText = window._graderResumeText || '';
    if (!grade) {
        toast('Grade result missing. Please grade your resume first.', 'error');
        return;
    }

    btn.disabled = true;
    var label = btn.querySelector('.submit-btn__label');
    var prevLabel = label ? label.textContent : null;
    if (label) label.textContent = 'Sending…';

    var band = graderScoreBand(Number(grade.score));

    var body = { mode: 'grade-email', email: email, grade: graderReport(grade), resume: resumeText };
    var so = window.SelfOperate;
    var ft = so && typeof so.firstTouch === 'function' ? so.firstTouch() : null;
    if (ft) body.ft = ft;

    fetch(GRADER_EMAIL_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
    })
    .then(function(r) { return r.json().catch(function() { return {}; }).then(function(data) { return { ok: r.ok, data: data }; }); })
    .then(function(res) {
        var data = res.data;
        // The relay answers {"ok":true} only when the lead workflow ran; any other status or body is a failed send.
        if (!res.ok || !data || data.ok !== true || data.error) {
            btn.disabled = false;
            if (label && prevLabel) label.textContent = prevLabel;
            toast(ATSFriendlyError(data && data.error, 'email'), 'error');
            track('grader_email_failed', { variant: GRADER_EMAIL_VARIANT, score_band: band });
            return;
        }
        track('grader_email_capture', { email_domain: email.split('@')[1] || '', variant: GRADER_EMAIL_VARIANT, score_band: band });
        track('grader_email_given', { variant: GRADER_EMAIL_VARIANT, score_band: band });
        var old = document.querySelector('.toast--error.show');
        if (old) old.classList.remove('show'); // an earlier failed try is over
        // Keep the box the same height so nothing below it moves.
        capture.style.minHeight = capture.offsetHeight + 'px';
        capture.classList.add('is-sent');
        capture.innerHTML = '<div class="grader-email-success">'
            + '<h4 tabindex="-1">Sent. Check your inbox.</h4>'
            + '<p>Your report is on its way to <strong>' + escapeHtml(email) + '</strong>. '
            + 'It can take a minute. Check spam if you don’t see it.</p>'
            + '<p>Up to three follow-up tips come after it. You can unsubscribe anytime.</p>'
            + '</div>';
        var sent = capture.querySelector('h4');
        if (sent) sent.focus({ preventScroll: true }); // the button they pressed is gone
    })
    .catch(function(error) {
        btn.disabled = false;
        if (label && prevLabel) label.textContent = prevLabel;
        toast(ATSFriendlyError(error, 'email'), 'error');
        track('grader_email_failed', { variant: GRADER_EMAIL_VARIANT, score_band: band });
    });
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
            if (!job || job.length < 50) {
                showTailorError(form, 'Paste the full job description (at least 50 characters).');
                return;
            }
            // Block bare-URL submissions: we cannot fetch pages, GPT only sees the literal text
            var jobStripped = job.replace(/https?:\/\/\S+/g, '').trim();
            if (jobStripped.length < 50) {
                showTailorError(form, 'Paste the text of the job description. We cannot open links.');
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
                    showTailorError(form, 'We could not read enough text from your file.', function() {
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
                console.error('File extraction error:', err.message);
                resetBtn(btn);
                showTailorError(form, 'We could not read your file.', function() {
                    useTailorPaste(err.resumeText);
                });
            });
        }
    });
}

// Detects PDFs whose text was extracted as positioned single letters
// ("B P - C E O" style). These come from graphic-tool exports (Canva,
// InDesign, etc.) and from kerned/letter-spaced layouts. The text looks
// long enough to pass a length check but is unusable downstream.
function looksLikeBrokenExtraction(text) {
    if (!text) return true;
    // Strongest signal: PDFs with letter-positioned text leak null bytes
    // and other control chars into the extraction. Real text never has these.
    var ctrlMatches = text.match(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g);
    if (ctrlMatches && ctrlMatches.length >= 5) return true;
    function score(t) {
        var words = t.split(/\s+/).filter(function(w) { return w.length > 0; });
        if (words.length < 8) return null;
        var single = 0, totalLen = 0, maxRun = 0, currentRun = 0;
        for (var i = 0; i < words.length; i++) {
            var w = words[i];
            if (w.length === 1 && /[A-Za-z]/.test(w)) {
                single++;
                currentRun++;
                if (currentRun > maxRun) maxRun = currentRun;
            } else {
                currentRun = 0;
            }
            totalLen += w.length;
        }
        return { ratio: single / words.length, avg: totalLen / words.length, maxRun: maxRun, words: words.length };
    }
    // Check the whole document — catches PDFs that are broken throughout
    var whole = score(text);
    if (whole && whole.words >= 20) {
        if (whole.ratio > 0.25 || whole.avg < 2.8 || whole.maxRun >= 5) return true;
    }
    // Check just the first 400 chars — catches PDFs where the header/name
    // is letter-positioned (Canva/InDesign style) even if the body parses fine.
    // A real resume header has a name + contact line in continuous text.
    var head = score(text.substring(0, 400));
    if (head && (head.ratio > 0.30 || head.maxRun >= 4)) return true;
    // Final signal: count runs of 5+ consecutive whitespace chars in first
    // 600 chars. Real text never has these. Letter-positioned PDFs have
    // them everywhere because each letter sits at its own x-coordinate.
    var headRaw = text.substring(0, 600);
    var bigGaps = (headRaw.match(/\s{5,}/g) || []).length;
    if (bigGaps >= 3) return true;
    return false;
}

// Rebuilds a PDF page's lines from PDF.js text items (same rule as assets/tailor-resume-file.js pdfPageText).
// Every resume upload must send text WITH line breaks: the tailor engine cannot read a flat one-line resume.
function pdfItemsToLines(items) {
    var lines = [], line = '', prior = null;
    (items || []).forEach(function(item) {
        if (!('str' in item)) return;
        if (!item.str.trim() && !item.hasEOL) return;
        var height = Math.abs(item.height) || 10;
        var x = item.transform[4], y = item.transform[5];
        if (prior && Math.abs(y - prior.y) > Math.min(2.5, height * 0.22)) { lines.push(line.trim()); line = ''; }
        if (line && prior && x - prior.end > height * 0.08 && !/\s$/.test(line) && !/^\s/.test(item.str)) line += ' ';
        line += item.str;
        prior = { y: y, end: x + item.width };
        if (item.hasEOL) { lines.push(line.trim()); line = ''; prior = null; }
    });
    if (line.trim()) lines.push(line.trim());
    return lines.join('\n').trim();
}

function extractTextFromFile(file) {
    return new Promise(function(resolve, reject) {
        function rejectExtraction(message, text) {
            reject(Object.assign(new Error(message), { resumeText: text }));
        }

        var reader = new FileReader();
        reader.onerror = function() { reject(new Error('Could not read file')); };
        reader.onload = function() {
            var arrayBuffer = reader.result;

            if (file.name.match(/\.pdf$/i)) {
                if (window.pdfjsLib) {
                    try {
                        var loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
                        loadingTask.promise.then(function(pdf) {
                            var pages = [];
                            var done = 0;
                            var total = pdf.numPages;
                            if (total === 0) { reject(new Error('PDF has no pages')); return; }
                            for (var i = 1; i <= total; i++) {
                                (function(pageNum) {
                                    pdf.getPage(pageNum).then(function(page) {
                                        page.getTextContent().then(function(content) {
                                            // 12-15 (stupid-proof #1, RESUME_TEXT_HAS_LINES): keep the PDF's line breaks; the engine fails on flat text
                                            var text = pdfItemsToLines(content.items);
                                            pages[pageNum - 1] = text;
                                            done++;
                                            if (done === total) {
                                                var result = pages.join('\n\n').trim();
                                                if (result.length <= 50) {
                                                    rejectExtraction('PDF appears to be scanned or image-based. Please use the Paste Text tab.', result);
                                                } else if (looksLikeBrokenExtraction(result)) {
                                                    rejectExtraction("We couldn't read this PDF cleanly (looks like it was designed in Canva or a similar tool that positions every letter). Please paste the text in the Paste Text tab, or re-export your resume from Word as PDF and try again.", result);
                                                } else {
                                                    resolve(result);
                                                }
                                            }
                                        }).catch(function() { done++; pages[pageNum-1] = ''; if (done === total) resolve(pages.join('\n\n').trim()); });
                                    }).catch(function() { done++; pages[pageNum-1] = ''; if (done === total) resolve(pages.join('\n\n').trim()); });
                                })(i);
                            }
                        }).catch(function(e) { reject(new Error('Could not parse PDF: ' + (e.message || e))); });
                    } catch(e) { reject(new Error('PDF parser error: ' + e.message)); }
                } else {
                    reject(new Error('PDF reader not loaded. Try refreshing the page, or use the Paste Text tab.'));
                }
            } else if (file.name.match(/\.docx$/i)) {
                if (window.mammoth) {
                    mammoth.extractRawText({ arrayBuffer: arrayBuffer }).then(function(result) {
                        var text = (result.value || '').trim();
                        if (text.length <= 50) {
                            rejectExtraction('Could not extract text from Word document', text);
                        } else if (looksLikeBrokenExtraction(text)) {
                            rejectExtraction("We couldn't read this Word file cleanly. Please paste the text in the Paste Text tab instead.", text);
                        } else {
                            resolve(text);
                        }
                    }).catch(function(e) { reject(new Error('Word parser error: ' + (e.message || e))); });
                } else {
                    reject(new Error('Word reader not loaded. Try refreshing the page, or use the Paste Text tab.'));
                }
            } else if (file.name.match(/\.doc$/i)) {
                reject(new Error('.doc format is not supported. Please save as .docx or PDF, or use the Paste Text tab.'));
            } else {
                reject(new Error('Unsupported file type. Please upload a PDF or .docx file.'));
            }
        };
        reader.readAsArrayBuffer(file);
    });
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
        var flow = await import('/assets/tailor-flow.js?v=20261230a');
        if (!promo) await planAnswer();
        if (promo || isProUnderCap()) {
            var view = await import('/assets/tailor-progress.js?v=20261230a');
            progress = view.showWorkspaceProgress(data, true, { file: uploadedFile });
        }
        var resp = await flow.requestTailoring(data);
        if (resp?.payment_url) {
            progress?.close();
            if (resp.pro_cap_reached) {
                var amt = data.include_cover_letter ? '$1.50' : '$1.00';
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
        el.disabled = true; el.style.opacity = '0.55'; el.style.cursor = 'not-allowed';
    });
}

function checkBackendHealth() {
    // Throttle: if a recent ping confirmed n8n is up, skip. Cuts the homepage
    // health-ping load on the tailor webhook ~80% (most visitors return inside 5min).
    var TTL_MS = 5 * 60 * 1000;
    try {
        var raw = localStorage.getItem('atshack:health:ts');
        var ts = raw ? parseInt(raw, 10) : 0;
        if (ts && (Date.now() - ts) < TTL_MS) return;
    } catch(_) {}
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = setTimeout(function() { if (ctrl) ctrl.abort(); }, 4500);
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
        showMaintenanceBanner();
        try { localStorage.removeItem('atshack:health:ts'); } catch(_) {}
    });
}

document.addEventListener('DOMContentLoaded', function() {
    checkBackendHealth();
    var packBtn = document.getElementById('buyPackBtn');
    var proBtn = document.getElementById('goProBtn');

    // signed-in members send their access token with a pack purchase so the pack is saved on the account (verified server-side; no token = a code-only pack)
    function tokenFresh(t) { try { var p = JSON.parse(atob(String(t).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); return !!p.exp && p.exp * 1000 > Date.now() + 60000; } catch (e) { return false; } }
    function packToken() { try { var t = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')); return (t && (t.access_token || (t.currentSession && t.currentSession.access_token))) || ''; } catch (e) { return ''; } }

    function startCheckout(btn, body, anonRedirect) {
        var origHTML = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<span class="submit-btn__label">Redirecting…</span>';
        fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        })
        .then(function(r) { return r.json(); })
        .then(function(resp) {
            if (resp.payment_url) {
                window.ATSAnalytics?.track('begin_checkout', {
                    tool: body.mode === 'buy_pack' ? 'pack' : 'pro', plan: body.plan, source: 'home'
                });
                window.location.href = resp.payment_url;
            } else {
                toast(ATSFriendlyError(resp?.error, 'pay'), 'error');
                btn.disabled = false;
                btn.innerHTML = origHTML;
            }
        })
        .catch(function(error) {
            toast(ATSFriendlyError(error, 'pay'), 'error');
            btn.disabled = false;
            btn.innerHTML = origHTML;
        });
    }

    if (packBtn) {
        packBtn.addEventListener('click', function(e) {
            e.preventDefault();
            // Stripe Checkout collects the email itself. No upfront prompt needed.
            startCheckout(packBtn, { mode: 'buy_pack', access_token: packToken() });
        });
    }

    if (proBtn) {
        proBtn.addEventListener('click', function(e) {
            e.preventDefault();
            var plan = (proBtn.dataset.plan === 'pro_yearly') ? 'pro_yearly' : 'pro_monthly';
            if (!window.RESUMEGO_USER_ID) {
                // Carry the chosen plan through login inside `next` so
                // account.html can auto-fire checkout on arrival.
                window.location.href = '/login.html?next=' + encodeURIComponent('/account.html?intent=' + plan);
                return;
            }
            // an expired stored sign-in would be refused (401): account.html refreshes it and starts this checkout itself
            if (!tokenFresh(packToken())) { window.location.href = '/account.html?intent=' + plan; return; }
            startCheckout(proBtn, {
                mode: 'create_subscription',
                plan: plan,
                user_id: window.RESUMEGO_USER_ID,
                user_email: window.RESUMEGO_USER_EMAIL,
                site_url: window.location.origin,
                access_token: packToken()
            });
        });
    }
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
    } else if (data.resume_text) {
        html += '<button onclick="printResume()" class="btn">Download Resume PDF</button>';
    }
    if (data.cover_pdf_base64) {
        html += '<a href="data:application/pdf;base64,' + data.cover_pdf_base64 + '" download="' + names.cover_letter.pdf + '" class="btn" style="background:var(--green)">Download Cover Letter PDF</a>';
    }
    html += '</div>';

    if (data.resume_text) {
        if (data.gap || data.ats_report) html += '<section class="gap" id="gapReport"></section>';
        html += '<div id="resultPaper"></div>';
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
    ATSPaper.pages(document.getElementById('resultPaper'), { pdf: data.resume_pdf_base64, text: data.resume_text, label: 'Your finished resume' });
    var letterPaper = document.getElementById('letterPaper');
    if (letterPaper) ATSPaper.pages(letterPaper, { pdf: data.cover_pdf_base64, text: data.cover_letter_text, label: 'Your cover letter' });
    var gapBox = document.getElementById('gapReport');
    if (gapBox && window.ATSGapReport) ATSGapReport.mount(gapBox, { result: data });
    content.onclick = function(event) {
        if (event.target.closest('a[download]')) window.ATSAnalytics?.track('download', {
            tool: getResumeMode(), file_extension: 'pdf'
        });
    };
    area.style.display = 'block';
    area.scrollIntoView({ behavior: 'smooth' });
    resetBtn(btn);

    window._resumeText = data.resume_text;
}


function printResume() {
    if (!window._resumeText) return;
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

// Before/After rotation
var docExamples = [
    { name: 'Maria Gonzalez', contact: '469-555-0234 | mariag88@yahoo.com',
      beforeCustom: true,
      beforeHtml: '<div style="font-size:.7rem;font-weight:700;margin-bottom:.1rem;">Maria Gonzalez</div><div style="font-size:.48rem;color:#555;margin-bottom:.4rem;">469-555-0234 | mariag88@yahoo.com</div>'
        + '<div style="font-size:.5rem;font-weight:700;margin-bottom:.15rem;">OBJECTIVE</div>'
        + '<div style="font-size:.48rem;color:#666;margin-bottom:.3rem;font-style:italic;">Hardworking retail professional looking for a new opportunity where I can use my skills to help a team succeed and grow in my career.</div>'
        + '<div style="font-size:.5rem;font-weight:700;margin-bottom:.15rem;">WORK HISTORY</div>'
        + '<div style="font-size:.48rem;"><b>Store Manager</b> - Dollar General<br>Mesquite TX | 2019 - Present</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.1rem 0 .05rem .5rem;">&#8226; Responsible for managing day to day store operations</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .05rem .5rem;">&#8226; Handle scheduling for a team of employees</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .05rem .5rem;">&#8226; Deal with customer complaints and resolve issues</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .05rem .5rem;">&#8226; Close out registers and prepare nightly deposits</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .2rem .5rem;">&#8226; Train new hires on store procedures</div>'
        + '<div style="font-size:.48rem;"><b>Cashier</b> - Walmart<br>Garland TX | 2016 - 2019</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.1rem 0 .05rem .5rem;">&#8226; Worked the cash register</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .05rem .5rem;">&#8226; Stocked shelves</div>'
        + '<div style="font-size:.45rem;color:#444;margin:.05rem 0 .2rem .5rem;">&#8226; Helped customers find stuff</div>'
        + '<div style="font-size:.5rem;font-weight:700;margin-bottom:.15rem;">SKILLS</div>'
        + '<div style="font-size:.45rem;color:#444;">Customer Service, Cash Handling, Microsoft Word, Team Player, Hard Worker, Detail Oriented</div>'
        + '<div style="font-size:.5rem;font-weight:700;margin-top:.25rem;margin-bottom:.1rem;">EDUCATION</div>'
        + '<div style="font-size:.45rem;color:#444;">McKinney High School - Diploma, 2015</div>',
      afterSummary: 'Retail operations manager with 5+ years overseeing daily store operations, P&L reporting, and team development. Track record of training and retaining staff in a high-volume, fast-paced environment.',
      afterJobs: [
        { title: 'Store Manager', co: 'Dollar General, Mesquite TX', date: '2019 - Present', bullets: ['Managed daily operations for a <span class="dp-kw">high-volume retail location</span>, overseeing <span class="dp-kw">P&L reporting</span>, cash reconciliation, and deposit preparation', 'Recruited, scheduled, and <span class="dp-kw">developed a team</span> of ~10 associates, reducing turnover through structured onboarding and coaching', 'Resolved customer escalations and implemented <span class="dp-kw">service recovery processes</span>, maintaining store satisfaction scores above district average', 'Oversaw <span class="dp-kw">inventory management</span> and <span class="dp-kw">loss prevention</span>, conducting nightly audits and shrinkage reporting', 'Trained 30+ new hires over 5 years on POS systems, merchandising standards, and safety protocols'] },
        { title: 'Cashier', co: 'Walmart, Garland TX', date: '2016 - 2019', bullets: ['Processed ~200 transactions daily across register and self-checkout, maintaining accuracy and speed during peak hours', 'Managed shelf inventory and product displays for 3 departments, executing weekly <span class="dp-kw">planogram resets</span>', 'Assisted customers with product location and returns, averaging 95%+ satisfaction on post-transaction surveys'] }
      ],
      afterSkills: '<b>Operations:</b> P&L Reporting, Inventory Management, Loss Prevention, Scheduling<br><b>Leadership:</b> Team Development, Hiring, Training, Performance Coaching<br><b>Systems:</b> POS Systems, Planogram Management, Cash Handling',
      afterEdu: null,
      beforeScore: 23, afterScore: 87 },

    { name: 'James Chen', contact: 'jchen.dev@gmail.com | 972-555-3344 | github.com/jameschen',
      beforeCustom: true,
      beforeHtml: '<div style="text-align:center;margin-bottom:.3rem;"><div style="font-size:.8rem;font-weight:700;">James Chen</div><div style="font-size:.45rem;color:#555;">jchen.dev@gmail.com | 972-555-3344 | github.com/jameschen | Dallas, TX</div></div>'
        + '<div style="font-size:.5rem;font-weight:700;border-bottom:1px solid #ccc;margin:.3rem 0 .15rem;">Summary</div>'
        + '<div style="font-size:.46rem;color:#555;margin-bottom:.25rem;">Experienced software developer with skills in multiple programming languages and technologies. Strong problem solver with attention to detail.</div>'
        + '<div style="font-size:.5rem;font-weight:700;border-bottom:1px solid #ccc;margin:.3rem 0 .15rem;">Technical Skills</div>'
        + '<div style="font-size:.45rem;color:#444;margin-bottom:.25rem;">JavaScript, React, Node.js, PostgreSQL, Git, HTML/CSS, Problem Solving, Communication, Teamwork</div>'
        + '<div style="font-size:.5rem;font-weight:700;border-bottom:1px solid #ccc;margin:.3rem 0 .15rem;">Experience</div>'
        + '<div style="font-size:.48rem;margin-bottom:.05rem;"><b>Software Developer</b> | Acme Corp | Dallas, TX | Jan 2020 - Present</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Build and maintain web applications</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Write REST APIs in Node.js</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Manage PostgreSQL databases</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Participate in code reviews</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .15rem .4rem;">- Fix bugs reported by QA team</div>'
        + '<div style="font-size:.48rem;margin-bottom:.05rem;"><b>Junior Developer</b> | Startup Inc | Austin, TX | Jun 2018 - Dec 2019</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Developed frontend features using HTML, CSS, JavaScript</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .03rem .4rem;">- Fixed bugs and wrote unit tests</div>'
        + '<div style="font-size:.44rem;color:#444;margin:0 0 .15rem .4rem;">- Worked with the design team on new features</div>'
        + '<div style="font-size:.5rem;font-weight:700;border-bottom:1px solid #ccc;margin:.3rem 0 .15rem;">Education</div>'
        + '<div style="font-size:.45rem;color:#444;">BS Computer Science - University of Texas at Austin, 2018</div>',
      afterSummary: 'Full-stack engineer with 6+ years building production web applications in React, Node.js, and PostgreSQL. Experienced with CI/CD pipelines, microservices architecture, and agile development in cross-functional teams.',
      afterJobs: [
        { title: 'Software Developer', co: 'Acme Corp, Dallas TX', date: 'Jan 2020 - Present', bullets: ['Built and maintained <span class="dp-kw">React</span> and <span class="dp-kw">TypeScript</span> web applications serving 50K+ monthly active users across 3 product lines', 'Designed <span class="dp-kw">RESTful APIs</span> in <span class="dp-kw">Node.js</span> with <span class="dp-kw">PostgreSQL</span>, handling 10K+ daily transactions across microservices', 'Implemented <span class="dp-kw">CI/CD pipelines</span> using <span class="dp-kw">GitHub Actions</span>, reducing deployment cycles from 2 hours to 15 minutes', 'Conducted <span class="dp-kw">code reviews</span> for a team of 6 engineers, reducing production defects ~30% over 4 quarters', 'Optimized <span class="dp-kw">database queries</span> and caching layers, improving API response times by 40% for high-traffic endpoints'] },
        { title: 'Junior Developer', co: 'Startup Inc, Austin TX', date: 'Jun 2018 - Dec 2019', bullets: ['Developed responsive frontend features in <span class="dp-kw">JavaScript</span>, <span class="dp-kw">HTML/CSS</span>, and early React components for a B2B SaaS platform', 'Wrote 200+ <span class="dp-kw">unit tests</span> using Jest, increasing code coverage from 45% to 78% across 3 modules', 'Collaborated with design and product teams in <span class="dp-kw">Agile sprints</span> to ship 12 features over 18 months'] }
      ],
      afterSkills: '<b>Languages:</b> JavaScript, TypeScript, Python, SQL, HTML/CSS<br><b>Frameworks:</b> React, Node.js, Express, Next.js<br><b>Data:</b> PostgreSQL, Redis, MongoDB<br><b>DevOps:</b> GitHub Actions, Docker, CI/CD, AWS (EC2, S3)',
      afterEdu: 'BS Computer Science, UT Austin, 2018',
      beforeScore: 31, afterScore: 92 },

    { name: 'Tiffany Nguyen', contact: 'tiffnguyen@gmail.com | 817-555-9012',
      beforeCustom: true,
      beforeHtml: '<div style="text-align:right;font-size:.42rem;color:#555;margin-bottom:.2rem;">tiffnguyen@gmail.com<br>817-555-9012<br>Arlington, TX</div>'
        + '<div style="font-size:.75rem;font-weight:700;margin-bottom:.05rem;">Tiffany Nguyen</div>'
        + '<div style="font-size:.42rem;color:#888;font-style:italic;margin-bottom:.3rem;">New graduate nurse looking for my first RN position</div>'
        + '<div style="background:#f0f0f0;padding:.2rem .3rem;font-size:.45rem;font-weight:700;margin-bottom:.2rem;">CLINICAL EXPERIENCE</div>'
        + '<div style="font-size:.46rem;margin-bottom:.05rem;">Clinical Rotations - <em style="color:#666;">JPS Hospital, Fort Worth TX</em></div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .03rem .3rem;">Med-surg rotation (120 hours)</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .03rem .3rem;">ICU rotation (60 hours)</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .03rem .3rem;">OB rotation (40 hours)</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .15rem .3rem;">Pediatrics rotation (40 hours)</div>'
        + '<div style="background:#f0f0f0;padding:.2rem .3rem;font-size:.45rem;font-weight:700;margin-bottom:.2rem;">WORK EXPERIENCE</div>'
        + '<div style="font-size:.46rem;">Certified Nursing Assistant</div>'
        + '<div style="font-size:.42rem;color:#666;margin-bottom:.05rem;">Brookdale Senior Living, Arlington TX | Jun 2022 - May 2024</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .03rem .3rem;">&#8226; Took vital signs on patients</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .03rem .3rem;">&#8226; Helped patients with bathing and eating</div>'
        + '<div style="font-size:.42rem;color:#444;margin:0 0 .15rem .3rem;">&#8226; Documented patient info in charts</div>'
        + '<div style="background:#f0f0f0;padding:.2rem .3rem;font-size:.45rem;font-weight:700;margin-bottom:.15rem;">SKILLS & CERTIFICATIONS</div>'
        + '<div style="font-size:.42rem;color:#444;">Patient Care | Vital Signs | CPR | Teamwork | Microsoft Office | Caring Personality</div>'
        + '<div style="font-size:.42rem;color:#444;margin-top:.05rem;">BLS Certified</div>'
        + '<div style="background:#f0f0f0;padding:.2rem .3rem;font-size:.45rem;font-weight:700;margin-top:.2rem;margin-bottom:.1rem;">EDUCATION</div>'
        + '<div style="font-size:.42rem;color:#444;">BSN Nursing - University of Texas at Arlington, May 2025</div>',
      afterSummary: 'BSN-prepared registered nurse with 2 years of direct patient care experience as a CNA and 260 hours of clinical rotations across Med-Surg, ICU, OB, and Pediatrics. BLS certified with strong assessment, documentation, and interdisciplinary communication skills.',
      afterJobs: [
        { title: 'Clinical Rotations', co: 'JPS Hospital, Fort Worth TX', date: 'Fall 2024 - Spring 2025', bullets: ['Completed 120 hours on a <span class="dp-kw">Medical-Surgical</span> unit, performing <span class="dp-kw">patient assessments</span>, medication administration, and wound care for 4-6 patients per shift', 'Completed 60 hours in <span class="dp-kw">ICU</span>, monitoring ventilators, IV drips, and hemodynamic status under preceptor guidance', 'Rotated through OB (40 hrs) and Pediatrics (40 hrs), gaining experience in <span class="dp-kw">family-centered care</span> and age-specific interventions'] },
        { title: 'Certified Nursing Assistant', co: 'Brookdale Senior Living, Arlington TX', date: 'Jun 2022 - May 2024', bullets: ['Monitored and recorded <span class="dp-kw">vital signs</span> for ~30 residents per shift, escalating abnormal findings to the nursing team', 'Delivered direct <span class="dp-kw">patient care</span> including bathing, mobility assistance, and meal support for a long-term care population', 'Documented patient status and care activities in <span class="dp-kw">electronic health records</span>, maintaining accurate and timely charting'] }
      ],
      afterSkills: '<b>Clinical:</b> Patient Assessment, Medication Administration, Wound Care, Vital Signs<br><b>Systems:</b> Electronic Health Records (Epic), BLS Certified<br><b>Soft Skills:</b> Patient Advocacy, Interdisciplinary Communication, Time Management',
      afterEdu: 'BSN Nursing, University of Texas at Arlington, May 2025',
      beforeScore: 19, afterScore: 84 }
];

var docIdx = 0;
var docEl = document.getElementById('docCompare');
function renderDocCompare() {
    if (!docEl) return;
    var ex = docExamples[docIdx];
    function buildAfterDoc(summary, jobs, skills, edu) {
        var h = '<div class="dp-name">' + ex.name.toUpperCase() + '</div>';
        h += '<div class="dp-contact">' + ex.contact + '</div>';
        h += '<div class="dp-section">Professional Summary</div>';
        h += '<div class="dp-line">' + summary + '</div>';
        h += '<div class="dp-section">Professional Experience</div>';
        for (var j = 0; j < jobs.length; j++) {
            h += '<div class="dp-role">'
                +   '<span class="dp-role-left"><strong>' + jobs[j].title + '</strong> | ' + jobs[j].co + '</span>'
                +   '<span class="dp-role-date">' + jobs[j].date + '</span>'
                + '</div>';
            for (var b = 0; b < jobs[j].bullets.length; b++) {
                h += '<div class="dp-bullet">' + jobs[j].bullets[b] + '</div>';
            }
        }
        if (skills) { h += '<div class="dp-section">Skills</div><div class="dp-line">' + skills + '</div>'; }
        if (edu)    { h += '<div class="dp-section">Education</div><div class="dp-line">' + edu + '</div>'; }
        return h;
    }
    var beforeContent = ex.beforeCustom ? ex.beforeHtml : '';
    docEl.innerHTML = '<div class="doc-col"><div class="doc-col-label">Before</div>'
        + '<div class="doc-preview" onclick="enlargeDoc(this)"><div class="enlarge-hint">Click to enlarge</div>' + beforeContent + '</div>'
        + '<div class="doc-score">' + ex.beforeScore + '% ATS match</div></div>'
        + '<div class="doc-col"><div class="doc-col-label">After ATSHack</div>'
        + '<div class="doc-preview" onclick="enlargeDoc(this)"><div class="enlarge-hint">Click to enlarge</div>' + buildAfterDoc(ex.afterSummary, ex.afterJobs, ex.afterSkills, ex.afterEdu) + '</div>'
        + '<div class="doc-score">' + ex.afterScore + '% ATS match</div></div>';
    docEl.style.opacity = '0';
    setTimeout(function() { docEl.style.opacity = '1'; }, 50);
}
renderDocCompare();
setInterval(function() { docIdx = (docIdx + 1) % docExamples.length; renderDocCompare(); }, 8000);

function enlargeDoc(el) {
    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:200;display:flex;align-items:safe center;justify-content:safe center;padding:1.5rem;cursor:pointer;overflow-y:auto;';
    var box = el.cloneNode(true);
    box.classList.add('doc-enlarged');
    box.style.cursor = 'default';
    box.onclick = function(e) { e.stopPropagation(); };
    var hint = box.querySelector('.enlarge-hint');
    if (hint) hint.remove();
    overlay.appendChild(box);
    overlay.addEventListener('click', function(e) { if (e.target === overlay) overlay.remove(); });
    document.body.appendChild(overlay);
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
