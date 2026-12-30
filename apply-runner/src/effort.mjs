// What a sent application costs a person. node effort.mjs queue.db      No key needed: there is nothing private in these rows
import { DatabaseSync } from 'node:sqlite';
const rows = new DatabaseSync(process.argv[2], { readOnly: true }).prepare('select * from efforts order by at').all(), sent = rows.filter(({ stops }) => /\bsent:?/.test(stops)), sum = (name) => rows.reduce((all, each) => all + each[name], 0);
for (const { at, system, seconds, taps, ours, stops, outside } of rows) console.log(JSON.stringify({ at: new Date(at).toISOString().slice(0, 16), system, 'their seconds': seconds, taps, 'our seconds': ours, stops, ...(outside && outside !== '{}' ? { 'names not let through': JSON.parse(outside) } : {}) }));
console.log(JSON.stringify({ applications: rows.length, confirmed: sent.length, 'confirmed per minute of theirs': sum('seconds') ? +(sent.length / (sum('seconds') / 60)).toFixed(2) : null }));
