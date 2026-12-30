// Answers every question of one set for three invented people and compares with the labels.
//   node score.cjs work|held|nasty [--wrong] [--empty topic] [--json]
// RIGHT, EMPTY (we knew, but left it), LEFT (rightly left), WRONG (another answer than the label, or an answer where the label says leave it).
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = (name) => fs.readFileSync(path.join(__dirname, '../../../src-apply/apply', name), 'utf8');
if (!globalThis.applyQuestions) for (const name of ['person.js', 'questions-data.js', 'questions.js']) vm.runInThisContext(src(name), { filename: name });
const people = require('./people.cjs');
const digits = (text) => String(text).replace(/,/g, '').match(/\d+/)?.[0];
const plain = (text) => String(text).toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ').replace(/\s+/g, ' ').trim();
function same(got, key, item) {
  if (item.opts) {
    const pick = [...got.pick].sort((a, b) => a - b);
    if (key?.all) return JSON.stringify(pick) === JSON.stringify([...key.all].sort((a, b) => a - b));
    return pick.length === 1 && [key].flat().includes(pick[0]);
  }
  const say = plain(got.text), want = plain(key);
  if (key === 'Y' || key === 'N') return say === (key === 'Y' ? 'yes' : 'no');
  if (/right away|immediate|now/.test(want) && say === 'right away') return true;
  if (/two weeks|2 weeks|30 days|one month/.test(want)) return /two weeks|2 weeks/.test(want) ? /^two weeks/.test(say) : /^30 days/.test(say);
  if (item.topic === 'pay') return digits(key) === digits(got.text) && /hour/.test(want) === /hour/.test(say);
  return want === say || want.includes(say) || say.includes(want) || (want === 'none' && say === 'right away');
}
function score(name) {
  const set = JSON.parse(fs.readFileSync(path.join(__dirname, name + '.json'))), topics = {}, wrong = [], empty = [], sum = { right: 0, empty: 0, left: 0, wrong: 0 };
  for (const item of set) people.forEach((person, who) => {
    const got = applyQuestions.answer({ ask: item.q, options: item.opts || [], many: item.type === 'many', kind: item.type }, person.saved, person.at);
    const key = (item.fixed?.a || item.a)[who], filled = got.do === 'fill', row = topics[item.topic] ||= { right: 0, empty: 0, left: 0, wrong: 0 };
    const kind = filled ? key !== null && same(got, key, item) ? 'right' : 'wrong' : key === null ? 'left' : 'empty';
    row[kind]++; sum[kind]++;
    const line = { id: item.id, topic: item.topic, by: got.topic, who: person.name, q: item.q, opts: item.opts, key, got: got.pick ?? got.text ?? got.why, unknown: got.unknown };
    if (kind === 'wrong') wrong.push(line); if (kind === 'empty') empty.push(line);
  });
  return { set: set.length, sum, topics, wrong, empty };
}
module.exports = { score };
if (require.main === module) {
  const [name = 'work'] = process.argv.slice(2), out = score(name), arg = (flag) => process.argv.includes(flag);
  if (arg('--json')) { console.log(JSON.stringify(out, null, 1)); process.exit(); }
  console.table(out.topics); console.log(name, out.set, 'questions x 3 people', out.sum);
  const show = (line) => console.log(`${line.id} ${line.topic}${line.by !== line.topic ? '>' + line.by : ''} ${line.who} key=${JSON.stringify(line.key)} got=${JSON.stringify(line.got)}${line.unknown ? ' [' + line.unknown.slice(0, 6) + ']' : ''} | ${line.q.slice(0, 230)}${line.opts ? ' ' + JSON.stringify(line.opts.slice(0, 9).map((each) => each.slice(0, 50))) : ''}`);
  if (arg('--wrong')) out.wrong.forEach(show);
  const only = process.argv[process.argv.indexOf('--empty') + 1];
  if (arg('--empty')) out.empty.filter((line) => !only || line.topic === only).forEach(show);
  process.exitCode = out.sum.wrong ? 1 : 0;
}
