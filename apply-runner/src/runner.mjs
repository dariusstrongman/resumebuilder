import fs from 'node:fs';
import path from 'node:path';
import { Live } from './live.mjs';
import { AGENT, refusedStatus, refusedWords, robotsAllow, untrue, WHY } from './rules-server.mjs';

// Takes jobs from the queue. Each one gets a browser of its own, started for it and thrown away after it. What happens on the page is the
// extension's own scripts; this file is only what Chrome's extension worker is for them there: it answers their messages and keeps the time.
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const WORLD = 'apply', LOCK = 'https://way-out.invalid/runner-lock';
// The browser gets no proxy and no key from us. A proxy in the environment beats --no-proxy-server on some machines, and then it would leave this one
const bare = (temp) => ({ ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/proxy|runner|key|token|secret/i.test(name))), TMPDIR: temp, HOME: temp });
// our bridge (see extension/src-apply/apply/bridge.js). It lives in a world of its own next to the page: the page's scripts can't see or call it
const BRIDGE = `globalThis.applyBridge = (() => { let n = 0; const open = new Map(), ears = [];
  return { say: (message) => new Promise((done) => { open.set(++n, done); applySay(JSON.stringify({ n, message })); }), hear: (work) => { ears.push(work); },
    answer: (at, value) => { open.get(at)?.(value); open.delete(at); }, tell: (message) => { for (const work of ears) work(message); } }; })();`;

export class Runner {
  // local: the port of the fake company server. This prototype has no other way out: without it nothing starts, and every name leads there
  constructor({ store, engine, chromium, local, name = `runner-${process.pid}`, slots = 4, perHost = 2, holdMs = 10 * 60000, mostWaiting = slots, address = '', temp, notify = () => {}, sandbox = true, robots = true, args = [], hooks = {} }) {
    if (!Number.isInteger(local) || local < 1) throw new Error('This prototype only runs against the fake company server on this machine');
    Object.assign(this, { store, engine, chromium, local, name, slots, perHost, holdMs, mostWaiting, address, temp, notify, sandbox, robots, args, hooks, sessions: new Map(), robotsSeen: new Map(), done: 0 });
    this.sweep();
    fs.rmSync(this.folder, { recursive: true, force: true });
    fs.mkdirSync(this.folder, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(this.folder, 'pid'), String(process.pid));
  }
  // the browsers' folders a crash left behind, of this runner or of another one on this machine that is not alive any more
  sweep() {
    for (const each of fs.existsSync(this.temp) ? fs.readdirSync(this.temp) : []) {
      const folder = path.join(this.temp, each);
      try { process.kill(+fs.readFileSync(path.join(folder, 'pid'), 'utf8'), 0); } catch (error) { if (error.code !== 'EPERM') fs.rmSync(folder, { recursive: true, force: true }); }
    }
  }
  get folder() { return path.join(this.temp, this.name); }
  start() {
    this.going = true;
    this.beat = setInterval(() => this.pulse(), Math.ceil(this.store.lease / 6));
    this.pulse();
    this.line = Array.from({ length: this.slots }, () => this.slot());
    return this;
  }
  pulse() {
    const ids = [...this.sessions.keys()], kept = new Set(this.store.beat(this.name, ids));
    for (const id of ids) if (!kept.has(id)) this.sessions.get(id)?.drop('lost');   // we were away too long and somebody else has it. Hands off
    this.store.recover();
    if (!this.purged || Date.now() - this.purged > 60000) { this.purged = Date.now(); this.store.purge(); this.sweep(); }
  }
  async slot() {
    while (this.going) {
      let held = null;
      try { held = this.store.take(this.name, this.perHost); } catch (error) { this.hooks.error?.(error); }
      if (!held) { await sleep(300); continue; }
      const session = new Session(this, held);
      this.sessions.set(held.job.id, session);
      // a job that waits for the person keeps its browser, but not its place in the line
      await Promise.race([session.run().catch((error) => { this.hooks.error?.(error); }), session.waits]);
    }
  }
  async stop() { this.going = false; clearInterval(this.beat); await Promise.all([...this.sessions.values()].map((each) => each.drop('stopping'))); await Promise.all(this.line || []); fs.rmSync(this.folder, { recursive: true, force: true }); }
}

// seen: { rows: [[question, value]], free: [question] }. free is what they agreed to: its value is a tick, or their own words
const flat = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const lines = (rows) => rows.map(([ask, value]) => flat(ask) + '\n' + flat(value));
export function allSeen(rows, seen) {
  if (!seen) return false;
  const free = new Set(seen.free.map(flat)), told = (list) => list.filter(([ask]) => !free.has(flat(ask))), known = new Set(lines(seen.rows)), now = new Set(lines(rows));
  return lines(told(rows)).every((each) => known.has(each)) && lines(told(seen.rows)).every((each) => now.has(each));
}

