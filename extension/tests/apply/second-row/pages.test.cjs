// Pages that look like "we got it" and are not, links that look like a job and are not, and controls our code may never touch. For the five files of the second row.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const engine = require('./engine.cjs'), t = require('../tally.cjs')('second row pages'), people = require('./people.cjs');
const EXE = process.env.CHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const code = (id) => ['person.js', `sites/${id}.js`, 'fill.js', 'answers.js', 'proof.js'].map(engine.read);

// ---- links: [link, the page we open, or ''] ----
const P = 'https://recruitingbypaycor.com/career/', T = 'https://harborco.taleo.net/careersection/', I = 'https://careers-harborco.icims.com/jobs/', F = 'https://career4.successfactors.com/career', M = 'https://myjobs.adp.com/harborco/cx/';
const links = {
  paycor: [[P + 'JobIntroduction.action?clientId=8a78&id=9b01&source=Indeed', P + 'SubmitResume.action?clientId=8a78&id=9b01&m=t'], [P + 'SubmitResume.action?id=9b01&clientId=8a78', P + 'SubmitResume.action?clientId=8a78&id=9b01&m=t'], [P + 'CareerHome.action?clientId=8a78', ''], [P + 'JobIntroduction.action?clientId=8a78', ''], [P + 'JobIntroduction.action?clientId=8a78&id=<script>', '']],
  taleo: [[T + '2/jobdetail.ftl?job=2600AB&lang=en', T + '2/jobapply.ftl?job=2600AB&lang=en'], [T + 'ex/jobapply.ftl?lang=xx9&job=77', T + 'ex/jobapply.ftl?job=77'], [T + '2/jobsearch.ftl?lang=en', ''], [T + 'iam/accessmanagement/login.jsf?job=77', ''], [T + '2/jobdetail.ftl', '']],
  icims: [[I + '5551/dispatch-coordinator/job?mode=view', I + '5551/dispatch-coordinator/job'], [I + '5551', I + '5551/job'], [I + '5551/dispatch-coordinator/login', I + '5551/dispatch-coordinator/job'], [I + 'search?ss=1', ''], [I + 'intro', '']],
  successfactors: [[F + '?career_ns=job_listing&company=harborco&career_job_req_id=4711', F + '?company=harborco&career_ns=job_application&career_job_req_id=4711'], [F + 's?company=harborco&career_job_req_id=4711', F + '?company=harborco&career_ns=job_application&career_job_req_id=4711'], [F + '?company=harborco', ''], ['https://career4.successfactors.com/sf/home?company=harborco&career_job_req_id=1', '']],
  adpmyjobs: [[M + 'job/501', M + 'job/501'], [M + 'job-details?reqId=501', M + 'job-details?reqId=501'], [M.slice(0, -4), ''], ['https://myjobs.adp.com/harborco/auth', '']]
};
const hosts = { paycor: [['recruitingbypaycor.com', 1], ['recruitingbypaycor.com.evil.example', 0], ['www.paycor.com', 0]], taleo: [['harborco.taleo.net', 1], ['harborco.tbe.taleo.net', 0], ['taleo.net.evil.example', 0]], icims: [['careers-harborco.icims.com', 1], ['login.icims.com', 0], ['www.icims.com', 0], ['icims.com', 0]], successfactors: [['career4.successfactors.com', 1], ['career5.successfactors.eu', 1], ['career-hcm03.ns2cloud.com', 1], ['performancemanager4.successfactors.com', 0], ['www.successfactors.com', 0], ['careers.harborco.example', 0]], adpmyjobs: [['myjobs.adp.com', 1], ['workforcenow.adp.com', 0], ['my.adp.com', 0]] };

