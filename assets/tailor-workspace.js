import { buildTailorBody, CHECKOUT_CANCELED, confirmCheckoutPrice, goToCheckout, pendingRunNote, requestTailoring } from './tailor-flow.js?v=1231read';
import { restoreWorkspaceResult, showWorkspaceProgress } from './tailor-progress.js?v=1231read';
import { readResume, resumeReader } from './tailor-resume-file.js?v=1231blocked';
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
const editButton = select('[data-edit-text]');
const source = select('[data-resume-source]');
const cover = select('#coverLetter');
const payBar = select('[data-pay-bar]');
const pages = select('#go-pages');
const promo = select('#promoCode');
const promoWrap = select('#promoInputWrap');
const promoToggle = select('#promoToggle');
const postingTitle = select('#go-job-title label');
const linkReader = window.ATSReadLink?.mount(job, { asks: 'Paste the full job posting, or its link.' });      // assets/read-link.js; null while it is off
if (linkReader) select('.posting-empty p:last-child').textContent = 'All of its text, or just its link.';
const draftKey = 'atshack:tailor:workspace-draft';
const session = window.ATSTailorSession;
const advice = window.ATSPageAdvice || {   // the file did not load: the form works without the advice
  choice: { get: (own) => own || null, set() {}, done() {} }, attach: () => ({ now() {}, soon() {}, show() {} })
};
const lengthNow = select('[data-length-now]'), lengthOther = select('[data-length-other]');
// 12-31, Darius: 1 page is the answer; 2 is a small way out, and only a long career sees it
let longCareer = false;
function drawLength() {
  const two = pages.value === '2';
  lengthNow.textContent = two ? 'Up to 2 pages' : '1 page, highly recommended';
  select('[data-length-why]').textContent = two ? 'Room for your older jobs. If it all fits on 1 page, we’ll keep it to 1.' : 'Your best work, up front.';
  lengthNow.closest('.go__one').classList.toggle('is-two', two);
  lengthOther.textContent = two ? 'Back to 1 page' : 'Need 2 pages?';
  lengthOther.hidden = !longCareer;
}
lengthOther.addEventListener('click', () => {
  pages.value = pages.value === '2' ? '1' : '2';
  pages.dispatchEvent(new Event('change', { bubbles: true }));
});
const lengthNote = advice.attach(select('[data-page-advice]'), {
  text: () => editor.hidden ? text : cv.value,
  pages: () => pages.value,
  choose: (value) => {
    pages.value = value;
    advice.choice.set(value);
    saveDraft();
  },
  focus: () => lengthOther.focus({ preventScroll: true }),
  // the choice is only there for a long career; everybody else gets 1 page
  long: (yes) => {
    if (yes !== longCareer) {
      longCareer = yes;
      pages.value = yes && advice.choice.get() || '1';
    }
    drawLength();
  }
});
let text = '';
let displayText = '';
let originalFile = null;
let fileName = '';
let accountText = '';   // the resume that came from their account, as it came: while it stands unchanged, a newer one from there takes its place without a question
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

