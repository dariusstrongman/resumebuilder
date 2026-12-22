// JOB_AD_ASK (12-22): before any order is sent, ask once when the resume box looks like a job posting (or both boxes hold the same text).
// Detector: window.looksLikeJobPosting from /assets/job-ad-detect.js (a plain script, also run by node in the tests).
// Answer: 'ok' (nothing to ask or already confirmed), 'continue', 'upload', 'swap', 'job' (clear the posting box) or 'cancel' (Escape: nothing is sent).
const KEY = 'atshack:job-ad-ok';
const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
const same = (a, b) => { const x = norm(a), y = norm(b); return x.length >= 40 && x === y; };

function fingerprint(text) {
  let h = 5381;
  const value = norm(text);
  for (let i = 0; i < value.length; i++) h = ((h * 33) ^ value.charCodeAt(i)) >>> 0;
  return value.length + ':' + h;
}
function confirmed(text) {
  try { return sessionStorage.getItem(KEY) === fingerprint(text); } catch (_) { return false; }
}
function remember(text) {
  try { sessionStorage.setItem(KEY, fingerprint(text)); } catch (_) {}
}

// A box that holds dated jobs and contact details reads like a resume (used only to offer "Swap them").
function readsLikeResume(text) {
  const l = String(text || '').toLowerCase();
  const dated = (l.match(/\b(?:19|20)\d\d\s*(?:-|–|—|to|until)\s*(?:(?:19|20)\d\d|present|current|now)\b/g) || []).length;
  const contact = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/.test(l) || /\+?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/.test(l);
  return dated >= 2 || (dated >= 1 && contact);
}

export function needsJobAdAsk(resume, job) {
  const posting = typeof window.looksLikeJobPosting === 'function' && window.looksLikeJobPosting(resume);
  const twin = same(resume, job);
  if (!posting && !twin) return null;
  return { posting, twin, swapped: posting && !twin && readsLikeResume(job) };
}

const css = `
.job-ad-ask{position:fixed;inset:0;width:min(640px,calc(100% - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:clamp(20px,4vw,28px);overflow:auto;overscroll-behavior:contain;border:1px solid var(--line-2,#D5DCE7);border-radius:var(--r-lg,16px);background:var(--card,#fff);color:var(--ink,#141A2C);box-shadow:var(--shadow-card,0 12px 32px -18px rgba(11,31,58,.22));font-family:var(--f-text,Figtree,system-ui,sans-serif)}
.job-ad-ask::backdrop{background:rgba(11,31,58,.5)}
.job-ad-ask h2{margin:0;text-wrap:balance;color:var(--field,#0B1F3A);font:600 var(--fs-h2,26px)/1.1 var(--f-disp,Newsreader,Georgia,serif)}
.job-ad-ask p{margin:8px 0 24px;color:var(--ink-2,#4A546B);font-size:16px;line-height:1.45;text-wrap:balance}
.job-ad-ask__actions{display:flex;align-items:center;gap:12px}
.job-ad-ask__actions button{white-space:nowrap}
.job-ad-ask__actions button{min-height:48px;padding:0 18px;border-radius:12px;font:700 16px/1 var(--f-text,Figtree,system-ui,sans-serif);cursor:pointer;border:2px solid var(--ink,#141A2C);background:transparent;color:var(--ink,#141A2C)}
.job-ad-ask__actions button:hover{background:var(--tint,#EEF1F8)}
.job-ad-ask__actions .job-ad-ask__main{background:var(--act,#FFB547);border-color:var(--act,#FFB547);color:var(--act-ink,#0B1F3A)}
.job-ad-ask__actions .job-ad-ask__main:hover{background:var(--act,#FFB547);filter:brightness(.97)}
.job-ad-ask__actions button[value="continue"]{padding:0 8px;border-color:transparent;background:none;color:var(--field,#0B1F3A);font-size:15px;text-decoration:underline;text-underline-offset:3px}
.job-ad-ask__actions button[value="continue"]:hover{background:none;text-decoration-thickness:2px}
.job-ad-ask__actions button:focus-visible{outline:3px solid var(--focus,#FFB547);outline-offset:2px}
@media (max-width:480px){.job-ad-ask__actions{display:grid;grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.job-ad-ask *{animation:none!important;transition:none!important}}`;

