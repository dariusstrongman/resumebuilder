// The twenty invented people go through the whole practice applications (practice.cjs) the way the server runner fills them in, from the first step to Review.
//   node whole.cjs [form ...] [--who=abel,cy] [--part=1/3] [--list] [--break=voluntary|first|entry|choice]
// Every field of every step is compared with the key right after we filled it in, and once more when the step was left. Then the test plays the person for what was left, and presses Next.
// --break puts a mistake into our own file: then this has to fail.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { SCORED, form, html, judge, empty, people } = require('./practice.cjs');
const args = process.argv.slice(2), flag = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1], only = args.filter((arg) => !arg.startsWith('--')), [part, parts] = (flag('part') || '1/1').split('/').map(Number), SPEED = 6;
const { code } = require('../engine.cjs'), scripts = [...code('workday', 'proof', 'auto-submit'), fs.readFileSync(path.join(__dirname, '../../../../apply-runner/src/page-workday.js'), 'utf8')];
const FAULTS = { voluntary: ["if (!chose || chose === 'decline') return pick(", 'if (true) return pick('], first: ["case 'first': return exact(me.first);", "case 'first': return exact(me.last);"], entry: ['const mine = ctx.map[field.list]?.get(field.entry);', 'const mine = [...ctx.map[field.list]?.values() || []][0];'], choice: ['const hit = (want.best && only(rows, want.best)) || only(rows, want.ok);', 'const hit = rows[0];'] };
if (flag('break')) { const [from, to] = FAULTS[flag('break')], at = scripts.findIndex((text) => text.includes(from)); if (at < 0) throw new Error('the mistake was not placed'); scripts[at] = scripts[at].replace(from, () => to); }
const clock = `(() => { const s = ${SPEED}, t = setTimeout, i = setInterval, d = Date.now, z = d(); window.setTimeout = (f, ms = 0, ...a) => t(f, ms / s, ...a); window.setInterval = (f, ms = 0, ...a) => i(f, ms / s, ...a); Date.now = () => z + (d() - z) * s; })();`;
(async () => {
  const browser = await chromium.launch(), rows = {}, bad = [], missed = {}, work = []; let n = 0;
  for (const name of only.length ? only : SCORED) for (const who of flag('who')?.split(',') || Object.keys(people)) if (n++ % parts === part - 1) work.push([name, who]);
  async function walk([name, who]) {
    const shape = form(name), person = people[who], tag = `${name} ${who}`, page = await browser.newPage(), row = rows[name] ||= { people: 0, right: 0, empty: 0, wrong: 0, 'left to them': 0, 'by the page, listed': 0, 'required, theirs': 0 }, fail = (text) => bad.push(`${tag}: ${text}`);
    const address = shape.url + '/apply/applyManually';
    row.people++;
    page.on('pageerror', (error) => fail('page error ' + error.message));
    await page.route('**/*', (route) => route.request().url() === address ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html(shape, false) }) : (fail('a request to ' + route.request().url()), route.abort()));
    await page.addInitScript(clock);
    await page.goto(address);
    for (const each of scripts) await page.addScriptTag({ content: each });
    let step = '';
    for (let turn = 0; turn < 12; turn++) {
      const ready = await page.waitForFunction((before) => { const s = applySites.workday; return s.form() && s.step() !== before && s.step(); }, step, { timeout: 15000, polling: 40 }).catch(() => null);
      if (!ready) return fail(`nothing came after "${step}"`);
      step = await ready.jsonValue();
      if (await page.evaluate(() => applySites.workday.endsHere())) break;
      const out = await page.evaluate(async ({ text, resume, letter, saved }) => {
        applyFill.told = true;
        const answers = applyAnswers.maker(saved), report = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text), facts: saved.facts, resume, letter, answers, saved: {} });
        await new Promise((done) => setTimeout(done, 900));
        const again = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text), facts: saved.facts, resume, letter, answers, saved: {} }), key = (each) => each.label + (each.byPage ? ' (written by the page)' : ''), before = report.left.map(key), more = again.left.map(key).filter((each) => !before.includes(each));   // gone over once more, as after the person's answers
        const lost = await applyFill.look();
        return { more, filled: report.filled.map(({ label, item }) => [label, item?.workday]), left: report.left.map(({ label, byPage, required, item }) => ({ label, byPage, required, id: item?.workday })), lost, fields: wd.fields(), state: applySites.workday.leave(), sent: wd.S.sent, presses: wd.S.presses.length };
      }, person);
      if (args.includes('--list')) console.log(tag, step, JSON.stringify(out, null, 1));
      if (out.presses !== turn || out.sent) fail(`pressed a button by itself on ${step}`);
      if (out.more.length) fail(`the second time over ${step} it asks for more: ${out.more}`);
      if (out.state.changed.length || out.lost.length) fail(`did not hold on ${step}: ${[...out.state.changed, ...out.lost]}`);
      for (const field of out.fields) {
        let what = judge(field, person, out.fields); const listed = out.left.find((each) => each.id === field.id);
        if (what === 'foreign') what = listed?.byPage ? 'page' : 'wrong';
        if (what === 'wrong') fail(`WRONG [${step}] ${field.label}: ${JSON.stringify(field.value)}`);
        if (what === 'empty') (missed[field.label.slice(0, 60)] ||= []).push(tag);
        if (field.req && empty(field) && !listed) fail(`open and not on the list: ${field.label}`);
        if (field.req && empty(field)) row['required, theirs']++;
        row[{ theirs: 'left to them', page: listed ? 'by the page, listed' : 'right' }[what] || what]++;
      }
      // every job and every school stands there once, and only once
      if (step === 'My Experience') for (const [list, part, all] of [['work', 'companyName', person.jobs.map(([title, company]) => [company, title])], ['school', 'school', person.schools.map((each) => [each[2]])]]) for (const [name, title] of all) {
        const there = out.fields.filter((field) => field.list === list && field.part === part && [].concat(field.value)[0] === name && (!title || out.fields.some((other) => other.entry === field.entry && other.part === 'jobTitle' && other.value === title))).length;
        if (there !== 1) fail(`WRONG [${step}] ${name} stands there ${there} times`);
      }
      // the person's own hand for the rest, then Next
      await page.evaluate(() => { for (let i = 0; i < 4; i++) for (const f of wd.fields()) if (f.req && !f.filled) wd.person(f.id, { text: '7', long: 'My own words', list: (f.options || [])[0], radio: (f.options || [])[1], prompt: [(f.options || [])[0]], boxes: [(f.options || [])[0]], box: true, month: { Month: 4, Year: 2020 }, year: { Year: 2020 }, date: { Month: 1, Day: 2, Year: 2027 }, file: ['theirs.pdf'] }[f.kind]); wd.render(); });
      const went = await page.waitForFunction(() => { const s = applySites.workday; return s.leave().ok && s.next() && applySend.next(s.next()); }, null, { timeout: 6000, polling: 80 }).catch(() => null);
      if (!went) return fail(`could not leave ${step}: ${JSON.stringify(await page.evaluate(() => applySites.workday.leave()))}`);
    }
    const end = await page.evaluate(() => { const s = applySites.workday, form = applyFill.formOf(); return { step: s.step(), points: !!(s.submit() || s.next() || s.send({ allowed: true })), next: applySend.next([...document.querySelectorAll('button')].find((el) => el.textContent === 'Submit')), sent: wd.S.sent, presses: wd.S.presses.length, form: !!form }; });
    if (!/^Review/.test(end.step)) fail('did not reach Review'); else if (end.points || end.next || end.sent) fail('pointed at Submit or sent: ' + JSON.stringify(end));
    await page.close();
  }
  const begun = Date.now(), count = work.length;
  await Promise.all(Array.from({ length: 5 }, async () => { while (work.length) { const one = work.shift(); await walk(one).catch((error) => bad.push(`${one.join(' ')}: ${error.message.slice(0, 300)}`)); } }));
  await browser.close();
  console.table(rows);
  console.log('could be known, left empty:', JSON.stringify(Object.fromEntries(Object.entries(missed).map(([label, all]) => [label, all.length > 6 ? all.length : all]))));
  console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].slice(0, 60).join('\n') : 'no problems');
  console.log(`workday whole: ${count} applications, ${bad.length} problems, ${Math.round((Date.now() - begun) / 1000)} s`);
  process.exit(bad.length ? 1 : 0);
})();