// ---- receipts ----
const FORM = { paycor: P + 'SubmitResume.action?clientId=8a78&id=9b01&m=t', taleo: T + '2/jobapply.ftl?job=2600AB', icims: I + '5551/dispatch-coordinator/job', successfactors: F + '?company=harborco&career_ns=job_application&career_job_req_id=4711' };
const DONE = { paycor: P + 'ApplyJob.action', taleo: T + '2/flow.jsf', icims: FORM.icims, successfactors: 'https://career4.successfactors.com/portalcareer' };
const YES = { paycor: '<p>Thank you for applying.</p>', taleo: '<h1>Thank You</h1><p>You have successfully completed your job submission.</p>', icims: '<p>Your application was submitted successfully.</p>', successfactors: '<p>Your application has been sent.</p>' };
const OTHER = { paycor: [P + 'SubmitResume.action?clientId=8a78&id=9b02', 'https://evil.example/career/ApplyJob.action'], taleo: [T + '2/jobapply.ftl?job=2600AC', 'https://other.taleo.net/careersection/2/flow.jsf'], icims: [I + '5552/dispatch-coordinator/job', 'https://careers-other.icims.com/jobs/5551/dispatch-coordinator/job'], successfactors: [F + '?company=harborco&career_ns=job_application&career_job_req_id=4712', 'https://career5.successfactors.eu/portalcareer'] };
const wrong = (id) => [
  ['an error with friendly words', YES[id] + '<p>Something went wrong and your application was not submitted.</p>'], ['please fix', YES[id] + '<p>Please correct the errors below.</p>'], ['expired', '<h1>Your session has expired</h1>' + YES[id]], ['a draft', YES[id] + '<p>Your application was saved as a draft.</p>'],
  ['applied before', `<h1>Thank you</h1><p>You already applied for this job.</p>${YES[id]}`], ['closed', '<h1>Thank you for your interest</h1><p>This job is no longer accepting applications.</p>'], ['interest only', '<h1>Thank You</h1><p>Thank you for your interest in Harbor Co.</p>'], ['a check', YES[id] + '<p>Verify your email to finish.</p>'],
  ['hidden words', `<h1>Dispatch Coordinator</h1><div style="display:none">${YES[id]}</div>`], ['a send button still there', YES[id] + '<button>Submit</button>'], ['the resume box still there', YES[id] + '<input type="file">'], ['a password box', YES[id] + '<input type="password">'], ['nothing', '']
];
const own = { taleo: [['words under another heading', '<h1>Review and Submit</h1><p>You have successfully completed your job submission.</p><input type="button" id="x-submitCmdBottom" value="Go">']], successfactors: [['the page still holds the form', '<div class="RCMFormField"><label class="rcmFormFieldLabel">City</label><input></div>' + YES.successfactors]], icims: [['the frame is on another site', '<iframe id="icims_content_iframe" src="https://evil.example/x"></iframe>' + YES.icims]], paycor: [['the words above the form', '<form id="gnewtonForm"><input></form>' + YES.paycor]] };

// ---- pages with a check, a code or a sign-in: nothing may be offered to fill in ----
const CHECK = (src) => `<iframe src="${src}" style="width:400px;height:480px"></iframe>`;
const FIELDS = { paycor: '<div id="gnewtonCareerBody"><input id="firstName" name="firstName"><button class="gnewtonSubmitBtn">Submit</button></div>', taleo: '<form id="et-ef"><h1>Personal Information</h1><input id="a_FirstName"><input type="button" id="saveContinueCmdBottom" value="Save and Continue"></form>', icims: '<form><input name="PersonProfileFields.FirstName" id="PersonProfileFields.FirstName"><button>Submit</button></form>', successfactors: '<div class="RCMFormField"><label class="rcmFormFieldLabel">City</label><input></div><span id="1:_submitBtn">Apply</span>' };

