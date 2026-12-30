import { buildTailorBody, CHECKOUT_CANCELED, confirmCheckoutPrice, goToCheckout, pendingRunNote, requestTailoring } from './tailor-flow.js?v=20261230d';
import { restoreWorkspaceResult, showWorkspaceProgress } from './tailor-progress.js?v=20261230d';
import { readResume } from './tailor-resume-file.js?v=20261224u';
import { askAboutJobAd } from './job-ad-ask.js?v=20261222a';

const form = document.querySelector('#generate');
const select = (selector) => form.querySelector(selector);
const cv = form.querySelector('#go-cv');
const job = form.querySelector('#go-job');
const email = select('#userEmail');
const file = form.querySelector('#go-file');
const drop = select('[data-drop]');
const button = select('[data-main-action]');
const resumeStatus = select('[data-resume-status]');
const editor = select('[data-resume-edit]');
const preview = select('[data-resume-preview]');
const tools = select('[data-resume-tools]');
const source = select('[data-resume-source]');
const cover = select('#coverLetter');
const payBar = select('[data-pay-bar]');
const pages = select('#go-pages');
const promo = select('#promoCode');
const promoWrap = select('#promoInputWrap');
const promoToggle = select('#promoToggle');
const postingTitle = select('#go-job-title label');
const draftKey = 'atshack:tailor:workspace-draft';
const session = window.ATSTailorSession;
const advice = window.ATSPageAdvice || {   // the file did not load: the form works without the advice
  choice: { get: (own) => own || null, set() {}, done() {} }, attach: () => ({ now() {}, soon() {}, show() {} })
};
const lengthNote = advice.attach(select('[data-page-advice]'), {
  text: () => editor.hidden ? text : cv.value,
  pages: () => pages.value,
  choose: (value) => {
    pages.value = value;
    advice.choice.set(value);
    saveDraft();
  },
  focus: () => pages.focus({ preventScroll: true })
});
let text = '';
let displayText = '';
let originalFile = null;
let fileName = '';
let recoveringAsPaste = false;
let importing = false;
let busy = false;
let editIntent = 0;
let errorField;
let toolStarted = false;

// ONE_TOOL_START: one tool_start per visit, and never under the wrong tool. A resume read or saved only counts once the customer
// has picked a mode (the page opens on Tailor, so a Clean up customer would otherwise be counted as Tailor); posting text, a mode pick
// or the order button always count. Switching Tailor / Clean up afterwards does not send a second one.
let modeChosen = false;
function startTool(always = true) {
  if (toolStarted || (!always && !modeChosen)) return;
  toolStarted = true;
  window.ATSAnalytics?.toolStart(window.getResumeMode());
}

function saveDraft() {
  lengthNote.soon();
  if (document.querySelector('.handoff-choice[open]')) return;
  session.setDraft(draftKey, {
    text, displayText, fileName, editing: !editor.hidden, editorText: cv.value, recoveringAsPaste,
    job: job.value, email: email.value, mode: window.getResumeMode(),
    cover: cover.checked, pages: pages.value, promo: promo.value, promoOpen: !promoWrap.hidden
  }, ['text', 'editorText', 'job', 'email', 'mode', 'cover', 'promo']);
}

// BESIDE_ITS_FIELD (12-29): a message about the resume or the posting stands on top of that box, the rest beside the pay button.
function paneError(pane, message, paste, focus) {
  let host = pane.querySelector('.pane-fail');
  if (!host) {
    if (!message) return;
    host = document.createElement('div');
    host.className = 'pane-fail';
    pane.querySelector('.pane-heading').after(host);
  }
  const act = paste && !pane.querySelector('[data-cv-swap]')?.getClientRects().length ? () => { setError(''); paste(); } : undefined;
  window.ATSFail.show(host, message ? window.ATSFail.read(message, { paste: !!act }) : null, { paste: act }, { slim: true, focus });
}
function setError(message, field, paste) {
  errorField?.removeAttribute('aria-invalid');
  errorField = null;
  const [resumePane, postingPane] = form.querySelectorAll('.workspace-pane');
  const pane = message && (paste ? resumePane : field?.closest('.workspace-pane'));
  // on a phone the button and the box are far apart, so the page goes to the message; on a wide screen the cursor goes into the box
  const far = innerWidth <= 820;
  for (const each of [resumePane, postingPane]) paneError(each, each === pane ? message : '', paste, far);
  window.showTailorError(form, pane ? '' : message, paste, { focus: !field || far });
  if (!field || !message) return;
  if (field.matches('textarea, input')) {
    errorField = field;
    field.setAttribute('aria-invalid', 'true');
  }
  if (!far || !pane) field.focus();
}

