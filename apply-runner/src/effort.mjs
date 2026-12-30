// The numbers of the applications, for the server's own screen. node effort.mjs queue.db [days]      No key needed: there is nothing private in these rows
import { DatabaseSync } from 'node:sqlite';
import { costOf, numbers } from './track.mjs';
const db = new DatabaseSync(process.argv[2], { readOnly: true }), store = { all: (sql, ...values) => db.prepare(sql).all(...values), now: Date.now };
for (const { at, system, ended, why, steps, asked, known, checks, seconds, taps, ours, cpu, mb, kb, outside } of store.all('select * from efforts order by at')) {
  const cost = costOf({ cpu, mb, open: ours });
  console.log(JSON.stringify({ at: new Date(at).toISOString().slice(0, 16), system, ended, why, steps: JSON.parse(steps).map((each) => each.join(' ')).join(' > '), asked, known, checks, 'their seconds': seconds, taps, 'browser seconds': ours, 'cpu seconds': cpu, 'memory MB': mb, 'traffic KB': kb,
    ...(mb ? { usd: cost.usd, 'share of a server day': +(cost.share * 100).toFixed(4) + ' %', 'if paid, usd': +cost.ifPaid.toFixed(6) } : { cost: 'not measured' }), ...(outside && outside !== '{}' ? { 'names not needed': outside } : {}) }));
}
console.log(JSON.stringify(numbers(store, { days: +process.argv[3] || 14 }), null, 1));
