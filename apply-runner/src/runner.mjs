import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { doubt } from './apply-sends.mjs';
import { Live } from './live.mjs';
import { codeOpen, ours } from './store.mjs';
import { plainTruth } from './standing.mjs';
import { mayGo } from './way.mjs';
import { AGENT, asksAboutUs, refusedStatus, refusedWords, robotsAllow, UNSENT, untrue, WHY } from './rules-server.mjs';

// Takes jobs from the queue. Each one gets a browser of its own, started for it and thrown away after it. What happens on the page is the
// extension's own scripts; this file is only what Chrome's extension worker is for them there: it answers their messages and keeps the time.
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
// how the card shows a question (answers.js, inOrder). Only the few words and numbers we know get through, never something the page wrote
const shown = ({ group, input, number, picks, remember }) => ({ ...(['company', 'facts', 'words', 'agree'].includes(group) ? { group } : {}), ...(['tap', 'number', 'text', 'long'].includes(input) ? { input } : {}),
  ...(number && [number.min, number.max].every(Number.isInteger) && number.unit === 'years' ? { number: { min: number.min, max: number.max, unit: 'years' } } : {}), ...(Array.isArray(picks) && picks.join() === 'Yes,No' ? { picks: ['Yes', 'No'] } : {}), ...(remember === true ? { remember: true } : {}) });
const WORLD = 'apply', LOCK = 'https://way-out.invalid/runner-lock';
// The browser gets no proxy and no key from us. A proxy in the environment beats --no-proxy-server on some machines, and then it would leave this one
const bare = (temp) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy|runner|key|token|secret/i.test(name))), TMPDIR: temp, HOME: temp });
// our bridge (see extension/src-apply/apply/bridge.js). It lives in a world of its own next to the page: the page's scripts can't see or call it
const TRAPS = ['says leave blank', 'hidden from readers', 'hidden', 'see-through', 'tiny', 'cut off', 'off the page', 'covered'];   // fill.js, trapOf
const BRIDGE = `globalThis.applyBridge = (() => { let n = 0; const open = new Map(), ears = [];
  return { say: (message) => new Promise((done) => { open.set(++n, done); applySay(JSON.stringify({ n, message })); }), hear: (work) => { ears.push(work); },
    answer: (at, value) => { open.get(at)?.(value); open.delete(at); }, tell: (message) => { for (const work of ears) work(message); } }; })();`;