// MAIN_ACTION_REACHABLE: keep the same submit button above the on-screen keyboard.
const phone = matchMedia('(max-width: 600px)');
const viewport = window.visualViewport;
const root = document.documentElement;
function syncPayBar() {
  if (!phone.matches) return;
  const layoutHeight = root.clientHeight;
  const height = viewport?.height ?? layoutHeight;
  const inset = Math.max(0, layoutHeight - height - (viewport?.offsetTop ?? 0));
  root.style.setProperty('--pay-bar-inset', `${inset}px`);
  root.style.setProperty('--pay-bar-height', `${payBar.offsetHeight}px`);
  root.style.setProperty('--workspace-visible-height', `${height}px`);
}
const payBarObserver = new ResizeObserver(syncPayBar);
payBarObserver.observe(payBar);
phone.addEventListener('change', syncPayBar);
window.addEventListener('resize', syncPayBar);
viewport?.addEventListener('scroll', syncPayBar);
viewport?.addEventListener('resize', () => {
  syncPayBar();
  if (phone.matches && document.activeElement === job) job.scrollIntoView({ block: 'nearest' });
});

function wordCount(value) {
  const words = value.trim().match(/\S+/g)?.length || 0;
  return words.toLocaleString() + (words === 1 ? ' word' : ' words');
}

function renderResume() {
  const paper = select('[data-resume-paper]');
  const lines = displayText.split('\n');
  const heading = document.createElement('strong');
  heading.textContent = lines.shift();
  if (lines.length === 0) paper.replaceChildren(document.createTextNode(displayText));
  else {
    paper.replaceChildren(heading);
    for (const line of lines) {
      if (/^[A-Z][A-Z &/]{3,45}$/.test(line.trim())) {
        const section = document.createElement('b');
        section.textContent = line;
        paper.append(section);
      } else {
        paper.append(document.createTextNode(line + '\n'));
      }
    }
  }
  source.textContent = fileName || 'Pasted text';
  // the name may be cut short on a narrow screen, the word count never is
  const count = select('[data-resume-count]');
  count.textContent = wordCount(displayText);
  count.hidden = false;
  source.title = fileName;
  source.hidden = false;
  cv.value = displayText;
  setView('preview');
}

function setView(view) {
  form.querySelector('[data-cv]').dataset.cv = view === 'edit' ? 'paste' : view;
  drop.hidden = view !== 'upload';
  editor.hidden = view !== 'edit';
  preview.hidden = view !== 'preview';
  tools.hidden = view !== 'preview';
}

function openEditor() {
  editIntent++;
  importing = false;
  recoveringAsPaste = false;
  resumeStatus.textContent = '';
  cv.value = displayText;
  setView('edit');
  saveDraft();
  cv.focus();
}

function pasteInstead(value = displayText) {
  setError('');
  openEditor();
  recoveringAsPaste = true;
  cv.value = value;
  saveDraft();
}

function saveText() {
  const value = cv.value.trim();
  if (value.length < 100 && !(fileName && !recoveringAsPaste && value === displayText.trim())) {
    setError('Paste your full resume (at least 100 characters).', cv);
    return false;
  }
  if (value.length > window.MAX_RESUME_CHARS) {
    setError('That resume is over 50,000 characters. Paste a shorter version.', cv);
    return false;
  }
  if (value !== displayText.trim() || recoveringAsPaste) {
    originalFile = null;
    fileName = '';
    text = value;
    displayText = value;
  }
  recoveringAsPaste = false;
  setError('');
  renderResume();
  saveDraft();
  startTool(false);
  return true;
}