function ask(why) {
  if (!document.getElementById('job-ad-ask-css')) {
    const style = document.createElement('style');
    style.id = 'job-ad-ask-css';
    style.textContent = css;
    document.head.append(style);
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'job-ad-ask';
  dialog.setAttribute('aria-labelledby', 'job-ad-ask-title');
  dialog.setAttribute('aria-describedby', 'job-ad-ask-text');
  const title = why.twin ? 'Both boxes hold the same text.'
    : why.swapped ? 'Your resume and the job posting look swapped.' : 'This looks like a job posting, not your resume.';
  const body = why.twin
    ? 'We tailor the resume box to the posting box, so the same text in both gives you nothing useful.'
    : why.swapped ? 'We\u2019ll put each one in the right box.' : 'We write your new resume from this box, so it needs to be your resume.';
  dialog.innerHTML = `<h2 id="job-ad-ask-title"></h2><p id="job-ad-ask-text"></p><div class="job-ad-ask__actions"></div>`;
  dialog.querySelector('h2').textContent = title;
  dialog.querySelector('p').textContent = body;
  const actions = dialog.querySelector('.job-ad-ask__actions');
  // the first button is the main one; the last is a quiet text link
  const buttons = [['upload', 'Upload my resume']];
  if (why.swapped) buttons.unshift(['swap', 'Swap them']);
  if (why.twin && !why.posting) buttons.unshift(['job', 'Fix the job posting']);
  buttons.push(['continue', 'It\u2019s my resume, continue']);
  for (const [index, [value, label]] of buttons.entries()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = value;
    button.textContent = label;
    if (index === 0) {
      button.className = 'job-ad-ask__main';
      button.autofocus = true;
    }
    button.addEventListener('click', () => dialog.close(value));
    actions.append(button);
  }
  const opener = document.activeElement;
  document.body.append(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => {
      dialog.remove();
      opener?.focus?.({ preventScroll: true });
      resolve(dialog.returnValue || 'cancel');
    }, { once: true });
    dialog.showModal();
    dialog.querySelector('[autofocus]')?.focus({ preventScroll: true });
  });
}

// before() runs just before the question shows (a page puts its button back to idle); after() runs when the customer continues.
export async function askAboutJobAd({ resume, job, before, after }) {
  if (confirmed(resume)) return 'ok';
  const why = needsJobAdAsk(resume, job);
  if (!why) return 'ok';
  before?.();
  let answer;
  try {
    answer = await ask(why);
  } catch (_) {   // an older browser without dialogs: the question is a courtesy, never a block
    document.querySelector('dialog.job-ad-ask')?.remove();
    after?.();
    return 'ok';
  }
  if (answer === 'continue') {
    remember(resume);
    after?.();
  }
  return answer;
}

// The older /tailor.html form (paste box #resumeText, tabs, #jobText): act on the customer's answer.
export function applyOnTailorPage(answer, resume, job, form) {
  const jobBox = document.getElementById('jobText');
  const note = (message) => window.showTailorError?.(form, message);
  if (answer === 'swap') {
    window.useTailorPaste(job);
    jobBox.value = resume;
    jobBox.dispatchEvent(new Event('input', { bubbles: true }));
    note('Swapped. Check both boxes, then continue.');
    return;
  }
  if (answer === 'job') {
    jobBox.value = '';
    jobBox.dispatchEvent(new Event('input', { bubbles: true }));
    jobBox.focus();
    return;
  }
  if (answer === 'upload') {
    document.querySelector('.is-carried [data-carried-edit]')?.click();
    if (!norm(job) || same(resume, job)) { jobBox.value = resume; jobBox.dispatchEvent(new Event('input', { bubbles: true })); }
    window.switchResumeTab('upload');
    document.getElementById('uploadZone')?.focus();
  }
}
