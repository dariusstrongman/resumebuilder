// refit.mjs (12-30): the reading rules changed after a list was built: read the asks again from the postings in the table and write only what differs.
//   node server/job-feed/refit.mjs [job_feed_jobs_next|job_feed_jobs] [--needs] [--keep]        --aside: the list is not touched, what would change goes to job_feed_hard_next; refit_apply.sql puts it live in one step and keeps the old values, refit_back.sql takes it back. --needs: also the short list (sources.mjs), which is ten times slower
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import { asksOf } from '../../supabase/functions/_shared/job-feed/hard.mjs';
import { linesOf, needsOf } from '../../supabase/functions/_shared/job-feed/sources.mjs';
import { fast } from '../../scripts/job_feed/fast.mjs';
import { connect } from './load.mjs';
const table = process.argv.includes('job_feed_jobs') ? 'job_feed_jobs' : 'job_feed_jobs_next', needs = process.argv.includes('--needs'), db = await connect(), t0 = Date.now(), sorted = (o) => (o ? JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]])) : 'null');
if (needs) vm.runInThisContext(fast(readFileSync(fileURLToPath(new URL('../../assets/posting-match.js', import.meta.url)), 'utf8').replace(/\r\n/g, '\n')));
const aside = process.argv.includes('--aside'); if (aside && needs) throw new Error('--aside is for the hard asks only'); if (aside) await db.query('drop table if exists job_feed_hard_next; create table job_feed_hard_next (id bigint primary key, hard jsonb)'); if (aside) await db.query(`do $$ begin execute 'comment on table job_feed_hard_next is ' || quote_literal('list ' || 'job_feed_jobs'::regclass::oid); end $$`);
let last = -1, seen = 0, changed = 0;
for (;;) {
  const { rows } = await db.query(`select id, title, family, posting, hard${needs ? ', needs' : ''} from ${table} where id > $1 order by id limit 1000`, [last]); if (!rows.length) break; last = rows.at(-1).id; const put = [];
  for (const r of rows) { const h = asksOf(r.title, r.posting), n = needs ? needsOf(linesOf(r.posting, globalThis.ATSPosting.read), globalThis.ATSPosting.read, globalThis.ATSPosting.known, r.family, r.title) : null; if (sorted(h) !== sorted(r.hard) || (needs && n !== r.needs)) put.push({ id: r.id, hard: h, ...(needs && { needs: n }) }); }
  if (put.length && aside) await db.query("insert into job_feed_hard_next select (x->>'id')::bigint, nullif(x->'hard', 'null') from jsonb_array_elements($1::jsonb) x", [JSON.stringify(put)]);
  else if (put.length) await db.query(`update ${table} t set hard = nullif(x->'hard', 'null')${needs ? ", needs = x->>'needs', mark = t.mark # 1" : ''} from jsonb_array_elements($1::jsonb) x where t.id = (x->>'id')::bigint`, [JSON.stringify(put)]);
  seen += rows.length; changed += put.length; if (seen % 100000 < 1000) console.log(seen, 'read,', changed, 'changed,', Math.round((Date.now() - t0) / 1000), 's');
}
console.log(JSON.stringify({ seen, changed, seconds: Math.round((Date.now() - t0) / 1000) })); await db.end();
