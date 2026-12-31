// Fills every practice form for twenty invented people and holds each field against the person's own record (asks.cjs).
//   node practice/score.cjs jazzhr|ukg|adp [form ...] [--part=1/2] [--who=name] [--list] [--json=file] [--break]
// wrong: 0 is the only pass. right / could have (we could have known it) / theirs (nobody told us). open: required questions the person still answers, per form.
// not told: a required field that is empty and not on the person's list. --break plants a mistake: then the score has to see it.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const [id, ...args] = process.argv.slice(2), flag = (name) => args.find((each) => each.startsWith(`--${name}=`))?.split('=')[1], only = args.filter((each) => !each.startsWith('--'));
const forms = require(`./forms-${id}.cjs`), people = require('./people20.cjs').filter((each) => !flag('who') || each.who === flag('who')), { judge } = require('./asks.cjs'), code = require('../engine.cjs').code(id);
const norm = (text) => String(text).toLowerCase().replace(/[*?:.!()"\u2731]/g, '').replace(/\s+/g, ' ').trim();
const [part, of] = (flag('part') || '1/1').split('/').map(Number), strip = (form) => JSON.parse(JSON.stringify(form));
(async () => {
  const bundle = esbuild.buildSync({ entryPoints: [path.join(__dirname, `pages/${id}.js`)], bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch(), rows = {}, notes = [], known = {}, work = []; let sent = 0;
  const list = Object.values(forms).filter((form, i) => (!only.length || only.includes(form.name)) && i % of === part - 1);
  for (const form of list) {
    const row = rows[form.name] = { right: 0, 'could have': 0, theirs: 0, wrong: 0, 'not told': 0, required: 0, open: 0, 'open or optional': 0 };
    for (const person of people) work.push(async () => {
      const page = await browser.newPage();
      page.on('pageerror', (error) => notes.push(`PAGE ERROR ${form.name} ${person.who} ${error.message}`));
      await page.route('**/*', (route) => route.request().isNavigationRequest() && route.request().url() === form.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><body><div id="root"></div></body>' }) : route.abort());
      await page.goto(form.url);
      await page.evaluate((all) => { window.__practice = all; }, { form: strip(form), person: { first: person.first, last: person.last, email: person.email, phone: person.phone } });
      await page.addScriptTag({ content: bundle });
      for (const each of code) await page.addScriptTag({ content: each });
      if (args.includes('--break')) await page.evaluate(() => { const old = applyPerson.read; applyPerson.read = (...all) => { const me = old(...all); me.first = me.last; me.city = 'Nowhere'; return me; }; });
      const pass = () => page.evaluate(async ({ text, profile, resume, settings, given, here, saved }) => {
        for (let i = 0; i < 80 && !applyFill.formOf(); i++) await new Promise((done) => setTimeout(done, 200));
        const form = applyFill.formOf(); if (!form) return null;
        await new Promise((done) => setTimeout(done, 300));
        const me = applyPerson.read(text, profile); if (settings.leaving) me.leaving = settings.leaving;
        const answers = applyAnswers.maker({ given, facts: settings, here, company: 'Harbor Co', country: 'US', state: me.state, city: me.city });
        const report = await applyFill.run({ form, me, resume, letter: null, answers, saved });
        await new Promise((done) => setTimeout(done, 900)); await applyFill.look();
        return { filled: report.filled.map(({ label, value }) => [label, value]), left: [...report.left.map(({ label }) => label), ...applyFill.unread(applyFill.formOf() || form)], truth: window.truth(), needed: window.needed() };
      }, person);
      const seen = {}, told = [], asked = new Set();
      const look = (out, only) => { if (!out) { notes.push(`NO FORM ${form.name} ${person.who}`); return; } if (args.includes('--list')) console.log(form.name, person.who, JSON.stringify(out, null, 1)); told.push(...out.left.map(norm)); for (const [name, value] of Object.entries(out.truth)) if (!only || only.test(name)) seen[name] = value; };
      if (!await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 20000 }).catch(() => null)) notes.push(`NOT READY ${form.name}`);
      look(await pass());
      // the person's part between our fillings: "Add" and "Save" of one more job, and "Next". We never press them
      if (await page.evaluate(() => !!window.add)) for (const [kind, entries] of [['work', person.jobs], ['school', person.schools], ['license', person.licenses || []]]) for (let n = 0; n < Math.min(entries.length, form.rows ?? 9); n++) {
        if (!await page.evaluate((kind) => window.add(kind), kind)) break;
        await page.waitForTimeout(80); const out = await pass(); if (!out) { notes.push(`NO FORM ${form.name} ${person.who} ${kind}`); break; }
        for (const [name, value] of Object.entries(out.truth)) seen[`${kind}${n}.${name.replace(/^\w+\./, '')}`] = value;
        told.push(...out.left.map(norm)); await page.evaluate(() => window.save()); await page.waitForTimeout(80);
      }
      while (await page.evaluate(() => window.go())) { await page.waitForTimeout(150); look(await pass()); }
      sent += await page.evaluate(() => window.sent || 0);
      await page.close();
      const fields = [...form.fields, ...(form.entries?.(person) || [])].filter((each) => !/^(head|words)$/.test(each.kind));
      for (const name of Object.keys(seen)) if (!fields.some((each) => each.id === name)) throw new Error(`no key for ${form.name} ${name}`);
      for (const field of fields) {
        if (!(field.id in seen)) continue;
        const value = seen[field.id], said = field.page ? (value && value === field.page(person) ? 'right' : judge(field, person, value)) : judge(field, person, value);
        row[said === 'empty' ? 'could have' : said]++;
        if (said === 'wrong') notes.push(`WRONG ${form.name} ${person.who} [${field.label}] holds ${JSON.stringify(value)}`);
        if (said === 'empty') known[`${field.label}`] = (known[field.label] || 0) + 1;
        if (field.required) row.required++;
        if (!value) { row['open or optional']++; if (field.required) { row.open++; if (!told.some((each) => each && (each.endsWith(norm(field.label)) || norm(field.label).startsWith(each)))) { row['not told']++; notes.push(`NOT TOLD ${form.name} ${person.who} [${field.label}]`); } } }
      }
    });
  }
  await Promise.all(Array.from({ length: +(flag('at') || 6) }, async () => { while (work.length) await work.shift()().catch((error) => notes.push('CRASH ' + error.message.slice(0, 500))); }));
  await browser.close();
  const total = Object.values(rows).reduce((sum, row) => { for (const [name, n] of Object.entries(row)) sum[name] = (sum[name] || 0) + n; return sum; }, {});
  for (const row of [...Object.values(rows)]) for (const name of ['required', 'open', 'open or optional']) row[name] = Math.round(row[name] / people.length * 10) / 10;
  console.table(rows); console.log('could have been known:', JSON.stringify(known));
  for (const note of [...new Set(notes)].slice(0, 60)) console.log(note);
  console.log(`${id}: ${list.length} forms, ${people.length} people, ${JSON.stringify(total)} sent: ${sent}`);
  if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify({ rows, total, known, notes }, null, 1));
  process.exitCode = total.wrong || total['not told'] || sent || notes.some((note) => /^(CRASH|PAGE ERROR|NO)/.test(note)) ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