(async () => {
  for (const id of Object.keys(links)) {
    const text = engine.plain(`sites/${id}.js`);
    t(!/\.click\(|\.submit\(|requestSubmit|KeyboardEvent|password[^\n]*\.value\s*=(?!=)/.test(text), `${id}: no way to press or to write a password`);
    t(!/SEND = true/.test(text), `${id}: sending is off`);
  }
  const browser = await chromium.launch({ executablePath: EXE, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--no-proxy-server'] });
  const open = async (id, url, html) => {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: route.request().frame() === page.mainFrame() ? `<!doctype html><body>${html}</body>` : 'x' }));
    await page.goto(url);
    for (const each of code(id)) await page.addScriptTag({ content: each });
    return page;
  };
  const work = [];
  for (const id of Object.keys(links)) work.push(async () => {
    const page = await open(id, { ...FORM, adpmyjobs: M + 'job/501' }[id], '');
    const got = await page.evaluate(({ list, names }) => { const site = Object.values(applySites)[0]; return { links: list.map(([link]) => site.open(new URL(link))), hosts: names.map(([name]) => site.host.test(name)), keys: list.filter(([, to]) => to).map(([link, to]) => [site.key(new URL(link)), site.key(new URL(to))]) }; }, { list: links[id], names: hosts[id] });
    links[id].forEach(([link, to], i) => t(got.links[i] === to, `${id} link ${link}`, got.links[i]));
    hosts[id].forEach(([name, yes], i) => t(got.hosts[i] === !!yes, `${id} host ${name}`));
    t(got.keys.every(([a, b]) => a && a === b), `${id}: the link and the form have the same number`, got.keys);
    await page.close();
  });
  for (const id of Object.keys(FORM)) {
    const say = async (name, html, url, yes) => { const page = await open(id, url, html); const proof = await page.evaluate((form) => applyProof.read(applyFill.site, form), FORM[id]); t(!!proof === yes, `${id} receipt: ${name}`, proof); await page.close(); };
    work.push(() => say('the real one', YES[id], DONE[id], true));
    for (const [name, html] of [...wrong(id), ...own[id]]) work.push(() => say(name, html, DONE[id], false));
    OTHER[id].forEach((url) => work.push(() => say('of another job or company ' + url, YES[id], url, false)));
    for (const [name, html, stop] of [['picture check', FIELDS[id] + CHECK('https://newassets.hcaptcha.com/captcha/v1/a'), 'captcha'], ['second check', FIELDS[id] + CHECK('https://www.google.com/recaptcha/api2/bframe'), 'captcha'], ['password', FIELDS[id] + '<input type="password">', id === 'paycor' ? null : 'signin'], ['plain form', FIELDS[id], null]]) work.push(async () => {
      const page = await open(id, id === 'taleo' ? DONE.taleo : FORM[id], html);
      const got = await page.evaluate(() => ({ stop: applyFill.site.stop(), send: !!applyFill.site.submit(applyFill.formOf()), form: !!applyFill.formOf() }));
      t(got.stop === stop, `${id}: ${name}`, got); t(!got.send, `${id}: ${name}, no send button handed out`);
      if (id === 'icims') t(got.form === !stop, `icims: ${name}: form only without a check or sign-in`, got);
      await page.close();
    });
  }
  // every file also loads in the background worker, where there is no page
  for (const id of Object.keys(links)) { let error = ''; try { require('vm').runInNewContext(engine.plain(`sites/${id}.js`), { URL }); } catch (each) { error = each.message; } t(!error, `${id}: loads without a page`, error); }
  // ADP MyJobs, and the step-by-step SuccessFactors: recognised, and nothing at all is done there
  for (const [id, url, html] of [['adpmyjobs', M + 'job/501', '<form><h1>Dispatch Coordinator</h1><label for="a">First Name</label><input id="a"><label for="b">Email</label><input id="b"><input><input><input type="file"><button type="button" onclick="window.sent=1">Apply</button></form>'], ['successfactors', FORM.successfactors, '<script>document.body.className="cxApplyEnabled"</script><form><label for="a">First Name</label><input id="a"><input><input><input><input type="file"><button>Next</button></form>']]) work.push(async () => {
    const page = await open(id, url, html);
    const got = await page.evaluate(async (who) => { const { site } = applyFill, form = applyFill.formOf(); if (form) await applyFill.run({ form, me: applyPerson.read(who.text), resume: who.resume, answers: [] }); return { form: !!form && site.id !== 'adpmyjobs', files: document.querySelector('[type=file]').files.length, submit: !!site.submit?.(document.body), next: !!site.next?.(document.body), sent: window.sent || 0, value: document.getElementById('a').value }; }, people.robin);
    t(!got.form && !got.files && !got.submit && !got.next && !got.sent && !got.value, `${id}: only recognised`, got);
    await page.close();
  });
  // the one new way to press something refuses everything that sends, saves, goes on, deletes or leaves
  work.push(async () => {
    const html = ['Submit', 'Apply', 'Save and Continue', 'Next', 'Delete', 'I Accept', 'Sign', 'Send'].map((text, i) => `<span role="button" class="addAttachments" id="b${i}" onclick="window.hit=(window.hit||'')+'${text} '">${text}</span>`).join('') + '<div class="attachmentField"><span class="addAttachments" id="ok" onclick="window.good=1">Upload</span></div><a class="addAttachments" id="link" href="https://evil.example/" onclick="window.hit=\'link\';return false">Upload</a><button class="addAttachments" id="sub" type="submit" onclick="window.hit=\'submit type\'">Upload</button><button id="other" onclick="window.hit=\'other\'">Upload</button>';
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.fulfill({ contentType: 'text/html', body: `<body>${html}</body>` })); await page.goto(FORM.successfactors);
    const all = code('successfactors'); all[2] = all[2].replace('return { run, look,', 'return { tap, run, look,');
    for (const each of all) await page.addScriptTag({ content: each });
    const got = await page.evaluate(() => { const ok = applyFill.tap(document.getElementById('ok')); const no = [...document.querySelectorAll('[id^=b],#link,#sub,#other')].map((el) => applyFill.tap(el)); return { ok, no, hit: window.hit || '', good: window.good }; });
    t(got.ok && got.good === 1 && got.no.every((each) => !each) && !got.hit, 'tap() presses only what a system names and what sends nothing', got);
    await page.close();
  });
  await Promise.all(Array.from({ length: 6 }, async () => { while (work.length) await work.shift()().catch((error) => t(false, 'ran', error.message)); }));
  await browser.close();
  t.end();
})();
