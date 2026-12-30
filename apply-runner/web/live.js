// The company's page in the person's own hands: a bot check, a code, an agreement. Pictures come in, taps and letters go out, nothing is kept here.
// The key for this one job stands behind the #, which a browser never sends to a server. It is taken out of the address at once.
const key = location.hash.slice(1), el = (id) => document.getElementById(id); history.replaceState(null, '', location.pathname);
const call = (method, path, body, signal) => fetch('live/' + path, { method, signal, headers: { Authorization: 'Ticket ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const ask = async (method, path, body) => { try { const reply = await call(method, path, body); return { status: reply.status, ...await reply.json() }; } catch (_) { return { status: 0 }; } };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
let size = null, over = false, heard = 0, stop = null, sending = Promise.resolve();
const wait = (words) => { el('wait').textContent = words; el('wait').hidden = !words; el('picture').hidden = !!words; };
const leave = () => { over = true; stop?.abort(); el('text').value = ''; parent.postMessage({ atshack: 'live', closed: true }, 'https://www.atshack.com'); wait('You can close this page.'); };
function show(said) {
  heard = Date.now();
  if (said.frame) { size = said; el('picture').src = 'data:image/jpeg;base64,' + said.frame; wait(''); }
  if (said.host) { el('where').textContent = said.host; el('note').textContent = said.secret ? 'A password box. We pass it on to this page and keep no copy.' : 'This is the company\'s own page.'; el('text').type = said.secret ? 'password' : 'text'; }
  if (said.end) { wait(said.say || 'We go on from here.'); setTimeout(() => open(true), 1500); }
}
async function open(again) {
  for (let i = 0; i < (again ? 5 : 20) && !over; i++) {
    const said = await ask('POST', 'open', { width: innerWidth, height: Math.max(420, el('screen').clientHeight) });
    if (said.ok) return stream();
    if (said.status === 401) return wait('This page has ended. Close it and open it again from your job list.');
    if (said.status === 409 && again) break;
    await sleep(1500);
  }
  if (!over) { if (again) leave(); else wait('The page is not open any more. Close this and look at your job list.'); }
}
async function stream() {
  stop = new AbortController(); let ended = false;
  try {
    const reply = await call('GET', 'stream', undefined, stop.signal), reader = reply.body.getReader(), text = new TextDecoder();
    for (let rest = ''; ;) { const { done, value } = await reader.read(); if (done) break; const lines = (rest + text.decode(value, { stream: true })).split('\n'); rest = lines.pop(); for (const line of lines) { const said = JSON.parse(line); ended ||= !!said.end; show(said); } }
  } catch (_) { /* no line. We try again */ }
  if (!over && !ended) { el('note').textContent = 'No connection. We try again.'; await sleep(1000); open(); }
}
// a phone that was locked comes back to a dead line that looks alive
setInterval(() => { if (!over && !document.hidden && heard && Date.now() - heard > 8000) { heard = Date.now(); stop?.abort(); } }, 1000);
const input = (what) => { sending = sending.then(async () => { const said = await ask('POST', 'input', what); if (said.host) show({ host: said.host, secret: said.secret }); }); return sending; };
const spot = (event) => { const box = el('picture').getBoundingClientRect(); return { x: (event.clientX - box.left) / box.width * size.width, y: (event.clientY - box.top) / box.height * size.height }; };
let from = null;
el('screen').addEventListener('pointerdown', (event) => { if (size) from = { last: event.clientY }; });
el('screen').addEventListener('pointermove', (event) => { if (from && Math.abs(event.clientY - from.last) > 40) { input({ kind: 'scroll', ...spot(event), dy: (from.last - event.clientY) * 1.5 }); from.last = event.clientY; from.moved = true; } });
addEventListener('pointerup', (event) => { if (from && !from.moved && event.target === el('picture')) input({ kind: 'tap', ...spot(event) }); from = null; });
el('screen').addEventListener('wheel', (event) => { if (size) input({ kind: 'scroll', ...spot(event), dy: event.deltaY }); }, { passive: true });
el('picture').draggable = false;
el('type').addEventListener('submit', (event) => { event.preventDefault(); const { value } = el('text'); el('text').value = ''; if (value) input({ kind: 'text', text: value }); });
for (const button of document.querySelectorAll('[data-key]')) button.addEventListener('click', () => input({ kind: 'key', key: button.dataset.key }));
el('close').addEventListener('click', leave);
el('done').addEventListener('click', async () => { el('done').disabled = true; const said = await Promise.race([ask('POST', 'done'), sleep(6000).then(() => ({ status: 0 }))]); el('done').disabled = false; if (said.ok || said.status === 409 || said.status === 401) leave(); else if (!said.status) el('note').textContent = 'No connection. Press it once more.'; else el('note').textContent = 'The page still waits for something. Look at it once more.'; });
open();
