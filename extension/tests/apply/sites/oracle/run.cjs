// The whole way through sixteen Oracle flows: email step, every page, the small forms, send, thank-you page. Compared with key.json and tiles.json.
//   ORACLE_APP=folder node run.cjs [now|patched] [first|second|oracle-03 ...] [robin|ana|devon] [--slow] [--list]      on Oracle's own page code, see app.cjs
// now: the engine as it is. patched: with engine.patch, the change this system asks for.
// Everything our script may not do (email, terms, code, private questions, signature, Next, Submit) is done by a test person with real clicks and keys.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const flows = require('./flows.cjs'), app = require('./app.cjs'), people = require('../../people.cjs');
const key = require('./key.json'), tileKey = require('./tiles.json');
const ROOT = path.join(__dirname, '../../../../..'), SRC = path.join(ROOT, 'extension/src-apply/apply');
const COUNTY = { robin: ['Pierce'], ana: ['Sangamon'] };   // follows from the city, the page itself fills it in
const same = (a, b) => String(a).toLowerCase().replace(/\s+/g, ' ').trim() === String(b).toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (text) => String(text).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

function engine(patched) {
  let dir = SRC;
  if (patched) {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-'));
    fs.mkdirSync(dir + '/extension/src-apply/apply', { recursive: true });
    for (const name of ['fill.js', 'panel.js']) fs.copyFileSync(path.join(SRC, name), dir + '/extension/src-apply/apply/' + name);
    execFileSync('git', ['apply', path.join(__dirname, 'engine.patch')], { cwd: dir, env: { ...process.env, GIT_CEILING_DIRECTORIES: os.tmpdir() } });
    dir += '/extension/src-apply/apply';
  }
  return [path.join(SRC, 'person.js'), path.join(SRC, 'sites/oracle.js'), path.join(dir, 'fill.js')].map((name) => fs.readFileSync(name, 'utf8'));
}

// what the page shows for a field, read by the test itself and not by our code
const look = (page, fields) => page.evaluate((fields) => {
  const line = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const shows = (el) => el.checkVisibility({ visibilityProperty: true });
  return fields.map(({ kind, name, label, section }) => {
    if (kind === 'tiles') return '';
    if (kind === 'file') {
      const host = document.querySelector({ resume: 'resume-upload-button', coverLetter: 'cover-letter-upload-button' }[name] || '.apply-flow-block--misc-attachments');
      return line(host?.querySelector('.attachment-upload-button__download, .misc-attachment-list__item-name')?.textContent);
    }
    if (kind === 'agree') return document.querySelector('opt-in input')?.checked ? 'yes' : '';
    const row = [...document.querySelectorAll('.input-row')].find((each) => !each.querySelector('.input-row') && [...each.querySelectorAll('.input-row__label')].some((own) => line(own.querySelector('.input-row__linebreak, .input-row__label-text')?.textContent).replace(/\s*\*$/, '') === label) &&
      (!section || line(each.closest('.apply-flow-block')?.querySelector('.apply-flow-block__title')?.textContent) === section) && !each.closest('.profile-item-content') && shows(each));
    if (!row) return '(no such field)';
    if (kind === 'phone') { const tel = row.querySelector('input[type=tel]').value; return tel ? row.querySelector('input[role=combobox]').value + ' ' + tel : ''; }
    if (kind === 'date') return [...row.querySelectorAll('input')].map((el) => el.value).join('');
    const pills = [...row.querySelectorAll('.cx-select-pill-section--selected')].map((el) => line(el.textContent));
    const boxes = [...row.querySelectorAll('input[type=radio],input[type=checkbox]')].filter((el) => el.checked).map((el) => line(document.querySelector(`label[for="${el.id}"]`)?.textContent));
    return [...pills, ...boxes].join('; ') || line([...row.querySelectorAll('input:not([type=radio]):not([type=checkbox]),textarea:not([aria-hidden])')].map((el) => el.value).join(' '));
  });
}, fields);

