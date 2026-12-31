// Runs the page tests in WebKit instead of Chromium, without changing them:   xvfb-run -a node -r ./webkit.cjs score.cjs greenhouse
// It stands in for the part of Playwright those tests use, on top of WebKitGTK's own driver (apt install webkit2gtk-driver, openssl). Every address goes to a
// small proxy in this process that answers from page.route(), so nothing can reach a real site. Tests that load the extension itself need Chromium.
const { spawn, execFileSync } = require('child_process'), http = require('http'), tls = require('tls'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path'), Module = require('module');
const LIB = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', wait = (ms) => new Promise((done) => setTimeout(done, ms));
let cert;
function certificate() {
  if (cert) return cert;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wk-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', dir + '/k', '-out', dir + '/c'], { stdio: 'ignore' });
  cert = { key: fs.readFileSync(dir + '/k'), cert: fs.readFileSync(dir + '/c') }; fs.rmSync(dir, { recursive: true });
  return cert;
}
const freePort = () => new Promise((done) => { const server = net.createServer().listen(0, '127.0.0.1', () => { const { port } = server.address(); server.close(() => done(port)); }); });
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const AGENT = new http.Agent({ keepAlive: true, maxSockets: 4 });

// one driver, one window, one proxy. Used again for the next page
class Session {
  async start() {
    this.page = null; this.queue = Promise.resolve();
    this.server = http.createServer((ask, reply) => this.serve(ask, reply)); this.server.keepAliveTimeout = 1000;
    const context = tls.createSecureContext(certificate());
    this.server.on('connect', (ask, socket) => { socket.on('error', () => {}); socket.write('HTTP/1.1 200 OK\r\n\r\n'); const safe = new tls.TLSSocket(socket, { isServer: true, secureContext: context }); safe.on('error', () => {}); safe.host = ask.url.replace(/:443$/, ''); this.server.emit('connection', safe); });
    await new Promise((done) => this.server.listen(0, '127.0.0.1', done));
    const through = '127.0.0.1:' + this.server.address().port;
    for (let turn = 0; ; turn++) {
      this.port = await freePort();
      this.driver = spawn('WebKitWebDriver', ['--port=' + this.port], { stdio: 'ignore', env: { ...process.env, WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1' } });
      try {
        for (let i = 0; i < 100; i++) { if (await this.raw('GET', '/status').catch(() => null)) break; await wait(50); }
        const made = await this.raw('POST', '/session', { capabilities: { alwaysMatch: { acceptInsecureCerts: true, 'webkitgtk:browserOptions': { binary: LIB, args: ['--automation', '--proxy=http://' + through, '--ignore-tls-errors'] } } } });
        this.at = '/session/' + made.sessionId; break;
      } catch (error) { this.driver.kill(); if (turn > 2) throw error; }
    }
    await this.raw('POST', this.at + '/timeouts', { script: 180000, pageLoad: 30000 });
    return this;
  }
  raw(method, at, body) {
    return new Promise((done, fail) => {
      const text = method === 'POST' ? JSON.stringify(body || {}) : '';
      const ask = http.request({ agent: AGENT, host: '127.0.0.1', port: this.port, method, path: at, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text) } }, (reply) => {
        const parts = []; reply.on('data', (part) => parts.push(part)); reply.on('end', () => { let value; try { ({ value } = JSON.parse(Buffer.concat(parts))); } catch (error) { return fail(error); } value?.error ? fail(new Error(`${value.error}: ${value.message}`)) : done(value ?? {}); });
      });
      ask.on('error', fail); ask.end(text);
    });
  }
  // one command after the other: the driver has only one place to be
  call(method, at, body) { const next = this.queue.then(() => this.raw(method, this.at + at, body)); this.queue = next.catch(() => {}); return next; }
  serve(ask, reply) {
    const page = this.page, url = /^http/.test(ask.url) ? ask.url : `https://${ask.socket.host || ask.headers.host}${ask.url}`, dest = ask.headers['sec-fetch-dest'] || (/text\/html/.test(ask.headers.accept || '') ? 'document' : ''), parts = [];
    ask.on('data', (part) => parts.push(part));
    ask.on('end', async () => {
      if (!page || /\/favicon\.ico$/.test(url)) return reply.writeHead(404).end();
      const text = Buffer.concat(parts).toString(), hook = url.match(/\/__wk\/(\w+)$/);
      if (hook) { const said = await page.hooks[hook[1]](...JSON.parse(text)); return reply.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify([said ?? null])); }
      const request = { url: () => url, method: () => ask.method, postData: () => text, headers: () => ask.headers, resourceType: () => dest, isNavigationRequest: () => /^(document|iframe)$/.test(dest), frame: () => dest === 'iframe' ? page.child : page.main };
      page.emit('request', request);
      const abort = () => { ask.socket.destroy(); }, fulfill = ({ status = 200, contentType = 'text/plain', headers = {}, body = '' }) => {
        if (/html/.test(contentType) && request.isNavigationRequest()) body = String(body).replace(/^(\s*<!doctype[^>]*>)?/i, (kind) => `${kind}<script>${page.first()}</script>`);
        reply.writeHead(status, { 'content-type': /charset/.test(contentType) ? contentType : contentType + '; charset=utf-8', 'cache-control': 'no-store', ...headers }).end(body);
      };
      try { for (const [pattern, work] of page.routes) if (pattern === '**/*' || pattern instanceof RegExp && pattern.test(url)) return await work({ request: () => request, abort: async () => abort(), fulfill: async (how) => fulfill(how), continue: async () => abort() }, request); } catch (error) { console.error(error); }
      abort();   // no route, no way out
    });
  }
  stop() { const gone = new Promise((done) => this.driver.once('exit', done)); this.driver.kill(); this.server.close(); this.server.closeAllConnections(); return gone; }
}

const FIND = `const seen = (el) => { const box = el.getBoundingClientRect(); return box.width > 0 && box.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const find = (doc, steps) => { const whole = look(doc, steps); if (whole.length || !steps.some((step) => step.css && / /.test(step.css))) return whole; return look(doc, steps.flatMap((step) => { const parts = step.css ? step.css.match(/(?:\\[[^\\]]*\\]|\\([^)]*\\)|[^ ])+/g) : [step]; return step.css && !/[>+~,]/.test(step.css.replace(/\\[[^\\]]*\\]/g, '')) ? parts.map((css, i) => i < parts.length - 1 ? { css } : { ...step, css }) : [step]; })); };
  const look = (doc, steps) => steps.reduce((from, step) => { if (step.nth !== undefined) { const one = from.at(step.nth); return one ? [one] : []; } const css = String(step.css).replace(/:visible/g, ''), deep = (el) => [...el.querySelectorAll(css), ...[...(el.shadowRoot ? [el] : []), ...el.querySelectorAll('*')].filter((one) => one.shadowRoot).flatMap((one) => deep(one.shadowRoot))], all = [...new Set(from.flatMap(deep))].filter(Boolean);
    return all.filter((el) => (!/:visible/.test(step.css) || seen(el)) && (!step.text || (step.exact ? new RegExp(step.text[0], step.text[1]).test(el.textContent.trim()) : el.textContent.replace(/\\s+/g, ' ').toLowerCase().includes(step.text.toLowerCase())))); }, [doc]);`;
const textOf = (hasText) => hasText === undefined ? {} : hasText instanceof RegExp ? { text: [hasText.source, hasText.flags], exact: true } : { text: hasText };
class Locator {
  constructor(frame, steps) { Object.assign(this, { frame, steps }); }
  more(step) { return new Locator(this.frame, [...this.steps, step]); }
  locator(css, { hasText } = {}) { return this.more({ css, ...textOf(hasText) }); }
  nth(nth) { return this.more({ nth }); }
  first() { return this.nth(0); }
  last() { return this.nth(-1); }
  ask(work, arg) { return this.frame.evaluate(new Function('all', `${FIND} const list = find(document, all[0]); return (${work})(list, all[1]);`), [this.steps, arg]); }
  count() { return this.ask('(list) => list.length'); }
  async one(work, arg) { for (let i = 0; i < 200; i++) { if (await this.count()) return this.ask(`(list, arg) => (${work})(list[0], arg)`, arg); await wait(40); } throw new Error('nothing there: ' + JSON.stringify(this.steps)); }
  getAttribute(name) { return this.one('(el, name) => el.getAttribute(name)', name); }
  innerText() { return this.one('(el) => el.innerText'); }
  textContent() { return this.one('(el) => el.textContent'); }
  inputValue() { return this.one('(el) => el.value'); }
  isVisible() { return this.ask('(list) => !!list[0] && seen(list[0])'); }
  allInnerTexts() { return this.ask('(list) => list.map((el) => el.innerText)'); }
  focus() { return this.one('(el) => el.focus()'); }
  blur() { return this.one('(el) => el.blur()'); }
  evaluate(work, arg) { return this.one(String(work), arg); }
  async real(what, body) {   // a click or keys from outside the page, as from a person
    const { page } = this.frame; await this.one("(el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })");
    const { session } = page, job = session.queue.then(async () => {
      const raw = (at, more) => session.raw('POST', session.at + at, more);
      if (this.frame !== page.main) await raw('/frame', { id: 0 });
      try { const el = await raw('/execute/sync', { script: `${FIND} return find(document, arguments[0])[0];`, args: [this.steps] }); await raw(`/element/${el[ELEMENT]}/${what}`, body).catch(async (error) => { if (what !== 'click' || !/not interactable/.test(error.message)) throw error; const [x, y] = await raw('/execute/sync', { script: 'const box = arguments[0].getBoundingClientRect(); return [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)];', args: [el] }); await raw('/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, x, y }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); }); } finally { if (this.frame !== page.main) await raw('/frame', { id: null }).catch(() => {}); }
    });
    session.queue = job.catch(() => {}); await job; await page.look();
  }
  click() { return this.real('click', {}); }
  // what is there is marked and typed over with real keys: the extension tells a person's typing from a script's
  async fill(text) { await this.one('(el) => { el.focus(); el.select(); }'); await this.real('value', { text: String(text) || '\uE003' }); }
  async pressSequentially(text) { await this.one('(el) => el.focus()'); await this.real('value', { text }); }
}
class Frame {
  constructor(page) { this.page = page; this.link = 'about:blank'; }
  url() { return this.link; }
  evaluate(work, arg) { return this.page.run(work, arg, this === this.page.main ? '' : 'document.querySelector("iframe").contentWindow'); }
  locator(css, { hasText } = {}) { return new Locator(this, [{ css, ...textOf(hasText) }]); }
  async $(css) { const hit = this.locator(css); return await hit.count() ? hit.first() : null; }
  innerText(css) { return this.locator(css).innerText(); }
}
class Page {
  constructor(browser, context) { Object.assign(this, { browser, owner: context, routes: [], hooks: {}, starts: [], heard: {}, main: new Frame(this), child: new Frame(this) }); this.mouse = { click: (x, y) => this.press(x, y) }; }
  async open() { this.session = await this.browser.take(); this.session.page = this; return this; }
  emit(what, thing) { for (const work of this.heard[what] || []) work(thing); }
  on(what, work) { (this.heard[what] ||= []).push(work); }
  first() { return `window.__faults = []; addEventListener('error', (event) => { if (event.message) __faults.push(event.message); }); addEventListener('unhandledrejection', (event) => __faults.push(String(event.reason?.message || event.reason)));${Object.keys(this.hooks).map((name) => this.hook(name)).join('')}${this.starts.join(';\n')}`.replace(/<\/script/gi, '<\\/script'); }
  hook(name) { return `window[${JSON.stringify(name)}] = (...all) => fetch('/__wk/${name}', { method: 'POST', body: JSON.stringify(all) }).then((said) => said.json()).then(([said]) => said);`; }
  async route(pattern, work) { this.routes.unshift([pattern, work]); }
  async addInitScript(work, arg) { this.starts.push(typeof work === 'function' ? `(${work})(${JSON.stringify(arg)})` : work.content ?? work); }
  async exposeFunction(name, work) { this.hooks[name] = work; await this.evaluate(this.hook(name)); }
  async goto(url) { await this.session.call('POST', '/url', { url }); await this.look(); }
  async look() {   // where the page is now, and what went wrong in it
    const now = await this.session.call('POST', '/execute/sync', { script: `const el = document.querySelector('iframe'); let child = ''; try { child = el ? el.contentWindow.location.href : ''; } catch (_) {} const faults = window.__faults || []; window.__faults = []; return [location.href, child, faults];`, args: [] }).catch(() => null);
    if (now) { this.main.link = now[0]; this.child.link = now[1]; for (const message of now[2]) if (!/ResizeObserver loop/.test(message)) this.emit('pageerror', new Error(message)); }
  }
  async run(work, arg, where) {
    const code = typeof work === 'function' ? `(${String(work)})(arg)` : `(0, eval)(${JSON.stringify(String(work))})`, text = JSON.stringify(arg);
    const inside = `(async (arg) => { const said = await ${code}; return said === undefined ? '' : JSON.stringify(said, (_, value) => value instanceof Node || value === window || typeof value === 'function' ? {} : value); })`;
    // started, and then asked for: a long one must not keep the next one waiting
    const id = 'n' + (Page.turn = (Page.turn || 0) + 1), session = this.session;
    let out = await session.call('POST', '/execute/sync', { script: `const arg = arguments[0] === null ? undefined : JSON.parse(arguments[0]), all = window.__said ||= {}; all.${id} = null; ${where ? `${where}.eval(${JSON.stringify(inside)})` : inside}(arg).then((said) => { all.${id} = [1, said || '']; }, (error) => { all.${id} = [0, String(error?.stack || error).slice(0, 900) + ' ' + String(error?.message || '')]; });`, args: [text ?? null] }).then(() => null);
    for (let turn = 0; !out; turn++) {
      out = await session.call('POST', '/execute/sync', { script: `const all = window.__said; if (!all || !('${id}' in all)) return [0, 'the page went away']; const said = all.${id}; if (said) delete all.${id}; return said;`, args: [] });
      if (!Array.isArray(out)) { out = null; await wait(Math.min(40, 2 + turn * 4)); }
    }
    await this.look();
    if (!out[0]) throw new Error(out[1]);
    return out[1] ? JSON.parse(out[1]) : undefined;
  }
  evaluate(work, arg) { return this.main.evaluate(work, arg); }
  addScriptTag({ content }) { return this.evaluate((text) => { const el = document.createElement('script'); el.textContent = text; document.head.append(el); }, content); }
  async waitForFunction(work, arg, { timeout = 30000, polling = 40 } = {}) { for (const end = Date.now() + timeout; Date.now() < end; await wait(polling)) { const said = await this.evaluate(work, arg).catch(() => null); if (said) return { jsonValue: async () => said }; } throw new Error('waited too long for ' + String(work).slice(0, 80)); }
  async waitForSelector(css, { timeout = 30000 } = {}) { await this.waitForFunction((css) => !!document.querySelector(css), css, { timeout }); return this.locator(css).first(); }
  waitForLoadState() { return this.waitForFunction(() => document.readyState === 'complete'); }
  async waitForTimeout(ms) { await wait(ms); await this.look(); }
  async press(x, y) { await this.session.call('POST', '/actions', { actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions: [{ type: 'pointerMove', duration: 0, x, y }, { type: 'pointerDown', button: 0 }, { type: 'pointerUp', button: 0 }] }] }); }
  url() { return this.main.url(); }
  mainFrame() { return this.main; }
  frames() { return this.child.link ? [this.main, this.child] : [this.main]; }
  locator(css, how) { return this.main.locator(css, how); }
  $(css) { return this.main.$(css); }
  click(css) { return this.locator(css).first().click(); }
  fill(css, text) { return this.locator(css).first().fill(text); }
  innerText(css) { return this.main.innerText(css); }
  setDefaultTimeout() {}
  async bringToFront() {}
  context() { return this.owner || { close: () => this.close() }; }
  async close() { if (!this.session) return; const { session } = this; this.session = null; await session.queue; await session.raw('POST', session.at + '/url', { url: 'about:blank' }).catch(() => {}); session.page = null; this.browser.give(session); }
}
class Browser {
  constructor() { this.free = []; this.waiting = []; this.all = []; this.most = +process.env.WK_WINDOWS || 4; this.count = 0; }
  async take() {
    if (this.free.length) return this.free.pop();
    if (this.count < this.most) { this.count++; const session = await new Session().start(); this.all.push(session); return session; }
    // a test that never closes its pages needs more windows than that
    return new Promise((done) => { const turn = (session) => { clearTimeout(late); done(session); }, late = setTimeout(async () => { this.waiting.splice(this.waiting.indexOf(turn), 1); const session = await new Session().start(); this.all.push(session); done(session); }, 20000); this.waiting.push(turn); });
  }
  give(session) { const next = this.waiting.shift(); next ? next(session) : this.free.push(session); }
  newPage() { return new Page(this).open(); }
  async newContext() { const browser = this, pages = [], routes = [], context = { pages: () => pages, async newPage() { const page = await new Page(browser, context).open(); page.routes.push(...routes); pages.push(page); return page; }, async route(...how) { routes.unshift(how); for (const page of pages) page.routes.push(how); }, close: async () => { for (const page of pages) await page.close(); } }; return context; }
  async close() { for (const session of this.all) { await session.raw('DELETE', session.at).catch(() => {}); await session.stop(); } }
}
const browsers = []; process.on('exit', () => browsers.forEach((browser) => browser.all.forEach((session) => session.driver.kill())));
const webkit = { name: () => 'webkit', launch: async () => { const browser = new Browser(); browsers.push(browser); return browser; }, launchPersistentContext: async () => { throw new Error('the extension itself can only be loaded in Chromium'); } };
const load = Module._load;
Module._load = function (name, ...more) { return name === 'playwright' ? { chromium: webkit } : load.call(this, name, ...more); };
