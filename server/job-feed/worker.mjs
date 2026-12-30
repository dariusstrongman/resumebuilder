// worker.mjs (12-30): one thread that answers. The rules are core.mjs, the same file as on Supabase; only where the facts come from differs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { parentPort, workerData } from 'node:worker_threads';
import pg from 'pg';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import { answer } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { look } from '../../supabase/functions/_shared/job-feed/open.mjs';
import { supabase } from './person.mjs';
import { search } from './inside.mjs';
import { serve } from '../../scripts/job_feed/fast.mjs';
vm.runInThisContext(serve(readFileSync(fileURLToPath(new URL('../../assets/posting-match.js', import.meta.url)), 'utf8').replace(/\r\n/g, '\n')));
const check = globalThis.ATSPosting.check; delete globalThis.document;
pg.types.setTypeParser(20, Number); pg.types.setTypeParser(1016, (v) => (v === '{}' ? [] : v.slice(1, -1).split(',').map(Number)));   // job numbers have 52 bits on purpose
const db = new pg.Pool({ ...workerData.db, max: 8, connectionTimeoutMillis: 20000, idleTimeoutMillis: 60000 }); db.on('error', () => {});   // a restarted database: the next question opens a new line
const people = supabase(workerData.supabase, workerData.key);
const MAY = new Set(['who', 'was_here', 'forget', 'place', 'places_like', 'pool', 'jobs_by_id', 'job', 'save_prefs', 'find_again', 'take', 'today', 'scores_get', 'scores_put', 'seen', 'firm', 'applied', 'lately'].map((n) => 'job_feed_' + n));

// Counting is the heavy part: one person at a time in each thread, with a breath every 20 ms so that small questions and answers from outside never wait for it
let line = Promise.resolve(); const turn = () => { let done; const mine = line; line = new Promise((r) => { done = r; }); return mine.then(() => done); }, breathe = () => new Promise((r) => setImmediate(r));
async function call(name, args, line_ = db, may = MAY) {
  if (!may.has(name)) throw Object.assign(new Error(name), { code: 'not-allowed' });
  const k = Object.keys(args), v = k.map((x) => (x === 'p' ? JSON.stringify(args[x]) : args[x]));
  return (await line_.query({ name: name + k.length, text: `select public.${name}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as v`, values: v })).rows[0].v;
}
/** Autopilot's search: everything it writes is taken back, whatever happens. */
const MAY_INSIDE = new Set([...MAY, 'job_feed_pool_ruled']);
async function ruled(q) {
  const one = await db.connect(); let broken; try { await one.query("begin; set local idle_in_transaction_session_timeout = '30s'; set local statement_timeout = '15s'"); return await search(q, { call: (name, args) => call(name, args, one, MAY_INSIDE), check, clock: () => performance.now(), turn, breathe }); }
  finally { await one.query('rollback').catch((e) => { broken = e; }); one.release(broken); }
}
async function rpcFor(user, token) {
  return async (name, args) => {
    if (name === 'job_feed_resume') return people.resume(user, token, args.p_id);
    if (name === 'job_feed_applications') return people.applications(user, token);
    if (name !== 'job_feed_person') return call(name, args);
    const who = await call('job_feed_who', { p_user: user }); if (!who.on) return { ...who, pro: false, start: null, resumes: [] };
    const [pro, start, resumes] = await Promise.all([people.pro(user, token), who.prefs ? null : people.start(user, token), args.p_resumes ? people.resumes(user, token, args.p_resumes) : [], call('job_feed_was_here', { p_user: user })]);
    return { ...who, pro, start, resumes };
  };
}
parentPort.on('message', async ({ n, user, token, body, inside }) => {
  let r; try {
    if (inside) r = await ruled(inside);
    else if (body?.action === 'forget') { await call('job_feed_forget', { p_user: user }); r = { status: 200, body: { ok: true } }; }
    else r = await answer({ rpc: await rpcFor(user, token), check, stillOpen: (url, title) => look(url, title), clock: () => performance.now(), turn, breathe }, user, body);
  } catch (e) { r = e.code === 'sign-in' ? { status: 401, body: { ok: false, why: 'sign-in' } } : { status: 500, body: { ok: false, why: 'server' }, code: String(e.code || e.name).slice(0, 40) }; }   // the code only: a message can hold what a person typed
  globalThis.ATSForgetResumes(); parentPort.postMessage({ n, ...r });
});
db.query('select 1').then(() => parentPort.postMessage({ up: true }), () => parentPort.postMessage({ up: false }));
