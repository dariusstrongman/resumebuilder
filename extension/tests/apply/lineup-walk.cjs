// "Line them up", walked by an invented person with the keyboard only, with the real built extension on rebuilt forms of every system.
//   xvfb-run -a -s "-screen 0 1280x900x24" node lineup-walk.cjs [system ...] [--forms=5] [--bare | --all]     (no answers saved | every setting answered)
// It counts what is left for the person and turns it into seconds with fixed numbers: 0.3 s a word to read (200 words a minute), 1.35 s to think,
// 0.28 s a key (the keystroke-level model of Card, Moran and Newell), 60 s for an answer in own words, 10 s to choose a file.
// It is a model, not a stopwatch on people. Nothing leaves the browser.
if (!process.env.BUILT) { process.env.BUILT = require('path').join(__dirname, '../../../extension-build/unpacked-apply-tests'); require('child_process').execFileSync(process.platform === 'win32' ? 'py' : 'python3', [require('path').join(__dirname, '../../build.py'), '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'] }); }
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { start, sleep } = require('../kit.cjs');
const { handover } = require('./unseen/score-unseen.cjs');
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apply-key.json')));
const args = process.argv.slice(2), most = +(args.find((arg) => arg.startsWith('--forms='))?.slice(8) || 5), BARE = args.includes('--bare');
const read = (...parts) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, ...parts))); } catch (_) { return undefined; } };
const ALL = fs.readdirSync(path.join(__dirname, 'sites')).concat('workday'), only = args.filter((arg) => !arg.startsWith('--'));
const uuid = () => require('crypto').randomUUID();
// the panel stands in a closed box, so it is read the way the tests always read it
async function panel(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let out = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-LINE'; if (here && node.nodeType === 3) out += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  page.asked ||= new Map(); page.open = [];   // everything that was on the list, on any page of the form
  const rows = (node, inside) => { const here = inside || node.nodeName === 'TAILOR-LINE'; const kind = (node.attributes || []).join(' '); if (here && node.nodeName === 'BUTTON' && /\bgo\b/.test(kind) && !/\bdone\b/.test(kind)) { const words = []; const text = (each) => { if (each.nodeType === 3) words.push(each.nodeValue); (each.children || []).forEach(text); }; text(node); if (words.length > 1) { page.asked.set(words[0], words[1]); page.open.push(words.join(' | ')); } } if (node.nodeName === 'DETAILS') return; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) rows(child, here); };
  rows(root, false);
  return out.replace(/\s+/g, ' ').trim();
}
const until = async (page, pattern, ms = 60000) => { const end = Date.now() + ms; let now = ''; do { now = await panel(page).catch(() => ''); if (pattern.test(now)) return now; await sleep(120); } while (Date.now() < end); return now; };
const STOP = /left for you, then|This page is done|Ready\. Press Submit|Did you send it|could not find|Sign in on|Enter the code|Answer the check|did not take it|You already applied|This job is closed|Choose "Apply|Press Apply|^Sent |These are left|That was the last|Please finish this one|The page wants a change|Nothing to fill in here/;
const left = (text) => +(text.match(/^(\d+) left for you/)?.[1] || 0);
const focused = (page) => page.evaluate(() => {
  const el = __w.active();
  if (!el || el === el.ownerDocument.body) return null;
  const words = (el.labels?.[0]?.innerText || el.getAttribute('aria-label') || '').slice(0, 600);
  return { tag: el.tagName, type: el.type || '', role: el.getAttribute('role') || '', pop: el.getAttribute('aria-haspopup') || el.dataset.uxiWidgetType || (el.getAttribute('aria-autocomplete') === 'list' ? 'list' : ''), words, checked: !!el.checked, value: String(el.value || '').slice(0, 40), max: el.maxLength, own: el.tagName === 'TAILOR-LINE', hint: el.placeholder || '', date: /date|mm|yyyy|^(from|to)\b/i.test((el.placeholder || '') + el.type + words) };
});
// a control that is no plain field: click it, type a start if it is a search, click a choice. 1.1 s to point and 0.2 s to click, each time
async function mouse(page, tries, add) {
  const deep = `(() => { let el = __w.active(); return el; })()`;
  const choice = () => page.evaluate(() => {
    const all = []; const walk = (root) => { for (const el of __w.all(root)) { if (!el.closest('[data-automation-id="selectedItem"],[data-automation-id="selectedItemList"]') && el.matches('[role=option],[role=gridcell],[role=menuitem],[role=listitem][title],spl-select-option,.select__option') && el.checkVisibility() && el.__rect().height > 4 && !/^(select( one)?|please select|choose.*|no (options|results).*|-+|\u2013.*)?$/i.test((el.innerText || el.getAttribute('title') || '').trim())) all.push(el); } }; walk(document);
    const deepAll = __w.all, frame = __w.frame(), el = all.find((one) => frame?.contains(one)) || all[0]; if (!el) return null; el.scrollIntoView({ block: 'nearest' }); const box = el.__rect(); return [box.x + 12, box.y + box.height / 2];
  });
  let to = await choice();
  if (!to) {
    const spot = await page.evaluate(`(() => { const deepAll = __w.all, frame = __w.frame(); let el = ${deep}; if (frame && !frame.contains(el)) { const inside = deepAll(frame); el = inside.find((one) => one.matches('[role="radio"],spl-radio,.gnewtonYes')) || inside.find((one) => one.matches('input:not([type="hidden"]),select,button,[role="combobox"]') && one.__rect().height) || inside.find((one) => one.id && one.tagName !== 'LABEL') || frame; } el.scrollIntoView({ block: 'center' }); const box = el.__rect(); return [box.x + Math.min(box.width / 2, 60), box.y + box.height / 2]; })()`);
    await page.mouse.click(...spot); add(1.3); await sleep(500); to = await choice();
  }
  if (!to && await page.evaluate(`${deep}?.tagName === 'INPUT'`)) { await page.keyboard.press('Control+a'); if (!page.tree) await page.keyboard.type(['a', 'TX', 'Hi', 'Te', 'Da'][tries % 5]); else { await page.keyboard.press('Backspace'); if (tries > 1) await page.keyboard.type('o'); await page.keyboard.press('Enter'); } add(0.8); await sleep(900); to = await choice(); }
  if (to) { await page.mouse.click(...to); add(1.3 + 1.5); }
  await sleep(250); to = page.tree && await choice(); if (to) { await page.mouse.click(...to); add(1.3 + 1.5); }   // Workday's lists have two levels
  await sleep(250);
}
(async () => {
  const { PEOPLE } = await import('./unseen/people.mjs');
  const me = handover(PEOPLE.returner, 40);
  Object.assign(me.profile, { street: PEOPLE.returner.address.street, zip: PEOPLE.returner.address.zip });   // a profile that is filled in, as the dashboard asks for it
  // --all: every one of our settings is answered, the best case for the person
  if (args.includes('--all')) { for (const file of ['person', 'questions-data']) require('vm').runInThisContext(fs.readFileSync(path.join(__dirname, '../../src-apply/apply', file + '.js'), 'utf8')); const PICK = { age: '21plus', transport: 'car', crime: 'none', noncompete: 'none', shifts: ['days'], lift: 50, disability: 'no', trans: 'no' }; for (const { id, options, many } of applyQuestionData.SETTINGS) if (me.saved.facts[id] === undefined || me.saved.facts[id] === 'ask') { const keys = options && Object.keys(options); if (PICK[id] !== undefined) me.saved.facts[id] = PICK[id]; else if (keys) me.saved.facts[id] = keys.includes('yes') ? 'yes' : many ? [keys[0]] : keys[0]; } }
  const esbuild = require('esbuild');
  const code = (id) => (id === 'workday' ? fs.readFileSync(path.join(__dirname, 'workday/page.js'), 'utf8') : esbuild.buildSync({ entryPoints: [path.join(__dirname, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text).replace(/<\/script/g, '<\\/script');
  const kit = await start({ headless: false, size: [1280, 900] }), rows = [], pages = new Map(), stuck = [];
  // the copies of a wizard go on when their "Next" is pressed and nothing required is empty, as the real ones do
  const NEXT = `document.addEventListener('click', (event) => { const at = event.composedPath().find((el) => el.tagName === 'BUTTON' || el.tagName === 'A' && el.getAttribute('role') === 'button'); if (at && /^(next|continue|save and continue|save & continue)$/i.test((at.innerText || at.value || '').trim()) && window.go && !window.needed?.().length) setTimeout(() => window.go(), 60); });`;
  await kit.context.route((url) => pages.has(url.href.split('&step=')[0].split('#')[0]) || [...pages.keys()].some((each) => new URL(each).hostname === url.hostname), (route) => {
    const html = pages.get(route.request().url().split('&step=')[0].split('#')[0]);
    return route.request().isNavigationRequest() && html ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : route.abort();
  });
  // looks through web components and frames of the same site, and gives places on the screen, not in the frame
  await kit.context.addInitScript(() => {
    const inside = (el) => { try { return el.shadowRoot || el.tagName === 'IFRAME' && el.contentDocument; } catch (_) { return null; } };
    const all = (root) => [...root.querySelectorAll('*')].flatMap((el) => inside(el) ? [el, ...all(inside(el))] : [el]);
    window.__w = { all, frame: () => all(document).find((el) => /3px solid/.test(el.style?.outline)), active: () => { let el = document.activeElement; while (el && inside(el)?.activeElement) el = inside(el).activeElement; return el; } };
    const add = (proto) => { proto.__rect = function () { const box = this.getBoundingClientRect(); let x = box.x, y = box.y; for (let view = this.ownerDocument.defaultView; view && view.frameElement; view = view.parent) { const out = view.frameElement.getBoundingClientRect(); x += out.x; y += out.y; } return { x, y, width: box.width, height: box.height, right: x + box.width, bottom: y + box.height }; }; };
    add(Element.prototype);
  });
  const dash = await kit.open('https://www.atshack.com/account.html');
  await kit.worker().evaluate((facts) => chrome.storage.local.set({ auto: { on: false, facts } }), BARE ? {} : me.saved.facts);
  const ask = (message) => dash.evaluate(([to, what]) => new Promise((done) => chrome.runtime.sendMessage(to, what, (answer) => done(answer ?? chrome.runtime.lastError?.message))), [EXT, { v: 1, ...message }]);
  // the systems with pages of a server: one form at a time, and the person's own steps (sign in, agree) are pressed where the copy marks them
  const SECOND = ['paycor', 'taleo', 'successfactors', 'icims'], second = { site: null, shape: null, state: null, host: '' };
  await kit.context.route((url) => second.host === url.hostname, (route) => { const got = second.site.respond(new URL(route.request().url()), second.shape, {}, second.state); return route.fulfill({ contentType: 'text/html; charset=utf-8', body: got?.go ? `<script>location.replace(${JSON.stringify(got.go)})</script>` : got || '' }); });
  const runs = (only.length ? only : ALL).flatMap((id) => SECOND.includes(id) ? Object.keys(require(`./sites/${id}/shapes.cjs`)).slice(0, most).map((name) => [id, name]) : [[id]]);
  for (const [id, alone] of runs) {
    const shapes = alone ? {} : id === 'workday' ? require('./workday/shapes.cjs') : read('sites', id, 'shapes.json'), names = Object.keys(shapes.shapes || shapes), set = shapes.shapes || shapes;
    const seen = new Set(), pick = [];
    const jobs = [...new Set(names.map((name) => /^(oracle|paylocity|smartrecruiters)$/.test(id) ? name.replace(id === 'paylocity' ? /-\d+$/ : /-(p\d+|profile|questions)$/, '') : name))], chosen = jobs.filter((_, i) => i % Math.max(1, Math.floor(jobs.length / most)) === 0).slice(0, most);
    const whole = names.filter((name) => chosen.some((job) => name === job || /^(oracle|paylocity|smartrecruiters)$/.test(id) && name.startsWith(job + '-')));
    for (let i = 0; i < whole.length && pick.length < 10; i++) { const shape = set[whole[i]]; let { url } = shape; if (id === 'phenom') url = url.replace(/^https:\/\/[^/]+/, 'https://jobs.bswhealth.com'); // some copies share one address: every job gets its own number
      if (id === 'greenhouse') url = url.replace(/jobs\/\d+/, 'jobs/' + (5000 + i)); if (id === 'lever') url = url.replace(/\d{4}(\/apply)?$/, String(1000 + i) + '$1'); if (id === 'paylocity') url = url.replace(/\d+$/, String(7100000 + i));
      if (id === 'smartrecruiters') url = url.replace(/[0-9a-f]{4}(\?|$)/, String(1000 + i) + '$1'); if (id === 'oracle') url = url.replace(/\/job\/\d+/, '/job/' + (300000 + i));
      if (seen.has(url)) continue; seen.add(url); pick.push([whole[i], { ...shape, url }]); }
    require('vm').runInThisContext(fs.readFileSync(path.join(__dirname, '../../src-apply/apply/sites', id + '.js'), 'utf8'));
    for (const each of pick) { const shape = each[1]; shape.copy = shape.url; shape.url = applySites[id].open(new URL(shape.url)) || shape.url; }
    if (alone) {
      Object.assign(second, { site: require(`./sites/${id}/page.js`), shape: require(`./sites/${id}/shapes.cjs`)[alone], state: { sent: 0, who: { first: me.profile.firstName, last: me.profile.lastName, email: me.profile.email } } }); second.host = new URL(second.site.link).hostname;
      const url = applySites[id].open(new URL(second.site.link)); pick.push([alone, { url, copy: url }]);
      await kit.worker().evaluate(() => chrome.storage.local.remove('gate'));   // every shape has the same address: the last one is no send of this one
    }
    const bundle = alone ? '' : code(id), given = { common: read('sites', id, 'common.json'), lists: { ...read('lists.json'), ...read('sites', id, 'lists.json') }, STATES: 'AL Alabama,AZ Arizona,CA California,FL Florida,GA Georgia,IL Illinois,MD Maryland,NY New York,OH Ohio,OR Oregon,TX Texas,VA Virginia,WA Washington'.split(',').map((each) => ({ value: each.slice(0, 2), label: each.slice(3) })), account: { email: me.profile.email, first: me.profile.firstName, last: me.profile.lastName }, siteGuess: null };
    if (!alone) for (const [, shape] of pick) pages.set(shape.url, `<!doctype html><html><head><meta charset="utf-8"><title>Apply</title></head><body style="font:16px Arial;max-width:760px;margin:20px auto"><div id="root"></div><script>if (location.href === ${JSON.stringify(shape.url)}) history.replaceState(null, '', ${JSON.stringify(shape.copy)});${id === 'workday' ? 'window.__wd=' + JSON.stringify({ shape: { ...shape, url: shape.copy, signin: '' } }).replace(/</g, '\\u003c') : 'window.__form=' + JSON.stringify({ shape: { ...shape, url: shape.copy }, ...given }).replace(/</g, '\\u003c')};${NEXT}</script><script>${bundle}</script></body></html>`);
    const applications = pick.map(([name, shape]) => ({ id: uuid(), url: shape.url, title: name, company: 'Harbor Co ' + name, resume: me.resume, resumeText: me.text, profile: me.profile, country: 'US', here: me.saved.here, answers: BARE ? [] : me.saved.given }));
    const before = new Set(kit.context.pages()), from = Date.now();
    let answer = await ask({ type: 'lineup.start', applications });
    if (answer.step === 'ask') {
      let win; for (let i = 0; i < 60 && !(win = kit.context.pages().find((page) => page.url().includes('/apply/ask.html'))); i++) await sleep(100);
      await win.waitForFunction(() => document.getElementById('job').textContent); await win.bringToFront(); await win.click('#yes'); await sleep(900);
      execFileSync('python3', [path.join(__dirname, '../xkey.py'), 'Tab', 'Return']);
    } else if (!answer.ok) { console.log(id, 'not started', JSON.stringify(answer)); continue; }
    for (const [name] of pick) {
      let page; const { url } = pick.find(([each]) => each === name)[1], base = (link) => link.split('&step=')[0].split('#')[0];
      for (let i = 0; i < 200 && !page; i++) { page = kit.context.pages().find((each) => !before.has(each) && alone ? !before.has(each) && !each.done && each.url().includes(second.host) : !before.has(each) && [base(url), base(pick.find(([one]) => one === name)[1].copy)].includes(base(each.url()))); if (!page) await sleep(100); }
      if (page) page.tree = id === 'workday';
      const row = { system: id, form: name, items: 0, long: 0, next: 0, seconds: 0, wait: 0, end: '' };
      rows.push(row);
      if (!page) { row.end = 'did not open'; continue; }
      page.done = true;
      // Playwright tells every page that it is in front, so Chrome itself is asked which tab is
      const front = () => kit.worker().evaluate((link) => chrome.tabs.query({ active: true }).then((tabs) => tabs.some((tab) => tab.url === link)), page.url());
      for (let i = 0; i < 100 && !(await front()); i++) await sleep(100);
      const shown = Date.now();
      let now = await until(page, STOP); row.wait = Math.round((Date.now() - shown) / 100) / 10;
      if (process.env.OUT && name === pick[0][0]) await page.screenshot({ path: `${process.env.OUT}/line-${id}.png` });
      const add = (seconds) => { row.seconds += seconds; }, key = async (...names) => { for (const each of names) { await page.keyboard.press(each); await sleep(40); } add(names.length * 0.28); };
      let tries = 0, same = '';
      for (let turn = 0; turn < 60 && !row.end; turn++) {
        const own = /^(Sign in on|Enter the code|Answer the check|Read and answer|Go on to the form|Press Apply|Choose )/.test(now) && (await Promise.all(page.frames().map((frame) => frame.$('[data-person]').catch(() => null)))).find(Boolean);
        if (own) {   // the person's own step
          row.own = (row.own || 0) + 1; const where = () => page.frames().map((frame) => frame.url()).join(), was = where(); await own.click(); for (let i = 0; i < 40 && where() === was; i++) await sleep(100); await page.waitForLoadState('load').catch(() => {}); await sleep(600); now = await until(page, STOP); if (row.own > 6) row.end = 'the person\'s own step again and again'; continue;
        }
        if (/^Did you send it/.test(now)) { row.end = 'asked'; add(1.35 + 2 * 0.28); }
        else if (/^(Sent |These are left|That was the last)/.test(now)) row.end = 'receipt';
        else if (!/^\d+ left|^This page is done|^Ready|^The page wants a change|^Nothing to fill in here/.test(now)) row.end = now.slice(0, 60);
        if (row.end) break;
        if (/^Ready/.test(now)) { await key('Alt+n'); const at = await focused(page); if (!/submit|send|apply/i.test(await page.evaluate(() => { let el = __w.active(); return !el || el === el.ownerDocument.body ? '' : (el.innerText || el.value || '') + (el.getRootNode().host?.innerText || '') + el.type; }))) { const spot = await page.evaluate(() => { const frame = __w.frame(); const el = frame && ([frame, ...frame.querySelectorAll('*')].reverse().find((each) => /^(submit|send|apply)/i.test((each.innerText || '').trim()))); if (!el) return null; const box = el.__rect(); return [box.x + box.width / 2, box.y + box.height / 2]; }); if (!spot) { row.end = 'no Submit button reached ' + JSON.stringify(at)?.slice(0, 80); break; } add(1.35 + 1.3); await page.mouse.click(...spot); now = await until(page, /^(Did you send|Sent |These are left|That was the last|The page did not|Sign in|Enter the|Answer the)/, 14000); if (/^Ready|^Waiting/.test(now)) row.end = 'nothing happened after Submit: ' + now.slice(0, 60); continue; } add(1.35); await key('Enter'); now = await until(page, /^(Did you send|Sent |These are left|That was the last|The page did not|Sign in|Enter the|Answer the)/, 14000); if (/^Ready|^Waiting/.test(now)) row.end = 'nothing happened after Submit: ' + now.slice(0, 60); continue; }
        if (/^(This page is done|The page wants a change|Nothing to fill in here)/.test(now)) { row.next++; add(1.35); if (/its own button/.test(now)) await (await Promise.all(page.frames().map((frame) => frame.$('[data-next]').catch(() => null)))).find(Boolean)?.click(); else await key('Alt+n'); await sleep(900); const was = now; now = await until(page, STOP); if (now === was && ++tries > 1) row.end = /^(oracle|paylocity|smartrecruiters)$/.test(id) ? 'page done' : 'Next does not go on'; continue; }
        // one thing that is the person's
        const many = left(now), label = (page.open[0] || '').slice(0, 120);
        if (label === same) tries++; else { tries = 0; same = label; }
        // a control of the copy that neither keys nor clicks move, such as a month picker: the copy fills in what is required itself. Counted as 8 s and listed
        if (tries === 4 && await page.evaluate(() => typeof window.finish === 'function')) { await page.evaluate(() => window.finish()); row.helped = [...(row.helped || []), label]; add(8); await sleep(900); now = await until(page, STOP); if ((page.open[0] || '').slice(0, 120) !== label) continue; }
        if (tries > 4) { row.end = 'stuck: ' + label; const at = await focused(page); stuck.push([name, label, JSON.stringify(at), page.frame]); break; }
        await key('Alt+n'); await sleep(120);
        page.frame = await page.evaluate(() => __w.frame()?.outerHTML.slice(0, 700) || 'no frame').catch(() => '');
        const at = await focused(page) || { tag: 'DIV', type: '', role: '', pop: '', words: '' }, native = (at.tag === 'SELECT' || at.tag === 'TEXTAREA' || /^(checkbox|radio|file)$/.test(at.type) || at.tag === 'INPUT' && at.role !== 'combobox' && !at.pop);
        if (!tries) { row.items++; add(1.35 + Math.min(20, (at?.words || '').split(/\s+/).length * 0.3)); }
        if (/not a robot/.test(label)) { add(8); await page.evaluate(() => { let el = document.querySelector('[name="g-recaptcha-response"]'); if (!el) { el = document.createElement('textarea'); el.name = 'g-recaptcha-response'; el.hidden = true; document.querySelector('form').append(el); } el.value = 'passed'; }); }   // the copy has no real check: 8 s is a guess
        else if (/^The resume on your profile there/.test(label)) { add(2); await sleep(200); }   // looked at, and left as it is
        else if (!at) { await sleep(300); }
        else if (at.role === 'spinbutton') { add(3); for (const part of ['01', '04', '2027']) { const here = await focused(page); const words = /year/i.test(here?.words || '') ? '2027' : /day/i.test(here?.words || '') ? '04' : '01'; if (here?.role !== 'spinbutton') break; await page.keyboard.type(words); await page.keyboard.press('Tab'); add(words.length * 0.28 + 0.28); if (part === '2027') break; } }
        else if (at.tag === 'BUTTON' && /upload|file|transcript|attach/i.test(label)) { add(10); await page.evaluateHandle(() => { const deepAll = __w.all, frame = __w.frame(); return frame ? deepAll(frame).find((one) => one.type === 'file') : null; }).then((el) => el.asElement()?.setInputFiles({ name: 'mine.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })).catch(() => {}); }
        else if ((tries || page.tree) && !native) await mouse(page, tries, add);
        else if (/^(checkbox)$/.test(at.type) || at.role === 'checkbox') { if (!at.checked || tries) await key('Space'); }
        else if (at.type === 'radio' || at.role === 'radio') { add(tries ? 0 : 1.5); await key(tries % 2 ? 'ArrowDown' : 'Space'); }
        else if (at.type === 'file') { add(10); await page.evaluateHandle(() => { let el = __w.active(); return el; }).then((el) => el.asElement().setInputFiles({ name: 'mine.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })).catch(() => {}); }
        else if (at.tag === 'SELECT') { add(tries ? 0 : 2.4); await key('ArrowDown'); }
        else if (at.role === 'combobox' || at.pop || at.tag === 'BUTTON' || at.tag === 'DIV' || at.tag === 'SPL-SELECT') { add(tries ? 0 : 2.4); if (tries === 1) await key('Space'); await key(tries === 2 ? 'Enter' : 'ArrowDown'); await sleep(350); if (tries !== 3) await key('ArrowDown'); await sleep(80); await key('Enter'); }
        else if (at.tag === 'TEXTAREA') { row.long++; if (!tries) add(60); await page.keyboard.type('I like this work and I live close by.'); }
        else if (at.tag === 'INPUT') { const words = at.type === 'date' ? '01042027' : at.date ? (/dd/i.test(at.hint) ? '01/04/2027' : /to\b/i.test(at.words) ? '05/2020' : '02/2018') : at.type === 'number' || /year|number|how many|salary|pay|\$/i.test(at.words) ? '20' : /address|street/i.test(at.words + label) ? '2114 Oram St' : at.type === 'email' || /e-?mail/i.test(at.words) ? me.profile.email : at.type === 'tel' ? '2145550142' : 'Robin Vale'; await page.keyboard.type(words.slice(0, at.max > 0 ? at.max : 60)); add(words.length * 0.28); if (tries) await key('Tab'); }
        else { await key('Space'); }
        const end = Date.now() + 2500; do { await sleep(200); now = await panel(page); } while (Date.now() < end && left(now) === many);
        if (!STOP.test(now)) now = await until(page, STOP);
      }
      if (process.env.OUT && !/asked|receipt|page done/.test(row.end)) await page.screenshot({ path: `${process.env.OUT}/stuck-${name}.png` }).catch(() => {});
      row.seconds = Math.round(row.seconds); row.list = [...page.asked]; row.error = await page.evaluate(() => document.querySelector('tailor-line')?.dataset.error || '').catch(() => '');
      if (row.end === 'asked') {   // "Yes, I sent it", with the mouse: the panel is ours and always there
        const { root } = await page.cdp.send('DOM.getDocument', { depth: -1, pierce: true }); let yes; const walk = (node, inside) => { const here = inside || node.nodeName === 'TAILOR-LINE'; if (here && node.nodeName === 'BUTTON' && /Yes, I sent/.test(node.children?.[0]?.nodeValue || '')) yes = node.nodeId; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); }; walk(root, false);
        const { model } = await page.cdp.send('DOM.getBoxModel', { nodeId: yes }); await page.mouse.click((model.border[0] + model.border[4]) / 2, (model.border[1] + model.border[5]) / 2); await sleep(500);
      } else if (row.end !== 'receipt') {   // go on with the next one all the same
        const { root } = await page.cdp.send('DOM.getDocument', { depth: -1, pierce: true }); let go; const walk = (node, inside) => { const here = inside || node.nodeName === 'TAILOR-LINE'; if (here && node.nodeName === 'BUTTON' && /Later, next/.test(node.children?.[0]?.nodeValue || '')) go = node.nodeId; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); }; walk(root, false);
        if (go) { const { model } = await page.cdp.send('DOM.getBoxModel', { nodeId: go }); await page.mouse.click((model.border[0] + model.border[4]) / 2, (model.border[1] + model.border[5]) / 2); await sleep(400); }
      }
      console.log(JSON.stringify(row));
    }
    for (const page of kit.context.pages()) if (!before.has(page)) await page.close().catch(() => {});
    await sleep(700);
  }
  const mid = (list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? '';
  console.table([...new Set(rows.map((row) => row.system))].map((id) => { const mine = rows.filter((row) => row.system === id), good = mine.filter((row) => /asked|receipt|page done/.test(row.end)); return { system: id, forms: mine.length, finished: good.length, 'things left (middle)': mid(good.map((row) => row.items)), 'seconds (middle)': mid(good.map((row) => row.seconds)), slowest: Math.max(0, ...good.map((row) => row.seconds)), 'waited (middle)': mid(mine.slice(1).map((row) => row.wait)) }; }));
  for (const each of stuck) console.log('stuck', each.join(' | ').slice(0, 1100));
  if (process.env.OUT) fs.writeFileSync(process.env.OUT + `/walk.json`, JSON.stringify(rows));
  await kit.context.close(); process.exit(0);
})().catch((error) => { console.error(error); process.exit(1); });
