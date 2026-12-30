// The short table of one or more result files of score-unseen.cjs: right, empty, asked, wrong, and how many applications need no question
const fs = require('fs');
const rows = process.argv.slice(2).flatMap((file) => JSON.parse(fs.readFileSync(file)).out), by = {};
for (const each of rows) {
  const at = by[each.system + ' ' + String(each.level).padStart(2, '0')] ||= { fills: 0, right: 0, empty: 0, asked: 0, wrong: 0, 'no question': 0, 'wrong and would go': 0, 'open questions': 0 };
  at.fills++; at['open questions'] += each.stops;
  for (const row of each.rows) at[row.got]++;
  const wrong = each.rows.filter((row) => row.got === 'wrong');
  if (!each.stops && !wrong.length) at['no question']++;
  if (!each.stops && wrong.length) at['wrong and would go']++;
}
for (const at of Object.values(by)) { at['no question'] = Math.round(1000 * at['no question'] / at.fills) / 10 + '%'; at['open questions'] = Math.round(10 * at['open questions'] / at.fills) / 10; }
console.table(by);
const wrongs = {};
for (const each of rows) for (const row of each.rows) if (row.got === 'wrong') { const name = `${each.no} [${row.label}] ${JSON.stringify(row.value)} (${row.key || ''})`; (wrongs[name] ||= new Set()).add(each.who + each.level); }
if (process.env.QUIET) console.log(Object.keys(wrongs).length, 'different wrong answers'); else for (const [name, who] of Object.entries(wrongs)) console.log('WRONG', name, [...who].join(' '));
