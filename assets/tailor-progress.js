const wordPattern = /[\p{L}\p{N}][\p{L}\p{N}+#./-]*/gu;
const commonWords = new Set('about across after also able been being before both can could each from have into more most only other over some than that their them then these they this those through under using very were what when where which while will with work would your'.split(' '));
const normalize = (word) => word.toLowerCase().replace(/[./-]+$/, '');

function sharedTerms(resume, posting) {
  const words = new Set([...resume.matchAll(wordPattern)].map(([word]) => normalize(word)));
  const matches = new Set();
  for (const [word] of posting.matchAll(wordPattern)) {
    const term = normalize(word);
    if (term.length >= 4 && !commonWords.has(term) && words.has(term)) matches.add(term);
    if (matches.size === 12) break;
  }
  return matches;
}

function markTerms(node, text, terms) {
  const content = document.createDocumentFragment();
  const marks = new Map();
  let offset = 0;
  for (const { 0: word, index } of text.matchAll(wordPattern)) {
    const key = normalize(word);
    if (!terms.has(key)) continue;
    const mark = document.createElement('mark');
    mark.textContent = word;
    content.append(text.slice(offset, index), mark);
    offset = index + word.length;
    if (!marks.has(key)) marks.set(key, mark);
  }
  content.append(text.slice(offset));
  node.replaceChildren(content);
  return marks;
}

function comparison(original, output) {
  const lines = (text) => text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const before = new Set(lines(original));
  const after = lines(output);
  const unchanged = after.filter((line) => before.has(line)).length;
  return 'Compared ' + after.length + (after.length === 1 ? ' line' : ' lines') +
    ' with your original. ' + unchanged + ' stayed the same.';
}

function addDownloads(container, result, tool) {
  const files = [
    ['resume_pdf_base64', 'application/pdf', 'tailored_resume.pdf', 'Download PDF'],
    ['resume_docx_base64', 'application/msword', 'tailored_resume.doc', 'Download Word'],
    ['cover_pdf_base64', 'application/pdf', 'cover_letter.pdf', 'Cover letter PDF'],
    ['cover_docx_base64', 'application/msword', 'cover_letter.doc', 'Cover letter Word']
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

export function restoreWorkspaceResult() {
  const saved = window.ATSTailorSession.get('atshack:tailor:result:' + location.pathname);
  if (saved?.result?.resume_text) showWorkspaceProgress(saved.body, false).done(saved.result);
}

export function showWorkspaceProgress(body, pending = true) {
  const dialog = document.createElement('dialog');
  const postage = Boolean(body.job_posting);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  dialog.className = 'tailor-progress';
  dialog.setAttribute('aria-labelledby', 'tp-title');
  dialog.innerHTML = `
    <header class="tp-head">
      <div>
        <h2 id="tp-title">${postage ? 'Tailoring your resume' : 'Cleaning up your resume'}</h2>
        <p class="tp-status" role="status"></p>
      </div>
      <button class="tp-button tp-close" type="button" hidden>Back to workspace</button>
    </header>
    <ol class="tp-steps"></ol>
    <div class="tp-documents">
      <section class="tp-resume">
        <h3>Your resume</h3>
        <div class="tp-scroll" role="region" tabindex="0" aria-label="Resume text"><div class="tp-paper"></div></div>
      </section>
      <section class="tp-posting">
        <h3>The job posting</h3>
        <div class="tp-scroll" role="region" tabindex="0" aria-label="Posting matches"><div class="tp-posting-text"></div></div>
      </section>
    </div>
    <div class="tp-downloads" hidden></div>
    <section class="tp-checks" aria-labelledby="tp-checks-title" hidden>
      <h3 id="tp-checks-title">Check before you send</h3>
      <ul></ul>
    </section>`;
  const select = (selector) => dialog.querySelector(selector);
  const status = select('.tp-status');
  const list = select('.tp-steps');
  const postingPanel = select('.tp-posting');
  const posting = select('.tp-posting-text');
  const resume = select('.tp-paper');
  const dismiss = select('.tp-close');
  const downloads = select('.tp-downloads');
  const checks = select('.tp-checks');
  const checkList = checks.querySelector('ul');
  const labels = postage
    ? ['Reading the posting', 'Matching your experience', 'Writing', 'Checking every line']
    : ['Reading your resume', 'Writing', 'Checking every line'];
  const steps = labels.map((label, index) => {
    const step = document.createElement('li');
    const indicator = document.createElement('span');
    indicator.className = 'tp-step-number';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.textContent = index + 1;
    step.append(indicator, label);
    list.append(step);
    return step;
  });
  const finishStep = (step) => {
    step.dataset.complete = '';
    step.firstChild.textContent = '✓';
  };
  let isPending = pending;
  let flight;
  let animationTimer;
  let frame;
  const origin = document.activeElement;

  function stopMotion() {
    clearTimeout(animationTimer);
    cancelAnimationFrame(frame);
    flight?.remove();
    delete dialog.dataset.scanning;
  }
  function close() {
    window.removeEventListener('atshack:tailor-late', onLate);
    if (!dialog.open) return;
    stopMotion();
    dialog.close();
    dialog.remove();
    origin?.focus({ preventScroll: true });
  }
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (!isPending) close();
  });
  dismiss.addEventListener('click', close);

  if (!postage) postingPanel.hidden = true;
  else dialog.dataset.posting = '';
  const terms = postage ? sharedTerms(body.resume, body.job_posting) : new Set();
  const from = markTerms(posting, body.job_posting, terms);
  const to = markTerms(resume, body.resume, terms);
  steps.slice(0, postage ? 2 : 1).forEach(finishStep);
  status.textContent = postage && terms.size
    ? 'Highlighted terms appear in both documents. Waiting for your files…'
    : 'Waiting for your files…';
  // LATE_COVER_PICKUP: the server is still writing the cover letter; say so and keep waiting.
  const onLate = () => {
    if (!isPending || !body.include_cover_letter) return;
    dialog.dataset.late = '';
    status.textContent = 'Still writing your cover letter. This can take up to two minutes, so keep this page open.';
  };
  window.addEventListener('atshack:tailor-late', onLate);
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus();

  // Replay the local match result while the server handles the request.
  if (pending && postage && !reducedMotion.matches) {
    dialog.dataset.scanning = '';
    const keys = [...from.keys()].slice(0, 4);
    let index = 0;
    const moveTerm = () => {
      if (!isPending || reducedMotion.matches || index === keys.length) return;
      const key = keys[index++];
      const start = from.get(key);
      const end = to.get(key);
      const reveal = (mark) => {
        const scroller = mark.closest('.tp-scroll');
        const bounds = scroller.getBoundingClientRect();
        const y = mark.getBoundingClientRect().top;
        if (y < bounds.top + 5 || y > bounds.bottom - 24) scroller.scrollTop += y - bounds.top - 24;
      };
      reveal(start);
      reveal(end);
      const a = start.getBoundingClientRect();
      const b = end.getBoundingClientRect();
      const d = dialog.getBoundingClientRect();
      flight?.remove();
      flight = document.createElement('span');
      flight.className = 'tp-flight';
      flight.setAttribute('aria-hidden', 'true');
      flight.textContent = start.textContent;
      flight.style.left = (a.left - d.left + dialog.scrollLeft) + 'px';
      flight.style.top = (a.top - d.top + dialog.scrollTop) + 'px';
      dialog.append(flight);
      flight.animate([
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px)', opacity: 1, offset: .84 },
        { transform: 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px)', opacity: 0 }
      ], { duration: 1040, easing: 'cubic-bezier(.35,.04,.25,1)' });
      animationTimer = setTimeout(() => {
        flight?.remove();
        moveTerm();
      }, 1270);
    };
    frame = requestAnimationFrame(() => { animationTimer = setTimeout(moveTerm, 520); });
  }
  return {
    close,
    fail(form, message, paste) {
      close();
      window.showTailorError(form, message, paste);
    },
    done(result) {
      // NO_LOST_INPUT: Restore the done screen without submitting the resume again.
      window.ATSTailorSession.set('atshack:tailor:result:' + location.pathname, {
        body: { resume: body.resume, job_posting: body.job_posting, user_email: body.user_email }, result
      });
      isPending = false;
      window.removeEventListener('atshack:tailor-late', onLate);
      delete dialog.dataset.late;
      stopMotion();
      const text = result.resume_text;
      const check = comparison(body.resume, text);
      steps.forEach(finishStep);
      dialog.dataset.done = '';
      const email = (result.email || body.user_email || '').trim();
      select('#tp-title').textContent = email ? 'Sent to ' + email : 'Your resume is ready';
      status.textContent = check;
      select('.tp-resume h3').textContent = postage ? 'Tailored resume' : 'Updated resume';
      resume.textContent = text;
      resume.closest('.tp-scroll').scrollTop = 0;
      posting.closest('.tp-scroll').scrollTop = 0;
      addDownloads(downloads, result, postage ? 'tailor' : 'cleanup');
      downloads.hidden = !downloads.childElementCount;

      const items = Array.isArray(result.check_before_send) ? result.check_before_send : [];
      checkList.replaceChildren();
      for (const item of items) {
        if (typeof item !== 'string' || !item.trim()) continue;
        const bullet = document.createElement('li');
        bullet.textContent = item.trim();
        checkList.append(bullet);
      }
      checks.hidden = !checkList.childElementCount;
      dismiss.hidden = false;
      dismiss.focus({ preventScroll: true });
    }
  };
}

