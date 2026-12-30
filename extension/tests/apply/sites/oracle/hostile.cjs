// The nasty cases, on Oracle's own page (ORACLE_APP=folder, see app.cjs).   node hostile.cjs [part of a name]
const { chromium } = require('playwright');
const flows = require('./flows.cjs'), app = require('./app.cjs'), { one, engine, look } = require('./run.cjs'), people = require('../../people.cjs');
const flowOf = (id) => flows.find((flow) => flow.id === id), only = process.argv[2] || '';
let good = 0, bad = 0;
const ok = (pass, what, more) => { pass ? good++ : bad++; console.log(pass ? '  ok  ' : '  FAIL', what, pass ? '' : JSON.stringify(more)?.slice(0, 600) ?? ''); };
const cases = {
  // the same whole way, with every reply late and in mixed order
  'slow': async (browser, code) => { const out = await one(browser, code, app, flowOf('oracle-07'), 'robin', { slowMs: 700 }); ok(!out.wrong.length && !out.failed && out.received, 'slow replies: nothing wrong and through to the end', [out.wrong, out.failed, out.notes]); ok(out.steps.reduce((sum, row) => sum + row.right + row.tiles, 0) >= 12, 'slow replies: still fills in', out.steps); },
  'code first': async (browser, code) => { const out = await one(browser, code, app, flowOf('oracle-13'), 'robin', { code: '135790' }); ok(out.stops[1] === 'code' && !out.wrong.length && !out.failed, 'a code by mail first: stops, and goes on by itself after the person has typed it', [out.stops, out.wrong, out.failed]); },
  'refused tiles': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { refuse: 'The start date is not valid.' }); ok(out.tiles.length === 0 && !out.open && out.left.filter((each) => /Work Experience: /.test(each.label)).length === 2, 'Oracle refuses a job: none is left half done, both go on the list', out); },
  'failed upload': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { failUpload: true }); ok(!out.filled.some((each) => /resume|cover/i.test(each.label)) && out.left.some((each) => /^Resume/.test(each.label)), 'the file does not go up: we do not say it did', [out.filled, out.left]); },
  'other country': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { visitor: 'PL' }); ok(out.truth[5] === 'United States' && out.truth.includes('Tacoma'), 'Oracle guesses Poland: corrected, and the new address rows are filled in', out.truth); },
  'draft': async (browser, code) => {   // the person began before, with other answers and another file
    const first = await visit(browser, code, 'oracle-12', 'robin', {}, 6500);
    const held = first.held; const own = held.candidate || held;
    own.basicInformation.firstName = 'Robbie';   // the old file even has the name of the new one
    own.basicInformation.phoneNumber = { ...own.basicInformation.phoneNumber, areaCode: '360', number: '5550199' };
    const out = await visit(browser, code, 'oracle-12', 'robin', { draft: Buffer.from(JSON.stringify(held)).toString('base64'), });
    ok(out.truth[1] === 'Robbie' && /360.*555.*0199/.test(out.truth[4]), 'their own earlier answers stay', out.truth);
    ok(out.left.some((each) => /First Name/.test(each.label) && each.byPage) && out.left.some((each) => /Robin-Vale\.pdf is attached from before/.test(each.label)), 'and are on the list to check, the old file too', out.left);
    ok(out.tiles.length === first.tiles.length, 'jobs from before are not added again', [out.tiles, first.tiles]);
  },
  'applied before': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { applied: true, known: true }, 0, true); ok(out.ended === 'applied' && !out.form && !out.received, 'already applied: says so, fills in nothing, and is not taken for a new yes', out); },
  'typed by the person': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { typed: true }); ok(out.truth[1] === 'Bobby', 'what the person typed first stays', out.truth); },
  'twice': async (browser, code) => { const out = await visit(browser, code, 'oracle-12', 'robin', { twice: true }); ok(out.tiles.length === 3 && !out.wrongPlace, 'run twice: no job is doubled', out.tiles); }
};
async function visit(browser, code, id, who, what, settle = 0, noForm = false) {
  const flow = flowOf(id), link = flows.linkOf(flow), me = people[who], context = await browser.newContext({ locale: 'en-US' }), page = await context.newPage();
  page.setDefaultTimeout(8000);
  try {
    const log = await app.serve(page, flow, link, what);
    await app.person(page, link, me.right.email[0]);
    for (const content of code) await page.evaluate(content);
    const form = await page.evaluate(async (ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (applyFill.formOf()) return true; await new Promise((done) => setTimeout(done, 250)); } return false; }, noForm ? 5000 : 25000);
    const end = await page.evaluate(() => ({ ended: applyFill.site.ended(), received: applyFill.site.received(), stop: applyFill.site.stop() }));
    if (noForm || !form) return { form, ...end, url: page.url(), text: await page.evaluate(() => document.body.innerText.slice(0, 200)) };
    if (what.typed) { await page.locator('input[name=firstName]').pressSequentially('Bobby'); await page.locator('input[name=firstName]').blur(); }
    const run = () => page.evaluate(async ({ text, profile, resume, letter }) => { const report = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text, profile), resume, letter }); return { filled: report.filled.map(({ label, value }) => ({ label, value })), left: report.left.map(({ label, required, byPage }) => ({ label, required, byPage })) }; }, { text: me.text, profile: me.profile, resume: me.resume, letter: me.letter });
    let report = await run();
    if (what.twice) report = await run();
    await page.waitForTimeout(500 + settle);
    return { form, ...report, ...end, truth: await look(page, flows.pagesOf(flow)[0].fields), tiles: await page.evaluate(() => [...document.querySelectorAll('.apply-flow-profile-item-tile')].map((el) => el.innerText)), open: await page.locator('.profile-item-content:visible').count(), held: log.held(), sent: log.sent };
  } finally { await context.close(); }
}
(async () => {
  if (!app.ready()) { console.error('node app.cjs FOLDER first, then ORACLE_APP=FOLDER'); process.exit(2); }
  const browser = await chromium.launch(), code = engine(true), work = Object.entries(cases).filter(([name]) => name.includes(only));
  await Promise.all(Array.from({ length: +process.env.JOBS || 5 }, async () => { while (work.length) { const [name, run] = work.shift(); await run(browser, code).catch((error) => ok(false, name + ' ran', error.message)); } }));
  await browser.close();
  console.log(`hostile: ${good} passed, ${bad} failed`);
  process.exitCode = bad ? 1 : 0;
})();
