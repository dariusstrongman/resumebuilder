// Walks every rebuilt employer for every invented person, step by step, and compares what the page holds with the answer key (key.cjs, written before the adapter).
//   node score.cjs [workday-03 ...] [--part=1/3] [--real] [--list] [--dates=type|arrow] [--hostile]
// right / empty (we knew it) / WRONG / stopped (left for the person, and on their list) / page (the page wrote it itself, and it is on the list to check).
// The test plays the person: signs in, answers what was left, presses what the adapter points at, and sends at the end. Time runs 6x faster unless --real.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const shapes = require('./shapes.cjs'), people = require('./people.cjs'), key = require('./key.cjs');
const args = process.argv.slice(2), flag = (name) => args.find((arg) => arg.startsWith('--' + name))?.split('=')[1] ?? (args.includes('--' + name) ? true : '');
const names = args.filter((arg) => !arg.startsWith('--')), SPEED = flag('real') ? 1 : 6;
const [part, parts] = (flag('part') || '1/1').split('/').map(Number);
const ext = require('./engine.cjs')();
const code = ['person.js', 'sites/workday.js', 'fill.js'].map((file) => fs.readFileSync(path.join(ext, 'src-apply/apply', file), 'utf8'));
const FAULTS = {   // node score.cjs --break=index : each has to end in problems, or the score proves nothing
  index: ["const mine = ctx.map[field.list]?.get(field.entry);", "const mine = [...ctx.map[field.list]?.values() || []][0];"], first: ["case 'first': return exact(me.first);", "case 'first': return exact(me.full);"], option: ["const hit = (want.best && only(rows, want.best)) || only(rows, want.ok);", "const hit = rows[0];"],
  pill: ["for (const name of wrong()) await dropPill(id, name, tools);", ""], entry: ["map.set(fresh, one);", "if (list !== 'school') map.set(fresh, one);"], own: ["canon(each?.ask) === canon(field.ask)", "canon(each?.ask).split(' ').at(-1) === canon(field.ask).split(' ').at(-1)"], again: ["for (let i = 0; i < 4 && here(); i++) {", "for (let i = 0; i < 0; i++) {", "!ok(read(field))) changed.push(label)", "false) changed.push(label)"]
};
if (flag('break')) { const swaps = FAULTS[flag('break')]; for (let i = 0; i < swaps.length; i += 2) { if (!code[1].includes(swaps[i])) throw new Error('fault not placed'); code[1] = code[1].replace(swaps[i], swaps[i + 1]); } }
const pageCode = fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8');
const clock = `(() => { const s = ${SPEED}, t = setTimeout, i = setInterval, d = Date.now, z = d(); window.setTimeout = (f, ms = 0, ...a) => t(f, ms / s, ...a); window.setInterval = (f, ms = 0, ...a) => i(f, ms / s, ...a); Date.now = () => z + (d() - z) * s; })();`;
const HARD = { slow: true, slowDefinition: 2, wipe: { 'address--countryRegion': 1, 'phoneNumber--phoneNumber': 2, 'name--legalName--firstName': 1 }, wipeAfter: 600, virtual: true, jumpyNumbers: true, deaf: true, phoneFormat: true, blurCommits: true };

// what each system's own resume reader, or an earlier application, wrote: some right, some wrong
const reads = {
  robin: { fields: { 'name--legalName--firstName': 'Robin Vale', 'name--legalName--lastName': 'Coordinator', 'address--city': 'Seattle', 'address--countryRegion': 'Oregon', 'phoneNumber--phoneNumber': '2535550124', 'skills--skills': ['Excel Macros'] }, entries: { work: [{ jobTitle: 'Dispatch Coordinator', companyName: 'Fern Movers | Tacoma', location: 'WA', currentlyWorkHere: false, startDate: { Month: 1, Year: 2021 }, endDate: { Month: 2, Year: 2021 }, roleDescription: 'Plans routes' }, { jobTitle: 'Checked in 40 loads', companyName: 'Olympia' }], school: [{ school: ['University of Washington'], degree: "Associate's Degree", lastYearAttended: { Year: 2008 } }] } },
  ana: { fields: { 'name--legalName--firstName': 'ANA', 'name--legalName--lastName': 'CNA', 'phoneNumber--phoneNumber': '2175550188' }, entries: { work: [{ jobTitle: 'Certified Nursing Assistant', companyName: 'Lakeside Care Home', currentlyWorkHere: false, startDate: { Month: 1, Year: 2022 } }] } },
  devon: { fields: { 'name--legalName--firstName': 'Marsh', 'name--legalName--lastName': 'Devon', 'address--city': 'Dallas' }, entries: { work: [{ jobTitle: 'Operations Lead', companyName: 'Copper Kettle Foods', currentlyWorkHere: true, startDate: { Month: 2, Year: 2017 } }], school: [{ school: ['Texas State University'], degree: "Master's Degree", lastYearAttended: { Year: 2012 } }] } }
};
const earlier = { fields: { 'address--city': 'Reno', 'resumeAttachments--attachments': ['old resume.pdf'], 'skills--skills': ['Scheduling'], 'phoneNumber--phoneType': 'Home' }, entries: { work: [{ jobTitle: 'Baker', companyName: 'Corner Bread', location: 'Reno, NV', currentlyWorkHere: false, startDate: { Month: 5, Year: 2010 }, endDate: { Month: 6, Year: 2012 } }] } };

