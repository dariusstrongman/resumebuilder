// 2_trim.mjs (12-30): the raw daily read -> the rows we keep. Drops copies (also under a second company spelling), jobs without a place, and all
// posting text except the lines the match reads. Work already done for an unchanged posting is taken from yesterday's result.
//   node scripts/job_feed/2_trim.mjs [--dir .job-feed] [--state TX] [--days 30] [--parts 4] [--pack]      writes DIR/jobs.ndjson (with --pack jobs.ndjson.gz) and prints the counts
// --parts: that many processes, each with its own share of the titles, so copies of a job always meet in the same share.
import { existsSync, readFileSync, renameSync, unlinkSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { lines, writer } from './lines.mjs';
import { fast } from './fast.mjs';
import { find } from './twins.mjs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import vm from 'node:vm';
import { STATES, fromStapply } from '../../supabase/functions/_shared/job-feed/sources.mjs';
import { asksOf } from '../../supabase/functions/_shared/job-feed/hard.mjs';
import { GROUPS } from '../../supabase/functions/_shared/job-feed/family.mjs';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, DIR = arg('--dir', '.job-feed'), STATE = arg('--state', ''), PARTS = +arg('--parts', 1), PART = arg('--part', ''), DAYS = +arg('--days', 0), PACK = process.argv.includes('--pack'), END = '.ndjson' + (PACK ? '.gz' : '');
if (process.argv.includes('--join')) { console.log((await together()).size, 'jobs'); process.exit(0); }
if (PARTS > 1 && PART === '') await all();
const at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url));
vm.runInThisContext(fast(readFileSync(at('assets/posting-match.js'), 'utf8').replace(/\r\n/g, '\n')));
export function townsFrom(csv) {
  const m = new Map();
  for (const l of csv.split('\n').slice(1)) { const [name, state, lat, lon] = l.split(','); if (state) m.set(name.toLowerCase() + '|' + state, [/^\d/.test(name) ? '' : name, +lat, +lon]); }
  return m;
}
const NAME = PART === '' ? 'jobs' : 'jobs-' + PART, towns = townsFrom(readFileSync(at('supabase/seed/us_places.csv'), 'utf8')), known = new Map(), started = Date.now();
// Direct company systems first, so that the copy we keep is the employer's own; newest first within each.
const rows = spawn('python', ['-c', `
import duckdb,sys,json
sys.stdout.reconfigure(encoding='utf-8')
c=duckdb.connect(); c.execute("SET enable_progress_bar=false; SET memory_limit='1500MB'; SET threads=2; SET preserve_insertion_order=false; SET TimeZone='UTC'; SET temp_directory='${DIR}/tmp${PART}'")
r=c.execute("SELECT * REPLACE (strftime(posted,'%Y-%m-%dT%H:%M:%SZ') AS posted, strftime(deadline,'%Y-%m-%dT%H:%M:%SZ') AS deadline) FROM read_parquet('${DIR}/raw/*.parquet', union_by_name=true)${` WHERE hash(lower(title)) % ${PARTS} = ${PART || 0}`}${DAYS ? ` AND (posted IS NULL OR posted > now() - INTERVAL ${DAYS} DAY)` : ''}${STATE ? ` AND (regexp_matches(location,'\\\\b(${STATE}|${STATES[STATE]})\\\\b') OR is_remote)` : ''}")
n=[d[0] for d in r.description]
while True:
    b=r.fetchmany(2000)
    if not b: break
    for x in b: print(json.dumps({k:(None if v!=v else v) for k,v in zip(n,x)}))
`], { stdio: ['ignore', 'pipe', 'inherit'] });

