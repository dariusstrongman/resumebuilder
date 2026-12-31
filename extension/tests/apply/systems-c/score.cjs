// Twenty invented people go through every practice form of a system, from the first page to the thank-you, with the extension's own scripts.
//   node score.cjs ashby|smartrecruiters|workable|dayforce [form ...] [--who=abel,cy] [--part=1/2] [--list] [--break] [--json=file]
// right: what a careful person would put. empty: we could have known it. WRONG: anything else we put there. yours: rightly left to the person.
// questions: what the person still has to answer, over all pages. --break puts names in the wrong boxes: then this has to fail.
const { chromium } = require('playwright'), fs = require('fs');
const { forms, END } = require('./forms.cjs'), { people, right, jobsOf, schoolsOf, flat } = require('./people.cjs'), { html } = require('./page.cjs');
const id = process.argv[2], flag = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1], only = process.argv.slice(3).filter((arg) => !arg.startsWith('--')), LIST = process.argv.includes('--list');
const scripts = require('../engine.cjs').code(id, 'proof', 'auto-submit'), [part, parts] = (flag('part') || '1/1').split('/').map(Number), whos = flag('who')?.split(',') || Object.keys(people);
if (process.argv.includes('--break')) { const at = scripts.findIndex((text) => text.includes("case 'last': return text(me.last)")); if (at < 0) throw new Error('the mistake was not placed'); scripts[at] = scripts[at].replace("case 'last': return text(me.last)", "case 'last': return text(me.first)").replace("case 'full': return text(me.full)", "case 'full': return text(me.last)"); }
const digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), bare = (text) => flat(text).replace(/[*\u2731]/g, '').trim();
// what has to come out after Send. "unsure": the job says "Not confirmed" and is never opened again. "person": the page wants something from them
const WANT = { sent: 'received', signin: 'received', account: 'received', fix: 'person', broken: 'person', check: 'person', quiet: 'unsure', expired: 'unsure', draft: 'unsure' };
// Dayforce's own file sees a password box and says sign-in. Nobody has seen its page after a send, so it never says "received"
const want = (end) => id === 'dayforce' && end === 'expired' ? 'person' : id === 'dayforce' && WANT[end] === 'received' ? 'unsure' : WANT[end];

