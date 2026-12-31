import { siteFor } from '../shared/sites.js';
import { compose, excerpt, MIN, wordCount } from '../shared/posting.js';
import { trim } from '../shared/trim.js';

const $ = (id) => document.getElementById(id);
const main = $('main');
const params = new URLSearchParams(location.search);
let tab = null;
let job = null;        // the posting that will be sent
let view = 'checking';
let frameUrl = '';
let sending = false;

const fields = { title: $('in-title'), company: $('in-company'), text: $('in-text') };
const WHY = {
  short: 'This posting looks short. Check it, or paste the full text.',
  title: 'We could not find the job title. Add it if you can.',
  unsure: 'We are not sure we read this page right. Check it before you go on.',
  selected: 'This is the text you selected on the page. Check it before you go on.',
  other: 'This may not be the job you are looking at. Check it before you go on.',
  edit: 'Change anything you like. The page itself stays the same.',
  paste: 'Copy the posting from the page and paste it here.'
};

function show(next, spoken) {
  performance.mark(next);
  if (view !== next || spoken) $('live').textContent = spoken || '';
  view = next;
  main.dataset.view = next;
}

function fail(message = '') {
  $('fail').textContent = message;
  $('fail').hidden = !message;
}

function showFound(found) {
  job = found;
  $('title').textContent = found.title;
  $('who').replaceChildren(found.company);
  if (found.place) {
    const place = document.createElement('span');
    place.textContent = (found.company ? ' \u00b7 ' : '') + found.place;
    $('who').append(place);
  }
  $('who').hidden = !found.company && !found.place;
  const lines = document.createElement('span');
  lines.textContent = excerpt(found);
  $('lines').replaceChildren(lines);
  const { count, unit } = wordCount(found.text);
  $('count').textContent = compose(found).cut ? 'Very long, so we bring the first part' : count.toLocaleString('en-US') + ' ' + unit;
  show('found', `Job found: ${found.title}${found.company ? ' at ' + found.company : ''}`);
}

function showEdit(values, why) {
  fields.title.value = values?.title || '';
  fields.company.value = values?.company || '';
  fields.text.value = values?.text || '';
  job = values ? { ...values } : { place: '' };
  const title = why === 'edit' ? 'Edit the posting' : why === 'paste' ? 'Paste the posting' : 'Is this the right job?';
  $('edit-title').textContent = title;
  $('why').textContent = WHY[why] || WHY.unsure;
  fail();
  show('edit', title + ' ' + $('why').textContent);
}

// ---- reading the page ----
const rank = { found: 2, check: 1, none: 0 };
const readIn = (target) => chrome.scripting.executeScript({ target: { tabId: tab.id, ...target }, files: ['page/reader.js', 'page/read-now.js'], injectImmediately: true });
async function look() {
  const result = await readPage();
  return result.text && result.why !== 'selected' ? { ...result, text: trim(result).text } : result;
}

// The page itself first. Its frames (ads, videos) are only read when the page has no sure answer, and a slow one is not waited for.
async function readPage() {
  let frames;
  try {
    frames = await readIn({});
  } catch (_) {
    return { state: 'none', closed: true };
  }
  if (frames[0]?.result?.state === 'found') return frames[0].result;
  const slow = new Promise((done) => setTimeout(done, 600, null));
  frames = await Promise.race([readIn({ allFrames: true }).catch(() => null), slow]) || frames;
  const top = frames.find((frame) => frame.frameId === 0)?.result;
  const all = frames.map((frame) => frame.result).filter(Boolean);
  const best = all.sort((a, b) => rank[b.state] - rank[a.state] || (b.text?.length || 0) - (a.text?.length || 0))[0] || { state: 'none' };
  if (best.state !== 'none' && best !== top && !best.company && top?.company) best.company = top.company;
  return best.state === 'found' ? best : { ...best, frame: top?.frame || best.frame || '' };
}

const sameJob = (a, b) => !!a && !!b && a.state === b.state && a.title === b.title && a.company === b.company && a.text === b.text;
let last = null;
function render(result) {
  if (sameJob(last, result) && view !== 'checking') return;
  last = result;
  if (result.state === 'found') return showFound(result);
  if (result.frame) {
    frameUrl = result.frame;
    return show('framed', 'This posting needs its own tab');
  }
  if (result.state === 'check') return showEdit(result, result.why);
  if (result.closed) $('none-text').textContent = 'We could not read this page. If it was still loading, click the {{NAME}} icon again. You can also paste the posting.';
  show('none', 'No job found on this page');
}