const ASKS = 1;  // raise it when hard.mjs changes: the hard asks are read again, the rest is kept
const HOW = 5;   // raise it when needsOf, linesOf, family or posting-match.js changes: every posting is then read again
const n = { read: 0, dropped: 0, copies: 0, kept: 0, noDate: 0, pay: 0, needsBytes: 0, noNeeds: 0 }, best = new Map(), out = writer(DIR + '/' + NAME + '.part', PACK), groups = Object.fromEntries(Object.keys(GROUPS).map((g) => [g, 0])), groupOf = Object.fromEntries(Object.entries(GROUPS).flatMap(([g, l]) => l.map((f) => [f, g])));
const read = once(globalThis.ATSPosting.read);   // the chosen lines are read twice in a row (sources.mjs): the second time from here
if (existsSync(DIR + '/jobs' + END) && !process.argv.includes('--fresh')) for await (const l of lines(DIR + '/jobs' + END)) { const j = JSON.parse(l); known.set(j.id, { size: j.size, how: j.how, needs: j.needs, family: j.family, hard: j.hard, asks: j.asks }); }
for await (const line of createInterface({ input: rows.stdout })) {
  const x = JSON.parse(line); n.read++;
  if (n.read % 100000 === 0) console.log(n.read.toLocaleString('en-US'), 'read,', n.kept.toLocaleString('en-US'), 'kept,', Math.round((Date.now() - started) / 1000), 's');
  const j = fromStapply(x, { towns, read, known: globalThis.ATSPosting.known, before: (id) => { const k = known.get(id); return k && k.how === HOW && k.size === (x.body || '').length ? k : null; } });
  if (!j) { n.dropped++; continue; }
  if (j.keys.some((k) => best.has(k))) { n.copies++; for (const k of j.keys) best.set(k, 1); continue; }
  for (const k of j.keys) best.set(k, 1);
  const was = known.get(j.id); j.hard = was && was.asks === ASKS && was.size === (x.body || '').length && was.hard !== undefined ? was.hard : asksOf(j.title, j.posting); j.asks = ASKS; delete j.keys; j.size = (x.body || '').length; j.how = HOW; n.kept++; if (!j.posted) n.noDate++; if (j.pay_unit) n.pay++; n.needsBytes += j.needs.length + j.posting.length; if (!j.needs) n.noNeeds++; if (groupOf[j.family]) groups[groupOf[j.family]]++;
  await out.put(JSON.stringify(j));
}
await out.end(); renameSync(DIR + '/' + NAME + '.part', DIR + '/' + NAME + END);
console.log(JSON.stringify({ ...n, needsBytesEach: Math.round(n.needsBytes / n.kept), groups, seconds: Math.round((Date.now() - started) / 1000) }));

function once(f) { const last = []; return (t) => { const hit = last.find((x) => x[0] === t); if (hit) return hit[1]; const v = f(t); last.unshift([t, v]); last.length = Math.min(last.length, 4); return v; }; }
async function all() {
  const from = process.argv.slice(1), done = await Promise.all(Array.from({ length: PARTS }, (_, i) => new Promise((yes) => { let said = ''; const c = spawn(process.execPath, [...from, '--part', String(i)], { stdio: ['ignore', 'pipe', 'inherit'] }); c.stdout.on('data', (b) => { said += b; }); c.on('close', (code) => yes([code, said.trim().split('\n').pop()])); })));
  if (done.some((d) => d[0])) { console.error('STOP: a part failed. Yesterday\'s jobs stay.'); process.exit(1); }
  const ids = await together(), sum = {};
  for (const [, l] of done) for (const [k, v] of Object.entries(JSON.parse(l))) if (typeof v === 'number') sum[k] = (sum[k] || 0) + v; else { sum[k] ||= {}; for (const g in v) sum[k][g] = (sum[k][g] || 0) + v[g]; }
  delete sum.seconds; delete sum.needsBytesEach; console.log(JSON.stringify({ ...sum, kept: ids.size })); process.exit(0);
}
// the parts become one file; they go only when it is whole, so this step alone can be done again (--join)
async function together() {
  const each = async function* () { for (let i = 0; i < PARTS; i++) yield* lines(`${DIR}/jobs-${i}${END}`); }, twin = await find(each), why = {}; for (const w of twin.values()) why[w] = (why[w] || 0) + 1; console.log('twins taken out:', JSON.stringify({ all: twin.size, ...why }));
  const ids = new Set(), o = writer(DIR + '/jobs.part', PACK);
  for (let i = 0; i < PARTS; i++) for await (const l of lines(`${DIR}/jobs-${i}${END}`)) { const id = +/^\{"id":(\d+)/.exec(l)[1]; if (ids.has(id) || twin.has(id)) continue; ids.add(id); await o.put(l); }
  await o.end(); renameSync(DIR + '/jobs.part', DIR + '/jobs' + END); for (let i = 0; i < PARTS; i++) unlinkSync(`${DIR}/jobs-${i}${END}`); return ids;
}