class Session {
  constructor(runner, held) {
    Object.assign(this, { runner, held, job: held.job, store: runner.store, engine: runner.engine, turn: Promise.resolve() });
    this.waits = new Promise((done) => { this.letGo = done; });
    this.over = new Promise((done) => { this.finished = done; });
  }
  save(more) { this.store.write(this.runner.name, this.held, more); }
  inTurn(work) { const run = this.turn.then(() => this.gone ? null : work()); this.turn = run.catch(() => {}); return run; }

  async run() {
    const { job, runner } = this;
    try {
      const { state } = this.store.switchOf(job.site.id, job.site.host);
      if (state !== 'on') return this.end('needs', state === 'chrome' ? 'chrome-only' : 'server-off');
      this.packet = this.held.packet();
      if (!this.packet) return this.end('needs', 'broken');
      if (this.store.known(this.held)) return this.end('needs', 'duplicate');
      for (;;) {
        this.engine.begin(job);
        this.save();
        this.again = false;
        await this.attempt();
        if (!this.again || this.gone) return;
        if (job.tries >= this.engine.TRIES) return this.end('needs', 'stuck');
      }
    } catch (error) {
      if (!this.gone && error.message !== 'lost') { runner.hooks.error?.(error); try { if (job.step === 'SUBMITTING') this.unconfirmed('cut'); else if (!this.engine.DONE.has(job.step)) this.end('needs', 'stuck'); } catch (_) { /* recover() does it */ } }
    } finally {
      await this.close();
      runner.sessions.delete(job.id);
      runner.done++;
      this.letGo();
    }
  }
  // one browser, from the start to its end
  async attempt() {
    const { job, runner } = this;
    const temp = fs.mkdtempSync(path.join(runner.folder, 'job-'));
    this.temp = temp;
    const ended = new Promise((done) => { this.leave = done; });
    try {
      this.browser = await runner.chromium.launch({ headless: true, chromiumSandbox: runner.sandbox, env: bare(temp),
        args: ['--no-proxy-server', `--host-resolver-rules=MAP * 127.0.0.1:${runner.local}`, '--disable-dev-shm-usage', '--renderer-process-limit=2', '--disk-cache-size=1', ...runner.args], timeout: 60000 });
      runner.hooks.browser?.(this);
      const plain = await this.browser.newContext();
      const agent = await plain.newPage().then((page) => page.evaluate(() => navigator.userAgent));
      await plain.close();
      const context = await this.browser.newContext({ userAgent: `${agent} ${AGENT}`, viewport: { width: 1280, height: 900 }, acceptDownloads: false, ignoreHTTPSErrors: true });   // the fake server's own certificate. Goes away with "local"
      const page = this.page = await context.newPage(), cdp = this.cdp = await context.newCDPSession(page);
      this.browser.on('disconnected', () => this.leave('crash'));
      page.on('crash', () => this.leave('crash'));
      page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));
      page.on('response', (response) => { if (response.request().isNavigationRequest() && response.frame() === page.mainFrame() && refusedStatus(response.status()) || response.request().method() === 'POST' && new URL(response.url()).host === job.site.host && [403, 429].includes(response.status())) this.refused(); });
      // The lock of the prototype: a name that can't exist has to be answered by the fake company server. If anything else answers, or nothing, no page is opened
      const lock = await page.goto(LOCK, { timeout: 20000 }).then((reply) => reply.text(), () => '');
      if (lock !== 'fake company server') throw new Error('The browser does not reach the fake company server. Nothing was opened');
      if (!(await this.allowed(page))) return this.chromeOnly('robots.txt asks programs to stay away');
      await cdp.send('Runtime.enable'); await cdp.send('Page.enable');
      await cdp.send('Runtime.addBinding', { name: 'applySay', executionContextName: WORLD });
      cdp.on('Runtime.bindingCalled', ({ name, payload, executionContextId }) => { if (name === 'applySay' && executionContextId === this.world) this.heard(payload, executionContextId); });
      page.on('load', () => { this.inject().catch(() => {}); });
      job.at = Date.now();
      page.goto(job.site.form, { waitUntil: 'commit', timeout: 60000 }).catch(() => {});
      this.clock = setInterval(() => this.watch(), 1000);
      const why = await ended;
      if (why === 'crash') this.crashed();
    } finally { clearInterval(this.clock); await this.close(); }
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
  async drop(why) { this.gone = why; this.leave?.('drop'); await this.close(); }   // no goodbye to the database: the next runner's recover() decides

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
    for (const expression of [BRIDGE + (fresh ? 'delete globalThis.applyAuto;' : ''), ...this.engine.scripts(this.job.site.id)]) await this.cdp.send('Runtime.evaluate', { contextId: executionContextId, expression });
  }
  async heard(payload, world) {
    let n, message;
    try { ({ n, message } = JSON.parse(payload)); } catch (_) { return; }
    const work = Object.hasOwn(PAGE, message?.type) && PAGE[message.type];
    const slow = message?.type === 'auto.wait';
    const value = work ? await (slow ? work.call(this, message) : this.inTurn(() => work.call(this, message))).catch((error) => { if (error.message === 'lost') this.drop('lost'); else this.runner.hooks.error?.(error); return null; }) : null;
    if (this.world === world) this.cdp?.send('Runtime.evaluate', { contextId: world, expression: `applyBridge.answer(${+n}, ${JSON.stringify(value ?? null)})` }).catch(() => {});
  }
  get link() { return this.page.url(); }
  mine(message) { return message.nonce === this.job.nonce && !this.engine.DONE.has(this.job.step); }

  // ---- how it ends ----
  end(step, code, more) {
    this.engine.finish(this.job, step, code, more);
    if (WHY[code] && !more?.why) this.job.why = WHY[code];
    // the person checks every one: what is filled in, what is open and what they have to agree to go on one screen, and the browser closes
    const detail = this.job.detail;
    if (this.job.check && code === 'question' && detail && !detail.asks.length && !detail.agrees.length && !detail.stops.length) detail.stops = (this.job.asks || []).slice(0, 40);   // the page did not take an answer
    if (this.job.check && step === 'needs' && /^(question|check)$/.test(code) && detail && !detail.stops.length && (code === 'check' || detail.asks.length || detail.agrees.length)) {
      Object.assign(this.job, { code: 'check', why: WHY.check });
      delete this.job.earlier;
      this.save({ wait: 'check' });
      this.runner.notify(this.held.row.person, this.job.id, 'check');
      return this.leave?.('end');
    }
    delete this.job.earlier;
    const answers = step === 'needs' && code === 'question' && this.job.detail?.asks.length && !this.job.detail.stops.length;
    const own = step === 'needs' && code === 'question' && this.job.detail?.stops.length, park = step === 'needs' && this.parked;
    if (own && !this.job.detail.asks.length) { this.job.code = 'sign'; this.job.why = WHY.sign; }
    // the page stays open for the person: to sign and send it themselves, or to enter the employer's code
    if (own && !this.job.detail.asks.length || step === 'held') { this.hold(this.job.code); return; }
    this.save({ wait: answers || own ? 'answer' : park ? 'live' : '' });
    if (step === 'needs') this.runner.notify(this.held.row.person, this.job.id, code);
    this.leave?.('end');
  }
  unconfirmed(code, more) { this.end('unconfirmed', code, more); this.store.holdBack(this.held); }
  refused() {   // the site said no to a server. Before the click that ends it. After it, nobody knows
    if (this.holding || this.job.by === 'person' || this.engine.DONE.has(this.job.step)) return;
    this.inTurn(async () => { this.mark('it refused our server'); if (this.job.step !== 'SUBMITTING') this.end('needs', 'chrome-only'); }).catch(() => {});
  }
  chromeOnly(why) { this.mark(why); this.end('needs', 'chrome-only'); }
  mark(why) { this.store.setSwitch('host:' + this.store.box.mark('', this.job.site.host), 'chrome', why); }
  crashed() {
    if (this.gone || this.engine.DONE.has(this.job.step)) return;
    if (this.job.step === 'SUBMITTING') this.unconfirmed('cut'); else this.again = true;
  }
  watch() {
    const { job, engine } = this;
    if (this.gone || !this.page) return;
    if (this.holding) {
      const quiet = Date.now() - Math.max(this.holding, this.live?.used || 0);
      if (quiet > this.runner.holdMs) this.inTurn(async () => this.park()).catch(() => {});
      job.at = Date.now(); job.startedAt += 1000; if (job.clickedAt) job.clickedAt += 1000;   // our clocks stand still while it is the person's turn
      return;
    }
    if (engine.DONE.has(job.step)) return;
    if (this.store.get('select stop from jobs where id = ?', job.id)?.stop && job.step !== 'SUBMITTING') return void this.inTurn(async () => { if (job.step !== 'SUBMITTING') this.end('needs', 'stopped'); }).catch(() => {});
    if (job.step === 'SUBMITTING') { if (Date.now() - job.clickedAt > engine.CONFIRM_MS + 15000) this.inTurn(async () => this.unconfirmed('cut')).catch(() => {}); return; }
    if (engine.tooSlow(job)) return void this.inTurn(async () => this.end('needs', 'slow')).catch(() => {});
    if (engine.jammed(job)) { this.again = true; this.leave('jam'); }
  }

  // ---- the person's turn: the page stays as it is, and they see it on their phone ----
  hold(code) {
    const { runner } = this, waiting = [...runner.sessions.values()].filter((each) => each !== this && each.holding).length;
    this.holding = Date.now();
    if (waiting >= runner.mostWaiting && !this.live && this.job.step !== 'held' && this.job.step !== 'SUBMITTING') { this.job.code = code; return this.park(); }   // no memory for one more. It opens again when they come
    this.live = this.live || new Live(this.page, this.cdp);
    this.job.code = code;
    this.save({ wait: 'live', live: this.runner.address });
    this.runner.notify(this.held.row.person, this.job.id, code);
    this.letGo();
    if (/^(code|employer)$/.test(code)) this.runner.hooks.code?.(this);   // the mailbox, when there is one (deploy/)
  }
  async release(say = 'Thank you. We go on from here.') {
    this.holding = 0;
    await this.live?.stop(say);
    this.live = null;
    await this.page.setViewportSize({ width: 1280, height: 900 }).catch(() => {});
  }
  // nobody came. The browser is not kept for longer; the job waits without it, and opens again when the person does
  park() {
    if (!this.holding) return;
    const { job } = this, { code } = job;
    this.holding = 0;
    if (job.by === 'person' && job.step === 'SUBMITTING') return this.end('unconfirmed', 'noproof', { why: WHY.byhand });
    if (job.step === 'held' || job.step === 'needs') { this.save({ wait: job.step === 'needs' ? 'live' : '' }); return this.leave('end'); }
    if (job.step === 'SUBMITTING') return this.end('needs', 'nobody', { pressed: true });
    this.parked = true;
    this.end('needs', code);
  }
  // "I am done" on the phone, for a page we can't read an end from
  finishLive() { return this.inTurn(async () => { if (!this.holding || !/^(held|needs)$/.test(this.job.step) && this.job.by !== 'person') return false; this.park(); return true; }); }
}