async function readFile(picked) {
  if (!picked || busy) return;
  const intent = ++editIntent;
  importing = false;
  resumeStatus.textContent = '';
  if (!/\.(pdf|docx?)$/i.test(picked.name)) {
    setError('Choose a PDF or Word file for your resume.', null, () => pasteInstead());
    return;
  }
  if (picked.size > 5 * 1024 * 1024) {
    setError('That file is over 5 MB. Choose a smaller file.', null, () => pasteInstead());
    return;
  }
  if (/\.doc$/i.test(picked.name)) {
    setError('Save this Word file as .docx or PDF.', null, () => pasteInstead());
    return;
  }
  importing = true;
  resumeStatus.textContent = 'Reading your resume…';
  setError('');
  try {
    const extracted = await readResume(picked);
    if (intent !== editIntent) return;
    if (extracted.text.length < 50) {
      resumeStatus.textContent = '';
      setError('We could not read enough text from your file.', null,
        () => pasteInstead(extracted.display || displayText));
      return;
    }
    if (extracted.text.length > window.MAX_RESUME_CHARS) {
      resumeStatus.textContent = '';
      setError('That resume is over 50,000 characters. Paste a shorter version.', null,
        () => pasteInstead(extracted.display.slice(0, window.MAX_RESUME_CHARS)));
      return;
    }
    text = extracted.text;
    displayText = extracted.display;
    originalFile = picked;
    fileName = picked.name;
    renderResume();
    saveDraft();
    const tool = window.getResumeMode();
    startTool(false);
    window.track('resume_uploaded', {
      tool, file_type: picked.name.split('.').pop().toLowerCase(), file_size_kb: Math.round(picked.size / 1024)
    });
    resumeStatus.textContent = '';
    select('[data-replace]').focus();
  } catch (error) {
    if (intent === editIntent) {
      resumeStatus.textContent = '';
      setError(error?.readerUnavailable
        ? 'The file reader did not load. Check your connection, or paste your resume text.'
        : 'We could not read that file. Try a text-based PDF or .docx.', null,
        () => pasteInstead(error.resumeText || displayText));
    }
  } finally {
    if (intent === editIntent) importing = false;
  }
}

select('[data-cv-swap]').addEventListener('click', openEditor);
select('[data-edit-text]').addEventListener('click', openEditor);
select('[data-save-text]').addEventListener('click', () => {
  if (saveText()) select('[data-edit-text]').focus();
});
select('[data-cancel-edit]').addEventListener('click', () => {
  setError('');
  setView(text ? 'preview' : 'upload');
  saveDraft();
  select(text ? '[data-edit-text]' : '[data-cv-swap]').focus();
});
for (const selector of ['[data-file-label]', '[data-replace]']) {
  select(selector).addEventListener('click', () => file.click());
}
file.addEventListener('change', () => {
  const picked = file.files[0];
  file.value = '';
  readFile(picked);
});
for (const target of [drop, preview]) {
  target.addEventListener('dragover', (event) => {
    event.preventDefault();
    target.classList.add('is-drag');
  });
  target.addEventListener('dragleave', () => target.classList.remove('is-drag'));
  target.addEventListener('drop', (event) => {
    event.preventDefault();
    target.classList.remove('is-drag');
    readFile(event.dataTransfer.files[0]);
  });
}

function applyMode() {
  const mode = window.getResumeMode();
  const cleanup = mode === 'cleanup';
  form.dataset.mode = mode;
  job.disabled = cleanup;
  postingTitle.textContent = cleanup ? "What we'll fix" : 'The job posting';
  select('[data-word-count]').style.visibility = cleanup ? 'hidden' : '';
  select('[data-lab="tailor"]').hidden = cleanup;
  select('[data-lab="cleanup"]').hidden = !cleanup;
  select('[data-note="cleanup"]').hidden = !cleanup;
  setError('');
}

for (const radio of form.querySelectorAll('[name="resumeMode"]')) {
  radio.addEventListener('change', () => {
    modeChosen = true;
    applyMode();
    startTool();
  });
}
job.addEventListener('input', () => {
  startTool();
  const output = select('[data-word-count]');
  output.textContent = wordCount(job.value);
  output.toggleAttribute('data-ready', job.value.replace(/https?:\/\/\S+/g, '').trim().length >= 50);
});
for (const input of [cv, job, email]) input.addEventListener('input', () => setError(''));