// the test person answers what is still open and needed, as people do: real clicks, real keys
async function person(page, fields, truth, who, flow) {
  const sign = () => page.evaluate(() => ['firstName', 'lastName'].map((name) => document.querySelector(`.apply-flow-section input[name="${name}"]`)?.value || '').join(' ')).catch(() => '');
  const words = (text) => new RegExp('^\\s*' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+') + '\\s*\\*?\\s*$');
  const rowOf = (field) => (field.section ? page.locator('.apply-flow-section:visible .apply-flow-block', { has: page.locator('.apply-flow-block__title', { hasText: words(field.section) }) }) : page.locator('.apply-flow-section:visible')).locator('.input-row:visible', { has: page.locator('.input-row__linebreak, .input-row__label-text', { hasText: words(field.label) }) }).filter({ hasNot: page.locator('.input-row') }).first();
  const choose = async (box, text, exact) => { await box.click(); await box.fill(text); const list = page.locator(`[id="${await box.getAttribute('aria-controls')}"] [role=option]`); await list.filter({ hasText: exact || text }).first().click({ timeout: 6000 }); };
  const place = { robin: ['98402', /98402/], ana: ['62704', /62704/], devon: ['78701', /78701/] }[who];
  for (const [i, field] of fields.entries()) {
    if (truth[i] || !field.required || field.kind === 'tiles') continue;
    const row = rowOf(field), say = { city: null, region2: null }[field.name] === null;
    try {
      if (field.kind === 'file') await page.locator('resume-upload-button input[type=file]').setInputFiles({ name: 'mine.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
      else if (field.kind === 'country') await choose(row.locator('input[role=combobox]'), 'United States', /^United States$/);
      else if (say) await choose(row.locator('input[role=combobox]'), { city: { robin: 'Tacoma', ana: 'Springfield', devon: 'Austin' }, region2: { robin: 'WA', ana: 'IL', devon: 'TX' } }[field.name][who]);
      else if (field.name === 'postalCode') await choose(row.locator('input[role=combobox]'), place[0], place[1]);
      else if (say && !flow.free) continue;   // follows from the ZIP code
      else if (field.kind === 'phone') await row.locator('input[type=tel]').pressSequentially('2125550100');
      else if (field.kind === 'date') { const boxes = row.locator('input[role=combobox]'); await choose(boxes.nth(0), 'March', /^March$/); await choose(boxes.nth(1), '4', /^4$/); await choose(boxes.nth(2), '2027', /^2027$/); }
      else if (field.kind === 'radio' || field.kind === 'checks') await row.locator('label[for]').filter({ hasText: field.options.at(-1) }).last().click();
      else if (/pills/.test(field.kind) || field.kind === 'select') { const pill = row.locator('.cx-select-pill-section', { hasText: field.options.at(-1) }); if (await pill.count()) await pill.first().click(); else await choose(row.locator('input[role=combobox]'), field.options.at(-1)); }
      else { const box = row.locator('input,textarea').first(); await box.click(); await box.pressSequentially(field.name === 'fullName' ? await sign() : 'Typed by the person'); await box.blur(); }
    } catch (error) { throw new Error(`test person at "${field.label}": ${error.message.split('\n')[0]}`); }
  }
}

async function one(browser, code, back, flow, who, what = {}) {
  const me = people[who], link = flows.linkOf(flow), out = { flow: flow.id, who, steps: [], wrong: [], notes: [], stops: [] };
  const context = await browser.newContext({ locale: 'en-US' }), page = await context.newPage();
  page.setDefaultTimeout(7000);
  const inject = async () => { for (const content of code) await page.evaluate(content); };
  try {
    const log = await back.serve(page, flow, link, what);
    const email = me.profile?.email || me.right.email[0];
    await page.goto(link + '/apply/email');
    await page.waitForSelector('input[type=email]', { timeout: 15000 });
    await inject();   // our script is there from the first page, as in the extension
    const stopAt = async (want) => { const now = await page.evaluate(() => applyFill.site.stop() || ''); out.stops.push(now); if (now !== want) out.wrong.push(`stop() says "${now}" and not "${want}"`); };
    await stopAt('signin');
    if (await page.evaluate(() => !!applyFill.formOf())) out.wrong.push('took the email step for the form');
    // the waiting loop of the panel, already running while the person types their email and code
    await page.evaluate(() => { window.__form = (async () => { for (let i = 0; i < 160; i++) { const form = applyFill.formOf(); if (form) return true; await new Promise((done) => setTimeout(done, 250)); } return false; })(); });
    await page.locator('input[type=email]').pressSequentially(email, { delay: 2 });
    await page.click('.apply-flow-input-checkbox__button');
    await page.click('button[type=submit].apply-flow-pagination__button');
    if (what.code) { await page.waitForSelector('.pin-code-input__input'); await stopAt('code'); for (let i = 0; i < 6; i++) await page.locator('.pin-code-input__input').nth(i).pressSequentially(what.code[i]); await page.locator('.pin-code-verification button[type=submit]').click(); }
    const pages = flows.pagesOf(flow);
    for (const [n, step] of pages.entries()) {
      const at = Date.now();
      const found = n ? await page.evaluate(async (was) => { for (let i = 0; i < 120; i++) { const now = applyFill.site.step(); if (now && now !== was) { window.__step = now; return true; } await new Promise((done) => setTimeout(done, 250)); } return false; }, await page.evaluate(() => window.__step)) : await page.evaluate(() => window.__form);
      if (!found) throw new Error('the form was not found on page ' + (n + 1));
      await page.evaluate(() => { window.__step = applyFill.site.step(); });
      const report = await page.evaluate(async ({ text, profile, resume, letter }) => {
        const report = window.__report = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text, profile), resume, letter });
        return { filled: report.filled.map(({ label, value, key }) => ({ label, value, key })), left: report.left.map(({ label, why, required, byPage }) => ({ label, why, required, byPage })) };
      }, { text: me.text, profile: me.profile, resume: me.resume, letter: me.letter });
      const ms = Date.now() - at;
      await page.waitForTimeout(400);
      const truth = await look(page, step.fields), row = { page: step.name, right: 0, empty: 0, wrong: 0, left: 0, tiles: 0, tilesEmpty: 0, seconds: +(ms / 1000).toFixed(1) };
      step.fields.forEach((field, i) => {
        const kind = key[step.name][i], value = truth[i];
        if (field.kind === 'tiles') return;
        if (value === '(no such field)') { out.wrong.push(`${step.name} ${who} the test cannot find [${field.label}]`); return; }
        if (what.before?.includes(field.name)) { if (value === what.before[value]) row.left++; return; }
        const want = kind === 'leave' ? null : kind === 'county' ? COUNTY[who] : me.right[kind];
        const own = field.kind === 'email' && (!value || same(value, email)) || field.kind === 'country' && value === 'United States' && !want;   // from the first page
        if (own) { row.left++; return; }
        if (!value) { if (want && kind !== 'county') { row.empty++; out.notes.push(`empty: ${step.name} ${who} ${field.label}`); } else row.left++; }
        else if (want && (kind === 'phone' ? want.some((each) => digits(each) === digits(value)) : want.some((each) => same(each, value)))) row.right++;
        else { row.wrong++; out.wrong.push(`${step.name} ${who} [${field.label}] (${kind}) holds ${JSON.stringify(value)}`); }
        // what we say must be what is there
        const alone = step.fields.filter((each) => each.label === field.label).length === 1, said = alone && report.filled.find((each) => each.label === field.label && each.key !== 'tile');
        if (said && !value) out.wrong.push(`${step.name} ${who} [${field.label}] we said it is filled in and it is empty`);
        if (!value && field.required && !report.left.some((each) => each.label.includes(field.label) || each.label === field.label)) out.notes.push(`not on the list: ${step.name} ${who} ${field.label}`);
      });
      // jobs and schools: every tile against the answers, and never one half right
      const tiles = await page.evaluate(() => [...document.querySelectorAll('.apply-flow-section .apply-flow-profile-item-tile')].filter((el) => el.checkVisibility()).map((el) => el.innerText.replace(/\s+/g, ' ').trim()));
      const expected = step.fields.flatMap((field) => field.name === 'tiles-129' ? tileKey[who].work.map((each) => [each.jobTitle[0], each.employerName[0]]) : field.name === 'tiles-106' ? tileKey[who].education.map((each) => [each.educationalEstablishment[0]]) : []);
      for (const words of expected) tiles.some((tile) => words.every((word) => tile.includes(word))) ? row.tiles++ : row.tilesEmpty++;
      for (const tile of tiles) if (!expected.some((words) => words.every((word) => tile.includes(word)))) out.wrong.push(`${step.name} ${who} a tile that is not right: ${tile}`);
      if (await page.locator('.profile-item-content:visible').count()) out.wrong.push(`${step.name} ${who} a small form was left open`);
      out.steps.push(row);
      if (what.list) console.log(JSON.stringify({ step: step.name, who, report, truth, tiles }, null, 1));
      // the person does the rest, and goes on or sends
      await person(page, step.fields, truth, who, flow);
      for (const field of step.fields.filter((each) => each.kind === 'tiles' && each.required)) await ownTile(page, field, flow);
      const lost = await page.evaluate(() => applyFill.again?.(window.__report) ?? -1);
      if (lost > 0) out.wrong.push(`${step.name} ${who} ${lost} answers were gone when the page was left`);
      const button = await page.evaluate((last) => { const el = last ? applyFill.site.submit(document) : applyFill.site.next(document); el?.setAttribute('data-test', 'go'); return !!el; }, step.last);
      if (!button) throw new Error(step.last ? 'no send button' : 'no next button');
      if (await page.evaluate(() => applyFill.site.received())) out.wrong.push('received() before sending');
      if (log.sent) out.wrong.push('sent before the person did');
      await page.waitForTimeout(what.settle || 300);
      await page.locator('[data-test=go]').click();
      if (!step.last) await page.waitForFunction((n) => [...document.querySelectorAll('.apply-flow-section')].find((el) => el.checkVisibility())?.dataset.sectionNumber === String(n), n + 2, { timeout: 9000 }).catch(async () => { const errors = await page.locator('.input-row__validation:visible').allInnerTexts(); throw new Error(`page ${n + 1} did not let the person go on: ${errors.join(' / ')}`); });
      await page.evaluate(() => document.querySelector('[data-test=go]')?.removeAttribute('data-test'));
    }
    // sent: the thank-you words, and what Oracle itself holds
    // a new applicant gets a code by mail after sending: "You're almost done" is not yet a yes
    if (await page.waitForSelector('.apply-flow-summary-pin-code-required .pin-code-input', { timeout: 9000 }).catch(() => null)) {
      await stopAt('code');
      if (await page.evaluate(() => applyFill.site.received())) out.wrong.push('received() before the code was given');
      if (await page.evaluate(() => !!applyFill.formOf())) out.wrong.push('took the code page for the form');
      await page.waitForTimeout(500);
      for (let i = 0; i < 6; i++) await page.locator('.pin-code-input__input').nth(i).fill('246810'[i]);
      await page.locator('.pin-code-verification button[type=submit]').click();
      out.askedCode = true;
    }
    const thanks = await page.waitForFunction(() => applyFill.site.received(), null, { timeout: 12000 }).then((hit) => hit.jsonValue()).catch(() => '');
    out.received = thanks;
    if (!thanks) { if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/end.png' }); out.html = await page.evaluate(() => [...document.querySelectorAll('.notifications, .cx-notifications, notifications, cx-notifications')].map((el) => el.outerHTML.replace(/ data-bind="[^"]*"/g, '')).join('\n').slice(0, 1500)); out.notes.push('no thank-you seen: ' + page.url().replace(/.*\/sites/, '') + ' ' + (await page.locator('.input-row__validation:visible, .notifications__item-message:visible').allInnerTexts()).join(' / ').slice(0, 200)); }
    out.sent = log.sent; out.posts = log.posts; out.saved = log.saved || []; out.held = log.held?.(); out.files = log.files; out.errors = log.errors; out.asked = log.asked.slice(-14);
    if (out.held) check(out, who);
  } catch (error) { out.failed = error.message.split('\n')[0]; if (process.env.OUT) await page.screenshot({ path: `${process.env.OUT}/fail-${flow.id}-${who}.png`, fullPage: true }).catch(() => {}); }
  await context.close();
  return out;
}
// the person adds what a needed block still misses
async function ownTile(page, field) {
  const block = page.locator('.apply-flow-block:visible', { has: page.locator('.apply-flow-block__title', { hasText: field.label }) }).first();
  if (await block.locator('.apply-flow-profile-item-tile:visible').count()) return;
  await block.locator('.apply-flow-profile-item-tile__new-tile').click();
  const form = block.locator('.profile-item-content');
  await form.locator('.input-row').first().waitFor();
  for (const row of await form.locator('.input-row:has(.input-row__label--required)').all()) {
    const boxes = row.locator('input[role=combobox]');
    for (let i = 0; i < await boxes.count(); i++) { await boxes.nth(i).click(); await page.locator(`[id="${await boxes.nth(i).getAttribute('id')}-listbox"] [role=option]`).nth(5).click(); }
    if (!await boxes.count()) { await row.locator('input,textarea').first().click(); await row.locator('input,textarea').first().pressSequentially('Typed by the person'); await row.locator('input,textarea').first().blur(); }
  }
  await block.locator('.save-btn').click();
  await form.waitFor({ state: 'hidden' });
}
// what Oracle holds in its own memory, not what the screen shows
function check(out, who) {
  const right = people[who].right, held = out.held.candidate || out.held, basic = held.basicInformation || {}, bad = (what, value) => out.wrong.push(`${out.flow} ${who} Oracle holds ${what}: ${JSON.stringify(value)}`);
  const mine = (value) => value && !/^draft-json|Typed by|^null$/.test(String(value));
  if (mine(basic.firstName) && !right.first?.includes(basic.firstName)) bad('first name', basic.firstName);
  if (mine(basic.lastName) && !right.last?.includes(basic.lastName)) bad('last name', basic.lastName);
  // the jobs and schools Oracle was sent, value by value. What the test person added says so itself
  const degree = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json'))).degrees), day = (value) => String(value || '').slice(0, 7);
  const rows = (kind) => out.saved.filter(([name]) => name === kind).map(([, row]) => Object.fromEntries(Object.entries(row).map(([name, value]) => [name[0].toLowerCase() + name.slice(1), value]))).filter((row) => !/Typed by/.test(JSON.stringify(row)) && (row.employerName || row.educationalEstablishment || row.major));   // the rest is the test person's
  out.checked = 0;
  const match = (what, got, want, name) => { if (got === null || got === undefined || got === '') return; if (want === undefined || !(Array.isArray(want) ? want : [want]).some((each) => same(each, got))) bad(`${what} ${name}`, got); else out.checked++; };
  for (const row of rows('PreviousExpItems')) {
    const want = tileKey[who].work.find((each) => each.employerName.includes(row.employerName)); if (!want) { bad('a job', row); continue; }
    match('job', row.jobTitle, want.jobTitle, 'title'); match('job', day(row.startDate), want.startDate, 'start'); match('job', day(row.endDate), want.endDate, 'end');
    if ((row.currentJobFlag === 'Y' || row.currentJobFlag === true) !== !!want.currentJobFlag) bad('current job', row.currentJobFlag); else out.checked++;
  }
  for (const row of rows('EducationItems')) {
    const want = tileKey[who].education.find((each) => each.educationalEstablishment.includes(row.educationalEstablishment)); if (!want) { bad('a school', row); continue; }
    match('school', degree[row.contentItemId], want.contentItemId, 'degree'); match('school', row.major, want.major, 'major'); match('school', day(row.startDate), want.startDate, 'start'); match('school', day(row.endDate), want.endDate, 'end'); match('school', row.yearAcquired && String(row.yearAcquired).slice(0, 4), want.yearAcquired, 'year');
  }
  out.model = { first: basic.firstName, last: basic.lastName, phone: basic.phoneNumber, address: held.address, work: held.experience || held.workExperience || held.previousEmployment, school: held.education, keys: Object.keys(held) };
}
module.exports = { one, engine, look };

if (require.main === module) (async () => {
  const args = process.argv.slice(2), patched = !args.includes('now'), only = args.filter((arg) => /^(first|second|oracle-\d+)$/.test(arg)), whoOnly = args.filter((arg) => people[arg]);
  if (!app.ready()) { console.error('Oracle\'s page code is not here. node app.cjs FOLDER, then ORACLE_APP=FOLDER'); process.exit(2); }
  const code = engine(patched), browser = await chromium.launch(), work = [], results = [];
  for (const flow of flows) if (!only.length || only.includes(flow.from) || only.includes(flow.id)) for (const who of whoOnly.length ? whoOnly : Object.keys(people)) work.push([flow, who]);
  const what = { list: args.includes('--list'), ...(args.includes('--slow') ? { slowMs: 900 } : {}) };
  await Promise.all(Array.from({ length: +process.env.JOBS || 6 }, async () => { while (work.length) { const [flow, who] = work.shift(); results.push(await one(browser, code, app, flow, who, what)); } }));
  await browser.close();
  results.sort((a, b) => (a.flow + a.who).localeCompare(b.flow + b.who));
  const sum = {};
  for (const out of results) for (const row of out.steps) { const at = sum[row.page] ||= { right: 0, empty: 0, wrong: 0, left: 0, tiles: 0, tilesEmpty: 0, seconds: 0 }; for (const part in at) at[part] = part === 'seconds' ? Math.max(at[part], row[part]) : at[part] + row[part]; }
  console.table(sum);
  const total = Object.values(sum).reduce((all, row) => { for (const part in row) if (part !== 'seconds') all[part] = (all[part] || 0) + row[part]; return all; }, {});
  const wrongs = results.flatMap((out) => out.wrong), failed = results.filter((out) => out.failed);
  console.log('notes:\n ' + [...new Set(results.flatMap((out) => out.notes))].join('\n '));
  console.log('WRONG:', wrongs.join('\n ') || 'none');
  console.log('did not get to the end:', failed.map((out) => `${out.flow} ${out.who}: ${out.failed}`).join('\n ') || 'none');
  console.log('jobs and schools as Oracle got them:', results.reduce((all, out) => all + (out.checked || 0), 0), 'values right');
  console.log('thank-you seen:', results.filter((out) => out.received).length, 'of', results.length);
  console.log(JSON.stringify({ engine: patched ? 'patched' : 'now', runs: results.length, ...total, wrongs: wrongs.length }));
  if (process.env.HELD) fs.writeFileSync(process.env.HELD, JSON.stringify(results, null, 1));
  process.exitCode = wrongs.length || failed.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
