// Which link is a job, where its form is, and what each page says: received, sign-in, code, bot check, closed, "please fix". Local pages under
// the systems' addresses, nothing leaves the browser.   node signals.test.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '../../../src-apply/apply/sites');
const pages = {
  careerplug: {
    links: [['https://harbor-co.careerplug.com/jobs/7000001', 'https://harbor-co.careerplug.com/jobs/7000001/apps/new', '7000001'], ['https://harbor-co.careerplug.com/jobs/7000001/apps/new?loc=es', 'https://harbor-co.careerplug.com/jobs/7000001/apps/new', '7000001'], ['https://harbor-co.careerplug.com/account', '', ''], ['https://support.careerplug.com/jobs/1', null], ['https://careerplug.com.evil.example/jobs/1', null]],
    form: 'https://harbor-co.careerplug.com/jobs/7000001/apps/new', sent: 'https://harbor-co.careerplug.com/apps/abc123', html: '<form id="new_app"><input type="submit" name="commit" value="Submit Application"></form>', guess: true,
    not: [['one more form is needed', '/apps/abc123', '<h1>Thank you for applying!</h1><p>An additional form is required to finish.</p>'], ['back on the form with mistakes', '/jobs/7000001/apps', '<p class="error">Please fix</p><form id="new_app"><p>Thank you for applying</p></form>'], ['closed', '/account', '<h1>Our open jobs</h1><p>Thank you for your interest</p>'], ['same address, form gone', '/jobs/7000001/apps/new', '<p>Thank you for applying</p>']]
  },
  jazzhr: {
    links: [['https://harborco.applytojob.com/apply/HaRb0rC001/Night-Cook?source=GS', 'https://harborco.applytojob.com/apply/HaRb0rC001/Night-Cook', 'HaRb0rC001'], ['https://harborco.applytojob.com/apply/HaRb0rC001', 'https://harborco.applytojob.com/apply/HaRb0rC001', 'HaRb0rC001'], ['https://harborco.applytojob.com/apply', '', ''], ['https://applytojob.com/apply/HaRb0rC001', null]],
    form: 'https://harborco.applytojob.com/apply/HaRb0rC001/Night-Cook', sent: 'https://harborco.applytojob.com/apply/HaRb0rC001/Night-Cook', html: '<form id="form_submit_new_resume"><div id="resumator-recaptcha"><div class="g-recaptcha"><textarea name="g-recaptcha-response"></textarea></div></div><a href="#" id="resumator-submit-resume">Submit Application</a></form>', guess: true, check: true,
    not: [['closed', '/apply/HaRb0rC001/x', '<h1>This job is no longer available</h1><p>Thank you for your interest</p>'], ['back with mistakes', '/apply/HaRb0rC001/x', '<p>Please correct the errors found with the application.</p><form id="form_submit_new_resume"></form><p>Thank you for applying</p>'], ['Cloudflare check', '/apply/HaRb0rC001/x', '<title>Just a moment...</title><p>Checking your browser</p>', 'captcha']]
  },
  paylocity: {
    links: [['https://recruiting.paylocity.com/recruiting/jobs/Details/7000001/Harbor-Co/Night-Cook', 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/7000001', '7000001'], ['https://recruiting.paylocity.com/Recruiting/Jobs/Apply/7000001', 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/7000001', '7000001'], ['https://recruiting.paylocity.com/recruiting/jobs/All/4f54afad-ba4c/Harbor-Co', '', ''], ['https://www.paylocity.com/recruiting/jobs/Details/1', null]],
    form: 'https://recruiting.paylocity.com/Recruiting/Jobs/Apply/7000001', sent: 'https://recruiting.paylocity.com/Recruiting/Jobs/Success/7000001', html: '<div id="app"><p class="progress-header">Step 2 of 2</p><button data-automation-id="btnSubmit" id="btn-submit">Submit</button></div>', thanks: '<h1>Your application has been received!</h1><p>Thank you for applying. If we feel your experience and qualifications are a fit for the position, we will contact you shortly.</p>',
    not: [['job gone', '/Recruiting/Jobs/JobNotFound', '<p>This job is no longer available</p>'], ['same words on the form address', '/Recruiting/Jobs/Apply/7000001', '<p>Your application has been received!</p>'], ['"please fix" on the form', '/Recruiting/Jobs/Apply/7000001', '<div id="app"><div class="form-error">Email Address is required</div><button data-automation-id="btnSubmit">Submit</button></div>'], ['success address, other words', '/Recruiting/Jobs/Success/7000001', '<p>We encountered an error saving your application.</p>']]
  },
  hireology: {
    links: [['https://careers.hireology.com/harborco/7000001/description?ref=x', 'https://careers.hireology.com/harborco/7000001/description', '7000001'], ['https://careers.hireology.com/harborco', '', ''], ['https://hireology.com/harborco/7000001/description', null]],
    form: 'https://careers.hireology.com/harborco/7000001/description', sent: 'https://careers.hireology.com/harborco/7000001/description', html: '<form data-qa-id="apply-form"><button type="submit" data-qa-id="submit">SUBMIT</button></form>', guess: true,
    not: [['closed', '/harborco/7000001/description', '<p>This job is no longer accepting applications. Thank you for applying with us.</p>'], ['form still there', '/harborco/7000001/description', '<p>Thank you for applying</p><form data-qa-id="apply-form"></form>'], ['it went wrong', '/harborco/7000001/description', '<p>Something went wrong. Your application was submitted before.</p>']]
  }
};
const never = [['a sign-in', '<h1>Sign in</h1><input type="password">', 'signin'], ['a bot check on screen', '<iframe src="https://www.google.com/recaptcha/api2/bframe?k=1" width="300" height="400"></iframe>', 'captcha'], ['an empty page', '', null]];
let bad = 0, good = 0;
const ok = (yes, what, more) => { if (yes) good++; else { bad++; console.log('FAIL', what, JSON.stringify(more)); } };
(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  let body = '';
  await page.route('**/*', (route) => route.request().isNavigationRequest() && route.request().frame() === page.mainFrame() ? route.fulfill({ contentType: 'text/html', body: '<!doctype html>' + body }) : route.abort());
  for (const [id, each] of Object.entries(pages)) {
    const code = fs.readFileSync(path.join(src, id + '.js'), 'utf8');
    const at = async (url, html, ask) => { body = html; await page.goto(url); await page.addScriptTag({ content: code }); return page.evaluate(ask, id); };
    const say = (what) => at(...what, (name) => { const site = applySites[name], form = site.form(); return { received: !!site.received(), stop: site.stop(), form: !!form, submit: !!(form && site.submit(form)), next: !!(form && site.next?.(form)), done: form ? site.done(form) : null, autopilot: site.autopilot, step: site.step?.() }; });
    for (const [url, open, key] of each.links) {
      const got = await at(each.form, '', new Function('name', `const site = applySites[name], url = new URL(${JSON.stringify(url)}); return site.host.test(url.hostname) ? [site.open(url), site.key(url)] : null;`));
      ok(open === null ? got === null : got && got[0] === open && got[1] === key, `${id} link ${url}`, got);
    }
    let now = await say([each.form, each.html]);
    ok(now.form && now.submit && !now.received && now.autopilot === false && now.stop === (each.check ? 'captcha' : null), `${id} form page`, now);
    now = await say([each.sent, each.thanks || '<h1>Thank you for applying!</h1><p>Your application has been received.</p>']);
    ok(now.received && !now.form && now.stop === null, `${id} thank-you page${each.guess ? ' (guessed words)' : ''}`, now);
    for (const [what, where, html, stop = null] of each.not) { now = await say([new URL(where, each.form).href, html]); ok(!now.received && now.stop === stop && !now.done === !now.form | !now.done, `${id} ${what}`, now); }
    for (const [what, html, stop] of never) { now = await say([each.sent, html]); ok(!now.received && now.stop === stop, `${id} ${what}`, now); }
  }
  // two buttons with the same id: Next is never the send button
  const code = fs.readFileSync(path.join(src, 'paylocity.js'), 'utf8');
  body = '<div id="app"><p class="progress-header">Step 1 of 2</p><div class="form-group form-required"><label>First Name (required)</label><input id="info.firstName" type="text"></div><button data-automation-id="btnNext" id="btn-submit">Next Step</button></div>';
  await page.goto(pages.paylocity.form); await page.addScriptTag({ content: code });
  const two = await page.evaluate(() => { const site = applySites.paylocity, form = site.form(), before = site.done(form); form.querySelector('input').value = 'Robin'; return [!!site.next(form), site.submit(form), before, site.done(form), site.step()]; });
  ok(two[0] && two[1] === null && two[2] === false && two[3] === true && two[4] === 'Step 1 of 2', 'paylocity next is not submit, done only with the box filled', two);
  await browser.close();
  console.log(`signals: ${good} passed, ${bad} failed`);
  process.exitCode = bad ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