// Before Send nothing is posted to the company's system, at any of its names and whatever the path (fence). Only these may, by name: the form can't be filled in without them, and none of them takes an application
const HELPERS = [/^api-geocode-earth-proxy\.greenhouse\.io\//, /^email-address-validator\.us\.greenhouse\.io\//, /^jobs\.lever\.co\/parseResume$/];   // the place, the email address, Lever's reader of the file
const HELD = 'The company\u2019s page tried to send something by itself, before we pressed its button. We held it back. Nothing was sent.';

export class Runner {
  // local: the port of the fake company server. This prototype has no other way out: without it nothing starts, and every name leads there
  // ways: instead of "local", the way to one real job at a time: ways(job id) -> { port or socket, until, system, path } or null (door.mjs opens them). Exactly one of the two
  constructor({ store, engine, chromium, local, ways = null, trust = false, name = `runner-${process.pid}`, slots = 4, perHost = 2, holdMs = 10 * 60000, mostWaiting = slots, address = '', temp, notify = () => {}, sandbox = true, robots = true, args = [], hooks = {} }) {
    if (ways ? local !== undefined || typeof ways !== 'function' : !Number.isInteger(local) || local < 1) throw new Error('This prototype only runs against the fake company server on this machine');
    Object.assign(this, { store, engine, chromium, local, ways, trust, name, slots, perHost, holdMs, mostWaiting, address, temp, notify, sandbox, robots, args, hooks, sessions: new Map(), robotsSeen: new Map(), done: 0, tired: 0, restUntil: 0 });
    this.folder = path.join(temp, `${name}-${randomBytes(4).toString('hex')}`);   // two of the same name, such as an old one that is still shutting down, never share a folder
    this.sweep();
    fs.rmSync(this.folder, { recursive: true, force: true });
    fs.mkdirSync(this.folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(this.folder, 'pid'), String(process.pid));
  }
  // the browsers' folders a crash left behind, of this runner or of another one on this machine that is not alive any more
  sweep() {
    for (const each of fs.existsSync(this.temp) ? fs.readdirSync(this.temp) : []) {
      const folder = path.join(this.temp, each);
      try { process.kill(+fs.readFileSync(path.join(folder, 'pid'), 'utf8'), 0); } catch (error) {
        const young = error.code === 'ENOENT' && Date.now() - (fs.statSync(folder, { throwIfNoEntry: false })?.mtimeMs || 0) < 60000;   // no number yet: a runner that is starting this very moment
        if (error.code !== 'EPERM' && !young) fs.rmSync(folder, { recursive: true, force: true });
      }
    }
  }
  start() {
    this.going = true;
    const beat = () => { try { this.pulse(); } catch (error) { this.hooks.error?.(error); } };   // a full disk must not take the runner down: it may hold receipts that are not written yet
    this.beat = setInterval(beat, Math.ceil(this.store.lease / 6));
    beat();
    this.line = Array.from({ length: this.slots }, () => this.slot());
    return this;
  }
  pulse() {
    const all = [...this.sessions.values()], kept = new Set(this.store.beat(all.map((each) => each.held)));
    for (const each of all) if (!kept.has(each.held)) each.drop('lost');   // we were away too long and somebody else has it. Hands off
    this.store.recover(); this.store.clearStopped();
    if (!this.purged || Date.now() - this.purged > 60000) { this.purged = Date.now(); this.store.purge(); this.sweep(); }
  }
  // how many may be worked on at this moment. 0: the machine needs the room for others, nothing new is begun
  get places() { try { return Math.min(this.slots, this.hooks.room?.() ?? this.slots); } catch (_) { return 1; } }
  async slot() {
    while (this.going) {
      let held = null;
      if (Date.now() >= this.restUntil && [...this.sessions.values()].filter((each) => !each.holding).length < this.places) try { held = this.store.take(this.name, this.perHost); } catch (error) { this.hooks.error?.(error); this.rest(); }
      if (!held) { await sleep(300); continue; }
      const session = new Session(this, held);
      this.sessions.set(held.job.id, session);
      // a job that waits for the person keeps its browser, but not its place in the line
      await Promise.race([session.run().catch((error) => { this.hooks.error?.(error); }), session.waits]);
      if (session.opened) this.tired = 0;
    }
  }
  // Something of our own is broken: no disk, no browser. The line waits, longer each time, and nobody's job is handed back for it
  rest() { this.tired = Math.min(this.tired + 1, 6); this.restUntil = Date.now() + 500 * 2 ** this.tired; }
  async stop() { this.going = false; clearInterval(this.beat); await Promise.all([...this.sessions.values()].map((each) => each.drop('stopping'))); await Promise.all(this.line || []); fs.rmSync(this.folder, { recursive: true, force: true }); }
}

class Session {
  constructor(runner, held) {
    Object.assign(this, { runner, held, job: held.job, store: runner.store, engine: runner.engine, turn: Promise.resolve() });
    this.waits = new Promise((done) => { this.letGo = done; });
    this.over = new Promise((done) => { this.finished = done; });
    this.ended = new Promise((done) => { this.closed = done; });   // its browser is gone and nobody works on it any more
  }
  save(more) { this.store.write('', this.held, more); }
  inTurn(work) { const run = this.turn.then(() => this.gone ? null : work()); this.turn = run.catch(() => {}); return run; }

  async run() {
    const { job, runner } = this;
    try {
      const { state } = this.store.switchOf(job.site.id, job.site.host);
      if (state !== 'on') return this.end('needs', state === 'chrome' ? 'chrome-only' : 'server-off');
      this.packet = this.held.packet();
      if (!this.packet) return this.end('needs', 'broken');
      if (this.store.known(this.held)) return this.end('needs', 'duplicate');
      if (this.store.twin(this.held)) return this.end('needs', 'twin');
      const no = this.store.permit(this.held) || this.store.early(this.held); if (no) return this.end('needs', no);
      if (this.store.halted) return this.store.back('', this.held);
      if (runner.ways) {
        // the door brings the way when it sees that this job is being worked on. It also says when there is none for it
        const start = Date.now(), bring = () => { const got = runner.ways(job.id); return got && !(got.at < start) && (got.none || got.until > Date.now() + 5000) ? got : null; };   // one from before belongs to a page that is closed
        for (let way; !(way = bring()) && Date.now() < start + 15000 && !this.gone || (this.way = way, false); ) await sleep(150);
        if (this.gone) return;
        if (this.way?.none) { this.way = null; return this.end('needs', 'server-off'); }
        if (!this.way) { runner.rest(); return this.store.back('', this.held); }   // the door is away. Nothing was opened: it goes back to its place in the line
        this.withheld = !this.store.fileMay(this.held, this.packet);   // the file stays here until they have seen everything else and pressed Send
      }
      for (;;) {
        this.engine.begin(job);
        this.looks = []; this.files = new Set();
        this.save();
        this.again = false;
        await this.attempt();
        if (!this.again || this.gone) return;
        if (job.trueBoxes && !job.ticked) { job.ticked = true; this.packet = await this.store.tick(this.held, job.trueBoxes) || this.packet; }
        if (job.tries >= this.engine.TRIES) return this.end('needs', 'stuck');
      }
    } catch (error) {
      if (!this.gone && error.message !== 'lost') {
        runner.hooks.error?.(error);
        try {
          if (job.step === 'SUBMITTING') this.unconfirmed('cut');
          else if (!this.opened && !error.theirs) { job.tries = Math.max(0, job.tries - 1); runner.rest(); this.store.back('', this.held); }   // the company's page was never opened: the job goes back into the line as it was
          else if (!this.engine.DONE.has(job.step)) this.end('needs', 'stuck');
        } catch (_) { /* recover() does it */ }
      }
    } finally {
      await this.close();
      if (runner.sessions.get(job.id) === this) runner.sessions.delete(job.id);
      runner.done++;
      this.letGo(); this.closed();
    }
  }
  // one browser, from the start to its end
  async attempt() {
    const { job, runner } = this;
    this.world = null;   // a number from the last browser. A new one counts from the start again, and the same number would look as if our scripts were in already
    const temp = fs.mkdtempSync(path.join(runner.folder, 'job-'));
    this.temp = temp;
    const ended = new Promise((done) => { this.leave = done; });
    try {
      this.browser = await runner.chromium.launch({ headless: true, chromiumSandbox: runner.sandbox, env: bare(temp),
        ...(this.way?.socket ? { company: this.way.socket } : {}),
        args: ['--no-proxy-server', `--host-resolver-rules=MAP * 127.0.0.1:${this.way ? this.way.port || 8443 : runner.local}`, '--disable-dev-shm-usage', '--renderer-process-limit=2', '--disk-cache-size=1', ...(this.way ? ['--disable-blink-features=SharedWorker,FetchLaterAPI'] : []), ...runner.args], timeout: 60000 });
      runner.hooks.browser?.(this);
      const plain = await this.browser.newContext();
      const agent = await plain.newPage().then((page) => page.evaluate(() => navigator.userAgent));
      await plain.close();
      const context = await this.browser.newContext({ userAgent: `${agent} ${AGENT}`, viewport: { width: 1280, height: 900 }, acceptDownloads: false, serviceWorkers: this.way ? 'block' : 'allow', ignoreHTTPSErrors: !this.way || runner.trust === 'fake' });   // the fake server's own certificate. On a real way every certificate has to be good
      const page = this.page = await context.newPage(), cdp = this.cdp = await context.newCDPSession(page);
      this.browser.on('disconnected', () => this.leave('cut'));
      page.on('crash', () => this.leave('crash'));
      // what the page is sending to the company right now, and when it last did. A code box on the screen proves nothing while something is on its way
      this.posts = new Set(); this.posted = 0; const site = (url) => { try { return new URL(url).hostname.split('.').slice(-2).join('.'); } catch (_) { return ''; } };
      page.on('request', (request) => { if (request.method() === 'POST' && request.resourceType() !== 'ping' && site(request.url()) === site('https://' + job.site.host)) { this.posts.add(request); this.posted = Date.now(); } });
      page.on('response', async (response) => { if (response.request().method() === 'POST' && this.posts.has(response.request()) && [400, 401, 422, 428].includes(response.status())) { const said = await response.json().catch(() => null); if (/^(invalid|expired)-security-code$|^security-code-error$/.test(said?.code)) this.turnedDown = String(said.message || 'The code was not accepted.'); } });   // Greenhouse's three words for it
      for (const over of ['requestfinished', 'requestfailed']) page.on(over, (request) => this.posts.delete(request));
      page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
      page.on('response', (response) => { if (response.request().isNavigationRequest() && response.frame() === page.mainFrame() && refusedStatus(response.status()) || response.request().method() === 'POST' && new URL(response.url()).host === job.site.host && [403, 429].includes(response.status())) this.refused(); });
      // The lock of the prototype: a name that can't exist has to be answered by the fake company server. If anything else answers, or nothing, no page is opened
      const lock = await page.goto(LOCK, { timeout: 20000 }).then((reply) => reply.text(), () => '');
      if (this.way) { if (lock) throw Object.assign(new Error('The way out is not closed. Nothing was opened'), { theirs: true }); await this.fence(context, page); }
      else {
      if (lock !== 'fake company server') await sleep(1500);   // a browser that has just died looks the same for a moment. That is ours, and the job goes back into the line
      if (lock !== 'fake company server') throw Object.assign(new Error('The browser does not reach the fake company server. Nothing was opened'), { theirs: this.browser?.isConnected() });
      }
      if (!(await this.allowed(page))) return this.chromeOnly('robots.txt asks programs to stay away');
      await cdp.send('Runtime.enable'); await cdp.send('Page.enable');
      await cdp.send('Runtime.addBinding', { name: 'applySay', executionContextName: WORLD });
      cdp.on('Runtime.bindingCalled', ({ name, payload, executionContextId }) => { if (name === 'applySay' && executionContextId === this.world) this.heard(payload, executionContextId); });
      page.on('load', () => { this.inject().catch(() => {}); });
      // Asked again right here: the browser may have taken its time, and this may be the second round
      const no = this.store.permit(this.held); if (no) return this.end('needs', no);
      if (this.store.halted) { job.tries = Math.max(0, job.tries - 1); return this.store.back('', this.held); }   // stopped for everybody: nothing was opened, it waits in the line
      job.at = job.startedAt = Date.now();   // the time a page may take starts with the page, not while we wait for a browser
      this.opened = true;
      page.goto(job.site.form, { waitUntil: 'commit', timeout: 60000 }).catch(() => {});
      this.clock = setInterval(() => this.glance(), 1000);
      const why = await ended;
      if (why === 'crash' || why === 'cut') this.crashed(why);
    } finally { clearInterval(this.clock); if (runner.ways) this.store.effort(this.held.row.person, job.id, { ours: (Date.now() - job.startedAt) / 1000, stop: [job.step, job.code].filter(Boolean).join(':') + (this.heldBack ? ' held-back:' + this.heldBack : '') + (this.doubled ? ' doubled:' + this.doubled : ''), outside: this.outside }); const { browser } = this; await this.close(); if (runner.ways) browser?.used?.().then((used) => used && this.store.effort(this.held.row.person, job.id, used)).catch(() => {}); }
  }
  async close() {
    clearInterval(this.clock);
    await this.live?.stop().catch(() => {});
    this.live = null;
    const { browser, temp } = this;
    this.browser = null;
    if (browser) await Promise.race([browser.close().catch(() => {}), sleep(5000)]);
    if (temp) fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });   // cookies, sign-in, the page: all of it was in here or in memory
  }
  // every request the page makes, looked at once more on this side: this job's own pages, and the names its form needs. The gate outside asks the same again
  async fence(context, page) {
    const { way } = this, refused = this.outside = {};
    context.on('page', (other) => { if (other !== page) other.close().catch(() => {}); });
    await context.routeWebSocket(/.*/, (socket) => { const early = this.job.step !== 'SUBMITTING' && this.ownSystem(socket.url()); if (early) refused['held socket'] = (refused['held socket'] || 0) + 1; return !early && mayGo(way, socket.url()) ? void socket.connectToServer() : void socket.close(); });
    await context.route(() => true, async (route) => {
      const request = route.request(), main = request.isNavigationRequest() && request.frame() === page.mainFrame();
      // The gate, once more, at the wire: some forms send by themselves, when the last field is filled or the file is attached. Before our own click, or the person's own press on Submit in the live view (auto.byhand, on disk by then), nothing is posted to
      // the company's system, at whatever address of it, so nothing can arrive that nobody pressed Send on, and no second try can bring it a second time. While everything is halted nothing goes at all
      const posts = this.toCompany(request);
      if (posts && this.job.step !== 'SUBMITTING' && this.byHandNow()) for (const end = Date.now() + 400; this.job.step !== 'SUBMITTING' && Date.now() < end; ) await sleep(10);   // the page's word that they pressed Submit is on its way, next to the post itself
      if (posts && (this.store.halted || this.codeShut || this.job.step !== 'SUBMITTING')) {
        this.heldBack = (this.heldBack || 0) + 1; this.early ||= !this.store.halted && this.job.step !== 'SUBMITTING'; this.wanted('held', request);
        // a script is told that the line failed, never that it was sent. A form that posts by going to another page stays where it is (204)
        return (request.isNavigationRequest() ? route.fulfill({ status: 204 }) : route.abort('blockedbyclient')).catch(() => {});
      }
      if (!posts && this.writes(request) && this.ownSystem(request.url())) this.wanted('helper', request);
      if (Date.now() < way.until && mayGo(way, request.url(), main)) return this.job.step === 'SUBMITTING' && !(this.holding && this.live) && !this.job.turning && this.sends(request) ? this.once(route, request) : this.letOut(route, request);
      let name = 'other'; try { name = new URL(request.url()).hostname; } catch (_) { /* no address */ }
      if (Object.keys(refused).length < 60) refused[name] = (refused[name] || 0) + 1;
      return route.abort('blockedbyclient').catch(() => {});
    });
    page.on('framenavigated', (frame) => { if (frame === page.mainFrame() && !mayGo(way, frame.url(), true) && !this.engine.DONE.has(this.job.step) && this.job.step !== 'SUBMITTING') this.inTurn(async () => { if (!this.engine.DONE.has(this.job.step)) { if (!this.landed && /^chrome-error:/.test(frame.url())) this.end('needs', 'stuck', { why: 'We could not reach the company\u2019s page. Nothing was sent. Try again in a few minutes.' }); else this.end('needs', 'lost'); } }).catch(() => {}); else if (frame === page.mainFrame() && mayGo(way, frame.url(), true)) this.landed = true; });
  }
  // did the person tap, or press Enter, in the live view just now?
  byHandNow() { const hand = this.holding && this.live?.hand; return !!hand && Date.now() - hand < 3000; }
  writes(request) { return !/^(GET|HEAD|OPTIONS)$/.test(request.method()); }
  ownSystem(link) { try { return new URL(link).hostname.split('.').slice(-2).join('.') === this.job.site.host.split('.').slice(-2).join('.'); } catch (_) { return false; } }
  // a post to the company's system that could be an application
  toCompany(request) { if (!this.writes(request) || !this.ownSystem(request.url())) return false; const url = new URL(request.url()); return !HELPERS.some((each) => each.test(url.hostname + url.pathname)); }
  // Every such post that did leave, and if the company turned it down in plain numbers. 408 and 409 are no plain no: it may have it
  letOut(route, request) {
    if (this.toCompany(request)) { const one = { no: false }; one.answer = request.response().then((reply) => { one.no = !!reply && reply.status() >= 400 && reply.status() < 500 && ![408, 409].includes(reply.status()); }, () => {}); (this.out ||= []).push(one); }
    return route.continue().catch(() => {});
  }
  // For our own record of the job: which address the form wanted. Never what was in it, and nothing that says whose or which job it is
  wanted(what, request) {
    const url = new URL(request.url()), company = this.way.path.split('/')[1], theirs = Object.values(this.packet?.profile || {}).map((each) => String(each).toLowerCase()).filter((each) => each.length > 1), at = url.pathname.split('/').map((part) => part === company ? '{company}' : /^\d+$/.test(part) ? '#' : /^[a-z_.-]{0,30}$/i.test(part) && !theirs.some((each) => part.toLowerCase().includes(each)) ? part : '*').join('/');
    const name = `${what} ${request.method()} ${(url.hostname + at).slice(0, 90)}`, log = this.outside; if (log[name] || Object.keys(log).filter((each) => / /.test(each)).length < 12) log[name] = (log[name] || 0) + 1;
  }
  // a POST to the job's own page: that is how these forms send
  sends(request) { try { const url = new URL(request.url()), { path: at } = this.way; return request.method() === 'POST' && url.hostname.split('.').slice(-2).join('.') === this.job.site.host.split('.').slice(-2).join('.') && (url.pathname + '/').startsWith(at + '/'); } catch (_) { return false; } }
  // One press, one post. A form whose own script posts the same thing twice gets the company's one answer twice, and the company gets one application. Another post to the same address goes out only
  // after the company turned the first one down (400 to 499), or for a code that was typed since. The person's own hand in the live view is theirs
  async once(route, request) {
    const { codeStep } = this.job, key = new URL(request.url()).pathname + '|' + (codeStep ? `${codeStep.tries || 0} ${!!codeStep.trying}` : ''), went = this.went ||= new Map(), first = went.get(key);
    if (!first) {
      const answer = request.response().catch(() => null); went.set(key, answer);
      void answer.then((reply) => { if (reply && reply.status() >= 400 && reply.status() < 500) went.delete(key); });
      return this.letOut(route, request);
    }
    this.doubled = (this.doubled || 0) + 1;
    const reply = await first, body = reply && await reply.body().catch(() => null);
    if (!body) return route.abort('blockedbyclient').catch(() => {});
    const { 'content-encoding': packed, 'content-length': size, 'transfer-encoding': parts, ...headers } = reply.headers();
    return route.fulfill({ status: reply.status(), headers, body }).catch(() => {});
  }
  async drop(why) { this.gone = why; this.finished(false); this.leave?.('drop'); await this.close(); }   // no goodbye to the database: the next runner's recover() decides

  // robots.txt, once per address and day
  async allowed(page) {
    const { runner, job } = this, { origin } = new URL(job.site.form);
    if (!runner.robots) return true;
    let kept = runner.robotsSeen.get(origin);
    if (!kept || Date.now() - kept.at > 86400000) {
      const reply = await page.goto(origin + '/robots.txt', { timeout: 20000 }).catch(() => null);
      if (reply && refusedStatus(reply.status())) return false;
      kept = { at: Date.now(), text: reply?.ok() ? await reply.text().catch(() => '') : '' };
      runner.robotsSeen.set(origin, kept);
    }
    return robotsAllow(kept.text, job.site.form);
  }
  async inject(fresh) {
    if (new URL(this.link).hostname !== this.job.site.host) return;   // a sign-in at somebody else's address is no place for our scripts
    const { frameTree } = await this.cdp.send('Page.getFrameTree');
    const { executionContextId } = await this.cdp.send('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: WORLD });
    if (this.world === executionContextId && !fresh) return;
    this.world = executionContextId;
    for (const expression of [BRIDGE + (fresh ? 'delete globalThis.applyAuto;' : '') + `globalThis.applyAgreed = ${JSON.stringify((this.packet?.agreed || []).filter((each) => each.kind !== 'own'))};`, ...this.engine.scripts(this.job.site.id)]) await this.cdp.send('Runtime.evaluate', { contextId: executionContextId, expression });
  }
  async heard(payload, world) {
    let n, message;
    try { ({ n, message } = JSON.parse(payload)); } catch (_) { return; }
    const work = Object.hasOwn(PAGE, message?.type) && PAGE[message.type];
    const slow = message?.type === 'auto.wait' || message?.type === 'auto.ready' || message?.type === 'auto.answers';   // these keep their own order
    const value = work ? await (slow ? work.call(this, message) : this.inTurn(() => work.call(this, message))).catch((error) => { if (error.message === 'lost') this.drop('lost'); else this.runner.hooks.error?.(error); return null; }) : null;
    if (this.world === world) this.cdp?.send('Runtime.evaluate', { contextId: world, expression: `applyBridge.answer(${+n}, ${JSON.stringify(value ?? null)})` }).catch(() => {});
  }
  get link() { return this.page.url(); }
  // a system we fill in, never send on, and never keep open for a sign-in (Workday)
  onlyFills() { return this.store.onlyFills(this.job); }
  mine(message) { return message.nonce === this.job.nonce && !this.engine.DONE.has(this.job.step); }

  // ---- is the press on Apply enough? ----
  async ask(expression) { const said = await this.cdp.send('Runtime.evaluate', { contextId: this.world, expression, awaitPromise: true, returnByValue: true }); return said.exceptionDetails ? null : said.result?.value ?? null; }
  look() { return this.ask('applyFill.look2()').catch(() => null); }
  async applies() {
    const { job, engine } = this;
    if (!(job.press && this.store.applySends) && !(job.consent && this.store.lane(job.site.id))) return false;
    await this.runner.hooks.looking?.(this);
    const still = await Promise.race([this.ask(`applyFill.still(${JSON.stringify(job.site.form)})`).catch(() => null), sleep(8000)]);
    if (still) still.same = engine.sameJob(still.url, job.site);
    this.no = doubt({ job, looks: [...this.looks, await this.look()], still, told: (this.packet?.agreed || []).filter((each) => each.kind === 'own').map((each) => each.ask) });   // the form itself last: nothing slow comes between this look and the gate
    if (job.consent) job.consentStop = this.no;
    return !this.no;
  }
  copy(plan) {
    const { job, packet } = this, files = [packet?.resume, packet?.letter].filter((each) => each && this.files?.has(each.name));
    return { id: job.id, title: job.title, company: job.company, link: job.site.form, at: Date.now(), answers: plan, files, ...(job.press ? { press: job.press } : {}), ...(job.by === 'person' ? { byPerson: true } : {}) };
  }

  // Everything is filled in but the file, or something is still open. They see all of it, with a picture, and the page closes. Nothing was given to the company but what was typed
  async preview() {
    const { job, packet } = this, said = await this.ask(`(() => { const { formOf, collect, decide, valueNow } = applyFill, items = collect(formOf()); return { plan: items.map((item) => [item.label, valueNow(item)]).filter(([, value]) => value), files: items.filter((item) => item.kind === 'file' && !item.trap).map((item) => [decide(item).key || '', item.label]) }; })()`).catch(() => null);
    const files = (said?.files || []).flatMap(([key, label]) => key === 'resumeFile' ? [[label, packet.resume.name]] : key === 'letterFile' && packet.letter ? [[label, packet.letter.name]] : []);
    if (!said || !files.some(([, name]) => name === packet.resume.name)) return this.end('needs', 'resume');
    const names = new Set(files.map(([label]) => label)), card = this.card || { asks: [], agreements: [], stops: [] };
    for (const each of card.agreements) if (plainTruth(each)) each.standing = true;   // a box their standing yes covers, if they gave one (standing.mjs, dashboard.mjs)
    this.card = { ...card, plan: [...said.plan, ...files], stops: card.stops.filter((each) => !names.has(each)) };
    await this.shoot();
    this.end('needs', this.card.asks.length || this.card.agreements.length ? 'question' : 'review');
  }
  async shoot() { const picture = await this.page.screenshot({ type: 'jpeg', quality: 60, fullPage: true, animations: 'disabled', timeout: 8000 }).catch(() => null); if (picture && picture.length < 4e6) this.store.shot(this.held, picture); }

  // ---- how it ends ----
  // Nothing is open but boxes that say "my information is true", and the consent says we may tick those: the page is filled in once more, with them. Only once
  onlyTruth() {
    const { job, card } = this, boxes = card?.agreements || [];
    if (!job.consent?.truth || job.trueBoxes || !this.store.lane(job.site.id) || !boxes.length || card.asks.length || card.stops.length || !boxes.every(plainTruth) || !this.store.mayRestart(job)) return false;
    job.trueBoxes = boxes.map(({ ask, text, kind, links = [], options }) => ({ ask, text, kind, links, options })); this.again = true; this.leave('ticked');
    return true;
  }
  end(step, code, more) {
    const { job, store } = this;
    if (step === 'needs' && code === 'question' && !this.gone && this.onlyTruth()) return;
    // A "Next" was pressed and nothing after it showed a form. It may have been the send button, so nobody opens this one again, whatever went wrong
    const stop = step === 'needs' && code === 'stopped' ? store.whyStop(this.held) : null; if (stop?.more) more = { ...more, ...stop.more };
    if (/^(refused|no-button)$/.test(code)) job.turning = false;   // the page said no to the "Next" in plain words, or it was never pressed
    if (job.turning && /^(needs|failed)$/.test(step)) {
      store.note(this.held, 'next');
      if (step === 'needs' && code !== 'gone') return this.unconfirmed('turned');
    }
    const { card } = this;
    if (code === 'question' && card && !card.asks.length && !card.agreements.length && !card.stops.length) card.stops = (more?.asks || []).slice(0, 40);   // the page did not take an answer, and nobody can say more from here
    if (code === 'at-review') more = { ...more, why: '', plan: job.earlier || [] };   // what stands in the form, page by page
    this.engine.finish(job, step, code, more);
    if (WHY[code] && !more?.why) job.why = WHY[code];
    if (code === 'duplicate' && !this.surelySent()) job.why = this.engine.WHY.maybe;
    if (step === 'needs' && this.early && !this.out?.length && /^(stuck|slow|no-form|gone|lost|restarted|resume)$/.test(code)) job.why = `${(job.why || '').replace(/ ?Nothing was sent\./, '')} ${HELD}`.trim();
    // After their Send, but before the click on Submit: "submitting" is on disk before that click, so here we know. The file may be with the company, the form takes it when it is attached
    if (step === 'needs' && (this.packet?.give || job.fileOut) && !job.clickedAt && !/^(duplicate|twin|question|review|nocode)$/.test(code)) job.why = `${(job.why || '').replace(/ ?Nothing was sent\./, '')} ${UNSENT}`.trim();
    if (/^(sent|held|unconfirmed)$/.test(step) && !this.held.copy) this.held.copy = this.copy(job.plan || job.earlier || card?.plan || []);   // a "Next" that sent, or their own hand
    delete job.earlier; delete job.card;
    const park = step === 'needs' && this.parked;
    let wait = '';
    if (step === 'needs' && this.withheld && (code === 'question' || code === 'review') && card) { wait = 'review'; job.card = card; }   // what only they can do on the page comes after Send: a form without the file is no use to them
    else if (step === 'needs' && (code === 'question' || code === 'review') && card) {
      if (code === 'question' && !card.asks.length && !card.agreements.length) { if (card.stops.length) { job.code = 'sign'; job.why = WHY.sign; this.hold('sign'); return; } }   // only the person can do it, on the page itself. It stays open for them
      else { wait = 'review'; job.card = card; }
    } else if (park) wait = 'live';
    // the page stays open for the person to enter the employer's code
    if (step === 'held') { this.hold(job.code); return; }
    if (step === 'needs' && this.way && /^(nocode|late)$/.test(code)) wait = 'again';   // nothing was sent, and one press goes on with the same answers
    if (stop?.wait) wait = stop.wait;   // "ask me first": their answers stay, one press goes on
    if (wait && !store.mayRestart(job)) { wait = ''; this.engine.finish(job, 'needs', 'once', { why: WHY.once }); }
    this.put({ wait }, () => { if (step === 'needs' || step === 'sent') this.runner.notify(this.held.row.person, job.id, code); this.leave?.('end'); });
  }
  // is there a receipt for this very job? Without one the mark only says that it may have gone out
  surelySent() { const { store, held: { row }, job } = this; return store.all("select * from jobs where person = ? and system = ? and step = 'sent'", row.person, row.system).some((each) => { const { site } = store.read(each).job; return site.key === job.site.key && this.engine.placeOf(site) === this.engine.placeOf(job.site); }); }
  // How it ended has to reach the disk, also when the disk is full right now: the receipt of a sent application is worth waiting for
  put(more, then) {
    const again = () => { try { this.save(more); } catch (error) { if (!ours(error)) throw error; this.runner.hooks.error?.(error); this.unsaved = again; return; } this.unsaved = null; then?.(); };
    again();
  }
  unconfirmed(code, more) { this.end('unconfirmed', code, more); if (!this.unsaved) this.store.holdBack(this.held); }
  refused() {   // the site said no to a server. Before the click that ends it. After it, nobody knows
    if (this.holding || this.job.by === 'person' || this.engine.DONE.has(this.job.step)) return;
    this.inTurn(async () => { this.mark('it refused our server'); if (this.job.step !== 'SUBMITTING') this.end('needs', 'chrome-only'); }).catch(() => {});
  }
  chromeOnly(why) { this.mark(why); this.end('needs', 'chrome-only'); }
  mark(why) { this.store.setSwitch('host:' + this.store.box.mark('', this.job.site.host), 'chrome', why); }
  crashed(why) {
    const { job } = this;
    if (this.gone || this.engine.DONE.has(job.step)) return;
    if (job.step === 'SUBMITTING') return codeOpen(job) ? this.noCode() : this.unconfirmed('cut');
    if (this.asked) { const { asked } = this; this.end('needs', 'review'); return asked(false); }   // it only waited for Send. It still does, without a browser
    if (!this.store.mayRestart(job)) return this.turned();
    if (this.way) return this.end('needs', 'stuck');   // a real page is opened once for every press, never again by itself
    this.again = true;
    if (why === 'cut' && (job.cuts = (job.cuts || 0) + 1) <= 5) { job.tries = Math.max(0, job.tries - 1); this.opened = false; }   // the whole browser went, not the page. Most likely that is us
  }
  glance() { try { this.watch(); } catch (error) { this.runner.hooks.error?.(error); } }   // a busy disk is no reason to take the whole server down
  turned() { if (this.onlyFills()) return this.end('needs', 'stuck'); this.store.note(this.held, 'next'); this.unconfirmed('turned'); }
  watch() {
    const { job, engine } = this;
    if (this.gone || !this.page) return;
    if (this.unsaved) { try { this.unsaved(); } catch (error) { if (error.message === 'lost') this.drop('lost'); } return; }
    const row = this.holding && job.step !== 'held' && this.store.get('select stop, go from jobs where id = ?', job.id);
    if (row?.stop && job.step !== 'SUBMITTING') return void this.inTurn(async () => { if (!this.holding || job.step === 'SUBMITTING') return; await this.release('Stopped.'); this.end('needs', 'stopped'); this.asked?.(false); }).catch(() => {});
    if (row?.stop && job.code === 'code' && (!this.trying || Date.now() - this.triedAt > 20000)) return void this.inTurn(async () => { if (this.holding && job.step === 'SUBMITTING') await this.codeOver(); }).catch(() => {});   // stopped or taken out while the code is asked: nothing was sent
    if (row?.go && this.asked) { this.holding = 0; return this.asked(true); }
    if (this.holding && this.way && Date.now() > this.way.until && job.code === 'code' && job.step === 'SUBMITTING') return void this.inTurn(async () => this.codeOver()).catch(() => {});
    if (this.holding && this.way && Date.now() > this.way.until) return void this.inTurn(async () => { this.live?.stop('The time for this page is over.'); this.park(); }).catch(() => {});
    if (this.holding) {
      const quiet = Date.now() - Math.max(this.holding, this.live?.used || 0), timed = job.code === 'code' && job.step === 'SUBMITTING' && this.way;   // a code may take its time: the page stays for as long as its way is open
      if (quiet > this.runner.holdMs && !timed) this.inTurn(async () => this.park()).catch(() => {});
      job.at = Date.now(); job.startedAt += 1000; if (job.clickedAt) job.clickedAt += 1000;   // our clocks stand still while it is the person's turn
      return;
    }
    if (engine.DONE.has(job.step)) return;
    if (this.way && Date.now() > this.way.until) return void this.inTurn(async () => { if (engine.DONE.has(job.step)) return; if (job.step === 'SUBMITTING') this.unconfirmed('cut'); else this.end('needs', 'late'); }).catch(() => {});
    // stopped, the consent taken back, or Autopilot off: the page closes now, whatever is still empty on it
    const no = job.step !== 'SUBMITTING' && this.store.permit(this.held);
    if (no) return void this.inTurn(async () => { if (job.step !== 'SUBMITTING' && !engine.DONE.has(job.step)) this.end('needs', no); }).catch(() => {});
    if (job.step === 'SUBMITTING') { if (Date.now() - job.clickedAt > engine.CONFIRM_MS + 15000) this.inTurn(async () => this.unconfirmed('cut')).catch(() => {}); return; }
    if (engine.tooSlow(job)) return void this.inTurn(async () => this.end('needs', 'slow')).catch(() => {});
    if (engine.jammed(job)) { if (!this.store.mayRestart(job)) return void this.inTurn(async () => this.turned()).catch(() => {}); if (this.way) return void this.inTurn(async () => this.end('needs', 'stuck')).catch(() => {}); this.again = true; this.leave('jam'); }
  }

  // ---- the person's turn: the page stays as it is, and they see it on their phone ----
  hold(code) {
    const { runner } = this, waiting = [...runner.sessions.values()].filter((each) => each !== this && each.holding).length;
    this.holding = Date.now();
    if (this.job.consent?.kind === 'rules' && !this.held.row.go && !this.job.by) { this.job.code = code; return this.park(); }   // Autopilot: nobody sits there. No page is kept open for them, it opens again when they come
    if (waiting >= runner.mostWaiting && !this.live && this.job.step !== 'held' && this.job.step !== 'SUBMITTING') { this.job.code = code; return this.park(); }   // no memory for one more. It opens again when they come
    this.live = this.live || new Live(this.page, this.cdp);
    this.job.code = code;
    this.put({ wait: 'live', live: this.runner.address }, () => {
      this.runner.notify(this.held.row.person, this.job.id, code);
      this.letGo();
      if (/^(code|employer)$/.test(code)) this.runner.hooks.code?.(this);   // the mailbox may have it (mail-codes.mjs)
    });
  }
  async release(say = 'Thank you. We go on from here.') {
    this.holding = 0;
    this.touched = true;   // they did something on this very page. It is not thrown away before they have pressed Send
    await this.live?.stop(say);
    this.live = null;
    await this.page.setViewportSize({ width: 1280, height: 900 }).catch(() => {});
  }
  // Review: everything is filled in and read back, and now the person decides. Where they already helped on the page (a check, a sign-in), or where it can't be
  // opened a second time, the page stays open for a while and Send goes out at once. Otherwise it is closed, and filled in again when they come: that costs no memory
  async askSend(plan) {
    this.card = { plan, asks: [], agreements: [], stops: [] };
    if (!this.staysOpen()) { this.end('needs', 'review', this.no ? { why: `${this.no} Look at it and press Send.` } : undefined); return false; }
    return this.askCard();
  }
  staysOpen() { const { runner } = this; return (this.touched || !this.store.mayRestart(this.job)) && [...runner.sessions.values()].filter((each) => each !== this && each.holding).length < runner.mostWaiting; }
  // the card as it is now, with the page open behind it. True when the person pressed Send on it
  async askCard() {
    const { job } = this;
    Object.assign(job, { card: this.card, code: 'review' });
    this.holding = Date.now();
    const said = new Promise((done) => { this.asked = done; });
    this.save({ wait: 'review' });
    this.runner.notify(this.held.row.person, job.id, 'review');
    this.letGo();
    const yes = await Promise.race([said, this.over]);
    this.asked = null;
    if (!yes || this.gone) return false;
    delete job.card;
    Object.assign(job, { code: '', at: Date.now() });
    this.save();
    return true;
  }
  // nobody came. The browser is not kept for longer; the job waits without it, and opens again when the person does
  park() {
    if (!this.holding) return;
    const { job } = this, { code } = job;
    this.holding = 0;
    if (code === 'review') { this.end('needs', 'review'); return this.asked?.(false); }
    if (job.by === 'person' && job.step === 'SUBMITTING') return this.end('unconfirmed', 'noproof', { why: WHY.byhand });
    if (job.step === 'held' || job.step === 'needs') { this.save({ wait: job.step === 'needs' ? 'live' : '' }); return this.leave('end'); }
    if (code !== 'code') delete job.codeStep;   // the page tells by it that a code was what ran out of time
    if (job.step === 'SUBMITTING') return code === 'code' && codeOpen(job) ? this.noCode() : this.end('needs', 'nobody', { pressed: true });
    this.parked = true;
    this.end('needs', code);
  }
  // what the page says at this very moment, in its own words: { proof } the company has it, { asks } it still wants something from the person
  async pageSays() {
    const { job } = this, form = JSON.stringify(job.site.form);
    const look = async () => { try { await this.inject(); return await this.ask(`(() => { const site = Object.values(globalThis.applySites || {}).find((each) => each.host.test(location.hostname)) || {}; return { proof: applyProof.read(site, ${form}), asks: site.stop?.() || '', url: location.origin + location.pathname }; })()`); } catch (_) { return null; } };
    return await Promise.race([look(), sleep(2500)]) || {};   // on its way to another page, or stuck
  }
  // "I'm done": the page is looked at first. Never a guess, and an answer within three seconds
  async done() {
    const { job } = this, now = () => ({ ok: true, state: job.step });
    if (!this.holding || job.step !== 'SUBMITTING') return { ok: await this.finishLive() !== false, state: job.step };
    const said = await this.pageSays();
    if (!this.holding || job.step !== 'SUBMITTING') return now();
    if (said.proof) { this.inTurn(async () => this.proven(said)).catch(() => {}); return { ok: true, state: 'sent' }; }
    if (said.asks || !said.url) return { ok: false, reason: 'not yet' };
    return { ok: true, state: 'checking' };   // nothing is asked any more: the reader on the page goes on looking, and says how it ended
  }
  async proven({ proof, url }) {
    if (this.engine.DONE.has(this.job.step)) return;
    await this.lastPicture();
    if (this.holding) await this.release('Sent. You can close this page.');
    this.end('sent', '', { why: '', proof, proofUrl: url });
  }
  // the page still asks for the code. Only this, or a record without any code, proves that the company turned everything down so far
  // After a code has left us, or a hand was at the page, it also needs the company's new words that the code was wrong. Slow, silent or cut off is not an answer
  async stillAsked() {
    const { job } = this;
    if (this.posts?.size) return false;
    if (!codeOpen(job)) { const said = await this.refusal(); if (this.posts.size || !this.store.codeRefused(this.held, said)) return false; }
    return await Promise.race([this.page.evaluate(() => { const box = document.querySelector('fieldset#email-verification, #security-input-0'); return !!box && box.checkVisibility(); }).catch(() => null), sleep(3000).then(() => null)]) === true && codeOpen(job) && !this.posts.size;
  }
  // the company's own words that the last code was wrong, if they came after it was sent. From its answer, or from its page
  async refusal() { return this.turnedDown || await Promise.race([this.page.evaluate(CODE_WORDS).then(() => this.page.evaluate(() => window.__codeWords(false))).catch(() => ''), sleep(3000).then(() => '')]); }
  // what the page says now is old from here on: a code is about to go in, or the person's hand is at the page
  async codeMark() { this.turnedDown = ''; await Promise.race([this.page.evaluate(CODE_WORDS).then(() => this.page.evaluate(() => window.__codeWords(true))).catch(() => false), sleep(1500)]); }
  noCode() { if (!this.store.takeBack(this.held)) return this.unconfirmed('noproof'); this.held.copy = null; this.held.copied = false; this.job.clickedAt = 0; this.holding = 0; this.end('needs', 'nocode', this.store.get('select stop from jobs where id = ?', this.job.id)?.stop ? { why: 'You stopped this one. The code was not entered, so the company does not have your application.' } : undefined); }
  // the time for the code is over
  async codeOver() {
    const { job } = this, asked = !this.trying && await this.stillAsked();
    if (!this.holding || job.step !== 'SUBMITTING') return;
    await this.live?.stop('The time for this page is over.');
    this.holding = 0;
    if (asked || !this.trying && codeOpen(job)) return this.noCode();   // the store has the last word on it
    this.unconfirmed('noproof');
  }
  // "Send me a new code": Greenhouse has no button for it. The same application is filled in and submitted afresh, and that brings a new code. Only on their press, and only while the page still asks
  async newCode() {
    const { job } = this;
    if (!this.holding || job.code !== 'code' || job.step !== 'SUBMITTING') return { ok: false, reason: 'closed' };
    if (this.trying || job.codeStep?.trying) return { ok: false, reason: 'busy' };
    if ((job.codes || 0) >= 3) return { ok: false, reason: 'closed' };
    this.trying = true;
    try { if (!await this.stillAsked()) return { ok: false, reason: 'busy' }; await this.inTurn(async () => { if (this.holding && job.step === 'SUBMITTING') this.noCode(); }); } finally { this.trying = false; }
    return { ok: job.code === 'nocode', ...(job.code === 'nocode' ? {} : { reason: 'closed' }) };
  }
  // the page as it was at the end. It lies with the job, locked, and goes with it
  async lastPicture() { if (this.way) await Promise.race([this.shoot(), sleep(4000)]); }

  // ---- the code the company sent by email. The person types it on our page, we put it into the box and press the company's button, once each time ----
  async codeAsked() {
    const { job, page } = this, seen = await page.evaluate(() => { const boxes = [...document.querySelectorAll('[id^="security-input-"]')], one = boxes[0], more = document.querySelector('#email-verification')?.innerText.match(/from ([^\s<>()]+@[^\s<>()]+\.[a-z]+)/i)?.[1] || ''; return { length: boxes.length > 1 ? boxes.length : one?.maxLength > 0 ? one.maxLength : 0, letters: !(one?.inputMode === 'numeric' || one?.type === 'number'), from: more }; }).catch(() => ({ length: 0, letters: true, from: '' }));
    job.codeStep = { ...job.codeStep, tries: job.codeStep?.tries || 0, till: this.way?.until || Date.now() + this.runner.holdMs, to: String((job.plan || []).find(([ask, value]) => /e-?mail/i.test(ask) && /^\S+@\S+$/.test(value))?.[1] || this.packet?.profile?.email || '').slice(0, 200), kind: { length: seen.length, letters: seen.letters }, from: seen.from, says: '', trying: !!job.codeStep?.trying };
  }
  code({ code }) {
    const { job } = this, text = String(code ?? '').replace(/[\s-]/g, '');
    if (!this.holding || job.code !== 'code' || job.step !== 'SUBMITTING') return { ok: false, reason: 'closed' };
    if (job.codeStep?.till < Date.now()) return { ok: false, reason: 'late' };
    if (this.trying || job.codeStep?.trying || this.posts.size) return { ok: false, reason: 'busy' };
    if (!/^[a-z0-9]{1,20}$/i.test(text) || job.codeStep.kind.length && text.length !== job.codeStep.kind.length) return { ok: false, reason: 'fields' };
    const row = this.store.get('select stop from jobs where id = ?', job.id); if (row?.stop) return { ok: false, reason: 'closed' };
    if (this.store.halted) return { ok: false, reason: 'off' };   // stopped for everybody: the code is not used, and the page goes on waiting for it
    this.trying = true; this.triedAt = Date.now(); this.codeShut = false;
    Object.assign(job.codeStep, { trying: true, says: '' }); this.save({ wait: 'live', live: this.runner.address });   // on disk before the first letter goes in
    this.tryCode(text).catch(() => false).finally(() => { this.trying = false; });
    return { ok: true };
  }
  async tryCode(text) {
    const { job, page } = this, here = () => this.holding && job.step === 'SUBMITTING' && job.codeStep, still = () => page.evaluate(() => !!document.querySelector('fieldset#email-verification, #security-input-0')).catch(() => null);   // null: on its way to another page
    const wrong = (said = '', tries = 1) => { if (!here()) return; job.codeStep.tries += tries; job.codeStep.says = said; job.codeStep.trying = false; this.posted = 0; this.save({ wait: 'live', live: this.runner.address }); };
    const start = Date.now(), had = this.out?.length || 0; let typed = false;
    const halted = () => this.store.halted, left = () => this.way ? (this.out?.length || 0) > had : this.posted >= start;
    try {
      await this.codeMark();
      const boxes = page.locator('[id^="security-input-"]'), count = await boxes.count();
      if (count > 1) { await boxes.first().waitFor({ timeout: 4000 }); for (let i = 0; i < count; i++) { await boxes.nth(i).fill('', { timeout: 2000 }); } for (let i = 0; i < Math.min(count, text.length); i++) { await boxes.nth(i).focus({ timeout: 2000 }); if (halted()) return wrong('', 0); typed = i === Math.min(count, text.length) - 1; await page.keyboard.type(text[i]); } }
      else { await boxes.first().fill('', { timeout: 4000 }); if (text.length > 1) await boxes.first().pressSequentially(text.slice(0, -1), { timeout: 4000 }); if (halted()) return wrong('', 0); typed = true; await boxes.first().pressSequentially(text.at(-1), { timeout: 4000 }); }
      // some pages send by themselves after the last letter. We press only if nothing has left within a second
      for (const end = Date.now() + 1000; Date.now() < end && this.posted < start; ) await sleep(50);
      if (this.posted < start && await still() && !await page.evaluate(() => window.__codeSent)) {
        const button = await page.evaluateHandle(() => { const box = document.querySelector('fieldset#email-verification, #security-input-0'), form = box?.closest('form'), all = [...(box?.querySelectorAll('button') || []), ...(form?.querySelectorAll('button[type="submit"],input[type="submit"]') || [])]; return all.find((each) => each.checkVisibility() && /submit|verify|confirm|continue|send application/i.test(each.innerText || each.value) && !/re-?send|again/i.test(each.innerText)) || null; });
        if (button.asElement() && !halted()) await button.asElement().click({ timeout: 5000 });
      }
    } catch (_) { if (!typed && this.posted < start) return wrong('', 0); }   // it never got as far as the last letter
    // Only the company's own words, new since this try, say that the code was wrong. No answer is no answer: we go on looking until there is one, or until the time is over, and then nobody knows
    for (; here(); await sleep(300)) {
      if (halted() && !left()) { this.codeShut = true; return wrong('', 0); }   // halted after the last letter, and nothing has left: nothing of this try leaves any more either (fence)
      if (this.posts.size) continue;
      const said = await this.refusal();
      if (said && !this.posts.size && this.store.codeRefused(this.held, said)) return wrong(said.replace(/\s+/g, ' ').slice(0, 200));
    }
  }
  // "I am done" on the phone, for a page we can't read an end from
  finishLive() { return this.inTurn(async () => { if (!this.holding || !/^(held|needs)$/.test(this.job.step) && this.job.by !== 'person') return false; this.park(); return true; }); }
}

