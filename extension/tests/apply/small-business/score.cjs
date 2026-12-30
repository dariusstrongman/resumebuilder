// Fills every rebuilt form of the small business systems for every invented person and compares with the key.
//   node score.cjs careerplug|paylocity|jazzhr|hireology [first|second|form-name] [--hostile] [--engine=proposed] [--list]
// right, empty, wrong as in ../score.cjs, plus: by page (the page's own value, still there and on the person's list), unlisted (a required
// question that is still open and that the person is NOT told about) and lost (we said it was filled in and two seconds later it was not).
// Any wrong, any unlisted by-page value or any press on a button fails. Needs playwright, esbuild, react@18 and react-dom@18 (NODE_PATH works).
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const [id, ...args] = process.argv.slice(2);
const only = args.filter((arg) => !arg.startsWith('--')), has = (name) => args.includes('--' + name);
const here = (file) => path.join(__dirname, '../sites', id, file), src = path.join(__dirname, '../../../src-apply/apply');
const people = require('./people.cjs'), key = JSON.parse(fs.readFileSync(here('key.json'))), all = JSON.parse(fs.readFileSync(here('shapes.json')));
const shapes = has('hostile') ? require('./hostile.cjs')(id, all, key) : all;
let engine = path.join(src, 'fill.js');
if (has('engine=proposed')) {   // the changes we ask for, on a copy. The shared file itself is not touched
  const box = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-'));
  fs.copyFileSync(engine, path.join(box, 'fill.js'));
  execFileSync('patch', ['-s', path.join(box, 'fill.js'), path.join(__dirname, 'engine-proposed.patch')]);
  engine = path.join(box, 'fill.js');
}
const code = [path.join(src, 'person.js'), path.join(src, 'sites', id + '.js'), engine].map((file) => fs.readFileSync(file, 'utf8'));
const flat = (text) => String(text).toLowerCase().replace(/\((required|optional)\)/g, ' ').replace(/[*\s]+/g, ' ').trim(), digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
(async () => {
  const bundle = require('esbuild').buildSync({ entryPoints: [here('render.jsx')], bundle: true, write: false, jsx: 'automatic', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch();
  const total = {}, wrongs = [], notes = new Set(), misses = {}, work = [];
  for (const [name, shape] of Object.entries(shapes)) {
    if (only.length && !only.includes(shape.from) && !only.includes(name)) continue;
    const sum = total[shape.group || shape.from] ||= { pages: 0, right: 0, empty: 0, wrong: 0, 'by page': 0, 'left to the person': 0, unlisted: 0, lost: 0, stopped: 0, sent: 0 };
    sum.pages++;
    const kinds = shape.key || key[name];
    for (const [who, person] of Object.entries(people)) work.push(async () => {
      const page = await browser.newPage();
      await page.route('**/*', (route) => route.request().url() === shape.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
      page.on('pageerror', (error) => wrongs.push(`${name} ${who} page error ${error.message}`));
      await page.goto(shape.url);
      await page.addScriptTag({ content: `window.__form=${JSON.stringify({ shape, lists: {}, siteGuess: null })}` });
      await page.addScriptTag({ content: bundle });
      await page.waitForSelector('html[data-ready]', { state: 'attached' });
      for (const each of code) await page.addScriptTag({ content: each });
      const report = await page.evaluate(async ({ text, profile, resume, letter }) => {
        let form = null;   // as panel.js waits for it
        for (let i = 0; !(form = applyFill.formOf()) && i < 60; i++) await new Promise((done) => setTimeout(done, 250));
        if (!form) return null;
        await new Promise((done) => setTimeout(done, 500));
        const out = await applyFill.run({ form, me: applyPerson.read(text, profile), resume, letter });
        const once = window.truth(), again = out.again ? await new Promise((done) => setTimeout(async () => done(await out.again()), 1800)) : (await new Promise((done) => setTimeout(done, 1800)), null);
        return { filled: out.filled.map(({ label, value, key }) => ({ label, value, key })), left: (again ? out.left : out.left).map(({ label, why, byPage }) => ({ label, why, byPage })), once, truth: window.truth(), sent: window.sent };
      }, person);
      await page.close();
      if (!report) { sum.stopped++; return; }
      sum.sent += report.sent;
      if (has('list') && who === 'robin') console.log(name, JSON.stringify(report, null, 1));
      const listed = (field, page) => report.left.some((each) => flat(each.label).endsWith(flat(field.label)) && (!page || each.byPage || each.why));
      shape.fields.forEach((field, i) => {
        const kind = kinds[i], value = report.truth[i], want = kind === 'leave' ? null : person.right[kind];
        if (kind !== 'leave' && !Object.values(people).some((each) => kind in each.right)) throw new Error(`key ${name} ${i}: ${kind}`);
        const shown = report.once[i];
        if (shown && !value) { sum.lost++; notes.add(`lost later: ${name} ${field.label}`); }
        const start = shape.parsed?.[field.id] ?? field.preset ?? '';
        const good = value && want && (kind === 'phone' ? want.some((each) => digits(each) === digits(value)) : want.some((each) => flat(each) === flat(value)));
        if (good) { sum.right++; return; }
        if (value && start && value === (Array.isArray(start) ? start.join('; ') : start)) {   // the page's own value. Fine only while the person is told to look at it
          sum['by page']++;
          if (!listed(field, true)) { sum.unlisted++; wrongs.push(`${name} ${who} [${field.label}] keeps the page's own ${JSON.stringify(value)} and nobody is told`); }
          return;
        }
        if (value) { sum.wrong++; wrongs.push(`${name} ${who} [${field.label}] (${kind}) got ${JSON.stringify(value)}`); return; }
        if (want) { sum.empty++; const what = `${kind}: ${field.label}`; misses[what] = (misses[what] || 0) + 1; } else sum['left to the person']++;
        if (field.required && !field.after && !listed(field)) { sum.unlisted++; notes.add(`not on the list: ${field.kind} ${field.label.slice(0, 80)}`); }
      });
    });
  }
  await Promise.all(Array.from({ length: 10 }, async () => { while (work.length) await work.shift()(); }));
  await browser.close();
  console.table(total);
  if (Object.keys(misses).length) console.log('left empty though the answer was known:', JSON.stringify(misses, null, 1));
  if (notes.size) console.log([...notes].sort().join('\n'));
  console.log('WRONG:', wrongs.length ? wrongs.join('\n') : 'none');
  const sent = Object.values(total).reduce((sum, each) => sum + each.sent, 0);
  process.exitCode = wrongs.length || sent ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
