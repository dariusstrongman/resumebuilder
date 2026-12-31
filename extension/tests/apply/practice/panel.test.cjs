// The real built extension in a real Chrome window on the practice forms: it fills in, the PERSON presses Send with a real click, and the panel has to ask
// "did you send it?", whatever kind of button that is. Needs a display and python-xlib, like ../flow.test.cjs.   node practice/panel.test.cjs jazzhr|ukg|adp
process.env.BUILT ||= require('path').join(__dirname, '../../../../extension-build/unpacked-apply-tests');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { start, report, sleep } = require('../../kit.cjs');
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../apply-key.json'))), [person] = require('./people20.cjs'), id = process.argv[2] || 'jazzhr';
const form = JSON.parse(JSON.stringify(require(`./forms-${id}.cjs`).short)), SEND = { jazzhr: '#resumator-submit-resume', ukg: '[data-automation="btn-submit"]', adp: '#submitApplication' }[id];
form.after = 'silent';   // the page says nothing. The panel must not guess, it must ask
const code = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, `pages/${id}.js`)], bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = `<!doctype html><html><head><meta charset="utf-8"><title>Apply</title></head><body><div id="root"></div><script>window.__practice=${JSON.stringify({ form, person: { first: person.first, last: person.last, email: person.email, phone: person.phone } }).replace(/</g, '\\u003c')}</script><script>${code}</script></body></html>`;
const panel = async (page) => {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let text = ''; const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) text += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false); return text.replace(/\s+/g, ' ').trim();
};
const until = async (page, pattern, ms = 25000) => { let now = ''; for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { now = await panel(page).catch(() => ''); if (pattern.test(now)) break; } return now; };
(async () => {
  const t = report('practice panel ' + id), kit = await start({ headless: false, size: [1280, 900] }), host = new URL(form.url).hostname, got = [];
  try {
    await kit.context.route((url) => url.hostname === host, (route) => { const what = new URL(route.request().url()).pathname; if (/^\/practice-/.test(what)) { got.push(what); return route.fulfill({ body: 'ok' }); } return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }); });
    const dash = await kit.open('https://www.atshack.com/account.html'), asks = kit.context.waitForEvent('page', { timeout: 8000 });
    const answer = await dash.evaluate(([to, message]) => new Promise((done) => chrome.runtime.sendMessage(to, message, done)), [EXT, { type: 'apply.start', v: 1, application: { id: '11111111-2222-4333-8444-555555555561', url: form.url, title: 'Practice job', company: 'Harbor Co', resume: person.resume, resumeText: person.text, profile: person.profile, country: 'US', saved: person.saved } }]);
    t.ok(answer.ok, 'the job is taken', answer);
    const ask = await asks; await ask.waitForFunction(() => document.getElementById('job').textContent);
    const opens = kit.context.waitForEvent('page', { timeout: 9000 }); await ask.bringToFront(); await ask.click('#yes'); await sleep(1000);
    execFileSync('python3', [path.join(__dirname, '../../xkey.py'), 'Tab', 'Return']);
    const page = await opens; await page.bringToFront();
    let now = await until(page, /Filled in\. Check it/);
    t.ok(/Filled in/.test(now) && !got.length, 'filled in, nothing sent', now.slice(0, 200));
    // the person: the check, the rest of the form, page after page, and one real click on Send
    if (id === 'jazzhr') { now = await until(page, /Answer the check/); t.ok(/Answer the check/.test(now), 'when nothing else is open, the "Human Check" is what is left', now.slice(0, 200)); await page.evaluate(() => { document.getElementById('g-recaptcha-response').value = 'a person did this'; }); now = await until(page, /Filled in\. Check it/); t.ok(/Filled in\. Check it/.test(now), 'after the check the list comes back', now.slice(0, 200)); }
    if (id === 'ukg' && await page.evaluate(() => !!window.needed().length)) await page.evaluate(() => { for (const el of document.querySelectorAll('select')) if (!el.value) { el.selectedIndex = 1; el.dispatchEvent(new Event('change', { bubbles: true })); } });
    if (id === 'adp') { while (await page.evaluate(() => !document.getElementById('submitApplication'))) { await page.evaluate(() => window.go()); await sleep(300); } await sleep(2500); await page.click('#checkbox_1'); await page.fill('#electronicSignature', 'Mara Quill'); if (await page.evaluate(() => !!window.needed().length)) t.ok(false, 'the last page is complete', await page.evaluate(() => window.needed())); }
    await page.click(SEND);
    now = await until(page, /did you send/i, 8000);
    t.ok(/did you send/i.test(now) && got.filter((each) => each === '/practice-got').length === 1, 'the person pressed Send: the panel asks if it was sent, and the company got it once', [now.slice(0, 200), got]);
  } catch (error) { t.ok(false, 'the flow ran', error.stack.slice(0, 900)); }
  await kit.stop(); t.end();
})();
