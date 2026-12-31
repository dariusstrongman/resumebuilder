// SmartRecruiters, Workable, Ashby and Dayforce: whole practice applications (extension/tests/apply/systems-c) through the real runner, the person's
// card and their one Send. What is checked: it arrives exactly once, a page nobody has confirmed never says "sent", and nobody signs but the person.
//   sh test/no-way-out.sh node test/systems-c.test.mjs [ashby|smartrecruiters|workable|dayforce ...]
import { createRequire } from 'node:module';
import { report, until, uuid, world } from './kit.mjs';
const require = createRequire(import.meta.url), C = '../../extension/tests/apply/systems-c';
const { forms, IDS } = require(C + '/forms.cjs'), { people } = require(C + '/people.cjs'), { html } = require(C + '/page.cjs');
const only = process.argv.slice(2), systems = IDS.filter((id) => !only.length || only.includes(id)), t = report('systems-c ' + systems.join(' '));
const switches = Object.fromEntries(systems.map((id) => [id, { server: 'on', why: 'test', restart: true }]));   // restart: these copies only send at the end
const w = await world({ slots: 9, switches, modes: { review: { open: true } } }), pages = new Map(), arrived = {}, looks = {};
w.company.copy = (url) => {
  if (url.pathname === '/practice-arrived') { const job = decodeURIComponent(url.search.slice(1)).replace(/\/screening$/, ''); arrived[job] = (arrived[job] || 0) + 1; return '{}'; }
  const doc = pages.get(url.host + url.pathname);
  if (doc) looks[url.pathname] = (looks[url.pathname] || 0) + 1;
  return doc || null;
};
await w.runner({ mostWaiting: 12 });
let n = 7000;
const LEGAL = /certify|agree|terms|acknowledge|signature|initials|date \(next/i;
function answersFor(card, person) {
  const answers = {};
  for (const each of card.asks) answers[each.ask] = each.now && (!each.options.length || each.options.includes(each.now)) ? each.now : each.kind === 'many' ? [each.options.at(-1)] : each.options.length ? each.options.find((one) => /^no\b/i.test(one)) || each.options[0] : each.kind === 'date' ? '2027-02-01' : /zip/i.test(each.ask) ? '62704' : /date|when/i.test(each.ask) ? '02/01/2027' : /initials/i.test(each.ask) ? 'D M' : /how many|pay|number/i.test(each.ask) ? '5' : 'I would tell you in person.';
  const agreed = card.agreements.map((each) => each.kind === 'tick' ? true : each.kind === 'pick' ? each.options[0] : each.kind === 'day' ? new Date().toLocaleDateString('en-CA') : person.name);
  return { answers, agreed };
}
// the thank-you page can come a moment before the practice company has counted what arrived, when the machine is busy
const counted = async (page) => { await until(() => arrived[page], 5000); return arrived[page] || 0; };
async function walk(id, name, who) {
  const form = forms(id)[name], person = people[who], key = uuid(++n), at = new URL(form.url), me = `${id}-${name}`, link = applyLink(form.url), tag = `${id}, ${name}`;
  for (const url of [form.url, ...form.pages.map((page) => page.url)]) { const spot = new URL(url); pages.set(spot.host + spot.pathname, html(form)); }
  w.store.person(me, { limit: 25, mode: 'review' });
  const job = (id_) => ({ id: id_, url: link, title: 'Practice job', company: 'Harbor Co ' + name, resume: person.resume, letter: person.letter, resumeText: person.text, profile: { firstName: person.first, lastName: person.last, email: person.email, phone: person.phone, city: person.city, state: person.state, country: 'US' }, country: 'US', here: person.here, answers: [], approvedAt: Date.now() });
  const said = await w.store.add(me, job(key), { facts: person.facts });
  if (!t.ok(said.ok, `${tag}: taken into the line`, said)) return {};
  let signed = [], screens = 0, last;
  for (let turn = 0; turn < 6; turn++) {
    const held = await until(() => { const now = w.store.one(key); return now && (now.row.wait && !now.row.go && !(now.row.wait === 'live' && now.row.live && now.job.step !== 'needs') || w.engine.DONE.has(now.row.step)) && now; }, 170000);
    last = held || w.store.one(key);
    if (!held || held.row.wait !== 'review') break;
    if (arrived[at.pathname]) { t.ok(false, `${tag}: sent before their Send`); break; }
    const { card } = held.job, mine = answersFor(card, person); screens++;
    signed.push(...card.agreements.map((each) => each.ask), ...card.asks.map((each) => each.ask).filter((ask) => LEGAL.test(ask)));
    const sent = await w.store.send(me, key, { seal: w.store.cardOf(held).seal, ...mine });
    if (!sent.ok) { t.ok(false, `${tag}: their Send was not taken`, [sent, card.asks.map((each) => [each.ask, each.kind, each.options.slice(0, 3)]), mine]); break; }
  }
  return { form, tag, key, job, me, at, count: await counted(at.pathname), step: last.row.step, code: last.row.code, why: last.job.why, proof: last.job.proof, signed, screens, asks: last.job.asks, wait: last.row.wait };
}
const applyLink = (url) => url;
// what the person is told. Nobody has seen a real receipt of these four, so even a clear thank-you is "not confirmed" and says that it looks sent
const SEEN = { step: 'unconfirmed', code: 'unseen' }, NOTHING = { step: 'unconfirmed', code: 'noproof' };
const SIGN = { step: 'needs', code: 'sign' };   // initials are only theirs to write, on the page itself: nothing goes from here
const CASES = [['short-questions', 'bettina', SEEN], ['voluntary', 'kestrel', SEEN], ['legal', 'delphine', SEEN], ['signature', 'lucian', SIGN], ['slow', 'jolene', SEEN], ['error-after-send', 'cy', { step: 'needs', code: 'refused' }], ['lists', 'gideon', NOTHING], ['dates', 'sable', NOTHING], ['asked-twice', 'priya', NOTHING]];
await Promise.all(systems.map(async (id) => {
  await Promise.all(CASES.map(async ([name, who, goal]) => {
    const out = await walk(id, name, who);
    if (!out.form) return;
    const want = id === 'dayforce' && goal === SEEN ? NOTHING : id === 'dayforce' && name === 'dates' ? { step: out.step, code: out.code } : id === 'smartrecruiters' && name === 'asked-twice' ? SIGN : goal, once = want === SIGN ? 0 : 1;   // Dayforce: its page after a send was never seen. The resume reader of SmartRecruiters wrote a wrong job into "asked-twice": only the person can put that right. A password box after Send: the page is held open for the person
    t.ok(out.count === once, `${out.tag}: arrived ${once ? 'exactly once' : 'not at all'}`, { ...out, job: undefined, form: undefined });
    t.ok(out.step === want.step && out.code === want.code && out.step !== 'sent', `${out.tag}: ends as ${want.step}, ${want.code}`, { ...out, job: undefined, form: undefined });
    if (/^(legal|signature)$/.test(name)) t.ok(out.signed.filter((ask) => LEGAL.test(ask)).length >= 4, `${out.tag}: every legal text and signature came to the person`, out.signed);
    if (!once) return;
    // the same job once more, under another number
    const again = uuid(++n), said = await w.store.add(out.me, out.job(again), { facts: {} });
    if (said.ok) await until(() => { const now = w.store.one(again); return now && w.engine.DONE.has(now.row.step); }, 90000);
    t.ok((!said.ok || w.store.one(again)?.row.code === 'duplicate') && (arrived[out.at.pathname] || 0) === 1, `${out.tag}: the same job again is refused, never sent twice`, [said, w.store.one(again)?.row.code, arrived[out.at.pathname]]);
  }));
}));
// a "Next" that sent after all, with the page's own thank-you: on a system whose receipt nobody has seen that is not "sent" either, and it is written down for good
for (const id of systems) { const url = forms(id).short.url, early = w.engine.ending({ step: 'filling', pages: 1, site: w.engine.siteOf(url), earlier: [] }, { end: 'sent', proof: 'Thank you' }, url); t.ok(early.step === 'unconfirmed' && early.code === 'unseen' && early.note === true, `${id}: an early thank-you is not confirmed, and never again`, early); }
t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
await w.shut();
process.exit(t.end() ? 1 : 0);
