// test-glide-resumes.mjs (12-30): the Resumes page of account.html in every state of resumes_states.mjs, at 1440, 1024 and 390 wide, in Chromium and WebKit.
//   node scripts/test-glide-resumes.mjs [--browser chromium|webkit] [--width 1440] [--only word] [--shots DIR]       exit 1 on any failure
// Six browser and width pairs run side by side. WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb). A missing browser is a failure.
import { mkdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { ROOT, engine, world } from './dashboard_world.mjs';
import { STATES, inject } from './resumes_states.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, pause = (ms) => new Promise((r) => setTimeout(r, ms));
const B = arg('--browser'), W = +arg('--width'), ONLY = arg('--only'), SHOTS = arg('--shots'); let n = 0, bad = 0;
if (!(B && W)) {      // one process for each pair
  const all = [], pairs = ['chromium', 'webkit'].filter((b) => !B || b === B).flatMap((b) => [1440, 1024, 390].filter((w) => !W || w === W).map((w) => [b, w]));
  for (const [b, w] of pairs) all.push(new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--browser', b, '--width', String(w), ...(ONLY ? ['--only', ONLY] : []), ...(SHOTS ? ['--shots', SHOTS] : [])], { stdio: 'inherit' }).on('close', done)));
  const codes = await Promise.all(all); console.log(codes.every((c) => c === 0) ? 'test-glide-resumes: ALL PASS' : 'test-glide-resumes: FAIL'); process.exit(codes.every((c) => c === 0) ? 0 : 1);
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const e = await engine(B, 7 + [1440, 1024, 390].indexOf(W)), phone = W < 600;
const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', B, W, name, JSON.stringify(seen ?? '').slice(0, 400)); } };
const LIST = "document.querySelectorAll('.svr-list > .svr-row').length", card = (i) => `.svr-list > .svr-row:nth-child(${i}) `;
const stays = "Pro keeps your files while you’re a member. Without Pro, files are deleted 30 days after they’re saved. Your saved resumes stay here until you delete them.";
async function at(id, f, more = {}) {
  if (ONLY && !(id + ' ' + (more.as || '')).includes(ONLY)) return;
  const s = STATES[id], N = (more.as || id) + ': ', w = await world(structuredClone({ ...s, t: more.t ? more.t(structuredClone(s.t)) : s.t, inject, fail: null, delay: null })); w.fail = s.fail || null; w.delay = s.delay || null; const t = await e.tab(W);
  // a picture of the whole page makes the window tall for a moment: that is no jump of ours
  const shot = async (name, full) => { if (SHOTS) { await pause(260); const cls = await t.js('window.__cls'); await t.shot(join(SHOTS, `${name}-${W}-${B}.png`), full && B === 'chromium'); if (full) { await pause(60); await t.js(`window.__cls = ${cls}`); } } };
  try {
    await t.go(w.url + '/account.html#resumes'); await t.ready(); await f({ t, w, N, shot, list: (k) => t.until(`${LIST} === ${k}`, 15000), text: (q) => t.text(q), drawn: () => t.until("!!document.querySelector('.svr-pic__file.is-in')", 15000) });
    ok(N + 'nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth')); ok(N + 'no script errors', !(await t.js('window.__errs.length')), await t.js('window.__errs'));
    if (!more.moves) ok(N + 'nothing jumped', await t.js('window.__cls') < .05, await t.js('window.__cls'));
    const small = await t.js("[...document.querySelectorAll('#resumesView button, #resumesView a, #resumesView .svr-tick')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().height < 44).map((x) => x.textContent + x.getBoundingClientRect().height)"); ok(N + 'every button is 44 high', !small.length, small);
    ok(N + 'one amber button at most', await t.js("[...document.querySelectorAll('#resumesView button, #resumesView a')].filter((x) => x.getClientRects().length && getComputedStyle(x).backgroundColor === 'rgb(255, 181, 71)').length") <= 1);
  } catch (x) { ok(N + 'finished', false, x.message); }
  await t.close(); w.close();
}
// ---- the file as written
if (B === 'chromium' && W === 1440) { const page = readFileSync(join(ROOT, 'account.html'), 'utf8'); ok('the words about files are word for word', page.includes(stays)); ok('no dash as a pause in the new file', !/\u2014/.test(readFileSync(join(ROOT, 'assets/glide-resumes.css'), 'utf8'))); }

const work = [
  () => at('none', async ({ t, N, shot }) => {
    await t.until("!!document.querySelector('.svr-empty')"); const links = await t.js("[...document.querySelectorAll('#resumesView a, #resumesView button')].filter((x) => x.getClientRects().length).map((x) => x.textContent + ' ' + x.getAttribute('href'))");
    ok(N + 'one button, to the upload', links.length === 1 && links[0] === 'Upload my resume /tailor/', links); ok(N + 'nothing about files yet', !(await t.seen('#retentionNote'))); await shot('none', true);
    await t.click('.svr-empty a'); await t.until("location.pathname === '/tailor/'"); ok(N + 'it leads there', true); await t.go('about:blank'); await t.js('window.__errs = []; window.__cls = 0');
  }),
  () => at('none-pro', async ({ t, N, text }) => { await t.until("!!document.querySelector('.svr-empty')"); ok(N + 'no price for a member', !/\$1/.test(await text('#resumesView'))); }),
  () => at('one', async ({ t, w, N, shot, list, drawn, text }) => {
    await list(1); await drawn(); ok(N + 'no Select for one', !(await t.seen('[data-act=pick]'))); ok(N + 'the price stands with the button', /\$1 for each job/.test(await text('.svr-row'))); await shot('one', true);
    ok(N + 'the name is a heading and the button names it', await t.js("document.querySelector('.svr-name').tagName === 'H3' && /^Open HR Assistant at Larkspur Supply Co\\./.test(document.querySelector('.svr-open').getAttribute('aria-label'))"));
    await t.click('#lastTailor'); await t.until("location.pathname === '/tailor/'"); await t.until("/Copper Kettle Grill/.test(document.body.innerText + [...document.querySelectorAll('textarea')].map((e) => e.value).join())"); ok(N + 'the main button brings the resume along', true); await t.go(w.url + '/__blank'); await t.js('window.__errs = []; window.__cls = 0');
  }),
  () => at('three-free', async ({ t, N, shot, list, drawn, text }) => {
    await list(3); await drawn(); ok(N + 'the words about files', (await text('#retentionNote')) === stays, await text('#retentionNote')); ok(N + 'only the file that goes soon says so', await t.js("[...document.querySelectorAll('.svr-row')].map((r) => +!!r.querySelector('.svr-file')).join('')") === '001' && /^The stored file is deleted after .+\. The resume stays here, and you can still download it\.$/.test(await text('.svr-file'))); await shot('three-free', true);
  }),
  () => at('three-pack', async ({ t, N, shot, list, drawn, text }) => { await list(3); await drawn(); ok(N + 'what it costs', /Uses 1 of your 7 credits/.test(await text('.svr-row'))); await shot('three-pack', true); }),
  () => at('three-pro', async ({ t, w, N, shot, list, drawn, text }) => {
    await list(3); await drawn(); await shot('three-pro', true);
    const v = await t.js(`(() => { const r = [...document.querySelectorAll('.svr-row')], b = (e) => e.getBoundingClientRect(), P = r.map((x) => b(x.querySelector('.svr-pic'))); return { first: b(r[0]).width / b(document.querySelector('.svr-list')).width, wide: P.map((p) => p.width), shape: P.map((p) => p.height / p.width), words: r.map((x) => x.querySelector('.svr-pic').textContent.length), names: r.map((x) => x.querySelector('.svr-who').innerText.replace(/\\s+/g, ' ')) }; })()`);
    ok(N + 'the newest one takes the whole row', v.first > .99, v.first); ok(N + 'pages, large enough to read', v.wide.every((x) => x > 300) && v.shape.every((x) => Math.abs(x - 11 / 8.5) < .02), v); ok(N + 'the real words are on them', v.words.every((x) => x > 1500), v.words);
    ok(N + 'name, job, date, where it stands', /^Your newest resume HR Assistant For Larkspur Supply Co\. \w{3} \d+, \d{4}\W*Interview\s*$/.test(v.names[0]) && /^HR Coordinator For Bright Harbor Foods/.test(v.names[1]), v.names);
    ok(N + 'one file was asked for, not three', w.log.filter((x) => x.path === '/__order' && x.mode === 'get_resume').length === 1, w.log.filter((x) => x.path === '/__order'));
    ok(N + 'no score is made up', !(await t.js("document.querySelector('.svr-score')")));
    ok(N + 'the letter is in the card of its resume only', await t.js("[...document.querySelectorAll('.svr-row')].map((r) => +!!r.querySelector('.svr-letter')).join('')") === '100');
    await t.click('.svr-letter [data-act=letter]'); await t.until("!!document.querySelector('.svr-win[open]')"); ok(N + 'the letter opens as a letter', await t.js("document.querySelector('.svr-tab:nth-child(2)').getAttribute('aria-selected')") === 'true'); await t.until("!!document.querySelector('.svr-paper:not([hidden]) [data-paper=pages]')", 12000); await shot('letter-window'); await t.key('Escape'); await t.until("!document.querySelector('.svr-win')"); ok(N + 'and the cursor is back on it', await t.js("document.activeElement.dataset.act") === 'letter');
    await t.click('#lastSecond'); await t.until("/^#job\\//.test(location.hash)"); ok(N + 'its job opens', true); await t.js("location.hash = '#resumes'"); await pause(200);
    // rename in its place: the card and its neighbours do not move
    const boxes = "JSON.stringify([...document.querySelectorAll('.svr-row')].map((r) => [r.offsetLeft, r.offsetTop, r.offsetWidth, r.offsetHeight]))";
    await t.until("!document.getElementById('resumesView').getAnimations().length");      // the page has come in: while it slides its own box is the measure
    for (const i of [2, 1]) { const was = await t.js(boxes); await t.click(card(i) + '[data-act=rename]'); await t.until("!!document.querySelector('.svr-rename')"); ok(N + 'rename moves nothing, card ' + i, await t.js(boxes) === was, [was, await t.js(boxes)]); ok(N + 'the other buttons stay, asleep, card ' + i, await t.js(`(() => { const f = document.querySelector(${JSON.stringify(card(i) + '.svr-foot')}); return f.inert && f.getClientRects().length > 0; })()`)); await shot('rename-' + i); await t.type('.svr-rename input', 'Night <b>shift</b> ' + i); await t.key('Enter'); await t.until("!document.querySelector('.svr-rename')"); await pause(60); ok(N + 'the new name, as plain text, card ' + i, (await text(card(i) + '.svr-name')) === 'Night <b>shift</b> ' + i && w.t.resumes[i - 1].title === 'Night <b>shift</b> ' + i, await text(card(i) + '.svr-name')); ok(N + 'the picture is not drawn again, card ' + i, await t.js(`document.querySelectorAll('.svr-pic__file.is-in').length`) === 1); }
    ok(N + 'the page\'s own buttons are still in the first card', await t.js("!!document.querySelector('.svr-row--new #lastTailor') && document.querySelectorAll('#lastPart').length === 1"));
    await t.click(card(2) + '[data-act=menu]'); await shot('menu'); ok(N + 'the menu is on the screen, over everything', await t.js("(() => { const b = document.querySelector('.svr-menu__list:not([hidden])').getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return b.left >= 0 && b.right <= innerWidth && !!e.closest('.svr-menu__list'); })()"));
  }, { moves: true }),
  () => at('three-pro', async ({ t, w, N, shot, list, drawn, text }) => {
    await list(3); await drawn(); await t.click(card(1) + '[data-act=menu]'); await t.click(card(1) + '[data-act=delete]'); await list(2); ok(N + 'the next one is the first now, with the buttons', await t.js("!!document.querySelector('.svr-row:first-child.svr-row--new.has-lead #lastTailor')") && /HR Coordinator/.test(await text(card(1)))); await shot('deleted');
    await t.click('.svr-toast__btn'); await list(3); ok(N + 'Undo puts it back on top', /HR Assistant/.test(await text(card(1))) && w.t.resumes.length === 3); await t.until("document.querySelectorAll('.has-lead').length === 1 && !!document.querySelector('.svr-row:first-child #lastTailor')");
    await t.click(card(3) + '[data-act=menu]'); await t.click(card(3) + '[data-act=delete]'); await list(2); await t.click(card(2) + '[data-act=menu]'); await t.click(card(2) + '[data-act=delete]'); await list(1); await t.click(card(1) + '[data-act=menu]'); await t.click(card(1) + '[data-act=delete]'); await t.until("!!document.querySelector('.svr-empty')"); ok(N + 'all gone: the first step, and the page\'s own buttons are away', !(await t.seen('#lastPart')) && await t.js("!!document.getElementById('lastPart')"));
  }, { as: 'delete', moves: true }),
  () => at('sixty', async ({ t, w, N, shot, list, drawn, text }) => {
    await list(10); await drawn(); ok(N + 'says sixty', (await text('.svr-count')) === '60 saved'); await shot('sixty', true); await t.click('[data-act=more]'); await list(60); ok(N + 'still one file asked for', w.log.filter((x) => x.mode === 'get_resume').length === 1); ok(N + 'all have their words', await t.js("[...document.querySelectorAll('.svr-row > .svr-open .svr-pic')].every((p) => p.textContent.length > 1500)"));
    await t.js('scrollTo(0, 0)'); await t.type('.svr-find input', 'payroll redfern'); await list(6); ok(N + 'found ones are equal cards', await t.js("new Set([...document.querySelectorAll('.svr-row')].map((r) => Math.round(r.getBoundingClientRect().width))).size === 1") && !(await t.seen('#lastPart'))); await shot('search'); await t.type('.svr-find input', ''); await t.until(`${LIST} > 9 && !!document.querySelector('.svr-row--new #lastTailor')`);
    await t.js('scrollTo(0, 0)'); await t.click('[data-act=pick]'); await t.click(card(1) + '.svr-open'); await t.click(card(3) + '.svr-open'); ok(N + 'Select: the card is the tick box', (await text('.svr-bar__n')) === '2 selected' && await t.js("location.hash") === '#resumes'); ok(N + 'its buttons wait', await t.js("[...document.querySelectorAll('.svr-row .svr-side, .svr-row .svr-foot')].every((x) => x.inert)")); await t.js('scrollTo(0, 0)'); await shot('select');
    await t.click('[data-act=delete-picked]'); await t.until("!!document.querySelector('.svr-ask[open]')"); ok(N + 'asks first', /Delete 2 resumes\?/.test(await text('.svr-ask'))); await shot('ask'); await t.click('.svr-ask .svr-btn--bad'); await t.until("document.querySelector('.svr-count').textContent === '58 saved'"); await t.click('.svr-toast__btn'); await t.until("document.querySelector('.svr-count').textContent === '60 saved'"); ok(N + 'and Undo', w.t.resumes.length === 60);
  }, { moves: true }),
  () => at('long', async ({ t, N, shot, list, drawn }) => {
    await list(4); await drawn(); await shot('long', true); const v = await t.js("[...document.querySelectorAll('.svr-row')].map((r) => { const c = r.getBoundingClientRect(), w = r.querySelector('.svr-who').getBoundingClientRect(), s = r.querySelector('.svr-side').getBoundingClientRect(); return w.right <= c.right + 1 && w.bottom <= s.top + 1 && s.bottom <= c.bottom; })"); ok(N + 'names stay in their card and cover nothing', v.every(Boolean), v); ok(N + 'the whole name is in the label', await t.js("/final version 7/.test(document.querySelector('.svr-open').getAttribute('aria-label'))"));
    if (!phone) ok(N + 'the buttons of a row stand on one line', await t.js("(() => { const r = [...document.querySelectorAll('.svr-row')].slice(1, 3).map((x) => Math.round(x.querySelector('.svr-side').getBoundingClientRect().top)); return r[0] === r[1]; })()"));
  }),
  () => at('no-picture', async ({ t, N, shot, list, text }) => { await list(3); await t.until("document.querySelectorAll('.svr-pic__none').length === 2", 15000); await shot('no-picture', true); ok(N + 'says so, quietly; no error, the words of the third stay', !(await t.seen('.svr-toast')) && !(await t.js("document.querySelector('.svr-row .paper--none, .svr-pic__file')")) && await t.js("document.querySelector('.svr-row:nth-child(3) .svr-pic').textContent.length") > 1500); }),
  () => at('slow', async ({ t, N, shot, list, drawn }) => {
    ok(N + 'quiet places while it loads', await t.seen('.resumes-wait')); await shot('slow-1'); await list(3); const box = "JSON.stringify([...document.querySelectorAll('.svr-row')].map((r) => { const b = r.getBoundingClientRect(); return [b.top, b.height].map(Math.round); }))", was = await t.js(box); ok(N + 'the words stand there before the file', await t.js("document.querySelector('.svr-pic').textContent.length") > 1500 && !(await t.js("document.querySelector('.svr-pic__file.is-in')"))); await shot('slow-2'); await drawn(); ok(N + 'the real page takes the same place', await t.js(box) === was);
  }),
  () => at('no-list', async ({ t, w, N, shot, list, text }) => { await t.until("/could not load your resumes/.test(document.getElementById('resumeHost').innerText)"); await shot('no-list'); w.fail = null; await t.click('[data-act=reload]'); await t.until("!!document.querySelector('.svr-empty a[href]')", 15000); ok(N + 'Try again asks again', true); }),
  () => at('three-pro', async ({ t, w, N, shot, list, drawn, text }) => {
    await list(3); await drawn(); w.fail = () => true; await t.js("Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); 1");
    await t.click(card(2) + '[data-act=download]'); await t.until(`!!document.querySelector(${JSON.stringify(card(2) + '[role=alert]')})`); ok(N + 'a download says so in its card', /You’re offline\. The PDF did not download\. Your resume is still saved\./.test(await text(card(2) + '[role=alert]')), await text(card(2) + '[role=alert]')); await shot('offline');
    await t.click(card(3) + '[data-act=rename]'); await t.type('.svr-rename input', 'Kept words'); await t.key('Enter'); await t.until("!!document.querySelector('.svr-rename [role=alert]')"); ok(N + 'the typed name stays', await t.js("document.querySelector('.svr-rename input').value") === 'Kept words'); await shot('offline-rename'); await t.key('Escape'); await t.until("!document.querySelector('.svr-rename')");
    await t.click(card(3) + '[data-act=menu]'); await t.click(card(3) + '[data-act=delete]'); await t.until("/not deleted/.test((document.querySelector('.svr-toast') || {}).innerText || '')"); ok(N + 'nothing is lost', await t.js(LIST) === 3 && w.t.resumes.length === 3); w.fail = null; await t.click(card(2) + '[role=alert] button'); await t.until(`!document.querySelector(${JSON.stringify(card(2) + '[role=alert]')})`); ok(N + 'Try again works', true);
  }, { as: 'offline', moves: true }),
  () => at('three-pro', async ({ t, N, shot, list }) => {      // no row carries a score today; the list shows one as soon as a row does
    await list(3); await t.js(`(() => { const h = document.createElement('div'); h.id = 'probe'; document.getElementById('resumesView').append(h); const r = (id, score) => ({ id, score, target_role: 'Cook', target_company: 'Maple & Main', created_at: '2026-12-2' + id + 'T15:04:00Z', tailored_resume_text: 'RILEY EXAMPLE' }); document.getElementById('resumeHost').hidden = true; ATSSavedResumes.mount(h, { resumes: [r(3, 82), r(2, 41), r(1), r(0, 'x')], tailorAgain() {} }); })()`); await pause(100); await shot('score');
    ok(N + 'a score only where a row has one', await t.js("[...document.querySelectorAll('#probe .svr-row')].map((r) => (r.querySelector('.svr-score') || { getAttribute: () => '' }).getAttribute('aria-label')).join('|')") === 'Score 82 of 100|Score 41 of 100||');
  }, { as: 'score', moves: true }),
  () => at('three-pro', async ({ t, w, N, list }) => {
    await list(3); const other = await t.js("document.getElementById('resumesView').innerText"); ok(N + 'the other person\'s resume is nowhere', !/Someone Else|OTHER PERSON/i.test(other + await t.js("document.getElementById('resumesView').textContent")) && !w.log.some((x) => x.resume_id === 'r-x'));
    if (!phone) { await t.js("document.querySelector('.svr-row--new .svr-open').focus()"); const seen = []; for (let i = 0; i < 9; i++) { seen.push(await t.js("document.activeElement.id || document.activeElement.dataset.act")); await t.key('Tab'); } ok(N + 'the keyboard goes through the card in order', seen.join(' ') === 'svr1-1 lastTailor lastSecond download download edit rename menu letter' || /^\S+ lastTailor lastSecond download download edit rename menu letter$/.test(seen.join(' ')), seen); }
  }, { as: 'someone else', t: (t) => { t.resumes.unshift({ ...t.resumes[0], id: 'r-x', user_id: 'u-2', title: 'Someone Else', tailored_resume_text: 'OTHER PERSON', created_at: new Date().toISOString() }); return t; } })
];
const lanes = e.name === 'WebKitGTK' ? 1 : 2; await Promise.all(Array.from({ length: lanes }, async () => { while (work.length) await work.shift()(); }));
await e.close(); console.log(`${e.name} ${W}: ${n - bad} of ${n}`); process.exit(bad ? 1 : 0);
