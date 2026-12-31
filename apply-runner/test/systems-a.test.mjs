// Paylocity and Apploi, whole: the practice forms of extension/tests/apply/systems-a go through the real runner. An invented person answers what is left on the
// check screen and presses Send. Then the invented company does all that can happen after a Send. "Sent" only on the page's own word, otherwise not sure, never twice.
//   sh test/no-way-out.sh node test/systems-a.test.mjs paylocity|apploi [part of a case's name ...]     about 100 seconds: an unclear end takes our 60 seconds of looking
import { createRequire } from 'node:module';
import path from 'node:path';
import { report, until, uuid, world } from './kit.mjs';
const require = createRequire(import.meta.url), HERE = path.join(import.meta.dirname, '../../extension/tests/apply/systems-a');
const { page, receipt } = require(HERE + '/stage.cjs'), forms = require(HERE + '/forms.cjs'), people = require(HERE + '/people.cjs');
const [id, ...only] = process.argv.slice(2), t = report('systems-a ' + id), pay = id === 'paylocity', me = people.saved;
// [name, form, what the company does after a Send, how it has to end]. Nobody has seen Apploi's receipt after a real send, so there even a good one is "not confirmed", with the page's words kept
const YES = pay ? ['sent', ''] : ['unconfirmed', 'unseen'], UNSURE = ['unconfirmed', 'noproof'];
const CASES = [
  ['a plain thank-you page', 'short', {}, YES], ['a thank-you page that also says "Sign in"', 'thanks-with-sign-in', {}, YES], ['a thank-you page with a sign-in form on it', 'short', { after: 'thanks-sign-in-form' }, YES],
  ['the company takes four seconds', 'short', { wait: 4000 }, YES], ['a page that builds slowly', 'slow', {}, YES],
  [pay ? 'four pages, sent on the last one' : 'the full form with questions', pay ? 'four-steps' : 'voluntary-must-choose', {}, YES], ['private questions, signature, record and health', pay ? 'six-steps' : 'voluntary', {}, YES],
  ['an error after Send, the form stays', 'error-after-send', {}, UNSURE], ['one answer is not taken after Send', 'short', { after: 'invalid' }, UNSURE], ['nothing happens after Send', 'short', { after: 'silent' }, UNSURE],
  ['a page without a word about it', 'short', { after: 'empty' }, UNSURE], ['"You have already applied"', 'short', { after: 'already' }, UNSURE], ['"Saved as a draft"', 'short', { after: 'draft' }, UNSURE],
  ['thanks, but not the words we know', 'short', { after: 'bare' }, UNSURE], ...(pay ? [['the receipt of another job', 'short', { after: 'other-job' }, UNSURE], ['Next is refused', 'four-steps', { refuse: 0 }, ['needs', 'refused']]] : []),
  ['only a sign-in page', 'short', { after: 'only-sign-in' }, ['needs', 'nobody']]
].filter(([name]) => !only.length || only.some((word) => name.includes(word)));

