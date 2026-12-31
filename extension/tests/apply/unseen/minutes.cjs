// How many of 100 jobs go through with 0, 1 and 5 minutes of the person's time, with "Today's questions" on the open unseen forms.
//   node minutes.cjs collect --part 1/4 --out file.json     then     node minutes.cjs count file.json ...
// Time for one question, a guess: yes or no 4 seconds, a choice 7, a short text 12, a long text 60.
const fs = require('fs'), path = require('path');
const { handover, shapeOf } = require('./score-unseen.cjs');
const arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1]; };
const COST = { yesno: 4, choice: 7, text: 12, long: 60 };
if (process.argv[2] === 'count') {
  const rows = process.argv.slice(3).flatMap((file) => JSON.parse(fs.readFileSync(file))), people = [...new Set(rows.map((row) => row.who))], flat = (each) => [each.ask.toLowerCase().trim(), each.kind, each.options.join('|').toLowerCase()].join('\n');
  const out = {}, minutes = [0, 1, 2, 5, 10];
  for (const system of ['all', 'greenhouse', 'lever']) {
    const sums = minutes.map(() => 0), more = { 'only the person on the page': 0, 'open questions a job': 0, 'different questions': 0 };
    let from = 0;
    for (const who of people) {
      const jobs = rows.filter((row) => row.who === who && (system === 'all' || row.system === system)), can = jobs.filter((row) => !row.stops.length);
      more['only the person on the page'] += 100 * (jobs.length - can.length) / jobs.length / people.length;
      more['open questions a job'] += can.reduce((sum, row) => sum + row.asks.length, 0) / can.length / people.length;
      more['different questions'] += new Set(can.flatMap((row) => row.asks.map(flat))).size / people.length;
      minutes.forEach((limit, i) => {   // always the cheapest job next, and a question that was answered once is free
        const known = new Set(), open = [...can];
        let left = limit * 60, done = 0;
        for (;;) {
          const next = open.map((row) => [new Map(row.asks.map((each) => [flat(each), COST[each.kind]])), row]).map(([asks, row]) => [[...asks].reduce((sum, [key, cost]) => sum + (known.has(key) ? 0 : cost), 0), row]).sort((a, b) => a[0] - b[0])[0];
          if (!next || next[0] > left) break;
          left -= next[0]; done++; open.splice(open.indexOf(next[1]), 1); next[1].asks.forEach((each) => known.add(flat(each)));
        }
        sums[i] += 100 * done / jobs.length / people.length;
      });
    }
    out[system] = { ...Object.fromEntries(minutes.map((limit, i) => [limit + ' min', Math.round(sums[i]) + ' of 100'])), ...Object.fromEntries(Object.entries(more).map(([name, value]) => [name, Math.round(10 * value) / 10])) };
  }
  console.table(out);
} else (async () => {
  const { chromium } = require('playwright'), { PEOPLE } = await import('./people.mjs'), read = (file) => JSON.parse(fs.readFileSync(path.join(__dirname, file)));
  const APPLY = path.join(__dirname, '..'), forms = read('forms.json'), page_ = read('page.json'), lists = read('../lists.json'), [part, parts] = arg('part', '1/1').split('/').map(Number), code = {}, bundle = {};
  for (const id of ['greenhouse', 'lever']) {
    bundle[id] = require('esbuild').buildSync({ entryPoints: [path.join(APPLY, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean), define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
    code[id] = ['person.js', `sites/${id}.js`, 'work-wordings.js', 'questions-data.js', 'questions.js', 'answers.js', 'fill.js'].map((file) => fs.readFileSync(path.join(APPLY, '../../src-apply/apply', file), 'utf8'));
  }
  const browser = await chromium.launch(), work = [], out = [];
  let i = 0;
  for (const form of forms.forms || forms) for (const [who, person] of Object.entries(PEOPLE)) if (i++ % parts === part - 1) work.push(async () => {
    const page = await browser.newPage(), shape = shapeOf(form, page_[form.no]);
    await page.route('**/*', (route) => route.request().url() === shape.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
    await page.goto(shape.url);
    await page.addScriptTag({ content: `window.__form=${JSON.stringify({ shape, lists })}` });
    await page.addScriptTag({ content: bundle[form.system] });
    await page.waitForSelector('html[data-ready]');
    for (const each of code[form.system]) await page.addScriptTag({ content: each });
    const said = await page.evaluate(async ({ text, profile, saved }) => { const me = applyPerson.read(text, profile); const got = await applyFill.survey({ form: applyFill.formOf(), me, answers: applyAnswers.maker({ ...saved, given: [] }), letter: false }); return { ...got, wrote: window.truth().some(Boolean) }; }, handover(person, 40));
    out.push({ no: form.no, system: form.system, who, ...said });
    await page.close();
  });
  await Promise.all(Array.from({ length: 5 }, async () => { while (work.length) await work.shift()(); }));
  await browser.close();
  fs.writeFileSync(arg('out', 'minutes.json'), JSON.stringify(out));
  console.log(out.length, 'forms read, something written into', out.filter((row) => row.wrote).length);
})().catch((error) => { console.error(error); process.exit(1); });
