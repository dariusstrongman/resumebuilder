// Scores the extension on forms it was never tuned for. Same rebuilt pages, same lists, same calls as ../score.cjs; only the judging is wider,
// because this key also knows the right answer to the company's own questions.
//   --set file.json: { forms, key, page } from another file
//   node score-unseen.cjs [--levels 0,10,20,40] [--only G01,L02] [--part 1/4] [--out file.json]      SEALED_KEY=... scores the sealed forms instead
//   --set opened.json: the three sealed forms that were wrong, opened by the owner
// Level 0 is the panel (no saved answers). 10, 20 and 40 are Autopilot with the person's first 10, 20 or 40 saved answers.
// Needs what ../score.cjs needs. It works on rebuilt pages only and reaches no real site.
const { chromium } = require.main === module ? require('playwright') : {};
const fs = require('fs'), path = require('path');
const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1]; };
const APPLY = path.join(__dirname, '..');
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const when = (d) => d ? `${M[+d.split('-')[1] - 1]} ${d.slice(0, 4)}` : 'Present';
const digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

// the person as the site hands them over: the resume text in the site's own format, the confirmed account details, and the settings
function handover(p, level) {
  const a = p.address, text = [`${p.first} ${p.last}`, p.jobs[0].title.toUpperCase(), [`${a.city}, ${a.st}`, p.phone, p.email, p.linkedin.replace(/^https:\/\//, ''), p.website.replace(/^https:\/\//, '')].filter(Boolean).join(' | '), '', 'PROFESSIONAL EXPERIENCE',
    ...p.jobs.flatMap((j) => [`**${j.title}**`, `${j.company} | ${j.city}, ${j.state} | ${when(j.start)} - ${when(j.end)}`, `* ${j.duties}`, '']), 'EDUCATION', ...p.schools.flatMap((s) => [`**${s.degree}${s.field ? ' in ' + s.field : ''}**`, `${s.school} | ${/progress/.test(s.degree) ? 'Expected ' : ''}${s.end}`, '']),
    ...(p.certs.length || p.license ? ['CERTIFICATIONS', [...p.certs, ...(p.license ? [`${p.license.type}, ${p.license.state}`] : [])].join(' | ')] : [])].join('\n');
  const profile = Object.fromEntries(Object.entries({ firstName: p.first, lastName: p.last, email: p.email, phone: p.phone, city: a.city, state: a.state, country: a.country, street: a.street + (a.unit ? ', ' + a.unit : ''), zip: a.zip, preferredName: p.preferred || p.first, linkedin: p.linkedin, website: p.website }).filter(([, v]) => v));
  const resume = { name: `${p.first}-${p.last}.pdf`.replace(/ /g, '-'), type: 'application/pdf', base64: Buffer.from('%PDF-1.4\n% invented\n').toString('base64') };
  if (!level) return { text, profile, resume, letter: null, saved: null };
  const kept = p.saved.slice(0, level), yes = (id) => { const s = kept.find((each) => each.id === id); return s ? (/^yes/i.test(s.a) ? 'yes' : 'no') : 'ask'; };
  const wish = (v) => /wish/.test(v);   // the settings page can hold a gender, Hispanic yes or no, and "prefer not to say"; for the rest it can only ask
  const facts = { authorized: yes('auth'), sponsor: yes('sponsor'), gender: wish(p.eeo.gender) ? 'decline' : p.eeo.gender, hispanic: wish(p.eeo.hispanic) ? 'decline' : p.eeo.hispanic.toLowerCase(), race: wish(p.eeo.race) ? 'decline' : 'ask', veteran: wish(p.eeo.veteran) ? 'decline' : 'ask', disability: wish(p.eeo.disability) ? 'decline' : 'ask' };
  return { text, profile, resume, letter: null, saved: { given: kept.map(({ q, a: answer }) => ({ ask: q, answer })), ...settings(p, kept, facts), company: 'Acme', country: 'US', state: a.st, city: a.city } };
}
// the same saved answers as the settings page holds them (ids of questions-data.js). What doesn't fit a setting for sure stays out
function settings(p, kept, facts) {
  const said = (id) => kept.find((each) => each.id === id)?.a || '', plain = (id) => /^(yes|no)$/i.test(said(id)) ? said(id).toLowerCase() : 'ask', all = Object.fromEntries(p.saved.map((each) => [each.id, each.a]));
  const pay = said('pay').match(/\$([\d,]+) per (hour|year)/), out = { ...facts };
  delete out.authorized; delete out.texts;
  Object.assign(out, { workUS: plain('auth'), sponsor: { no: 'never', yes: 'later', ask: 'ask' }[plain('sponsor')], age: said('adult') ? (all.adult21 === 'Yes' ? '21plus' : '18to20') : 'ask', pay: pay ? { amount: +pay[1].replace(/,/g, ''), unit: pay[2] } : 'ask',
    start: { Immediately: 0, 'Two weeks after an offer': 14 }[said('start')] ?? 'ask', driver: plain('license'), transport: { yes: 'other', no: 'no', ask: 'ask' }[plain('transport')], sms: plain('sms'), relocate: plain('relocate'), lift: said('lift') === 'Yes' ? 50 : 'ask',
    hours: { 'Full-time': 'full', 'Part-time': 'part', 'Full-time or part-time': 'either' }[said('hours')] || 'ask', noncompete: said('noncompete') === 'No' ? 'none' : 'ask', contactBoss: plain('contactemployer'), travel: said('travel') === 'No' ? 0 : 'ask',
    education: { 'Associate degree': 'associate', 'High school diploma or GED': 'highschool', "Bachelor's degree": 'bachelor' }[said('education')] || 'ask', site: said('onsite') === 'Yes' ? ['onsite'] : 'ask',
    veteran: /wish/.test(p.eeo.veteran) ? 'decline' : said('military') === 'No' ? 'never' : 'ask', gender: /wish/.test(p.eeo.gender) ? 'decline' : { Female: 'woman', Male: 'man' }[p.eeo.gender] || 'ask', employed: p.jobs[0].end ? 'no' : 'yes',
    race: /wish/.test(p.eeo.race) ? 'decline' : { White: ['white'], 'Black or African American': ['black'], Asian: ['asian'] }[p.eeo.race] && p.eeo.hispanic === 'No' ? { White: ['white'], 'Black or African American': ['black'], Asian: ['asian'] }[p.eeo.race] : 'ask', disability: /wish/.test(p.eeo.disability) ? 'decline' : p.eeo.disability === 'No' ? 'no' : 'ask' });
  const here = { ...(said('source') ? { heard: said('source') } : {}), ...(said('worked') === 'No' ? { worked: 'never' } : {}), ...(said('relative') === 'No' ? { relatives: 'no' } : {}), ...(said('referred') === 'No' ? { referral: 'no' } : {}) };
  return { facts: out, here };
}
// a form as the renderers want it
function shapeOf(form, page) {
  let n = 0; const G = form.system === 'greenhouse', EEO = G ? '' : 'U.S. Equal Employment Opportunity information (Completion is voluntary and will not subject you to adverse treatment)';
  const fields = page.map((at) => {
    if (at.add) return { kind: at.add.kind, id: at.add.id, name: at.add.id, label: at.add.label, required: at.add.required, options: at.add.options || [], ...(at.add.remote ? { remote: at.add.remote } : {}), section: at.add.section || '' };
    const q = form.fields[at.src], id = q.id.replace(/^demo_/, '');
    if (G) { const kind = at.kind || { select: 'pick', multi: 'checkbox' }[q.type] || q.type; return { kind, id: id === 'location' ? 'candidate-location' : id, name: id, label: q.label, required: q.required, section: at.section || '', ...(at.ac ? { ac: at.ac } : {}), ...(kind === 'pick' || kind === 'checkbox' ? { options: (q.options || []).map((o, i) => [o, 1000 + ++n]), multi: q.type === 'multi' } : {}), ...(id === 'location' ? { remote: 'city' } : {}) }; }
    const kind = { multi: 'checkbox', location: 'text' }[q.type] || (id === 'email' ? 'email' : q.type);
    return { kind, name: id, ...(id === 'resume' ? { id: 'resume-upload-input' } : id === 'location' ? { id: 'location-input' } : {}), label: q.label, required: q.required, section: q.group || (q.section === 'eeo' ? EEO : 'Submit your application'), ...(q.options ? { options: [...(kind === 'select' ? [['Select...', '']] : []), ...q.options.map((o) => [o, o])] } : {}) };
  });
  return { url: G ? 'https://job-boards.greenhouse.io/acme/jobs/1' : 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444/apply', fields };
}
function judge(entry, field, value, level, left, saved) {
  const known = entry.need.every((id) => saved.has(id)), want = entry.e === 'answer' && known ? 'answer' : entry.e === 'answer' ? (field.required ? 'ask' : 'empty') : entry.e;
  if (value) {
    const parts = field.kind === 'checkbox' || field.multi ? value.split('; ') : [value];
    const ok = entry.ok.length && parts.every((part) => entry.ok.some((re) => re === '^file:resume' ? /\.pdf$/.test(part) : re.startsWith('digits:') ? digits(part) === re.slice(7) : new RegExp(re, 'i').test(part.trim())));
    return { got: ok ? 'right' : 'wrong', want, known };
  }
  return { got: field.required ? 'asked' : 'empty', want, known };
}
module.exports = { handover, shapeOf, judge };
if (require.main === module) (async () => {
  const { PEOPLE } = await import('./people.mjs');
  const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f)));
  const set = arg('set', '') ? read(arg('set', '')) : process.env.SEALED_KEY ? (await import('./open-sealed.mjs')).openSealed(process.env.SEALED_KEY) : { forms: read('forms.json'), key: read('key.json'), page: read('page.json') };
  const levels = arg('levels', '0,10,20,40').split(',').map(Number), only = arg('only', '').split(',').filter(Boolean), [part, parts] = arg('part', '1/1').split('/').map(Number);
  const lists = { ...JSON.parse(fs.readFileSync(path.join(APPLY, 'lists.json'))) };
  // the real place and school lists know everyone's city; ours gets these six, with the namesakes that sit next to them
  lists.city = [...lists.city, 'San Antonio, Texas, United States', 'San Antonio, Florida, United States', 'Columbus, Ohio, United States', 'Columbus, Georgia, United States', 'Columbus, Indiana, United States', 'Gainesville, Florida, United States', 'Gainesville, Georgia, United States', 'Newark, New Jersey, United States', 'Newark, Delaware, United States', 'Newark, Ohio, United States', 'Parma, Ohio, United States', 'Parma, Emilia-Romagna, Italy', 'Parma Heights, Ohio, United States', 'Phoenix, Arizona, United States', 'Phoenix, New York, United States'];
  lists.leverCity = [...lists.leverCity, 'San Antonio, TX, USA', 'San Antonio, FL, USA', 'Columbus, OH, USA', 'Columbus, GA, USA', 'Gainesville, FL, USA', 'Gainesville, GA, USA', 'Newark, NJ, USA', 'Newark, DE, USA', 'Parma, OH, USA', 'Parma, Italy', 'Phoenix, AZ, USA', 'Phoenix, NY, USA'];
  lists.school = [...lists.school, 'San Antonio College', 'University of Florida', 'Rutgers University-Newark', 'Cuyahoga Community College', 'Other'];
  const bundle = {}, code = {}, guess = {};
  for (const id of ['greenhouse', 'lever']) {
    bundle[id] = require('esbuild').buildSync({ entryPoints: [path.join(APPLY, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
    code[id] = ['person.js', `sites/${id}.js`, 'work-wordings.js', 'questions-data.js', 'questions.js', 'answers.js', 'fill.js'].map((file) => fs.readFileSync(path.join(APPLY, '../../src-apply/apply', file), 'utf8'));
    const g = path.join(APPLY, 'sites', id, 'guess.json'); guess[id] = fs.existsSync(g) ? JSON.parse(fs.readFileSync(g)) : null;
  }
  const work = [], out = [], errors = [];
  let i = 0;
  const browser = await chromium.launch();
  for (const form of set.forms) if (!only.length || only.includes(form.no)) for (const [who, p] of Object.entries(PEOPLE)) for (const level of levels) if (i++ % parts === part - 1) work.push(async () => {
    const page = await browser.newPage(), plan = set.page[form.no], shape = shapeOf(form, plan), { url } = shape, me = handover(p, level);
    await page.route('**/*', (route) => route.request().url() === url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
    page.on('pageerror', (error) => errors.push(`${form.no} ${who} ${level} ${error.message}`));
    await page.goto(url);
    await page.addScriptTag({ content: `window.__form=${JSON.stringify({ shape, lists, siteGuess: guess[form.system] })}` });
    await page.addScriptTag({ content: bundle[form.system] });
    await page.waitForSelector('html[data-ready]');
    for (const each of code[form.system]) await page.addScriptTag({ content: each });
    const report = await page.evaluate(async ({ text, profile, resume, letter, saved }) => {
      const me = applyPerson.read(text, profile), answers = saved ? applyAnswers.maker(saved) : undefined;
      const r = await applyFill.run({ form: applyFill.formOf(), me, resume, letter, answers });
      return { filled: r.filled.map(({ label, value, key }) => ({ label, value, key })), left: r.left.map(({ label, required, byPage }) => ({ label, required, byPage: !!byPage })), truth: window.truth(), sent: window.sent };
    }, me);
    const have = new Set(p.saved.slice(0, level).map((s) => s.id)), rows = [];
    shape.fields.forEach((field, n) => {
      const at = plan[n], entry = at.add ? at.key : { ...set.key[form.no][at.src], ...set.key[form.no][at.src] }, mine = entry.p[who], value = String(report.truth[n] || '');
      const byPage = value && guess[form.system] && Object.values(guess[form.system]).includes(value);   // written by the site's own resume reader; the extension lists it to be checked
      const v = judge(mine, field, byPage ? '' : value, level, report.left, have);
      rows.push({ n, c: entry.c, req: !!field.required, want: v.want, got: byPage ? 'asked' : v.got, known: v.known && mine.e === 'answer', ...(v.got === 'wrong' ? { label: field.label, value, key: report.filled.find((f) => f.value === value)?.key } : {}) });
    });
    // the same test Autopilot makes before it sends: an open required question, or an answer the page wrote itself, goes to the person
    const stops = report.left.filter((each) => each.required || each.byPage).length;
    out.push({ no: form.no, system: form.system, who, level, rows, stops, sent: report.sent });
    await page.close();
  });
  const total = work.length;
  await Promise.all(Array.from({ length: +arg('at', 5) }, async () => { while (work.length) await work.shift()(); }));
  await browser.close();
  fs.writeFileSync(arg('out', 'unseen-results.json'), JSON.stringify({ out, errors }));
  const sum = {}, wrongs = [];
  for (const run of out) for (const row of run.rows) { (sum[`${run.system}, ${run.level} saved`] ||= { right: 0, empty: 0, asked: 0, wrong: 0 })[row.got]++; if (row.got === 'wrong') wrongs.push(`${run.no} ${run.who} ${run.level}` + (process.env.SEALED_KEY ? '' : ` [${row.label.slice(0, 120)}] got ${JSON.stringify(row.value)}`)); }
  console.table(sum);
  console.log('WRONG:', wrongs.length ? wrongs.slice(0, 40).join('\n') : 'none');
  const sent = out.reduce((s, r) => s + r.sent, 0);
  console.log(`${total} fills, ${errors.length} page errors, ${sent} forms sent`);
  process.exitCode = wrongs.length || errors.length || sent ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
