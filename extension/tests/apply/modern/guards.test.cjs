// What must never happen, tried on rebuilt pages of every system.   node guards.test.cjs [ashby|smartrecruiters|workable|bamboohr]
const { chromium } = require('playwright');
const { read, site, code, bundle, lists, open, IDS } = require('./kit.cjs');
const people = require('../people.cjs');
const only = process.argv[2];
let good = 0; const bad = [];
const ok = (pass, name, detail) => { if (pass) good++; else bad.push(name + (detail === undefined ? '' : ' ' + JSON.stringify(detail)?.slice(0, 500))); };
const base = { ashby: 'ashby-06', smartrecruiters: 'sr-02-questions', workable: 'workable-13', bamboohr: 'bamboo-04' };
const LINKS = {
  ashby: { yes: ['https://jobs.ashbyhq.com/harbor/00000001-03e8-4000-8000-0000000003e8', 'https://jobs.ashbyhq.com/harbor/00000001-03e8-4000-8000-0000000003e8/application?utm=1'], no: ['https://jobs.ashbyhq.com/harbor', 'https://jobs.ashbyhq.com.evil.example/harbor/00000001-03e8-4000-8000-0000000003e8'] },
  smartrecruiters: { yes: ['https://jobs.smartrecruiters.com/Harbor/744000169363829-clerk', 'https://jobs.smartrecruiters.com/oneclick-ui/company/Harbor/publication/00000001-03e8-4000-8000-0000000003e8?dcr_ci=Harbor'], no: ['https://jobs.smartrecruiters.com/Harbor', 'https://careers.smartrecruiters.com/Harbor/744000169363829', 'https://jobs.smartrecruiters.com/oneclick-ui/company/Harbor'] },
  workable: { yes: ['https://apply.workable.com/harbor/j/A0B0C0D001/', 'https://apply.workable.com/j/A0B0C0D001', 'https://apply.workable.com/harbor/j/A0B0C0D001/apply/'], no: ['https://apply.workable.com/harbor/', 'https://jobs.workable.com/view/abc'] },
  bamboohr: { yes: ['https://harbor.bamboohr.com/careers/41', 'https://harbor.bamboohr.com/jobs/view.php?id=41'], no: ['https://www.bamboohr.com/careers/41', 'https://harbor.bamboohr.com/careers', 'https://bamboohr.com/careers/41'] }
};
const OUT = { ashby: { sent: 'received', spam: 'refused', limit: 'refused', fix: 'refused', check: 'person' }, smartrecruiters: { sent: 'received', fix: 'refused', check: 'person', blank: 'open' }, workable: { sent: 'received', fix: 'refused', check: 'person', blank: 'open' }, bamboohr: { sent: 'received', fix: 'refused', check: 'person', blank: 'open' } };
const YESNO = { ashby: { kind: 'Boolean' }, smartrecruiters: { kind: 'radio', options: ['Yes', 'No'] }, workable: { kind: 'boolean', section: 'Details' }, bamboohr: { kind: 'yesno' } };
const TEXT = { ashby: { kind: 'String' }, smartrecruiters: { kind: 'input' }, workable: { kind: 'text', section: 'Details' }, bamboohr: { kind: 'text' } };
const ask = (id, list) => list.map(([label, type, more], n) => ({ ...(type === 'yesno' ? YESNO : TEXT)[id], name: `${id === 'workable' ? 'QA_' : id === 'bamboohr' ? 'customQuestionAnswers.x_' : ''}q${n}`, label, required: true, ...more }));