const tidy = (text) => String(text).replace(/[\u200b-\u200d]/g, '').replace(/\s+/g, ' ').trim(), low = (text) => tidy(text).toLowerCase(), digits = (text) => String(text).replace(/\D/g, '');
const date = (value, kind) => !value ? '' : kind === 'year' ? String(value.Year || '') : kind === 'month' ? (value.Month && value.Year ? `${value.Month}/${value.Year}` : value.Month || value.Year ? 'half' : '') : value.Year ? 'date' : '';
function judge(shape, field, person, fields) {   // -> [right|empty|wrong|stopped, why]
  const { right } = person, value = field.value;
  const none = field.kind === 'box' ? !value : ['month', 'year', 'date'].includes(field.kind) ? !date(value, field.kind) : Array.isArray(value) ? !value.length : !value;
  let want = key(shape, field, person);
  if (want === 'page') return ['right', 'page'];
  if (field.list && field.list !== 'web' && field.list !== 'lang') {
    const own = fields.filter((each) => each.list === field.list && each.entry === field.entry), get = (...ids) => own.find((each) => ids.includes(each.part))?.value;
    const blankSchool = () => {   // an entry whose school the page's list does not have: the schools not shown elsewhere, in order
      const name = (entry) => [].concat(fields.find((each) => each.entry === entry && each.list === 'school' && /^school/.test(each.part))?.value ?? '')[0] || '', entries = [...new Set(fields.filter((each) => each.list === 'school').map((each) => each.entry))];
      return right.schools.filter((each) => !entries.some((entry) => name(entry) === each.school))[entries.filter((entry) => !name(entry)).indexOf(field.entry)];
    };
    const mine = field.list === 'work' ? right.work.find((job) => job.company === get('companyName') && job.title === get('jobTitle')) : right.schools.find((each) => each.school === [].concat(get('school', 'schoolName') ?? '')[0]) || (!get('school', 'schoolName')?.length ? blankSchool() : null);
    if (!mine) return none ? ['stopped'] : ['page?', 'an entry that is not in the resume'];
    if (want === 'leave') return none ? ['stopped'] : ['wrong', 'nothing to say here'];
    if (want === 'current') return value === mine.current ? ['right'] : ['wrong', String(value)];
    want = want === 'from' || want === 'to' ? (mine[want] ? [field.kind === 'year' ? mine[want].split('/').at(-1) : mine[want]] : null) : [].concat(mine[want]).filter(Boolean);
    if (['month', 'year'].includes(field.kind)) { const now = date(value, field.kind); return !now ? [want?.length ? 'empty' : 'stopped'] : want?.includes(now) ? ['right'] : ['wrong', now]; }
  } else if (field.list === 'web') return none ? ['stopped'] : right.links.includes(value) ? ['right'] : ['wrong', value];
  else if (field.list === 'lang') {
    const lang = person.languages?.[0];
    if (!lang) return none ? ['stopped'] : ['wrong', value];
    if (field.part === 'native') return value === lang.fluent ? ['right'] : ['wrong', value];
    if (field.part !== 'language') want = lang.levels[field.label] ? [lang.levels[field.label]] : null;
  }
  const phone = field.id === 'phoneNumber--phoneNumber', many = field.multi || field.kind === 'boxes' || field.kind === 'file';
  if (Array.isArray(want) && field.options && field.kind !== 'boxes') want = want.filter((each) => field.options.some((option) => low(option) === low(each)));
  if (typeof want === 'string') { if (field.kind === 'box') return value === (want === 'Yes') ? ['right'] : ['empty']; if (field.options && !field.options.some((option) => low(option) === low(want))) want = null; else want = [want]; }
  if (!want?.length) return none ? ['stopped'] : ['page?', JSON.stringify(value)];
  if (none) return ['empty'];
  if (many) { const extra = value.filter((each) => !want.some((one) => low(one) === low(each))), missing = want.filter((one) => !value.some((each) => low(one) === low(each))); return extra.length ? ['page?', extra.join()] : missing.length ? ['empty', missing.join()] : ['right']; }
  const now = [].concat(value)[0];
  return want.some((each) => phone ? digits(each) === digits(now) : field.options ? low(each) === low(now) : tidy(each) === tidy(now)) ? ['right'] : ['wrong', JSON.stringify(value)];
}