select('[data-builder-go]').addEventListener('click', async (event) => {
  event.preventDefault();
  if (busy || importing) return;
  if (!editor.hidden && !saveText()) return;
  if (!text) {
    setError('Add your resume to edit it in the Builder.', select('[data-cv-swap]'));
    return;
  }
  try {
    await window.ATSHandoff.putBuilder({
      resumeText: originalFile ? '' : text, file: originalFile, fileName: originalFile?.name || '', at: Date.now()
    });
    location.assign('/builder/#/import');
  } catch (_) {
    setError('The Builder couldn’t open this resume. Try again.');
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (importing) {
    setError('Still reading your resume. One moment, then try again.');
    return;
  }
  if (busy || window.promoChecking) return;
  if (!editor.hidden && !saveText()) return;
  if (!text) {
    setError('Upload your resume or paste its text.', select('[data-file-label]'), () => pasteInstead());
    // the posting is missing too: say both at once, each on its own box
    if (window.getResumeMode() === 'tailor' && !job.value.trim()) paneError(job.closest('.workspace-pane'), 'Paste the full job posting (at least 50 characters).', null, false);
    return;
  }
  const mode = window.getResumeMode();
  startTool();
  const posting = mode === 'cleanup' ? '' : job.value.trim();
  if (mode === 'tailor' && posting.replace(/https?:\/\/\S+/g, '').trim().length < 50) {
    setError(/https?:\/\//.test(posting)
      ? 'Paste the posting text itself, instead of its link.'
      : 'Paste the full job posting (at least 50 characters).', job);
    return;
  }
  if (posting.length > window.MAX_JOB_CHARS) {
    setError('That posting is over 20,000 characters. Paste the main part.', job);
    return;
  }
  setError('');
  // JOB_AD_ASK: a posting in the resume box (or the same text in both) is asked about before anything is sent or paid.
  const jobAd = await askAboutJobAd({ resume: text, job: posting });
  if (jobAd === 'swap') {
    const resumeBox = text;
    editIntent++;
    originalFile = null;
    fileName = '';
    text = posting;
    displayText = posting;
    renderResume();
    job.value = resumeBox;
    job.dispatchEvent(new Event('input'));
    resumeStatus.textContent = 'Swapped. Check both boxes, then continue.';
    saveDraft();
    return;
  }
  if (jobAd === 'job') {
    job.value = '';
    job.dispatchEvent(new Event('input'));
    saveDraft();
    job.focus();
    return;
  }
  if (jobAd === 'upload') {
    const ad = text;
    editIntent++;
    originalFile = null;
    fileName = '';
    text = '';
    displayText = '';
    cv.value = '';
    source.hidden = true;
    setView('upload');
    if (!job.disabled && !job.value.trim()) {
      job.value = ad;
      job.dispatchEvent(new Event('input'));
    }
    saveDraft();
    select('[data-file-label]').focus();
    return;
  }
  if (jobAd === 'cancel') return;
  const code = window.getPromoCode();
  const wantsCover = cover.checked;
  if (!window.ATSEmail.validateForRun(email, { code, cover: wantsCover })) return;
  // OFFLINE: the order goes through another page load; say so here instead of leaving the workspace for the browser's offline page
  if (navigator.onLine === false) {
    setError('You are offline. Reconnect, then press the button again.');
    return;
  }
  const address = email.value;
  const inputMethod = fileName ? 'upload' : 'paste';
  const data = {
    source: 'workspace', workspace: true, mode, promo: code, job: posting, resumeText: text,
    email: address, cover: wantsCover, pages: pages.value, fileName, at: Date.now()
  };
  saveDraft();
  busy = true;
  button.disabled = true;
  let progress;
  let leaving = false;
  const warnLeaving = (event) => { event.preventDefault(); event.returnValue = ''; };
  // a button that stays off while the page leaves is released after 20 s in case the browser stayed
  const releaseLater = () => setTimeout(() => { busy = false; button.disabled = false; }, 20000);
  try {
    // a code or a Pro plan runs here (an empty email is fine for them); everyone else pays on the checkout page
    if (!code) await window.planAnswer?.();
    if (!code && !window.isProUnderCap()) {
      if (window.ATSSell?.pick?.() === 'pro') {
        leaving = true;
        releaseLater();
        await window.ATSSell.startPro();
        return;
      }
      window.ATSSell?.carry?.();
      await window.ATSHandoff.putTailor(data);
      location.assign('/tailor.html#from-home');
      leaving = true;
      releaseLater();
      return;
    }
    const body = buildTailorBody({
      resume: text, job: posting, cover: wantsCover, pages: pages.value, email: address, promo: code
    });
    progress = showWorkspaceProgress(body, true, { file: originalFile });
    window.addEventListener('beforeunload', warnLeaving);
    const result = await requestTailoring(body);
    window.removeEventListener('beforeunload', warnLeaving);
    if (result?.payment_url) {
      progress.close();
      if (!confirmCheckoutPrice(body)) {
        setError(CHECKOUT_CANCELED);
        return;
      }
      leaving = true;
      releaseLater();
      goToCheckout(result.payment_url, body, inputMethod);
    } else if (result?.resume_text) {
      progress.done(result);
    } else {
      progress.fail(form, result || {}, window.tailorErrorAllowsPaste(result?.error) ? () => pasteInstead() : null);
    }
  } catch (error) {
    if (progress) progress.fail(form, error);
    else setError(error);
  } finally {
    window.removeEventListener('beforeunload', warnLeaving);
    if (!leaving) {
      busy = false;
      button.disabled = false;
    }
  }
});

window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    pages.value = advice.choice.get(pages.value) || pages.value;
    lengthNote.show();
    button.disabled = false;
    busy = false;
  }
});
const query = new URLSearchParams(location.search);
// ONE_DRAFT: Stripe's back link always opens this page, also for people who ordered on /tailor.html. Their draft there is the
// newer one, so it opens here: resume, posting, email, mode, letter and code (the length comes from PAGE_CHOICE below).
function newestDraft() {
  const mine = session.get(draftKey);
  const other = session.get('atshack:tailor:checkout-draft');
  const pasted = other?.inputTab === 'paste';
  const resume = other && ((pasted ? other.resumeText : other.uploadText) || other.uploadText || other.resumeText);
  if (!resume?.trim() || mine && (mine.at || 0) >= (other.at || 0)) return mine;
  return {
    text: resume, displayText: resume, fileName: pasted ? '' : other.fileName || '', editing: false,
    job: other.job || '', email: other.email || '', mode: other.mode, cover: !!other.cover, pages: other.pages,
    promo: other.promo || '', promoOpen: !!other.promoOpen
  };
}
const saved = newestDraft();
if ((saved?.mode || query.get('mode')) === 'cleanup') {
  select('[name="resumeMode"][value="cleanup"]').checked = true;
  window.applyModeUI();
  applyMode();
}
if (saved) {
  text = saved.text;
  displayText = saved.displayText;
  fileName = saved.fileName;
  if (text) renderResume();
  if (saved.editing) {
    setView('edit');
    cv.value = saved.editorText;
    recoveringAsPaste = !!saved.recoveringAsPaste;
  }
  job.value = saved.job;
  job.dispatchEvent(new Event('input'));
  email.value = saved.email;
  cover.checked = saved.cover;
  window.refreshPriceLabel();
}
// PAGE_CHOICE: the last length the person picked wins over any older draft
pages.value = advice.choice.get(saved?.pages) || '1';
pages.addEventListener('change', () => {
  advice.choice.set(pages.value);
  lengthNote.show();
});
lengthNote.now();
const code = saved ? saved.promo : query.get('promo');
if (saved?.promoOpen || code) {
  promoWrap.hidden = false;
  promoToggle.setAttribute('aria-expanded', 'true');
  promo.value = !code || code === '1' ? '' : code;
  promo.dispatchEvent(new Event('input', { bubbles: true }));
}
form.addEventListener('input', saveDraft);
form.addEventListener('change', saveDraft);
promoToggle.addEventListener('click', saveDraft);
document.addEventListener('atshack:promo', saveDraft);
document.addEventListener('resumego:auth-ready', saveDraft);
restoreWorkspaceResult();
window.addEventListener('atshack:tailor-left', (event) => setError(event.detail?.email
  ? 'Your request is still running. Your files will be emailed when it finishes. Check your email before you send it again.'
  : 'Your request is still running. Keep this page open: your resume will show here when it finishes.'));
