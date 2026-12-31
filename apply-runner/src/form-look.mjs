import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { AGENT, refusedStatus, refusedWords } from './rules-server.mjs';
import { robotsFine } from './runner.mjs';
import { boardOf } from './store.mjs';
import { mayGo } from './way.mjs';

// Does this company's form have a place for a cover letter? Asked before the resume is ordered, so that both are made in one go.
// It opens the page as the runner does, reads, and closes it. It knows nothing about the person but whose way it uses: no name, no answer and no file ever comes in here. It fills in nothing, presses nothing, and every request
// that is more than reading (POST and the like) stops here, whoever it is for. A bot check, a sign-in or a code page ends it at once.
// -> { ok: true, letter: 'file' | 'text' | '', ask, max } or { ok: false, why }. why: 'closed' | 'refused' | 'check' | 'account' | 'code' | 'unread', or 'later': no room, or something of ours is off. Then nothing was opened, or it was stopped
const sleep = (ms) => new Promise((done) => setTimeout(done, ms)), LOCK = 'https://way-out.invalid/runner-lock', WORLD = 'look';
// in the page, in a world of its own. The same reader that fills the form in later
const READ = `(() => {
  const { formOf, collect, decide, norm, site } = applyFill, seen = (el) => { const box = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.height > 60 && box.width > 60 && box.top > -500; };
  const stop = site.stop?.() || ([...document.querySelectorAll('iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="arkoselabs"]')].some((frame) => (/challenge|bframe|turnstile|cloudflare|arkose/i.test(frame.src + frame.title) || /anchor|checkbox/i.test(frame.src) && !/size=invisible/i.test(frame.src)) && seen(frame)) ? 'captcha' : '');
  if (stop) return { stop };
  if (site.closed?.() || site.ended?.() === 'closed') return { closed: true };
  const form = formOf(); if (!form) return { text: (document.body?.innerText || '').slice(0, 3000) };
  const items = collect(form).filter((item) => !item.trap && !item.aimed), LETTER = /^(please )?(paste |type |enter |write |add |include )?(in )?(a |your |the )?(cover letter|letter of interest)( text| here| below)*$/;
  const files = items.filter((item) => item.kind === 'file' && decide(item).key === 'letterFile'), texts = items.filter((item) => item.kind === 'long' && LETTER.test(norm(item.ask)));
  const pdf = (el) => { const accept = (el.accept || '').toLowerCase(); return !accept || accept.split(',').some((part) => ['.pdf', 'application/pdf'].includes(part.trim())); };
  if (files.length === 1 && pdf(files[0].el)) return { letter: 'file', ask: files[0].label, max: 0 };
  if (!files.length && texts.length === 1) return { letter: 'text', ask: texts[0].label, max: texts[0].el.maxLength > 0 ? texts[0].el.maxLength : 0 };
  return { letter: '', ask: '', max: 0 };   // none, or more than one: nobody can tell which
})()`;

export const formLook = (runner) => async ({ id, person, url, still = () => true }) => {
  const { store, engine, looking } = runner, site = engine.siteOf(url), no = (why) => ({ ok: false, why }); if (!site) return no('unread');
  const host = store.box.mark('', site.host), board = store.box.mark('', site.host + boardOf(site.form)), off = () => !runner.going || store.halted || !store.lane(site.id) || !still(), { state } = store.switchOf(site.id, site.host), now = store.now();
  if (state === 'chrome') return no('refused');
  if (state !== 'on' || off()) return no('later');
  // one at a time, only where there is room for one more browser, and with the runner's own time between two pages of one company or system
  const near = store.get("select 1 from jobs where host = ? and began > ? and began <= ? or board = ? and began > ? and began <= ?", host, now - store.gaps.system, now, board, now - store.gaps.company, now), last = runner.lookedAt || {};
  if (looking.size || Date.now() < runner.restUntil || [...runner.sessions.values()].filter((each) => !each.holding).length >= runner.places || near || now - (last[host] || 0) < store.gaps.system || now - (last[board] || 0) < store.gaps.company) return no('later');
  const one = { id, person, link: site.form }; looking.set(id, one); runner.lookedAt = { [host]: now, [board]: now };
  const temp = fs.mkdtempSync(path.join(runner.folder, 'look-')); let browser = null, way = null;
  try {
    if (runner.ways) {   // the door opens the way, as for a job. Without a place for files
      const start = Date.now(), bring = () => { const got = runner.ways(id); return got && !(got.at < start) && (got.none || got.until > Date.now() + 5000) ? got : null; };
      while (!(way = bring()) && Date.now() < start + 15000 && !off()) await sleep(150);
      if (!way || way.none || off()) return no('later');
      one.way = way;
    }
    browser = await runner.launch(way, temp);
    const plain = await browser.newContext(), agent = await plain.newPage().then((page) => page.evaluate(() => navigator.userAgent)); await plain.close();
    const context = await browser.newContext({ userAgent: `${agent} ${AGENT}`, viewport: { width: 1280, height: 900 }, acceptDownloads: false, serviceWorkers: 'block', ignoreHTTPSErrors: !way || runner.trust === 'fake' }), page = await context.newPage(), cdp = await context.newCDPSession(page);
    const lock = await page.goto(LOCK, { timeout: 20000 }).then((reply) => reply.text(), () => ''); if (way ? lock : lock !== 'fake company server') return no('later');   // the way out is not what it has to be. Nothing was opened
    context.on('page', (other) => { if (other !== page) other.close().catch(() => {}); });
    await context.routeWebSocket(/.*/, (socket) => { socket.close(); });
    await context.route(() => true, (route) => { const request = route.request(), main = request.isNavigationRequest() && request.frame() === page.mainFrame(); return (/^(GET|HEAD|OPTIONS)$/.test(request.method()) && !off() && (!way || Date.now() < way.until && mayGo(way, request.url(), main)) ? route.continue() : route.abort('blockedbyclient')).catch(() => {}); });
    const refused = (why) => { store.setSwitch('host:' + host, 'chrome', why); return no('refused'); };
    if (!(await robotsFine(runner, site, page))) return refused('robots.txt asks programs to stay away');
    if (off()) return no('later');
    const reply = await page.goto(site.form, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => null);
    if (reply && refusedStatus(reply.status())) return refused('it refused our server');
    let said = null;
    for (const end = Date.now() + 20000; Date.now() < end; await sleep(250)) {
      if (off()) return no('later');
      if (!engine.sameJob(page.url(), site)) { said = null; continue; }   // it went somewhere else. Nothing is read there
      const { frameTree } = await cdp.send('Page.getFrameTree'), { executionContextId: contextId } = await cdp.send('Page.createIsolatedWorld', { frameId: frameTree.frame.id, worldName: WORLD });
      for (const expression of engine.reader(site.id)) await cdp.send('Runtime.evaluate', { contextId, expression });
      const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', { contextId, expression: READ, returnByValue: true }).catch(() => ({})); said = exceptionDetails ? null : result?.value ?? null;
      if (said?.stop) return no({ captcha: 'check', signin: 'account', code: 'code' }[said.stop] || 'check');
      if (said?.closed) return no('closed');
      if (said && 'letter' in said) return { ok: true, ...said };
    }
    return said?.text && refusedWords(said.text) ? refused('its page says no to programs') : no('unread');
  } finally {
    if (browser) await Promise.race([browser.close().catch(() => {}), sleep(5000)]);
    looking.delete(id); fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
};