export function enhancePaidSuccess(body) {
  const loading = document.querySelector('#loading');
  const success = document.querySelector('#success');
  if (!loading || !success) return;
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/assets/tailor-progress.css';
  document.head.append(style);

  let panel;
  const update = () => {
    if (!window._resumeText && loading.style.display !== 'none') return;
    observer.disconnect();
    panel?.close();
    if (window._resumeText) {
      const heading = success.querySelector('.success-h');
      const delivered = success.querySelector('#deliveryEmail');
      const email = delivered.textContent || body.email;
      if (email) {
        delivered.textContent = email;
        delivered.closest('[data-delivery]').hidden = false;
        heading.textContent = 'Sent to ' + email;
      }
      const summary = document.createElement('p');
      summary.className = 'success-sub';
      summary.textContent = comparison(body.resume, window._resumeText);
      heading.after(summary);
    }
  };
  const observer = new MutationObserver(update);
  observer.observe(loading, { attributes: true, attributeFilter: ['style'] });
  if (loading.style.display === 'none') {
    update();
    return;
  }
  const show = () => {
    if (loading.style.display !== 'none') {
      panel = showWorkspaceProgress({ resume: body.resume, job_posting: body.job, user_email: body.email });
    }
  };
  style.addEventListener('load', show, { once: true });
}
