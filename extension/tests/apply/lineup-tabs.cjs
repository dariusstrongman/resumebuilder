// Does the job that is prepared ahead always open? Plain Chrome with the built extension and nothing attached to its tabs: Playwright holds every new
// tab for a moment, so with it nobody can tell its own delays from Chrome's.
//   xvfb-run -a -s "-screen 0 1280x900x24" node lineup-tabs.cjs [rounds, 10]
// The extension is copied and the copy may open the invented company's address without asking. Everything is served from this computer.
const fs = require('fs'), os = require('os'), path = require('path'), https = require('https'), { execFileSync, spawn } = require('child_process');
const { chromium } = require('playwright'), { robin } = require('./people.cjs');
const BUILT = process.env.BUILT || path.join(__dirname, '../../../extension-build/unpacked-apply'), rounds = +process.argv[2] || 10, sleep = (ms) => new Promise((done) => setTimeout(done, ms));
if (!process.env.BUILT) execFileSync(process.platform === 'win32' ? 'py' : 'python3', [path.join(__dirname, '../../build.py'), '--apply'], { stdio: ['ignore', 'ignore', 'inherit'] });
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apply-key.json')));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tabs-')), ext = dir + '/ext';
fs.cpSync(BUILT, ext, { recursive: true });
const manifest = JSON.parse(fs.readFileSync(ext + '/manifest.json')); manifest.host_permissions.push('https://job-boards.greenhouse.io/*'); manifest.optional_host_permissions = []; fs.writeFileSync(ext + '/manifest.json', JSON.stringify(manifest));
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=local', '-keyout', dir + '/k', '-out', dir + '/c'], { stdio: 'ignore' });
const FORM = '<!doctype html><meta charset="utf-8"><title>Apply</title><form id="application-form"><label for="first_name">First Name*</label><input id="first_name" required><label for="last_name">Last Name*</label><input id="last_name" required><label for="email">Email*</label><input id="email" type="email" required><label for="resume">Resume/CV*</label><input id="resume" type="file" required><label for="why">Why us?*</label><textarea id="why" required></textarea><button type="submit">Submit application</button></form>';
const hits = [];
const server = https.createServer({ key: fs.readFileSync(dir + '/k'), cert: fs.readFileSync(dir + '/c') }, (request, response) => { hits.push(request.headers.host + request.url); response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(/greenhouse/.test(request.headers.host) ? FORM : '<!doctype html><title>account</title>'); });
const get = (url, method = 'GET') => fetch(url, { method }).then((answer) => answer.json());
// one page of Chrome's own debugging port, spoken to directly
async function talk(url) {
  const { ws } = require('playwright-core/lib/utilsBundle'), socket = new ws(url); let n = 0; const open = new Map();
  await new Promise((done, fail) => { socket.on('open', done); socket.on('error', fail); });
  socket.on('message', (data) => { const said = JSON.parse(data); open.get(said.id)?.(said); open.delete(said.id); });
  return { run: (expression) => new Promise((done) => { open.set(++n, (said) => done(said.result?.result?.value ?? said.result?.exceptionDetails ?? said.error)); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); }), close: () => socket.close() };
}
(async () => {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const to = `127.0.0.1:${server.address().port}`, port = 9300 + Math.floor(Math.random() * 500);
  const chrome = spawn(chromium.executablePath(), [`--user-data-dir=${dir}/profile`, `--remote-debugging-port=${port}`, `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-first-run', '--no-default-browser-check', '--no-sandbox', '--ignore-certificate-errors', '--no-proxy-server', `--host-resolver-rules=MAP www.atshack.com:443 ${to}, MAP job-boards.greenhouse.io:443 ${to}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`, 'https://www.atshack.com/account'], { stdio: 'ignore' });
  const list = async () => get(`http://127.0.0.1:${port}/json`).catch(() => []);
  let dash, worker; for (let i = 0; i < 100 && !(dash && worker); i++) { await sleep(200); const all = await list(); dash = all.find((one) => one.type === 'page' && /account/.test(one.url)); worker = all.find((one) => one.type === 'service_worker' && one.url.includes(EXT)); }
  const page = await talk(dash.webSocketDebuggerUrl); let w = await talk(worker.webSocketDebuggerUrl);
  for (let i = 0; i < 50 && await w.run('typeof chrome') !== 'object'; i++) await sleep(200);   // the worker is still starting
  await w.run('chrome.storage.local.set({ lineupYes: 1 })');
  const ready = await w.run("Promise.all([chrome.storage.local.get('lineupYes'), chrome.permissions.contains({ origins: ['https://job-boards.greenhouse.io/*'] }), chrome.permissions.getAll()]).then((all) => JSON.stringify(all))");
  if (!/"lineupYes":1\},true/.test(ready)) { console.log('not set up', JSON.stringify(ready).slice(0, 600)); chrome.kill(); process.exit(2); }
  const ask = (message) => page.run(`new Promise((done) => chrome.runtime.sendMessage('${EXT}', ${JSON.stringify({ v: 1, ...message })}, (answer) => done(answer || String(chrome.runtime.lastError?.message))))`);
  let bad = 0; const times = [], again = [];
  for (let n = 0; n < rounds; n++) {
    const job = (i) => ({ id: `11111111-2222-4333-8444-${String(n * 10 + i).padStart(12, '0')}`, url: `https://job-boards.greenhouse.io/acme/jobs/${1000 + n * 10 + i}`, title: 'Cook', company: `Harbor ${n} ${i}`, resume: robin.resume, resumeText: robin.text, profile: robin.profile });
    const said = await ask({ type: 'lineup.start', applications: [job(1), job(2)] }), from = Date.now();
    let left; while (Date.now() - from < 30000 && left === undefined) { await sleep(100); const { jobs } = await ask({ type: 'lineup.status' }); if (jobs?.[1]?.left !== undefined) left = jobs[1].left; }
    const took = Date.now() - from, seen = hits.filter((hit) => hit.endsWith('/' + (1000 + n * 10 + 2))).length;
    times.push(took); again.push(seen); if (left === undefined) { bad++; console.log(`round ${n + 1}: the second job was not ready after 30 s`, JSON.stringify(said), 'opened', seen, JSON.stringify(await w.run('chrome.tabs.query({}).then((all) => all.map((tab) => [tab.active, tab.discarded, tab.status, tab.url || "no address"]))'))); }
    await ask({ type: 'lineup.stop' }); await w.run('chrome.windows.getAll({ populate: true }).then((all) => Promise.all(all.filter((one) => one.tabs.some((tab) => /greenhouse/.test(tab.url || "") || !tab.url)).map((one) => chrome.windows.remove(one.id))))'); await sleep(300);
  }
  times.sort((a, b) => a - b);
  console.log(`prepared ahead: ${rounds - bad} passed, ${bad} failed. Ready after ${times[Math.floor(rounds / 2)] / 1000} s (middle), ${times.at(-1) / 1000} s (slowest). Opened more than once: ${again.filter((each) => each > 1).length}`);
  chrome.kill(); server.close(); process.exit(bad ? 1 : 0);
})().catch((error) => { console.error(error); process.exit(1); });
