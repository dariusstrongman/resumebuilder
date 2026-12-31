// Workday, the form part: whole practice applications (extension/tests/apply/workday/practice.cjs) through the real runner and the person's own card. What is checked: every step
// is saved with true answers, what we don't know is asked and never guessed, it ends on Review, and no Submit ever reaches the company. An account page is only recognised.
//   sh test/no-way-out.sh node test/workday.test.mjs [asks,fills,stops,errors,crash,off]      OUT=folder: a picture of every step
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { report, until, uuid, world } from './kit.mjs';
const require = createRequire(import.meta.url), P = require('../../extension/tests/apply/workday/practice.cjs'), { people } = P;
const only = process.argv[2]?.split(','), t = report('workday ' + (only || '')), OUT = process.env.OUT;
const w = await world({ slots: 4, modes: { review: { open: true } }, switches: { workday: { server: 'on', why: 'test' } } }), pages = new Map(), told = {}, opened = {};
w.company.copy = (url, { method, body }) => {
  if (method === 'POST' && url.pathname.startsWith('/practice-')) { const said = JSON.parse(body); (told[said.job] ||= []).push(said); return '{}'; }
  const doc = pages.get(url.pathname);
  if (doc) opened[url.pathname] = (opened[url.pathname] || 0) + 1;
  return doc || null;
};
let n = 0; const shots = [];
const picture = async (session, name) => { if (!OUT) return; fs.mkdirSync(OUT, { recursive: true }); for (const width of [1440, 390]) { await session.page.setViewportSize({ width, height: 900 }); await session.page.screenshot({ path: `${OUT}/${session.job.name || ''}${name}-${width}.png`, fullPage: true }).catch(() => {}); } await session.page.setViewportSize({ width: 1280, height: 900 }); };
const runner = await w.runner({ mostWaiting: 8, hooks: { turning: async (session) => { if (session.held.row.person === OUT_FOR) await picture(session, 'step-' + (session.job.pages || 0)); } } });
let OUT_FOR = '';
async function start(name, who, more = {}) {
  const form = P.form(name, ++n), person = people[who], no = 500 + n, me = 'person-' + n, path = new URL(form.url).pathname + '/apply/applyManually';
  pages.set(path, P.html(form));
  w.person(me, { mode: 'review' });
  const add = (id = no) => w.store.add(me, { id: uuid(id), url: form.url, title: 'Dispatch Coordinator', company: 'Harbor Co', resume: person.resume, letter: person.letter, resumeText: person.text, profile: { firstName: person.first, lastName: person.last, email: person.email, phone: person.phone, city: person.city, state: person.state, country: 'US' }, country: 'US', here: person.here, answers: [], approvedAt: Date.now() }, { facts: { ...person.facts, ...more.facts } });
  const said = await add(); if (!said.ok) throw new Error(`${name} not taken: ${said.reason}`);
  const all = () => told[path] || [], job = { name, who, person, no, me, path, add, all, saves: () => all().filter((each) => each.what === 'save'), sent: () => all().filter((each) => each.what === 'SUBMIT').length, session: () => [...runner.sessions.values()].find((each) => each.job.id === uuid(no)) };
  return job;
}
const waits = (job, ms = 100000) => until(() => { const now = w.state(job.no); return now && (now.wait === 'review' && !w.job(job.no).row.go || now.wait === 'live' || w.engine.DONE.has(now.step) && !now.wait) && now; }, ms).then((now) => now || w.state(job.no));
// the person at their card: answers what is asked, ticks and signs for themselves
const REPLY = (each) => each.kind === 'date' ? '2027-02-01' : each.kind === 'many' ? [each.options.at(-1)] : each.options.length ? each.options.find((one) => /^no\b/i.test(one)) || each.options[0] : /^postal code/i.test(each.ask) ? '62704' : /address/i.test(each.ask) ? '12 Alder Street' : 'In my own words.';
async function walk(job, most = 9) {
  const asked = [], agreed = [], cards = []; let s;
  for (let turn = 0; turn < most; turn++) {
    s = await waits(job);
    if (s.wait !== 'review') break;
    const { card } = s.job, answers = Object.fromEntries(card.asks.map((each) => [each.ask, each.now || REPLY(each)]));
    asked.push(...card.asks.map((each) => ({ ask: each.ask, said: answers[each.ask], options: each.options, now: each.now }))); agreed.push(...card.agreements.map((each) => each.ask)); cards.push(card);
    const signed = card.agreements.map((each) => each.kind === 'tick' ? true : each.kind === 'pick' ? each.options[0] : each.kind === 'day' ? new Date().toLocaleDateString('en-CA') : job.person.name);
    const said = await w.send(job.no, { answers, agreed: signed, person: job.me });
    if (!said.ok) { t.ok(false, `${job.name} ${job.who}: their answers were not taken`, [said, card.asks, card.stops]); break; }
  }
  return { ...s, asked, agreed, cards };
}
const bare = (text) => String(text).replace(/\s*\*$/, '').trim(), flat = (value) => Array.isArray(value) ? value.join(', ') : value && typeof value === 'object' ? [value.Month, value.Day, value.Year].filter(Boolean).join('/') : String(value ?? '');
// what the company's page saved, against the key: ours has to be right, everything else has to be what the person said
function check(job, out) {
  const wrong = [], open = [];
  for (const { step, data } of job.saves()) for (const field of data) {
    const full = { ...field, kind: typeof field.value === 'boolean' ? 'box' : '' , entry: field.list ? field.index : undefined }, all = data.map((each) => ({ ...each, entry: each.list ? each.index : undefined })), what = P.judge(full, job.person, all);
    if (what === 'right' || what === 'page' || what === 'theirs') { if (field.req && P.empty(full)) open.push([step, field.label]); continue; }
    const mine = out.asked.find((each) => bare(each.ask).endsWith(field.label) && (flat(field.value) === flat(each.said) || flat(field.value).toLowerCase() === flat(each.now || '-').toLowerCase() || /^2027-02-01$/.test(each.said) && flat(field.value) === '2/1/2027')), vow = out.agreed.some((ask) => ask.includes(field.label));
    if (!mine && !vow && !(what === 'foreign' && job.name === 'reads')) wrong.push([step, field.label, field.value, what]);
  }
  return { wrong, open };
}
const atReview = (s) => s.step === 'needs' && s.code === 'at-review' && !s.wait && /up to the review page/.test(s.why);
const names = (out) => out.asked.map((each) => bare(each.ask)).join(' | ');
const cases = {
  async asks() {
    const jobs = await Promise.all([start('whole', 'bettina'), start('theirs', 'delphine')]);
    OUT_FOR = jobs[0].me;
    const [whole, hard] = await Promise.all(jobs.map((job) => walk(job)));
    for (const [job, out] of [[jobs[0], whole], [jobs[1], hard]]) {
      const { wrong, open } = check(job, out), steps = P.FORMS[job.name].flow.slice(0, -1);
      t.ok(atReview(out), `${job.name}: ends on Review with everything filled in, and says that nothing was sent`, { ...out, cards: undefined });
      t.ok(job.saves().map((each) => each.step).join() === steps.join(), `${job.name}: every step was saved once, in order`, job.saves().map((each) => each.step));
      t.ok(!wrong.length && !open.length, `${job.name}: every answer is the person's own or known for sure`, { wrong, open, asked: out.asked });
      t.ok(!job.sent() && opened[job.path] <= 2, `${job.name}: no Submit, and the page was opened once more at most, before any Next`, [job.sent(), opened[job.path]]);
      t.ok(out.job.plan?.length > 12 && out.job.plan.some(([, value]) => value === job.person.first), `${job.name}: what stands in the form is kept with the job`, out.job.plan);
    }
    t.ok(/Why do you want to work here/.test(names(whole)) && /available to start/.test(names(whole)) && !/authorized|sponsorship|18 years|driver/.test(names(whole)), 'an unknown required question is asked, a known one is not', names(whole));
    const vow = whole.cards.flatMap((card) => card.agreements)[0];
    t.ok(/^Terms and Conditions\nI attest .*accurate\.\nYes, I have read/.test(vow?.text || '') && !/step \d|Gender|Back/.test(vow.text), 'the card shows the words of the agreement and nothing else', vow);
    t.ok(whole.agreed.some((ask) => /terms and conditions/.test(ask)), 'the terms are theirs to tick', whole.agreed);
    t.ok(['felony', 'accommodation', 'asked to resign', 'unable to work weekends', 'emergency contact'].every((word) => names(hard).includes(word)) && !hard.cards.some((card) => card.plan.some(([ask, value]) => value && /felony|accommodation because|asked to resign/.test(ask) && !hard.asked.some((each) => each.ask === ask))), 'criminal record, health and questions turned round: asked', names(hard));
    const saved = (job, label) => job.saves().flatMap((each) => each.data).find((field) => field.label === label)?.value;
    t.ok(saved(jobs[0], 'Gender') === 'Female' && saved(jobs[0], 'Race/Ethnicity') === 'Hispanic or Latino', 'voluntary questions: what the person chose', [saved(jobs[0], 'Gender'), saved(jobs[0], 'Race/Ethnicity')]);
  },
  async fills() {
    const jobs = await Promise.all([start('reads', 'jolene'), start('file', 'nadia'), start('stubborn', 'emeka'), start('short', 'cy', { facts: { gender: 'ask' } })]);
    const outs = await Promise.all(jobs.map((job) => walk(job)));
    jobs.forEach((job, i) => { const out = outs[i], { wrong, open } = check(job, out); t.ok(atReview(out) && !job.sent() && !wrong.filter(([, label]) => !(job.name === 'short' && label === 'Gender')).length && !open.length, `${job.name}: to Review, 0 wrong, nothing sent`, { step: out.step, code: out.code, why: out.why, asks: out.job.asks, stops: out.cards.map((card) => card.stops), wrong, open, steps: job.saves().map((each) => each.step) }); });
    const all = (job) => job.saves().flatMap((each) => each.data), value = (job, label) => all(job).find((field) => field.label === label)?.value;
    for (const job of jobs.slice(0, 3)) t.ok([value(job, 'Gender'), value(job, 'Race/Ethnicity'), value(job, 'Veteran Status')].every((each) => each === P.NO), `${job.name}: nothing chosen in the settings, so "${P.NO}"`, [value(job, 'Gender'), value(job, 'Race/Ethnicity')]);
    t.ok(!value(jobs[3], 'Gender') && value(jobs[3], 'Veteran Status') === P.NO, '"Ask me each time": an optional one is left alone, not declined over their head', [value(jobs[3], 'Gender'), value(jobs[3], 'Veteran Status')]);
    t.ok(value(jobs[0], 'First Name') === 'Jolene' && all(jobs[0]).filter((field) => field.part === 'companyName').map((field) => field.value).join().includes('Mango Dental,Plum Street Diner'), 'what the site read wrong out of the resume is put right', all(jobs[0]).filter((field) => field.part === 'companyName').map((field) => field.value));
  },
  async stops() {
    for (const [names_, word] of [[['account', 'social', 'signedout'], /make an account first/], [['code'], /asks for a code/], [['captcha'], /if you are a person/]]) {
      const jobs = await Promise.all(names_.map((name) => start(name, 'kestrel'))), outs = await Promise.all(jobs.map((job) => walk(job)));
      jobs.forEach((job, i) => { const s = outs[i]; t.ok(s.step === 'needs' && !s.wait && word.test(s.why) && /Nothing was sent|was not submitted/.test(s.why) && !job.sent() && opened[job.path] <= 2, `${job.name}: recognised, stopped with a plain message, no page held open`, { step: s.step, code: s.code, why: s.why, wait: s.wait, opened: opened[job.path] }); });
      t.ok(!w.told.some(([person, , code]) => jobs.some((job) => job.me === person) && /live/.test(code)) && jobs.every((job) => job.saves().length === (job.name === 'signedout' ? 2 : 0)), `${names_}: nothing was typed or saved there`, jobs.map((job) => job.saves().length));
    }
  },
  async errors() {
    const jobs = await Promise.all([start('refuses', 'farrah'), start('broken', 'otto'), start('oddreview', 'tobiah')]), [phone, broken, odd] = await Promise.all(jobs.map((job) => walk(job)));
    t.ok(phone.step === 'needs' && phone.code === 'refused' && /Phone Number.*right format/.test(phone.why) && jobs[0].saves().length === 0 && jobs[0].all().filter((each) => each.what === 'errors').length === 1, 'the site turns a value down on Next: noticed at once, in its own words, and not pressed again', { why: phone.why, code: phone.code, all: jobs[0].all().map((each) => each.what) });
    t.ok(broken.step === 'needs' && broken.code === 'refused' && /Something went wrong/.test(broken.why), 'the site can not save: said so', [broken.code, broken.why]);
    t.ok(odd.step === 'needs' && odd.code !== 'at-review' && !jobs[2].sent(), 'a last page under a name we don\'t know: its Submit is not pressed either', [odd.code, odd.why]);
  },
  async crash() {
    const job = await start('short', 'quentin'), first = await waits(job);
    t.ok(first.wait === 'review', 'it waits with a question', first);
    for (let turn = 0; turn < 3 && !job.saves().length; turn++) { const { card } = (await waits(job)).job; await w.send(job.no, { answers: Object.fromEntries(card.asks.map((each) => [each.ask, REPLY(each)])), agreed: [], person: job.me }); await until(() => job.saves().length, 40000); }
    await until(() => w.state(job.no).job.pages >= 1 && job.session()?.browser, 5000);
    await job.session().browser.close();
    const s = await until(() => { const now = w.state(job.no); return w.engine.DONE.has(now.step) && now; }, 60000);
    t.ok(s?.step === 'needs' && !/may have been sent|already applied/i.test(s.why) && !job.sent(), 'the browser dies after a Next: never "it may have been sent", because no Next of Workday sends', { step: s?.step, code: s?.code, why: s?.why });
  },
  async off() {
    const real = JSON.parse(fs.readFileSync(new URL('../switches.json', import.meta.url)));
    t.ok(real.workday.server === 'chrome' && JSON.parse(fs.readFileSync(new URL('../../extension/src-apply/switches.json', import.meta.url))).workday.autopilot === false, 'the real switches: Workday is not on for the server, and not for Autopilot', real.workday);
    w.store.setSwitch('workday', real.workday.server, real.workday.why);
    const job = await start('short', 'abel').catch((error) => ({ refused: error.message })), s = job.refused ? null : await waits(job, 30000);
    t.ok(job.refused || s.step === 'needs' && /chrome-only|server-off/.test(s.code) && !opened[job.path], 'with them nothing is opened at all', job.refused || [s.code, s.why]);
    w.store.setSwitch('workday', 'on', 'test');
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.includes(name)) await work();
t.ok(!Object.values(told).flat().some((each) => each.what === 'SUBMIT'), 'over all of it: not one Submit');
t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
await w.shut();
process.exit(t.end() ? 1 : 0);