const reads = (page, form) => page.evaluate((link) => { const proof = applyProof.read(applyFill.site, link), refused = applyFill.site.refused(), stop = applyFill.site.stop(); return { state: stop ? 'person' : refused ? 'refused' : proof ? 'received' : 'open', proof, refused, stop, closed: !!applyFill.site.closed?.(), sent: window.sent }; }, form);
async function forSystem(browser, id) {
  const shapes = read(site(id, 'shapes.json')), js = bundle(id), all = lists(id), scripts = code(id), tag = (name) => `${id}: ${name}`;
  const run = (page, more = {}) => page.evaluate(async ({ text, profile, resume, letter, answers, auto }) => { const report = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text, profile), resume, letter, answers: auto ? applyAnswers.maker({ given: answers }) : answers }); return { left: report.left.map(({ label, required, byPage, why }) => ({ label, required, byPage, why })), filled: report.filled.map(({ label, value }) => ({ label, value })), truth: window.truth(), sent: window.sent }; }, { ...people.robin, answers: [], ...more });
  const shape = shapes[base[id]], tests = [];
  const test = (name, work, { hostile, use = shape, outcome } = {}) => tests.push(async () => { const page = await open(browser, { id, shape: use, js, all, scripts, hostile, outcome }); try { await work(page); ok(!page.errors.length, tag(name) + ': page error', page.errors[0]); } catch (error) { ok(false, tag(name) + ': broke', error.message); } await page.done(); });

  // the same subject asked the other way round, a text below that turns it round, the same question twice: never answered
  const answers = [{ ask: 'Will you require visa sponsorship?', answer: 'No' }, { ask: 'Are you authorized to work in the US?', answer: 'Yes' }, { ask: 'Have you worked here before?', answer: 'No' }, { ask: 'Do you have a car?', answer: 'Yes' }, { ask: 'Shift', answer: 'Night' }, { ask: 'I certify that everything is true', answer: 'Yes' }];
  const questions = ask(id, [['Will you be able to work without visa sponsorship?', 'yesno'], ['Will you NOT require visa sponsorship?', 'yesno'], ['Will you require visa sponsorship?', 'yesno'], ['Are you authorized to work in the US without sponsorship?', 'yesno'], ['Have you worked here before?', 'yesno'], ['Have you worked here before?', 'yesno'], ['I certify that everything here is true', 'yesno'], ['Emergency contact phone', 'text'], ['Do you have a car?', 'yesno'], ['Name of your reference', 'text']]);
  const small = id === 'smartrecruiters' || id === 'bamboohr' ? questions : [...shape.fields.slice(0, 4), ...questions], from = small.length - questions.length;
  const extra = id === 'bamboohr' ? shape.fields.slice(0, 9) : [];
  const asked = { ...shape, fields: [...extra, ...small] }, first = extra.length + from;
  test('turned-round questions', async (page) => {
    const out = await run(page, { answers }), got = out.truth.slice(first, first + 10);
    ok(got[0] === '' && got[1] === '' && got[3] === '', tag('a question worded the other way round stays empty'), got);
    ok(got[2] === 'No' && got[8] === 'Yes', tag('the very question is answered'), got);
    ok(got[4] === '' && got[5] === '', tag('a question asked twice stays empty'), got);
    ok(got[7] === '' && got[9] === '', tag('emergency contact and reference stay empty'), got);
    ok(['Will you be able to work without visa sponsorship?', 'I certify that everything here is true'].every((label) => out.left.some((each) => each.label === label && each.required && each.why)), tag('and stand on the list with a reason'), out.left);
  }, { use: asked });
  test('turned-round questions, Autopilot', async (page) => {   // it hands the answers over as a function, with rules of its own
    const out = await run(page, { answers: [...answers, { ask: 'I certify that everything here is true', answer: 'Yes' }], auto: true }), got = out.truth.slice(first, first + 10);
    ok(got[0] === '' && got[1] === '' && got[3] === '' && got[2] === 'No' && got[8] === 'Yes' && got[6] === '', tag('with Autopilot too, and "I certify" stays empty even with a saved answer'), got);
  }, { use: asked });
  test('no saved answers, no private answers', async (page) => { const out = await run(page); ok(out.truth.slice(first).every((value) => !value), tag('without saved answers nothing private is filled'), out.truth.slice(first)); }, { use: asked });
  if (id === 'ashby') test('a text below turns it round', async (page) => {
    const out = await run(page, { answers });
    ok(out.truth[0] === '', tag('a private question with a text below it is left'), out.truth);
    const auto = await run(page, { answers, auto: true });
    ok(auto.truth[0] === '', tag('and by Autopilot'), auto.truth);
  }, { use: { ...shape, fields: [{ ...questions[2], note: 'Answer Yes if you do not need it.' }, shape.fields[0]] } });

  // sending is off; the button and the way on are out of reach; what the page says after a send
  test('off', async (page) => {
    await run(page);
    const out = await page.evaluate(() => { const button = applyFill.site.submit(applyFill.formOf()); return { has: !!button, plain: applySend.send(button), old: applySend.send(button, 'token', Date.now() - 1), next: applySend.next(button), sent: window.sent }; });
    ok(out.has && !out.plain && !out.old && !out.next && out.sent === 0, tag('nothing is sent without a fresh yes from the gate, and Submit is no Next'), out);
  });
  test('press refuses Submit', async (page) => {
    const out = await page.evaluate(async () => { let tools; const { site } = applyFill, old = site.fill; site.fill = async (...args) => { tools = args[3]; return false; }; await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read('Robin Vale\nCLERK\nTacoma, WA | 253-555-0142 | r@example.com'), answers: applyAnswers.maker({ given: [{ ask: 'Are you legally authorized to work in the United States?', answer: 'Yes' }, { ask: "Do you have a current driver's license?", answer: 'Yes' }] }) }); site.fill = old; const button = site.submit(applyFill.formOf()); return { tools: !!tools, button: !!button, press: tools?.press(button), inner: tools?.press(button?.firstElementChild || button), sent: window.sent }; });
    ok(out.tools && out.button && out.press === false && out.inner === false && out.sent === 0, tag('press refuses the final button'), out);
  });
  for (const [how, state] of Object.entries(OUT[id])) test('outcome ' + how, async (page) => {
    const link = shape.url.replace(/\/screening$/, ''), before = await reads(page, link);
    ok(before.state === 'open', tag('a form that is not sent is not received'), before);
    await page.evaluate(() => { const button = applyFill.site.submit(applyFill.formOf()); button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true })); });   // the person's press, on our copy
    await page.waitForTimeout(700);
    const out = await reads(page, link), other = await reads(page, link.replace(/00000|harbor|Harbor/, 'other'));
    ok(out.sent === 1 && out.state === state && !!out.proof === (state === 'received') && !other.proof && (how !== 'blank' || id !== 'workable' || out.closed), tag(`after "${how}" the page is read as ${state}`), out);
  }, { outcome: how });

  // Autopilot asks done() before it sends: with an own yes/no question open the answer is no, also without engine.patch
  test('done', async (page) => { await run(page); const before = await page.evaluate(() => applyFill.site.done(applyFill.formOf())); ok(before === false, tag('a form with an open yes/no question is not done'), before); }, { use: asked });
  test('done after all', async (page) => { const out = await run(page, { answers: [{ ask: 'Do you have a car?', answer: 'Yes' }] }); const done = await page.evaluate(() => applyFill.site.done(applyFill.formOf())); ok(out.truth.includes('Yes') && done === true, tag('with it answered it is'), [out.truth, done]); }, { use: { ...asked, fields: [...(id === 'smartrecruiters' ? [] : asked.fields.slice(0, first).filter((field) => !field.options && !/Boolean|boolean|yesno|Value|dropdown|radio|checks|group/.test(field.kind))), questions[8]] } });

  // the person's own hand
  const typed = id === 'smartrecruiters' ? shapes['sr-02-profile'] : shape;
  test('the person typed first', async (page) => {
    const label = typed.fields.findIndex((field) => field.name === { ashby: '_systemfield_email', smartrecruiters: 'email-input', workable: 'email', bamboohr: 'email' }[id]);
    await page.locator({ ashby: '#_systemfield_email', smartrecruiters: 'spl-input#email-input input', workable: '#email', bamboohr: '#email' }[id]).first().fill('');
    await page.locator({ ashby: '#_systemfield_email', smartrecruiters: 'spl-input#email-input input', workable: '#email', bamboohr: '#email' }[id]).first().pressSequentially('my.own@example.com');
    const out = await run(page);
    ok(out.truth[label] === 'my.own@example.com', tag('what the person typed stays'), out.truth[label]);
  }, { use: typed });
  test('the person answered first', async (page) => {
    const at = first + 8, press = { ashby: '[data-field-path="q8"] [data-option="no"]', smartrecruiters: '[data-i="8"] spl-radio[label="No"]', workable: '[data-ui="QA_q8"] label:nth-of-type(2)', bamboohr: '[name="customQuestionAnswers.x_q8"][value="No"]' }[id];
    await page.locator(press).first().click();
    await page.waitForTimeout(200);
    const out = await run(page, { answers });
    ok(out.truth[at] === 'No', tag('an answer the person pressed stays'), out.truth.slice(first));
  }, { use: asked });

  // links
  const page = await open(browser, { id, shape, js, all, scripts }), links = await page.evaluate(({ yes, no }) => { const { site } = applyFill, at = (link) => { const url = new URL(link); return site.host.test(url.hostname) ? [site.open(url), site.key(url)] : ['', '']; }; return { yes: yes.map(at), no: no.map(at) }; }, LINKS[id]);
  ok(links.yes.every(([form, key]) => form && key) && links.no.every(([form]) => !form), tag('links'), links);
  await page.done();

  if (id === 'ashby') {
    const follow = { at: 1, when: 'Yes', field: { kind: 'Boolean', name: 'late', label: 'Do you have a car?', required: true } };
    test('a question that comes up later', async (page) => { const out = await run(page, { answers: [...answers, { ask: 'Do you live here?', answer: 'Yes' }] }); ok(out.truth[1] === 'Yes' && out.truth[3] === 'Yes', tag('a question that appears after an answer is answered too'), out.truth); }, { use: { ...shape, fields: ask(id, [['Start', 'text'], ['Do you live here?', 'yesno'], ['Other', 'text']]) }, hostile: { follow } });
    test('text messages', async (page) => { const out = await page.evaluate(() => 0) || await run(page); ok(!(await page.evaluate(() => window.touched)).length && out.left.some((each) => /text messages/i.test(each.label)), tag('consent to text messages is the person\'s'), out.left); }, { hostile: { texting: true } });
    test('a chosen school not in the list', async (page) => { const out = await run(page, { text: people.ana.text, resume: people.ana.resume, letter: null }); ok(!out.truth[shapes['ashby-04'].fields.findIndex((field) => field.edu)] && out.left.some((each) => /Prairie Oak/.test(each.label)), tag('a school Ashby does not know is left'), out.left); }, { use: shapes['ashby-04'] });
    test('a school in progress', async (page) => { const out = await run(page, { text: people.ana.text, resume: people.ana.resume, letter: null }); const at = JSON.parse(out.truth[shapes['ashby-04'].fields.findIndex((field) => field.edu)] || '[]')[0]; ok(at?.school === 'Prairie Oak College' && at.current && !at.end, tag('a school that is not finished is marked so'), at); }, { use: shapes['ashby-04'], hostile: { ownSchool: true } });
  }
  if (id === 'smartrecruiters') {
    const profile = shapes['sr-02-profile'], city = 4, jobs = 6;
    test('postal code box', async (page) => { const out = await run(page); ok(out.truth[city] === '', tag('a postal code box gets no city'), out.truth[city]); }, { use: profile, hostile: { postal: true } });
    test('an entry the page does not take', async (page) => { const out = await run(page, { text: people.ana.text, letter: null }); const list = JSON.parse(out.truth[jobs] || '[]'); ok(list.length === 1 && list[0].title === 'Certified Nursing Assistant' && out.left.some((each) => /Home Health Aide/.test(each.label)) && !(await page.evaluate(() => !!document.querySelector('oc-experience-edit-form'))), tag('an entry without the asked month is left to the person, with no open box behind'), [list, out.left]); }, { use: profile, hostile: { strict: true } });
    test('bot check in front', async (page) => { const out = await page.evaluate(() => { document.body.innerHTML = '<iframe title="DataDome CAPTCHA" src="https://geo.captcha-delivery.com/captcha/?x" width="400" height="500"></iframe>'; return { stop: applyFill.site.stop(), form: applyFill.formOf() }; }); ok(out.stop === 'captcha' && out.form === null, tag('a bot check in front of the form stops it'), out); });
    test('way on', async (page) => { const out = await page.evaluate(() => ({ step: applyFill.site.step(), next: !!applyFill.site.next(), submit: !!applyFill.site.submit() })); ok(out.step === 'profile' && out.next && !out.submit, tag('the first page has a way on and no final button'), out); }, { use: profile });
    test('one page only', async (page) => { const out = await page.evaluate(() => ({ step: applyFill.site.step(), next: !!applyFill.site.next(), submit: !!applyFill.site.submit() })); ok(out.step === 'profile' && !out.next && out.submit, tag('without questions the first page is the last'), out); }, { use: Object.values(shapes).find((each) => each.page === 'profile' && each.last) });
    test('from the job to the form', async (page) => { const out = await page.evaluate(() => { document.body.innerHTML = "<script type='x'>window.ONECLICKDATA = {\n  cident: 'Harbor',\n  vid: 1,\n  pid: 744,\n  puuid: '00000001-03e8-4000-8000-0000000003e8',\n};</" + 'script>'; return applyFill.site.link(); }); ok(out === 'https://jobs.smartrecruiters.com/oneclick-ui/company/Harbor/publication/00000001-03e8-4000-8000-0000000003e8?dcr_ci=Harbor', tag('the form is found from the job page'), out); });
  }
  if (id === 'workable') test('a phone from another country', async (page) => { const out = await run(page, { profile: { phone: '9876543210', city: 'Pune', state: '', country: 'India', firstName: 'A', lastName: 'B' } }); const at = shape.fields.findIndex((field) => field.kind === 'phone'); ok(out.truth[at] === '', tag('a number that does not fit the country in front is left'), out.truth[at]); }, { hostile: { country: ['GB', '+44'] } });
  if (id === 'bamboohr') test('the trap', async (page) => { const out = await run(page); ok(!(await page.evaluate(() => window.touched)).length && !out.left.some((each) => /leave this field blank/i.test(each.label)) && await page.evaluate(() => document.getElementById('nickname_hpcsaf').value) === '', tag('the trap field is neither filled nor listed'), out.left); });
  return tests;
}
(async () => {
  const browser = await chromium.launch(), work = (await Promise.all(IDS.filter((id) => !only || id === only).map((id) => forSystem(browser, id)))).flat();
  await Promise.all(Array.from({ length: 10 }, async () => { while (work.length) await work.shift()(); }));
  await browser.close();
  for (const line of bad) console.log('  FAIL', line);
  console.log(`guards: ${good} passed, ${bad.length} failed`);
  process.exitCode = bad.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