// Many job sites change the job without loading a page, so keep looking while the popup is open and nothing has been typed.
async function watch() {
  const started = performance.now();
  let before = null;
  let since = started;
  while (['checking', 'found', 'none'].includes(view) && !sending) {
    const result = await look();
    if (!['checking', 'found', 'none'].includes(view) || sending) return;
    const age = performance.now() - started;
    const loading = (await chrome.tabs.get(tab.id).catch(() => null))?.status === 'loading';
    if (!sameJob(before, result)) since = performance.now();
    before = result;
    const steady = performance.now() - since;
    // while the page is still building, only a sure answer is worth showing. A page can wait on one ad forever, so an answer that stays
    // the same is shown too.
    if (result.state === 'found' || result.closed || age > (loading ? 6000 : 700) || (loading && steady > (result.state === 'check' ? 1500 : 2500)) || (!loading && result.state === 'none' && view === 'checking' && age > 120)) render(result);
    await new Promise((done) => setTimeout(done, age < 3000 ? 250 : 1000));
  }
}

// ---- sending ----
$('go').addEventListener('click', async () => {
  if (sending) return;
  fail();
  if (view === 'edit') {
    job = { ...job, title: fields.title.value.trim(), company: fields.company.value.trim(), text: fields.text.value.trim() };
    if (job.text.length < MIN) {
      fail('Paste the full posting first.');
      fields.text.focus();
      return;
    }
  } else {
    // the page may show another job by now
    const now = await look();
    if (now.state === 'found' && !sameJob(now, last)) {
      last = now;
      showFound(now);
      fail('The job on the page changed. Check it, then press the button again.');
      return;
    }
  }
  if (!navigator.onLine) {
    fail('You are offline. Connect, then press the button again.');
    return;
  }
  sending = true;
  $('go').setAttribute('aria-disabled', 'true');
  try {
    const { title, company } = job;
    const answer = await chrome.runtime.sendMessage({ type: 'send', from: tab?.id, job: { title, company, text: compose(job).full } });
    if (!answer?.ok) throw new Error(answer?.error);
    show('sent', 'Posting sent');
    $('site').hidden = $('mine').hidden = true;
  } catch (_) {
    fail('That did not work. Try once more.');
    sending = false;
  }
  $('go').removeAttribute('aria-disabled');
});

$('edit').addEventListener('click', () => { showEdit(job, 'edit'); fields.text.focus(); fields.text.setSelectionRange(0, 0); fields.text.scrollTop = 0; });
for (const id of ['paste', 'paste-2']) $(id).addEventListener('click', () => { showEdit(null, 'paste'); fields.text.focus(); });
$('frame').addEventListener('click', () => chrome.tabs.create({ url: frameUrl, index: tab.index + 1, windowId: tab.windowId }));
for (const field of Object.values(fields)) field.addEventListener('input', () => fail());

// ---- the on-page button, on the few sites that have one ----
async function setUpSwitch() {
  const site = siteFor(tab?.url);
  if (!site) return;
  const button = $('site-switch');
  const paint = (on) => {
    button.setAttribute('aria-checked', String(on));
    $('site-name').textContent = `Show a button on ${site.domain}`;
    $('site-why').textContent = on ? 'It shows on job pages there.' : 'It shows on job pages. Chrome asks you first.';
  };
  paint(await chrome.permissions.contains({ origins: [site.origin] }));
  $('site').hidden = false;
  button.addEventListener('click', async () => {
    const on = button.getAttribute('aria-checked') === 'true';
    const request = on ? chrome.permissions.remove({ origins: [site.origin] }) : chrome.permissions.request({ origins: [site.origin] });
    const done = await request.catch(() => false);
    paint(done ? !on : on);
  });
}

// ---- the saved resume: off until the person says yes, here or on the Tailor page ----
async function setUpResume() {
  if (tab?.incognito) return;
  const paint = async (removed) => {
    const { remember, resume } = await chrome.storage.local.get(['remember', 'resume']);
    $('mine-switch').hidden = !!resume;
    $('mine-remove').hidden = !resume;
    $('mine-switch').setAttribute('aria-checked', String(remember === true));
    $('mine-name').textContent = resume ? resume.name || 'Your resume is saved' : 'Remember my resume';
    $('mine-why').textContent = resume ? `Saved on this device only, ${new Date(resume.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}.`
      : removed ? 'Your resume was removed from this device.'
        : remember ? 'On. Add it once on the Tailor page. It stays on this device.' : 'Off. Turn it on and you add it only once.';
    $('sent-why').textContent = resume ? 'Your resume is there too.' : 'Add your resume there.';
    if (removed) $('live').textContent = 'Your resume was removed from this device.';
  };
  await paint();
  $('mine').hidden = false;
  $('mine-switch').addEventListener('click', async () => {
    await chrome.storage.local.set({ remember: $('mine-switch').getAttribute('aria-checked') !== 'true' });
    paint();
  });
  $('mine-remove').addEventListener('click', async () => {
    await chrome.storage.local.remove(['remember', 'resume']);
    await paint(true);
    $('mine-switch').focus();
  });
}

const wanted = Number(params.get('tab'));
tab = wanted ? await chrome.tabs.get(wanted).catch(() => null) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
if (tab) {
  watch();
  setUpSwitch();
  setUpResume();
} else {
  render({ state: 'none', closed: true });
}
