/* NO_RAW_ERROR_TEXT: Only reviewed copy may cross from an error into the UI. */
(function (root) {
    'use strict';

    var connection = "We couldn't reach ATSHack. Check your connection and try again.";
    var signedOut = /signed-out|jwt expired|invalid jwt/i;
    var network = /failed to fetch|fetch failed|network\s*error|network request failed|load failed|aborterror|timeouterror|timed?\s*out|\btimeout\b/i;
    var fallbacks = {
        pay: 'Could not start checkout. Please try again.',
        tailor: 'Could not tailor your resume. Please try again.',
        // a code or Pro order runs at once on the page: a credit may already be used, so nothing here says "not charged"
        tailorRun: 'Could not tailor your resume. Please try again. If a credit was used, email contact@atshack.com.',
        paymentReturn: 'Could not confirm your payment. Try again in a moment.',
        packReturn: 'Could not issue your 10-pack code. Email contact@atshack.com with your receipt.',
        tailorReturn: 'Could not finish your resume. Email contact@atshack.com for help.',
        grade: 'Could not grade your resume. Please try again.',
        email: 'Could not send the email. Please try again.',
        codeCheck: 'Could not check the code. Try again.',
        codeClaim: 'Could not add that code. Check it and try again.',
        signIn: 'Could not sign in. Please try again.',
        signUp: 'Could not create your account. Please try again.',
        resetLink: 'Could not send a reset link. Please try again.',
        password: 'Could not update your password. Please try again.',
        billing: 'Could not open the billing portal. Please try again.',
        save: 'Could not save your changes. Please try again.',
        upload: 'Could not upload the file. Please try again.',
        rename: 'Could not save the new name. Please try again.',
        delete: 'Could not delete it. Please try again.',
        applications: 'Could not load your applications. Please try again.',
        newResume: 'Could not start a resume. Please try again.',
        openResume: 'Could not open your saved resume. Please try again.',
        saveLocal: 'Could not save on this device. Download JSON to keep a backup.',
        download: 'Could not download your resume. Please try again.',
        import: 'Could not import your resume. Try again, or paste your text.',
        preview: 'Could not show the preview. Please try again.',
        builder: 'Could not open the Builder. Reload the page and try again.',
        copyEmail: 'Could not copy the email address. Select it and copy it manually.'
    };
    var reviewed = new Set([
        // late cover-letter pickup gave up without any answer (assets/tailor-flow.js LATE_GIVE_UP_MESSAGE, 12-16): promises nothing
        'We could not confirm whether your resume finished. Check your email and your dashboard in a few minutes before trying again. If nothing arrives and your credit count went down, email contact@atshack.com.',
        // a Tailor run that failed after the gateway cut (n8n_v2/build_cover4.py TAILOR_FAILED, 12-16)
        'Something went wrong while tailoring your resume. Please try again. If your credit count went down, email contact@atshack.com and we will fix it.',
        // a code run with a cover letter, no sign-in and no email (n8n_v2/build_cover4.py TAILOR_EMAIL_REQUIRED, 12-16)
        'Enter your email so your cover letter reaches you if you close this page. Your credit was not used.',
        // sign-in refusals from the server (401, n8n_v2/auth_guard.py 12-15)
        'Please sign in again to delete a saved resume.',
        'Please sign in again to manage your subscription.',
        'Please sign in again to open this report.',
        'Please sign in again to open your saved resume.',
        'Please sign in again to see your packs.',
        'Please sign in again to see your plan.',
        'Please sign in again to subscribe.',
        'Please sign in again to use your account.',
        'The resume could not be verified. Your credit was not used.',
        'The resume could not be verified. Please retry from the success page.',
        'Resume text is missing. Please paste your resume or upload a file.',
        'This pack code has no uses remaining. Buy another pack to continue.',
        // a look-up that broke says so, it never opens a checkout (n8n_v2/be1224_tailor_patch.py, be1224_pro_patch.py)
        'Could not check the code. Try again.',
        'Could not check your Pro plan. Try again in a moment.',
        // the success page after 7 days (n8n_v2/be1224_payments_patch.py)
        'This resume was already delivered and the original copy is no longer stored. Check your inbox for the file we sent you, or start a new tailor at www.atshack.com.',
        'Your earlier request has a result. Open it from your dashboard.',
        // server answers that tell the customer what to do next (12-24; _tools/n8n_v2/hidden_messages_check.py finds new ones)
        'You have used your 5 free grades for today. Come back tomorrow, or get your tailored resume for $1.',
        // the daily grade limits (_tools/n8n_v2/grade_limits_patch.py): each one names the limit that was reached
        'You have used your 5 free grades for today. Sign in for 10 a day of your own, or get your tailored resume for $1.',
        "This network has used today's free grades. Sign in for your own.",
        "Today's free grades are used up for everyone. Sign in for your own, or come back tomorrow.",
        'You have used your 10 grades for today. Come back tomorrow.',
        'You have used your 100 grades for today. Come back tomorrow.',
        'Grading is very busy today. Please come back tomorrow.',
        'Paste or upload a resume first.',
        'We are busy right now. Please try again in a minute.',
        'You already have Pro. Manage it from your account.',
        'You must be signed in to subscribe.',
        'Sign in to manage your subscription.',
        'No subscription found for this account.',
        'That does not look like a pack code (PACK-XXXX-XXXX).',
        'That code could not be added. Check it, or it may already be on an account.',
        'Too many attempts. Try again in an hour.',
        'We\u2019re refilling. Resumes are back later this morning. Nothing was charged.',
        'We\u2019re refilling. Resumes are back soon. Nothing was charged.',
        'This offer has ended. The 10-pack is $5 on the pricing page.',
        'Please sign in again, then add the code.',
        'Could not add the code right now. Try again in a moment.',
        'Could not check your codes. Try again in a moment.',
        'Your resume is still processing. Please try again shortly.',
        'Your download files are temporarily unavailable. Please try downloading again shortly.',
        'Your previous request is still being processed. Please wait about 60 seconds and check your dashboard before resubmitting.',
        'Add your name, one contact and at least one section before you download.',
        'Too many tries. Wait a minute and try again.',
        'We could not reach the payment service. Try again in a moment.',
        'Checkout did not start. Try again.',
        'Choose a PDF or Word file first, or switch to Paste text.',
        'This PDF has no readable text layer. It may be scanned. Please paste your resume text instead.',
        'This Word file could not be read. Save it as .docx again, or paste your text.',
        'This Word file could not be read. Please paste your text instead.',
        'Please save your .doc file as .docx or PDF, or paste your text.',
        'Choose a PDF or Word (.docx) file, or paste your text.',
        'We could not read this file. Try saving it again, or paste your resume text.',
        'Your resume is longer than 15,000 characters. Please trim it or paste the part you want to use.',
        'Please add some resume text first.',
        'JSON files must be smaller than 5 MB.',
        'This resume link is invalid.',
        'The saved resume is invalid. Import a JSON backup to recover it.',
        'Could not delete the copy saved to your account. Nothing was deleted.',
        'Account save failed. Your resume is saved on this device.'
    ]);
    var auth = {
        invalid_credentials: 'The email or password is incorrect.',
        email_not_confirmed: 'Confirm your email before signing in.',
        user_already_exists: 'An account already uses this email. Try signing in.',
        weak_password: 'Choose a stronger password and try again.',
        same_password: 'Choose a password different from your current one.',
        over_email_send_rate_limit: 'Wait a minute before asking for another email.'
    };

    // kind 'cleanup' words a Clean up order as Clean up (the server text and the fallback both say "tailor").
    function fit(message, kind) {
        if (kind !== 'cleanup') return message;
        return message.replace('while tailoring your resume', 'while cleaning up your resume')
            .replace('Could not tailor your resume', 'Could not clean up your resume');
    }
    var run = /^tailorRun$/;
    root.ATSSignedOut = function (e) { return signedOut.test(e && e.message || ''); };
    root.ATSFriendlyError = function ATSFriendlyError(err, context, kind) {
        var fields = err && typeof err === 'object' ? err : {};
        var message = typeof err === 'string' ? err.trim() :
            typeof fields.message === 'string' ? fields.message.trim() : '';
        // the server answered but with an error page (5xx): say so, never "check your connection"
        if (fields.name === 'ServerError') {
            if (run.test(context)) return 'Our server had a problem. Check your email before you try again: your resume may already be on its way.';
            return 'Our server had a problem. Please try again in a minute.' + (context === 'pay' || context === 'tailor' ? ' You were not charged.' : '');
        }
        if (signedOut.test(message)) return 'You were signed out. Sign in again, then try once more.';
        if (network.test(message) || network.test(fields.name || '') ||
            fields.name === 'AuthRetryableFetchError') {
            if (run.test(context)) return connection + ' Check your email before you try again.';
            return connection + (context === 'pay' || context === 'tailor' ? ' You were not charged.' : '');
        }
        if (reviewed.has(message)) return fit(message, kind);
        if (/^(?:signIn|signUp|resetLink|password)$/.test(context) &&
            Object.prototype.hasOwnProperty.call(auth, fields.code)) return auth[fields.code];
        if (Object.prototype.hasOwnProperty.call(fallbacks, context)) return fit(fallbacks[context], kind);
        return 'Something went wrong. Please try again.';
    };
    // Can pressing again help? Only where our words say so: a lost connection, a busy server, a page that did not open. Never for a plain fact
    // ("You already have Pro"), a limit, or something the person has to change first (12-30).
    root.ATSFriendlyError.retry = function (words) {
        words = String(words || '');
        if (/in an hour|tomorrow|check it and|stronger password|already|choose |paste |sign in/i.test(words)) return false;
        return /try (?:downloading )?again|check your connection|did(?:n.t| not) open/i.test(words);
    };
})(globalThis);
