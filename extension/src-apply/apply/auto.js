const $ = (id) => document.getElementById(id);
const ASK = ['ask', 'Ask me every time'], NO = ['decline', 'Prefer not to say'], YES_NO = [['yes', 'Yes'], ['no', 'No']];
const FACTS = [
  ['authorized', 'Are you allowed to work in the United States?', YES_NO],
  ['sponsor', 'Do you need a company to sponsor a visa, now or later?', YES_NO],
  ['gender', 'Gender', [NO, ['Male', 'Male'], ['Female', 'Female']]],
  ['hispanic', 'Are you Hispanic or Latino?', [NO, ...YES_NO]],
  ['race', 'Race', [NO]],
  ['veteran', 'Protected veteran', [NO]],
  ['disability', 'Disability', [NO]]
];
const load = async () => (await chrome.storage.local.get('auto')).auto || { on: false };
let auto = await load();
const { gate = {} } = await chrome.storage.local.get('gate');
const say = (text) => { $('live').textContent = text; };
// one change at a time, on top of what is on disk, so a running job is never written over
const change = async (more) => { auto = { ...(await load()), ...more }; await chrome.storage.local.set({ auto }); paint(); };
function paint() {
  $('on').setAttribute('aria-checked', String(!!auto.on));
  $('on-why').textContent = auto.on ? 'On. We send only the jobs you approve and start.' : 'Off. You send every application yourself.';
  $('stop').hidden = auto.run?.state !== 'running';
}
paint();
$('on').addEventListener('click', async () => { const on = !auto.on; if (!on) await chrome.runtime.sendMessage({ type: 'auto.halt' }); await change({ on }); say(on ? 'Autopilot is on' : 'Autopilot is off'); });
$('stop').addEventListener('click', async () => { await chrome.runtime.sendMessage({ type: 'auto.halt' }); auto = await load(); paint(); say('Stopped'); });
for (const [name, ask, options] of FACTS) {
  const select = Object.assign(document.createElement('select'), { id: 'fact-' + name });
  for (const [value, text] of [ASK, ...options]) select.append(new Option(text, value));
  select.value = auto.facts?.[name] || 'ask';
  select.addEventListener('change', () => change({ facts: { ...auto.facts, [name]: select.value }, factsAt: Date.now() }));
  const label = document.createElement('label');
  label.append(ask, select);
  $('facts').append(label);
}
$('limit').value = gate.limit || 10;
const saveGate = async (more) => { const { gate: old = {} } = await chrome.storage.local.get('gate'); await chrome.storage.local.set({ gate: { ...old, ...more } }); };
$('limit').addEventListener('change', () => { $('limit').value = Math.min(25, Math.max(1, Math.round(+$('limit').value) || 10)); saveGate({ limit: +$('limit').value }); });
$('skip').value = (gate.switches?.companies || []).join('\n');
$('skip').addEventListener('change', async () => { const { gate: old = {} } = await chrome.storage.local.get('gate'); saveGate({ switches: { ...old.switches, companies: $('skip').value.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 200) } }); });
chrome.storage.onChanged.addListener((all) => { if (all.auto) { auto = all.auto.newValue || {}; paint(); } });