// What the page's scripts may say. The same names as pageMessages in the extension's auto-worker.js
const PAGE = {
  async 'auto.claim'() {
    const { job, engine } = this;
    if (engine.DONE.has(job.step) && job.by !== 'person' || new URL(this.link).hostname !== job.site.host) return null;
    const place = () => ({ title: job.title, company: job.company, form: job.site.form, key: job.site.key, pages: job.pages || 0, nonce: job.nonce, number: 1, of: 1, quiet: true, detail: true, check: !!job.check });
    const may = engine.arrive(job, this.link);
    if (may.end) { this.end('needs', may.end); return null; }
    if (may.mode !== 'fill') return { ...place(), ...may };
    if (this.holding) { await this.release(); job.code = ''; }   // a sign-in that brought a new page
    this.save();
    const { facts, ...packet } = this.packet;
    return { ...place(), mode: 'fill', resumeIn: !!job.resumeIn, packet: { ...packet, facts } };
  },
  async 'auto.alive'(message) { if (this.mine(message)) this.job.at = Date.now(); },
  async 'auto.page'(message) { if (!this.mine(message) || !this.engine.turnPage(this.job, message)) return { go: false }; this.save(); return { go: true }; },
  async 'auto.here'(message) { if (this.mine(message)) { Object.assign(this.job, { moving: false, at: Date.now() }); this.save(); } },
  async 'auto.ready'(message) {
    const { job, runner } = this;
    if (!this.mine(message) || job.step !== 'filling') return { press: false };
    const plan = [...(job.earlier || []), ...message.plan];
    if (untrue(plan)) { this.end('needs', 'honest'); return { press: false, why: job.why }; }
    const yes = await this.store.claim(runner.name, this.held, message, { runner: '0.1' });
    if (yes.reason === 'lost') { this.drop('lost'); return { press: false }; }
    if (!yes.ok) { this.end('needs', yes.reason, { gate: yes.reason }); return { press: false, why: job.why }; }
    await runner.hooks.submitting?.(this);
    if (this.store.one(job.id)?.job.nonce !== job.nonce) return { press: false };   // read back from disk: no record, no click
    return { press: true, token: yes.token, expiresAt: Math.min(yes.expiresAt, Date.now() + 10000), until: job.clickedAt + this.engine.CONFIRM_MS };
  },
  // Everything is filled in. Has the person seen every line of it? A new line, another value or a missing one, and they look again
  async 'auto.seen'(message) {
    const { job } = this;
    if (!this.mine(message) || job.step !== 'filling') return { ok: false };
    const rows = [...(job.earlier || []), ...message.plan];
    if (untrue(rows)) { this.end('needs', 'honest'); return { ok: false }; }
    if (allSeen(rows, job.seen) || job.alone && !job.seen) return { ok: true };   // alone: nothing is open, and they chose a mode where that may go
    job.detail = { rows, asks: [], agrees: [], stops: [] };
    this.end('needs', 'check');
    return { ok: false };
  },
  async 'auto.detail'(message) {
    // Some questions stop every time, whatever was answered before ("Did a bot fill this in?"). The person answers those on the page itself
    const told = new Set(this.job.check ? [] : this.packet.given.map((each) => each.ask)), again = (message.asks || []).filter((each) => told.has(each.ask)).map((each) => each.ask);
    const line = (text, most) => String(text ?? '').slice(0, most);
    this.job.detail = { rows: [...(this.job.earlier || []), ...(message.rows || [])].slice(0, 400),
      agrees: (message.agrees || []).slice(0, 20).map(({ ask, text, kind, options, links }) => ({ ask: line(ask, 2000), text: line(text, 12000), kind: /^(tick|choice|sign)$/.test(kind) ? kind : 'tick', options: (options || []).slice(0, 12).map((each) => line(each, 300)), links: (links || []).slice(0, 12).filter((each) => /^https?:/.test(each.url)).map((each) => ({ text: line(each.text, 200), url: line(each.url, 2000) })) })),
      asks: (message.asks || []).filter((each) => !told.has(each.ask)).slice(0, 60).map(({ ask, kind, options, max, now }) => ({ ...(now ? { now: String(now).slice(0, 2000) } : {}), ask: String(ask).slice(0, 2000), kind, options: (options || []).slice(0, 80).map((each) => String(each).slice(0, 300)), max: max > 0 ? max : 0 })), stops: [...again, ...(message.stops || [])].slice(0, 40).map((each) => String(each).slice(0, 300)) };
  },
  async 'auto.end'(message) {
    const { job } = this;
    if (!this.mine(message)) return null;
    if (message.code === 'no-form' && refusedWords(await this.page.evaluate(() => document.body?.innerText || '').catch(() => ''))) { this.chromeOnly('its page says no to programs'); return null; }
    const said = this.engine.ending(job, message, this.link);
    if (said?.note) this.store.note(this.held, 'next');
    if (!said?.step) return null;
    // they pressed Submit themselves and the page wants something else first: it is still their page
    if (job.by === 'person' && said.step !== 'sent' && said.step !== 'held') { this.hold(said.step === 'needs' ? 'sign' : 'look'); return { ok: true }; }
    if (this.holding) await this.release('Sent. You can close this page.');
    if (said.step === 'unconfirmed') this.unconfirmed(said.code, said.more); else this.end(said.step, said.code, said.more);
    return { ok: true };
  },
  // a sign-in, a code or a check
  async 'auto.block'(message) {
    if (!this.mine(message) || !Object.hasOwn(WHY, String(message.code))) return { wait: false };
    this.job.moving = this.job.step === 'filling';   // after a sign-in the page may come back under another address, and that is no fresh start
    this.hold(message.code);
    return { wait: true };
  },
  async 'auto.freed'(message) { if (!this.mine(message) || !this.holding) return; await this.release(); Object.assign(this.job, { moving: false, code: '', at: Date.now() }); this.save(); },
  async 'auto.wait'(message) { await sleep(Math.min(5000, Math.max(0, +message.ms || 0))); return true; },
  async 'auto.takeover'(message) { if (this.mine(message) && this.job.step !== 'SUBMITTING') this.end('needs', 'takeover'); },
  // the person pressed the company's own Submit in the live view. It counts as sent from now on, whatever the page says
  async 'auto.byhand'() {
    const { job } = this;
    if (!this.holding || Date.now() - (this.pressedAt || 0) < 1500) return;
    this.pressedAt = Date.now();
    this.store.note(this.held, 'person');
    Object.assign(job, { step: 'SUBMITTING', by: 'person', clickedAt: Date.now(), endedAt: 0, nonce: job.nonce || crypto.randomUUID() });
    this.save({ wait: 'live', live: this.runner.address });
    setTimeout(() => { if (!this.gone && job.step === 'SUBMITTING') this.inject(true).catch(() => {}); }, 1500);   // reads the receipt, presses nothing
  }
};
