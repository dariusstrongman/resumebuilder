import { buildTailorBody, confirmCheckoutPrice, goToCheckout, requestTailoring } from './tailor-flow.js';
import { showWorkspaceProgress } from './tailor-progress.js';
import { readResume } from './tailor-resume-file.js';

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
let text = '';
let displayText = '';
let originalFile = null;
let recoveringAsPaste = false;
let importing = false;
let busy = false;
let editIntent = 0;
let errorField;

function setError(message, field, paste) {
  errorField?.removeAttribute('aria-invalid');
  errorField = field;
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }
  window.showTailorError(form, message, paste);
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
  source.textContent = originalFile?.name || 'Pasted text';
  source.title = originalFile?.name || '';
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
  window.ATSAnalytics?.toolStart(window.getResumeMode());
  editIntent++;
  importing = false;
  recoveringAsPaste = false;
  resumeStatus.textContent = '';
  cv.value = displayText;
  setView('edit');
  cv.focus();
}

function pasteInstead(value = displayText) {
  setError('');
  openEditor();
  recoveringAsPaste = true;
  cv.value = value;
}

function saveText() {
  const value = cv.value.trim();
  if (value.length < 100 && !(originalFile && !recoveringAsPaste && value === displayText)) {
    setError('Paste your full resume (at least 100 characters).', cv);
    return false;
  }
  if (value.length > window.MAX_RESUME_CHARS) {
    setError('That resume is over 50,000 characters. Paste a shorter version.', cv);
    return false;
  }
  if (value !== displayText || recoveringAsPaste) {
    originalFile = null;
    text = value;
    displayText = value;
  }
  setError('');
  renderResume();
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
    text = extracted.text.slice(0, window.MAX_RESUME_CHARS);
    displayText = extracted.display.slice(0, window.MAX_RESUME_CHARS);
    originalFile = picked;
    renderResume();
    const tool = window.getResumeMode();
    window.ATSAnalytics?.toolStart(tool);
    window.track('resume_uploaded', {
      tool, file_type: picked.name.split('.').pop().toLowerCase(), file_size_kb: Math.round(picked.size / 1024)
    });
    resumeStatus.textContent = '';
    select('[data-replace]').focus();
  } catch (error) {
    if (intent === editIntent) {
      resumeStatus.textContent = '';
      setError('We could not read that file. Try a text-based PDF or .docx.', null,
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
  select('[data-word-count]').style.visibility = cleanup ? 'hidden' : '';
  select('[data-choice="cleanup"]').hidden = cleanup;
  select('[data-choice="tailor"]').hidden = !cleanup;
  select('[data-lab="tailor"]').hidden = cleanup;
  select('[data-lab="cleanup"]').hidden = !cleanup;
  select('[data-note="cleanup"]').hidden = !cleanup;
  setError('');
}

for (const radio of form.querySelectorAll('[name="resumeMode"]')) {
  radio.addEventListener('change', () => {
    applyMode();
    select('[data-choice="' + (radio.value === 'cleanup' ? 'tailor' : 'cleanup') + '"] input').focus({ preventScroll: true });
  });
}
job.addEventListener('input', () => {
  window.ATSAnalytics?.toolStart(window.getResumeMode());
  const words = job.value.trim().match(/\S+/g)?.length || 0;
  select('[data-word-count]').textContent = words.toLocaleString() + (words === 1 ? ' word' : ' words');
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

async function handoff(data) {
  try {
    await window.ATSHandoff.put(data);
  } catch (_) {
    sessionStorage.setItem('atshack-handoff', JSON.stringify(data));
  }
  location.assign(form.action + '#from-home');
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || importing || window.promoChecking) return;
  if (!editor.hidden && !saveText()) return;
  if (!text) {
    setError('Upload your resume or paste its text.', select('[data-cv-swap]'), () => pasteInstead());
    return;
  }
  const mode = window.getResumeMode();
  window.ATSAnalytics?.toolStart(mode);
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
  if (!window.ATSEmail.validateField(email)) return;
  const address = email.value;
  const promo = window.getPromoCode();
  const pages = select('#go-pages').value;
  const wantsCover = mode === 'tailor' && cover.checked;
  const inputMethod = originalFile ? 'upload' : 'paste';
  const data = {
    workspace: true, mode: mode, promo, job: posting, resumeText: text,
    email: address, cover: wantsCover, pages, inputMethod, at: Date.now()
  };
  busy = true;
  button.disabled = true;
  let progress;
  let leaving = false;
  try {
    if (!promo && !window.isProUnderCap()) {
      await handoff(data);
      leaving = true;
      return;
    }
    const body = buildTailorBody({
      resume: text, job: posting, cover: wantsCover, pages, email: address, promo
    });
    progress = showWorkspaceProgress(body);
    const result = await requestTailoring(body);
    if (result?.payment_url) {
      progress.close();
      if (!confirmCheckoutPrice(body)) return;
      goToCheckout(result.payment_url, body, inputMethod);
      leaving = true;
    } else if (result?.resume_text) {
      progress.done(result);
    } else {
      const message = window.errorText(result?.error, 'Could not tailor your resume. Please try again.');
      progress.fail(form, message, window.tailorErrorAllowsPaste(message) ? () => pasteInstead() : null);
    }
  } catch (_) {
    const message = 'Could not complete your request. Please try again.';
    if (progress) progress.fail(form, message);
    else setError(message);
  } finally {
    if (!leaving) {
      busy = false;
      button.disabled = false;
    }
  }
});

window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    button.disabled = false;
    busy = false;
  }
});
const query = new URLSearchParams(location.search);
if (query.get('mode') === 'cleanup') {
  select('[name="resumeMode"][value="cleanup"]').checked = true;
  applyMode();
}
const promo = query.get('promo');
if (promo) {
  if (select('#promoInputWrap').hidden) select('#promoToggle').click();
  if (promo !== '1') {
    select('#promoCode').value = promo;
    select('#promoCode').dispatchEvent(new Event('input', { bubbles: true }));
  }
}
