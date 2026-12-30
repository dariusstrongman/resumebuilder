// How long does a person need for the check? The rebuilt forms of every system go through the real runner; an invented person with every setting and 40
// saved answers answers what is left. Seconds are counted with fixed numbers, not with a stopwatch on people:
// 0.3 s a word to read (200 words a minute), 1.35 s to think, 1.3 s to find and tap, 0.3 s a letter on a phone, 60 s for an answer in own words.
//   sh test/no-way-out.sh node test/sample.mjs [system ...] [--forms=10] [--only=form]     OUT=folder keeps sample.json
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { until, world } from './kit.mjs';
const require = createRequire(import.meta.url), HERE = import.meta.dirname, APPLY = path.join(HERE, '../../extension/tests/apply'), SRC = path.join(HERE, '../../extension/src-apply/apply');
const args = process.argv.slice(2), most = +(args.find((arg) => arg.startsWith('--forms='))?.slice(8) || 10), one = args.find((arg) => arg.startsWith('--only='))?.slice(7), only = args.filter((arg) => !arg.startsWith('--'));
const read = (...parts) => { try { return JSON.parse(fs.readFileSync(path.join(APPLY, ...parts))); } catch (_) { return undefined; } };
const { handover } = require(APPLY + '/unseen/score-unseen.cjs'), { PEOPLE } = await import(APPLY + '/unseen/people.mjs'), esbuild = createRequire(APPLY + '/x.cjs')('esbuild');
// The lists in the copies hold a handful of places, the real ones hold all of them. So this person lives in one that is there
const HOME = { Parma: 'Tacoma', Ohio: 'Washington', '44129': '98402', Cuyahoga: 'Pierce' };
Object.assign(PEOPLE.returner, JSON.parse(JSON.stringify(PEOPLE.returner).replace(/\b(Parma|Ohio|44129|Cuyahoga)\b(?! Community)/g, (each) => HOME[each]).replace(/\bOH\b/g, 'WA').replace(/Cuyahoga Community College/g, 'University of Washington')));
const me = handover(PEOPLE.returner, 40);
Object.assign(me.profile, { street: PEOPLE.returner.address.street, zip: PEOPLE.returner.address.zip });
for (const file of ['person', 'questions-data']) vm.runInThisContext(fs.readFileSync(path.join(SRC, file + '.js'), 'utf8'));
const PICK = { age: '21plus', transport: 'car', crime: 'none', noncompete: 'none', shifts: ['days'], lift: 50, disability: 'no', trans: 'no' }, facts = me.saved.facts;
for (const { id, options, many } of applyQuestionData.SETTINGS) if (facts[id] === undefined || facts[id] === 'ask') { const keys = options && Object.keys(options); if (PICK[id] !== undefined) facts[id] = PICK[id]; else if (keys) facts[id] = keys.includes('yes') ? 'yes' : many ? [keys[0]] : keys[0]; }