// JOB_LINK (12-30): started from a saved job on the dashboard, the finished resume goes back onto that job. The link holds while the posting is still
// the one that came along (its first or last words are there); another posting in the box is another job.
let jobLink = null;
const flat = (value) => String(value || '').replace(/\s+/g, ' ').trim();
const linkedJob = () => { const now = flat(job.value); return jobLink && (now.startsWith(jobLink.start) || now.endsWith(jobLink.end)) ? jobLink.id : ''; };
// ALSO_USING (01-01): what they told us once that they have done ("I have done this", assets/did-this.js), where this posting asks for it and the resume does not show it.
// One quiet line, each with its remove. What stands there is what goes into the order, and a remove here is for this order only.
const also = select('[data-also]');
let things = null, using = [], left = { of: '', list: [] }, alsoTimer = 0, alsoTurn = 0;
const postingIs = () => flat(job.value).slice(0, 200);
async function findAlso() {
  const turn = ++alsoTurn;
  let found = [];
  try {
    things ??= await (window.ATSDidThis?.read() ?? []);
    if (things.length && window.getResumeMode() === 'tailor' && resumeThere() && postingLength() >= 50) {
      if (!window.ATSPosting) await new Promise((yes, no) => { const code = document.createElement('script'); code.src = '/assets/posting-match.js?v=1231read'; code.onload = yes; code.onerror = no; document.head.append(code); });
      found = window.ATSDidThis.asked(window.ATSPosting.check, job.value, things, editor.hidden ? text : cv.value);
    }
  } catch (_) {}      // nobody could say: nothing is shown and nothing is added
  if (turn !== alsoTurn) return;
  using = found.filter((thing) => left.of !== postingIs() || !left.list.includes(thing));
  const shown = using.join('\n');
  if (also.dataset.shows === shown) return;
  also.dataset.shows = shown;
  also.replaceChildren('Also using: ', ...using.map((thing) => {
    const item = document.createElement('span'), remove = document.createElement('button');
    remove.type = 'button';
    remove.setAttribute('aria-label', 'Leave out ' + thing);
    remove.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    remove.addEventListener('click', async () => {
      left = { of: postingIs(), list: (left.of === postingIs() ? left.list : []).concat(thing) };
      saveDraft();
      await findAlso();
      (also.querySelector('button') || editButton).focus({ preventScroll: true });
    });
    item.append(thing, remove);
    return item;
  }));
  also.hidden = !using.length;
}
const alsoSoon = () => { clearTimeout(alsoTimer); alsoTimer = setTimeout(findAlso, 250); };
const withAlso = (value) => (using.length ? window.ATSDidThis.put(value, using) : value);
function saveDraft() {
  lengthNote.soon();
  alsoSoon();
  if (document.querySelector('.handoff-choice[open]')) return;
  session.setDraft(draftKey, {
    text, displayText, fileName, accountText, editing: !editor.hidden, editorText: cv.value, recoveringAsPaste,
    job: job.value, email: email.value, mode: window.getResumeMode(),
    cover: cover.checked, pages: pages.value, promo: window.isOwnPack?.(promo.value) ? '' : promo.value, promoOpen: !promoWrap.hidden && !window.isOwnPack?.(promo.value), jobLink, left
  }, ['text', 'editorText', 'job', 'email', 'mode', 'cover', 'promo']);
  syncReady();
}

// ALWAYS_AN_ANSWER (12-30): a press on the button always shows something right at the button (need.js), and the page goes to the box that is missing.
const need = window.ATSNeed;
const resumeBox = select('#go-cv-box');
const postingBox = select('.posting-stage');
const postingLength = () => job.value.replace(/https?:\/\/\S+/g, '').trim().length;
const resumeThere = () => (editor.hidden ? text : cv.value).trim().length >= 50;
const covered = () => !!window.getPromoCode() || window.isProUnderCap();
function missing() {
  const list = [];
  if (!resumeThere()) list.push({ name: 'your resume', box: resumeBox, focus: editor.hidden ? select('[data-file-label]') : cv });
  if (window.getResumeMode() === 'tailor' && postingLength() < 50) list.push({ name: job.value.trim() ? 'the full job posting' : 'the job posting', box: postingBox, focus: job });
  if (!email.value.trim() && !covered()) list.push({ name: 'your email', box: email, focus: email });
  return list;
}
function sayMissing(list) {
  const names = list.map((item) => item.name);
  const words = 'Add ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' : '') + names.at(-1) + ' to continue';
  // the line and the outlines follow what is still missing, and go when nothing is
  need.say(button, words, { fields: list, filled: () => missing().length === 0 });
}
function pressError(words, fields = [], retry) {
  need.say(button, words, { fields, retry, filled: fields.length ? () => fields.every((item) => item.ok?.()) : undefined });
}
// the button says what it is doing while it works
function working(words) {
  if (words) button.dataset.work = words; else delete button.dataset.work;
  button.toggleAttribute('aria-busy', !!words);
  button.disabled = !!words;
}
// the 10-pack is sold with this order when the order is there, and on its own when it is not (sell.js writes the button)
function syncReady() {
  if (resumeThere()) window.ATSStep?.('resume');
  if (postingLength() >= 50) window.ATSStep?.('job');
  form.toggleAttribute('data-ready', resumeThere() && (window.getResumeMode() === 'cleanup' || postingLength() >= 50));
  need.check(button);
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
  const act = paste && (message.file || !pane.querySelector('[data-cv-swap]')?.getClientRects().length) ? () => { setError(''); paste(); } : undefined;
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
    let before = '';
    for (const line of lines) {
      if (/^[A-Z][A-Z &/]{3,45}$/.test(line.trim())) {
        const section = document.createElement('b');
        section.textContent = line;
        if (before.trim()) section.className = 'is-next';   // no empty line over it in the file: it gets its room here
        paper.append(section);
      } else {
        paper.append(document.createTextNode(line + '\n'));
      }
      before = line;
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
  // while they edit, Replace and Done stay at the top, where Edit text was
  tools.hidden = view === 'upload' || view === 'edit' && !text;
  editButton.textContent = view === 'edit' ? 'Done' : 'Edit text';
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
  if (!window.ATSReader) {
    resumeStatus.textContent = 'Reading your resume…';
    try { await resumeReader(); } catch {
      if (intent !== editIntent) return;
      resumeStatus.textContent = '';
      window.reportFile({ file: 'reader' }, picked, 'tailor');
      pasteInstead();      // nothing on this page can open a file now, so the box is there at once
      setError({ file: 'reader', title: 'We could not open your file.', line: 'Paste your resume text here instead.' }, cv);
      return;
    }
    if (intent !== editIntent) return;
    resumeStatus.textContent = '';
  }
  const problem = window.ATSReader.check(picked);
  if (problem) {
    window.ATSReader.report(problem, picked, 'tailor');
    setError(problem, null, () => pasteInstead());
    return;
  }
  importing = true;
  resumeStatus.textContent = 'Reading your resume…';
  setError('');
  try {
    const extracted = await readResume(picked);
    if (intent !== editIntent) return;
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
      const failed = window.ATSReader.known(error);
      window.ATSReader.report(failed, picked, 'tailor');
      setError(failed, null, () => pasteInstead(error.resumeText || displayText));
    }
  } finally {
    if (intent === editIntent) importing = false;
  }
}

