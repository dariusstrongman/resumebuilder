/* fail.js (12-29): what a person reads when something does not work, in one style. Every failure becomes a short title, one plain line and
   the next step. "You weren't charged" and "No credit was used" are said only when that is known (what); when it is not known the words say so
   and offer a check. No codes on screen: the reference goes into the support mail's subject.
   ATSFail.read(error, { run, what })  -> { cause, title, line, act, ref }     run: a code or Pro order (a credit may be involved)
   ATSFail.show(host, info, acts, { slim, focus, close })   acts: { retry, signin, paste, check, reset, upload }
   error.file (file-reader.js) or { file: true }: a file could not be read. It always says what is wrong with the file and offers the paste box,
   never "try again in a minute" (12-31: every reader message had fallen through to that one).
   The same failure shown again changes nothing on the page: no flash, no jump.
   A failure stays until it is solved or closed: every one has a close button, unless it is the whole page (close: false). */
(function (root) {
  var SAFE = 'Your resume and choices are still here.';
  var MAIL = 'contact@atshack.com';
  var last = '';
  function raw(e) { return typeof e === 'string' ? e : (e && (e.error || e.message)) || ''; }
  function ref() {
    try { var t = JSON.parse(sessionStorage.getItem('atshack:tailor:order') || 'null'); if (t && t.ticket) return t.ticket.slice(0, 8).toUpperCase(); } catch (_) {}
    return new Date().toISOString().slice(2, 16).replace(/\D/g, '');
  }
  function read(error, o) {
    o = o || {};
    var t = raw(error), name = error && error.name, run = !!o.run, info;
    // what is known about money: nothing left the page, or the server said so itself
    var told = /credit was not used|not used\.|wasn.?t charged|not charged/i.test(t), before = o.sent === false;
    var money = o.free ? 'Try again in a minute.' : !run ? 'You weren’t charged.' : told || before ? 'No credit was used.' : '';
    function is(re) { return re.test(t); }
    // "Nothing was sent" is said only when that is known: the order stopped before it left (12-29)
    var offline = root.navigator && navigator.onLine === false;
    if (error && error.file && error.title) info = { cause: 'file', title: error.title, line: error.line, act: 'paste' };
    else if (o.free && (name === 'SyntaxError' || is(/grading failed|grader (?:response|answer)/i))) info = { cause: 'down', title: 'We couldn’t finish your grade.', line: SAFE + ' Try again in a minute.', act: 'retry' };
    else if (before || is(/^you are offline/i)) info = { cause: 'offline', title: 'You’re offline.', line: 'Nothing was sent. ' + SAFE + ' Connect and try again.' };
    else if (o.unknown || offline && run && (name === 'TypeError' || name === 'TimeoutError' || name === 'AbortError') || is(/could not confirm whether your resume finished/i)) info = { cause: 'unknown', title: 'We couldn’t confirm this one.', line: 'It may still finish and arrive by email. Please don’t order again yet.', act: 'check' };
    else if (is(/sign in again|must be signed in|sign in to|401/i)) info = { cause: 'signin', title: 'Your sign-in has expired.', line: 'Sign in again to use your account. ' + (run ? 'No credit was used. ' : '') + 'Your resume stays here.', act: 'signin' };
    else if (is(/network has used today|used up for everyone|very busy today/i)) info = { cause: 'limit', title: is(/very busy/i) ? 'Grading is very busy today.' : is(/network/i) ? 'This network used today’s free grades.' : 'Today’s free grades are used up.', line: is(/very busy/i) ? 'Please come back tomorrow, or have your resume tailored for $1.' : 'Sign in to get your own, or come back tomorrow.', act: is(/very busy/i) ? 'tailor' : 'signin' };
    else if (is(/used your (?:10|100) grades/i)) info = { cause: 'limit', title: 'That’s all your grades for today.', line: 'You can grade again tomorrow, or have your resume tailored.', act: 'tailor' };
    else if (is(/Sign in for 10 a day/i)) info = { cause: 'limit', title: 'That’s today’s 5 free grades.', line: 'Sign in for 10 a day of your own, or have it tailored for $1.', act: 'signin' };
    else if (is(/free grades for today|too many (?:attempts|tries)|try again in an hour/i)) info = { cause: 'limit', title: is(/grades/i) ? 'That’s today’s 5 free grades.' : 'That was a lot of tries.', line: is(/grades/i) ? 'You can grade again tomorrow, or have your resume tailored for $1.' : 'Wait a little and try again. ' + SAFE, act: is(/grades/i) ? 'tailor' : '' };
    else if (is(/no uses remaining|no uses left/i)) info = { cause: 'limit', title: 'This code has no resumes left.', line: 'Remove it to pay $1, or use another code. ' + SAFE };
    else if (is(/looks like a job posting|holds? a job posting/i)) info = { cause: 'posting', title: 'That looks like a job posting.', line: o.free ? 'Paste or upload your resume instead.' : 'Put your resume in the resume box. The posting goes in the box beside it.' };
    else if (is(/does not look like a resume/i)) info = { cause: 'posting', title: 'That doesn’t look like a resume.', line: 'Paste or upload the whole resume: name, jobs, dates and education.' };
    else if (is(/scanned|image-based|read (?:enough text|(?:that|this|the|your) (?:PDF|Word|file))|this Word file could not|text-based|could not (?:parse|extract)|Canva/i)) info = { cause: 'file', title: 'We couldn’t read that file.', line: 'It may be a scan or a picture. Paste the text instead, or try a Word file.', act: 'paste' };
    else if (is(/over 5 ?MB|file is too large/i)) info = { cause: 'file', title: 'That file is over 5 MB.', line: 'Choose a smaller one, or paste the text.', act: 'paste' };
    else if (is(/as \.docx|\.doc format|PDF or Word|(?:as|a) PDF|Unsupported file/i)) info = { cause: 'file', title: 'We need a PDF or a Word .docx.', line: 'Save it as one of those, or paste the text.', act: 'paste' };
    else if (is(/(?:reader|library) (?:did not|not) load|reader unavailable/i)) info = { cause: 'file', title: 'The file reader didn’t load.', line: 'Check your connection, or paste the text instead.', act: 'paste' };
    else if (o.file) info = { cause: 'file', title: 'We couldn’t read that file.', line: 'Paste the text instead, or try another copy.', act: 'paste' };
    else if (is(/over 50,000|too long/i)) info = { cause: 'long', title: 'That text is too long.', line: 'Keep the resume under 50,000 characters and try again.' };
    else if (is(/over 20,000/i)) info = { cause: 'long', title: 'That posting is too long.', line: 'Paste the main part: title, duties and requirements.' };
    else if (is(/posting text itself|link/i) && is(/posting/i)) info = { cause: 'need', title: 'We need the words, not the link.', line: 'Copy the job posting’s text and paste it in the box.' };
    else if (is(/full job posting|50 characters of the job/i)) info = { cause: 'need', title: 'Add the job posting.', line: 'Paste the whole text, or choose “Clean up” if you have no posting.' };
    else if (is(/upload your resume or paste|resume text is missing|paste or upload|at least (?:50|100) characters/i)) info = { cause: 'need', title: 'Add your resume first.', line: 'Choose a file or paste the full text.', act: o.paste ? 'paste' : '' };
    else if (is(/checkout canceled/i)) info = { cause: 'canceled', title: 'Checkout closed.', line: 'You weren’t charged. ' + SAFE };
    else if (is(/files will be emailed when it finishes/i)) info = { cause: 'busy', title: 'Still working on your resume.', line: 'Your files will be emailed when it finishes. Check your email before you send it again.' };
    else if (is(/your resume will show here when it finishes/i)) info = { cause: 'busy', title: 'Still working on your resume.', line: 'Keep this page open: it will show here when it finishes.' };
    else if (is(/still (?:reading|being processed|processing)|(?:request|resume) (?:may |is )?still (?:be )?running/i)) info = { cause: 'busy', title: 'Still working on your last one.', line: 'Give it a minute and check your email before you send it again.' };
    else if (offline) info = { cause: 'offline', title: 'You’re offline.', line: SAFE + (o.free || !money ? '' : ' ' + money) + ' Connect and try again.', act: 'retry' };
    else if (name === 'ServerError' || is(/busy right now|temporarily unavailable|server error|\b50[0-9]\b/i)) info = { cause: 'down', title: 'Our side is having trouble.', line: SAFE + ' ' + (money || 'Try again in a minute.'), act: 'retry' };
    else if (name === 'TimeoutError' || name === 'AbortError' || is(/timed? ?out|aborted|took too long/i)) info = { cause: 'slow', title: 'That took too long.', line: SAFE + ' ' + (money || 'Try again.'), act: 'retry' };
    else if (name === 'TypeError' || is(/network|failed to fetch|load failed|couldn.t reach/i)) info = { cause: 'network', title: 'The connection dropped.', line: SAFE + ' ' + (money || 'Try again.'), act: 'retry' };
    else info = { cause: 'other', title: 'That didn’t go through.', line: SAFE + ' ' + (money || 'Try again, or write to us.'), act: 'retry' };
    info.ref = ref(); info.money = money; info.run = run; last = info.cause;
    return info;
  }
  var LABEL = { retry: 'Try again', signin: 'Sign in', paste: 'Paste text instead', check: 'Check again', tailor: 'Tailor it for $1' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function support(info) { return 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Help with my resume (ref ' + info.ref + ')'); }
  function show(host, info, acts, o) {
    acts = acts || {}; o = o || {};
    if (!info) { host.hidden = true; host.replaceChildren(); host.removeAttribute('data-cause'); host._shown = ''; return; }
    host._acts = acts;
    var same = [info.cause, info.title, info.line, info.act, !!o.slim, Object.keys(acts).filter(function (k) { return acts[k]; })].join('|');
    if (!host.hidden && host._shown === same && host.firstChild) { [].forEach.call(host.querySelectorAll('button'), function (b) { b.disabled = false; }); return; }
    host._shown = same;
    host.classList.add('fail'); host.classList.toggle('fail--slim', !!o.slim); host.setAttribute('role', 'alert'); host.tabIndex = -1; host.dataset.fail = ''; host.dataset.cause = info.cause;
    var icon = el('span', 'fail__icon', '!'), title = el('p', 'fail__title', info.title), line = el('p', 'fail__line', info.line), row = el('span', 'fail__acts');
    icon.setAttribute('aria-hidden', 'true');
    function add(name) {
      var run = acts[name], link = name === 'signin' && !run ? '/login.html?next=' + encodeURIComponent(location.pathname + location.search) : name === 'tailor' && !run ? '/tailor/' : '';
      if (!run && !link) return;
      var b = el(link ? 'a' : 'button', 'fail__btn', LABEL[name]);
      if (link) b.href = link; else { b.type = 'button'; b.onclick = function () { if (b.disabled) return; b.disabled = true; host._acts[name](b); }; }
      if (o.slim) line.append(' ', b); else row.append(b);
    }
    if (info.act && !(o.slim && info.act === 'retry')) add(info.act);   // a form's own button is its Try again
    if (!o.slim && (info.cause === 'other' || info.cause === 'down' || info.cause === 'unknown')) { var m = el('a', 'fail__btn', 'Email us'); m.href = support(info); row.append(m); }
    host.hidden = false; host.replaceChildren(icon, title, line); if (row.childElementCount) host.append(row);
    if (o.close !== false) { var x = el('button', 'fail__x', '\u00d7'); x.type = 'button'; x.setAttribute('aria-label', 'Close this message'); x.onclick = function () { show(host, null); }; host.append(x); }
    if (o.focus !== false) { host.focus({ preventScroll: true }); var r = host.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 90) host.scrollIntoView({ block: 'center', behavior: 'instant' }); }
  }
  // box: the same words in a small window, for a page with no place beside the button. Never the browser's own grey alert (12-29).
  // info: it only informs ("Password updated."), so it goes by itself after 6 seconds, not while it is pointed at. An error stays until OK.
  function box(line, title, info) {
    var d = el('dialog', 'fail-box'), ok = el('button', 'fail__btn', 'OK'), h = el('h2', 'fail-box__title', title || 'That didn’t go through.');
    h.id = 'failBoxTitle'; d.setAttribute('aria-labelledby', h.id); ok.type = 'button'; ok.onclick = function () { d.close(); };
    d.addEventListener('close', function () { d.remove(); });
    d.append(h, el('p', 'fail-box__line', line), ok); document.body.append(d); d.showModal();
    if (info) { var t, run = function () { clearTimeout(t); t = setTimeout(function () { if (d.open) d.close(); }, 6000); }; d.addEventListener('mouseenter', function () { clearTimeout(t); }); d.addEventListener('mouseleave', run); d.addEventListener('keydown', run); run(); }
  }
  root.ATSFail = { read: read, show: show, support: support, box: box };
})(window);
