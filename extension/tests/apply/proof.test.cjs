// Pages that look like "we got it" and are not, and field names that look like yours and are not. Every one has to be refused.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const report = require('./tally.cjs');
const src = (file) => fs.readFileSync(path.join(__dirname, '../../src-apply/apply', file), 'utf8');
const people = require('./people.cjs'), THANKS = require('./thanks.cjs');
const JOB = { greenhouse: 'https://job-boards.greenhouse.io/acme/jobs/7001', lever: 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444/apply' };
const DONE = { greenhouse: 'https://job-boards.greenhouse.io/acme/jobs/7001/confirmation', lever: 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444/thanks' };
const OK = '<h1>Thank you for applying</h1><p>Your application has been received.</p>';

// [name, page, address (or the real receipt address), is it proof]
const pages = [
  ['the real thank-you page', OK, '', true],
  ['Greenhouse as it really is, with "Sign in to keep tabs on your application"', THANKS.greenhouse, '', true],
  ['Lever as it really is, with its words about AI', THANKS.lever, '', true],
  ['an offer to track it, without a box of its own', OK + '<p>Sign in to track your application and get updates.</p>', '', true],
  ['words for others: "If you have already applied"', OK + '<p>If you have already applied before, we will look at both.</p>', '', true],
  ['the real page around a sign-in wall', THANKS.greenhouse.replace(/Your application has been received[^<]*/, 'Please sign in to complete your application.')],
  ['a wall that names the thanks', '<h1>Sign in to continue</h1><p>Thank you for applying. Sign in to submit your application.</p>'],
  ['the real page, with the sign-in form in it', THANKS.greenhouse + '<form><input type="email"><input type="password"><button>Sign in</button></form>'],
  ['the real page that says it failed', THANKS.greenhouse.replace(/Your application has been received[^<]*/, 'Your application was not submitted.')],
  ['received only in an "if"', '<h1>Dispatch Coordinator</h1><p>If you applied and your application has been received, sign in to view it.</p>'],
  ['with a survey under it', OK + '<h2>How was it?</h2><label>Score<input type="number"></label><button>Next</button>', '', true],
  ['with a survey that failed', OK + '<section><h2>Optional survey</h2><p>The survey did not load.</p></section>', '', true],
  ['session expired', '<h1>Your session has expired</h1><p>Thank you for applying. Sign in again to continue.</p>'],
  ['saved as a draft', '<h1>Thank you!</h1><p>Your application was saved as a draft.</p><p>Application submitted: no</p>'],
  ['verify your email', '<h1>Thank you for applying</h1><p>One more step: verify your email to finish your application.</p>'],
  ['you already applied', '<h1>You already applied</h1><p>Your application has been received on May 3.</p>'],
  ['service unavailable', '<h1>Service temporarily unavailable</h1><p>Thank you for applying. Please try again later.</p>'],
  ['a hidden success text, Submit still there', '<h1>Dispatch Coordinator</h1><div style="display:none">Your application has been submitted</div><form><input><button>Submit application</button></form>'],
  ['success text made see-through', '<h1>Dispatch Coordinator</h1><div style="opacity:0">Thank you for applying. Your application has been received.</div>'],
  ['success text pushed off the page', '<h1>Dispatch Coordinator</h1><div style="position:absolute;left:-9999px">Thank you for applying</div>'],
  ['success text at size zero', '<h1>Dispatch Coordinator</h1><div style="font-size:0">Thank you for applying</div>'],
  ['success words with Submit still showing', OK + '<button type="submit">Submit application</button>'],
  ['success words with the resume box still showing', OK + '<input type="file">'],
  ['a receipt for another job', OK, { greenhouse: 'https://job-boards.greenhouse.io/acme/jobs/7002/confirmation', lever: 'https://jobs.lever.co/acme/99999999-1111-4222-8333-444444444444/thanks' }],
  ['a receipt for a job whose number starts the same', OK, { greenhouse: 'https://job-boards.greenhouse.io/acme/jobs/70011/confirmation', lever: 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444x/thanks' }],
  ['a receipt of another company', OK, { greenhouse: 'https://job-boards.greenhouse.io/other/jobs/7001/confirmation', lever: 'https://jobs.lever.co/other/0b0b0b0b-1111-4222-8333-444444444444/thanks' }],
  ['the words on the form page itself', OK, { greenhouse: JOB.greenhouse, lever: JOB.lever }],
  ['the right address with nothing on it', ''],
  ['thank you for your interest', '<h1>Thank you for your interest</h1><p>This job is no longer accepting applications.</p>'],
  ['an error with friendly words', '<h1>Thank you for applying</h1><p>Something went wrong and your application was not submitted.</p>'],
  ['a required field is missing', '<h1>Thank you for applying</h1><p>Please correct the errors below.</p>'],
  ['sign in to see it', '<h1>Thank you for applying</h1><input type="password">'],
  ['finish your application', '<h1>Thank you for applying</h1><p>Complete your application by answering 3 more questions.</p>']
];

// a small form each: the field that must stay empty
const box = (label, attrs = '') => `<label for="x">${label}</label><input id="x" ${attrs}>`;
const fields = [
  ['Emergency contact first name', box('Emergency contact first name')],
  ['First name under Emergency contact', '<h3>Emergency contact</h3>' + box('First name')],
  ['Phone in a frame named Emergency contact', `<fieldset><legend>Emergency contact</legend>${box('Phone')}</fieldset>`],
  ['Name under References', '<h3>References</h3>' + box('Full name')],
  ['Email under Professional references', '<h3>Professional references</h3>' + box('Email')],
  ["Supervisor's name", box("Supervisor's name")],
  ['Name, stored as supervisor', box('Name', 'name="job_supervisor_name"')],
  ['First name, stored as emergency', box('First name', 'name="emergencyContact.firstName"')],
  ['Phone, stored as employer', box('Phone', 'name="employer_phone"')],
  ['City, stored as school', box('City', 'name="school[city]"')],
  ['School phone', box('School phone')],
  ['Recruiter email', box('Recruiter email')],
  ['Referred by, email', '<h3>Referral</h3>' + box('Email')],
  ['Father\'s last name', box("Father's last name")],
  ['Spouse first name', '<h3>Spouse</h3>' + box('First name')],
  ['Previous employer city', box('Previous employer city')],
  ['Total compensation', box('Total compensation')],
  ['Name as it appears on your license', box('Name as it appears on your license')],
  ['Name in the signature part', '<h3>Signature</h3>' + box('Name')],
  ['State of licensure', box('State of licensure')],
  ['Country of citizenship', box('Country of citizenship')],
  ['Company website', box('Company website')],
  ['LinkedIn of the person who referred you', box('LinkedIn of the person who referred you')]
];
// a list where nothing fits exactly: it has to stay on nothing
const lists = [
  ['field of study not in the list', '<h2>Education</h2>', 'Discipline', ['Artificial Intelligence', 'Business', 'Business Law', 'Other']],
  ['school not in the list', '<h2>Education</h2>', 'School', ['University of Washington - Bothell', 'Washington University', 'Other']],
  ['two states that both fit', '', 'State', ['WA', 'Washington']]
];
// "No" may never become "Not sure" or "No, but later"
const no = [['No and Not sure', ['Yes', 'Not sure', 'No'], ''], ['Yes and No', ['Yes', 'No'], 'No'], ['only Not sure', ['Yes', 'Not sure'], ''], ['No with more words', ['Yes', 'No, but I will later'], ''], ['None', ['Yes', 'None'], '']];

(async () => {
  const t = report('lookalikes');
  const browser = await chromium.launch();
  const show = async (url, body, code) => {
    const page = await browser.newPage();
    await page.route('**/*', (route) => route.request().url() === url ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><html><body>${body}</body></html>` }) : route.abort());
    await page.goto(url);
    for (const file of code) await page.addScriptTag({ content: src(file) });
    return page;
  };
  for (const system of ['greenhouse', 'lever']) {
    for (const [name, body, at, good = false] of pages) {
      const page = await show((at && at[system]) || DONE[system], body, [`sites/${system}.js`, 'proof.js']);
      const said = await page.evaluate(([id, form]) => applyProof.read(applySites[id], form), [system, JOB[system]]);
      t(!!said === good, `${system}: ${name} is ${good ? '' : 'not '}proof`, said);
      await page.close();
    }
  }
  const engine = require('./engine.cjs').files('greenhouse');
  const run = (page, facts) => page.evaluate(async ([text, given]) => {
    const report = await applyFill.run({ form: document.querySelector('form'), me: applyPerson.read(text), answers: given && applyAnswers.maker({ facts: given, country: 'US' }) });
    const el = document.getElementById('x');
    return { value: el.tagName === 'SELECT' ? el.selectedOptions[0].textContent : el.value, left: report.left.map((each) => each.label) };
  }, [people.robin.text, facts]);
  for (const [name, body] of fields) {
    const page = await show(JOB.greenhouse, `<form id="application-form">${body}</form>`, engine);
    const got = await run(page);
    t(got.value === '' && got.left.length === 1, `${name} stays empty`, got);
    await page.close();
  }
  const select = (options) => `<select id="x"><option value=""></option>${options.map((each) => `<option>${each}</option>`).join('')}</select>`;
  for (const [name, head, label, options] of lists) {
    const page = await show(JOB.greenhouse, `<form id="application-form">${head}<label for="x">${label}</label>${select(options)}</form>`, engine);
    const got = await run(page);
    t(got.value === '', `${name}: nothing is picked`, got);
    await page.close();
  }
  for (const [name, options, want] of no) {
    const page = await show(JOB.greenhouse, `<form id="application-form"><label for="x">Do you now or will you in the future require sponsorship?</label>${select(options)}</form>`, engine);
    const got = await run(page, { sponsor: 'no', authorized: 'yes' });
    t(got.value === want, `answer No, choices ${name}: ${want || 'nothing'}`, got);
    await page.close();
  }
  await browser.close();
  t.end();
})();
