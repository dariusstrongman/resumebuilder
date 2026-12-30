// The link carries its key behind the #, which a browser never sends to a server or writes into a log. Words from a company's page are only ever shown as text.
const key = location.hash.slice(1), el = (id) => document.getElementById(id);
const make = (tag, more = {}, ...inside) => { const one = Object.assign(document.createElement(tag), more); one.append(...inside.filter(Boolean)); return one; };
const call = (method, path, body) => fetch('/api/' + path, { method, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const ask = async (method, path, body) => { try { const reply = await call(method, path, body); return { status: reply.status, ...await reply.json() }; } catch (_) { return { status: 0 }; } };
const STATE = { sending: 'Sending', sent: 'Sent', 'confirm with employer': 'Confirm with employer', 'not confirmed': 'Not confirmed', 'needs you': 'Needs you', failed: 'Failed', waiting: 'In line', working: 'Getting ready' };
const DO = { signin: 'Open the page and sign in', code: 'Open the page and enter the code', captcha: 'Open the page and answer the check', sign: 'Open the page and finish it', employer: 'Open the page and enter the code', look: 'Open the page' };
let shown = '', watching = null;

function question(job, each, i) {
  const id = `${job.id}-${i}`, hint = each.aboutUs && make('p', { className: 'hint', textContent: 'A program fills in this form for you. Please answer truthfully.' });
  if (each.options.length && each.options.length <= 6) return make('fieldset', {}, make('legend', { textContent: each.ask }), ...each.options.map((option) => make('label', { className: 'pick' }, make('input', { type: 'radio', name: id, value: option, required: true }), make('span', { textContent: option }))), hint);
  const box = each.options.length ? make('select', { id, name: id, required: true }, make('option', { value: '', textContent: 'Choose' }), ...each.options.map((option) => make('option', { value: option, textContent: option })))
    : make(each.kind === 'long' ? 'textarea' : 'input', { id, name: id, required: true, ...(each.max ? { maxLength: each.max } : {}), ...(each.kind === 'long' ? { rows: 5 } : { type: 'text' }) });
  return make('div', {}, make('label', { htmlFor: id, textContent: each.ask }), box, hint);
}
function card(job) {
  const yours = job.wait || job.state === 'confirm with employer' && job.live, one = make('article', { className: yours ? 'yours' : '' }, make('p', { className: 'state', textContent: STATE[job.state] || job.state }), make('h2', { textContent: job.title }), make('p', { className: 'under', textContent: `${job.company}, on ${job.site}` }));
  if (job.why) one.append(make('p', { className: 'why', textContent: job.why }));
  if (job.wait === 'answer') {
    const form = make('form', {}, make('p', { className: 'from', textContent: `${job.company} asks:` }), ...job.asks.map((each, i) => question(job, each, i)), make('button', { textContent: 'Save and go on' }));
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const data = new FormData(form), button = form.querySelector('button');
      button.disabled = true;
      const said = await ask('POST', `jobs/${job.id}/answers`, { answers: Object.fromEntries(job.asks.map((each, i) => [each.ask, data.get(`${job.id}-${i}`)])) });
      if (!said.ok) { button.disabled = false; button.textContent = 'That did not work. Try again'; } else { shown = ''; load(); }
    });
    one.append(form);
  } else if (yours) one.append(make('button', { textContent: DO[job.code] || 'Open the page', onclick: () => watch(job) }));
  return one;
}
async function load() {
  const said = await ask('GET', 'jobs');
  if (said.status === 401) return el('list').replaceChildren(make('p', { textContent: 'This link has ended. Open a new one from your account.' }));
  if (!said.jobs) return;
  checks([...said.jobs].reverse());   // the one that waits longest first
  const now = JSON.stringify(said.jobs);
  if (now === shown || el('list').contains(document.activeElement) && document.activeElement.matches('input,textarea,select')) return said.jobs;   // never under their fingers
  shown = now;
  const others = said.jobs.filter((job) => job.wait !== 'check').sort((a, b) => !!b.wait - !!a.wait);
  el('list').replaceChildren(...others.map(card), ...(said.jobs.length ? [] : [make('p', { textContent: 'Nothing here yet.' })]));
  return said.jobs;
}