window.addEventListener('atshack:tailor-finished', () => setError(''));
// RELOAD_MID_RUN: after the draft is back, say a run may still be going (set last so no restore step clears it)
const lastRun = pendingRunNote();
if (lastRun) setError(lastRun);

// The Builder and the grader bring a resume; the posting check (assets/posting-match.js) brings a posting and maybe a resume.
function chooseIncoming(checked, graded) {
  const dialog = document.createElement('dialog');
  dialog.className = 'handoff-choice';
  dialog.setAttribute('aria-labelledby', 'handoff-choice-title');
  dialog.setAttribute('aria-describedby', 'handoff-choice-description');
  dialog.innerHTML = `
    <h2 id="handoff-choice-title">${checked ? 'Use what you just checked?' : graded ? 'Use the resume you just graded?' : 'Use your Builder resume?'}</h2>
    <p id="handoff-choice-description">${checked ? 'You already have a draft on this page. Using the new one replaces it.' : 'You already have a resume on this page. Which one should we use?'}</p>
    <div class="handoff-choice-actions">
      <button type="button" class="btn btn--out" value="keep" autofocus>Keep what's here</button>
      <button type="button" class="btn btn--main" value="builder">${checked ? 'Use what I checked' : graded ? 'Use the graded resume' : 'Use my Builder resume'}</button>
    </div>`;
  for (const button of dialog.querySelectorAll('button')) {
    button.addEventListener('click', () => dialog.close(button.value));
  }
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(dialog.returnValue === 'builder');
    }, { once: true });
    dialog.showModal();
  });
}

