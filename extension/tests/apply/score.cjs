// Fills every rebuilt form for every invented person and compares with the answer key, which was written by someone who never saw the code.
//   node score.cjs [first|second] [--list]      RIGHT, EMPTY and WRONG per form. Any WRONG, or any send, fails.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const here = (file) => path.join(__dirname, file);
const shapes = JSON.parse(fs.readFileSync(here('shapes.json'))), key = JSON.parse(fs.readFileSync(here('key.json'))), people = require('./people.cjs'), lists = JSON.parse(fs.readFileSync(here('lists.json')));
const only = process.argv.slice(2).filter((arg) => !arg.startsWith('--')), LIST = process.argv.includes('--list');
const code = ['person.js', 'fill.js'].map((file) => fs.readFileSync(path.join(__dirname, '../../src-apply/apply', file), 'utf8'));
const same = (a, b) => a.toLowerCase().replace(/\s+/g, ' ').trim() === b.toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
(async () => {
  const bundle = fs.readFileSync(process.env.BUNDLE || here('client.bundle.js'), 'utf8');
  const browser = await chromium.launch();
  const total = {}, rows = [], wrongs = [], misses = {};
  let sent = 0;
  const work = [];
  for (const [name, shape] of Object.entries(shapes)) {
    if (only.length && !only.includes(shape.from) && !only.includes(name) && !only.includes(shape.site)) continue;
    const row = { name, site: shape.site, from: shape.from, fields: shape.fields.length, right: 0, empty: 0, wrong: 0, left: 0 };
    rows.push(row);
    for (const [who, person] of Object.entries(people)) work.push(async () => {
      const page = await browser.newPage();
      const siteGuess = shape.site === 'lever' ? { name: person.text.split('\n')[0], phone: '000-000-0000', org: 'Guess Inc', email: 'guess@example.com', 'urls[LinkedIn]': 'linkedin.com/in/guess' } : null;
      const url = shape.site === 'lever' ? 'https://jobs.lever.co/acme/1/apply' : 'https://job-boards.greenhouse.io/acme/jobs/1';
      await page.route('**/*', (route) => route.request().url() === url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
      page.on('pageerror', (error) => { wrongs.push(`${name} ${who} page error ${error.message}`); });
      await page.goto(url);
      await page.addScriptTag({ content: `window.__form=${JSON.stringify({ shape, lists, siteGuess })}` });
      await page.addScriptTag({ content: bundle });
      await page.waitForSelector('html[data-ready]');
      for (const each of code) await page.addScriptTag({ content: each });
      const report = await page.evaluate(async ({ text, profile, resume, letter }) => {
        const me = applyPerson.read(text, profile);
        const out = await applyFill.run({ form: applyFill.formOf(), me, resume, letter });
        return { filled: out.filled.map(({ label, value }) => ({ label, value })), left: out.left.map(({ label, why }) => ({ label, why })), truth: window.truth(), sent: window.sent };
      }, person);
      sent += report.sent;
      shape.fields.forEach((field, i) => {
        const kind = key[name][i], value = report.truth[i], want = kind === 'leave' ? null : person.right[kind];
        if (!['leave', 'resumeFile', 'schoolEndMonth'].includes(kind) && !(kind in people.robin.right) && !(kind in people.ana.right)) throw new Error(`key ${name} ${i}: ${kind}`);
        if (value && /Guess Inc|guess/i.test(value)) { row.site_wrote = (row.site_wrote || 0) + 1; return; }   // written by the site's own reader, listed for the person to check
        if (!value) { if (want) { row.empty++; misses[`${kind}: ${field.label}`] = (misses[`${kind}: ${field.label}`] || 0) + 1; } else row.left++; return; }
        const ok = want && (kind === 'phone' ? want.some((each) => digits(each) === digits(value)) : want.some((each) => same(each, value))) || (kind === 'city' && field.kind === 'pick' && person.right.cityState.some((each) => same(each, value)));   // a list of places holds the full name
        if (ok) row.right++; else { row.wrong++; wrongs.push(`${name} ${who} [${field.label}] (${kind}) got ${JSON.stringify(value)}`); }
      });
      if (LIST && who === 'robin') console.log(JSON.stringify(report, null, 1));
      await page.close();
    });
  }
  await Promise.all(Array.from({ length: 6 }, async () => { while (work.length) await work.shift()(); }));
  for (const row of rows) {
    const sum = total[row.site + ' ' + row.from] ||= { forms: 0, right: 0, empty: 0, wrong: 0, left: 0 };
    sum.forms++; for (const part of ['right', 'empty', 'wrong', 'left']) sum[part] += row[part];
  }
  await browser.close();
  console.table(rows); console.table(total);
  console.log('left empty though the answer was known:', JSON.stringify(misses, null, 1));
  console.log('WRONG:', wrongs.length ? wrongs.join('\n') : 'none'); console.log('forms sent:', sent);
  const wrong = rows.reduce((sum, row) => sum + row.wrong, 0);
  console.log(`score: ${rows.reduce((sum, row) => sum + row.right, 0)} passed, ${wrong + wrongs.filter((line) => /page error/.test(line)).length + sent} failed`);
  process.exitCode = wrong || sent || wrongs.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
