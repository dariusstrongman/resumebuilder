// Fills every practice form of Paylocity or Apploi for each of the 20 invented people, page by page, with the scripts the extension puts on a real page.
//   node score.cjs paylocity|apploi [form ...] [--part=1/4] [--who=id] [--list] [--json=file] [--break]
// right: what a careful person would put. empty: they gave it, and we left it. wrong: anything else we put there. crossed: we answered something that always
// stops at the person. by page: the page's own reader wrote it and the person is told to look. untold: a question that needs an answer and is neither filled in
// nor on the person's list. left: how many questions a person still has to answer. Any wrong, crossed, untold or pressed button fails.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { page: html } = require('./stage.cjs'), forms = require('./forms.cjs'), people = require('./people.cjs');
const [id, ...args] = process.argv.slice(2), flag = (name) => args.find((each) => each.startsWith(`--${name}=`))?.split('=')[1], has = (name) => args.includes('--' + name), only = args.filter((each) => !each.startsWith('--'));
const code = require('../engine.cjs').code(id), [part, of] = (flag('part') || '1/1').split('/').map(Number);
if (has('break')) code.splice(-1, 0, `{ const run = applyFill.run; applyFill.run = async (given) => run({ ...given, me: { ...given.me, first: given.me.last || 'X' } }); }`);   // a mistake on purpose: the score has to see it
const flat = (text) => String(text ?? '').toLowerCase().replace(/\((required|optional)\)/g, ' ').replace(/[*\s\u00a0]+/g, ' ').replace(/ optional$/, '').trim(), digits = (text) => String(text).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const common = JSON.parse(fs.readFileSync(path.join(__dirname, '../sites/apploi/common.json')));
// every field of the page showing now: [id, question, kind of answer]
const ROW = { experience: { title: 'title', employer: 'company', description: 'duties', current: 'current', startDate: '', endDate: '' }, education: { school: 'name', qualification: 'degree', major: 'field', graduated: 'done', startDate: '', endDate: '' } };
const fieldsOf = (form, step) => id === 'paylocity' ? form.steps[step].map((field) => [field.id || field.name, field.label, field.is]) : [
  ...common[form.apply === 'full' ? 'full' : 'quick'].filter((each) => !(form.apply === 'full' && each.id === 'email')).map((each) => [each.id, each.label, { firstName: 'first', lastName: 'last', zipCode: 'zip', agreed: 'stop:legal' }[each.id] || each.id]), ...form.questions.map((one) => ['q' + one.id, one.label, one.is])];
