// Runs the real unpacked extension in Chromium. The popup is opened through the toolbar action itself, so activeTab works as it does for a person.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const https = require('https');
const os = require('os');
const path = require('path');
const { boards, sites } = require('./fixtures.cjs');
// the built files, so a test sees what a person gets. BUILT=folder tests another build (another name)
const SRC = process.env.BUILT || path.join(__dirname, '../../extension-build/unpacked');
if (!process.env.BUILT) execFileSync(process.platform === 'win32' ? 'py' : 'python3', [path.join(__dirname, '../build.py'), '--quiet'], { stdio: ['ignore', 'ignore', 'inherit'] });
const SITE = path.join(__dirname, '../..');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', png: 'image/png', json: 'application/json' };

// A local copy of the site under its real address. A new tab's first request does not pass Playwright's routes, so the browser itself is
// pointed here and has no other way out: every other name fails to resolve.
function serveSite(kit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=www.atshack.com', '-keyout', dir + '/k', '-out', dir + '/c'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(dir + '/k'), cert: fs.readFileSync(dir + '/c') }, async (request, response) => {
    if (kit.siteDown) return request.socket.destroy();
    const url = new URL(request.url, 'https://www.atshack.com');
    let file = path.join(SITE, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith('/')) { file += 'index.html'; await sleep(kit.siteDelay); }
    if (request.method !== 'GET' || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
    kit.served++;
    response.writeHead(200, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' }).end(fs.readFileSync(file));
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function start({ headless = true, live = false, src = SRC, scheme = 'light', scale = 1, reduced = false, size = [1280, 800], profile = '' } = {}) {
  const kit = { outside: [], orders: [], served: 0, siteDelay: 0, siteDown: false, pages: { ...boards, ...sites } };
  const server = await serveSite(kit);
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium', headless, timeout: 20000, viewport: headless ? { width: size[0], height: size[1] } : null, colorScheme: scheme, deviceScaleFactor: headless ? scale : undefined,
    reducedMotion: reduced ? 'reduce' : 'no-preference', ...(live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {}),
    args: [`--disable-extensions-except=${src}`, `--load-extension=${src}`, '--enable-unsafe-extension-debugging', `--window-size=${size[0]},${size[1]}`, '--window-position=0,0',
      ...(live ? [] : ['--no-proxy-server', '--ignore-certificate-errors', `--host-resolver-rules=MAP www.atshack.com:443 127.0.0.1:${server.address().port}, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1`]),
      ...(scheme === 'dark' ? ['--force-dark-mode'] : [])]
  });
  kit.context = context;
  kit.stop = async () => { await context.close(); server.closeAllConnections(); server.close(); };
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.protocol === 'chrome-extension:') return route.continue();
    if (url.hostname === 'www.atshack.com') return live ? route.abort() : route.continue();   // goes to the local copy below
    const html = kit.pages[url.href] || kit.pages[url.origin + url.pathname];
    if (html) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    if (live) return route.continue();   // a job site needs its own requests to show the job
    if (route.request().method() === 'POST') { if (!url.pathname.endsWith('/health')) kit.orders.push(url.href); return route.fulfill({ contentType: 'application/json', body: '{"error":"mock"}' }); }
    kit.outside.push(url.href);
    return route.abort();
  });
  context.setDefaultTimeout(6000);
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  kit.id = worker.url().split('/')[2];
  kit.worker = () => context.serviceWorkers().find((each) => each.url().includes(kit.id)) || worker;
  const cdp = await context.browser().newBrowserCDPSession();
  kit.cdp = cdp;
  const targets = async () => (await cdp.send('Target.getTargets', { filter: [{}] })).targetInfos;

  kit.open = async (url) => { const page = await context.newPage(); await page.goto(url, { waitUntil: live ? 'load' : 'domcontentloaded', timeout: 30000 }); await page.bringToFront(); await sleep(200); return page; };
  // popups are not Playwright pages, so this talks to them directly
  kit.attach = async (targetId) => {
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false });
    let last = 0;
    const waiting = {};
    const hear = (message) => { if (message.sessionId !== sessionId) return; const body = JSON.parse(message.message); waiting[body.id]?.(body); };
    cdp.on('Target.receivedMessageFromTarget', hear);
    const call = (method, params = {}) => Promise.race([new Promise((done) => { const id = ++last; waiting[id] = done; cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(() => done({ gone: true })); }), sleep(5000).then(() => ({ gone: true }))]);
    const run = async (expression, userGesture = false) => { const answer = await call('Runtime.evaluate', { expression, userGesture, awaitPromise: true, returnByValue: true }); if (answer.result?.exceptionDetails) throw new Error(JSON.stringify(answer.result.exceptionDetails.exception?.description)); return answer.result?.result?.value; };
    const popup = {
      call, run,
      state: () => run(`(()=>{const v=document.getElementById('main')?.dataset.view;const t=(id)=>document.getElementById(id).textContent;const f=(id)=>document.getElementById(id).value;return {view:v,title:v==='edit'?f('in-title'):t('title'),company:v==='edit'?f('in-company'):t('who'),text:v==='edit'?f('in-text'):t('lines'),count:t('count'),why:t('why'),fail:document.getElementById('fail').hidden?'':t('fail'),none:t('none-text'),live:t('live'),site:document.getElementById('site').hidden?'':t('site-name')}})()`),
      until: async (view, ms = 5000) => { const end = Date.now() + ms; let state; do { state = await popup.state().catch(() => null); if (state && [].concat(view).includes(state.view)) return state; await sleep(40); } while (Date.now() < end); return state; },
      click: (id) => run(`document.getElementById('${id}').click()`, true),
      type: (id, value) => run(`(()=>{const e=document.getElementById('${id}');e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}))})()`),
      shot: async (file, zoom = 2) => { const height = await run('document.documentElement.scrollHeight'); const { result } = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 376, height, scale: zoom } }); if (!result) throw new Error('no picture'); fs.writeFileSync(file, Buffer.from(result.data, 'base64')); return height; },
      close: () => cdp.send('Target.closeTarget', { targetId }).catch(() => {})
    };
    return popup;
  };
  kit.findPopup = async (ms = 4000) => { const end = Date.now() + ms; do { const hit = (await targets()).find((each) => each.type === 'page' && each.url.includes('/popup/popup.html')); if (hit) return kit.attach(hit.targetId); await sleep(30); } while (Date.now() < end); return null; };
  kit.popup = async (page) => {
    for (const old of (await targets()).filter((each) => each.type === 'page' && each.url.includes('/popup/popup.html'))) await cdp.send('Target.closeTarget', { targetId: old.targetId }).catch(() => {});
    await page.bringToFront();
    // the action belongs to a tab, and the page's tab is found by its address
    const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
    await cdp.send('Extensions.triggerAction', { id: kit.id, targetId: targetInfos.find((each) => each.url === page.url()).targetId });
    return kit.findPopup();
  };
  // a reload, which is what an update does to pages that are already open (Chrome wants developer mode for an unpacked one)
  kit.update = async () => {
    const page = await context.newPage();
    await page.goto('chrome://extensions');
    await page.evaluate(async (id) => { await chrome.developerPrivate.updateProfileConfiguration({ inDeveloperMode: true }); await chrome.developerPrivate.reload(id, { failQuietly: true }); }, kit.id);
    await sleep(1500);
    await page.close();
  };
  kit.tailorPages = () => context.pages().filter((page) => page.url().startsWith('https://www.atshack.com/tailor/'));
  kit.waitTailor = async (count = 1, ms = 6000) => { const end = Date.now() + ms; while (kit.tailorPages().length < count && Date.now() < end) await sleep(50); return kit.tailorPages(); };
  kit.stored = () => kit.worker().evaluate(async () => ({ session: await chrome.storage.session.get(null), local: await chrome.storage.local.get(null) }));
  return kit;
}

function report(name) {
  let bad = 0, good = 0;
  return {
    ok(pass, label, detail) { pass ? good++ : bad++; if (!pass || process.env.LOUD) console.log(pass ? '  ok  ' : '  FAIL', label, pass ? '' : JSON.stringify(detail)?.slice(0, 700) ?? ''); },
    end() { console.log(`${name}: ${good} passed, ${bad} failed`); process.exitCode = bad ? 1 : 0; }
  };
}
module.exports = { start, report, sleep, SRC };