// ---- the live view ----
async function watch(job) {
  const me = watching = { job };
  el('live').hidden = false; el('picture').hidden = true; el('wait').hidden = false; el('wait').textContent = 'Opening the page. This takes a few seconds.';
  el('where').textContent = job.company; el('note').textContent = '';
  for (let i = 0; i < 60 && watching === me; i++) {
    const said = await ask('POST', `jobs/${job.id}/live/open`, { width: innerWidth, height: Math.max(420, el('screen').clientHeight) });
    if (said.ok && !said.opening) return stream(me);
    const now = (await load())?.find((each) => each.id === job.id);
    if (now && !now.wait && !/^(working|waiting|sending)$/.test(now.state)) break;
    await new Promise((done) => setTimeout(done, 1500));
  }
  if (watching === me) el('wait').textContent = 'The page is not open any more. Close this and look at the list.';
}
async function stream(me) {
  me.stop = new AbortController();
  try {
    const reply = await fetch(`/api/jobs/${me.job.id}/live`, { headers: { Authorization: 'Bearer ' + key }, signal: me.stop.signal }), reader = reply.body.getReader(), text = new TextDecoder();
    for (let rest = ''; ;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + text.decode(value, { stream: true })).split('\n');
      rest = lines.pop();
      for (const line of lines) show(me, JSON.parse(line));
    }
  } catch (_) { /* closed */ }
  if (watching !== me) return;
  // one more step on the same page, such as a second sign-in screen: it opens again by itself
  el('wait').hidden = false; el('picture').hidden = true; el('wait').textContent = me.said || 'We go on from here.';
  for (let i = 0; i < 5 && watching === me; i++) { await new Promise((done) => setTimeout(done, 1500)); const now = (await load())?.find((each) => each.id === me.job.id); if (now?.live && now.wait) return watch(now); if (now && !/^(working|waiting)$/.test(now.state)) break; }
  if (watching === me) close();
}
function show(me, said) {
  if (watching !== me) return;
  if (said.frame) { me.size = said; el('picture').src = 'data:image/jpeg;base64,' + said.frame; el('picture').hidden = false; el('wait').hidden = true; }
  if (said.host) where(said);
  if (said.end) me.said = said.say;
}
function where({ host, secret }) {
  el('where').textContent = host;   // the real address of the page, not a name the page gave itself
  el('note').textContent = secret ? 'A password box. We pass it on to this page and keep no copy.' : 'This is the company\'s own page.';
  el('text').type = secret ? 'password' : 'text';
}
const input = async (what) => { if (!watching?.size) return; const said = await ask('POST', `jobs/${watching.job.id}/live/input`, what); if (said.host) where(said); };
let from = null;
el('screen').addEventListener('pointerdown', (event) => { from = { y: event.clientY, last: event.clientY }; });
el('screen').addEventListener('pointermove', (event) => { if (from && Math.abs(event.clientY - from.last) > 40) { input({ kind: 'scroll', ...spot(event), dy: (from.last - event.clientY) * 1.5 }); from.last = event.clientY; from.moved = true; } });
addEventListener('pointerup', (event) => { if (from && !from.moved && event.target === el('picture')) input({ kind: 'tap', ...spot(event) }); from = null; });
el('screen').addEventListener('wheel', (event) => input({ kind: 'scroll', ...spot(event), dy: event.deltaY }), { passive: true });
const spot = (event) => { const box = el('picture').getBoundingClientRect(); return { x: (event.clientX - box.left) / box.width * watching.size.width, y: (event.clientY - box.top) / box.height * watching.size.height }; };
el('picture').draggable = false;
el('type').addEventListener('submit', (event) => { event.preventDefault(); const { value } = el('text'); el('text').value = ''; if (value) input({ kind: 'text', text: value }); });
for (const button of document.querySelectorAll('[data-key]')) button.addEventListener('click', () => input({ kind: 'key', key: button.dataset.key }));
function close() { watching?.stop?.abort(); watching = null; el('live').hidden = true; el('picture').removeAttribute('src'); el('text').value = ''; shown = ''; load(); }
el('close').addEventListener('click', close);
el('done').addEventListener('click', async () => { if (watching) { const said = await ask('POST', `jobs/${watching.job.id}/live/done`); if (said.ok) close(); else el('note').textContent = 'The page still waits for something. Look at it once more.'; } });
el('stop').addEventListener('click', async () => { if (confirm('Stop everything that is not sent yet?')) { await ask('POST', 'stop'); shown = ''; load(); } });
el('forget').addEventListener('click', async () => { if (confirm('Delete your applications, answers and files here? We then also forget what was sent, so the same job could be sent again.')) { await ask('DELETE', 'me'); shown = ''; load(); } });
addEventListener('load', load);
setInterval(() => { if (!document.hidden) load(); }, 3000);