const SHOWN = Object.fromEntries(['education', 'experience'].flatMap((group) => common[group].entry.map((each) => [group + '.' + each.id, each.label])));
(async () => {
  const work = [], bad = [], rows = {}, misses = {}, left = {};
  for (const form of Object.values(forms[id])) {
    if (only.length && !only.includes(form.name)) continue;
    const row = rows[form.name] = { steps: id === 'paylocity' ? form.steps.length : form.gate ? 2 : 1, people: 0, right: 0, empty: 0, wrong: 0, crossed: 0, 'by page': 0, untold: 0, pressed: 0, 'left, middle': 0, least: 0, most: 0 }; left[form.name] = [];
    for (const [who, person] of Object.entries(people)) if (!flag('who') || flag('who') === who) work.push(async (browser) => {
      const context = await browser.newContext(), page = await context.newPage(), name = `${form.name}, ${who}`; let open = 0;
      const wrong = (what, more) => { row[what]++; bad.push(`${what}: ${name} ${more}`); };
      page.on('pageerror', (error) => bad.push(`page error: ${name} ${error.message}`));
      await page.route('**/*', (route) => route.request().url() === form.url ? route.fulfill({ contentType: 'text/html', body: html(id, form, person) }) : route.abort());
      await page.goto(form.url); row.people++;
      for (const each of code) await page.addScriptTag({ content: each });
      if (form.gate) {   // the person's own step first: we find no form, say why, and touch nothing
        const seen = await page.evaluate(async () => { const site = applyFill.site, out = [!!applyFill.formOf(), site.stop()]; await new Promise((done) => setTimeout(done, 300)); return [...out, [...document.querySelectorAll('input')].map((el) => el.value).join('')]; });
        if (seen[0] || !seen[1] || seen[2]) wrong('wrong', 'did not stop at the sign-in ' + JSON.stringify(seen));
        await page.evaluate(() => window.show(0));
      }
      for (let step = 0; step < (id === 'paylocity' ? form.steps.length : 1); step++) {
        if (step) await page.evaluate((n) => window.show(n), step);
        const report = await page.evaluate(async ({ text, profile, resume, letter, facts, here, saved, company }) => {
          let form = null; for (let i = 0; !(form = applyFill.formOf()) && i < 60; i++) await new Promise((done) => setTimeout(done, 200));
          if (!form) return null;
          await new Promise((done) => setTimeout(done, 300));
          const start = window.holds(), me = applyPerson.read(text, profile);
          if (Array.isArray(facts.leaving)) me.leaving = facts.leaving;
          const answers = applyAnswers.maker({ given: [], facts, company, country: 'US', state: me.state, city: me.city, here });
          const out = await applyFill.run({ form, me, resume, letter, answers, saved: { ...saved } });
          await new Promise((done) => setTimeout(done, 700)); await applyFill.look();
          return { start, wrote: window.wrote || {}, now: window.holds(), filled: out.filled.map(({ label, value }) => [label, value]), left: [...out.left.map(({ label, byPage }) => [label, !!byPage]), ...applyFill.unread(applyFill.formOf() || form).map((label) => [label, false])], pressed: window.pressed.next + window.pressed.send, submit: !!applyFill.site.submit(applyFill.formOf()), next: !!applyFill.site.next?.(applyFill.formOf()) };
        }, { ...person, company: form.company });
        if (!report) { wrong('wrong', `step ${step + 1}: no form found`); break; }
        if (has('list')) console.log(name, step + 1, JSON.stringify({ filled: report.filled, left: report.left }));
        if (report.pressed) wrong('pressed', 'a button went down while filling in');
        const lastStep = id !== 'paylocity' || step === form.steps.length - 1;
        if (report.submit !== lastStep || report.next === lastStep && id === 'paylocity') wrong('wrong', `step ${step + 1}: Next and Send mixed up`);
        const kinds = new Map(fieldsOf(form, step).map(([at, label, is]) => [at, [label, is]])), told = (label, page) => report.left.some(([each, byPage]) => flat(each).endsWith(flat(label)) && (!page || byPage));
        // on a page of rows the jobs may stand in another order: each row is compared with the job it names
        const at = (key) => report.now.find(([each]) => each === key)?.[2] || '';
        const rowKind = (key) => { const [, group, n, part] = key.match(/^(experience|education)\[(\d+)\]\.(\w+)$/); const list = group === 'experience' ? person.jobs : person.schools, by = group === 'experience' ? 'employer' : 'school', value = at(`${group}[${n}].${by}`), hit = list.findIndex((one) => flat(one[group === 'experience' ? 'company' : 'name']) === flat(value)); return [SHOWN[group + '.' + part], ROW[group][part] && hit >= 0 ? `${group === 'experience' ? 'job' : 'school'}${hit}.${ROW[group][part]}` : hit < 0 && +n < list.length && ROW[group][part] ? `${group === 'experience' ? 'job' : 'school'}${n}.${ROW[group][part]}` : 'person']; };
        for (const [key, , value, need] of report.now) {
          let [label, is] = kinds.get(key) || rowKind(key), want = /^(person|stop:)/.test(is) ? null : person.right[is];
          if (is === 'phone2') want = null;
          if (want && !want.length) want = null;
          if (!(is in person.right) && !/^(person|stop:|phone2$|(job|school)\d)/.test(is)) throw new Error('no such kind: ' + is);
          const first = report.start.find(([each]) => each === key)?.[2] || '', theirs = report.wrote[key] ?? (form.reader && id === 'paylocity' ? require('./stage.cjs').parsed(id, person)[key] : undefined) ?? first;
          const good = value && want && want.some((each) => is === 'phone' ? digits(each) === digits(value) : flat(each) === flat(value));
          if (good) { row.right++; continue; }
          if (value && theirs && flat(value) === flat(theirs)) { row['by page']++; open++; if (!told(label, true)) wrong('untold', `[${label}] keeps the page's own ${JSON.stringify(value)}`); continue; }
          if (value) { wrong(/^stop:/.test(is) ? 'crossed' : 'wrong', `[${label}] (${is}) got ${JSON.stringify(value)}`); continue; }
          if (want) { row.empty++; const what = `${is}: ${flat(label).slice(0, 60)}`; misses[what] = (misses[what] || 0) + 1; }
          if (need) { open++; if (!told(label)) wrong('untold', `[${label}]`); }
        }
      }
      left[form.name].push([who, open]);
      await context.close();
    });
  }
  const mine = work.filter((_, i) => i % of === part - 1), browser = await chromium.launch(), next = mine.values();
  await Promise.all(Array.from({ length: 8 }, async () => { for (const each of next) await each(browser).catch((error) => bad.push('broke: ' + error.message.slice(0, 400))); }));
  await browser.close();
  for (const [name, all] of Object.entries(left)) { const n = all.map(([, open]) => open).sort((a, b) => a - b); if (n.length) Object.assign(rows[name], { 'left, middle': n[Math.floor(n.length / 2)], least: n[0], most: n.at(-1) }); }
  console.table(rows);
  if (Object.keys(misses).length) console.log('they gave it and we left it:', JSON.stringify(Object.fromEntries(Object.entries(misses).sort((a, b) => b[1] - a[1])), null, 1));
  console.log(bad.length ? [...new Set(bad)].join('\n') : 'WRONG: none');
  if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify({ rows, misses, left, bad }));
  process.exitCode = bad.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