const SERVED = ['paycor', 'taleo', 'successfactors', 'icims'], systems = (only.length ? only : fs.readdirSync(APPLY + '/sites').concat('workday'));
const switches = Object.fromEntries(systems.map((id) => [id, { server: 'on', why: 'test' }])), w = await world({ slots: 5, holdMs: 60000, switches, modes: { review: { open: true } } }), pages = new Map(), served = new Map(), places = 'AL Alabama,AZ Arizona,CA California,FL Florida,GA Georgia,IL Illinois,MD Maryland,NY New York,OH Ohio,OR Oregon,TX Texas,VA Virginia,WA Washington'.split(',').map((each) => ({ value: each.slice(0, 2), label: each.slice(3) }));
const pressed = new Set(), SPLIT = /^(oracle|paylocity|smartrecruiters)$/;
w.company.copy = (url) => { if (url.pathname === '/copy-sent') { pressed.add(decodeURIComponent(url.search.slice(1))); return '<p>'; } const at = served.get(url.hostname); if (at) { const got = at.site.respond(url, at.shape, {}, at.state); if (at.state.sent) pressed.add(at.name); return got?.go ? `<script>location.replace(${JSON.stringify(got.go)})</script>` : got || '<p>'; } return pages.get(url.host + url.pathname + url.search) || pages.get(url.host + url.pathname) || null; };
const NEXT = `document.addEventListener('click', (event) => { if (event.composedPath().some((el) => el.dataset?.test === 'footer-next')) window.sent = (window.sent || 0) + 1; const at = event.composedPath().find((el) => el.tagName === 'BUTTON' || el.tagName === 'A' && el.getAttribute('role') === 'button'); if (at && /^(next|continue|save and continue|save & continue)$/i.test((at.innerText || at.value || '').trim()) && window.go && !window.needed?.().length) setTimeout(() => window.go(), 60); });`;
const safe = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
function copies(id) {
  const shapes = id === 'workday' ? require(APPLY + '/workday/shapes.cjs') : read('sites', id, 'shapes.json'), set = shapes.shapes || shapes, names = Object.keys(set), out = [], used = new Set();
  const jobs = [...new Set(names.map((name) => SPLIT.test(id) ? name.replace(id === 'paylocity' ? /-\d+$/ : /-(p\d+|profile|questions)$/, '') : name))].filter((_, i, all) => i % Math.max(1, Math.floor(all.length / most)) === 0).slice(0, most);
  const code = (id === 'workday' ? fs.readFileSync(APPLY + '/workday/page.js', 'utf8') : esbuild.buildSync({ entryPoints: [`${APPLY}/sites/${id}/render.jsx`], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text).replace(/<\/script/g, '<\\/script');
  const given = { common: read('sites', id, 'common.json'), lists: { ...read('lists.json'), ...read('sites', id, 'lists.json') }, STATES: places, account: { email: me.profile.email, first: me.profile.firstName, last: me.profile.lastName }, siteGuess: null };
  jobs.forEach((job, i) => {   // a form of several pages is one job: its "Next" leads to the page after it, and only the last one can be sent
    const steps = names.filter((name) => name === job || SPLIT.test(id) && name.startsWith(job + '-') && /^(p?\d+|profile|questions)$/.test(name.slice(job.length + 1))).map((name) => {
      let { url } = set[name];
      if (id === 'phenom') url = url.replace(/^https:\/\/[^/]+/, 'https://jobs.bswhealth.com');
      if (id === 'greenhouse') url = url.replace(/jobs\/\d+/, 'jobs/' + (5000 + i)); if (id === 'lever') url = url.replace(/\d{4}(\/apply)?$/, String(1000 + i) + '$1'); if (id === 'paylocity') url = url.replace(/\d+$/, String(7100000 + i));
      if (id === 'smartrecruiters') url = url.replace(/[0-9a-f]{4}(\?|\/|$)/, String(1000 + i) + '$1'); if (id === 'oracle') url = url.replace(/\/job\/[^/]+/, '/job/' + (300000 + i));
      return { ...set[name], url };
    });
    const form = applySites[id].open(new URL(steps[0].url)) || steps[0].url;
    if (used.has(form)) return;
    used.add(form);
    const at = new URL(form), html = `<!doctype html><html><head><meta charset="utf-8"><title>Apply</title></head><body style="font:16px Arial;max-width:760px;margin:20px auto"><div id="root"></div><script>const steps = ${safe(steps)}, stepNo = Math.min(+sessionStorage.stepNo || 0, steps.length - 1), shape = steps[stepNo];
      if (location.href !== shape.url && (stepNo || location.href === ${JSON.stringify(form)})) history.replaceState(null, '', shape.url);${id === 'workday' ? "window.__wd = { shape: { ...shape, signin: '' } };" : `window.__form = { shape, ...${safe(given)} };`}${NEXT}
      let was = 0; setInterval(() => { if (!(window.sent > was)) return; was = window.sent; if (stepNo < steps.length - 1) { sessionStorage.stepNo = stepNo + 1; location.reload(); } else fetch('/copy-sent?' + encodeURIComponent(${JSON.stringify(id + '-' + job)})); }, 40);</script><script>${code}</script></body></html>`;
    for (const each of [at, ...steps.map(({ url }) => new URL(url))]) { pages.set(each.host + each.pathname + each.search, html); }
    out.push([job, form]);
  });
  return out;
}
const words = (text) => String(text || '').split(/\s+/).filter(Boolean).length, uuid = () => crypto.randomUUID();
function person(detail, title) {   // one look at one screen
  let s = 1.35 + 0.3 * (words(title) + 8) + 1.3; const answers = {}, agreed = {};   // title, company, place, pay, then Send
  let vow = 0;
  for (const each of detail.asks) {
    s += 1.35 + 0.3 * words(each.ask + ' ' + (each.note || ''));
    if (each.now && (!each.options.length || each.options.includes(each.now))) { answers[each.ask] = each.now; s += 0.3 * words(each.now); continue; }
    if (each.kind === 'many') { answers[each.ask] = [each.options.find((option) => /none|decline|prefer not/i.test(option)) || each.options[0]]; s += 0.3 * Math.min(40, words(each.options.join(' '))) + 1.3; continue; }
    if (each.options.length) { answers[each.ask] = /^county/i.test(each.ask) && each.options.find((option) => /pierce/i.test(option)) || each.options.find((option) => /^(no|none)\b/i.test(option)) || each.options[0]; s += each.options.length <= 8 ? 0.3 * Math.min(30, words(each.options.join(' '))) + 1.3 : 4 + 1.3 * 2; }
    else if (each.kind === 'long') { answers[each.ask] = 'I like this kind of work and I live close by.'; s += 60; }
    else if (each.kind === 'date') { answers[each.ask] = /^(job|school|education|work)/i.test(each.ask) ? '2024-06-03' : '2027-01-04'; s += 5; }
    else { const said = /county/i.test(each.ask) ? 'Pierce' : /state/i.test(each.ask) ? 'Washington' : /city|location/i.test(each.ask) ? 'Tacoma, WA' : /date|when/i.test(each.ask) ? '01/04/2027' : /how many|years|number|salary|pay|\$/i.test(each.ask) ? '5' : 'Robin Vale'; answers[each.ask] = each.max ? said.slice(0, each.max) : said; s += 1.3 + 0.3 * said.length; }
  }
  detail.agreements.forEach((each, i) => { const read = 0.3 * words(each.text); vow += read; s += read + 1.35 + 1.3; agreed[i] = each.kind === 'tick' ? true : each.kind === 'pick' ? each.options.find((option) => /agree|accept|yes|acknowledge/i.test(option) && !/not/i.test(option)) || each.options[0] : each.kind === 'day' ? new Date().toLocaleDateString('en-CA') : 'Robin Vale'; if (each.kind === 'sign') s += 3; });
  return { s, vow, answers, agreed: detail.agreements.map((_, i) => agreed[i]) };
}
async function walk(id, name, form) {
  const who = `${id}-${name}`, key = uuid(), row = { system: id, form: name, screens: 0, seconds: 0, vow: 0, asks: [], agrees: 0, end: '' };
  w.store.person(who, { limit: 25, mode: 'review' });
  const said = await w.store.add(who, { id: key, url: form, title: 'Shift supervisor', company: 'Harbor Co ' + name, resume: me.resume, resumeText: me.text, profile: me.profile, country: 'US', here: me.saved.here, answers: me.saved.given, approvedAt: Date.now(), show: { place: 'Dallas, TX', pay: '$22 an hour' } }, { facts });
  if (!said.ok) return { ...row, end: 'not taken: ' + said.reason };
  for (let turn = 0; turn < 8; turn++) {
    const from = Date.now(), held = await until(() => { const now = w.store.one(key); return now && (now.row.wait && !now.row.go || w.engine.DONE.has(now.row.step)) && !(now.row.wait === 'live' && now.row.live) && now; }, 200000);
    if (!held) { const now = w.store.one(key); return { ...row, end: 'too slow', why: JSON.stringify([now.row.step, now.row.wait, !!now.row.go, now.job.code, now.job.pages, now.job.tries]) + await snap(key) }; }
    if (!turn) row.ready = Math.round((Date.now() - from) / 100) / 10;
    const { row: at, job } = held;
    if (process.env.DEBUG && at.wait !== 'review') console.log(name, await snap(key));
    if (at.wait !== 'review') return { ...row, pressed: pressed.has(`${id}-${name}`), end: at.step + (at.code ? ' ' + at.code : ''), why: job.why, list: job.asks, causes: causes.get(key) };
    const { card } = job, look = person(card, job.title); row.screens++; row.seconds += look.s; row.vow += look.vow; row.asks.push(...card.asks.map(({ ask, kind, options, now }) => ({ ask, kind, options: options.slice(0, 8), byPage: !!now }))); row.agrees += card.agreements.length;
    if (process.env.DEBUG) console.log(name, JSON.stringify([card.asks, look.answers, card.stops]).slice(0, 1800));
    const sent = await w.store.send(who, key, { seal: w.store.cardOf(held).seal, answers: look.answers, agreed: look.agreed });
    if (!sent.ok) return { ...row, end: 'send: ' + sent.reason, list: sent.left };
  }
  return { ...row, end: 'again and again', list: w.store.one(key).job.card?.asks.map(({ ask }) => ask) };
}
const snap = async (key) => { for (const one of w.runners.flatMap((each) => [...each.runner.sessions.values()])) if (one.job.id === key) return String(await one.ask("JSON.stringify([applyFill.report && applyFill.report.left.map((e) => e.label), document.body.innerText.slice(-500)])").catch((e) => e.message)); return ''; };
const causes = new Map();
await w.runner({ mostWaiting: 12, hooks: { detail: ({ job, ...rest }, { why = {}, stops = [] }) => { if (process.env.DEBUG) snap(job.id).then((now) => console.log('snap', job.id, now.slice(0, 1500))); const at = causes.get(job.id) || {}; causes.set(job.id, at); for (const each of stops) at[each] = why[each] || 'agreement we cannot show in full'; } } });
const rows = [];
for (const id of systems) {
  vm.runInThisContext(fs.readFileSync(path.join(SRC, 'sites', id + '.js'), 'utf8'));
  let list;
  if (SERVED.includes(id)) {
    const site = require(`${APPLY}/sites/${id}/page.js`), shapes = require(`${APPLY}/sites/${id}/shapes.cjs`), form = applySites[id].open(new URL(site.link)), host = new URL(site.link).hostname;
    for (const name of Object.keys(shapes).slice(0, most)) if (!one || one === name) { served.set(host, { name: `${id}-${name}`, site, shape: shapes[name], state: { sent: 0, who: { first: me.profile.firstName, last: me.profile.lastName, email: me.profile.email } } }); const row = await walk(id, name, form); rows.push(row); console.log(JSON.stringify(row).slice(0, 900)); }
    served.delete(host);
    continue;
  }
  list = copies(id).filter(([name]) => !one || one === name);
  await Promise.all(list.map(async ([name, form]) => { const row = await walk(id, name, form).catch((error) => ({ system: id, form: name, end: 'error ' + error.message })); rows.push(row); console.log(JSON.stringify(row).slice(0, 900)); }));
}
const mid = (all) => all.sort((a, b) => a - b)[Math.floor(all.length / 2)];
console.table(systems.map((id) => { const all = rows.filter((row) => row.system === id), good = all.filter((row) => row.screens && (row.pressed || /^(sent|held)/.test(row.end)));   // pressed: the copy itself felt its last button go down
   return { system: id, forms: all.length, 'sent by the check': good.length, 'seconds, middle': good.length ? Math.round(mid(good.map((row) => row.seconds))) : '', from: good.length ? Math.round(Math.min(...good.map((row) => row.seconds))) : '', to: good.length ? Math.round(Math.max(...good.map((row) => row.seconds))) : '', screens: good.length ? mid(good.map((row) => row.screens)) : '', others: [...new Set(all.filter((row) => !good.includes(row)).map((row) => row.end))].join('; ').slice(0, 60) }; }));
if (process.env.OUT) fs.writeFileSync(path.join(process.env.OUT, 'sample.json'), JSON.stringify(rows));
console.log('errors', w.errors.length, w.errors.slice(0, 3).join('\n').slice(0, 900));
await w.shut(); process.exit(0);
