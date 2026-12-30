// The places around the form and the promises: links, sign-in, codes, checks, already applied, sent or not, what the person typed, sending off.
//   node pages.test.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { report } = require('../../kit.cjs');
const shapes = require('./shapes.cjs'), people = require('./people.cjs');
const ext = require('./engine.cjs')(), own = path.join(__dirname, '../../..');
const read = (from, file) => fs.readFileSync(path.join(from, 'src-apply/apply', file), 'utf8');
const pageCode = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');
const base = { url: shapes['workday-07'].url, flow: ['My Information', 'My Experience', 'Application Questions', 'Voluntary Disclosures', 'Review'], steps: shapes['workday-07'].steps };
(async () => {
  const t = report('workday pages');
  const browser = await chromium.launch();
  async function open(shape = {}, { from = ext, change = (code) => code, url = base.url + '/apply/applyManually' } = {}) {
    const page = await browser.newPage();
    page.errors = [];
    page.on('pageerror', (error) => page.errors.push(error.message));
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }));
    await page.goto(url);
    await page.evaluate((data) => { window.__wd = data; }, { shape: { ...base, ...shape } });
    for (const each of [pageCode, read(from, 'person.js'), change(read(own, 'sites/workday.js')), read(from, 'fill.js')]) await page.addScriptTag({ content: each });
    await page.waitForTimeout(80);
    return page;
  }
  const run = (page, person = people.robin, answers = person.answers) => page.evaluate(async ({ text, profile, resume, letter, saved }) => {
    const out = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text, profile), resume, letter, saved });
    return { filled: out.filled.map(({ label, value }) => [label, value]), left: out.left.map(({ label, why, byPage }) => [label, why, !!byPage]) };
  }, { ...person, saved: { answers, languages: person.languages } });
  const values = (page) => page.evaluate(() => Object.fromEntries(wd.fields().map((f) => [f.id, f.value])));
  const now = (page) => page.evaluate(() => { const n = applySites.workday.now(); return { at: n.at, do: n.do, el: n.el?.textContent, step: n.step }; });
  const only = (fields) => ({ flow: ['My Information', 'Review'], steps: { 'My Information': fields } });
  const tests = {
    async links() {
      const page = await open();
      const link = (href) => page.evaluate((to) => { const url = new URL(to), s = applySites.workday; return s.host.test(url.hostname) ? [s.open(url), s.key(url)] : ['', '']; }, href);
      const form = 'https://acme.wd5.myworkdayjobs.com/en-US/careers/job/Tacoma-WA/Clerk_R-1/apply/applyManually';
      t.ok((await link('https://acme.wd5.myworkdayjobs.com/en-US/careers/job/Tacoma-WA/Clerk_R-1?source=x')).join() === form + ',acme/Clerk_R-1', 'a job link opens its form');
      t.ok((await link('https://acme.wd5.myworkdayjobs.com/careers/job/Clerk_R-1/apply'))[1] === 'acme/Clerk_R-1', 'without a place or a language, and from the apply address');
      t.ok((await link('https://acme.wd5.myworkdayjobs.com/careers/details/Clerk_R-1'))[1] === 'acme/Clerk_R-1', 'the short address of the same job has the same number');
      t.ok((await link('https://wd3.myworkdaysite.com/en-US/recruiting/acme/careers/job/Tacoma/Clerk_R-1'))[1] === 'acme/Clerk_R-1', 'the shared host too');
      t.ok((await link('https://acme.wd5.myworkdayjobs.com/en-US/careers/login?redirect=%2Fen-US%2Fcareers%2Fjob%2FTacoma-WA%2FClerk_R-1%2Fapply%2FapplyManually'))[1] === 'acme/Clerk_R-1', 'the sign-in page on the way to the job is still this job');
      for (const bad of ['https://acme.wd5.myworkdayjobs.com/en-US/careers', 'https://acme.wd5.myworkdayjobs.com/careers/login', 'https://acme.wd5.myworkdayjobs.com.evil.example/careers/job/x/Clerk_R-1', 'https://notmyworkdayjobs.com/careers/job/x/Clerk_R-1', 'https://acme.wd5.myworkdayjobs.com/careers/userHome']) t.ok(!(await link(bad))[0], 'not a job: ' + bad);
    },
    async places() {
      const page = await open({ at: 'posting', signin: true });
      let at = await now(page);
      t.ok(at.at === 'posting' && at.do === 'press' && at.el === 'Apply', 'on the posting it points at Apply', at);
      const press = () => page.evaluate(() => applySites.workday.now().el.click());
      await press(); at = await now(page);
      t.ok(at.at === 'choice' && at.el === 'Apply Manually', 'of the three ways it points at Apply Manually', at);
      await press(); await page.waitForTimeout(50); at = await now(page);
      t.ok(at.at === 'signin' && at.do === 'ask', 'then the account is the person\'s', at);
      for (const [place, state, todo] of [['verify', 'signin', 'ask'], ['code', 'code', 'ask'], ['captcha', 'captcha', 'ask'], ['applied', 'applied', 'stop'], ['closed', 'closed', 'stop'], ['broken', 'broken', 'stop'], ['home', 'loading', 'wait'], ['account', 'loading', 'wait']]) {
        await page.evaluate((to) => wd.go(to), place); at = await now(page);
        t.ok(at.at === state && at.do === todo && !(await page.evaluate(() => applyFill.formOf())) && !(await page.evaluate(() => applySites.workday.received())), `${place}: ${state}, no form, not sent`, at);
      }
      await page.evaluate(() => wd.go('sent'));
      t.ok(!(await page.evaluate(() => applySites.workday.received())), 'thanks without having seen Review of this job is no proof');
      t.ok(await page.evaluate(() => wd.S.authTyped) === 0, 'nothing typed on the account page');
    },
    async sent() {
      const page = await open({ ...only(shapes['workday-07'].steps['Application Questions'].slice(0, 0)), resume: 1 });
      t.ok((await now(page)).do === 'review', 'Review is for the person');
      const say = async (head, text) => page.evaluate(([a, b]) => { document.getElementById('root').innerHTML = '<div role="dialog"><h2></h2><p></p></div>'; document.querySelector('h2').textContent = a; document.querySelector('p').textContent = b; return !!applySites.workday.received(); }, [head, text]);
      for (const [head, text, yes] of [['Congratulations!', 'Thank you for applying! Stay connected.', true], ['Congratulations!', 'Thank you for your interest, your application has been successfully submitted!', true], ['Application Submitted', 'Your application was submitted successfully.', true], ['Congratulations!', 'Your account has been created.', false], ['Something went wrong', 'Your application has not been submitted.', false], ['Thank you!', 'Your application could not be submitted. Application submitted: no.', false], ['Thank you!', 'Your draft was saved.', false], ['Candidate Home', 'Warehouse Clerk: application submitted', false]])
        t.ok(await say(head, text) === yes, `${yes ? 'sent' : 'not sent'}: ${head} ${text}`);
    },
    async sending() {
      let page = await open({ resume: 4 });
      const ask = () => page.evaluate(() => { const s = applySites.workday; return [!!s.submit(), !!s.next(), !!s.send(), !!s.send({ allowed: true })]; });
      t.ok((await ask()).join() === 'false,false,false,false', 'sending is off, and Review gives no next button');
      page = await open({ resume: 4 }, { change: (code) => code.replace('let SEND = false', 'let SEND = true') });
      t.ok((await ask()).join() === 'false,false,false,true', 'with the flag on it still needs a clear yes for this job');
      page = await open({ resume: 0 }, { change: (code) => code.replace('let SEND = false', 'let SEND = true') });
      t.ok((await ask()).join() === 'false,true,false,false', 'and never off the Review step');
      const touched = await page.evaluate(() => { const tools = {}; applySites.workday.run = async (_, given) => { Object.assign(tools, given); return { filled: [], left: [] }; }; return applyFill.run({}).then(() => ['list', 'add', 'remove', 'close', 'search', 'up', 'toString'].map((what) => [...document.querySelectorAll('button,a')].filter((el) => /save|back|submit/i.test(el.textContent)).some((el) => tools.touch(el, what) || tools.press(el)))); });
      t.ok(!touched.includes(true) && !(await page.evaluate(() => wd.S.presses.length)), 'the engine refuses to press Save, Back or a link', touched);
    },
    async theirs() {
      const page = await open();
      const first = page.locator('[data-fkit-id="name--legalName--firstName"] input');
      await first.fill('Bobbie'); await first.blur();
      await page.locator('[data-fkit-id="address--countryRegion"] button').click(); await page.locator('li', { hasText: /^Oregon$/ }).click();
      await run(page);
      const now_ = await values(page);
      t.ok(now_['name--legalName--firstName'] === 'Bobbie' && now_['address--countryRegion'] === 'Oregon', 'what the person typed or chose stays, also after a redraw', now_);
      t.ok(now_['name--legalName--lastName'] === 'Vale' && now_['address--city'] === 'Tacoma', 'the rest is filled in');
    },
    async ownTicks() {   // the browser marks the change event of a tick as trusted, also when the press was ours
      const page = await open({ resume: 0, quirks: { wipe: { 'previousWorker--candidateIsPreviousWorker': 1 }, wipeAfter: 200 } });
      const out = await run(page);
      t.ok((await values(page))['previousWorker--candidateIsPreviousWorker'] === 'No' && out.filled.some(([label]) => /previously worked/.test(label)), 'a tick of ours that a redraw took away is ours to put back', out.filled);
    },
    async signedOut() {
      const page = await open({ quirks: { slow: true } });
      await page.waitForTimeout(1300);
      const running = run(page);
      await page.waitForTimeout(2500);
      const before = await page.evaluate(() => { wd.go('signin'); return Object.keys(wd.S.values).length; });
      const out = await Promise.race([running, new Promise((done) => setTimeout(done, 15000, null))]);
      t.ok(out && await page.evaluate(() => wd.S.authTyped) === 0 && (await now(page)).at === 'signin', 'signed out half way: it stops at once and types nothing there', before);
      await page.evaluate(() => { wd.S.resume = 0; wd.enter(); });
      await page.waitForTimeout(1800);
      t.ok((await now(page)).at === 'step', 'after the person signs in again the form is found');
      await run(page);
      t.ok((await values(page))['name--legalName--lastName'] === 'Vale' && (await values(page))['phoneNumber--phoneNumber'], 'and filled in again');
    },
    async unsure() {
      const text = (id, label, more) => ({ id, label, kind: 'text', req: true, ...more });
      const page = await open(only([text('name--legalName--firstName', 'Last Name'), text('name--legalName--lastName', 'Former Last Name'), text('name--preferredName--firstName', 'First Name'), text('references--phone', 'Phone Number', { section: 'Reference' }), text('x--city', 'City', { max: 3 }),
        { id: 'address--countryRegion', label: 'State', kind: 'list', options: ['Washington', 'washington', 'Oregon'] }, text('phoneNumber--workPhone', 'Phone Number')]));
      await run(page);
      const now_ = await values(page);
      t.ok(Object.values(now_).every((value) => !value), 'a label against its code, someone else\'s details, two equal options, no room: all left empty', now_);
    },
    async saved() {
      const notice = 'I attest that all information provided in this employment application is true, complete and accurate.', label = 'Yes, I have read and consent to the terms and conditions';
      const YN = ['Yes', 'No'], ask = (id, text) => ({ id: 'primaryQuestionnaire--' + id, label: text, kind: 'list', req: true, options: YN });
      let page = await open({ resume: 1, flow: ['Review', 'Voluntary Disclosures'], steps: { 'Voluntary Disclosures': [{ id: 'termsAndConditions--a', label, kind: 'box', req: true, notice: notice.replace('true, complete', 'complete') }] } });
      await run(page, people.devon);
      t.ok(!(await values(page))['termsAndConditions--a'], 'a consent with other words above it is not ticked');
      page = await open({ resume: 1, flow: ['Review', 'Voluntary Disclosures'], steps: { 'Voluntary Disclosures': [{ id: 'termsAndConditions--a', label, kind: 'box', req: true, notice }] } });
      await run(page, people.devon);
      t.ok((await values(page))['termsAndConditions--a'], 'the very same words, saved as yes, are');
      const answers = [{ ask: 'Will you require sponsorship?', answer: 'No' }, { ask: 'Are you authorized to work in the U.S.?', answer: 'Yes' }, { ask: 'Are you a veteran?', answer: 'No' }, { ask: 'Are you a veteran?', answer: 'Yes' }, { ask: 'Signature', answer: 'Robin Vale' }];
      page = await open({ resume: 1, flow: ['Review', 'Application Questions'], steps: { 'Application Questions': [ask('a', 'Will you require sponsorship?'), ask('b', 'Will you not require sponsorship?'), ask('c', 'Can you work without sponsorship?'), ask('d', 'Will you require sponsorship in the future?'), ask('e', 'Are you unable or not authorized to work in the U.S.?'), ask('f', 'Are you a veteran?'), ask('g', 'WILL YOU REQUIRE SPONSORSHIP? (Required)')] } });
      const out = await run(page, people.robin, answers), now_ = Object.values(await values(page));
      t.ok(now_.join() === 'No,,,,,,No', 'saved answers go to the very same question only, never to one asked the other way round, and not when two saved answers differ', now_);
      t.ok(out.left.length === 5 && out.left.every(([, why]) => why), 'the others are on the list as the person\'s own', out.left);
    },
    async notes() {   // the engine as it is today, without the changes in engine.patch: less is filled in, and nothing wrong
      const cases = ['workday-02', 'workday-09', 'workday-15'].flatMap((id) => Object.keys(people).flatMap((who) => ['My Information', 'My Experience', 'Self Identify'].map((step) => [id, who, step])));
      await Promise.all(cases.map(async ([id, who, step]) => {
        const shape = { ...shapes[id], quirks: { ...shapes[id].quirks, slow: false } }, at = shape.flow.indexOf(step);
        if (at < 0) return;
        const page = await open({ ...shape, signin: false, resume: at }, { from: own });
        if (step === 'My Experience') await page.evaluate(() => { document.querySelectorAll('[data-automation-id="add-button"]').forEach((el) => el.click()); });
        await page.waitForTimeout(400);
        if (step === 'My Experience') { await page.evaluate(() => document.querySelector('[data-automation-id="add-button"]').click()); await page.waitForTimeout(300); }
        await run(page, people[who]);
        const bad = await page.evaluate((right) => wd.fields().filter((f) => { const v = Array.isArray(f.value) ? f.value[0] : f.value; if (!f.filled || /country|code|disabilityForm/i.test(f.id) || typeof v !== 'string') return false; const ok = [right.first, right.last, right.email, right.phone, right.city, right.resume, right.linkedin, right.links].flat(); const one = right.work[f.index] || {}, school = right.schools[f.index] || {}; return !(f.list === 'work' ? [one.title, one.company] : f.list === 'school' ? [school.school, ...(school.field || [])] : f.list === 'web' ? right.links : ok).some((each) => each && (each === v || /^\d{10}$/.test(each) && v.replace(/\D/g, '').endsWith(each))); }).map((f) => [f.id, f.value]), people[who].right);
        t.ok(!bad.length && !(await page.evaluate(() => wd.S.presses.length)), `today's engine, ${id} ${who}, ${step}: nothing wrong, nothing pressed`, bad);
        await page.close();
      }));
    }
  };
  const names = process.argv.slice(2);
  await Promise.all(Object.entries(tests).filter(([name]) => !names.length || names.includes(name)).map(([name, test]) => test().catch((error) => t.ok(false, name + ' ran', error.stack.slice(0, 500)))));
  await browser.close();
  t.end();
})();
