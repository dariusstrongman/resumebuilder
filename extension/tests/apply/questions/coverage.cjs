// How many questions the first 10, 20 and all saved answers cover. node coverage.cjs
// "could": the label says at least one of the three people has a sure answer from that setting. "does": the matcher really fills it in for at least one.
// Counted twice: every different question once, and by how often each stood on the 2,810 real forms we read.
const fs = require('fs'), path = require('path');
require('./score.cjs').score('nasty');   // loads the matcher
const people = require('./people.cjs'), { SETTINGS, PER_COMPANY } = applyQuestionData;
const all = ['work', 'held'].flatMap((name) => JSON.parse(fs.readFileSync(path.join(__dirname, name + '.json'))));
const OF = { permit: 'workUS', citizen: 'status', licence: 'certs', drive: 'driver', shift: 'shifts', commute: 'site', years: 'skills', language: 'languages', hear: 'heard' };   // topic -> setting, where the names differ
const NOT = new Set(['place', 'contact', 'skill', 'other', 'open', 'detail', 'consent', 'signature']);
const rows = all.map((item) => {
  const uses = people.flatMap((person) => { const got = applyQuestions.answer({ ask: item.q, options: item.opts || [], many: item.type === 'many', kind: item.type }, person.saved, person.at); return got.do === 'fill' ? [got.because.setting] : []; });
  return { forms: item.forms * item.weight, does: uses[0] || '', could: item.a.some((each) => each !== null) && !NOT.has(item.topic) ? OF[item.topic] || item.topic : '' };
});
const sum = (list, by) => list.reduce((total, row) => total + (by ? row.forms : 1), 0);
const ids = [...SETTINGS, ...PER_COMPANY].map((each) => each.id);
const order = [...ids].sort((a, b) => sum(rows.filter((row) => row.does === b), 1) - sum(rows.filter((row) => row.does === a), 1));
const share = (n, key, by) => { const first = new Set(order.slice(0, n)); return Math.round(1000 * sum(rows.filter((row) => first.has(row[key])), by) / sum(rows, by)) / 10 + '%'; };
console.table([10, 20, ids.length].map((n) => ({ answers: n, 'does, on forms': share(n, 'does', 1), 'could, on forms': share(n, 'could', 1), 'does, different questions': share(n, 'does', 0), 'could, different questions': share(n, 'could', 0) })));
console.log('best order:', order.map((id) => `${id} ${Math.round(sum(rows.filter((row) => row.does === id), 1))}`).join(', '));
