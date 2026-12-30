// When it may say "sent", when it must stop, and which button is which. Needs nothing.   node signs.cjs
// ATSFILL=folder (a clone of github.com/shbernal/atsfill, MIT) also fills in their rebuilt Oracle page, which we did not build against.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { engine } = require('./run.cjs'), people = require('../../people.cjs');
const BASE = 'https://harborco-test.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1';
let good = 0, bad = 0;
const ok = (pass, what, more) => { pass ? good++ : bad++; if (!pass || process.env.LOUD) console.log(pass ? '  ok  ' : '  FAIL', what, pass ? '' : JSON.stringify(more)?.slice(0, 700)); };
const toast = (text, kind = 'success') => `<div class="notifications notifications--active"><ul><li class="notifications__item notifications__item--${kind}"><div class="notifications__item-message">${text}</div></li></ul></div>`;
const section = '<div class="apply-flow-section" data-section-number="1"><div class="apply-flow-block apply-flow-block--disqualification-questions"><input></div></div>';
const PAGES = [   // name, address, page, what received / stop / ended must say
  ['thank-you', '/my-profile', toast('Thank you for your job application.'), 'yes', '', ''],
  ['thank-you, now an assessment', '/my-profile', toast('Thank you for submitting your job application. You now need to provide additional info to be considered for this position.'), 'yes', '', ''],
  ['thank-you in Spanish', '/my-profile', toast('Gracias por su aplicación para puesto.'), 'yes', '', ''],
  ['profile page without a word', '/my-profile', '<h1>My applications</h1>', '', '', ''],
  ['another green message on the profile page', '/my-profile', toast('Your profile was updated.'), '', '', ''],
  ['received but still to confirm', '/my-profile', toast('We received your job application for Cashier. Note that you still need to confirm your job application.', 'error'), '', '', ''],
  ['the job closed meanwhile', '/my-profile', toast("We couldn't confirm your application because this job is no longer available. If you need assistance, contact the recruiting team.", 'error'), '', '', ''],
  ['the words on another page', '/job/1', toast('Thank you for your job application.'), '', '', ''],
  ['the words while the form is there', '/my-profile', toast('Thank you for your job application.') + section, '', '', ''],
  ['please fix', '/job/1/apply/section/1', section + toast("Your application couldn't be submitted. Try again.", 'error'), '', '', ''],
  ['a code after sending', '/job/1/apply/section/1', '<h1>You\'re almost done</h1><form class="pin-code-verification"><div class="pin-code-input"><input class="pin-code-input__input"></div></form>', '', 'code', ''],
  ['email step', '/job/1/apply/email', '<section class="email-verification"><input type="email" name="primary-email"></section>', '', 'signin', ''],
  ['last name asked', '/job/1/apply/email', '<div class="apply-flow-last-name-check"><input></div>', '', 'signin', ''],
  ['page expired', '/job/1/apply/section/1', '<div class="apply-flow-summary-token-expired"><h1>Your page has expired.</h1></div>', '', 'signin', ''],
  ['bot check showing', '/job/1/apply/email', '<section class="email-verification"><input type="email"></section><iframe src="https://newassets.hcaptcha.com/captcha/v1/x/static/hcaptcha.html#frame=challenge" style="width:400px;height:500px"></iframe>', '', 'captcha', ''],
  ['bot check loaded, not showing', '/job/1/apply/email', '<section class="email-verification"><input type="email" name="primary-email"></section><iframe src="https://newassets.hcaptcha.com/captcha/v1/x/static/hcaptcha.html#frame=challenge" style="width:0;height:0;visibility:hidden"></iframe>', '', 'signin', ''],
  ['applied before', '/job/1/apply/submission-exists', '<div class="apply-flow-already-applied"><h1>You already applied for this job.</h1></div>', '', '', 'applied'],
  ['job gone', '/404', '<h1>Not found</h1>', '', '', 'closed']
];
(async () => {
  const browser = await chromium.launch(), code = engine(true);
  for (const [name, at, html, received, stop, ended] of PAGES) {
    const page = await browser.newPage();
    await page.route('**/*', (route) => /hcaptcha/.test(route.request().url()) ? route.fulfill({ contentType: 'text/html', body: 'check' }) : route.fulfill({ contentType: 'text/html; charset=utf-8', body: '<!doctype html><html><body>' + html + '</body></html>' }));
    await page.goto(BASE + at);
    for (const each of code) await page.evaluate(each);
    const now = await page.evaluate(() => ({ received: applyFill.site.received() ? 'yes' : '', stop: applyFill.site.stop() || '', ended: applyFill.site.ended(), form: !!applyFill.formOf() }));
    ok(now.received === received && now.stop === stop && now.ended === ended && !now.form, name, now);
    await page.close();
  }
  // buttons
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<body>${section}<button data-qa="applyFlowPaginationNextButton" id="next">Next</button><button class="apply-flow-pagination__submit-button" id="send">Submit</button><ul class="cx-select-pills-container" role="radiogroup"><li><button type="button" class="cx-select-pill-section">Yes</button></li></ul><button class="fixer__go-to-next-button fixer__go-to-next-button--error" id="fix">Go to Next Issue</button></body>` }));
  await page.goto(BASE + '/job/1/apply/section/1');
  for (const each of code) await page.evaluate(each);
  const buttons = await page.evaluate(() => { const { site } = applyFill, first = [site.next()?.id, site.submit()?.id]; document.getElementById('send').remove(); const none = site.submit()?.id; const fix = document.getElementById('fix'); fix.className = 'fixer__go-to-next-button fixer__go-to-next-button--submit'; return [...first, none, site.submit()?.id]; });
  ok(JSON.stringify(buttons) === '["next","send",null,"fix"]', 'next, send, and "Go to Next Issue" that has turned into send', buttons);
  const links = await page.evaluate(() => { const { open, key, host } = applyFill.site, go = (link) => { const url = new URL(link); return host.test(url.hostname) ? [open(url), key(url)] : null; }; return ['https://a.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/REQ_794970/?utm_source=x', 'https://a.fa.ocs.oraclecloud.com/hcmUI/CandidateExperience/es/sites/harbor/job/2026-462138/apply/section/2', 'https://a.fa.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/jobs', 'https://a.fa.us2.oraclecloud.com.evil.example/hcmUI/CandidateExperience/en/sites/CX/job/1', 'https://login.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/job/1', 'https://a.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX/requisitions/preview/77'].map(go); });
  ok(/REQ_794970\/apply\/email$/.test(links[0][0]) && links[0][1] === 'REQ_794970' && /\/es\/sites\/harbor\/job\/2026-462138\/apply\/email$/.test(links[1][0]) && links[2][0] === '' && links[3] === null && links[4] === null && links[5][1] === '77', 'job links', links);
  await page.close();
  if (process.env.ATSFILL) {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(process.env.ATSFILL, 'tests/pages/oracle/form.html'), 'utf8') }));
    await page.goto(BASE + '/job/1234/apply/section/1');
    for (const each of code) await page.evaluate(each);
    const me = people.robin;
    const out = await page.evaluate(async ({ text, resume, letter }) => { const form = applyFill.formOf() || document.querySelector('#section-1'); const report = await applyFill.run({ form, me: applyPerson.read(text, {}), resume, letter }); await new Promise((done) => setTimeout(done, 300)); return { found: !!applyFill.formOf(), filled: report.filled.map(({ label, value }) => [label, value]), left: report.left.map(({ label }) => label), chosen: [...document.querySelectorAll('.cx-select-pill-section--selected, input:checked')].length, files: [...document.querySelectorAll('.attachment-upload-button__download')].map((el) => el.textContent), last: document.querySelector('#lastName-14').value, country: document.querySelector('#country-12').value, phone: document.querySelector('.phone-row__prefix input').value + document.querySelector('.phone-row input[type=tel]').value, signed: document.querySelector('#fullName-4').value, birth: document.querySelector('#month-dateOfBirth-15').value }; }, { text: me.text, resume: me.resume, letter: me.letter });
    console.log('atsfill page:', JSON.stringify(out));
    ok(out.last === 'Vale' && out.chosen === 0 && !out.signed && !out.birth && out.files.join() === 'Robin-Vale.pdf,Robin-Vale-letter.pdf', 'their page: name and files in, nothing private touched', out);
  }
  await browser.close();
  console.log(`signs: ${good} passed, ${bad} failed`);
  process.exitCode = bad ? 1 : 0;
})();
