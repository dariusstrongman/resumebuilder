import { buildTailorBody, goToCheckout, requestTailoring } from './tailor-flow.js';
import { restoreWorkspaceResult, showWorkspaceProgress } from './tailor-progress.js';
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
const error = select('[data-go-err]');
const editor = select('[data-resume-edit]');
const preview = select('[data-resume-preview]');
const tools = select('[data-resume-tools]');
const source = select('[data-resume-source]');
const cover = select('#coverLetter');
const price = select('#btnPrice');
const pages = select('#go-pages');
const promo = select('#promoCode');
const promoWrap = select('#promoInputWrap');
const promoToggle = select('#promoToggle');
const draftKey = 'atshack:tailor:workspace-draft';
const session = window.ATSTailorSession;
let text = '';
let displayText = '';
let originalFile = null;
let fileName = '';
let importing = false;
let busy = false;
let editIntent = 0;

function saveDraft() {
  session.set(draftKey, {
    text, displayText, fileName, editing: !editor.hidden, editorText: cv.value,
    job: job.value, email: email.value, mode: window.getResumeMode(),
    cover: cover.checked, pages: pages.value, promo: promo.value, promoOpen: !promoWrap.hidden
  });
}

function setError(message, field) {
  form.querySelector('[aria-invalid=true]')?.removeAttribute('aria-invalid');
  error.textContent = message;
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.focus();
  }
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
  window.ATSAnalytics?.toolStart(window.getResumeMode());
  editIntent++;
  importing = false;
  resumeStatus.textContent = '';
  cv.value = displayText;
  setView('edit');
  saveDraft();
  cv.focus();
}

function saveText() {
  const value = cv.value.trim();
  if (value.length < 100 && !(fileName && value === displayText.trim())) {
    setError('Paste your full resume (at least 100 characters).', cv);
    return false;
  }
  if (value.length > window.MAX_RESUME_CHARS) {
    setError('That resume is over 50,000 characters. Paste a shorter version.', cv);
    return false;
  }
  if (value !== displayText.trim()) {
    originalFile = null;
    fileName = '';
    text = value;
    displayText = value;
  }
  setError('');
  renderResume();
  saveDraft();
  return true;
}

async function readFile(picked) {
  if (!picked || busy) return;
  const intent = ++editIntent;
  importing = false;
  if (!/\.(pdf|docx?)$/i.test(picked.name)) {
    resumeStatus.textContent = 'Choose a PDF or Word file, or paste your resume text.';
    return;
  }
  if (picked.size > 5 * 1024 * 1024) {
    resumeStatus.textContent = 'That file is over 5 MB. Choose a smaller file, or paste your resume text.';
    return;
  }
  if (/\.doc$/i.test(picked.name)) {
    resumeStatus.textContent = 'Save this Word file as .docx or PDF, or paste your resume text.';
    return;
  }
  importing = true;
  resumeStatus.textContent = 'Reading your resume…';
  setError('');
  try {
    const extracted = await readResume(picked);
    if (intent !== editIntent) return;
    if (extracted.text.length < 50) throw new Error('No readable text');
    text = extracted.text.slice(0, window.MAX_RESUME_CHARS);
    displayText = extracted.display.slice(0, window.MAX_RESUME_CHARS);
    originalFile = picked;
    fileName = picked.name;
    renderResume();
    saveDraft();
    const tool = window.getResumeMode();
    window.ATSAnalytics?.toolStart(tool);
    window.track('resume_uploaded', {
      tool, file_type: picked.name.split('.').pop().toLowerCase(), file_size_kb: Math.round(picked.size / 1024)
    });
    resumeStatus.textContent = '';
    select('[data-replace]').focus();
  } catch (_) {
    if (intent === editIntent) {
      resumeStatus.textContent = 'We couldn’t read that file. Try a text-based PDF or .docx, or paste your resume text.';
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
new MutationObserver(() => {
  const label = price.textContent.replace('$1.00', '$1').replace('FREE', 'Free');
  if (label !== price.textContent) price.textContent = label;
}).observe(price, { childList: true });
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

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy || importing) return;
  if (!editor.hidden && !saveText()) return;
  if (!text) {
    setError('Upload your resume or paste its text.', select('[data-cv-swap]'));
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
  if (!email.validity.valid) {
    setError('Enter a valid email address.', email);
    return;
  }
  const address = email.value.trim();
  const code = window.getPromoCode();
  const wantsCover = mode === 'tailor' && cover.checked;
  const inputMethod = fileName ? 'upload' : 'paste';
  const data = {
    source: 'workspace', workspace: true, mode, promo: code, job: posting, resumeText: text,
    email: address, cover: wantsCover, pages: pages.value, fileName, at: Date.now()
  };
  saveDraft();
  setError('');
  busy = true;
  button.disabled = true;
  let progress;
  let leaving = false;
  try {
    if (!address || (!code && !window.isProUnderCap())) {
      await window.ATSHandoff.putTailor(data);
      location.assign(form.action + '#from-home');
      leaving = true;
      return;
    }
    const body = buildTailorBody({
      resume: text, job: posting, cover: wantsCover, pages: pages.value, email: address, promo: code
    });
    progress = showWorkspaceProgress(body);
    const result = await requestTailoring(body);
    if (result?.payment_url) {
      progress.close();
      goToCheckout(result.payment_url, body, inputMethod);
      leaving = true;
    } else if (result?.resume_text) {
      progress.done(result);
    } else {
      progress.close();
      setError(window.errorText(result?.error, 'Could not tailor your resume. Please try again.'));
    }
  } catch (_) {
    progress?.close();
    setError('Could not complete your request. Please try again.');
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
const saved = session.get(draftKey);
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
  }
  job.value = saved.job;
  job.dispatchEvent(new Event('input'));
  email.value = saved.email;
  cover.checked = saved.cover;
  pages.value = saved.pages;
  window.refreshPriceLabel();
}
const code = saved ? saved.promo : query.get('promo');
if (saved?.promoOpen || code) {
  promoWrap.hidden = false;
  promoToggle.setAttribute('aria-expanded', 'true');
  promo.value = code === '1' ? '' : code;
  promo.dispatchEvent(new Event('input'));
}
form.addEventListener('input', saveDraft);
form.addEventListener('change', saveDraft);
promoToggle.addEventListener('click', saveDraft);
document.addEventListener('resumego:auth-ready', saveDraft);
restoreWorkspaceResult();
