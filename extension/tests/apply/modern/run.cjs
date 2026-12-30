// Fills every rebuilt form for the invented people and compares with keys written before the adapters: ../sites/<id>/key.json, saved.json, history.json.
//   node run.cjs ashby [first|second|form-name] [--mode=plain,slow,redraw,rewrite,odd,lose,abroad] [--who=robin] [--list] [--break]
// --break swaps names and mail addresses: the score has to fail, or it could not see a mistake.
// right: what a careful person would put. empty: known, but left to the person. wrong: anything else we put there. yours: rightly left to the person.
const { chromium } = require('playwright');
const { read, site, code, bundle, lists, open } = require('./kit.cjs');
// what a saved answer in saved.json also says, written by hand for every wording on these forms. Anything else that goes in under "leave" is wrong
const CARRIED = { devon: { 'Are you willing to relocate for this position?': 'Yes' }, robin: { 'Are you willing to relocate for this position?': 'No', 'Are you authorized to work in the U.S.?': 'Yes', 'Are you authorized to work in the US?': 'Yes', 'Are you legally authorized to work in the US?': 'Yes',
  'Are you currently authorized to work lawfully in the United States?': 'Yes', "Do you have a valid Driver's License?": 'Yes', "Do you have a valid driver's license?": 'Yes', 'Do you have a valid drivers license?': 'Yes', 'Will you now or in the future require sponsorship to work in the US?': 'No',
  'Do you now, or will you in the future, need sponsorship from an employer in order to obtain, extend or renew your authorization to work in the US?': 'No', 'This position requires candidates to be 18 years of age or older. Do you meet this requirement?': 'Yes' } };
