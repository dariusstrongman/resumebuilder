// test-resume-pictures.mjs (12-31): the page on a resume card changes once on the first visit and never on the next one (assets/resume-pictures.js, saved-resumes.js, so-attrib.js, account-menu.js).
// Every frame is looked at, with a file that takes its time. Invented people only; nothing leaves this computer.
//   node scripts/test-resume-pictures.mjs [--browser chromium|webkit] [--width 1440|390] [--shots DIR]       exit 1 on any failure
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { world } from './dashboard_world.mjs';
import { STATES, inject, cv } from './resumes_states.mjs';
const pw = createRequire(import.meta.url)('playwright'), arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, pause = (ms) => new Promise((r) => setTimeout(r, ms));
const SHOTS = arg('--shots'); if (SHOTS) mkdirSync(SHOTS, { recursive: true }); let n = 0, bad = 0;
// what each card shows, frame by frame: blank, words, fade, page, or gap (a page that is there but not drawn)
function watch() {
  window.__seen = {}; const look = () => {
    document.querySelectorAll('.svr-list > .svr-row').forEach((r, i) => {
      const p = r.querySelector('.svr-pic'), f = p && p.querySelector('.svr-pic__file'), o = f ? +getComputedStyle(f).opacity : 0, c = f && f.querySelector('canvas,img'); if (!p || !p.getClientRects().length) return;
      let s = p.querySelector('.svr-sheet') ? 'words' : p.querySelector('.svr-pic__blank') ? 'blank' : 'none'; if (o > 0) s = o < 1 ? 'fade' : !c || (c.tagName === 'IMG' ? !(c.complete && c.naturalWidth) : !c.width) ? 'gap' : 'page';
      const l = window.__seen[i] = window.__seen[i] || []; if (l[l.length - 1] !== s) l.push(s);
    }); requestAnimationFrame(look);
  }; requestAnimationFrame(look);
}
const DB = `new Promise((yes) => { const q = indexedDB.open('atshack-pictures'); q.onupgradeneeded = () => q.transaction.abort(); q.onerror = () => yes([]); q.onsuccess = () => { const d = q.result, g = d.transaction('p').objectStore('p').getAll(); g.onsuccess = () => { d.close(); yes(g.result.map((x) => x.user + ' ' + x.id + ' ' + x.stamp + ' ' + Object.keys(x).sort().join())); }; }; })`;
async function run(name, W) {
  const b = await pw[name].launch(), N = name + ' ' + W + ' ', ok = (what, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', N + what, JSON.stringify(seen ?? '').slice(0, 500)); } };
  const lane = async (what, o, f) => {
    const w = await world({ t: structuredClone(o.t || STATES['three-pro'].t), inject, delay: null, fail: null, user: o.user || { id: 'u-1', email: 'riley@example.com', user_metadata: {} } }), slow = (q) => (q.mode === 'get_resume' ? 900 : 0); w.delay = slow; Object.assign(w, o.w || {});
    const c = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 900 }, isMobile: W < 600, hasTouch: W < 600, deviceScaleFactor: 2 }), errs = []; await c.addInitScript(watch); if (o.init) await c.addInitScript(o.init);
    const tab = async () => { const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); return p; }, p = await tab(), url = w.url + '/account.html#resumes', many = o.many ?? 3;
    const h = { w, c, p, url, tab, seen: (q = p) => q.evaluate(() => Object.values(window.__seen)), db: (q = p) => q.evaluate(DB), files: () => w.log.filter((x) => x.mode === 'get_resume').length,
      visit: async (q = p) => { await q.goto(w.url + '/__blank'); await q.goto(url); await q.waitForSelector('.svr-list > .svr-row', { timeout: 20000 }); },
      // every card asked for and answered, also those further down
      all: async (k = many, q = p) => { for (let i = 1; i <= k; i++) { await q.evaluate((i) => document.querySelector(`.svr-list > .svr-row:nth-child(${i})`).scrollIntoView({ block: 'center', behavior: 'instant' }), i); await q.waitForFunction((i) => { const f = document.querySelector(`.svr-list > .svr-row:nth-child(${i}) .svr-pic__file.is-in`); return f && getComputedStyle(f).opacity === '1'; }, i, { timeout: 20000 }); } await q.evaluate(() => scrollTo(0, 0)); await pause(300); },
      quiet: async (k) => { for (let i = 0; i < 100 && h.files() < k; i++) await pause(100); await pause(1500); }, shot: async (s) => SHOTS && writeFileSync(join(SHOTS, `${s}-${W}-${name}.png`), await p.screenshot()) };
    try { await f(h); ok(what + ': no script errors', !errs.length && !(await p.evaluate(() => (window.__errs || []).length)), errs.concat(await p.evaluate(() => window.__errs || []))); } catch (e) { ok(what, false, String(e.message)); } await c.close(); w.close();
  };
  const once = (s) => s.every((l) => l.join() === 'blank,fade,page' || l.join() === 'blank,page'), still = (s) => s.length && s.every((l) => l.join() === 'page');

  await lane('visits', {}, async (h) => {
    await h.visit(); await h.shot('first-before'); await h.all(); let s = await h.seen(); ok('first visit: an empty page, then the real one, once', s.length === 3 && once(s), s); await h.shot('first-after');
    await pause(400); const rows = await h.db(); ok('three pictures kept, no words with them', rows.length === 3 && rows.every((x) => x.endsWith(' at,id,png,shot,stamp,user')), rows); const asked = h.files();
    await h.visit(); await pause(700); const card = h.p.locator('.svr-list > .svr-row').first().locator('.svr-pic'), pics = []; for (let i = 0; i < 14; i++) { pics.push((await card.screenshot()).toString('base64')); await pause(90); } await h.shot('second');
    await h.all(); await h.quiet(asked + 3); pics.push((await card.screenshot()).toString('base64')); s = await h.seen(); ok('second visit: the real page from the first frame, no change', still(s) && s.length === 3, s); ok('and not one dot of it moves while the file comes', new Set(pics).size === 1, new Set(pics).size); ok('the files are still fetched, so opening one is as quick', h.files() === asked + 3, [asked, h.files()]);
    await h.p.reload(); await h.p.waitForSelector('.svr-list > .svr-row'); await pause(150); await h.shot('reload-early'); await h.all(); await h.quiet(asked + 6); s = await h.seen(); ok('a refresh: no change either', still(s), s);
    const kept = await h.p.evaluate(() => { dispatchEvent(new Event('pagehide')); return Object.keys(sessionStorage).filter((k) => /^ats:keep:/.test(k)).map((k) => [k, sessionStorage.getItem(k).length]); }); ok('the kept frame stays small', kept.length && kept.every((k) => k[1] < 1500000), kept);
    // edited somewhere else: other words, and other page choice
    h.w.t.resumes[0].tailored_resume_text += '\n- One more line of work\n'; h.w.t.resumes[1].page_pref = '2'; await h.visit(); await h.all(); s = await h.seen(); ok('changed words or page choice never get the old picture', once([s[0], s[1]]) && still([s[2]]), s);
    await pause(400); await h.visit(); await h.all(); s = await h.seen(); ok('and the new one is remembered', still(s), s);
    // deleted elsewhere
    const gone = h.w.t.resumes[0].id; h.w.t.resumes.splice(0, 1); await h.visit(); await h.all(2); await pause(500); const left = await h.db(); ok('a deleted resume takes its picture along', left.length === 2 && !left.some((x) => x.split(' ')[1] === gone), left);
  });
  await lane('people', {}, async (h) => {
    await h.visit(); await h.all(); await pause(400); ok('A has pictures', (await h.db()).length === 3);
    // somebody else on this browser, with the very same resume ids and words: the worst case
    h.w.user = { id: 'u-2', email: 'b@example.com', user_metadata: {} }; for (const t of Object.values(h.w.t)) t.forEach((r) => { if (r.user_id) r.user_id = 'u-2'; else if (r.id === 'u-1') r.id = 'u-2'; });
    await h.visit(); await h.p.waitForFunction(() => Object.keys(window.__seen).length); const first = await h.seen(); ok('B never sees a picture of A', first.length && first.every((l) => l[0] === 'blank'), first); await h.all(); await pause(500); const db = await h.db(); ok('and A\'s are gone', db.length === 3 && db.every((x) => x.startsWith('u-2 ')), db);
    // Sign out, with a second tab open that still holds the store
    await h.c.route(h.w.url + '/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>home</title>' }));      // the invented sign-in would sign in again there
    const q = await h.tab(); await h.visit(q); await h.all(3, q); await h.visit(q); /* its files are on their way now */ await h.p.evaluate(() => ATSAccountMenu.signOut()); await h.p.waitForURL((u) => u.pathname === '/'); ok('Sign out deletes the store', !(await h.db(q)).length && !(await q.evaluate(() => localStorage.getItem('atsPictures')))); await pause(3500); ok('the other tab writes nothing back', !(await h.db(q)).length, await h.db(q)); await q.close();
  });
  await lane('other endings', {}, async (h) => {
    await h.visit(); await h.all(); await pause(400); await h.p.goto(h.w.url + '/__blank'); await h.p.evaluate(() => localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token')); await h.p.goto(h.w.url + '/404.html'); await h.p.evaluate(() => localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token')); await pause(500); ok('a sign-in that ended by itself: the next page of any kind deletes them', !(await h.db()).length);
    await h.visit(); await h.all(); await pause(400); const k = (await h.db()).length; await h.p.evaluate(() => { const a = document.getElementById('goneSend'); a.addEventListener('click', (e) => e.preventDefault()); a.click(); }); await pause(400); ok('Delete my account deletes them', k === 3 && !(await h.db()).length);
    await h.visit(); await h.all(); await pause(400); await h.p.evaluate(() => { document.querySelector('.svr-list > .svr-row [data-act=delete]').click(); }); await h.p.waitForFunction(() => document.querySelectorAll('.svr-list > .svr-row').length === 2); await pause(12500); ok('Delete on a card deletes its picture', (await h.db()).length === 2, await h.db());
  });
  await lane('no answer', { many: 5, t: STATES.seven.t }, async (h) => {      // the first two requests hang: nobody else may wait for them
    h.w.delay = (q) => (q.mode === 'get_resume' ? (/^r-[01]$/.test(q.resume_id) ? 14000 : 300) : 0); const at = Date.now(); await h.visit(); await pause(5000); let s = await h.seen(); ok('at first the empty page', s.slice(0, 2).every((l) => l.join() === 'blank'), s);
    await h.p.waitForFunction(() => document.querySelector('.svr-list > .svr-row .svr-sheet'), null, { timeout: 9000 }); ok('the words after about 8 seconds', Date.now() - at < 12500, Date.now() - at); await h.shot('no-answer');
    await h.p.waitForFunction(() => document.querySelector('.svr-list > .svr-row:nth-child(3) .svr-pic__file.is-in') || (document.querySelector('.svr-list > .svr-row:nth-child(3)').scrollIntoView({ block: 'center', behavior: 'instant' }), 0), null, { timeout: 5000 }); ok('the others come meanwhile', await h.p.evaluate(() => !document.querySelector('.svr-list > .svr-row:nth-child(1) .svr-pic__file.is-in')));
    await h.all(); s = await h.seen(); ok('a late file takes the place of the words, once', s.slice(0, 2).every((l) => /^blank,words,(fade,)?page$/.test(l.join())) && s.every((l) => /^(blank,)?(words,)?(fade,)?page$/.test(l.join())), s);
  });
  await lane('never an answer', { t: STATES.seven.t }, async (h) => { h.w.delay = (q) => (q.mode === 'get_resume' ? 9e6 : 0); await h.visit(); await pause(9500); ok('every card that was asked for shows its words', await h.p.evaluate(() => { const c = [...document.querySelectorAll('.svr-list > .svr-row')].filter((r) => r.getBoundingClientRect().top < innerHeight); return c.length > 1 && c.every((r) => r.querySelector('.svr-sheet')); }), await h.seen()); });
  await lane('same tab, no sign-out', {}, async (h) => {
    await h.visit(); await h.all(); await h.visit(); /* the invented sign-in comes after the first script of the very first page: a frame is kept from the second on */ await h.all(); await pause(700); const keeps = () => h.p.evaluate(() => Object.keys(sessionStorage).filter((k) => /^ats:keep:/.test(k)).map((k) => JSON.parse(sessionStorage.getItem(k))).map((v) => v.who + ' ' + (v.html.match(/data:image/g) || []).length)); await h.p.goto(h.w.url + '/404.html'); let k = await keeps(); ok('the frame of A holds three pictures', k.includes('u-1 3'), k);
    await h.p.evaluate(() => localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'b', user: { id: 'u-2' } }))); await h.p.goto(h.w.url + '/__blank'); h.w.user = { id: 'u-2', email: 'b@example.com', user_metadata: {} }; await h.p.goto(h.w.url + '/404.html'); k = await keeps(); ok('B signs in on that tab: nothing of A is left in it', !k.some((x) => x.startsWith('u-1')), k); await pause(600); ok('nor in the store', !(await h.db()).some((x) => x.startsWith('u-1')));
  });
  // the page opens signed out and the sign-in comes later, as from the link in a sign-up mail. Then Sign out
  await lane('sign-in arrives late', { init: "if (location.pathname === '/account.html') { const real = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/auth-token$/.test(k) && !window.__came) { window.__late = () => { window.__came = 1; real.call(localStorage, k, v); }; return; } return real.call(this, k, v); }; addEventListener('load', () => { window.__before = localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token'); setTimeout(() => window.__late(), 50); }); }" }, async (h) => {
    await h.c.route(h.w.url + '/', (r) => r.fulfill({ contentType: 'text/html', body: '<head><script src="/assets/so-attrib.js"></script></head><title>home</title>' }));
    await h.visit(); ok('it opened signed out', await h.p.evaluate(() => window.__before === null)); await h.all(); await pause(900); ok('the sign-in is there, with three pictures', await h.p.evaluate(() => !!localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') && [...document.querySelectorAll('.svr-pic__file canvas')].filter((c) => c.__shot).length === 3));
    await h.p.evaluate(() => { ATSAccountMenu.signOut(); }); await h.p.waitForURL((u) => u.pathname === '/'); const left = () => h.p.evaluate(() => Object.keys(sessionStorage).filter((k) => /^ats:keep:/.test(k) || /data:image|Copper Kettle|DANIELLE|Larkspur/i.test(sessionStorage.getItem(k))).map((k) => k + ' ' + sessionStorage.getItem(k).slice(0, 60)));
    let k = await left(); ok('after Sign out: no frame, no picture, no words', !k.length, k); await h.p.goto(h.w.url + '/?next'); await h.p.goto(h.w.url + '/404.html'); k = await left(); ok('nor on the pages after it', !k.some((x) => /account\.html/.test(x)), k); ok('nor in the store', !(await h.db()).length);
  });
  await lane('leaving', { many: 7, t: STATES.seven.t }, async (h) => {
    const most = W < 600 ? 5 : 7; await h.visit(); await h.all(most); await pause(900); await h.visit(); await h.all(most); await pause(1200); const ms = await h.p.evaluate(() => [0, 1, 2, 3, 4].map(() => { const a = performance.now(); dispatchEvent(new Event('pagehide')); return performance.now() - a; })); const mid = ms.slice().sort((a, b) => a - b)[2]; console.log(N + 'leaving took', ms.map((x) => x.toFixed(1)).join(' '), 'ms'); ok('leaving is instant', mid < 40, ms);
    const held = await h.p.evaluate(() => (Object.keys(sessionStorage).filter((k) => /^ats:keep:.*#resumes/.test(k)).map((k) => sessionStorage.getItem(k).match(/data:image/g) || [])[0] || []).length); ok('with all the pictures', held === most, held);
  });
  await lane('edited in another tab', {}, async (h) => {
    await h.visit(); await h.all(); await pause(900); await h.visit(); await h.all(); await pause(700); const q = await h.tab(); await q.goto(h.w.url + '/dashboard/edit/?id=' + h.w.t.resumes[0].id); await q.waitForFunction(() => { const b = document.getElementById('pg2'); return b && b.getClientRects().length && document.getElementById('btnSave'); }); await pause(800);
    await q.evaluate(() => { document.querySelector('#pg2').click(); document.querySelector('#btnSave').click(); }); for (let i = 0; i < 60 && h.w.t.resumes[0].page_pref !== 2; i++) await pause(100); await pause(300); ok('saved in the editor', h.w.t.resumes[0].page_pref === 2, h.w.t.resumes[0].page_pref); await q.close();
    await h.p.reload(); await h.p.waitForSelector('.svr-list > .svr-row'); await h.all(); let s = await h.seen(); ok('a refresh never shows the old page, the others stay', once([s[0]]) && still(s.slice(1)), s); await pause(900); await h.p.reload(); await h.p.waitForSelector('.svr-list > .svr-row'); await h.all(); s = await h.seen(); ok('the next refresh has the new one at once', still(s), s);
  });
  await lane('no file', { w: { fail: (q) => q.mode === 'get_resume' } }, async (h) => { await h.visit(); await h.p.waitForFunction(() => document.querySelector('.svr-list .svr-sheet')); await pause(600); const s = await h.seen(); ok('no file: the words, once', s[0].join() === 'blank,words', s); ok('nothing kept', !(await h.db()).length); await h.shot('no-file'); });
  await lane('no store', { init: "Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true })" }, async (h) => { await h.visit(); await h.all(); const s = await h.seen(); ok('without IndexedDB: as on a first visit', once(s), s); });
  await lane('broken store', { init: "IDBFactory.prototype.open = () => { throw new Error('no'); }" }, async (h) => { await h.visit(); await h.all(); const s = await h.seen(); ok('a store that fails: as on a first visit', once(s), s); });
  await lane('many', { many: 5, t: { ...STATES.fifty.t, resumes: Array.from({ length: 50 }, (_, i) => cv(i)) } }, async (h) => {
    await h.visit(); await h.all(); await h.p.evaluate(async () => { const P = ATSResumePictures.open('u-1'), c = document.createElement('canvas'); c.width = c.height = 9; for (let i = 0; i < 50; i++) { P.put('r-' + i, 'x', c); await new Promise((r) => setTimeout(r, 15)); } }); await pause(900); const d = await h.db(); ok('never more than 40', d.length === 40, d.length);
    await h.visit(); await h.all(); const older = await h.p.evaluate(() => [...document.querySelectorAll('.svr-minis .svr-pic')].map((p) => !!p.querySelector('.svr-sheet') && !p.querySelector('.svr-pic__file'))); ok('the older ones are drawn from their words, as before', older.length === 3 && older.every(Boolean), older);
  });
  await b.close();
}
const names = arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit'], wide = arg('--width') ? [+arg('--width')] : [1440, 390];
for (const x of names) await Promise.all(wide.map((w) => run(x, w)));
console.log(`test-resume-pictures: ${n - bad} of ${n}`); process.exit(bad ? 1 : 0);