function judge(field, value, person) {
  const kind = field.is;
  if (!field.entry && (kind === 'jobs' || kind === 'schools')) {
    const goal = kind === 'jobs' ? jobsOf(person) : schoolsOf(person), have = value ? JSON.parse(value) : [], head = kind === 'jobs' ? 'title' : 'school', out = [];
    for (const entry of have) { if (entry.page) { out.push(['page', JSON.stringify(entry)]); continue; } const one = goal.find((each) => each[head].some((text) => flat(text) === flat(entry[head]))), off = !one ? 'no such entry' : Object.keys(one).filter((name) => name !== 'year').find((name) => name === 'current' ? !!entry.current && !one.current : entry[name] && !one[name].some((text) => flat(text) === flat(entry[name]))); out.push([off ? 'wrong' : 'right', off ? `${off}: ${JSON.stringify(entry)}` : '']); }
    for (let n = have.length; n < goal.length && !have.some((entry) => entry.page); n++) out.push(['empty']);
    return out.length ? out : [['yours']];
  }
  if (field.entry) return [[value ? 'wrong' : 'yours', 'an entry the person did not add']];
  const good = right(person, kind);
  if (!value) return [[good ? 'empty' : 'yours']];
  if (!good) return [['wrong']];
  const day = value.match(/^(\d\d)\/(\d\d)\/(\d{4})$/), said = day ? `${day[3]}-${day[1]}-${day[2]}` : value;
  return [[(kind === 'phone' ? digits(value) === digits(good[0]) : kind === 'country' ? /^united states( of america)?$/i.test(value) : good.some((each) => flat(each) === flat(said))) ? 'right' : 'wrong']];
}
(async () => {
  const browser = await chromium.launch(), work = [], rows = {}, bad = [], misses = {}, asked = {}, all = forms(id);
  let n = 0;
  for (const form of Object.values(all)) if (!only.length || only.includes(form.name)) for (const who of whos) if (n++ % parts === part - 1) work.push([form, who]);
  async function one([form, who]) {
    const person = people[who], tag = `${form.name} ${who}`, row = rows[form.name] ||= { form: form.name, people: 0, right: 0, empty: 0, wrong: 0, yours: 0, 'page wrote, listed': 0, questions: 0, 'none left': 0, end: '' };
    const context = await browser.newContext(), page = await context.newPage(), arrived = [], origin = new URL(form.url).origin, doc = html(form);
    row.people++;
    page.on('pageerror', (error) => bad.push(`${tag} page error ${error.message.slice(0, 200)}`));
    await page.route('**/*', (route) => { const url = route.request().url(); if (url.startsWith(origin + '/practice-arrived?')) { arrived.push(route.request().postData()); return route.fulfill({ body: '{}' }); } return route.request().isNavigationRequest() && route.request().frame() === page.mainFrame() ? route.fulfill({ contentType: 'text/html', body: doc }) : route.abort(); });
    await page.goto(form.url);
    for (const each of scripts) await page.addScriptTag({ content: each });
    let left = 0, over = null;
    for (let turn = 0; turn < 8 && !over; turn++) {
      const out = await page.evaluate(async ({ text, resume, letter, saved, rewrites }) => {
        const wait = (ms) => new Promise((done) => setTimeout(done, ms)), { site } = applyFill;
        let form;
        for (let i = 0; i < 100 && !(form = applyFill.formOf()); i++) await wait(100);
        if (!form) return { none: document.body.innerText.slice(0, 300) };
        const names = practice.truth().map(([field], i) => [i, { first: 'Dock', last: 'Worker', full: 'Dock Worker' }[field.is]]).filter(([, value]) => value), timers = rewrites && window.pageWrites && names.length ? [700, 2300].map((ms) => setTimeout(() => names.forEach(([i, value]) => window.pageWrites(i, value)), ms)) : [];
        const answers = applyAnswers.maker(saved);
        const report = await applyFill.run({ form, me: applyPerson.read(text), resume, letter, answers, saved: { facts: saved.facts } });
        if (timers.length) await wait(1200);
        await applyFill.look();
        const now = applyFill.formOf() || form, items = applyFill.collect(now), shown = (item) => applyFill.valueNow(item);
        const open = report.left.filter((each) => each.required || each.byPage || each.item?.pledge && !shown(each.item));
        const asks = [...new Set([...open.map((each) => each.label || each.why), ...items.filter((item) => (item.required || item.pledge) && !shown(item) && !(item.kind === 'file' && report.filled.some((each) => /File$/.test(each.key) && each.el.contains(item.el)))).map((item) => item.label), ...applyFill.unread(now, items)])];
        return { asks, filled: report.filled.map(({ label, value }) => [label, value]), truth: practice.truth(), needs: practice.open(), early: practice.arrived, proof: applyProof.read(site, location.href), step: site.step?.() || '', last: !!site.submit(now) };
      }, { ...person, rewrites: form.rewrites });
      if (LIST) console.log(tag, turn, JSON.stringify(out));
      if (out.none !== undefined) { bad.push(`${tag} no form on page ${turn + 1}: ${out.none}`); break; }
      if (out.early || out.proof) bad.push(`${tag} ${out.early ? 'SENT while filling in' : 'read as received before Send: ' + out.proof}`);
      left += out.asks.length;
      const listed = out.asks.map(bare), on = (label) => listed.some((each) => each === bare(label) || each.startsWith(bare(label)) || bare(label).startsWith(each) && each.length > 12);
      for (const ask of out.asks) asked[ask.slice(0, 90)] = (asked[ask.slice(0, 90)] || 0) + 1;
      for (const [field, value] of out.truth) for (const [how, why] of judge(field, value, person)) {
        const wrote = how === 'page' || how === 'wrong' && /^(Dock|Worker|Dock Worker|Springfield Gardens|5550100999)$/.test(value);
        if (wrote) { if (on(field.label)) row['page wrote, listed']++; else { row.wrong++; bad.push(`WRONG ${tag} [${field.label}] the page's own ${value} stands there, and nobody was told`); } continue; }
        row[how]++;
        if (how === 'wrong') bad.push(`WRONG ${tag} [${field.label}] (${field.is}) holds ${JSON.stringify(value)} ${why || ''}`);
        if (how === 'empty') { const miss = `${field.is}: ${field.label}`; misses[miss] = (misses[miss] || 0) + 1; }
      }
      for (const label of out.needs) if (!on(label)) bad.push(`NOT LISTED ${tag} [${label}] is required, empty, and not on the person's list`);
      // Dayforce: the person presses "Add" for each job and school, and we fill in what the new row asks. Its start date wants a day, which no resume tells
      if (id === 'dayforce' && turn === 0 && form.pages[0].pages[0].fields.some((field) => field.entry)) for (const [list, all] of [['workHistory', jobsOf(person)], ['educationHistory', schoolsOf(person)]]) for (let at = 0; at < all.length; at++) {
        const got = await page.evaluate(async ({ list, at, text, saved }) => { window.add(list); await new Promise((done) => setTimeout(done, 150)); const report = await applyFill.run({ form: applyFill.formOf(), me: applyPerson.read(text), answers: applyAnswers.maker(saved) }); return { row: practice.truth().filter(([field]) => field.id.startsWith(`${list}[${at}].`)).map(([field, value]) => [field.id.split('.')[1], value, field.label, field.required]), left: report.left.filter((each) => each.required).map((each) => each.label) }; }, { list, at, ...person });
        const one = all[at], good = { companyName: one.company, jobTitle: one.title, isCurrent: one.current ? ['Yes'] : null, jobDuties: one.duties, schoolName: one.school, major: one.field?.length ? one.field : null, graduated: list === 'educationHistory' && !one.current ? ['Yes'] : null };
        for (const [name, value, label, required] of got.row) { const fits = good[name]; const how = value ? fits?.some((each) => flat(each) === flat(value)) ? 'right' : 'wrong' : fits ? 'empty' : 'yours'; row[how]++; if (how === 'wrong') bad.push(`WRONG ${tag} [${list} ${at}: ${label}] holds ${JSON.stringify(value)}`); if (how === 'empty') misses[`${list}: ${label}`] = (misses[`${list}: ${label}`] || 0) + 1; if (required && !value) { left++; if (!got.left.map(bare).some((each) => each.includes(bare(label)))) bad.push(`NOT LISTED ${tag} [${label}] in ${list} ${at}`); } }
      }
      // the person answers the rest. Then the way on, or the one Send
      over = await page.evaluate(async ({ ms }) => {
        const wait = (time) => new Promise((done) => setTimeout(done, time)), { site } = applyFill, form = applyFill.formOf(), step = site.step?.() || '';
        practice.answerRest();
        const button = applySend.pick(form, site.submit(form));
        if (!button) {
          if (!applySend.next(site.next?.(form))) return { end: 'no way on' };
          for (const end = Date.now() + 9000; Date.now() < end; await wait(100)) if ((site.step?.() || '') !== step && applyFill.formOf()) { await wait(400); return null; }
          return { end: 'the page did not go on' };
        }
        const next = applySend.next(button), old = applySend.send(button, 'token', Date.now() - 1), sent = applySend.send(button, 'token', Date.now() + 9000), again = applySend.send(button, 'token', Date.now() + 9000);
        for (const end = Date.now() + ms; Date.now() < end; await wait(100)) {
          const proof = applyProof.read(site, location.href), stop = site.stop?.(), refused = site.refused?.();
          if (proof || stop || refused) return { end: proof ? 'received' : 'person', proof, stop, refused, guards: !next && !old && sent && !again };
        }
        return { end: 'unsure', guards: !next && !old && sent && !again };
      }, { ms: form.slow ? 4500 : 2200 });
    }
    row.questions += left; if (!left) row['none left']++;
    const goal = want(form.end);
    row.end = over?.end || 'stuck';
    if (over?.end !== goal) bad.push(`END ${tag}: ${over?.end}, should be ${goal} (${END[form.end]}) ${JSON.stringify(over)}`);
    if (over && !over.guards) bad.push(`GUARD ${tag}: ${JSON.stringify(over)}`);
    await page.waitForTimeout(50);
    if (arrived.length !== 1) bad.push(`COUNT ${tag}: arrived ${arrived.length} times`);
    await context.close();
  }
  const start = Date.now(), jobs = work.length;
  await Promise.all(Array.from({ length: +(flag('at') || 10) }, async () => { while (work.length) { const next = work.shift(); await one(next).catch((error) => bad.push(`BROKE ${next[0].name} ${next[1]} ${error.message.slice(0, 300)}`)); } }));
  await browser.close();
  const list = Object.values(rows), total = Object.fromEntries(['people', 'right', 'empty', 'wrong', 'yours', 'page wrote, listed', 'questions', 'none left'].map((name) => [name, list.reduce((sum, row) => sum + row[name], 0)]));
  console.table(list.map((row) => ({ ...row, 'questions each': Math.round(row.questions / row.people * 10) / 10 })));
  console.log('empty though known:', JSON.stringify(misses, null, 1)); if (LIST) console.log('asked:', JSON.stringify(asked, null, 1));
  console.log([...new Set(bad)].slice(0, 60).join('\n') || 'no problems'); if (bad.length > 60) console.log('...', bad.length);
  console.log(`${id}: ${jobs} applications in ${Math.round((Date.now() - start) / 1000)} s`, JSON.stringify(total), `${bad.length} problems, ${total.wrong} wrong`);
  if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify({ id, rows: list, total, misses, asked, bad }, null, 1));
  process.exitCode = bad.length || total.wrong ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