// 12-21 Builder -> Tailor: the Builder's Download dialog ("Tailor it") stores this resume's text in the browser-only handoff store
// (IndexedDB atshack-handoff / latest, nothing is sent anywhere). Taken ONCE here; older than 30 minutes is ignored by the store.
(async () => {
  let incoming = null;
  try { incoming = await window.ATSHandoff?.take(); } catch (_) { return; }
  if (!incoming) return;
  const fileOnly = incoming.file && !incoming.resumeText;
  const value = typeof incoming.resumeText === 'string' ? incoming.resumeText.trim() : '';
  if (value.length > window.MAX_RESUME_CHARS) {
    setError('That resume is over 50,000 characters. Paste a shorter version.', cv);
    return;
  }
  const posting = incoming.source === 'tools' && typeof incoming.job === 'string' ? incoming.job.trim() : '';
  if (!value && !fileOnly && !posting) return;
  const graded = incoming.source === 'grader';

  const normalize = (resume) => resume?.trim().replace(/\s+/g, ' ') || '';
  const incomingText = normalize(value);
  const hasDifferentResume = [text, displayText, editor.hidden ? '' : cv.value]
    .map(normalize).some((resume) => resume && (incomingText || fileOnly) && resume !== incomingText);
  const hasDifferentPosting = posting && normalize(job.value) && normalize(job.value) !== normalize(posting);
  let returnFocus;
  if (hasDifferentResume || hasDifferentPosting) {
    returnFocus = document.activeElement === document.body
      ? (!editor.hidden ? cv : select(preview.hidden ? '[data-cv-swap]' : '[data-edit-text]'))
      : document.activeElement;
    if (!await chooseIncoming(!!posting, graded)) {
      returnFocus.focus({ preventScroll: true });
      return;
    }
  }

  if (graded || incoming.source === 'builder') window._checkoutSource = incoming.source;
  if (incoming.mode !== 'cleanup' || graded) {
    select(`[name="resumeMode"][value="${incoming.mode === 'cleanup' ? 'cleanup' : 'tailor'}"]`).checked = true;
    window.applyModeUI();
    applyMode();
  }
  if (fileOnly) {
    returnFocus?.focus({ preventScroll: true });
    readFile(incoming.file).catch(() => {});
    return;
  }
  if (posting) {
    job.value = posting;
    job.dispatchEvent(new Event('input', { bubbles: true }));
    if (!value) {
      saveDraft();
      select(text ? '#userEmail' : '[data-cv-swap]').focus({ preventScroll: true });
      return;
    }
  }
  editIntent++;
  importing = false;
  recoveringAsPaste = false;
  resumeStatus.textContent = '';
  originalFile = (posting || graded) && incoming.file || null;
  fileName = originalFile?.name || '';
  text = value;
  displayText = value;
  renderResume();
  saveDraft();
  if (posting) {
    email.focus({ preventScroll: true });
    return;
  }
  const focusTarget = returnFocus?.getClientRects().length
    ? returnFocus : (job.disabled ? select('[data-edit-text]') : job);
  focusTarget.focus({ preventScroll: true });
})();
