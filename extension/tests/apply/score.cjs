// Fills every rebuilt form for every invented person and compares with the answer key, which was written by someone who never saw the code.
//   node score.cjs greenhouse [first|second|form-name] [--list]      RIGHT, EMPTY and WRONG per form. Any WRONG, or any send, fails.
// Needs: npm i playwright esbuild react@18 react-dom@18 react-select@5, and npx playwright install chromium
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const id = process.argv[2];
const here = (file) => path.join(__dirname, 'sites', id, file);
const read = (file, or) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : or;
const shapes = read(here('shapes.json')), key = read(here('key.json')), people = require('./people.cjs');
const lists = { ...read(path.join(__dirname, 'lists.json')), ...read(here('lists.json'), {}) }, siteGuess = read(here('guess.json'), null);
const only = process.argv.slice(3).filter((arg) => !arg.startsWith('--')), LIST = process.argv.includes('--list');
const code = ['person.js', `sites/${id}.js`, 'fill.js'].map((file) => fs.readFileSync(path.join(__dirname, '../../src-apply/apply', file), 'utf8'));
const same = (a, b) => a.toLowerCase().replace(/\s+/g, ' ').trim() === b.toLowerCase().replace(/\s+/g, ' ').trim();
const digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
(async () => {
  const bundle = require('esbuild').buildSync({ entryPoints: [here('render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch();
  const total = {}, rows = [], wrongs = [], misses = {};
  let sent = 0;
  const work = [];
  for (const [name, shape] of Object.entries(shapes)) {
    if (only.length && !only.includes(shape.from) && !only.includes(name)) continue;
    const row = { name, site: id, from: shape.from, fields: shape.fields.length, right: 0, empty: 0, wrong: 0, left: 0 };
    rows.push(row);
    for (const [who, person] of Object.entries(people)) work.push(async () => {
      const page = await browser.newPage();
      const { url } = shape;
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
        if (value && siteGuess && Object.values(siteGuess).includes(value)) { row.site_wrote = (row.site_wrote || 0) + 1; return; }   // written by the site's own reader, listed for the person to check
        if (!value) { if (want) { row.empty++; misses[`${kind}: ${field.label}`] = (misses[`${kind}: ${field.label}`] || 0) + 1; } else row.left++; return; }
        const ok = kind === 'leave' && field.required && /^preferred (first )?name$/i.test(field.label) ? same(value, (person.right.first || [''])[0]) : want && (kind === 'phone' ? want.some((each) => digits(each) === digits(value)) : want.some((each) => same(each, value))) || (kind === 'city' && field.kind === 'pick' && person.right.cityState.some((each) => same(each, value)));   // a list of places holds the full name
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
