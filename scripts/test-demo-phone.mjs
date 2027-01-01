// test-demo-phone.mjs (12-31): the demo on a phone, a tablet and a computer, and its slow and offline moments. Made-up people, this computer only.
//   node scripts/test-demo-phone.mjs [--width 390|768|1440]      the widths run side by side, each with its own copy of the demo; exit 1 on any failure
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), at = process.argv.indexOf('--width'), widths = at > 0 ? [+process.argv[at + 1]] : [390, 768, 1440], pause = (ms) => new Promise((r) => setTimeout(r, ms));
let all = 0, bad = 0;
async function run(width) {
  const port = 4870 + widths.indexOf(width) + (process.pid % 300) * 4, B = 'http://127.0.0.1:' + port, demo = spawn(process.execPath, [fileURLToPath(new URL('demo_all.mjs', import.meta.url)), String(port)], { stdio: 'ignore' });
  const ok = (what, yes, got) => { all++; if (!yes) { bad++; console.log(`FAIL ${width} ${what}`, got === undefined ? '' : JSON.stringify(got).slice(0, 400)); } };
  let browser; try {
    for (let i = 0; i < 120; i++) { if (await fetch(B + '/account.html').then(() => 1, () => 0)) break; await pause(250); }
    browser = await chromium.launch(); const small = width < 900, c = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 1000 }, isMobile: small, hasTouch: small }), p = await c.newPage(), errs = []; p.setDefaultTimeout(20000); p.on('pageerror', (e) => errs.push(e.message));
    const state = (s) => c.request.post(B + '/demo-state', { data: s }), line = (off) => c.setOffline(off), has = (a) => p.evaluate((x) => document.documentElement.hasAttribute(x), a); let n = 0;
    const open = (h) => p.goto(B + '/account.html?n=' + ++n + h), ready = async () => { await p.waitForSelector('#dashboard:not(.is-loading)'); await pause(900); };
    const api = (f) => p.route((u) => /^\/__/.test(u.pathname), f), free = () => p.unrouteAll({ behavior: 'ignoreErrors' });
    const look = async (name) => { const x = await p.evaluate((phone) => { const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }; return { wide: document.documentElement.scrollWidth - innerWidth, zoom: phone ? [...document.querySelectorAll('input:not([type=checkbox],[type=radio],[type=range],[type=file]),textarea')].filter((e) => seen(e) && parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.id || e.className) : [] }; }, small); ok(name + ': nothing wider than the screen', x.wide <= 1, x.wide); ok(name + ': no box makes an iPhone zoom', !x.zoom.length, x.zoom); };

    // somebody new, on a slow line
    await state('new'); await api(async (r) => { await pause(1500); r.continue().catch(() => {}); }); await open(''); await pause(1000);
    ok('slow, first visit: an outline, not an empty page', await p.evaluate(() => getComputedStyle(document.querySelector('.acc-body'), '::after').height === '324px'));
    await p.waitForSelector('html[data-slow]'); ok('slow: after 4 seconds it says that it is still coming', await p.evaluate(() => { const r = document.getElementById('loadingState').getBoundingClientRect(); return r.width > 150 && r.bottom < innerHeight; }));
    await p.waitForSelector('.js-win--page'); ok('slow: a new person still lands on Jobs', await p.evaluate(() => document.documentElement.dataset.tab === 'feed')); await free(); await ready(); await look('first search');
    // offline
    await p.fill('.js-tags input', 'Store manager'); await p.fill('.js-place', 'Dallas, TX'); await line(true); await p.click('.js-foot .g-btn'); await pause(700);
    ok('offline: the bar says so', (await p.innerText('#offTag')) === 'You are offline' && await p.isVisible('#offTag')); ok('offline: the search says so and keeps what was typed', /You are offline/.test(await p.innerText('.js-win--page')) && /Store manager/.test(await p.innerText('.js-win--page')) && (await p.inputValue('.js-state')) + (await p.inputValue('.js-place')) === 'TexasDallas'); await look('offline');
    await line(false); await pause(400); ok('online again: both lines are gone', !(await p.isVisible('#offTag')) && !/You are offline/.test(await p.innerText('.js-win--page')));
    await p.click('.js-foot .g-btn'); await p.waitForSelector('.jf-job'); await look('the list'); for (const h of ['#jobs', '#resumes', '#plan', '#settings']) { await open(h); await ready(); await look('new ' + h); }
    if (width === 768) { await open('#plan'); await ready(); ok('tablet: the two offers stand beside each other', await p.evaluate(() => { const a = [...document.querySelectorAll('.pl-offers>*')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()); return a.length === 2 && Math.abs(a[0].top - a[1].top) < 2; })); }
    await p.goto(B + '/tailor/'); await p.waitForSelector('.fdash__back'); await look('Tailor'); ok('Tailor: every tab and the way back fit on the screen', await p.evaluate(() => [...document.querySelectorAll('.fdash a')].every((x) => x.getBoundingClientRect().right <= innerWidth))); ok('Tailor: a member is not told that no account is needed', !/No account needed/.test(await p.innerText('body')));
    // the same person after a week, and a server that does not answer
    await state('week'); await open('#feed'); await p.waitForSelector('.jf-job'); for (const h of ['#jobs', '#resumes', '#plan', '#settings']) { await open(h); await ready(); await look('week ' + h); ok('week ' + h + ': nothing jumps', await p.evaluate(() => window.__cls) < 0.03, await p.evaluate(() => window.__clsWhat)); }
    if (width === 768) { await open('#jobs'); await ready(); ok('tablet: two cards in a row', await p.evaluate(() => { const a = [...document.querySelectorAll('.bd__c:not(.bd__c--saved) .bd__l')].find((l) => l.children.length > 1).children; return Math.abs(a[0].getBoundingClientRect().top - a[1].getBoundingClientRect().top) < 2; })); }
    await api(async (r) => { await pause(1500); r.continue().catch(() => {}); }); await open('#feed'); await pause(700); ok('slow: Jobs shows rows on their way', await p.isVisible('.feed-sk__l') || await p.isVisible('.jf-bone')); await free();
    await api((r) => r.abort()); await open('#jobs'); await p.waitForSelector('#loadProblem', { state: 'visible', timeout: 9000 }); ok('no answer: it says so at once and has a way on', await p.isVisible('#loadProblem button')); await line(true); await pause(300); ok('no answer and offline: the reason', /^You are offline/.test(await p.innerText('#loadProblem'))); await free(); await line(false); await p.waitForSelector('.bc'); ok('back online: the page opens by itself', !(await has('data-offline')));
    ok('no script errors', !errs.length, errs);
  } catch (e) { ok('walk', false, e.message); } finally { if (browser) await browser.close(); demo.kill(); }
}
await Promise.all(widths.map(run)); console.log(bad ? `${bad} of ${all} FAILED` : `ok, ${all} checks`); process.exit(bad ? 1 : 0);
