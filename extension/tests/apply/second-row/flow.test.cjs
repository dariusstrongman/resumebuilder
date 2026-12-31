// The real extension, built from a copy with engine.cjs, in Chromium: dashboard message, the person's own steps, each page filled in, "Did you send it?".
//   node flow.test.cjs taleo|icims|paycor|successfactors|adpmyjobs      The sites are allowed beforehand in the copy; Chrome's own question is tested in ../flow.test.cjs
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const engine = require('./engine.cjs'), id = process.argv[2] || 'taleo', EXT = path.join(__dirname, '../../..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'second-row-'));
fs.cpSync(EXT, dir + '/extension', { recursive: true, filter: (from) => !/^[\\/]tests([\\/]|$)/.test(from.slice(EXT.length)) });
for (const file of engine.files) fs.writeFileSync(`${dir}/extension/src-apply/apply/${file}`, engine.read(file));
execFileSync('python3', [dir + '/extension/build.py', '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, EXT_OUT: dir + '/out' } });
const manifest = JSON.parse(fs.readFileSync(dir + '/out/unpacked-apply-tests/manifest.json'));
manifest.host_permissions = [...(manifest.host_permissions || []), 'https://*.taleo.net/*', 'https://*.icims.com/*', 'https://recruitingbypaycor.com/*', 'https://*.successfactors.com/*', 'https://myjobs.adp.com/*'];
fs.writeFileSync(dir + '/out/unpacked-apply-tests/manifest.json', JSON.stringify(manifest));
process.env.BUILT = dir + '/out/unpacked-apply-tests';
const { start, report, sleep } = require('../../kit.cjs');
const { robin } = require('./people.cjs'), { id: ID } = JSON.parse(fs.readFileSync(EXT + '/apply-key.json'));
const NAME = { taleo: 'taleo-04', icims: 'icims-01', paycor: 'paycor-02', successfactors: 'successfactors-01' }[id];
const site = NAME ? require(`../sites/${id}/page.js`) : { link: 'https://myjobs.adp.com/harborco/cx/job/501', respond: () => '<body><h1>Dispatch Coordinator</h1><script>window.truth = () => ({ 0: document.getElementById("a").value })</script><label for="a">First Name</label><input id="a"><button onclick="window.sent=1">Apply</button>' };
const shape = NAME && require(`../sites/${id}/shapes.cjs`)[NAME], state = { sent: 0, who: { first: 'Robin', last: 'Vale', email: 'robin.vale@example.com' } };
const MUST = { taleo: ['Robin', 'Tacoma', '(253)555-0142', 'United States', 'Washington', 'Fern Movers', 'Mar 2021', 'Robin-Vale.pdf'], icims: ['Robin', 'Tacoma', 'United States', 'Washington', 'Robin-Vale.pdf'], paycor: ['Robin', 'Vale', 'WA', 'Fern Movers', 'Juniper Freight', 'Robin-Vale.pdf'], successfactors: ['Robin', 'United States', 'Washington', 'Fern Movers', 'Robin-Vale.pdf', 'Robin-Vale-letter.pdf'] }[id];

async function panel(page) {   // the panel is closed to the page, so it is read from outside
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let out = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) out += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  return out.replace(/\s+/g, ' ').trim();
}
async function until(page, pattern, ms = 30000) { const end = Date.now() + ms; let now = ''; do { now = await panel(page).catch(() => ''); if (pattern.test(now)) return now; await sleep(200); } while (Date.now() < end); return now; }
(async () => {
  const t = report('second row flow ' + id), kit = await start({ size: [1280, 900] });
  try {
    await kit.context.route((url) => manifest.host_permissions.some((each) => url.href.startsWith(each.slice(0, -1)) || each.includes('*.') && url.hostname.endsWith(each.slice(10, -2))) || /hcaptcha/.test(url.hostname), (route) => {
      const answer = site.respond(new URL(route.request().url()), shape, {}, state);
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: answer?.go ? `<script>location.replace(${JSON.stringify(answer.go)})</script>` : answer || '' });
    });
    const dash = await kit.open('https://www.atshack.com/account.html'), opened = kit.context.waitForEvent('page', { timeout: 9000 });
    const ask = (message) => dash.evaluate(([to, what]) => new Promise((done) => chrome.runtime.sendMessage(to, { v: 1, ...what }, (answer) => done(answer ?? 'refused: ' + chrome.runtime.lastError?.message))), [ID, message]);
    const answer = await ask({ type: 'apply.start', application: { id: '11111111-2222-4333-8444-555555555555', url: site.link, title: 'Dispatch Coordinator', company: 'Harbor Co', resume: robin.resume, resumeText: robin.text, letter: robin.letter } });
    t.ok(answer.ok && answer.site === id && answer.step === 'opened', 'the job link is taken', answer);
    const page = await opened, all = [];
    const inside = () => site.frame ? page.frames().find((frame) => /in_iframe=1/.test(frame.url())) || page.mainFrame() : page.mainFrame();
    if (!NAME) {
      const words = await until(page, /We could not find the form|Fill in this page yourself/);
      t.ok(/Fill in this page yourself|Apply on the page as usual/.test(words), 'it says the person applies here', words);
      t.ok(await page.evaluate(() => !window.sent && !document.getElementById('a').value), 'nothing pressed, nothing typed');
    } else for (let turn = 0; turn < 20 && !state.sent; turn++) {
      await page.waitForLoadState('load'); await sleep(400);
      const hands = await inside().$('[data-person]'), at = page.url() + inside().url();
      if (hands) {
        if (!/\/job\?/.test(at)) { const words = await until(page, /Sign in on this page first|Answer the check on this page first|Enter the code/, 9000); t.ok(/We never see or fill in passwords or codes/.test(words), 'waits for the person: ' + inside().url().slice(-40), words); }
        await hands.click();
      } else {
        const step = turn, words = await until(page, /Filled in\. Check it|Check everything, then submit/);
        await sleep(site.frame ? 5000 : 600);   // a frame that loads again after the resume is filled in once more
        t.ok(/Filled in\. Check it/.test(words) || /Check everything/.test(words) && !(await inside().evaluate(() => /continue|next/i.test(document.querySelector('[data-next]')?.innerText || ''))), 'step filled in ' + step, words.slice(0, 200));
        const { truth, bad } = await inside().evaluate(() => ({ truth: Object.values(window.truth()), bad: window.bad }));
        all.push(...truth); t.ok(!bad, 'pressed nothing that is the person\'s');
        await inside().locator('[data-next]').click();
      }
      for (let i = 0; i < 60 && page.url() + inside().url() === at; i++) await sleep(100);
    }
    if (NAME) {
      for (const value of MUST) t.ok(all.some((each) => each.replace(/\D/g, '') === '2535550142' && /555-0142/.test(value) || each === value), 'the pages held ' + value, all);
      t.ok(state.sent === 1, 'sent once, by the person', state);
      await page.waitForLoadState('load');
      const words = await until(page, /Did you send it\?/, 6000);
      t.ok(/Did you send it\?/.test(words), 'the panel asks if it was sent', words.slice(0, 200));
      t.ok((await ask({ type: 'apply.results' })).results.length === 0, 'the dashboard hears nothing before the person says so');
    }
  } catch (error) { t.ok(false, 'the flow ran', error.stack.slice(0, 700)); }
  await kit.stop(); t.end();
  fs.rmSync(dir, { recursive: true, force: true });
})();
