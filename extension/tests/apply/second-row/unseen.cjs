// atsfill's own test pages, written by someone else (MIT, not copied here): git clone https://github.com/shbernal/atsfill, then   ATSFILL=that/folder node unseen.cjs
// Prints what our code put on each page for Robin, and what it left. expected holds the right values, written from the pages' questions.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const engine = require('./engine.cjs'), { robin } = require('./people.cjs');
const from = path.join(process.env.ATSFILL, 'tests/pages'), EXE = process.env.CHROME || '/opt/pw-browsers/chromium';
const P = 'https://recruitingbypaycor.com/career/SubmitResume.action?clientId=c1&id=j1&m=t', T = 'https://acme.taleo.net/careersection/ex/jobapply.ftl?job=1', F = 'https://career5.successfactors.eu/career?company=acme&career_ns=job_application&career_job_req_id=1234';
const phone = /^\(?253\)? ?-?555-?0142$|^2535550142$/;
const pages = [
  ['paycor', 'apply.html', P, { firstName: 'Robin', lastName: 'Vale', email: 'robin.vale@example.com', mobile: phone, gnewton_section_50_question_70_answer_email: 'robin.vale@example.com', gnewton_section_60_question_10_answer: 'Fern Movers' }],
  ['paycor', 'questions.html', P, {}], ['paycor', 'eeo.html', P, {}],
  ['taleo', 'apply.html', T, { HomePhone: phone, 'ResidenceLocation-0': 'United States', CurrentEmployer: 'on', 'BeginDate.year': '2021' }],   // its state list has no Washington, its months stop at February, "Legal First Name" is the person's
  ['successfactors', 'apply.html', F, { cellPhone: phone, '104:_input': 'United States', employer: 'Fern Movers' }]
];
(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--no-proxy-server'] });
  let right = 0, wrong = 0, empty = 0;
  for (const [id, file, url, expected] of pages) {
    const page = await browser.newPage(); let sent = 0;
    await page.route('**/*', (route) => { const now = route.request(); if (/resume-fields/.test(now.url())) return route.fulfill({ contentType: 'application/json', body: '{"originalFileName":"Robin-Vale.pdf","fields":[{"id":"firstName","value":"Rob"}]}' }); if (now.method() !== 'GET' || now.url() !== url) { sent++; return route.abort(); } return route.fulfill({ contentType: 'text/html; charset=utf-8', body: fs.readFileSync(path.join(from, id, file), 'utf8') }); });
    await page.goto(url);
    const read = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('input:not([type=hidden]):not([type=button]),select,textarea')].map((el, i) => [`${el.name && el.type !== 'radio' ? el.name : el.id || el.name + el.value}`, /radio|checkbox/.test(el.type) ? (el.checked ? 'on' : '') : el.type === 'file' ? el.files[0]?.name || '' : el.tagName === 'SELECT' ? (/^-?\d*$/.test(el.value) && +el.value < 0 || !el.value ? '' : el.selectedOptions[0].textContent) : el.value]).filter(([, value]) => value && value !== 'mm/dd/yyyy')));
    const before = await read();
    for (const each of ['person.js', `sites/${id}.js`, 'fill.js', 'answers.js'].map(engine.read)) await page.addScriptTag({ content: each });
    const report = await page.evaluate(async (who) => { const out = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(who.text, who.profile), resume: who.resume, letter: who.letter, answers: who.given.map(({ ask, answer }) => ({ question: ask, answer })) }); return { filled: out.filled.map((each) => `${each.label} = ${each.value}`), left: out.left.map((each) => each.label + (each.byPage ? ' (page)' : '')) }; }, robin);
    const after = await read(), ours = Object.entries(after).filter(([name, value]) => before[name] !== value && !/\.pdf$/.test(value)), missing = Object.keys(expected).filter((end) => !ours.some(([name]) => name.endsWith(end)));
    for (const [name, value] of ours) { const want = Object.entries(expected).find(([end]) => name.endsWith(end))?.[1]; if (want && (want.test ? want.test(value) : want === value)) right++; else { wrong++; console.log('  WRONG', name, '=', value); } }
    empty += missing.length;
    console.log(id, file, `sent ${sent}`, missing.length ? 'missing: ' + missing : '', '\n   filled:', report.filled.join(' | '), '\n   left:', report.left.join(' | '));
    if (sent) wrong++;
    await page.close();
  }
  await browser.close();
  console.log(`unseen pages: ${right} right, ${empty} empty, ${wrong} wrong`); process.exitCode = wrong ? 1 : 0;
})();
