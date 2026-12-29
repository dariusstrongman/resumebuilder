const wordPattern = /[\p{L}\p{N}][\p{L}\p{N}+#./-]*/gu;
const commonWords = new Set(('about across after also able been being before both can could each from have into more most only other over some than that their them then these they this those through under using very were what when where which while will with work would your ' +
  'and are but for had has its may not our per the too use who you looking seeking join team role job position experience ' +
  'data teams skills years year including ability strong support help must plus time high level based within business company ' +
  'responsible required preferred degree full part remote hybrid onsite location salary benefits apply').split(' '));
const shortTerms = new Set(['ai', 'bi', 'c#', 'c++', 'hr', 'qa', 'r', 'seo', 'sql', 'ui', 'ux']);
const normalize = (word) => word.toLowerCase().replace(/[./-]+$/, '');
const wordsIn = (text) => new Set(Array.from(text.matchAll(wordPattern), ([word]) => normalize(word)));
const sectionPattern = /^(?:(?:professional|career|work|relevant|technical|core|academic|volunteer) )?(?:summary|profile|objective|experience|employment(?: history)?|skills|competencies|education(?: and training)?|certifications?|credentials|trainings?|projects|achievements|awards|publications|languages|interests|volunteer(?:ing| work)?)$/i;
const reviewPattern = /\b(summary|profile|objective|experience|employment|skills|competencies)\b/i;

function markTerms(node, text, terms, kind) {
  let offset = 0;
  for (const { 0: word, index } of text.matchAll(wordPattern)) {
    if (!terms.has(normalize(word))) continue;
    const mark = document.createElement('mark');
    mark.className = 'tp-mark tp-mark--' + kind;
    mark.textContent = word.replace(/[./-]+$/, '');
    node.append(text.slice(offset, index), mark);
    offset = index + mark.textContent.length;
  }
  node.append(text.slice(offset));
}

function resumeLines(text) {
  const lines = [];
  let section = '';
  let gap = false;
  for (const raw of text.split(/\r\n?|\n/)) {
    const trimmed = raw.trim();
    if (!trimmed) {
      gap = Boolean(lines.length);
      continue;
    }
    const content = trimmed.replace(/^#{1,6}\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1');
    const heading = content.replace(/:$/, '');
    const bullet = content.match(/^(?:[-*–—]\s+|[•●▪◦‣]\s*)(.+)$/);
    let kind = 'line';
    if (!bullet && (sectionPattern.test(heading) ||
        (lines.length && /^[A-Z][A-Z &/]{3,44}$/.test(heading) && (gap || section)))) {
      section = content;
      kind = 'section';
    } else if (!lines.length && !bullet) kind = 'name';
    else if (bullet) kind = 'bullet';
    else if (!section && lines.length <= 3 && /[|@]|https?:\/\//.test(content)) kind = 'contact';
    else if (/^\*\*.+?\*\*/.test(trimmed)) kind = 'role';
    const label = bullet ? bullet[1] : content;
    lines.push({ kind, label, gap, section, key: label.replace(/\s+/g, ' ') });
    gap = false;
  }
  return lines;
}

function renderLine(line, terms, markKind) {
  const el = document.createElement(line.kind === 'section' ? 'h4' : 'div');
  el.className = 'tp-line tp-line--' + line.kind;
  if (line.gap) el.dataset.gap = '';
  if (reviewPattern.test(line.section)) el.dataset.review = '';
  markTerms(el, line.label, terms, markKind);
  return el;
}

// Align unchanged lines in order and pair the lines between them for the replay.
// The bound keeps unusually long pastes from allocating a large quadratic table.
function resumeEdits(before, after) {
  const edits = [];
  const cols = after.length + 1;
  const size = (before.length + 1) * cols;
  const table = size <= 1_000_000 ? new Uint32Array(size) : null;
  if (table) {
    for (let i = before.length - 1; i >= 0; i--) {
      for (let j = after.length - 1; j >= 0; j--) {
        const cell = i * cols + j;
        table[cell] = before[i].key === after[j].key
          ? 1 + table[cell + cols + 1]
          : Math.max(table[cell + cols], table[cell + 1]);
      }
    }
  }
  let i = 0;
  let j = 0;
  let oldStart = 0;
  let newStart = 0;
  const appendRun = () => {
    for (let a = oldStart, b = newStart; a < i || b < j; a++, b++) {
      edits.push({ old: a < i ? a : null, next: b < j ? b : null, anchor: i });
    }
  };
  while (i < before.length && j < after.length) {
    if (before[i].key === after[j].key) {
      appendRun();
      oldStart = ++i;
      newStart = ++j;
    } else if (!table || table[(i + 1) * cols + j] >= table[i * cols + j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  i = before.length;
  j = after.length;
  appendRun();
  return edits;
}

function comparison(before, after, addedTerms) {
  const counts = new Map();
  for (const { key } of before) counts.set(key, (counts.get(key) || 0) + 1);
  let added = 0;
  for (const { key } of after) {
    if (counts.get(key)) counts.set(key, counts.get(key) - 1);
    else added++;
  }
  const removed = before.length - after.length + added;
  const parts = [];
  if (added) parts.push(added + (added === 1 ? ' line added or updated' : ' lines added or updated'));
  else if (removed) parts.push(removed + (removed === 1 ? ' line removed' : ' lines removed'));
  else if (before.some((line, index) => line.key !== after[index].key)) parts.push('Line order updated');
  else parts.push('Line text stayed the same');
  if (addedTerms.size) parts.push(addedTerms.size + (addedTerms.size === 1 ? ' posting keyword added' : ' posting keywords added'));
  return parts.join(' · ');
}

function addDownloads(container, result, tool) {
  const names = window.ATSFileNames.forOrder(result);
  const files = [
    ['resume_pdf_base64', 'application/pdf', names.resume.pdf, 'Download PDF'],
    ['resume_docx_base64', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', names.resume.docx, 'Download Word'],
    ['cover_pdf_base64', 'application/pdf', names.cover_letter.pdf, 'Cover letter PDF'],
    ['cover_docx_base64', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', names.cover_letter.docx, 'Cover letter Word']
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

function openSavedResult() {
  const saved = window.ATSTailorSession.get(resultKey());
  if (saved?.result?.resume_text) showWorkspaceProgress(saved.body, false, { replay: false }).done(saved.result);
}

// NO_POPUP_ON_ARRIVAL (12-29): opening the page never opens a dialog. An earlier result waits behind a small note until the person asks for it.
export function restoreWorkspaceResult() {
  document.querySelector('.tp-last')?.remove();
  if (!window.ATSTailorSession.get(resultKey())?.result?.resume_text) return;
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

export function showWorkspaceProgress(body, pending = true, { replay = true, paid = false } = {}) {
  const original = typeof body.resume === 'string' ? body.resume : '';
  const job = typeof body.job_posting === 'string' ? body.job_posting.trim() : '';
  const tailoring = Boolean(job);
  const originalLines = resumeLines(original);
  const beforeWords = wordsIn(original);
  // Name, city and contact lines never count as posting matches (a shared city like 'Austin' is not a skill).
  const headerWords = wordsIn(original.split(/\r\n?|\n/).map((line) => line.trim()).filter(Boolean).slice(0, 2).join('\n'));
  const jobTerms = [...wordsIn(job)].filter((term) =>
    (shortTerms.has(term) || (term.length >= 4 && /\p{L}/u.test(term))) && !commonWords.has(term) && !headerWords.has(term));
  const matches = new Set(jobTerms.filter((term) => beforeWords.has(term)));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const dialog = document.createElement('dialog');
  dialog.className = 'tailor-progress';
  dialog.setAttribute('autofocus', '');
  dialog.setAttribute('aria-labelledby', 'tp-title');
  dialog.innerHTML = `
    <header class="tp-head">
      <h2 id="tp-title">${tailoring ? 'Tailoring your resume' : 'Cleaning up your resume'}</h2>
      <p class="tp-status" role="status"></p>
      <ol class="tp-steps"></ol>
    </header>
    <div class="tp-documents">
      <section class="tp-resume">
        <div class="tp-bar">
          <h3>Original resume</h3>
          <span class="tp-note" aria-hidden="true"></span>
        </div>
        <div class="tp-viewport">
          <div class="tp-scroll" role="region" tabindex="0" aria-label="Resume preview"><div class="tp-paper"></div></div>
          <span class="tp-scan" aria-hidden="true"></span>
        </div>
      </section>
      <section class="tp-posting" hidden>
        <div class="tp-bar"><h3>Job posting</h3></div>
        <div class="tp-scroll" role="region" tabindex="0" aria-label="Job posting"><div class="tp-posting-text"></div></div>
        <p class="tp-matches" hidden></p>
      </section>
    </div>
    <footer class="tp-foot">
      <p class="tp-summary" role="status"></p>
      <button class="tp-button tp-skip" type="button" hidden>Skip animation</button>
      <button class="tp-button tp-close" type="button" hidden>${paid ? 'View downloads' : 'Back to workspace'}</button>
    </footer>
    <div class="tp-downloads" hidden></div>
    <section class="tp-checks" aria-labelledby="tp-checks-title" hidden>
      <h3 id="tp-checks-title">Check before you send</h3>
      <ul></ul>
    </section>
    <section class="gap" hidden></section>`;
  const select = (selector) => dialog.querySelector(selector);
  const title = select('#tp-title');
  const status = select('.tp-status');
  const note = select('.tp-note');
  const summary = select('.tp-summary');
  const resumeTitle = select('.tp-resume h3');
  const paper = select('.tp-paper');
  const scroller = select('.tp-resume .tp-scroll');
  const postingPanel = select('.tp-posting');
  const matchCount = select('.tp-matches');
  const dismiss = select('.tp-close');
  const skip = select('.tp-skip');
  const downloads = select('.tp-downloads');
  const checks = select('.tp-checks');
  const checkList = checks.querySelector('ul');
  const labels = tailoring
    ? ['Reading your resume', 'Matching your experience', 'Writing', 'Checking every line']
    : ['Reading your resume', 'Writing', 'Checking every line'];
  const writing = labels.length - 2;
  const checking = labels.length - 1;
  const steps = labels.map((label, index) => {
    const step = document.createElement('li');
    const indicator = document.createElement('span');
    indicator.className = 'tp-step-number';
    indicator.setAttribute('aria-hidden', 'true');
    indicator.textContent = index + 1;
    step.append(indicator, label);
    select('.tp-steps').append(step);
    return step;
  });

  const originalRows = originalLines.map((line) => renderLine(line, matches, 'match'));
  paper.append(...originalRows);
  const hasReviewSections = originalRows.some((line) => line.hasAttribute('data-review'));
  if (tailoring) {
    dialog.dataset.posting = '';
    postingPanel.hidden = false;
    markTerms(select('.tp-posting-text'), job, matches, 'match');
    matchCount.textContent = matches.size
      ? matches.size + (matches.size === 1 ? ' term also in your original' : ' terms also in your original')
      : 'No shared terms found in your original';
  }

  let isPending = pending;
  let timer;
  let leaveTimer;
  let canLeave = false;
  let late = false;
  let finishReplay;
  let continueToResults;
  let followEdits = true;
  const origin = document.activeElement;

  function phase(name, active, message, detail = '') {
    dialog.dataset.phase = name;
    steps.forEach((step, index) => {
      step.toggleAttribute('data-complete', index < active);
      step.firstChild.textContent = index < active ? '✓' : index + 1;
      if (index === active) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
    });
    status.textContent = message;
    note.textContent = detail;
  }

  function close() {
    window.removeEventListener('atshack:tailor-late', onLate);
    reducedMotion.removeEventListener('change', onMotionChange);
    clearTimeout(timer);
    clearTimeout(leaveTimer);
    if (!dialog.open) return;
    // left while the server is still working: the page says so (the button stays off until the request ends)
    if (isPending && canLeave) window.dispatchEvent(new CustomEvent('atshack:tailor-left', { detail: { email: !!body.user_email } }));
    dialog.close();
    dialog.remove();
    origin?.focus({ preventScroll: true });
    continueToResults?.();
  }

  function showWaiting() {
    phase('waiting', writing, late
      ? (body.include_cover_letter ? 'Still writing your cover letter.' : 'Still working on your resume.') + ' This can take up to two minutes, so keep this page open.'
      : 'We’ll show the changes when your finished resume arrives.',
    !tailoring && hasReviewSections ? 'Sections in focus' : '');
  }

  function onLate() {
    if (!isPending || !body.include_cover_letter) return;
    late = true;
    showWaiting();
  }

  // NEVER_TRAPPED: a request that has not answered after 60 s can be left; the files still go to the email
  function startWaiting() {
    leaveTimer = setTimeout(() => {
      if (!isPending) return;
      canLeave = true;
      dismiss.hidden = false;
      dismiss.textContent = body.user_email ? 'Close and check my email' : 'Close';
    }, 60000);
    phase('reading', 0, 'Looking through the original you submitted.');
    timer = setTimeout(() => {
      if (!tailoring) {
        showWaiting();
        return;
      }
      phase('matching', 1, 'Highlighting words that appear in your resume and in the posting.');
      matchCount.hidden = false;
      timer = setTimeout(showWaiting, 1650);
    }, 1850);
  }

  function onMotionChange(event) {
    if (event.matches) finishReplay?.();
  }

  function finish(result, after, additions) {
    clearTimeout(timer);
    finishReplay = undefined;
    const moveFocus = document.activeElement === skip;
    paper.replaceChildren(...after.map((line) => renderLine(line, additions, 'added')));
    if (followEdits) scroller.scrollTop = 0;
    resumeTitle.textContent = tailoring ? 'Tailored resume' : 'Updated resume';
    summary.textContent = comparison(originalLines, after, additions);
    const email = [result.email, body.user_email].find((value) => typeof value === 'string' && value.trim())?.trim();
    window.ATSPageAdvice?.choice.done();
    title.textContent = 'Your resume is ready';
    phase('done', steps.length, email ? 'Files sent to ' + email : 'Your resume is ready to review.',
      additions.size ? 'New posting terms highlighted' : '');
    dialog.dataset.done = '';
    skip.hidden = true;
    if (!paid) addDownloads(downloads, result, tailoring ? 'tailor' : 'cleanup');
    downloads.hidden = !downloads.childElementCount;
    if (result.cover_letter_delayed && !result.cover_pdf_base64) {
      const delayed = document.createElement('p');
      delayed.className = 'tp-checks';
      delayed.textContent = 'Your cover letter is delayed. We are still working on it and will email it to you. If it has not arrived in an hour, write to contact@atshack.com.';
      downloads.before(delayed);
    }
    const items = Array.isArray(result.check_before_send) ? result.check_before_send : [];
    for (const item of items) {
      if (typeof item !== 'string' || !item.trim()) continue;
      const bullet = document.createElement('li');
      bullet.textContent = item.trim();
      checkList.append(bullet);
    }
    checks.hidden = !checkList.childElementCount;
    if (tailoring && !paid) window.ATSGapReport.mount(select('.gap'), { result });
    dismiss.hidden = false;
    if (moveFocus) dismiss.focus({ preventScroll: true });
  }

  function playEdits(result, after, additions, edits) {
    finishReplay = () => finish(result, after, additions);
    phase('replay', writing, 'Here’s how your original changed in the finished resume.');
    resumeTitle.textContent = 'Updating your preview';
    skip.hidden = false;

    const batchSize = Math.ceil(edits.length / 22);
    let index = 0;
    let commit = () => {};
    const advance = () => {
      commit();
      if (index === edits.length) {
        phase('checking', checking, 'Comparing the finished resume with your original.');
        timer = setTimeout(finishReplay, 600);
        return;
      }
      const swaps = [];
      for (const edit of edits.slice(index, index + batchSize)) {
        const oldRow = originalRows[edit.old];
        const line = after[edit.next];
        const newRow = line ? renderLine(line, additions, 'added') : null;
        const swap = document.createElement('div');
        swap.className = 'tp-swap';
        if (oldRow) {
          oldRow.replaceWith(swap);
          oldRow.classList.add('tp-outgoing');
          oldRow.setAttribute('aria-hidden', 'true');
          swap.append(oldRow);
        } else {
          paper.insertBefore(swap, originalRows[edit.anchor] || null);
        }
        if (newRow) {
          newRow.classList.add('tp-incoming');
          swap.append(newRow);
        }
        swaps.push({ swap, newRow });
        note.textContent = (line || originalLines[edit.old]).section;
      }
      const target = swaps[0].swap;
      if (followEdits) {
        const bounds = scroller.getBoundingClientRect();
        const row = target.getBoundingClientRect();
        if (row.top < bounds.top + 10 || row.bottom > bounds.bottom - 20) {
          scroller.scrollTop += row.top - bounds.top - Math.min(85, scroller.clientHeight / 4);
        }
      }
      commit = () => {
        for (const { swap, newRow } of swaps) {
          if (newRow) {
            newRow.classList.remove('tp-incoming');
            swap.replaceWith(newRow);
          } else swap.remove();
        }
      };
      index = Math.min(index + batchSize, edits.length);
      timer = setTimeout(advance, 410);
    };
    advance();
  }

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (finishReplay) finishReplay();
    else if (!isPending || canLeave) close();
  });
  dismiss.addEventListener('click', close);
  skip.addEventListener('click', () => finishReplay?.());
  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    scroller.addEventListener(event, () => { followEdits = false; }, { passive: true });
  }
  reducedMotion.addEventListener('change', onMotionChange);
  window.addEventListener('atshack:tailor-late', onLate);
  document.body.append(dialog);
  dialog.showModal();
  dialog.focus({ preventScroll: true });
  if (pending) startWaiting();

  return {
    close,
    fail(form, message, paste) {
      close();
      window.showTailorError(form, message, paste);
    },
    done(result, next) {
      // LATE_RESULT_KEPT: the customer left the dialog ("Close ...") and the answer comes afterwards: keep it and show it, never drop a finished order
      if (!dialog.isConnected && !paid && !result?.pending && typeof result?.resume_text === 'string' && result.resume_text.trim()) {
        if (next) return next();
        window.ATSTailorSession?.set(resultKey(), { body: { resume: original, job_posting: job, user_email: body.user_email }, result });
        window.dispatchEvent(new CustomEvent('atshack:tailor-finished'));
        return openSavedResult();
      }
      if (!dialog.open || finishReplay || dialog.hasAttribute('data-done') || result?.pending) return;
      const text = typeof result?.resume_text === 'string' ? result.resume_text.trim() : '';
      if (!text) return;
      clearTimeout(timer);
      clearTimeout(leaveTimer);
      isPending = false;
      continueToResults = next;
      window.removeEventListener('atshack:tailor-late', onLate);
      dismiss.textContent = next ? 'View results' : (paid ? 'View downloads' : 'Back to workspace');
      if (!paid && replay && !next) {
        window.ATSTailorSession?.set(resultKey(), {
          body: { resume: original, job_posting: job, user_email: body.user_email }, result
        });
      }
      matchCount.hidden = !tailoring;
      const after = resumeLines(text);
      const afterWords = wordsIn(text);
      const additions = new Set(jobTerms.filter((term) => !beforeWords.has(term) && afterWords.has(term)));
      if (replay && !reducedMotion.matches) {
        const edits = resumeEdits(originalLines, after);
        if (edits.length) {
          playEdits(result, after, additions, edits);
          return;
        }
      }
      finish(result, after, additions);
    }
  };
}

export function enhancePaidSuccess(body) {
  const loading = document.querySelector('#loading');
  const success = document.querySelector('#success');
  if (!loading || !success) return;

  const open = (pending) => showWorkspaceProgress({
    resume: body.resume, job_posting: body.job, user_email: body.email
  }, pending, { paid: true });
  let panel;
  const update = () => {
    if (loading.style.display !== 'none') return;
    observer.disconnect();
    if (typeof window._resumeText === 'string' && window._resumeText.trim()) {
      const heading = success.querySelector('.success-h');
      const delivered = success.querySelector('#deliveryEmail');
      const email = delivered.textContent || body.email;
      if (email) {
        delivered.textContent = email;
        delivered.closest('[data-delivery]').hidden = false;
        heading.textContent = 'Sent to ' + email;
      }
      panel ||= open(false);
      panel.done({ resume_text: window._resumeText, email });
    } else panel?.close();
  };
  const observer = new MutationObserver(update);
  observer.observe(loading, { attributes: true, attributeFilter: ['style'] });
  if (loading.style.display === 'none') update();
  else panel = open(true);
}
