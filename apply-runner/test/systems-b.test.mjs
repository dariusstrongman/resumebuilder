// JazzHR, UKG and ADP practice forms (extension/tests/apply/practice) through the real runner: what is asked, what waits, how it ends, and never twice.
//   sh test/no-way-out.sh node test/systems-b.test.mjs [jazzhr|ukg|adp]
import { createRequire } from 'node:module';
import path from 'node:path';
import { report, until, uuid, world } from './kit.mjs';
const require = createRequire(import.meta.url), DIR = path.join(import.meta.dirname, '../../extension/tests/apply/practice'), esbuild = createRequire(DIR + '/x.cjs')('esbuild');
const only = process.argv[2], t = report('systems-b ' + (only || '')), IDS = ['jazzhr', 'ukg', 'adp'];
const w = await world({ slots: 5, modes: { review: { open: true } }, switches: Object.fromEntries(IDS.map((id) => [id, { server: 'on', why: 'test' }])) });
const person = require(DIR + '/people20.cjs')[0], pages = new Map(), got = {}, safe = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
const code = Object.fromEntries(IDS.map((id) => [id, esbuild.buildSync({ entryPoints: [`${DIR}/pages/${id}.js`], bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text.replace(/<\/script/g, '<\\/script')]));
const THANKS = { jazzhr: '<h1>Thank you for applying!</h1><p>Your application has been received.</p>', ukg: '<h1>Thank you! Your application was submitted.</h1>', adp: '<h1>Thank you for applying</h1>' };
const html = (body) => `<!doctype html><html><head><meta charset="utf-8"><title>Harbor Co</title></head><body style="font:16px Arial;max-width:760px;margin:20px auto"><p>Practice copy. Invented company.</p>${body}</body></html>`;
w.company.copy = (url) => {
  const name = decodeURIComponent(url.search.slice(1)), what = url.pathname.match(/^\/practice-(\w+)$/)?.[1];
  if (what) { (got[name] ||= []).push(what); return '<p>'; }
  return pages.get(url.host + url.pathname + url.search) || null;
};
let n = 0;
// one job on its own address, for a person of its own
async function start(id, name, after) {
  const form = JSON.parse(JSON.stringify(require(`${DIR}/forms-${id}.cjs`)[name])), key = `${id}-${name}-${after}-${++n}`, at = String(n).padStart(2, '0');
  form.url = id === 'jazzhr' ? `https://harborco.applytojob.com/apply/RuNnEr00${at}/Practice-Job` : id === 'ukg' ? form.url.replace(/(opportunityId=1)0000000/, `$1${at}00000`) : form.url.replace(/jobId=\d+/, 'jobId=80' + at);
  Object.assign(form, { name: key, after });
  if (form.shape) form.shape.url = form.url;
  const link = w.engine.siteOf(form.url), to = new URL(link.form), sent = id === 'ukg' ? `${to.origin}${to.pathname}/ApplicationSubmitted?applicationId=${at}` : link.form.replace(/#.*/, '') + (id === 'jazzhr' ? '/sent' : '&sent=1');
  form.next = sent;
  const body = html(`<div id="root"></div><script>window.__practice = ${safe({ form, person: { first: person.first, last: person.last, email: person.email, phone: person.phone } })};</script><script>${code[id]}</script>`);
  for (const each of [new URL(form.url), to]) pages.set(each.host + each.pathname + each.search, body);
  const end = new URL(sent); pages.set(end.host + end.pathname + end.search, html(THANKS[id]));
  const job = { key, no: 700 + n, who: 'person-' + n, form, add: async (no = job.no) => w.store.add(job.who, { id: uuid(no), url: form.url, title: form.job, company: 'Harbor Co ' + n, resume: person.resume, resumeText: person.text, profile: person.profile, country: 'US', here: person.here, saved: person.saved, answers: person.given, approvedAt: Date.now() }, { facts: person.settings }) };
  w.person(job.who, { mode: 'review' });
  const said = await job.add(); if (!said.ok) throw new Error(`${key} not taken: ${said.reason}`);
  return job;
}
const runner = await w.runner(), count = (job) => (got[job.key] || []).filter((each) => each === 'got').length, session = (job) => [...runner.sessions.values()].find((each) => each.job.id === uuid(job.no));
const waits = (job, test, ms = 90000) => until(() => { const now = w.state(job.no); return now && test(now) && now; }, ms).then((now) => now || w.state(job.no)), done = (now) => w.engine.DONE.has(now.step) && !now.wait;
// the person's own hand on JazzHR's "Human Check": the practice form's stand-in box. Our code has no way to do this
const check = async (job) => { const s = await waits(job, (now) => now.wait === 'live' && now.code === 'captcha' || now.wait === 'review' || done(now)); if (s.code === 'captcha') await session(job).page.evaluate(() => { document.getElementById('g-recaptcha-response').value = 'a person did this'; }); return s; };
const press = async (job) => { const s = await waits(job, (now) => now.wait === 'review' || done(now)); const none = count(job) === 0; return { s, none, said: await w.send(job.no) }; };

const cases = {
  async jazzhr() {
    const seen = await start('jazzhr', 'short', 'thanks'), silent = await start('jazzhr', 'short', 'silent'), wrong = await start('jazzhr', 'short', 'invalid'), oops = await start('jazzhr', 'short', 'oops'), asks = await start('jazzhr', 'record-and-health', 'thanks');
    const all = [seen, silent, wrong, oops], first = await Promise.all(all.map(check));
    t.ok(first.every((s) => s.code === 'captcha' && s.wait === 'live') && all.every((job) => !count(job)), 'JazzHR: the form is filled in first, then the "Human Check" waits for the person', first.map((s) => [s.step, s.code, s.why]));
    const said = await Promise.all(all.map(press)); t.ok(said.every(({ none, said }) => none && said.ok), 'and nothing goes without their Send', said.map(({ s, said }) => [s.step, s.code, said]));
    let s = await waits(seen, done); t.ok(s.step === 'unconfirmed' && s.code === 'unseen' && count(seen) === 1, 'the thank-you page: sent once, "not sure" as long as nobody has seen the real one', s);
    s = await waits(wrong, (now) => now.step === 'needs' && now.code === 'refused'); t.ok(s.code === 'refused' && !count(wrong), 'the page names an answer it did not take: back to the person', s);
    const left = [...await Promise.all([silent, oops].map((job) => waits(job, done, 100000)))]; t.ok(left.every((s) => s.step === 'unconfirmed') && count(silent) === 1 && !count(oops), 'no answer, or an unclear one: "not sure"', left);
    await Promise.all([seen, silent, oops].map((job, i) => job.add(990 + i))); const twice = await Promise.all([0, 1, 2].map((i) => w.settled(990 + i)));
    t.ok(twice.every((s) => s.code === 'duplicate') && count(seen) === 1 && count(silent) === 1, 'the same jobs once more: refused before the page is opened', twice.map((s) => [s.step, s.code]));
    s = await waits(asks, (now) => now.wait || done(now)); const card = s.job.card, open = (card?.asks || []).map(({ ask }) => ask).join(' | ');
    t.ok(!count(asks) && /felony/i.test(open) && /medical condition/i.test(open) && /essential functions/i.test(open) && /vaccinated/i.test(open) && !card.plan.some(([ask]) => /felony|medical|vaccin|essential|charges/i.test(ask)), 'criminal record and health are asked, not answered', { open, plan: card?.plan });
    // the day somebody has seen the real page, one word in jazzhr.js makes it "Sent". Shown here, not switched on
    const site = w.engine.SITES.find((each) => each.id === 'jazzhr'); site.receipt = 'seen'; const later = await start('jazzhr', 'short', 'thanks'); delete site.receipt;
    await check(later); await press(later); s = await waits(later, done); t.ok(s.step === 'sent' && /Thank you for applying/.test(s.job.proof) && count(later) === 1, 'with a receipt that a person has seen: sent, with the page\'s own words', s);
  },
  async ukg() {
    const seen = await start('ukg', 'short', 'thanks'), silent = await start('ukg', 'short', 'silent'), wrong = await start('ukg', 'short', 'invalid'), sign = await start('ukg', 'signature-and-legal', 'thanks');
    const said = await Promise.all([seen, silent, wrong].map(press)); t.ok(said.every(({ none, said }) => none && said.ok), 'UKG: filled in with the resume, and it waits for Send', said.map(({ s, said }) => [s.step, s.code, s.why, said]));
    let s = await waits(seen, done); t.ok(s.step === 'unconfirmed' && s.code === 'unseen' && count(seen) === 1, 'UKG\'s own words after Send: sent once, "not sure" until somebody has seen the page', s);
    s = await waits(wrong, (now) => now.step === 'needs' && now.code === 'refused'); t.ok(s.code === 'refused' && !count(wrong), 'the page names an answer it did not take: back to the person', s);
    s = await waits(silent, done, 100000); t.ok(s.step === 'unconfirmed' && count(silent) === 1, 'no answer: "not sure"', s);
    await silent.add(990); s = await w.settled(990); t.ok(s.code === 'duplicate' && count(silent) === 1, 'and never again', s);
    s = await waits(sign, (now) => now.wait || done(now)); t.ok(!count(sign) && s.wait && s.step === 'needs' && !s.job.card?.plan?.some(([ask]) => /signature|certify|terms|today/i.test(ask)), 'signature and legal text: the person', s);
  },
  async adp() {
    const short = await start('adp', 'short', 'thanks'), record = await start('adp', 'record-and-health', 'thanks');
    let s = await waits(short, (now) => now.wait || done(now), 100000); t.ok(!count(short) && s.wait && s.job.pages >= 3 && !s.job.card?.plan?.some(([ask, value]) => /signature|agree|full name/i.test(ask) && value), 'ADP: it walks to the last page and stops at the signature. Nothing is sent', s);
    s = await waits(record, (now) => now.wait || done(now), 100000); t.ok(!count(record) && s.wait && s.job.pages >= 2 && !s.job.card?.plan?.some(([ask]) => /felony|medical|vaccin|essential|charges/i.test(ask)), 'criminal record and health: asked, not answered', s);
  }
};
for (const id of IDS) if (!only || only === id) await cases[id]();
t.ok(!w.errors.length, 'no errors', w.errors);
await w.shut();
process.exit(t.end() ? 1 : 0);
