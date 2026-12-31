// tailor-progress.js (12-29, second version): the wait and the finished resume, on one sheet of paper.
// While the order runs the person sees their own resume with a light moving down it (paper.js, CSS only, so it never stands still) and one line
// that says what is really known. When the answer is there the same sheet becomes the finished file's own page: what is shown is the download.
// Nothing here opens by itself when a page is opened: an earlier result waits behind a small note (NO_POPUP_ON_ARRIVAL).
const LONGER = 45000;      // after this the line says it takes longer
const LEAVE = 60000;       // NEVER_TRAPPED: after this the person can close the dialog; the files still go to the email

// The paper, the file names and the gap report are extras: when one fails the order and its files go on without it (SAFE_EXTRAS in so-attrib.js).
function extra(run, otherwise) { try { return run(); } catch (error) { console.error(error); return otherwise; } }
const PLAIN_NAMES = { resume: { pdf: 'Resume.pdf', docx: 'Resume.docx' }, cover_letter: { pdf: 'Cover-Letter.pdf', docx: 'Cover-Letter.docx' } };

export function addDownloads(container, result, tool) {
  const names = extra(() => window.ATSFileNames.forOrder(result), PLAIN_NAMES);
  const files = [
    ['resume_pdf_base64', 'application/pdf', names.resume.pdf, 'Download resume PDF'],
    ['resume_docx_base64', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', names.resume.docx, 'Download resume Word'],
    ['cover_pdf_base64', 'application/pdf', names.cover_letter.pdf, 'Download letter PDF'],
    ['cover_docx_base64', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', names.cover_letter.docx, 'Download letter Word']
  ];
  for (const [key, mime, filename, label] of files) {
    if (!result[key]) continue;
    const link = document.createElement('a');
    link.className = 'tp-button tp-download';
    link.href = 'data:' + mime + ';base64,' + result[key];
    link.download = filename;
    link.textContent = label;
    link.addEventListener('click', () => window.ATSAnalytics?.track('download', {
      tool, file_name: filename, file_extension: filename.split('.').pop()
    }));
    container.append(link);
  }
}

const resultKey = () => 'atshack:tailor:result:' + location.pathname;
// ONE_PERSON (12-29): a kept result belongs to the account that made it. After a sign-out, or with another account signed in, it is not offered.
function account() {
  try {
    const saved = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')), session = saved?.currentSession || saved;
    return session?.access_token ? session.user?.id || 'in' : 'out';
  } catch (_) { return 'out'; }
}
const keep = (body, result) => window.ATSTailorSession?.set(resultKey(), { body, result, who: account() });

function openSavedResult() {
  const saved = window.ATSTailorSession.get(resultKey());
  if (saved?.result?.resume_text) showWorkspaceProgress(saved.body, false).done(saved.result);
}

// NO_POPUP_ON_ARRIVAL (12-29): opening the page never opens a dialog. An earlier result waits behind a small note until the person asks for it.
export function restoreWorkspaceResult() {
  document.querySelector('.tp-last')?.remove();
  const saved = window.ATSTailorSession.get(resultKey());
  if (!saved?.result?.resume_text) return;
  if (saved.who && saved.who !== 'out' && saved.who !== account()) return window.ATSTailorSession.remove(resultKey());
  const note = document.createElement('div');
  note.className = 'tp-last';
  note.setAttribute('role', 'region');
  note.setAttribute('aria-label', 'Your last resume');
  note.innerHTML = '<span>Your last resume is ready</span><button type="button" class="tp-last__open">View</button>'
    + '<button type="button" class="tp-last__close" aria-label="Dismiss">&times;</button>';
  note.querySelector('.tp-last__open').addEventListener('click', openSavedResult);
  note.querySelector('.tp-last__close').addEventListener('click', () => {
    window.ATSTailorSession.remove(resultKey());
    note.remove();
  });
  document.body.append(note);
}

// options.file: the uploaded PDF itself, shown as it is while the person waits
export function showWorkspaceProgress(body, pending = true, { file = null } = {}) {
  const original = typeof body.resume === 'string' ? body.resume : '';
  const job = typeof body.job_posting === 'string' ? body.job_posting.trim() : '';
  const tailoring = Boolean(job);
  const email = typeof body.user_email === 'string' ? body.user_email.trim() : '';
  const dialog = document.createElement('dialog');
  dialog.className = 'tailor-progress';
  dialog.tabIndex = -1;
  dialog.setAttribute('aria-labelledby', 'tp-title');
  dialog.innerHTML = `
    <header class="tp-head">
      <h2 id="tp-title">${tailoring ? 'Tailoring your resume' : 'Cleaning up your resume'}</h2>
      <span class="tp-ready" role="status"></span>
      <p class="tp-status" role="status"></p>
    </header>
    <div class="tp-stage" tabindex="0" role="region" aria-label="Your resume"><div class="tp-paper"></div></div>
    <div class="tp-fail" hidden></div>
    <footer class="tp-foot">
      <div class="tp-downloads" hidden></div>
      <button class="tp-button tp-close" type="button" hidden>Back to workspace</button>
    </footer>
    <div class="tp-more" hidden>
      <section class="tp-checks" aria-labelledby="tp-checks-title" hidden>
        <h3 id="tp-checks-title">Check before you send</h3>
        <ul></ul>
      </section>
      <section class="gap" hidden></section>
      <section class="tp-letter" hidden><h3>Cover letter</h3><div class="tp-letter__paper"></div></section>
    </div>`;
  const select = (selector) => dialog.querySelector(selector);
  const title = select('#tp-title');
  const status = select('.tp-status');
  const paper = select('.tp-paper');
  const dismiss = select('.tp-close');
  const downloads = select('.tp-downloads');
  const origin = document.activeElement;
  let isPending = pending;
  let canLeave = false;
  let continueToResults;
  let failed = false;
  const timers = [];
  const say = (words) => { if (status.textContent !== words) status.textContent = words; };
  const after = (ms, run) => timers.push(setTimeout(() => { if (isPending) run(); }, ms));

  function close() {
    window.removeEventListener('atshack:tailor-late', onLate);
    timers.forEach(clearTimeout);
    if (!dialog.open) return;
    // left while the server is still working: the page says so (the button stays off until the request ends)
    if (isPending && canLeave) window.dispatchEvent(new CustomEvent('atshack:tailor-left', { detail: { email: !!email } }));
    dialog.close();
    dialog.remove();
    origin?.focus({ preventScroll: true });
    continueToResults?.();
  }

  const longer = () => say('This one is taking a bit longer. ' + (email ? 'It will also arrive at ' + email + '.' : 'Please keep this page open.'));
  // the server stopped answering this page but may still be finishing: the page is asking for the result
  function onLate(event) {
    if (!isPending) return;
    if (event.detail?.lost) say('The connection dropped, so we’re checking whether your order went through. Please don’t order again.');
    else longer();
  }

  function finish(result) {
    isPending = false;
    timers.forEach(clearTimeout);
    window.ATSPageAdvice?.choice.done();
    const to = [result.email, email].find((value) => typeof value === 'string' && value.trim())?.trim();
    // FILES_FIRST: the files are here, so the buttons are too. The picture of the pages follows when it is drawn.
    const late = extra(() => window.ATSFileNames.lateNote(result), '');      // no PDF: the server's words about it, or our own plain ones
    const some = result.resume_pdf_base64 || result.resume_docx_base64;
    const where = (late ? late + ' ' : '') + (!some ? '' : to ? 'Files sent to ' + to + '. Not there? Check your spam folder.' : 'Download your files below.').trim();
    title.textContent = 'Your resume is ready';
    say(where.trim());
    dialog.dataset.done = '';
    addDownloads(downloads, result, tailoring ? 'tailor' : 'cleanup');
    downloads.hidden = !downloads.childElementCount;
    dismiss.hidden = false;
    const drawn = extra(() => window.ATSPaper.pages(paper, { pdf: result.resume_pdf_base64, text: result.resume_text, label: 'Your finished resume' }));
    Promise.resolve(drawn).catch(() => null).then((shown) => {
      // "Check before you send" names something: then the line stays away
      const open = Array.isArray(result.check_before_send) && result.check_before_send.some((item) => typeof item === 'string' && item.trim());
      if (shown?.ok && (!open || body.page_pref === '2')) import('./ready-line.js?v=1231pages').then((m) => {
        if (m.kept(body.page_pref, shown.pages)) say((where + ' ' + m.KEPT).trim());
        return m.readyLine(select('.tp-ready'), { text: result.resume_text, pages: shown.pages, want: body.page_pref, hold: open, apart: true });
      }).catch(() => {});
      say(where + (shown?.pages > 1 ? ' ' + shown.pages + ' pages.' : ''));
      select('.tp-stage').scrollTop = 0;
      const more = select('.tp-more');
      if (result.cover_letter_delayed && !result.cover_pdf_base64) {
        const delayed = document.createElement('p');
        delayed.className = 'tp-checks';
        delayed.textContent = 'Your cover letter is taking a little longer. You don’t need to do anything. We’ll email it to you as soon as it’s done.';
        more.prepend(delayed);
      }
      const list = select('.tp-checks ul');
      for (const item of Array.isArray(result.check_before_send) ? result.check_before_send : []) {
        if (typeof item !== 'string' || !item.trim()) continue;
        const bullet = document.createElement('li');
        bullet.textContent = item.trim();
        list.append(bullet);
      }
      if (list.childElementCount) list.closest('section').hidden = false;
      if (tailoring) extra(() => window.ATSGapReport.mount(select('.gap'), { result }));
      if (result.cover_pdf_base64) {
        select('.tp-letter').hidden = false;
        extra(() => window.ATSPaper.pages(select('.tp-letter__paper'), { pdf: result.cover_pdf_base64, text: result.cover_letter_text, label: 'Your cover letter' }));
      }
      more.hidden = ![...more.children].some((part) => !part.hidden);
    });
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!isPending || canLeave) close();
  });
  dismiss.addEventListener('click', close);
  window.addEventListener('atshack:tailor-late', onLate);
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus({ preventScroll: true });     // the window itself, so no ring is drawn around the sheet until someone tabs to it
  const waiting = extra(() => window.ATSPaper.wait(paper, { text: original, file }), { stop() {} });
  if (pending) {
    say(tailoring ? 'Writing your resume for this job.' : 'Cleaning up your wording and layout.');
    after(LONGER, longer);
    after(LEAVE, () => {
      canLeave = true;
      dismiss.hidden = false;
      dismiss.textContent = email ? 'Close and check my email' : 'Close';
    });
  }

  return {
    close,
    // error: the server's answer or an Error. The resume stays on the sheet. Retry presses the form's own button once, and that asks for the
    // answer of this same order before anything is sent again (ONE_ORDER in tailor-flow.js).
    fail(form, error, paste) {
      const ticket = error?.ticket;
      const info = window.ATSFail.read(error, { run: true, sent: error?.sent, paste: !!paste });
      const acts = {};
      if (paste) acts.paste = paste;
      if (ticket) acts.check = async (button) => {
        button.textContent = 'Checking…';
        const { checkOrder } = await import('./tailor-flow.js?v=1231pages');
        const answer = await checkOrder(ticket);
        if (answer?.resume_text) { window.showTailorFailure(form, null); this.done(answer); } else this.fail(form, answer, paste);
      };
      isPending = false;
      failed = true;
      timers.forEach(clearTimeout);
      if (!dialog.isConnected) return window.showTailorFailure(form, info, acts);
      waiting.stop();
      title.textContent = 'Your resume wasn’t finished';
      say('');
      const all = { ...acts };
      if (!all.retry) all.retry = () => { close(); form.requestSubmit(form.querySelector('[data-pay]')); };
      for (const name of Object.keys(acts)) all[name] = (button) => { if (name !== 'check') close(); acts[name](button); };
      window.ATSFail.show(select('.tp-fail'), info, all, { close: false });
      dismiss.hidden = false;
      dismiss.textContent = 'Back to my resume';
      window.showTailorFailure(form, info, acts, { focus: false });
    },
    done(result, next) {
      // LATE_RESULT_KEPT: the customer left the dialog ("Close ...") and the answer comes afterwards: keep it and offer it, never drop a finished order
      const text = typeof result?.resume_text === 'string' ? result.resume_text.trim() : '';
      if (!dialog.isConnected && !result?.pending && text) {
        if (next) return next();
        keep({ resume: original, job_posting: job, user_email: email }, result);
        window.dispatchEvent(new CustomEvent('atshack:tailor-finished'));
        return restoreWorkspaceResult();
      }
      if (!dialog.open || dialog.hasAttribute('data-done') || result?.pending || !text) return;
      if (failed) { failed = false; window.ATSFail.show(select('.tp-fail'), null); }
      continueToResults = next;
      window.removeEventListener('atshack:tailor-late', onLate);
      dismiss.textContent = next ? 'View results' : 'Back to workspace';
      if (!next) keep({ resume: original, job_posting: job, user_email: email }, result);
      finish(result);
    }
  };
}