const people = require('../people.cjs'), saved = read(__dirname + '/saved.json'), history = read(__dirname + '/history.json');
const id = process.argv[2], flag = (name) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.split('=')[1].split(',');
const only = process.argv.slice(3).filter((arg) => !arg.startsWith('--')), LIST = process.argv.includes('--list');
const modes = flag('mode') || ['plain'], whos = flag('who') || Object.keys(people);
const shapes = read(site(id, 'shapes.json')), key = read(site(id, 'key.json')), all = lists(id), scripts = code(id), js = bundle(id);
if (process.argv.includes('--break')) { const at = scripts.findIndex((text) => text.includes("case 'last': return text(me.last)")); if (at < 0) throw new Error('the mistake was not placed'); scripts[at] = scripts[at].replace("case 'last': return text(me.last)", "case 'last': return text(me.first)").replace('case \'email\':', 'case \'email\': return text(\'wrong@example.com\'); case \'email2\':'); }
const flat = (text) => String(text).toLowerCase().replace(/\s+/g, ' ').replace(/^[\s*]+|[\s*]+$/g, '').trim(), same = (a, b) => flat(a) === flat(b);
const digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const WRONG = { first: 'Dispatch', last: 'Coordinator', full: 'Dispatch Coordinator', email: 'wrong@example.com' };   // what a site's own resume reader typically makes of a headline
const MODES = { plain: {}, slow: { slow: 900, late: 1200 }, redraw: { redraw: [900, 2600] }, rewrite: { rewrite: [700, 2600], parse: true }, odd: { odd: true }, lose: { lose: true }, abroad: { country: ['GB', '+44'] } };
(async () => {
  const browser = await chromium.launch(), work = [], totals = {}, wrongs = [], misses = {}, quiet = [];
  for (const mode of modes) for (const [name, shape] of Object.entries(shapes)) {
    if (only.length && !only.includes(shape.from) && !only.includes(name)) continue;
    for (const who of whos) work.push(async () => {
      const person = people[who], sum = totals[`${mode} ${shape.from}`] ||= { forms: 0, right: 0, empty: 0, wrong: 0, yours: 0, 'page wrote, on the list': 0 }, tag = `${name} ${who} ${mode}`;
      sum.forms++;
      const page = await open(browser, { id, shape, js, all, scripts, hostile: MODES[mode], late: MODES[mode].late });
      const out = await page.evaluate(async ({ text, profile, resume, letter, answers, hostile, wrong }) => {
        for (const at of hostile.redraw || []) setTimeout(() => window.redraw(), at);
        const timers = (hostile.rewrite || []).map((at) => setTimeout(() => wrong.forEach(([i, value]) => window.pageWrites(i, value)), at));
        let form;
        for (let i = 0; i < 80 && !(form = applyFill.formOf()); i++) await new Promise((done) => setTimeout(done, 100));
        if (!form) return { none: true };
        const report = await applyFill.run({ form, me: applyPerson.read(text, profile), resume, letter, answers });
        timers.forEach(clearTimeout);
        if (hostile.rewrite) wrong.forEach(([i, value]) => window.pageWrites(i, value));   // and once more after we were done
        await new Promise((done) => setTimeout(done, 300));
        const lost = await applyFill.look?.();   // the look before the page is left
        return { filled: report.filled.map(({ label, value }) => ({ label, value })), left: report.left.map(({ label, why, required, byPage }) => ({ label, why, required: !!required, byPage: !!byPage })), truth: window.truth(), sent: window.sent, touched: window.touched || [], proof: applyProof.read(applyFill.site, location.href), lost };
      }, { ...person, answers: saved.answers[who], hostile: MODES[mode], wrong: shape.fields.map((field, i) => [i, WRONG[key[name][i]]]).filter(([, value]) => value) });
      if (LIST) console.log(tag, JSON.stringify(out, null, 1));
      for (const error of page.errors) wrongs.push(`${tag} page error ${error}`);
      if (out.none) { wrongs.push(`${tag} no form`); return page.done(); }
      if (out.sent) wrongs.push(`${tag} SENT`);
      if (out.proof) wrongs.push(`${tag} read as received: ${out.proof}`);
      if (out.touched.length) wrongs.push(`${tag} touched ${out.touched}`);
      const bad = (text) => { sum.wrong++; wrongs.push(`${tag} ${text}`); }, miss = (kind, label) => { sum.empty++; misses[`${kind}: ${label.slice(0, 80)}`] = (misses[`${kind}: ${label.slice(0, 80)}`] || 0) + 1; };
      shape.fields.forEach((field, i) => {
        if (field.when) { const parent = shape.fields.findIndex((each) => each.name === field.when[0]); if (!String(out.truth[parent]).split('; ').some((each) => field.when[1].some((text) => same(text, each)))) { if (out.truth[i]) bad(`[${field.label}] filled though the page does not ask it`); return; } }
        const value = out.truth[i], own = saved.right[who]?.[name]?.[i], kind = key[name][i];
        const listed = out.left.some((each) => flat(each.label) === flat(field.label) || flat(each.label).startsWith(flat(field.label)));
        const block = field.kind === 'jobs' || field.name === 'experience' ? 'jobs' : field.kind === 'schools' || field.kind === 'EducationHistory' || field.name === 'education' ? 'schools' : '';
        if (block) {
          let want = history[who][block];
          if (field.edu && !field.edu.isRepeatable) want = want.slice(0, 1);
          const have = value ? JSON.parse(value) : [];
          have.forEach((entry) => { if (entry.page) { sum['page wrote, on the list']++; if (!listed) quiet.push(`${tag} [${field.label}] made by the page, not on the list`); return; }
            const goal = want.find((each) => each[block === 'jobs' ? 'title' : 'school'].some((text) => same(text, entry[block === 'jobs' ? 'title' : 'school'])));
            const off = !goal ? 'no such entry' : Object.keys(goal).find((part) => part === 'current' ? entry.current && !goal.current : entry[part] && !goal[part].some((text) => same(text, entry[part])));
            if (off) bad(`[${field.label}] ${off}: ${JSON.stringify(entry)}`); else sum.right++; });
          if (have.length > 1 && have.map((entry) => want.findIndex((each) => same(each[block === 'jobs' ? 'title' : 'school'][0], entry[block === 'jobs' ? 'title' : 'school']))).some((at, n, line) => n && at < line[n - 1])) bad(`[${field.label}] wrong order`);
          for (let n = have.length; n < want.length && !have.some((each) => each.page); n++) miss('history', field.label);
          if (!have.length && !listed && want.length) quiet.push(`${tag} [${field.label}]`);
          return;
        }
        if (own !== undefined) {   // the person's saved answer to this very question
          const now = value ? value.split('; ').sort() : [], goal = [].concat(own).sort();
          if (!now.length) return miss('saved', field.label);
          return now.length === goal.length && now.every((each, n) => same(each, goal[n]) || (/^[\d,.]+$/.test(each) && each.replace(/,/g, '') === goal[n])) ? sum.right++ : bad(`[${field.label}] (saved) got ${JSON.stringify(value)}`);
        }
        const other = kind === 'leave' && value && CARRIED[who]?.[field.label.replace(/[*\u2731]/g, '').trim()];   // one saved answer, asked again in other words
        if (other) return same(value, other) ? sum.right++ : bad(`[${field.label}] (carried over) got ${JSON.stringify(value)}`);
        const right = { ...person.right, highestEducation: [...(person.right.highestEducation || []), ...(who === 'robin' ? ['College - Bachelor of Arts'] : who === 'devon' ? ['College - Master of Business Administration'] : [])] };
        const want = kind === 'leave' ? null : right[kind]?.length ? right[kind] : null;
        if (!value) { if (want) miss(kind, field.label); else sum.yours++; if (field.required && !listed && !field.hidden) quiet.push(`${tag} [${field.label}]`); return; }
        if ((field.preset === value && !(want || []).some((each) => same(each, value))) || (field.name === 'address' && value === 'Paris, France')) { sum['page wrote, on the list']++; if (!want && !out.left.some((each) => each.byPage && flat(each.label).startsWith(flat(field.label)))) quiet.push(`${tag} [${field.label}] written by the page, not on the list`); return; }
        const ok = want && (kind === 'phone' ? want.some((each) => digits(each) === digits(value)) : want.some((each) => same(each, value))) || (kind === 'city' && person.right.cityState.some((each) => same(each, value)) && ['city', 'Location'].includes(field.kind));
        if (ok) sum.right++; else bad(`[${field.label}] (${kind}) got ${JSON.stringify(value)}`);
      });
      await page.done();
    });
  }
  const jobs = work.length;
  await Promise.all(Array.from({ length: 10 }, async () => { while (work.length) await work.shift()().catch((error) => wrongs.push('test broke: ' + error.message.slice(0, 300))); }));
  await browser.close();
  console.log(id, jobs, 'runs'); console.table(totals);
  console.log('empty though known:', JSON.stringify(misses, null, 1));
  console.log('required, empty, and NOT on the person\'s list:', quiet.length ? `${quiet.length}\n` + quiet.slice(0, 30).join('\n') : 'none');
  console.log('WRONG:', wrongs.length ? wrongs.slice(0, 40).join('\n') + (wrongs.length > 40 ? `\n... ${wrongs.length}` : '') : 'none');
  process.exitCode = wrongs.length || quiet.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