(async () => {
  const browser = await chromium.launch(), rows = {}, bad = [], misses = {}, walks = [], done = [], where = {};
  const add = (step, what, n = 1) => { (rows[step] ||= { right: 0, empty: 0, wrong: 0, stopped: 0, page: 0 })[what] += n; };
  Object.entries(shapes).forEach(([name, shape]) => { if (names.length && !names.includes(name)) return; for (const who of Object.keys(people)) walks.push([name, shape, who]); });
  const work = walks.filter((_, i) => i % parts === part - 1);
  async function walk([name, raw, who]) {
    const person = people[who], tag = `${name} ${who}`, fail = (text) => bad.push(`${tag}: ${text}`);
    const quirks = { ...raw.quirks, ...(flag('hostile') ? HARD : {}), ...(flag('dates') ? { dates: flag('dates') } : {}) }, shape = { ...raw, quirks };
    const page = await browser.newPage();
    page.on('pageerror', (error) => fail('page error ' + error.message));
    const form = shape.url + '/apply/applyManually';
    await page.route('**/*', (route) => route.request().url() === form ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : (fail('a request to ' + route.request().url()), route.abort()));
    await page.addInitScript(clock);
    await page.goto(form);
    await page.evaluate((data) => { window.__wd = data; }, { shape, parsed: shape.reads ? reads[who] : null, account: shape.last ? earlier : null });
    for (const each of [pageCode, ...code]) await page.addScriptTag({ content: each });
    const until = async (test, arg, ms = 12000) => { try { await page.waitForFunction(test, arg, { timeout: ms, polling: 30 }); return true; } catch (_) { return false; } };
    const state = () => page.evaluate(() => { const { at, step, do: todo, changed, open, errors } = applySites.workday.now(); return { at, step, todo, changed, open, errors }; });
    const press = () => page.evaluate(() => { const { el } = applySites.workday.now(); if (el) el.click(); return !!el; });
    const kept = {};
    let steps = 0, again = 0;
    for (let turn = 0; turn < 60; turn++) {
      const now = await state();
      where[name + who] = JSON.stringify(now);
      if (now.todo === 'wait') { await page.waitForTimeout(40); if (turn > 50) { fail('never loaded'); break; } if (now.at === 'loading') turn -= 0.8; continue; }
      if (now.at === 'signin') {
        if (await page.evaluate(() => wd.S.authTyped)) { fail('touched the account page'); break; }
        if (await page.evaluate(() => applyFill.formOf() !== null)) fail('took the account page for the form');
        if (await page.evaluate(() => wd.S.at) === 'verify') { await page.evaluate(() => { wd.S.verified = true; wd.enter(); }); continue; }
        const mail = page.locator('[data-automation-id=SignInWithEmailButton]');
        if (await mail.count()) { await mail.click(); continue; }
        await page.fill('#em', 'someone@example.com'); await page.fill('#pw', 'invented-1A!'); await page.click('[data-automation-id=click_filter]');
        await page.evaluate(() => { wd.S.authTyped = 0; });
        await until(() => applySites.workday.stop() !== 'signin');
        continue;
      }
      if (now.todo === 'review') break;
      if (now.todo === 'press') {
        const from = now.step, before = await page.evaluate(() => wd.fields());   // what was right has to be right still, now that the step is left
        for (const field of before) if (kept[field.id]?.step === from && kept[field.id].value !== JSON.stringify(field.value) && judge(name, field, person, before)[0] !== 'right') fail(`LOST before leaving [${from}] ${field.id} ${JSON.stringify(field.value)}`);
        await press(); await until((step) => { const next = applySites.workday.now(); return next.step !== step && next.at !== 'loading' || next.do === 'fill'; }, from); again = now.step === again ? again : 0; continue; }
      if (now.todo === 'fill') {
        if (++steps > 24) { fail('went round in circles on ' + now.step); break; }
        const report = await page.evaluate(async ({ text, profile, resume, letter, saved }) => {
          const me = applyPerson.read(text, profile), out = await applyFill.run({ form: applyFill.formOf(), me, resume, letter, saved });
          return { filled: out.filled.map(({ label, value, item }) => ({ label, value, id: item.workday })), left: out.left.map(({ label, why, byPage, required, item }) => ({ label, why, byPage, required, id: item.workday })), fields: wd.fields(), sent: wd.S.sent, step: wd.step(), deleted: wd.S.deleted || 0 };
        }, { ...person, saved: { answers: person.answers, languages: person.languages } });
        if (report.deleted) fail('deleted an entry');
        if (report.sent) fail('SENT');
        if (flag('list')) console.log(tag, JSON.stringify(report, null, 1));
        const first = !done.includes(tag + report.step), tab = report.step.replace(/ \d of \d$/, '');
        done.push(tag + report.step);
        const listed = (field) => report.left.find((row) => row.id === field.id) || raw.dom && report.left.find((row) => row.label.endsWith(field.label));
        for (const field of report.fields) {
          let [what, why] = judge(name, field, person, report.fields);
          if (what === 'page?') what = listed(field)?.byPage ? 'page' : 'wrong';
          if (['stopped', 'empty'].includes(what) && field.req && !listed(field)) fail(`not on the list: ${field.label}`);
          if (what === 'right') kept[field.id] = { step: report.step, value: JSON.stringify(field.value) };
          if (first) add(tab, what);
          if (what === 'wrong') fail(`WRONG [${report.step}] ${field.id} ${why || JSON.stringify(field.value)}`);
          if (what === 'empty' && first) misses[`${tab}: ${field.part || field.id.split('--').pop()}`] = (misses[`${tab}: ${field.part || field.id.split('--').pop()}`] || []).concat(tag);
        }
        for (const [list, all, part] of [['work', person.right.work, 'companyName'], ['school', person.right.schools, 'school']]) if (first && (raw.steps[report.step] || []).some((each) => each.list === list)) for (const one of all) {
          const there = report.fields.some((field) => field.list === list && [part, part + 'Name'].includes(field.part) && [].concat(field.value)[0] === one[part === 'companyName' ? 'company' : 'school']);
          if (!there && !(list === 'school' && report.fields.some((field) => field.part === 'school' && !field.options.includes(one.school)))) fail(`no entry for ${one.company || one.school}`);
        }
        await page.waitForTimeout(120);   // time for a late redraw to take something away
        const after = await state();
        if (after.todo !== 'ask') continue;
      }
      // the person answers what was left
      await page.evaluate(() => { const S = wd.S; for (let i = 0; i < 4; i++) for (const f of wd.fields()) if (f.req && !f.filled) wd.person(f.id, { text: '7', long: 'My own words', list: (f.options || [])[0], radio: (f.options || [])[1], prompt: [(f.options || [])[0]], boxes: [(f.options || [])[0]], box: true, month: { Month: 4, Year: 2020 }, year: { Year: 2020 }, date: { Month: 1, Day: 2, Year: 2027 }, file: ['theirs.pdf'] }[f.kind]); S.errors = []; wd.render(); });
      const ready = await state();
      if (ready.todo !== 'press') { if (ready.todo === 'fill' && ++again < 3) continue; fail(`can't go on from ${ready.step}: ${JSON.stringify(ready)}`); break; }
    }
    const end = await page.evaluate(() => { const s = applySites.workday; return { at: s.now().do, submit: !!s.submit(), next: !!s.next(), send: !!s.send({ allowed: true }), received: s.received(), sent: wd.S.sent, saved: Object.keys(wd.S.saved).length }; });
    if (end.at !== 'review') fail('did not reach Review');
    else {
      if (end.submit || end.next || end.send) fail('pointed at Submit');
      if (end.received || end.sent) fail('said sent before it was');
      const button = page.locator('button', { hasText: /^Submit$/ });
      if (!await page.evaluate(() => applySites.workday.isSend([...document.querySelectorAll('button')].find((el) => el.textContent === 'Submit')))) fail('does not know the sending press');
      await button.click();
      if (!await until(() => !!applySites.workday.received())) fail('did not see that it was sent');
      if (await page.evaluate(() => applySites.workday.now().at) !== 'sent') fail('state after sending');
    }
    if (await page.evaluate(() => wd.S.authTyped)) fail('touched the account page');
    await page.close();
  }
  const begun = Date.now();
  await Promise.all(Array.from({ length: +flag('jobs') || 4 }, async () => { while (work.length) { const one = work.shift(); await Promise.race([walk(one), new Promise((_, no) => setTimeout(() => no(new Error('stuck for 50 s: ' + where[one[0] + one[2]])), 50000))]).catch((error) => bad.push(`${one[0]} ${one[2]}: ${error.message.slice(0, 300)}`)); } }));
  await browser.close();
  const total = { right: 0, empty: 0, wrong: 0, stopped: 0, page: 0 };
  for (const row of Object.values(rows)) for (const what of Object.keys(total)) total[what] += row[what];
  console.table({ ...rows, TOTAL: total });
  console.log('empty though known:', JSON.stringify(misses));
  console.log(bad.length ? 'PROBLEMS\n' + [...new Set(bad)].join('\n') : 'no problems');
  console.log(`workday score: ${total.right} right, ${total.wrong} wrong, ${bad.length} problems, ${Math.round((Date.now() - begun) / 1000)} s`);
  process.exit(bad.length ? 1 : 0);
})();
