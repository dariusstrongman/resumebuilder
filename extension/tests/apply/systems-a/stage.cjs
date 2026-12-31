// One practice application as a page: the rebuilt markup of sites/<id>/render.jsx, driven the way the whole application goes. Its pages follow each other
// without a new load (Paylocity's "Step 2 of 4"), an open required question keeps the page where it is, a Send goes to the invented company, and what comes
// back is a thank-you page, an error or nothing. Runs in score.cjs and in apply-runner/test/systems-a.test.mjs. Nothing leaves the browser.
const fs = require('fs'), path = require('path');
const sites = path.join(__dirname, '../sites'), read = (...at) => JSON.parse(fs.readFileSync(path.join(sites, ...at)));
const bundles = {};
const bundle = (id) => bundles[id] ||= require('esbuild').buildSync({ entryPoints: [path.join(sites, id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const STATES = 'AZ Arizona,CO Colorado,DC District of Columbia,FL Florida,GA Georgia,IL Illinois,KS Kansas,MI Michigan,NC North Carolina,NM New Mexico,NY New York,OH Ohio,OR Oregon,PA Pennsylvania,TX Texas,VA Virginia,WA Washington,WV West Virginia'.split(',').map((each) => ({ value: each.slice(0, 2), label: each.slice(3) }));
const monthOf = (when) => { const [year, month] = String(when || '').split('-'); return year ? `${month || '12'}/${year}` : ''; };   // no month written: their reader takes the last one
// what the page's own reader makes of the file: the jobs in the other order, a month that is not there made up, an old phone number
function parsed(id, person) {
  const jobs = [...person.jobs].reverse();
  if (id === 'paylocity') return Object.fromEntries([['info.firstName', 'Resume'], ['info.cellPhone', '000-555-0100'], ...jobs.slice(0, 2).flatMap((one, n) => [[`workHistory.companyName.${n}`, one.company], [`workHistory.position.${n}`, one.title], [`txt-workHistory-startDate-${n}`, monthOf(one.start)], [`txt-workHistory-endDate-${n}`, monthOf(one.end) || '12/2026']])].filter(([, value]) => value));
  return { first: 'Resume', last: person.last || 'Name', phone: '000-555-0100', city: 'Springfield', jobs: jobs.map((one) => ({ title: one.title, company: one.company, start: monthOf(one.start), end: monthOf(one.end), duties: one.duties })), schools: person.schools.map((one) => ({ school: one.name, degree: { highschool: 'High School', associate: "Associate's Degree", bachelor: "Bachelor's Degree", master: "Master's Degree" }[one.kind] })) };
}
const steps = (id, form, person) => id === 'paylocity'
  ? form.steps.map((fields, i, all) => ({ fields, page: all.length > 1 ? `${i + 1} of ${all.length}` : '', hostile: i && form.hostile?.slow ? { lists: form.hostile.lists } : form.hostile, ...(form.reader && !i ? { parsed: parsed(id, person) } : {}) }))
  : [{ apply: form.apply, resumeRequired: form.resumeRequired, questions: form.questions, id: form.name }];

function client() {   // runs in the page, before everything else
  const job = window.practice, root = () => document.getElementById('root'), pay = job.id === 'paylocity';
  let at = 0, all = {}, sending = false;
  window.pressed = { next: 0, send: 0 };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const plain = (text) => text.replace(/\s*\((required|optional)\)$/, '');
  // [id, question, value, does it need an answer] of the page showing now
  window.holds = () => { const now = window.truth(); return pay ? job.steps[at].fields.map((field, i) => [field.id || field.name, plain(field.label), now[i], field.required]) : Object.entries(now).map(([id, value]) => [id, id, value, (window.needed?.() || []).some((each) => each.id === id)]); };
  window.stepAt = () => at;
  const error = (text) => { document.querySelectorAll('.form-error').forEach((each) => each.remove()); const p = document.createElement('div'); p.className = 'form-error'; if (!pay) p.setAttribute('role', 'alert'); p.textContent = text; (document.querySelector('form') || document.getElementById('app')).append(p); };
  const open = () => window.holds().filter(([, , value, need]) => need && !value).map(([, ask]) => ask);
  const law = () => { for (const field of pay ? job.steps[at].fields : []) if (field.legal) document.getElementById(field.id)?.parentElement.insertAdjacentHTML('beforebegin', `<div class="acknowledgement-text">${field.legal}</div>`); };
  window.show = async (n) => {
    at = n; delete document.documentElement.dataset.ready;
    const fresh = document.createElement('div'); fresh.id = 'root'; root().replaceWith(fresh);
    window.__form = { shape: job.steps[n], lists: {}, siteGuess: null, common: job.common, parsed: job.parsed, account: job.account, hostile: job.hostile || {}, STATES: job.STATES };
    const script = document.createElement('script'); script.textContent = job.code; document.body.append(script); script.remove();
    for (let i = 0; i < 200 && !document.documentElement.dataset.ready; i++) await wait(50);
    await wait(30); law();
  };
  const post = (what, more) => fetch(`/practice/${job.id}/${job.number}/${what}`, { method: 'POST', body: JSON.stringify(more) }).then((reply) => reply.json(), () => ({}));
  const keep = () => { for (const [id, ask, value] of window.holds()) if (value) all[id] = [ask, value]; };
  async function next() {
    window.pressed.next++;
    const left = open(); if (left.length) return error('Please complete this required field: ' + left[0]);
    if (job.refuse === at) return error('Please enter a valid value.');
    keep(); await wait(job.between || 150); await window.show(at + 1);
  }
  async function send() {
    window.pressed.send++;
    const left = open(); if (left.length) return error('Please complete this required field: ' + left[0]);
    if (sending) return; sending = true; keep();
    const said = await post('send', all), after = said.after ?? job.after ?? 'thanks';
    if (said.wait) await wait(said.wait);
    sending = false;
    if (after === 'silent') return;
    if (after === 'error') return error(pay ? 'We were unable to submit your application. Please try again.' : "Couldn't Submit Application. Please Try Again");
    if (after === 'invalid') return error('Please enter a valid phone number.');
    location.href = (pay ? '/Recruiting/Jobs/Success/' + (after === 'other-job' ? '7999999' : job.number) : '/submission-confirmation?jobId=' + job.number) + '#' + after;
  }
  document.addEventListener('click', (event) => { const button = event.target.closest?.('[data-automation-id="btnNext"],[data-automation-id="btnSubmit"]'); if (button) (button.dataset.automationId === 'btnNext' ? next : send)(); });
  document.addEventListener('submit', () => { if (!pay) setTimeout(send, 0); });
  window.gate = () => { root().innerHTML = job.gate === 'password' ? '<form><h2>Apply Now</h2><label for="ge">Email</label><input id="ge" type="email" required><label for="gp">Password</label><input id="gp" type="password"><button type="submit">Continue to Apply</button></form>' : '<h2>Check Your Email</h2><p>A login link was sent to you. Open it to go on.</p>'; };
  if (pay) { const all = document.createElement('script'); all.type = 'text/plain'; all.textContent = 'window.pageData = ' + JSON.stringify({ screener: { questions: job.steps.flatMap((step) => step.fields).filter((field) => /^(multiQ|screener)/.test(field.id)).map((field, n) => ({ screenerQuestionId: 500 + n, screenerId: 1, title: field.label, data: '<data></data>', isRequired: field.required })) } }); document.body.prepend(all); }
  window.begin = () => job.gate ? window.gate() : window.show(0);
  window.begin();
}
const css = 'body{font:16px/24px Arial,sans-serif;max-width:760px;margin:20px auto;color:#1b2333;background:#fff}label{display:block;margin-top:12px}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}.input-select-input-single-value,.rw-dropdownlist{border:1px solid #c7cedb;padding:8px;min-height:20px}.form-error{color:#b00020}';
const doc = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body}</body></html>`;
const safe = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const page = (id, form, person, more = {}) => doc('Practice form', `<div id="root"></div><script>window.practice=${safe({ id, number: form.number, after: form.after, between: form.between, gate: form.gate, steps: steps(id, form, person), code: bundle(id), hostile: id === 'apploi' ? form.hostile : undefined, STATES, ...(id === 'apploi' ? { common: read('apploi', 'common.json'), parsed: form.reader ? parsed(id, person) : null, account: { email: person.right.email[0], first: person.first, last: person.last } } : {}), ...more })};(${String(client).replace(/<\/script/g, '<\\/script')})()</script>`);

// what may stand on the page after a Send. The first words are the ones known from before; the rest is what makes them hard to read
const YES = { paylocity: '<h1>Your application has been received!</h1><p>Thank you for applying. If we feel your experience is a fit for the position, we will contact you shortly.</p>', apploi: '<h2>Application Submitted for Practice Job</h2><p>Thanks for applying! The hiring team will review your application.</p>' };
const AFTER = {
  thanks: (id) => YES[id],
  'thanks-sign-in': (id) => `<header><a href="#">Jobs</a> <a href="#">Sign in</a></header>${YES[id]}<p>Have an account? Sign in to view your applications.</p><a href="#">Sign In</a>`,
  'thanks-sign-in-form': (id) => `${YES[id]}<h3>Sign in</h3><form><label>Email<input type="email"></label><label>Password<input type="password"></label><button>Sign in</button></form>`,
  'only-sign-in': () => '<h1>Sign in</h1><p>Sign in to continue your application.</p><form><label>Email<input type="email"></label><label>Password<input type="password"></label><button>Sign in</button></form>',
  empty: () => '<h1>Careers</h1><p>See our open jobs.</p>',
  already: (id) => id === 'apploi' ? '<h2>Already Applied</h2><p>You have already submitted an application for <b>Practice Job</b>.</p>' : '<h1>You have already applied for this position.</h1>',
  draft: () => '<h1>Thank you</h1><p>Your application was saved as a draft. It has not been submitted.</p>',
  bare: (id) => id === 'apploi' ? '<h2>Application Submitted</h2><p>Thanks for applying!</p>' : '<h1>Thank you for applying</h1>',
  'other-job': (id) => YES[id]
};
// the page after a Send carries its kind behind the "#", which no server ever sees. So the page writes itself
const receipt = (id) => doc('Practice', `<main id="m"></main><script>document.getElementById('m').innerHTML = (${safe(Object.fromEntries(Object.entries(AFTER).map(([name, make]) => [name, make(id)])))})[location.hash.slice(1) || 'thanks'] || ''; history.replaceState(null, '', location.pathname);</script>`);
module.exports = { page, receipt, parsed, AFTER };
