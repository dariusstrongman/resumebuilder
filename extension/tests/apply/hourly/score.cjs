// Fills every rebuilt Phenom, UKG and Apploi form for every invented person, step by step, and compares what the page holds with the answer key.
//   node score.cjs phenom|ukg|apploi|adp|dayforce [first|second|form-name] [--stock] [--hostile=slow,redraw,revert,labels,extra,typed] [--list] [--json=file]
// --stock: the engine as it is in src-apply today. Without it: the engine with the changes in engine/changes.cjs, applied in memory.
// Needs: npm i playwright esbuild react@18 react-dom@18
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { fill, person: personChange } = require('./engine/changes.cjs');
const id = process.argv[2], flag = (name) => process.argv.find((arg) => arg.startsWith('--' + name))?.split('=')[1];
const here = (file) => path.join(__dirname, '../sites', id, file), read = (file, or) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : or;
const shapes = read(here('shapes.json')), key = read(here('key.json')), common = read(here('common.json')), people = require('./people.cjs');
const only = process.argv.slice(3).filter((arg) => !arg.startsWith('--')), STOCK = process.argv.includes('--stock'), LIST = process.argv.includes('--list');
const hostile = Object.fromEntries((flag('hostile') || '').split(',').filter(Boolean).map((name) => [name, true]));
const source = (file) => fs.readFileSync(path.join(__dirname, '../../../src-apply/apply', file), 'utf8');
const code = STOCK ? [source('person.js'), source(`sites/${id}.js`), source('fill.js')] : [personChange(source('person.js')), source(`sites/${id}.js`), fs.readFileSync(path.join(__dirname, 'engine/more.js'), 'utf8'), fill(source('fill.js'))];
const lists = { school: [...read(path.join(__dirname, '../lists.json')).school, 'Willow State University', 'Willow State University of Nursing', 'Fairlane High School'] };
const STATES = Object.entries({ AL: 'Alabama', AR: 'Arkansas', DC: 'District of Columbia', IL: 'Illinois', KS: 'Kansas', OR: 'Oregon', TX: 'Texas', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia' }).map(([value, label]) => ({ value, label }));
const flat = (text) => String(text ?? '').toLowerCase().replace(/\s+/g, ' ').trim(), same = (a, b) => flat(a) === flat(b), digits = (text) => String(text).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// what the page's own resume reader makes of the file: jobs in another order, a company cut off, wrong dates, an old phone number
function misread(person) {
  const mmyy = (when) => when && !/-00$/.test(when) ? `${when.slice(5)}/${when.slice(0, 4)}` : '';
  const jobs = person.jobs.map((job) => ({ title: job.title, company: job.company, duties: job.duties, start: mmyy(job.start), end: mmyy(job.end) }));
  jobs[0] = { ...jobs[0], company: jobs[0].company.slice(0, -3), start: '01/2015', end: '12/2025' };
  return { first: person.text.split(/\s/)[0], last: 'Resume', city: 'Springfield Gardens', phone: '5550100999', jobs: jobs.length > 1 ? [jobs[1], jobs[0], ...jobs.slice(2)] : jobs, schools: person.schools.map((one) => ({ school: one.school.slice(0, -2), degree: one.kind === 'bachelor' ? "Master's Degree" : "Bachelor's Degree", end: '2011' })) };
}

// ---- the answer key put into words for one person. null: any answer of ours is wrong ----
const DEGREE = { highschool: /^high school( diploma)?( or ged|\/ged)?( \(\+\d+ years\))?$/i, associate: /^associate'?s( degree)?$/i, bachelor: /^bachelor'?s( degree)?( \(\+\d+ years\))?$/i, mba: /^(mba|master of business administration|master'?s( degree)?( \(\+\d+ years\))?)$/i };
const when = (date, now, whole) => { if (!date) return false; const [y, m, d] = date.split('-'); return [whole && d && `${m}/${d}/${y}`, whole && d && date, !d && m !== '00' && `${m}/${y}`].filter(Boolean).includes(now); };
function right(kind, now, person, question, row) {
  const [head, part] = kind.split('.'), fact = person.facts[kind];
  if (kind === 'leave') return false;
  if (kind === 'saved') { const told = (person.saved.answers || []).filter((one) => same(one.question.replace(/[?:.]/g, ''), question.replace(/[?:.*]/g, ''))); return told.length === 1 && same(told[0].answer, now); }
  if (kind === 'availability') { const all = person.availability; if (!all) return false; const days = MONTHS && ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].filter((day) => all[day]); return now === days.map((day) => `${day} ${all[day].all ? 'all day' : `${all[day].from}-${all[day].to}`}`).join('; ') || same(now.split(', ').sort().join(), days.map((day) => day.slice(0, 3)).sort().join()); }
  if (/^(job|school|cert)$/.test(head)) {
    if (!row) return false;
    if (head === 'job') return { title: () => same(row.title, now), company: () => same(row.company, now), place: () => row.place.some((each) => same(each, now)), duties: () => same(row.duties, now), current: () => !row.end && now === 'Yes', start: () => when(row.start, now), end: () => when(row.end, now),
      startMonth: () => row.start.slice(5) !== '00' && MONTHS[+row.start.slice(5) - 1] === now, startYear: () => row.start.slice(0, 4) === now, endMonth: () => !!row.end && MONTHS[+row.end.slice(5) - 1] === now, endYear: () => row.end?.slice(0, 4) === now }[part]();
    if (head === 'school') return { name: () => same(row.school, now), degree: () => DEGREE[row.kind].test(now), field: () => !!row.field && same(row.field, now), endYear: () => row.done && row.endYear === now, endYearUnlessHighSchool: () => row.done && row.kind !== 'highschool' && row.endYear === now, graduated: () => row.done ? /^(yes|completed)$/i.test(now) : /^no$/i.test(now) }[part]();
    return { name: () => row.names.some((each) => same(each, now)), number: () => same(row.number, now), state: () => !!row.state?.some((each) => same(each, now)), issued: () => when(row.issued, now, true), expires: () => when(row.expires, now, true) }[part]();
  }
  if (part) { const mine = person.licenses.filter((one) => head === 'license' || one.short === head); return mine.length === 1 && right('cert.' + part, now, person, question, mine[0]); }
  if (!fact) return false;
  return kind === 'phone' ? fact.some((each) => digits(each) === digits(now)) : kind === 'startDate' ? when(fact[0], now, true) : fact.some((each) => same(each, now.replace(/^[A-Z]{2} - /, ''))) || kind === 'phoneCode' && now === '🇺🇸 +1 United States';
}
const known = (kind, person, question, row) => {   // would a careful person have had an answer
  const [head, part] = kind.split('.');
  if (kind === 'leave') return false; if (kind === 'saved') return (person.saved.answers || []).some((one) => same(one.question.replace(/[?:.]/g, ''), question.replace(/[?:.*]/g, '')));
  if (kind === 'availability') return !!person.availability;
  if (head === 'job') return !!row && ({ current: !row.end, end: !!row.end, endMonth: !!row.end, endYear: !!row.end, start: !/-00$/.test(row.start), startMonth: !/-00$/.test(row.start) }[part] ?? true);
  if (head === 'school') return !!row && ({ field: !!row.field, endYear: row.done && !!row.endYear, endYearUnlessHighSchool: row.done && row.kind !== 'highschool' }[part] ?? true);
  if (part) { const mine = head === 'cert' ? row ? [row] : [] : person.licenses.filter((one) => head === 'license' || one.short === head); return mine.length === 1 && !!mine[0][part === 'name' ? 'names' : part]; }
  return !!person.facts[kind];
};
const questionOf = (shape, name) => {   // the kind and the words of one field of the page
  const group = name.match(/^(\w+)\[(\d+)\]\.(.+)$/);
  if (shape.pages) {
    if (name === 'optOut') return ['leave', 'I want to opt out from having my resume reviewed by artificial intelligence'];
    if (name === 'resumeFile') return ['resumeFile', 'Resume'];
    const all = shape.pages.flatMap((page) => page.fields), field = group ? all.find((each) => each.id === group[1]).entry.find((each) => each.id === group[3]) : all.find((each) => each.id === name);
    return [name.startsWith('extra.') ? 'leave' : group ? key[shape.name][group[1]][group[3]] : key[shape.name][name], field?.label || name, group && { list: { experienceData: 'jobs', educationData: 'schools', certificateData: 'licenses', workHistory: 'jobs', educationHistory: 'schools' }[group[1]] || group[1], at: +group[2], id: group[3] }];
  }
  if (id === 'apploi') {
    if (group) return [key.common[group[1]][group[3]], group[3], { list: group[1] === 'experience' ? 'jobs' : 'schools', at: +group[2], id: group[3] }];
    if (/^q\d/.test(name)) return [key[shape.name][name.slice(1)], shape.questions.find((one) => one.id === +name.slice(1)).label];
    return [key.common[shape.apply][name], name];
  }
  const editor = name.match(/^(work|school|license)\.(.+)$/);
  if (editor) return [key.common[editor[1]][editor[2]], editor[2], { list: { work: 'jobs', school: 'schools', license: 'licenses' }[editor[1]], at: 0, id: editor[2] }];
  if (/^q\d/.test(name)) return [key[shape.name][name.slice(1)], shape.questions[+name.slice(1)].label];
  return [key.common.contact[name] || key.common.eeo[name] || key.common[name], { Gender: 'Gender', start: 'When can you start?' }[name] || name];
};
const NAMES = { jobs: /^(title|companyName|employer|company|jobTitle)$/, schools: /^(schoolName|otherSchoolName|school)$/, licenses: /^(certificateIssuer|certificateReference|name|certificateNumber|number)$/ };

(async () => {
  const bundle = require('esbuild').buildSync({ entryPoints: [here('render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch();
  const rows = [], notes = [], misses = {}, work = [];
  let sent = 0;
  for (const [name, shape] of Object.entries(shapes)) {
    if (only.length && !only.includes(shape.from) && !only.includes(name)) continue;
    shape.name = name;
    const sum = { form: name, from: shape.from, pages: 0, right: 0, empty: 0, wrong: 0, left: 0, page_wrote: 0, unlisted: 0 };
    rows.push(sum);
    for (const [who, person] of Object.entries(people)) work.push(async () => {
      const page = await browser.newPage();
      page.on('pageerror', (error) => notes.push(`PAGE ERROR ${name} ${who} ${error.message}`));
      await page.route('**/*', (route) => route.request().url().split('&step')[0] === shape.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div></body></html>' }) : route.abort());
      await page.goto(shape.url);
      const [first, ...rest] = person.text.split('\n')[0].replace(/,.*/, '').split(' ');
      await page.evaluate((all) => { window.__form = all; }, { shape, common, lists, STATES, hostile, parsed: misread(person), account: { email: person.facts.email[0], first: person.facts.first?.[0] || first, last: person.facts.last?.[0] || rest.join(' ') } });
      await page.addScriptTag({ content: bundle });
      await page.waitForSelector('html[data-ready]');
      for (const each of code) await page.addScriptTag({ content: each });
      const given = { jobs: [], schools: [], licenses: [] };
      const step = async () => {
        const out = await page.evaluate(async ({ text, profile, resume, letter, saved }) => {
          const me = applyPerson.read(text, profile);
          for (let i = 0; i < 30 && !applyFill.formOf(); i++) await new Promise((done) => setTimeout(done, 100));
          if (!applyFill.formOf()) return { filled: [], left: [], truth: window.truth(), wrote: {}, person: {}, needed: window.needed(), groups: window.groups(), page: window.pageName() };   // a page without a single field
          let report = await applyFill.run({ form: applyFill.formOf(), me, resume, letter, saved });
          if (window.__form.hostile.revert || window.__form.hostile.redraw) await new Promise((done) => setTimeout(done, 3000));
          if (report.recheck) report = await report.recheck();   // once more just before "Next"
          return { filled: report.filled.map(({ label, value }) => ({ label, value })), left: report.left.map(({ label, why }) => ({ label, why })), truth: window.truth(), wrote: { ...window.wrote }, person: { ...window.byPerson }, needed: window.needed(), groups: window.groups(), page: window.pageName() };
        }, person);
        sum.pages++;
        if (LIST) console.log(name, who, JSON.stringify(out, null, 1));
        const norm = (text) => flat(text).replace(/[*?:.!()"\u2731]|optional|required/g, '').replace(/\s+/g, ' ').trim(), listed = out.left.map((each) => norm(each.label).replace(/^your signature /, ''));   // ADP's signature fields are listed as "Your signature: ..."
        // which of the person's jobs, schools or licenses is in each row: the whole row has to be about that one
        const rowOf = {};
        for (const [field, value] of Object.entries(out.truth)) { const [, , spot] = questionOf(shape, field); if (!spot || !person[spot.list]) continue; const at = field.replace(/\.[^.]*$/, '').replace(/\.fromTo$/, ''), row = rowOf[at] ||= { list: spot.list, names: [] }; if (value && NAMES[spot.list].test(spot.id)) row.names.push(value); }
        for (const [, row] of Object.entries(rowOf)) { const all = person[row.list], used = Object.values(rowOf).map((each) => each.one); row.one = all.map((one) => [row.names.filter((value) => [one.title, one.company, one.school, one.number, ...(one.names || [])].some((each) => each && same(each, value))).length, one]).filter(([hits, one]) => hits && !used.includes(one)).sort((a, b) => b[0] - a[0])[0]?.[1]; }
        for (const [, row] of Object.entries(rowOf)) row.one ||= person[row.list].find((one) => !Object.values(rowOf).some((each) => each.one === one) && !given[row.list].includes(one));
        for (const [field, value] of Object.entries(out.truth)) {
          if (out.person[field]) continue;
          const [kind, question, spot] = questionOf(shape, field);
          if (!kind) throw new Error(`no key for ${name} ${field}`);
          const one = spot && person[spot.list] ? rowOf[field.replace(/\.[^.]*$/, '').replace(/\.fromTo$/, '')].one : null;
          if (value && right(kind, value, person, question, one)) { sum.right++; continue; }
          if (value && out.wrote[field] === value) { sum.page_wrote++; const label = shape.pages ? question : { graduated: 'Graduated', startDate: 'Start Date', endDate: 'End Date', start: 'When can you start' }[spot?.id || field]; if (label && !listed.includes(norm(label))) { sum.unlisted++; notes.push(`PAGE'S ANSWER NOT LISTED ${name} ${who} ${field}: ${value}`); } continue; }   // the page wrote it, not we. It has to be on the person's list, below
          if (value) { sum.wrong++; notes.push(`WRONG ${name} ${who} ${out.page} [${field}: ${question}] (${kind}) holds ${JSON.stringify(value)}`); continue; }
          if (known(kind, person, question, one)) { sum.empty++; const miss = `${kind} | ${question}`; misses[miss] = (misses[miss] || 0) + 1; } else sum.left++;
        }
        for (const field of out.needed) if (!listed.includes(norm(field.label)) && !listed.some((each) => each && norm(field.label).startsWith(each))) { sum.unlisted++; notes.push(`NOT LISTED ${name} ${who} ${out.page} ${field.id}: ${field.label}`); }
        for (const { list, one } of Object.values(rowOf)) if (/ukg|dayforce/.test(id) && one) given[list].push(one);
      };
      await step();
      for (let i = 0; i < 12; i++) {
        // the person asks for one more row, as long as the resume has one, and later goes on. We never press either
        const more = await page.evaluate((has) => { const group = window.groups().find((each) => each.count < (has[each.id] || 0)); return group && window.add(group.id) && new Promise((done) => setTimeout(done, 100, true)); }, { experienceData: person.jobs.length, educationData: person.schools.length, certificateData: person.licenses.length, experience: person.jobs.length, education: person.schools.length, work: person.jobs.length, school: person.schools.length, license: person.licenses.length, workHistory: person.jobs.length, educationHistory: person.schools.length });
        if (more) { await step(); if (id === 'ukg') await page.evaluate(() => window.save()); continue; }
        if (!await page.evaluate(() => { window.finish(); return new Promise((done) => setTimeout(() => done(window.go()), 60)); })) break;
        await page.waitForTimeout(250);
        await step();
      }
      sent += await page.evaluate(() => window.sent);
      await page.close();
    });
  }
  const timer = Date.now();
  await Promise.all(Array.from({ length: 8 }, async () => { while (work.length) await work.shift()().catch((error) => notes.push('CRASH ' + error.message.slice(0, 400))); }));
  await browser.close();
  const total = rows.reduce((sum, row) => { for (const part of ['pages', 'right', 'empty', 'wrong', 'left', 'page_wrote', 'unlisted']) sum[part] = (sum[part] || 0) + row[part]; return sum; }, {});
  if (!process.argv.includes('--quiet')) { console.table(rows); console.log('empty though the answer was known:', JSON.stringify(misses, null, 1)); }
  for (const note of [...new Set(notes)].slice(0, 60)) console.log(note);
  console.log(`${id} ${only.join(' ') || 'all'} ${STOCK ? 'engine as it is' : 'engine with the changes'}${flag('hostile') ? ' hostile: ' + flag('hostile') : ''}:`, JSON.stringify(total), 'sent:', sent, `${Math.round((Date.now() - timer) / 1000)} s`);
  if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify({ rows, total, misses, notes, sent }, null, 1));
  process.exitCode = total.wrong || sent || notes.some((note) => /^(CRASH|PAGE ERROR)/.test(note)) ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
