// 3_send.mjs (12-30): yesterday's list -> today's list, sending only what changed. The job-feed-load function is the only door it can use.
//   JOB_FEED_LOAD_URL=... JOB_FEED_LOAD_SECRET=... node scripts/job_feed/3_send.mjs [--dir .job-feed] [--try]       --try: count, send nothing
// STOPS and keeps yesterday's jobs when today's list is under 60 percent of yesterday's: that is a broken source, not a quiet day.
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, FILE = arg('--dir', '.job-feed') + '/jobs.ndjson', TRY = process.argv.includes('--try');
/** send(body) -> data. Exported so the test can put a local database behind it. */
export async function sync(file, send, { log = console.log, dry = false } = {}) {
  const old = new Map(); for (let after = 0; ;) { const part = await send({ do: 'marks', after }); for (const [id, mark] of part) old.set(id, mark); if (!part.length) break; after = part.at(-1)[0]; }
  const lines = () => createInterface({ input: createReadStream(file) }); let today = 0; for await (const l of lines()) if (l) today++;
  if (!today || (old.size > 1000 && today < old.size * .6)) throw new Error(`STOP: ${today} jobs today, ${old.size} yesterday. Nothing was changed.`);
  let part = [], bytes = 0, sent = 0; const flush = async () => { if (part.length && !dry) await send({ do: 'put', jobs: part }); sent += part.length; part = []; bytes = 0; };
  for await (const l of lines()) { if (!l) continue; const j = JSON.parse(l), was = old.get(j.id); old.delete(j.id); if (was === j.mark) continue; delete j.size; delete j.how; j.firm ??= firm(j.company); part.push(j); bytes += l.length; if (part.length >= 400 || bytes > 700000) await flush(); }
  await flush(); const gone = [...old.keys()]; for (let i = 0; i < gone.length && !dry; i += 5000) await send({ do: 'drop', ids: gone.slice(i, i + 5000) });
  if (!dry) await send({ do: 'done' }); log(JSON.stringify({ today, changed: sent, removed: gone.length, dry })); return { today, changed: sent, removed: gone.length };
}
if (process.argv[1] && import.meta.url.endsWith('/' + process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const url = process.env.JOB_FEED_LOAD_URL, secret = process.env.JOB_FEED_LOAD_SECRET; if (!url || !secret) { console.error('Set JOB_FEED_LOAD_URL and JOB_FEED_LOAD_SECRET first.'); process.exit(2); }
  const send = async (body) => { for (let go = 1; ; go++) { try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-load-secret': secret }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('the load function answered ' + r.status); return (await r.json()).data; } catch (e) { if (go >= 4) throw e; await new Promise((ok) => setTimeout(ok, go * 3000)); } } };   // every step may safely be sent twice
  try { await sync(FILE, send, { dry: TRY }); } catch (e) { console.error(e.message); process.exit(1); }
}
