import { mayAutopilot, SITES } from './sites.js';
const READY = SITES.some(mayAutopilot);
const $ = (id) => document.getElementById(id);
const ASK = ['ask', 'Ask me every time'], NO = ['decline', 'Prefer not to say'], YES_NO = [['yes', 'Yes'], ['no', 'No']];
const FACTS = [
  ['authorized', 'Are you allowed to work in the United States now?', YES_NO],
  ['anyEmployer', 'For any employer, or only for your present one?', [['any', 'For any employer'], ['one', 'Only for my present employer']]],
  ['sponsor', 'Will you need a company to sponsor you, now or later?', YES_NO],
  ['texts', 'May employers text you about your application?', YES_NO],
  ['referred', 'Does someone refer you to the jobs Autopilot picks?', [['no', 'No']]],
  ['gender', 'Gender', [NO, ['Male', 'Male'], ['Female', 'Female']]],
  ['hispanic', 'Are you Hispanic or Latino?', [NO, ...YES_NO]],
  ['race', 'Race', [NO]],
  ['veteran', 'Protected veteran', [NO]],
  ['disability', 'Disability', [NO]],
  // the rest of what questions.js can answer from one choice. Private ones (record, orientation and so on) are not asked here yet: where they are kept has to be decided first
  ...['age', 'start', 'hours', 'driver', 'transport', 'relocate', 'travel', 'background', 'drugtest', 'lift', 'stand', 'noncompete', 'clearance', 'contactBoss']
    .map((id) => applyQuestionData.SETTINGS.find((each) => each.id === id)).map(({ id, ask, options }) => [id, ask, Object.entries(options)])
];
const load = async () => (await chrome.storage.local.get('auto')).auto || { on: false };
let auto = await load();
const { gate = {} } = await chrome.storage.local.get('gate');
const say = (text) => { $('live').textContent = text; };
// the worker writes it down, so a running job is never written over
const change = async (more) => { await chrome.runtime.sendMessage({ type: 'auto.set', ...more }); auto = await load(); paint(); };
function paint() {
  $('on').setAttribute('aria-checked', String(!!auto.on));
  $('on-why').textContent = auto.on ? 'On. We send only the jobs you approve and start.' : 'Off. You send every application yourself.';
  $('stop').hidden = !/^(running|paused)$/.test(auto.run?.state);
}
paint();
$('not-yet').hidden = READY;
for (const id of ['on', 'daily-on']) $(id).disabled = !READY;
$('on').addEventListener('click', async () => { const on = !auto.on; if (!on) await chrome.runtime.sendMessage({ type: 'auto.halt' }); await change({ on }); say(on ? 'Autopilot is on' : 'Autopilot is off'); });
$('stop').addEventListener('click', async () => { await chrome.runtime.sendMessage({ type: 'auto.halt' }); auto = await load(); paint(); say('Stopped'); });
for (const [name, ask, options] of FACTS) {
  const select = Object.assign(document.createElement('select'), { id: 'fact-' + name });
  for (const [value, text] of [ASK, ...options]) select.append(new Option(text, value));
  select.value = auto.facts?.[name] || 'ask';
  select.addEventListener('change', () => change({ facts: { [name]: select.value } }));
  const label = document.createElement('label');
  label.append(ask, select);
  $('facts').append(label);
}
$('limit').value = gate.limit || 10;
$('limit').addEventListener('change', () => { $('limit').value = Math.min(25, Math.max(1, Math.round(+$('limit').value) || 10)); change({ limit: +$('limit').value }); });
$('skip').value = (gate.switches?.companies || []).join('\n');
$('skip').addEventListener('change', () => change({ skip: $('skip').value.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 200) }));
// ---- every day, on its own ----
const lines = (id) => $(id).value.split('\n').map((line) => line.trim()).filter(Boolean);
for (let hour = 6; hour < 22; hour++) $('when').append(new Option(`${hour % 12 || 12}:00 ${hour < 12 ? 'AM' : 'PM'}`, String(hour).padStart(2, '0') + ':00'));
const rules = auto.daily || {};
$('titles').value = (rules.titles || []).join('\n');
$('places').value = (rules.places || []).join('\n');
$('lowest').value = rules.lowest ?? 70;
$('when').value = rules.when || 'open';
const mode = () => document.querySelector('[name=mode]:checked').value;
document.querySelector(`[name=mode][value=${rules.mode === 'rules' ? 'rules' : 'ask'}]`).checked = true;
function paintDaily() {
  const daily = auto.daily || {}, on = !!(auto.on && daily.on), old = Date.now() - daily.approvedAt > 30 * 86400000, { summary } = daily;
  $('daily-now').textContent = !on ? 'Off.' : old ? 'Paused. It has been 30 days: please look at your rules and agree again.'
    : summary?.problem ? 'We could not get your jobs. Please sign in on {{SITE}}.' : summary ? `On. Last time: ${summary.sent} sent, ${summary.needs + summary.held + summary.unconfirmed} need you, ${summary.failed} failed.` : 'On. It has not run yet.';
  $('agree').textContent = mode() === 'rules' ? 'We fill in each application with your resume and your saved answers, and we send it to that employer in your name, without asking you again.' : 'We show you the list. When you press Send, we fill in each application with your resume and your saved answers, and send it to that employer in your name.';
  $('daily-on').textContent = on && !old ? 'Save. I agree' : mode() === 'rules' ? 'I agree. Send every day without asking' : 'I agree. Get my list ready every day';
  $('daily-off').hidden = !on;
  $('most').textContent = $('limit').value;
}
paintDaily();
$('limit').addEventListener('input', paintDaily);
for (const radio of document.querySelectorAll('[name=mode]')) radio.addEventListener('change', paintDaily);
const give = (on) => ({ on, mode: mode(), when: $('when').value, titles: lines('titles'), places: lines('places'), lowest: $('lowest').value, limit: $('limit').value });
$('daily-on').addEventListener('click', async () => {
  if (!lines('titles').length) { say('Add at least one job title first.'); $('daily-now').textContent = 'Add at least one job title first.'; return $('titles').focus(); }
  await change({ on: true, daily: give(true) });
  paintDaily(); say('Daily sending is on');
});
$('daily-off').addEventListener('click', async () => { await change({ daily: give(false) }); paintDaily(); say('Daily sending is off'); });
$('notify').addEventListener('click', async () => { const yes = await chrome.permissions.request({ permissions: ['notifications'] }).catch(() => false); $('notify').textContent = yes ? 'You get one message a day' : 'Not allowed. The number on our icon shows it too'; });
chrome.action.setBadgeText({ text: '' });   // the person has seen it
chrome.storage.onChanged.addListener((all) => { if (all.auto) { auto = all.auto.newValue || {}; paint(); paintDaily(); } });
