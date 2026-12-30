// Everything around the form: which address is which job, who really takes the application, when to wait for the person, what counts as received,
// and that the send button is only ever pointed at. Pages are small local copies. Words marked "guess" were not seen on a real page.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { report } = require('../../kit.cjs');
const source = (id) => fs.readFileSync(path.join(__dirname, '../../../src-apply/apply/sites', id + '.js'), 'utf8');
const ids = ['phenom', 'ukg', 'apploi', 'adp', 'dayforce'];
const plain = vm.createContext({ URL, URLSearchParams, decodeURIComponent, encodeURIComponent });
for (const id of ids) vm.runInContext(source(id), plain);
const sites = vm.runInContext('applySites', plain);
const U = '10000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000001';

(async () => {
  const t = report('hourly gates');
  const at = (id, link) => { const url = new URL(link); return sites[id].host.test(url.hostname) ? [sites[id].open(url), sites[id].key(url)] : null; };
  // ---- addresses ----
  const same = (name, id, a, b, key) => { const [x, y] = [at(id, a), at(id, b)]; t.ok(x?.[1] && x[1] === y?.[1] && (!key || x[1] === key), name, [x, y]); };
  same('Phenom: job page and form have one key', 'phenom', 'https://careers.bonsecours.com/us/en/job/R286289/Lab-Scientist', 'https://careers.bonsecours.com/us/en/apply?jobSeqNo=BSMBSZUSR286289EXTERNALENUS&step=2&stepname=workAndEducation', 'R286289');
  same('Phenom: number with a dash', 'phenom', 'https://careers.gene.com/us/en/job/202602-103618/Scientist', 'https://careers.gene.com/us/en/apply?jobSeqNo=GENEUS202602103618EXTERNALENUS', '202602103618');
  same('Phenom: long number in the job page too', 'phenom', 'https://www.jobs-ups.com/us/en/job/UPBUPSGLOBALR26045790EXTERNALENUS/Hub', 'https://www.jobs-ups.com/us/en/apply?jobSeqNo=UPBUPSGLOBALR26045790EXTERNALENUS', 'R26045790');
  same('Phenom: language after the number', 'phenom', 'https://careers.justeattakeaway.com/global/en/job/TAKEGLOBALR054137ENGLOBAL/Intern', 'https://careers.justeattakeaway.com/global/en/hvhapply?jobSeqNo=TAKEGLOBALR054137ENGLOBAL', 'R054137');
  t.ok(at('phenom', 'https://careers.gene.com/us/en/job/202602-103618/x')[1] !== at('phenom', 'https://careers.gene.com/us/en/job/202602-103619/x')[1], 'Phenom: the next job has another key');
  t.ok(at('phenom', 'https://careers.gene.com/us/en/search-results')[0] === '' && at('phenom', 'https://careers.gene.com/us/en/apply')[0] === '', 'Phenom: a search page is no job');
  t.ok(at('phenom', 'https://careers.unknown-employer.example/us/en/job/R1/x') === null, 'Phenom: an address nobody looked at is not asked for');
  same('UKG: posting and form, either case', 'ukg', `https://recruiting2.ultipro.com/HAR1001HBCO/JobBoard/${B}/OpportunityDetail?opportunityId=${U}`, `https://recruiting2.ultipro.com/har1001hbco/JobBoard/${B}/OpportunityApply?opportunityId=${U.toUpperCase()}&postingId=1`, U);
  t.ok(at('ukg', `https://harborco.rec.pro.ukg.net/HAR1001HBCO/JobBoard/${B}/OpportunityDetail?opportunityId=${U}`)[0].endsWith(`/OpportunityApply?opportunityId=${U}`) && at('ukg', `https://recruiting.ultipro.com/HAR1001HBCO/JobBoard/${B}`)[0] === '', 'UKG: opens the form, and a job board is no job');
  t.ok(at('ukg', 'https://recruiting.ultipro.com.evil.example/') === null, 'UKG: a look-alike is not UKG');
  t.ok(at('apploi', 'https://jobs.apploi.com/view/1841712?_=1')[0] === 'https://apply-jobs.apploi.com/job/1841712' && at('apploi', 'https://apply-jobs.apploi.com/job/1841712/day-shift')[1] === '1841712' && at('apploi', 'https://jobs.apploi.com/profile/x')[0] === '', 'Apploi: both addresses lead to one job');
  const AD = 'https://workforcenow.adp.com/mascsr';
  same('ADP: public and signed-in address', 'adp', AD + '/default/mdf/recruitment/recruitment.html?cid=ab-1&ccId=19000101_000001&jobId=501&lang=en_US', AD + '/applicant/mdf/recruitment/postLogin.html?cid=ab-1&ccId=19000101_000001&lang=en_US&jobId=501', 'ab-1/501');
  t.ok(at('adp', AD + '/default/mdf/recruitment/recruitment.html?cid=ab-2&jobId=501')[1] === 'ab-2/501' && at('adp', AD + '/default/mdf/recruitment/recruitment.html?cid=ab-1')[0] === '', 'ADP: the same number at another employer is another job, and a career center is no job');
  same('Dayforce: posting and form, language or not', 'dayforce', 'https://jobs.dayforcehcm.com/en-US/harborco/CANDIDATEPORTAL/jobs/1001', 'https://jobs.dayforcehcm.com/harborco/CANDIDATEPORTAL/jobs/1001/apply/manualApplication?applicationSource=Manual', 'harborco/candidateportal/1001');
  for (const id of ids) t.ok(sites[id].autopilot === false, id + ': sending by itself is off');

  const browser = await chromium.launch();
  const on = async (id, url, html, ask) => {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.request().url() === url ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><html><head><meta charset="utf-8"></head><body>${html}</body></html>` }) : route.fulfill({ contentType: 'text/html', body: '<p>check</p>' }));
    await page.goto(url);
    await page.addScriptTag({ content: source(id) });
    const out = await page.evaluate(new Function('id', `const site = applySites[id]; return (${ask})(site)`), id).catch((error) => 'ERROR ' + error.message);
    await page.close();
    return out;
  };
  // ---- Phenom: who takes the application ----
  const job = 'https://careers.bonsecours.com/us/en/job/R1/x', data = (more) => `<script>var phApp = phApp || {"refNum":"HBRCUS"}; phApp.ddo = {"jobDetail":{"data":{"job":${JSON.stringify(more)}}}};</script><h1>Job</h1><a data-ph-at-id="apply-link" href="#">Apply now</a>`;
  let out = await on('phenom', job, data({ externalApply: false, ats: 'WORKDAY', applyUrl: 'https://harborco.wd5.myworkdayjobs.com/x/apply' }), '(site) => site.handover()');
  t.ok(out.here === true && out.behind === 'workday', 'Phenom: keeps the application itself though Workday stands behind it', out);
  out = await on('phenom', job, data({ externalApply: true, ats: 'WORKDAY', applyUrl: 'https://harborco.wd5.myworkdayjobs.com/x/apply?a=1&b=2' }), '(site) => site.handover()');
  t.ok(out.here === false && out.system === 'workday' && out.link === 'https://harborco.wd5.myworkdayjobs.com/x/apply?a=1&b=2', 'Phenom: hands over to Workday, with the link', out);
  out = await on('phenom', job, data({ externalApply: true, ats: 'AVATUREGLOBAL', applyUrl: 'https://harborco.avature.net/x' }), '(site) => site.handover()');
  t.ok(out.system === 'avature', 'Phenom: hands over to Avature', out);
  out = await on('phenom', job, data({ externalApply: true, ats: 'X', applyUrl: 'javascript:alert(1)' }), '(site) => site.handover()');
  t.ok(out.here === false && out.link === '', 'Phenom: a script link is no link', out);
  out = await on('phenom', 'https://careers.unknown-employer.example/us/en/job/R1/x', data({ externalApply: false, ats: 'TALEO' }), '(site) => [site.host.test(location.hostname), site.handover().here, !!site.form()]');
  t.ok(out[0] && out[1] && !out[2], 'Phenom: on an unknown address the page itself tells, once the person let us in', out);
  t.ok(await on('phenom', 'https://www.other.example/', '<h1>Shop</h1>', '(site) => site.host.test(location.hostname)') === false, 'Phenom: any other page is not Phenom');

  // ---- waiting for the person, and what counts as received ----
  const APPLY = 'https://careers.bonsecours.com/us/en/apply?jobSeqNo=BSMBSZUSR1EXTERNALENUS', UA = `https://recruiting.ultipro.com/HAR1001HBCO/JobBoard/${B}/OpportunityApply`, AP = 'https://apply-jobs.apploi.com';
  const check = '<iframe title="challenge" src="https://challenges.cloudflare.com/x" width="300" height="65"></iframe>';
  const upload = '<form><label>Resume Required</label><input type="file"><input name="firstName"><button type="submit">Submit Application</button></form>';
  const stops = [
    ['phenom', APPLY, '<form class="rjsf"><h3>Terms</h3><button type="submit">I Accept</button></form>', null, false, 'the terms page is no form yet'],
    ['phenom', APPLY, '<form class="rjsf"><input id="emailOtpWidget.otp"></form>', 'code', true, 'a code by mail'],
    ['phenom', APPLY, '<h1>403</h1><p>Request blocked.</p>', 'captcha', false, 'the site refuses'],
    ['phenom', APPLY, `<form class="rjsf"><input id="firstName"></form>${check}`, 'captcha', true, 'a bot check'],
    ['ukg', `https://recruiting.ultipro.com/HAR1001HBCO/JobBoard/${B}/Account/Login?redirectUrl=x`, '<form><input id="username"><input id="password" type="password"></form>', 'signin', false, 'the sign-in'],
    ['ukg', 'https://recruiting.ultipro.com/HAR1001HBCO/AuthCode/Register', '<h1>Almost there!</h1><ukg-input><input name="firstName"></ukg-input>', 'signin', false, 'the rest of the sign-up'],
    ['ukg', `${UA}?opportunityId=${U}`, `<div id="OpportunityApply"><input id="City"><div class="cf-turnstile">${check}</div><ukg-button data-automation="btn-submit">Submit</ukg-button></div>`, 'captcha', true, 'a bot check beside the form'],
    ['apploi', AP + '/job/1', `<form><h2>Apply Now</h2><input type="email"><input type="password"><button type="submit">Continue to Apply</button></form>${check}`, 'signin', false, 'the email page'],
    ['apploi', AP + '/job/1', '<h2>Check Your Email</h2><p>A login link was sent to x</p>', 'code', false, 'the link in the mail'],
    ['apploi', AP + '/job/1', upload, null, true, 'the open form'],
    ['adp', AD + '/default/mdf/recruitment/recruitment.html?cid=a&jobId=1', '<h1>Sign In</h1><input id="guestEmail"><button>Continue</button>', 'signin', false, 'the sign-in'],
    ['adp', AD + '/default/mdf/recruitment/recruitment.html?cid=a&jobId=1', '<div class="otpDialogContent"><input type="radio"></div>', 'code', false, 'the code'],
    ['dayforce', 'https://jobs.dayforcehcm.com/en-US/h/s/jobs/1/apply/manualApplication', '<main><input id="jobPostingApplication_personalInfo_email"><button test-id="application-next-step">Next</button></main><div class="ant-modal-wrap"><p>Privacy Policy</p><input type="checkbox"><button>Save</button></div>', null, false, 'the privacy policy is the person\'s, we wait']
  ];
  for (const [id, url, html, stop, form, name] of stops) { out = await on(id, url, html, '(site) => [site.stop(), !!site.form()]'); t.ok(out[0] === stop && out[1] === form, `${id}: ${name}`, out); }
  const T = '/us/en/applythankyou?jobSeqNo=X', PH = 'https://careers.bonsecours.com';
  const ends = [
    ['phenom', PH + T, '<main><h1>Thank you for applying</h1></main>', true, 'thank-you page (address and words: guess)'],
    ['phenom', APPLY, '<main><h1>Thank you for applying</h1></main>', false, 'the words without the address'],
    ['phenom', PH + T, '<main><h1>Oops! Page not found</h1></main>', false, 'the address without the words'],
    ['phenom', PH + T, '<main><form class="rjsf"><input id="a"></form>Thank you for applying</main>', false, 'the form is still there'],
    ['phenom', PH + T, '<main>Thank you for your interest. This job is no longer available.</main>', false, 'a closed job'],
    ['ukg', UA + '/ApplicationSubmitted?applicationId=1', '<h1>Thank you! Your application was submitted.</h1>', true, 'the confirmation (words from UKG\'s own list)'],
    ['ukg', UA + `?opportunityId=${U}`, '<h1>Thank you! Your application was submitted.</h1>', false, 'the words on another page'],
    ['ukg', UA + '/ApplicationSubmitted', '<p>Something went wrong. Please fix the errors.</p>', false, 'an error'],
    ['ukg', UA + '/ApplicationSubmitted', check, false, 'a bot check'],
    ['apploi', AP + '/submission-confirmation', '<h2>Application Submitted for day shift</h2><p>Thanks for applying! The hiring team will review your application.</p>', true, 'the confirmation (words from its own code)'],
    ['apploi', AP + '/submission-confirmation', '<h2>Application Submitted</h2><p>Thanks for applying!</p>', false, 'the same page opened by anyone, without a job'],
    ['apploi', AP + '/jobs/harbor?applied=day%20shift', '<p>Application Submitted for day shift</p>', true, 'back on the employer\'s page'],
    ['apploi', AP + '/job/1', '<h2>Already Applied</h2><p>You have already submitted an application for <b>x</b>.</p>', false, 'an older application'],
    ['adp', AD + '/applicant/mdf/recruitment/postLogin.html', '<h1>Thank you for applying</h1>', false, 'never seen, so never a yes'],
    ['dayforce', 'https://jobs.dayforcehcm.com/en-US/h/s/jobs/1/apply', '<h1>Thank you for applying</h1>', false, 'never seen, so never a yes'],
    ['apploi', AP + '/job/1', upload + "<p>Couldn't Submit Application. Please Try Again</p>", false, 'an error']
  ];
  for (const [id, url, html, yes, name] of ends) { out = await on(id, url, html, '(site) => !!site.received()'); t.ok(out === yes, `${id}: ${name}`, out); }

  // ---- the buttons are pointed at, never pressed, and "Next" is never the last one ----
  out = await on('phenom', APPLY, '<form class="rjsf"><input id="a" required><button type="button" id="next">Next</button></form>', '(site) => [site.next(site.form())?.id, site.submit(site.form()), site.done(site.form())]');
  t.ok(out[0] === 'next' && !out[1] && out[2] === false, 'Phenom: next, no send button yet, and not done', out);
  out = await on('phenom', APPLY, '<form class="rjsf"><input id="a"><button type="submit" id="submit">Submit</button></form>', '(site) => [site.next(site.form()), site.submit(site.form())?.id, site.done(site.form())]');
  t.ok(out[0] === null && out[1] === 'submit' && out[2] === true, 'Phenom: on the last step there is no next', out);
  out = await on('ukg', `${UA}?opportunityId=${U}`, '<div id="OpportunityApply"><input required value="x"><ukg-button data-automation="btn-submit">Submit</ukg-button></div><div id="edit-license-modal"><ukg-input data-automation="license-number-input">.</ukg-input></div>', '(site) => [site.submit(), site.form().id, site.step()]');
  t.ok(out[0] === null && out[1] === 'edit-license-modal' && /^edit-license-modal\/0$/.test(out[2]), 'UKG: no send while an editor is open, and the editor is the form', out);
  out = await on('dayforce', 'https://jobs.dayforcehcm.com/en-US/h/s/jobs/1/apply', '<main><input id="jobPostingApplication_userAcknowledged" type="checkbox"><button test-id="application-next-step">Submit</button></main>', '(site) => [site.next(), !!site.submit()]');
  t.ok(out[0] === null && out[1], 'Dayforce: the same button is no "Next" once it says Submit', out);
  out = await on('adp', AD + '/applicant/mdf/recruitment/postLogin.html', '<div><input id="electronicSignature"><button id="submitApplication">Submit</button></div>', '(site) => [site.next(), site.submit().id]');
  t.ok(out[0] === null && out[1] === 'submitApplication', 'ADP: on the last step there is no next', out);
  for (const id of ids) t.ok(!/\.click\(|\.submit\(|requestSubmit|KeyboardEvent|\bfetch\(|localStorage|\.cookie/.test(source(id)), id + ': has no way to send, to press a key or to read what is stored');
  await browser.close();
  t.end();
})();