// In the page: what it says about the code. __codeWords(true) before a try: what stands there now is old. After it, only words that are new, or that went away and came back
const CODE_WORDS = `(() => { if (window.__codeWords) return;
  const old = new Map(), all = () => [...document.querySelectorAll('#email-verification-error, #submit-error, .helper-text--error, [role="alert"], fieldset#email-verification p, fieldset#email-verification div, fieldset#email-verification span')].filter((each) => each.checkVisibility()).map((each) => [each, each.textContent.trim()]).filter(([each, text]) => text.length < 400 && text && !/something went wrong/i.test(text) && (each.id === 'email-verification-error' || /\\bcode\\b/i.test(text) && /\\b(incorrect|invalid|wrong|expired|not match|n.t match|too many|exceeded|not valid|not correct)\\b/i.test(text)));
  new MutationObserver(() => { const now = new Map(all()); for (const [each, text] of old) if (now.get(each) !== text) old.delete(each); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
  addEventListener('submit', () => { window.__codeSent = true; }, true);
  window.__codeWords = (before) => { if (before) { old.clear(); window.__codeSent = false; for (const [each, text] of all()) old.set(each, text); return ''; } return all().find(([each, text]) => old.get(each) !== text)?.[1] || ''; };
})()`;

// What the page's scripts may say. The same names as pageMessages in the extension's auto-worker.js
const PAGE = {
  async 'auto.claim'() {
    const { job, engine } = this;
    if (engine.DONE.has(job.step) && job.by !== 'person' || new URL(this.link).hostname !== job.site.host) return null;
    if (job.turning) job.moving = true;   // whatever loads now is what came after our "Next", never a fresh start
    else if (job.step === 'filling' && !job.moving && !this.store.mayRestart(job)) { this.turned(); return null; }
    const place = () => ({ title: job.title, company: job.company, form: job.site.form, key: job.site.key, pages: job.pages || 0, nonce: job.nonce, number: 1, of: 1, quiet: true, detail: true, check: true });   // check: the person looks at everything first, so what is open is read in full
    const may = engine.arrive(job, this.link);
    if (may.end) { this.end('needs', may.end); return null; }
    if (may.mode !== 'fill') return { ...place(), ...may };
    const no = this.store.permit(this.held) || (this.store.halted ? 'off' : '');
    if (no) { this.end('needs', no); return null; }   // taken back or stopped while the page was opening: nothing of theirs reaches it
    if (this.holding) { await this.release(); job.code = ''; }   // a sign-in that brought a new page
    this.save();
    if (this.way && !this.withheld && !this.store.fileMay(this.held, this.packet)) this.withheld = true;   // taken back while the page was opening
    if (this.way && !this.withheld && !job.fileOut) { job.fileOut = Date.now(); this.save(); }   // from here on the file is in the page's hands: both systems take it the moment it is attached
    const { facts, agreed = [], give, standing, ...packet } = this.packet = this.store.unfilled(this.held, this.packet);
    if (this.withheld) { delete packet.resume; delete packet.letter; }   // only their answers go to the filler. Ticks and signatures are page-more.js's, word for word
    return { ...place(), mode: 'fill', resumeIn: !!job.resumeIn, fileAsked: !!job.fileAsked, packet: { ...packet, facts, agreed: agreed.filter((each) => each.kind === 'own') } };
  },
  async 'auto.alive'(message) { if (this.mine(message)) this.job.at = Date.now(); },
  async 'auto.files'({ files }) { for (const each of files || []) this.files?.add(String(each)); },
  async 'auto.hidden'({ traps }) { const n = new Map(); for (const each of Array.isArray(traps) ? traps.slice(0, 200) : []) if (TRAPS.includes(each)) n.set(each, (n.get(each) || 0) + 1); if (n.size) this.store.effort(this.held.row.person, this.job.id, { stop: 'left:' + [...n].map(([why, count]) => `${count}-${why.replace(/ /g, '-')}`).join(',') }); },   // fields nobody can see, left as they were
  async 'auto.page'(message) { if (this.mine(message) && this.job.press) this.looks[this.job.pages || 0] = await this.look(); if (this.mine(message) && this.store.halted) { this.end('needs', 'off'); return { go: false }; } if (!this.mine(message) || !this.engine.turnPage(this.job, message)) return { go: false }; Object.assign(this.job, { turning: !this.onlyFills(), nexted: true }); this.save(); await this.runner.hooks.turning?.(this); return { go: true }; },
  async 'auto.form'() { if (this.job.turning && this.job.step === 'filling') { this.job.turning = false; this.save(); } },   // page-more.js: the form goes on
  async 'auto.here'(message) { if (this.mine(message)) { Object.assign(this.job, { moving: false, at: Date.now() }); this.save(); } },
  async 'auto.seen'() { return { ok: true }; },   // the filler asks before the send button if they have seen it all. That is decided in one place only: the gate, right below
  async 'auto.ready'(message) {
    const { job, runner } = this, ready = () => this.inTurn(async () => {
      if (!this.mine(message) || job.step !== 'filling') return { press: false };
      if (this.onlyFills()) { this.end('needs', 'at-review'); return { press: false, why: job.why }; }   // whatever its page asks for
      const plan = [...(job.earlier || []), ...message.plan];
      if (untrue(plan)) { this.end('needs', 'honest'); return { press: false, why: job.why }; }
      const applies = await this.applies();
      this.held.copy = { ...this.copy(plan), leftEmpty: await this.ask('applyFill.empty()').catch(() => null) || [] }; this.held.copied = false;
      const yes = await this.store.claim(this.held, message, { runner: '0.1' }, applies);
      if (!yes.ok) this.held.copy = null;
      if (yes.reason === 'lost') { this.drop('lost'); return { press: false }; }
      if (yes.reason === 'review' && this.way) await this.shoot();
      if (yes.reason === 'review') { await this.ask("applyFill.sure = ''").catch(() => {}); return { ask: plan }; }
      if (!yes.ok) { this.end('needs', yes.reason, { gate: yes.reason }); return { press: false, why: job.why }; }
      await runner.hooks.submitting?.(this);
      const back = this.store.cancel(this.held);
      if (back) { this.end('needs', back); return { press: false, why: job.why }; }
      if (this.store.one(job.id)?.job.nonce !== job.nonce) return { press: false };   // read back from disk: no record, no click
      return { press: true, token: yes.token, expiresAt: Math.min(yes.expiresAt, Date.now() + 10000), until: job.clickedAt + this.engine.CONFIRM_MS };
    });
    const first = await ready();
    if (!first?.ask) return first;
    const second = await this.askSend(first.ask) ? await ready() : null;
    return second?.press ? second : { press: false };
  },
  async 'auto.detail'(message) {
    this.runner.hooks.detail?.(this, message);
    // Some questions stop every time, whatever was answered before. The person does those on the page itself. "I filled this in myself" is one of them: we did, and a tick from here would not be true
    const { agreed = [] } = this.packet, told = new Set(agreed.filter((each) => each.kind === 'own').map((each) => each.ask)), asks = message.asks || [], again = asks.filter((each) => told.has(each.ask)).map((each) => each.ask);
    const ticked = (each) => asksAboutUs(each.ask) || asksAboutUs(each.text) || agreed.some((one) => one.ask === each.ask && one.text === each.text), agreements = message.agreements || [];
    const short = (text, most = 300) => String(text).slice(0, most);
    this.card = { plan: [...(this.job.earlier || []), ...(message.plan || message.rows || [])].map(([ask, value]) => [String(ask), String(value)]).slice(0, 400),
      asks: asks.filter((each) => !told.has(each.ask)).slice(0, 60).map(({ ask, note, kind, options, max, now, paper, ...how }) => ({ ...shown(how), ...(now ? { now: short(now, 2000) } : {}), ...(paper ? { paper: short(paper, 300) } : {}), ...(note ? { note: short(note, 2000) } : {}), ask: short(ask, 6000), kind, options: (options || []).slice(0, 300).map((each) => short(each)), max: max > 0 ? max : 0 })),
      agreements: agreements.filter((each) => !ticked(each)).slice(0, 20),
      ...(message.more === true ? { more: true } : {}),
      stops: [...again, ...agreements.filter(ticked).map((each) => each.ask), ...(message.stops || [])].slice(0, 40).map((each) => short(each)) };
  },
  // Questions on a later page. That page can't be opened a second time, so it stays open while they answer, and is filled in again where it stands
  async 'auto.answers'(message) {
    const { job, card } = this;
    if (!(await this.inTurn(async () => this.mine(message) && job.step === 'filling' && card && card.asks.length + card.agreements.length > 0 && this.staysOpen()))) return null;
    if (!(await this.askCard())) return null;
    return this.inTurn(async () => {
      this.packet = this.store.one(job.id)?.packet();   // what they pressed Send on, written down in the same step as their Send
      if (!this.packet) return null;
      job.approved = await this.engine.approvalOf(this.packet, Date.now());
      this.save();
      const { given, facts, agreed = [] } = this.packet;
      return { packet: { given, facts, agreed: agreed.filter((each) => each.kind === 'own') }, agreed: agreed.filter((each) => each.kind !== 'own') };
    });
  },
  async 'auto.end'(message) {
    const { job } = this;
    if (!this.mine(message)) return null;
    if (this.withheld && message.end === 'needs' && /^(question|resume)$/.test(message.code)) { await this.preview(); return { ok: true }; }
    // The form is gone and its page says thank you, before we pressed anything: it sent by itself, in a way we did not see. Nobody knows what arrived, so it is never opened again
    if (message.code === 'no-form' && this.way && job.step !== 'SUBMITTING' && (await this.pageSays()).proof) { this.store.note(this.held, 'next'); this.unconfirmed('early', { why: WHY.early }); return { ok: true }; }
    if (message.code === 'no-form' && refusedWords(await this.page.evaluate(() => document.body?.innerText || '').catch(() => ''))) { this.chromeOnly('its page says no to programs'); return null; }
    const said = this.engine.ending(job, message, this.link);
    if (said?.note) this.store.note(this.held, 'next');
    if (!said?.step) return null;
    // they pressed Submit themselves and the page wants something else first: it is still their page
    if (job.by === 'person' && said.step !== 'sent' && said.step !== 'held') { this.hold(said.step === 'needs' ? 'sign' : 'look'); return { ok: true }; }
    if (job.step === 'SUBMITTING') await this.lastPicture();
    if (this.holding) await this.release(said.step === 'sent' ? 'Sent. You can close this page.' : 'We go on from here.');
    // "Not pressed", or the page did not take it, and every post that left for the company's system was turned down, or none left at all: the company has nothing, for certain. Then the mark "sent" goes, or this job
    // would say "You already applied" for ever. Right before the end: from there on nothing is let out any more
    // What Autopilot started by itself keeps the mark after a refusal: nobody would have read this before the next try
    if (message.end === 'refused' && said.more && this.way && this.out?.length) said.more.why = `${said.more.why} It may have arrived anyway. Check your email before you send it again.`.trim();
    if (/^(notpressed|refused)$/.test(message.end) && job.step === 'SUBMITTING' && this.way && !job.by && !(message.end === 'refused' && job.consent?.kind === 'rules')) { await Promise.race([Promise.all((this.out || []).map((each) => each.answer)), sleep(2000)]); if (job.step === 'SUBMITTING' && (this.out || []).every((each) => each.no)) this.store.unpressed(this.held); }
    if (said.step === 'unconfirmed') this.unconfirmed(said.code, said.more); else this.end(said.step, said.code, said.more);
    return { ok: true };
  },
  // a sign-in, a code or a check
  async 'auto.block'(message) {
    if (!this.mine(message) || !Object.hasOwn(WHY, String(message.code))) return { wait: false };
    if (this.onlyFills()) return { wait: false };   // no page is held open for a password: the page says why, and the job ends
    this.job.moving = this.job.step === 'filling';   // after a sign-in the page may come back under another address, and that is no fresh start
    if (message.code === 'code' && this.job.step === 'SUBMITTING') await this.codeAsked();
    this.hold(message.code);
    return { wait: true };
  },
  async 'auto.freed'(message) { if (!this.mine(message) || !this.holding) return; await this.release(); Object.assign(this.job, { moving: false, code: '', at: Date.now() }); this.save(); },
  async 'auto.wait'(message) { await sleep(Math.min(5000, Math.max(0, +message.ms || 0))); return true; },
  async 'auto.takeover'(message) { if (this.mine(message) && this.job.step !== 'SUBMITTING') this.end('needs', 'takeover'); },
  // the person pressed the company's own Submit in the live view. It counts as sent from now on, whatever the page says
  // A form that sends itself once a check is done is no press: only a real click on the button counts (Enter in a field makes one too), right after their tap or their Enter
  async 'auto.byhand'({ how }) {
    const { job } = this;
    if (how !== 'click' || !this.byHandNow() || this.store.halted) return;
    if (!this.holding || Date.now() - (this.pressedAt || 0) < 1500) return;
    this.pressedAt = Date.now();
    // the mark "sent" is on disk first. Only then does the fence see SUBMITTING and let the post go
    this.store.note(this.held, 'person');
    Object.assign(job, { step: 'SUBMITTING', by: 'person', clickedAt: Date.now(), endedAt: 0, nonce: job.nonce || crypto.randomUUID() });
    this.save({ wait: 'live', live: this.runner.address });
    setTimeout(() => { if (!this.gone && job.step === 'SUBMITTING') this.inject(true).catch(() => {}); }, 1500);   // reads the receipt, presses nothing
  }
};
