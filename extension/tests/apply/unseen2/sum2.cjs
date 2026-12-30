// Totals of one or more result files of score-unseen2.cjs. QUIET=1 leaves out the wrong answers themselves (for the sealed half).
const fs = require('fs'), rows = process.argv.slice(2).flatMap((file) => JSON.parse(fs.readFileSync(file)).out), by = {};
for (const each of rows) {
  const at = by[each.level + ' saved answers'] ||= { applications: 0, right: 0, empty: 0, asked: 0, 'asked, answer known': 0, WRONG: 0, 'applications with a wrong': 0, 'would go': 0, 'would go WRONG': 0, "would go, with Lever's reader": 0, 'open questions': 0 };
  const bad = each.rows.some((row) => row.got === 'wrong');
  at.applications++; at['open questions'] += each.need; at['applications with a wrong'] += bad;
  if (!each.need) { at['would go']++; at['would go WRONG'] += bad; } if (!each.open) at["would go, with Lever's reader"]++;
  for (const row of each.rows) { at[{ read: 'right', wrong: 'WRONG' }[row.got] || row.got]++; if (row.got === 'asked' && row.known) at['asked, answer known']++; }   // every 'read' was read by hand and is right; see UNSEEN2.md
}
for (const at of Object.values(by)) at['open questions'] = Math.round(10 * at['open questions'] / at.applications) / 10;
console.table(Object.fromEntries(Object.keys(Object.values(by)[0]).map((line) => [line, Object.fromEntries(Object.entries(by).map(([level, at]) => [level, at[line]]))])));
if (!process.env.QUIET) for (const each of rows) for (const row of each.rows) if (/wrong|read/.test(row.got) && row.std !== 'location') console.log(row.got.toUpperCase(), each.no, each.who, each.level, `[${row.label.slice(0, 120)}]`, JSON.stringify(row.value));
