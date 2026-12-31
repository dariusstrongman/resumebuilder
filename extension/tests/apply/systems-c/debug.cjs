// one page of one practice form, opened and handed to a script:  node debug.cjs dayforce voluntary delphine 1 "code that sees applyFill, me, answers"
const { chromium } = require('playwright'), { forms } = require('./forms.cjs'), { people } = require('./people.cjs'), { html } = require('./page.cjs');
const [id, name, who, pages, code] = process.argv.slice(2), form = forms(id)[name], person = people[who];
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.route('**/*', (route) => route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html', body: html(form) }) : route.abort());
  page.on('console', (line) => console.log(line.text()));
  await page.goto(form.url);
  for (const each of require('../engine.cjs').code(id, 'proof', 'auto-submit')) await page.addScriptTag({ content: each });
  for (let i = 0; i < +pages; i++) { await page.evaluate(async () => { practice.answerRest(); applySend.next(applyFill.site.next(applyFill.formOf())); await new Promise((done) => setTimeout(done, 900)); }); }
  await page.waitForTimeout(form.slow ? 2500 : 300);
  console.log(JSON.stringify(await page.evaluate(`(async () => { const { text, saved, resume, letter } = ${JSON.stringify(person)}, me = applyPerson.read(text), answers = applyAnswers.maker(saved); ${code} })()`), null, 1));
  await browser.close();
})();
