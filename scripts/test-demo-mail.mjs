// test-demo-mail.mjs: "Their emails" in the demo strip. Start the demo first: node scripts/demo_all.mjs 4800; then node scripts/test-demo-mail.mjs [port] [folder for pictures]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = 'http://127.0.0.1:' + (+process.argv[2] || 4800), OUT = process.argv[3]; let bad = 0; if (OUT) mkdirSync(OUT, { recursive: true });
const ok = (t, x, more = '') => { if (!x) bad++; console.log((x ? 'ok   ' : 'FAIL ') + t + (x ? '' : ' ' + more)); };
const SAY = ['Your next application starts here', 'Found a job you want? Paste the posting and add your resume. We’ll tailor it to that job using only your real experience.', 'It’s $1. No subscription required.', 'Tailor my resume', 'Every resume you make while signed in is saved to your account until you delete it. You can download it as a PDF or Word file anytime.', 'The ATSHack Team'];
const txt = readFileSync(new URL('../email-templates/welcome.txt', import.meta.url), 'utf8'); ok('the plain text version has the same words', SAY.every((s) => txt.includes(s)));
const b = await chromium.launch();
/** the lowest contrast of any text in the email: text color against the nearest solid background */
const contrast = () => { const n = (c) => (c.match(/[\d.]+/g) || []).map(Number), L = (c) => { const [r, g, l] = c.map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * l; }; let low = [99, ''];
  for (const e of document.querySelectorAll('body *')) { if (![...e.childNodes].some((x) => x.nodeType === 3 && x.data.trim()) || !e.offsetWidth || e.tagName === 'STYLE') continue; let p = e, bg = [255, 255, 255]; for (; p; p = p.parentElement) { const c = n(getComputedStyle(p).backgroundColor); if (c.length === 3 || c[3] > 0) { bg = c.slice(0, 3); break; } } const a = L(n(getComputedStyle(e).color).slice(0, 3)), z = L(bg), r = (Math.max(a, z) + .05) / (Math.min(a, z) + .05); if (r < low[0]) low = [+r.toFixed(2), e.textContent.trim().slice(0, 40)]; } return low; };
await Promise.all([[1440, 900], [768, 1000], [390, 844]].map(async ([w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(), errs = [], away = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('request', (r) => { if (!r.url().startsWith(AT) && !/^(about|data|blob):/.test(r.url())) away.push(r.url()); });
  await p.goto(AT + '/'); await p.click('#m'); const shell = p.frames().find((f) => f.parentFrame() === p.mainFrame()); await shell.waitForURL('**/demo-mail**'); await shell.waitForSelector('nav a[aria-current]');
  ok(w + ' the strip fits', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#s button')].every((x) => { const r = x.getBoundingClientRect(); return r.right <= innerWidth && r.left >= 0 && r.bottom <= innerHeight; })));
  ok(w + ' the strip leads back', /Back to the dashboard/.test(await p.textContent('#m')));
  for (const mail of ['welcome', 'order', 'reset']) for (const on of ['computer', 'phone']) for (const look of ['light', 'dark']) {
    const name = [w, mail, on, look].join(' '); await shell.click(`nav a[data-id=${mail}]`); await shell.check(`input[value=${on}]`, { force: true }); await shell.check(`input[value=${look}]`, { force: true });
    await p.waitForFunction(([m, l]) => { const d = document.getElementById('f').contentDocument.getElementById('mail'); return d.contentWindow.location.href.endsWith('/demo-mail/' + m + '?look=' + l) && d.contentDocument.readyState === 'complete' && d.offsetHeight > 250; }, [mail, look]);
    const f = shell.childFrames()[0]; await f.evaluate(() => document.fonts.ready); await p.waitForTimeout(80);
    ok(name + ': no sideways scroll, no cut text', await shell.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await f.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight + 1));
    ok(name + ': pictures load, no template marks', await f.evaluate(() => [...document.images].every((i) => i.naturalWidth) && !/[{}]/.test(document.body.innerText)));
    const low = await f.evaluate(contrast); if (mail === 'reset') { if (w === 1440 && on === 'phone' && look === 'light') console.log('note the live reset email, lowest contrast', low); } else ok(name + ': text is readable', low[0] >= 4.5, low);
    if (mail === 'welcome') { const t = (await f.evaluate(() => document.body.innerText)).replace(/\s+/g, ' '); ok(name + ': the decided words, and only those', t.trim() === SAY.join(' '), t); ok(name + ': one logo', await f.evaluate(() => [...document.images].filter((i) => i.offsetHeight).length === 1)); }
    if (OUT) { const s = await shell.$('#win'); if (w === 1440) await s.screenshot({ path: `${OUT}/${mail}-${on}-${look}.png` }); if (mail === 'welcome' && (look === 'light' || w === 390)) await p.screenshot({ path: `${OUT}/page-${w}-${on}-${look}.png` }); }
  }
  await shell.evaluate(() => location.reload()); await shell.waitForSelector('nav a[aria-current]'); ok(w + ' a refresh keeps the choice', await shell.evaluate(() => location.search === '?mail=reset&on=phone&look=dark'));
  await shell.click('nav a[data-id=welcome]'); await shell.waitForFunction(() => document.getElementById('mail').contentDocument.querySelector('a[href="/tailor/"]')); await shell.childFrames()[0].click('a[href="/tailor/"]'); await shell.waitForURL('**/tailor/**'); ok(w + ' the welcome button opens Tailor', true);
  await p.waitForFunction(() => document.getElementById('m').textContent === 'Their emails'); ok(w + ' the strip button changes back', true);
  ok(w + ' no errors on the page', !errs.length, errs.join(' | ')); ok(w + ' the emails ask nothing of other websites', !away.filter((u) => /demo-mail|\.(png|woff2)/.test(u)).length, away.join(' ')); await c.close();
}));
await b.close(); console.log(bad ? bad + ' FAILED' : 'ALL OK'); process.exit(bad ? 1 : 0);