select('[data-cv-swap]').addEventListener('click', openEditor);
editButton.addEventListener('click', () => {
  if (editor.hidden) openEditor();
  else if (saveText()) editButton.focus();
});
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

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;
  need.clear(button);
  const again = () => form.requestSubmit(button);
  const pick = window.ATSSell?.pick?.();
  // Pro and the 10-pack need no resume and no posting: they go straight on
  if (pick === 'pro' || (pick === 'pack' && !form.hasAttribute('data-ready'))) {
    if (pick === 'pack' && !window.ATSEmail.check(email.value).ok) {
      return pressError(email.value.trim() ? 'Check your email address' : 'Add your email to continue', [{ box: email, focus: email, ok: () => window.ATSEmail.check(email.value).ok }]);
    }
    saveDraft();
    busy = true;
    working(pick === 'pro' ? 'Starting Pro...' : 'Opening Stripe...');
    try {
      await (pick === 'pro' ? window.ATSPro.start(window.ATSSell.plan(), { email: email.value.trim(), back: 'tailor', source: 'checkout_choice' }) : window.ATSPro.pack({ email: email.value.trim(), source: 'checkout_choice' }));
    } catch (error) {
      const words = error?.message || 'Stripe did not open. Nothing was charged.';
      if (!error?.closed) pressError(words, [], window.ATSFriendlyError.retry(words) ? again : null);
    } finally {
      busy = false;
      working('');
    }
    return;
  }
  if (importing) return void need.say(button, 'Still reading your resume. One moment.', { tone: 'wait', filled: () => !importing });
  if (window.promoChecking) return void need.say(button, 'Checking your code. One moment.', { tone: 'wait', filled: () => !window.promoChecking });
  const lacks = missing();
  const linkSays = lacks.length === 1 && lacks[0].focus === job && linkReader?.words();      // only a link stands there: being read, or what to do instead
  if (linkSays) return pressError(linkSays, [{ box: postingBox, focus: job, ok: () => postingLength() >= 50 }]);
  if (lacks.length) return sayMissing(lacks);
  if (!editor.hidden && !saveText()) return;
  const mode = window.getResumeMode();
  startTool();
  const posting = mode === 'cleanup' ? '' : job.value.trim();
  if (posting.length > window.MAX_JOB_CHARS) {
    return pressError('That posting is over 20,000 characters. Paste the main part.', [{ box: postingBox, focus: job, ok: () => job.value.trim().length <= window.MAX_JOB_CHARS }]);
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
  let code = window.getPromoCode();
  const wantsCover = cover.checked;
  if (!window.ATSEmail.validateForRun(email, { code, cover: wantsCover })) {
    return pressError(email.value.trim() ? 'Check your email address' : 'Add your email to continue', [{ box: email, focus: email, ok: () => window.ATSEmail.check(email.value).ok }]);
  }
  // OFFLINE: the order goes through another page load; say so here instead of leaving the workspace for the browser's offline page
  if (navigator.onLine === false) {
    pressError('You are offline. Reconnect, then try again.', [], again);
    return;
  }
  clearTimeout(alsoTimer);
  await findAlso();      // the line is up to date with both boxes before anything is sent
  const address = email.value;
  const inputMethod = fileName ? 'upload' : 'paste';
  saveDraft();
  busy = true;
  working(code ? 'Starting...' : 'Opening Stripe...');
  let progress;
  let leaving = false;
  const warnLeaving = (event) => { event.preventDefault(); event.returnValue = ''; };
  // a button that stays off while the page leaves is released after 20 s in case the browser stayed
  const releaseLater = () => setTimeout(() => { busy = false; working(''); }, 20000);
  try {
    // a code or a Pro plan runs here (an empty email is fine for them); everyone else pays on the checkout page
    if (!code) { await window.planAnswer?.(); code = window.getPromoCode(); }   // their own 10-pack may have arrived while the plan was read
    if (!code && !window.isProUnderCap()) {
      // STRAIGHT_TO_STRIPE (12-30): one press, one page. The checkout is asked for here instead of on a second page of ours in between.
      const order = buildTailorBody({ resume: withAlso(text).slice(0, window.MAX_RESUME_CHARS), job: posting, cover: wantsCover, pages: pages.value, email: address, jobId: posting && linkedJob() });
      const slow = setTimeout(() => working('Still opening Stripe...'), 8000);
      const answer = await requestTailoring(order).finally(() => clearTimeout(slow));
      if (answer?.payment_url) {
        leaving = true;
        releaseLater();
        goToCheckout(answer.payment_url, order, inputMethod, window._checkoutSource || 'workspace');
      } else if (answer?.resume_text) {
        showWorkspaceProgress(order, false).done(answer);   // a plan covered it after all
      } else {
        pressError(plainFail(answer), [], canAgain(answer) ? again : null);
      }
      return;
    }
    const body = buildTailorBody({
      resume: withAlso(text), job: posting, cover: wantsCover, pages: pages.value, email: address, promo: code, jobId: posting && linkedJob()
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
    else pressError(plainFail(error), [], canAgain(error) ? again : null);
  } finally {
    window.removeEventListener('beforeunload', warnLeaving);
    if (!leaving) {
      busy = false;
      working('');
    }
  }
});

// one plain sentence for whatever went wrong before Stripe opened; nothing was charged in any of these cases
// pressing again is offered only where it can help (a code, a limit or a wrong file needs something else first)
const canAgain = (error) => (window.ATSFail?.read(error || {}, {})?.act || 'retry') === 'retry';
function plainFail(error) {
  const info = window.ATSFail?.read(error || {}, {});
  const words = info?.line || info?.title || '';
  return words && words.length < 170 ? words : 'Stripe did not open. Nothing was charged.';
}

window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    pages.value = advice.choice.get(pages.value) || pages.value;
    lengthNote.show();
    working('');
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
  accountText = saved.accountText || '';
  if (text) renderResume();
  // Left while editing: what they typed is kept and the resume stands there again, not the open text box.
  const typed = (saved.editorText || '').trim();
  if (saved.editing && text && typed.length >= 100 && typed.length <= window.MAX_RESUME_CHARS) {
    if (typed !== displayText.trim() || saved.recoveringAsPaste) {
      fileName = '';
      text = displayText = typed;
      renderResume();
    }
  } else if (saved.editing) {
    setView('edit');
    cv.value = saved.editorText;
    recoveringAsPaste = !!saved.recoveringAsPaste;
  }
  jobLink = saved.jobLink || null;
  left = saved.left || left;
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
alsoSoon();
// a code from the pack mail's button comes in the address after '#', is taken out of it at once (so-attrib.js), and wins over an older draft
const code = window.__atsCode || (saved ? saved.promo : query.get('promo'));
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

// The Builder, the grader and the dashboard bring a resume; the posting check (assets/posting-match.js) brings a posting and maybe a resume.
function chooseIncoming(checked, graded, saved, jobs) {
  const picked = checked && saved;   // a job they pressed Tailor on in the dashboard
  const dialog = document.createElement('dialog');
  dialog.className = 'handoff-choice';
  dialog.setAttribute('aria-labelledby', 'handoff-choice-title');
  dialog.setAttribute('aria-describedby', 'handoff-choice-description');
  dialog.innerHTML = `
    <h2 id="handoff-choice-title">${picked ? 'Use the job you just picked?' : checked ? 'Use what you just checked?' : graded ? 'Use the resume you just graded?' : saved ? 'Use your saved resume?' : 'Use your Builder resume?'}</h2>
    <p id="handoff-choice-description">${picked ? 'Another posting is still on this page.' : checked ? 'You already have a draft on this page. Using the new one replaces it.' : 'You already have a resume on this page. Which one should we use?'}</p>
    <div class="handoff-choice-actions">
      <button type="button" class="btn btn--out" value="keep"${picked ? '' : ' autofocus'}>Keep what's here</button>
      <button type="button" class="btn btn--main" value="builder"${picked ? ' autofocus' : ''}>${picked ? 'Use this job' : checked ? 'Use what I checked' : graded ? 'Use the graded resume' : saved ? 'Use my saved resume' : 'Use my Builder resume'}</button>
    </div>`;
  if (picked && jobs) {   // both jobs by name, so nobody pays for the wrong one
    const [now, before] = jobs.map((t) => flat(t.trim().split('\n')[0]).slice(0, 90)), lead = dialog.querySelector('p');
    lead.replaceChildren('You picked: ', Object.assign(document.createElement('b'), { textContent: now }), document.createElement('br'), 'On this page: ', Object.assign(document.createElement('b'), { textContent: before }));
  }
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

// The resume they keep in their account (assets/own-resume.js) is already here. Only into an empty box, or over the one that came from there before.
// What is typed or uploaded on this page is never written back to the account.
async function ownResume() {
  const free = () => (text ? text === accountText && editor.hidden : editor.hidden && !cv.value.trim()) && !importing;
  if (!free()) return;
  const at = editIntent, own = await window.ATSOwnResume?.read();
  if (at !== editIntent || !free() || !own && !(own === false && text) || own && own.text === text) return;
  if (!own) {   // deleted from the account since: it does not stay here either
    text = displayText = accountText = fileName = cv.value = '';
    select('[data-resume-paper]').replaceChildren();   // its words are not kept in the page out of sight
    source.hidden = true;
    select('[data-resume-count]').hidden = true;
    setView('upload');
    saveDraft();
    return;
  }
  text = displayText = accountText = own.text;
  originalFile = null;
  fileName = own.name;
  renderResume();
  resumeStatus.textContent = 'From your account. Replacing it here leaves the saved one as it is.';
  saveDraft();
}

// 12-21 Builder -> Tailor: the Builder's Download dialog ("Tailor it") stores this resume's text in the browser-only handoff store
// (IndexedDB atshack-handoff / latest, nothing is sent anywhere). Taken ONCE here; older than 30 minutes is ignored by the store.
(async () => {
  let incoming = null;
  try { incoming = await window.ATSHandoff?.take(); } catch (_) { return; }
  if (!incoming) return ownResume();
  const fileOnly = incoming.file && !incoming.resumeText;
  const value = typeof incoming.resumeText === 'string' ? incoming.resumeText.trim() : '';
  if (value.length > window.MAX_RESUME_CHARS) {
    setError('That resume is over 50,000 characters. Paste a shorter version.', cv);
    return;
  }
  const posting = (incoming.source === 'tools' || incoming.source === 'account') && typeof incoming.job === 'string' ? incoming.job.trim() : '';
  if (!value && !fileOnly && !posting) return;
  const graded = incoming.source === 'grader';

  const normalize = (resume) => resume?.trim().replace(/\s+/g, ' ') || '';
  const incomingText = normalize(value);
  const hasDifferentResume = (text && text === accountText && editor.hidden ? [] : [text, displayText, editor.hidden ? '' : cv.value])
    .map(normalize).some((resume) => resume && (incomingText || fileOnly) && resume !== incomingText);
  // a posting that came from the dashboard and was not changed by hand gives way to the job they just pressed, without a question
  let fromDash = ''; try { fromDash = sessionStorage.getItem('atshack:dash-posting') || ''; } catch (_) {}
  const untouched = incoming.source === 'account' && !!fromDash && normalize(job.value) === fromDash;
  const hasDifferentPosting = posting && normalize(job.value) && normalize(job.value) !== normalize(posting) && !untouched;
  let returnFocus;
  if (hasDifferentResume || hasDifferentPosting) {
    returnFocus = document.activeElement === document.body
      ? (!editor.hidden ? cv : select(preview.hidden ? '[data-cv-swap]' : '[data-edit-text]'))
      : document.activeElement;
    if (!await chooseIncoming(!!posting, graded, incoming.source === 'account', hasDifferentPosting && [posting, job.value])) {
      returnFocus.focus({ preventScroll: true });
      return ownResume();   // the resume of their account still comes, into an empty box only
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
    const at = flat(posting), id = incoming.source === 'account' && incoming.jobId;
    jobLink = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id || '') ? { id, start: at.slice(0, 60), end: at.slice(-60) } : null;
    job.value = posting;
    try { if (incoming.source === 'account') sessionStorage.setItem('atshack:dash-posting', normalize(posting)); } catch (_) {}
    job.dispatchEvent(new Event('input', { bubbles: true }));
    if (!value) {
      saveDraft();
      await ownResume();
      select(text ? '#userEmail' : '[data-cv-swap]').focus({ preventScroll: true });
      return;
    }
  }
  editIntent++;
  importing = false;
  recoveringAsPaste = false;
  resumeStatus.textContent = '';
  originalFile = (posting || graded) && incoming.file || null;
  fileName = originalFile?.name || incoming.own && incoming.resumeName || '';
  text = value;
  displayText = value;
  accountText = incoming.own ? value : '';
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

// BACK_FROM_PRO (12-30): paid for Pro in the middle of an order. Everything typed is back from the draft; the plan is confirmed here, as on the account page.
if (query.get('pro') === '1') {
  const paid = window.__atshackSid;
  history.replaceState(history.state, '', '/tailor/');
  if (paid) (async () => {
    need.say(button, 'Finishing your Pro plan...', { tone: 'wait' });
    try { localStorage.setItem('resumegoPendingUpgrade', paid); } catch (_) {}   // the account page finishes it if this page is closed
    let done = null;
    for (let attempt = 1; attempt <= 5 && !done?.ok; attempt++) {
      try {
        const response = await fetch('https://n8n.stromation.com/webhook/resume-tailor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'fulfill_subscription', session_id: paid }) });
        done = await response.json();
      } catch (_) {}
      if (!done?.ok) await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
    }
    if (!done?.ok) return void need.say(button, 'Your payment went through. Your plan shows on your account in a moment.', { tone: 'ok', stay: true });
    try { localStorage.removeItem('resumegoPendingUpgrade'); } catch (_) {}
    const yearly = done.plan === 'pro_yearly';
    window.ATSAnalytics?.trackPurchase(paid, 'pro', yearly ? 99 : 15, yearly ? 'resumego_pro_yearly' : 'resumego_pro_monthly', 'ATSHack Pro');
    for (let wait = 0; wait < 40 && !window.RESUMEGO_USER_ID; wait++) await new Promise((resolve) => setTimeout(resolve, 250));
    if (window.RESUMEGO_USER_ID) await window.updateProStatus(window.RESUMEGO_USER_ID);
    // said only when this browser really is on Pro: a phone can come back from Stripe signed out, or in another account
    if (!window.isProUnderCap()) {
      const line = need.say(button, 'Your Pro plan is active. Use it with the email you signed up with. ', { tone: 'ok', stay: true });
      const link = document.createElement('a');
      link.href = '/login.html?next=/tailor/';
      link.textContent = 'Sign in';
      link.style.color = 'inherit';
      return void line.append(link);
    }
    const lacks = missing();
    need.say(button, lacks.length ? 'You’re on Pro. Paste your first job.' : 'You’re on Pro. This one is included.', { tone: 'ok', filled: () => busy });
    if (lacks.length) lacks[lacks.length - 1].focus.focus({ preventScroll: false });
  })();
}
syncReady();
