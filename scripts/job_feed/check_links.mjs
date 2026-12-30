// check_links.mjs (12-30): how many of the listed jobs are dead? One request each to N jobs of N different employers, one after another, at most one a
// second. Prints the share that is open, closed and unknown, by hiring system and age.   node scripts/job_feed/check_links.mjs FILE.ndjson [100] [seed]
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { stillOpen } from '../../supabase/functions/_shared/job-feed/open.mjs';
const [file, want = 100, seed = 1] = process.argv.slice(2), firms = new Map(); let s = +seed; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
for await (const l of createInterface({ input: createReadStream(file) })) { const j = JSON.parse(l); if (j.state !== 'TX') continue; const k = j.company.toLowerCase(), f = firms.get(k); if (!f || rnd() < .2) firms.set(k, { system: j.system, url: j.url, posted: j.posted, title: j.title, company: j.company }); }
const list = [...firms.values()].map((j) => [rnd(), j]).sort((a, b) => a[0] - b[0]).slice(0, +want).map((x) => x[1]), out = [], by = {};
for (const j of list) { const t = Date.now(); j.state = await stillOpen(j.url, j.title); j.ms = Date.now() - t; out.push(j); (by[j.system] ||= { open: 0, closed: 0, unknown: 0 })[j.state]++; await new Promise((r) => setTimeout(r, Math.max(0, 1000 - (Date.now() - t)))); }
const n = (v, a = out) => a.filter((j) => j.state === v).length, age = (lo, hi) => out.filter((j) => j.posted && (Date.now() - Date.parse(j.posted)) / 86400000 >= lo && (Date.now() - Date.parse(j.posted)) / 86400000 < hi);
console.log({ checked: out.length, open: n('open'), closed: n('closed'), unknown: n('unknown'), under30days: [n('closed', age(0, 30)), age(0, 30).length], older: [n('closed', age(30, 999)), age(30, 999).length] }); console.log(JSON.stringify(by));
writeFileSync(file.replace(/[^/\\]*$/, 'links.json'), JSON.stringify(out, null, 1));
