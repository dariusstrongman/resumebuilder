// Scores the extension on the second unseen set. The page, the calls and the send test are the ones of ../unseen/score-unseen.cjs;
// here one person applies to each form, and key.json names every answer that is fine.
//   node score-unseen2.cjs [--levels 0,40] [--only V001,V002] [--part 1/4] [--out file.json] [--h1b no|ask|yes]     SEALED_KEY=... scores the sealed half instead
//   node score-unseen2.cjs --survey [--everyone] ...      reads what would still be asked, for ../unseen/minutes.cjs count
// Level 0: no saved answers, the panel. Level 40: Autopilot with the 40 saved answers and the settings that follow from them.
// It works on rebuilt pages only and reaches no real site.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1]; };
const APPLY = path.join(__dirname, '..'), { handover } = require('../unseen/score-unseen.cjs'), here = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f)));
const PEOPLE = here('people.json'), SAVED = here('saved.json');
const STATE = { TX: 'Texas', OH: 'Ohio', CO: 'Colorado', AZ: 'Arizona', CA: 'California', TN: 'Tennessee', WI: 'Wisconsin' };

// the settings page, filled in by someone whose saved answers and sheet are these. What the 40 answers don't settle stays "ask"
const COMMON = { sms: 'yes', noncompete: 'none', background: 'yes', drugtest: 'yes', crime: 'none', driver: 'yes', transport: 'other', relocate: 'no', age: '21plus', veteran: 'never', disability: 'no', stand: 'yes', lift: 50, sponsor: 'never', workUS: 'yes', anyEmployer: 'any' };
const lang = (...list) => list.map((each) => { const [name, level] = each.split(':'); return { name, level }; }), year = (amount) => ({ amount, unit: 'year' });
const SETTINGS = {
  anand: { ...COMMON, workUS: 'yes', anyEmployer: 'one', sponsor: 'now', status: 'other', gender: 'man', race: ['asian'], disability: 'decline', pay: year(68000), start: 30, education: 'master', languages: lang('English:fluent', 'Tamil:native'), certs: [], shifts: ['days', 'overtime'], contactBoss: 'no', travel: 10, lift: 'ask', stand: 'ask', employed: 'yes' },
  mei: { ...COMMON, sponsor: 'later', status: 'other', gender: 'woman', pronouns: 'she', race: ['asian'], relocate: 'yes', pay: year(52000), start: 14, education: 'bachelor', languages: lang('English:fluent', 'Mandarin:native', 'Swedish:basic'), certs: [], shifts: ['days', 'evenings', 'nights', 'overtime'], contactBoss: 'yes', travel: 25, employed: 'yes' },
  rogelio: { ...COMMON, status: 'resident', gender: 'man', race: ['hispanic'], sms: 'no', pay: year(78000), start: 14, education: 'highschool', languages: lang('English:fluent', 'Spanish:native'), certs: [{ id: 'osha10' }], shifts: ['days', 'evenings', 'nights', 'weekends', 'overtime'], contactBoss: 'no', travel: 50, employed: 'yes' },
  colleen: { ...COMMON, status: 'citizen', gender: 'woman', pronouns: 'she', race: ['white'], veteran: 'other', disability: 'yes', pay: year(64000), start: 0, education: 'associate', languages: lang('English:native'), certs: [{ id: 'servsafe' }], shifts: ['days', 'evenings', 'nights', 'weekends', 'overtime'], contactBoss: 'yes', travel: 10, lift: 'ask', employed: 'no' },
  thandiwe: { ...COMMON, status: 'citizen', gender: 'woman', pronouns: 'she', race: ['black'], pay: year(88000), start: 0, education: 'bachelor', languages: lang('English:fluent', 'isiZulu:native'), certs: [{ id: 'rn', state: 'IL' }, { id: 'bls' }, { id: 'acls' }], shifts: ['days', 'nights', 'overtime'], contactBoss: 'yes', travel: 25, employed: 'no' },
  yusuf: { ...COMMON, status: 'refugee', gender: 'man', pronouns: 'he', race: 'decline', pay: year(50000), start: 14, education: 'bachelor', languages: lang('English:fluent', 'Dari:native', 'Pashto:fluent'), certs: [{ id: 'forklift' }], shifts: ['days', 'overtime'], contactBoss: 'yes', travel: 0, employed: 'yes' },
  darnell: { ...COMMON, status: 'citizen', gender: 'man', race: ['black'], crime: 'has', background: 'ask', pay: year(44000), start: 0, education: 'highschool', languages: lang('English:native'), certs: [], shifts: ['evenings', 'nights', 'weekends', 'overtime'], contactBoss: 'yes', travel: 0, employed: 'no' },
  katya: { ...COMMON, status: 'citizen', gender: 'woman', pronouns: 'she', race: ['white'], age: '18to20', pay: year(41000), start: 14, education: 'highschool', languages: lang('English:native', 'Polish:fluent'), certs: [{ id: 'cna', state: 'WI' }, { id: 'cpr' }], shifts: ['days', 'evenings'], contactBoss: 'no', travel: 0, employed: 'yes' }
};
function packet(who, form, level) {
  const p = PEOPLE[who], fill = (text) => text.replace(/\{\{FORMER\}\}/g, form.employer), end = (d) => d || '';
  const old = { first: p.first, last: p.last, preferred: p.preferred, email: p.email, phone: p.phone, linkedin: p.linkedin, website: p.website, address: { street: p.street, unit: '', city: p.city, state: STATE[p.state], st: p.state, zip: p.zip, country: 'United States' }, eeo: {}, saved: [], license: null, certs: p.certs,
    jobs: p.jobs.map((j) => ({ title: j.title, company: fill(j.company), city: j.city.split(', ')[0], state: j.city.split(', ')[1], start: j.start, end: end(j.end), duties: j.text })), schools: p.schools.map((s) => ({ school: s.school, degree: s.degree, field: s.field, end: s.end })) };
  const me = handover(old, 0);
  if (!level) return me;
  const given = SAVED[who].slice(0, level).map(([ask, answer]) => ({ ask, answer })), heard = given.find((each) => /^How did you hear/.test(each.ask))?.answer;
  const country = form.country === 'US' ? 'US' : '';   // as worker.js does: any other country is left blank
  return { ...me, saved: { given, facts: SETTINGS[who], here: { heard, worked: who === 'yusuf' ? 'before' : 'never', relatives: 'no' }, company: form.employer, country, state: p.state, city: p.city } };
}