const w = await world({ slots: 8, perHost: 50, holdMs: 4000, switches: { [id]: { server: 'on', why: 'test' } }, modes: { review: { open: true } } }), plans = new Map(), got = {};
CASES.forEach(([name, form, plan], i) => { const number = String((pay ? 7950000 : 9150000) + i); plans.set(number, { ...forms[id][form], ...plan, number, hostile: forms[id][form].hostile }); got[number] = []; });
w.company.copy = (url, { method, body }) => {
  const sent = url.pathname.match(/^\/practice\/\w+\/(\d+)\/send$/);
  if (sent && method === 'POST') { got[sent[1]].push(JSON.parse(body)); const { after, wait } = plans.get(sent[1]); return JSON.stringify({ after, wait }); }
  if (/^\/(Recruiting\/Jobs\/Success\/\d+|submission-confirmation)$/.test(url.pathname)) return receipt(id);
  const form = plans.get(url.pathname.match(/\/(\d+)$/)?.[1]);
  return form ? page(id, form, me, { after: form.after, refuse: form.refuse }) : null;
};
await w.runner({ mostWaiting: 20 });
// the person at the check screen: every open question gets an answer, every agreement is read and ticked there
const PRIVATE = /convicted|criminal|gender|race|ethnic|veteran|disab/i;
const says = ({ ask, kind, options, now }) => kind === 'many' ? [options[0]] : now && (!options.length || options.includes(now)) ? now : options.length ? options.find((each) => /^(no|i do not wish)/i.test(each)) || options[0] : kind === 'date' ? '2024-06-03' : kind === 'long' ? 'I live close by.' : /county/i.test(ask) ? 'Hillsborough' : 'None';
async function one([name, form, , [step, code]], i) {
  const number = [...plans.keys()][i], plan = plans.get(number), key = uuid(7000 + i), who = 'person-' + i, asked = [], agreed = [];
  w.store.person(who, { limit: 25, mode: 'review' });
  const add = (as) => w.store.add(who, { id: as, url: plan.url.replace(/\d+$/, number), title: 'Practice Job', company: plan.company + ' ' + i, resume: me.resume, resumeText: me.text, profile: me.profile, country: 'US', here: me.here, saved: me.saved, answers: [], approvedAt: Date.now(), show: { place: 'Tampa, FL', pay: '' } }, { facts: me.facts });
  const said = await add(key); if (!said.ok) return t.ok(false, name, said);
  let now;
  for (let turn = 0; turn < 8; turn++) {
    now = await until(() => { const held = w.store.one(key); return held && (w.engine.DONE.has(held.row.step) && !/review/.test(held.row.wait) && !held.row.live || held.row.wait === 'review' && !held.row.go) && held; }, 130000);
    if (now?.row.wait !== 'review') break;
    const { card } = now.job, answers = Object.fromEntries(card.asks.map((each) => [each.ask, says(each)])); asked.push(...card.asks.map((each) => each.ask)); agreed.push(...card.agreements.map((each) => each.ask));
    const sent = await w.store.send(who, key, { seal: w.store.cardOf(now).seal, answers, agreed: card.agreements.map((each) => each.kind === 'tick' ? true : each.kind === 'day' ? new Date().toLocaleDateString('en-CA') : each.options?.[0] || 'Omar Bright') });
    if (!sent.ok) return t.ok(false, name + ': Send was not taken', [sent, card.asks, card.stops]);
  }
  const { row = {}, job = {} } = now || {}, count = got[number].length, most = step === 'needs' && code === 'refused' ? 0 : 1;
  t.ok(row.step === step && (job.code || '') === code && !row.wait && count === most && (step !== 'sent' && code !== 'unseen' || !!job.proof), `${name}: ${row.step} ${job.code || ''}, the company got it ${count} time${count === 1 ? '' : 's'}`, [job.why, job.asks, job.card?.stops, job.proof, count, asked, agreed, row.wait]);
  if (/private/.test(name)) {   // whatever was saved: these come from the person's own hand on the check screen
    const must = pay ? /convicted of a felony|misdemeanor|above acknowledgement/ : /Terms of Use/;
    t.ok([...asked, ...agreed].filter((ask) => must.test(ask)).length >= (pay ? 3 : 1), 'record and legal text are asked, never taken from the settings', [asked, agreed]);
    if (!pay) t.ok(!Object.values(got[number][0] || {}).some(([ask]) => PRIVATE.test(ask) && /never/.test(ask)), 'and nothing private went along that was not saved');
  }
  if (!count) return;
  await add(uuid(8000 + i)); const again = await w.settled(8000 + i, 150000);
  t.ok(again.code === 'duplicate' && got[number].length === count, `${name}: the same job once more is refused`, [again.step, again.code, got[number].length]);
}
await Promise.all(CASES.map((each, i) => one(each, i).catch((error) => t.ok(false, each[0], error.stack))));
t.ok(!w.errors.length, 'no errors', w.errors);
await w.shut();
process.exit(t.end() ? 1 : 0);