const TOP = 'Submit your application', EEO = 'U.S. Equal Employment Opportunity information (Completion is voluntary and will not subject you to adverse treatment)';
function shapeOf(form) {
  const fields = [], done = new Set();
  for (const b of form.base) {
    const kind = b.tag === 'select' ? 'select' : b.tag === 'textarea' ? 'textarea' : /^(radio|checkbox|file|email)$/.test(b.type) ? b.type : 'text', name = b.name;
    if (/radio|checkbox/.test(kind)) {
      if (done.has(name + kind)) continue;
      done.add(name + kind);
      const all = form.base.filter((x) => x.name === name && x.type === b.type);
      const label = name === 'pronouns' ? 'Pronouns' : /^eeo\[race/.test(name) ? 'Race' : '', own = /^consent/.test(name);
      fields.push({ kind, name, label, required: b.required, section: /^eeo/.test(name) ? EEO : TOP, std: name, options: own ? [[/store/.test(name) ? `${form.employer} has my consent to retain my data for the purpose of considering me for employment and for up to 4 years thereafter. I understand I may withdraw my consent at any time.` : `${form.employer} has my consent to contact me about future job opportunities.`, '1']] : all.map((x) => [x.value, x.value]) });
      if (name === 'pronouns') fields.push({ kind: 'checkbox', name: '', id: 'customPronounsOption', label: 'Pronouns', required: false, section: TOP, options: [['Custom', 'Custom']], std: '' });
      continue;
    }
    const label = { name: 'Full name', email: 'Email', phone: 'Phone', resume: 'Resume/CV', location: 'Current location', org: 'Current company', pronouns: 'Pronouns', comments: 'Additional information', 'eeo[gender]': 'Gender', 'eeo[race]': 'Race', 'eeo[veteran]': 'Veteran status', 'eeo[disability]': 'Disability status', 'eeo[disabilitySignature]': 'Name', 'eeo[disabilitySignatureDate]': 'Date' }[name] || (/^urls/.test(name) ? name.slice(5, -1) + ' URL' : b.label.replace(/\s*\u2731.*$/, ''));
    fields.push({ kind, name, ...(name === 'resume' ? { id: 'resume-upload-input' } : name === 'location' ? { id: 'location-input' } : name === 'pronouns' ? { id: 'customPronounsTextField' } : {}), label, required: b.required || /\u2731/.test(b.label) && !/^(eeo|consent)/.test(name) && b.label.length < 60, section: /^eeo/.test(name) ? EEO : /^urls/.test(name) ? 'Links' : TOP, std: name,
      ...(kind === 'select' ? { options: b.options.map((o) => [o, /^Select ?\.\.\./.test(o) ? '' : o]) } : {}) });
  }
  let q = 0;
  form.cards.forEach((card, c) => card.fields.forEach((f, i) => {
    const kind = { 'multiple-choice': 'radio', dropdown: 'select', 'multiple-select': 'checkbox', textarea: 'textarea', 'file-upload': 'file' }[f.type] || 'text';
    const id = `cards[${String(c).padStart(8, '0')}-1111-4222-8333-444444444444][field${i}]`;
    fields.push({ kind, name: id, ...(kind === 'file' ? { id: `card-${c}-${i}` } : {}), label: f.text, required: f.required, section: card.name || ' ', q: q++, ...(kind === 'select' ? { options: [['Select...', ''], ...f.options.map((o) => [o, o])] } : /radio|checkbox/.test(kind) ? { options: f.options.map((o) => [o, o]) } : {}) });
  }));
  // the real page shows the equal-opportunity part after the company's questions
  const last = (f) => /^(eeo|consent)/.test(f.std || ''), fields2 = [...fields.filter((f) => !last(f)), ...fields.filter(last)];
  return { url: 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444/apply', fields: fields2 };
}

const flat = (text) => String(text).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
// 'right', 'wrong', or 'read' when only a reader can tell
function judge(field, value, key, p, form) {
  const line = (id) => ({ citystate: `${p.city} ${p.state}`, citystatezip: `${p.city} ${p.state} ${p.zip}`, addr: `${p.street} ${p.city} ${p.state} ${p.zip}` }[id] ?? p[id]);
  for (const k of key) {
    if (k === 'resume' && /\.pdf$/.test(value)) return 'right';
    if (k.pick && value === (field.options || []).map(([o]) => o).filter((o) => k.pick.includes(o)).join('; ')) return 'right';
    if (k.words || k.person) {
      const want = String(k.words ?? line(k.person)).replace(/\{\{FORMER\}\}/g, form.employer);
      if (k.person === 'phone' || /^\(\d{3}\) \d{3}/.test(want) ? digits(want) === digits(value) : flat(want) === flat(value)) return 'right';
    }
  }
  if (!key.some((k) => k.words || k.person)) return 'wrong';
  return field.options ? (key.some((k) => k.words && flat(value).startsWith(flat(k.words))) ? 'right' : 'wrong') : 'read';
}
module.exports = { shapeOf, packet, PEOPLE };
if (require.main === module) (async () => {
  const survey = process.argv.includes('--survey'), everyone = process.argv.includes('--everyone');
  const set = process.env.SEALED_KEY ? (await import('./open-sealed.mjs')).openSealed(process.env.SEALED_KEY) : { forms: here('forms.json'), key: here('key.json'), base: here('key-standard-boxes.json') };
  const levels = survey ? [40] : arg('levels', '0,40').split(',').map(Number), only = arg('only', '').split(',').filter(Boolean), [part, parts] = arg('part', '1/1').split('/').map(Number);
  const lists = JSON.parse(fs.readFileSync(path.join(APPLY, 'lists.json')));
  lists.leverCity = [...lists.leverCity, 'Columbus, OH, USA', 'Columbus, GA, USA', 'Columbus, IN, USA', 'Houston, TX, USA', 'Houston, MS, USA', 'Denver, CO, USA', 'Denver, NC, USA', 'Phoenix, AZ, USA', 'Phoenix, NY, USA', 'Sacramento, CA, USA', 'Sacramento, KY, USA', 'West Sacramento, CA, USA', 'Memphis, TN, USA', 'Memphis, MO, USA', 'Milwaukee, WI, USA', 'Milwaukee, NC, USA', 'West Milwaukee, WI, USA'];
  const guess = JSON.parse(fs.readFileSync(path.join(APPLY, 'sites/lever/guess.json')));
  const bundle = require('esbuild').buildSync({ entryPoints: [path.join(APPLY, 'sites/lever/render.jsx')], bundle: true, write: false, jsx: 'automatic', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const SRC = process.env.APPLY_SRC || path.join(APPLY, '../../src-apply/apply'), code = ['person.js', 'sites/lever.js', 'work-wordings.js', 'questions-data.js', 'questions.js', 'answers.js', 'fill.js'].map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'));
  const jobs = set.forms.filter((form) => !only.length || only.includes(form.id)).flatMap((form) => (everyone ? Object.keys(PEOPLE) : [form.person]).flatMap((who) => levels.map((level) => ({ form, who, level })))).filter((_, i) => i % parts === part - 1), total = jobs.length;
  const out = [], errors = [], browser = await chromium.launch();
  const one = async ({ form, who, level }) => {
    const page = await browser.newPage(), shape = shapeOf(form);
    await page.route('**/*', (route) => route.request().url() === shape.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
    page.on('pageerror', (error) => errors.push(`${form.id} ${who} ${level} ${error.message}`));
    await page.goto(shape.url);
    await page.addScriptTag({ content: `window.__form=${JSON.stringify({ shape, lists, siteGuess: survey ? null : guess })}` });
    await page.addScriptTag({ content: bundle });
    await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 10000 }).catch(async () => { throw new Error(`${form.id} did not render: ${errors.slice(-1)}`); });
    for (const each of code) await page.addScriptTag({ content: each });
    const got = await page.evaluate(async ({ me: { text, profile, resume, letter, saved }, survey }) => {
      const me = applyPerson.read(text, profile), answers = saved ? applyAnswers.maker(saved) : undefined, form = applyFill.formOf();
      if (survey) return applyFill.survey({ form, me, answers, letter: false });
      const r = await applyFill.run({ form, me, resume, letter, answers });
      return { filled: r.filled.map(({ label, value, key }) => ({ label, value, key })), left: r.left.map(({ label, required, byPage, why }) => ({ label, required, byPage: !!byPage, why })), truth: window.truth(), sent: window.sent };
    }, { me: packet(who, form, level), survey });
    await page.close();
    if (survey) return out.push({ no: form.id, system: 'lever', who, fits: who === form.person, asks: got.asks, stops: got.stops });
    const rows = shape.fields.map((field, n) => {
      const value = String(got.truth[n] || ''), key = field.std === '' ? ['empty'] : field.std ? set.base[form.id][field.std] : set.key[form.id][field.q], byPage = value && Object.values(guess).includes(value);
      const known = !key.includes('ask') && !key.includes('empty') && !key.includes('agree');
      const res = byPage ? 'asked' : value ? judge(field, value, key, PEOPLE[who], form) : field.required ? 'asked' : 'empty';
      return { n, q: field.q, std: field.std, req: !!field.required, got: res, known, ...(byPage ? { byPage } : {}), ...(value && !byPage && (res !== 'right') ? { label: field.label, value, key } : {}) };
    });
    out.push({ no: form.id, who, level, rows, open: got.left.filter((each) => each.required || each.byPage).length, need: got.left.filter((each) => each.required).length, stops: got.left.filter((each) => each.required || each.byPage).map((each) => each.label), sent: got.sent });
  };
  await Promise.all(Array.from({ length: +arg('at', 5) }, async () => { while (jobs.length) await one(jobs.shift()); }));
  await browser.close();
  fs.writeFileSync(arg('out', 'unseen2-results.json'), JSON.stringify(survey ? out : { out, errors }));
  console.log(`${total} ${survey ? 'read' : 'fills'}, ${errors.length} page errors, ${out.reduce((s, r) => s + (r.sent || 0), 0)} forms sent`); if (errors.length) console.log(errors.slice(0, 5));
})().catch((error) => { console.error(error); process.exit(1); });
