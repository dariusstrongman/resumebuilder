// Every rule, in a real Postgres that this file starts and throws away:   node apply-server/tests/run.mjs
// PART=1/4 runs a quarter; each run has its own Postgres, so the four can run side by side (sh apply-server/tests/all.sh does that).
// Needs Postgres 15 or newer and node 20 or newer. Nothing leaves this computer. SLOW=1 also waits a real minute for a permission to run out.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID, webcrypto } from 'node:crypto';
import { join } from 'node:path';
import { startPostgres, stopPostgres, runFile, Session, q, sleep, top, repo, here } from './kit.mjs';
import '../client/prints.js';
globalThis.crypto ??= webcrypto;

let passed = 0, nth = 0; const failed = [];
const only = process.argv.slice(2), [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
async function test(name, work) {
  if (nth++ % parts !== part - 1 || (only.length && !only.some((each) => name.includes(each)))) return;
  try { await fresh(); await work(); passed++; console.log('ok    ' + name); } catch (error) { failed.push(name); console.log('FAIL  ' + name + '\n      ' + String(error.stack || error).split('\n').slice(0, 4).join('\n      ')); }
}

startPostgres();
process.on('exit', stopPostgres);
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
runFile(join(here, 'supabase-like.sql'), 'root_user');
// the site's own files, as they are in the repository
runFile(join(repo, 'migrations/applications.sql'));
runFile(join(repo, 'migrations/subscriptions.sql'));
const ready = runFile(join(top, 'sql/00-check.sql')).trim().split('\n');
assert(ready.length > 8 && ready.every((line) => line.startsWith('t|')), ready.join('\n'));
runFile(join(top, 'sql/01-apply.sql'));

const db = new Session('root_user'), doors = [new Session('door'), new Session('door'), new Session('door')];
const V = '2.0.0';
// one call from outside, as the API makes it: as anon or as a signed-in person, never as the owner
function rpc(name, args = {}, who = null, door = doors[0]) {
  const claims = who ? { sub: who.id, session_id: who.session, role: 'authenticated' } : {};
  return door.json(`begin; set local role ${who ? 'authenticated' : 'anon'}; select set_config('request.jwt.claims', ${q(claims)}, true) \\g /dev/null\nselect public.${name}(${Object.entries(args).map(([k, v]) => `${k} => ${q(v)}`).join(', ')}); commit`)
    .catch(async (error) => { await door.sql('rollback').catch(() => {}); throw error; });
}
async function fresh() {
  for (const door of [db, ...doors]) await door.sql('rollback').catch(() => {});
  await db.sql(`truncate apply.jobs, apply.runs, apply.people, apply.counts, apply.blocked_companies cascade; truncate auth.users cascade;
    update apply.config set is_on = true, min_version = '0'; update apply.systems set is_on = true, paused_at = null, watch_from = '-infinity', why = ''; update apply.plans set per_month = 50`);
}
async function person({ plan = 'pro_monthly', status = 'active', start = "now() - interval '5 days'", end = "now() + interval '25 days'" } = {}) {
  const who = { id: randomUUID(), session: randomUUID() };
  await db.sql(`insert into auth.users (id) values ('${who.id}'); insert into auth.sessions (id, user_id) values ('${who.session}', '${who.id}')`);
  if (plan) await db.sql(`insert into public.subscriptions (user_id, plan, status, current_period_start, current_period_end) values ('${who.id}', '${plan}', '${status}', ${start}, ${end})`);
  return who;
}
let number = 1000;
const print = (c) => c.repeat(64);
async function job(who, { url, company, answers = print('a'), files = print('b') } = {}) {
  const n = ++number, id = randomUUID();
  await db.sql(`insert into public.applications (id, user_id, company) values ('${id}', '${who.id}', 'x')`);
  return { id, url: url || `https://boards.greenhouse.io/firm${n}/jobs/${n}`, company: company || 'Firm ' + n, answers, files };
}
const start = (who, jobs, door) => rpc('apply_start', { p_jobs: jobs, p_version: V }, who, door);
const claim = (key, j, more = {}, door) => rpc('apply_claim', { p_key: key, p_job: j.id, p_url: j.url, p_answers: j.answers, p_files: j.files, p_version: V, ...more }, null, door);
const use = (key, j, permit, door) => rpc('apply_use', { p_key: key, p_job: j.id, p_permit: permit }, null, door);
const result = (key, j, state, more = {}, door) => rpc('apply_result', { p_key: key, p_job: j.id, p_state: state, ...more }, null, door);
const PROOF = { p_proof: 'Thank you for applying to Harbor Co' };
// start to end, for tests that need sent jobs
async function send(who, j, state = 'sent', more = PROOF) {
  const run = await start(who, [j]); assert(run.ok, JSON.stringify(run));
  const yes = await claim(run.key, j); assert(yes.ok, JSON.stringify(yes));
  assert.deepEqual(await use(run.key, j, yes.permit), { ok: true });
  assert.equal((await result(run.key, j, state, more)).state, state);
  return run.key;
}
const no = (said, reason) => assert.deepEqual([said.ok, said.reason], [false, reason]);
const row = (j) => db.json(`select to_jsonb(j) from apply.jobs j where application_id = '${j.id}' order by approved_at desc limit 1`);
const mine = (who) => rpc('apply_mine', {}, who);

// ================================================================ the straight road
await test('one job, from Start to Sent, uses one of the plan', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]);
  assert(run.ok && /^[0-9a-f]{64}$/.test(run.key), JSON.stringify(run));
  const yes = await claim(run.key, j);
  assert(yes.ok && yes.validMs === 60000, JSON.stringify(yes));
  assert.equal((await mine(who)).plan.used, 0);
  assert((await use(run.key, j, yes.permit)).ok);
  assert.equal((await mine(who)).plan.used, 0);
  assert.equal((await result(run.key, j, 'sent', PROOF)).state, 'sent');
  const me = await mine(who);
  assert.deepEqual([me.plan.used, me.today, me.jobs[0].state, me.jobs[0].proof], [1, 1, 'sent', PROOF.p_proof]);
});
await test('neither the key nor a permission is stored readable', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j);
  const all = await db.sql(`select (select string_agg(r::text, '') from apply.runs r) || (select string_agg(j::text, '') from apply.jobs j)`);
  assert(run.ok && yes.ok && !all.includes(run.key) && !all.includes(yes.permit));
});

// ================================================================ strangers and rights
await test('strangers: no sign-in, no key, somebody else\'s job, key and rows', async () => {
  const a = await person(), b = await person(), j = await job(a);
  for (const [name, args] of [['apply_start', { p_jobs: [j], p_version: V }], ['apply_stop', {}], ['apply_mine', {}], ['apply_forget', {}], ['apply_numbers', {}]]) await assert.rejects(rpc(name, args), /permission denied/);
  await assert.rejects(rpc('apply_numbers', {}, a), /permission denied/);
  no(await start(b, [j]), 'fields');                                       // a's job
  const run = await start(a, [j]), other = await job(b), theirs = await start(b, [other]);
  no(await claim('f'.repeat(64), j), 'signed-out');
  no(await claim('', j), 'signed-out');
  no(await claim(null, j), 'signed-out');
  no(await claim(theirs.key, j), 'approval');                              // b's key, a's job
  const yes = await claim(run.key, j);
  no(await use(theirs.key, j, yes.permit), 'approval');
  no(await use('f'.repeat(64), j, yes.permit), 'signed-out');
  no(await use(run.key, j, 'f'.repeat(64)), 'used');
  no(await use(run.key, j, null), 'used');
  no(await result(theirs.key, j, 'sent', PROOF), 'approval');
  no(await rpc('apply_tell', { p_ref: (await row(j)).id, p_went: true }, b), 'fields');
  assert.equal((await mine(b)).jobs.length, 1);
  assert((await use(run.key, j, yes.permit)).ok);                          // and a's own way still works
});
await test('no role of the API can touch a table or an inner function', async () => {
  const left = await db.sql(`select r, t.relname from unnest(array['anon', 'authenticated', 'service_role']) r, pg_class t join pg_namespace n on n.oid = t.relnamespace
    where n.nspname = 'apply' and t.relkind = 'r' and (has_table_privilege(r, t.oid, 'select, insert, update, delete, truncate') or not t.relrowsecurity)`);
  assert.equal(left, '');
  assert.equal(await db.sql(`select r from unnest(array['anon', 'authenticated', 'service_role']) r where has_schema_privilege(r, 'apply', 'usage, create')`), '');
  assert.equal(await db.sql(`select r, p.proname from unnest(array['anon', 'authenticated', 'service_role']) r, pg_proc p where p.pronamespace = 'apply'::regnamespace and has_function_privilege(r, p.oid, 'execute')`), '');
  const open = await db.sql(`select string_agg(proname, ' ' order by proname) from pg_proc where pronamespace = 'public'::regnamespace and proname like 'apply\\_%' and has_function_privilege('anon', oid, 'execute')`);
  assert.equal(open, 'apply_claim apply_halt apply_result apply_use');
  assert.equal(await db.sql(`select proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'apply\\_%' and (not prosecdef or not 'search_path=""' = any(proconfig))`), '');
});
await test('signed out, blocked, deleted, anonymous or without a session: no', async () => {
  for (const change of ["delete from auth.sessions where id = 'S'", "update auth.sessions set not_after = now() - interval '1 second' where id = 'S'", "update auth.users set banned_until = now() + interval '1 day' where id = 'U'", "update auth.users set deleted_at = now() where id = 'U'"]) {
    const who = await person(), [j, k, l] = [await job(who), await job(who), await job(who)], run = await start(who, [j, k]), yes = await claim(run.key, k);
    await db.sql(change.replace('S', who.session).replace('U', who.id));
    no(await claim(run.key, j), 'signed-out');
    no(await use(run.key, k, yes.permit), 'signed-out');
    no(await start(who, [l]), 'signed-out');
  }
  const who = await person(), other = await person();
  no(await rpc('apply_mine', {}, { id: who.id, session: null }), 'signed-out');
  no(await rpc('apply_mine', {}, { id: who.id, session: other.session }), 'signed-out');
  no(await rpc('apply_mine', {}, { id: 'nonsense', session: who.session }), 'signed-out');
});
await test('an account that is deleted takes everything with it', async () => {
  const who = await person(); await send(who, await job(who));
  await db.sql(`delete from auth.users where id = '${who.id}'`);
  assert.equal(await db.sql(`select (select count(*) from apply.jobs) + (select count(*) from apply.runs) + (select count(*) from apply.people)`), '0');
});

// ================================================================ the permission
await test('a permission works once, and a second one is never given', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j);
  no(await claim(run.key, j), 'used');
  assert((await use(run.key, j, yes.permit)).ok);
  no(await use(run.key, j, yes.permit), 'used');
  no(await claim(run.key, j), 'used');
  await result(run.key, j, 'sent', PROOF);
  no(await use(run.key, j, yes.permit), 'used');
});
await test('a permission is dead after 60 seconds, and the job is free again', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j);
  no(await start(who, [j]), 'duplicate');                                  // while it is alive nobody else gets one
  await db.sql(`update apply.jobs set allowed_at = allowed_at - interval '59 seconds'`);
  no(await start(who, [j]), 'duplicate');
  await db.sql(`update apply.jobs set allowed_at = allowed_at - interval '1 second'`);
  no(await use(run.key, j, yes.permit), 'expired');
  no(await claim(run.key, j), 'used');
  no(await result(run.key, j, 'sent', PROOF), 'not-used');
  assert.equal((await mine(who)).today, 0);
  await send(who, j);
});
if (process.env.SLOW) await test('the same with a real minute', async () => {
  const who = await person(), [j, k] = [await job(who), await job(who)], run = await start(who, [j, k]), yes = await claim(run.key, j);
  await sleep(50000);
  const late = await claim(run.key, k);
  await sleep(10500);
  no(await use(run.key, j, yes.permit), 'expired');
  assert((await use(run.key, k, late.permit)).ok);
});
await test('only the approved job, answers and files', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]);
  for (const more of [{ p_answers: print('c') }, { p_files: print('c') }, { p_answers: null }, { p_files: null }, { p_url: 'https://boards.greenhouse.io/firm/jobs/999999' }, { p_url: 'https://example.com/' }, { p_url: null }, { p_job: randomUUID() }]) no(await claim(run.key, j, more), 'approval');
  assert((await claim(run.key, j)).ok);
});
await test('an approval ends after 12 hours', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]);
  await db.sql(`update apply.runs set ends_at = now()`);
  no(await claim(run.key, j), 'approval');
});
await test('Stop: on one device it stops all, before the claim and between claim and click', async () => {
  const who = await person(), [j, k, l] = [await job(who), await job(who), await job(who)];
  const run = await start(who, [j, k]), second = await start(who, [l]), yes = await claim(run.key, j);
  assert.deepEqual(await rpc('apply_stop', {}, who), { ok: true, finishing: false });
  no(await use(run.key, j, yes.permit), 'stopped'); no(await claim(run.key, k), 'stopped'); no(await claim(second.key, l), 'stopped');
  const again = await start(who, [k]), y2 = await claim(again.key, k);      // a new Start is a new decision
  assert((await use(again.key, k, y2.permit)).ok);
  assert.deepEqual(await rpc('apply_halt', { p_key: again.key }), { ok: true, finishing: true });
  assert.equal((await result(again.key, k, 'sent', PROOF)).state, 'sent');   // what was pressed can still say how it ended
});

// ================================================================ the plan
await test('plan: none, wrong, ended, just ended', async () => {
  for (const about of [{ plan: null }, { plan: 'something' }, { status: 'canceled' }, { status: 'past_due' }, { end: "now() - interval '4 days'" }]) { const who = await person(about); no(await start(who, [await job(who)]), 'plan'); }
  const late = await person({ end: "now() - interval '2 days'" }); assert((await start(late, [await job(late)])).ok);
  const who = await person(), j = await job(who), run = await start(who, [j]);
  await db.sql(`update public.subscriptions set status = 'canceled'`);
  no(await claim(run.key, j), 'plan');
});
await test('plan: only Sent uses it up, and the last one is not given out twice', async () => {
  await db.sql('update apply.plans set per_month = 2');
  const who = await person();
  await send(who, await job(who), 'not confirmed'); await send(who, await job(who), 'confirm with employer'); await send(who, await job(who), 'needs you', { p_reason: 'refused', p_pressed: true });
  await send(who, await job(who));
  assert.equal((await mine(who)).plan.used, 1);
  const [j, k] = [await job(who), await job(who)], run = await start(who, [j, k]), yes = await claim(run.key, j);
  assert(yes.ok); no(await claim(run.key, k), 'plan-limit');
  await use(run.key, j, yes.permit); no(await claim(run.key, k), 'plan-limit');
  await result(run.key, j, 'failed', { p_pressed: false }); assert((await claim(run.key, k)).ok);
});
await test('plan: a month begins on the day the plan began, also for a yearly plan and after short months', async () => {
  const at = (from, today) => db.sql(`with f as (select pg_get_functiondef('apply.plan_of(uuid)'::regprocedure) d) select 1 from f`).then(async () => {
    const who = await person({ plan: 'pro_yearly', start: `timestamptz '${from}'`, end: 'null' });
    // the same function with another today
    await db.sql(`do $x$ begin execute replace(replace(pg_get_functiondef('apply.plan_of(uuid)'::regprocedure), 'apply.plan_of', 'pg_temp.plan_then'), 'clock_timestamp()', 'timestamptz ''${today}'''); end $x$`);
    return db.sql(`select to_char(since at time zone 'UTC', 'YYYY-MM-DD HH24:MI') from pg_temp.plan_then('${who.id}')`);
  });
  assert.equal(await at('2026-01-31 10:00+00', '2026-02-28 09:00+00'), '2026-01-31 10:00');
  assert.equal(await at('2026-01-31 10:00+00', '2026-02-28 11:00+00'), '2026-02-28 10:00');
  assert.equal(await at('2026-01-31 10:00+00', '2026-03-30 11:00+00'), '2026-02-28 10:00');
  assert.equal(await at('2026-01-31 10:00+00', '2026-03-31 11:00+00'), '2026-03-31 10:00');
  assert.equal(await at('2025-12-15 00:00+00', '2026-12-30 00:00+00'), '2026-12-15 00:00');
  const who = await person({ start: "now() - interval '45 days'" }); await send(who, await job(who));
  await db.sql(`update apply.jobs set pressed_at = now() - interval '35 days'`);
  assert.equal((await mine(who)).plan.used, 0);
});

// ================================================================ the limits
await test('daily: 10 unless changed, 25 at the very most, a lower wish of the browser counts, a higher one does not', async () => {
  const who = await person(); await db.sql(`update apply.plans set per_month = 1000`);
  const first = []; for (let i = 0; i < 11; i++) first.push(await job(who));
  const run = await start(who, first);
  const go = async (r, j, more) => { const yes = await claim(r.key, j, more); if (yes.ok) { await use(r.key, j, yes.permit); await result(r.key, j, 'sent', PROOF); } return yes; };
  assert((await go(run, first[0], { p_limit: 1 })).ok); no(await go(run, first[1], { p_limit: 1 }), 'daily');
  for (let i = 1; i < 10; i++) assert((await go(run, first[i])).ok);
  no(await go(run, first[10], { p_limit: 25 }), 'daily');
  for (const wrong of [0, 26, -1, null]) no(await rpc('apply_set_limit', { p_limit: wrong }, who), 'fields');
  await assert.rejects(db.sql(`update apply.people set daily_limit = 26`), /check/);
  assert((await rpc('apply_set_limit', { p_limit: 25 }, who)).ok);
  const more = []; for (let i = 0; i < 16; i++) more.push(await job(who));
  const second = await start(who, more);
  for (let i = 0; i < 15; i++) assert((await go(second, more[i])).ok, 'number ' + (i + 11));
  no(await go(second, more[15]), 'daily');
  await db.sql(`update apply.jobs set pressed_at = pressed_at - interval '24 hours', allowed_at = allowed_at - interval '24 hours' where id = (select id from apply.jobs where state = 'sent' order by pressed_at limit 1)`);
  assert((await go(second, more[15])).ok);                                  // one place is free again after 24 hours
});
await test('daily: what was not pressed gives its place back, but not without end', async () => {
  const who = await person(); await db.sql(`update apply.plans set per_month = 1000`); const j = await job(who);
  await rpc('apply_set_limit', { p_limit: 1 }, who);
  let given = 0, said;
  for (let i = 0; i < 59; i++) { const run = await start(who, [j]); if (!run.ok) { said = run; break; } said = await claim(run.key, j); if (!said.ok) break; given++; await use(run.key, j, said.permit); await result(run.key, j, 'needs you', { p_reason: 'changed', p_pressed: false }); }
  assert.equal(given, 59);
  await db.sql(`insert into apply.jobs (user_id, system, job_key, state, allowed_at) select '${who.id}', 'lever', 'x' || n, 'needs you', now() from generate_series(1, 16) n`);
  no(await start(who, [j]), 'daily');
});
await test('company: two in 30 days, whatever its name or address looks like', async () => {
  const who = await person();
  await send(who, await job(who, { url: 'https://boards.greenhouse.io/acme/jobs/1', company: 'Acme, Inc.' }));
  await send(who, await job(who, { url: 'https://jobs.lever.co/acme-hq/0a1b2c3d-0000-4000-8000-000000000001', company: 'ACME LLC' }), 'not confirmed');
  no(await start(who, [await job(who, { url: 'https://jobs.lever.co/other/0a1b2c3d-0000-4000-8000-000000000002', company: 'The Acme Company' })]), 'company-limit');   // the name
  await send(who, await job(who, { url: 'https://boards.greenhouse.io/acme/jobs/7', company: 'Totally Different' }).then((j) => (j.url = j.url.replace('acme', 'different'), j)));
  await send(who, await job(who, { url: 'https://job-boards.greenhouse.io/different/jobs/8', company: 'Something' }));
  no(await start(who, [await job(who, { url: 'https://job-boards.greenhouse.io/Different/jobs/9', company: 'Third Name' })]), 'company-limit');                       // the address
  await db.sql(`update apply.jobs set pressed_at = pressed_at - interval '30 days' where job_key = '1'`);
  assert((await start(who, [await job(who, { url: 'https://boards.greenhouse.io/acme/jobs/3', company: 'Acme' })])).ok);
});
await test('company names', async () => {
  for (const [name, flat] of [['Acme, Inc.', 'acme'], ['The Company Co', 'thecompanyco'], ['Coca-Cola Co.', 'cocacola'], ['Costco', 'costco'], ['Société Générale', 'sociétégénérale'], ['株式会社', '株式会社'], ['', '']]) assert.equal(await db.sql(`select apply.flat(${q(name)})`), flat);
});

// ================================================================ never twice
const SAME = ['https://boards.greenhouse.io/acme/jobs/4567', 'https://job-boards.greenhouse.io/acme/jobs/4567', 'HTTPS://BOARDS.GREENHOUSE.IO/acme/jobs/4567?gh_src=abc#app', 'https://boards.greenhouse.io/acme/jobs/4567/confirmation', 'https://boards.greenhouse.io/acme/jobs/0004567', 'https://boards.greenhouse.io/other-name/jobs/4567'];
await test('never twice: other links, another row, another resume, another device, after every ending that may be in', async () => {
  for (const [state, more] of [['sent', PROOF], ['confirm with employer', PROOF], ['not confirmed', {}]]) {
    const who = await person(); await send(who, await job(who, { url: SAME[0] }), state, more);
    for (const url of SAME) no(await start(who, [await job(who, { url, company: 'New Name', answers: print('1'), files: print('2') })]), 'duplicate');
    await db.sql(`update apply.jobs set pressed_at = now() - interval '3 years', approved_at = now() - interval '3 years', allowed_at = now() - interval '3 years'; delete from public.applications; select apply.sweep()`);
    no(await start(who, [await job(who, { url: SAME[1] })]), 'duplicate');      // never means never, also when the row in the job list is gone
  }
  const who = await person(); assert((await start(who, [await job(who, { url: 'https://boards.eu.greenhouse.io/acme/jobs/4567' })])).ok);
});
await test('never twice: both links in one Start', async () => {
  const who = await person(), [j, k] = [await job(who, { url: SAME[0] }), await job(who, { url: SAME[1] })], run = await start(who, [j, k]);
  assert((await claim(run.key, j)).ok); no(await claim(run.key, k), 'duplicate');
});
await test('never twice: a job the person sent by hand', async () => {
  const who = await person();
  assert((await rpc('apply_by_hand', { p_url: SAME[0], p_company: 'Acme' }, who)).ok); assert((await rpc('apply_by_hand', { p_url: SAME[1], p_company: 'Acme' }, who)).ok);
  no(await start(who, [await job(who, { url: SAME[2] })]), 'duplicate');
  const me = await mine(who); assert.deepEqual([me.today, me.plan.used, me.jobs.length], [0, 0, 1]);
});
await test('two devices at the same moment: one yes', async () => {
  for (let i = 0; i < 25; i++) {
    const who = await person(), [j, k] = [await job(who, { url: SAME[0] }), await job(who, { url: SAME[1] })];
    const a = await start(who, [j]), b = await start(who, [k]);
    const both = await Promise.all([claim(a.key, j, {}, doors[0]), claim(b.key, k, {}, doors[1])]);
    assert.equal(both.filter((each) => each.ok).length, 1); assert.equal(both.find((each) => !each.ok).reason, 'duplicate');
  }
});
await test('two sessions, the first one still open: the second waits, then sees it', async () => {
  const who = await person(), [j, k] = [await job(who, { url: SAME[0] }), await job(who, { url: SAME[1] })], a = await start(who, [j]), b = await start(who, [k]);
  await doors[1].sql(`begin; set local role anon`);
  const first = await doors[1].json(`select public.apply_claim(${q(a.key)}, ${q(j.id)}, ${q(j.url)}, ${q(j.answers)}, ${q(j.files)}, '2.0.0')`);
  assert(first.ok);
  let back = false; const second = claim(b.key, k).then((said) => { back = true; return said; });
  await sleep(400); assert.equal(back, false);
  await doors[1].sql('commit'); no(await second, 'duplicate');
});
await test('two sessions: the last place of the day, the company and the plan goes to one', async () => {
  for (const [setup, reason, company] of [[(who) => rpc('apply_set_limit', { p_limit: 1 }, who), 'daily'], [() => db.sql('update apply.plans set per_month = 1'), 'plan-limit'], [async (who) => send(who, await job(who, { company: 'Same' })), 'company-limit', 'Same']]) {
    const who = await person(), [j, k] = [await job(who, { company }), await job(who, { company })]; await setup(who);
    const run = await start(who, [j, k]);
    const both = await Promise.all([claim(run.key, j, {}, doors[0]), claim(run.key, k, {}, doors[1])]);
    assert.deepEqual(both.map((each) => each.reason || 'yes').sort(), [reason, 'yes'].sort());
    await db.sql('update apply.plans set per_month = 50');
  }
});
await test('two sessions: the same permission pressed twice, and Stop against the click', async () => {
  for (let i = 0; i < 15; i++) {
    const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j);
    const both = await Promise.all([use(run.key, j, yes.permit, doors[0]), use(run.key, j, yes.permit, doors[1])]);
    assert.equal(both.filter((each) => each.ok).length, 1);
    const k = await job(who), r2 = await start(who, [k]), y2 = await claim(r2.key, k);
    const [pressed, stopped] = await Promise.all([use(r2.key, k, y2.permit, doors[0]), rpc('apply_stop', {}, who, doors[1])]);
    assert(stopped.ok); if (!pressed.ok) assert.equal(pressed.reason, 'stopped'); else assert((await row(k)).state === 'pressing');
    if (!stopped.finishing) assert.equal(pressed.ok, false);     // "nothing is being sent" is a promise
  }
});
await test('a queue that does not move: an error within seconds, never a yes', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]);
  await db.sql(`begin; select 1 from apply.people where user_id = '${who.id}' for update`);
  const t = Date.now(); await assert.rejects(claim(run.key, j), /lock timeout/); assert(Date.now() - t < 4500);
  await db.sql('commit'); assert((await claim(run.key, j)).ok);
});

// ================================================================ switches
await test('switches: everything, one system, one company, old versions, also between claim and click', async () => {
  const tries = [["select apply.turn('all', false)", "select apply.turn('all', true)", 'off'], ["select apply.turn('greenhouse', false, 'x')", "select apply.turn('greenhouse', true)", 'system-off'],
    ["select apply.block_company('Bad Firm Inc')", "select apply.block_company('bad firm', false)", 'company-off'], ["select apply.block_company('badtenant')", "select apply.block_company('badtenant', false)", 'company-off']];
  for (const [off, on, reason] of tries) {
    const who = await person(), make = () => job(who, { company: 'Bad Firm', url: `https://boards.greenhouse.io/badtenant/jobs/${++number}` }), [j, k] = [await make(), await make()], run = await start(who, [j, k]), yes = await claim(run.key, j);
    await db.sql(off);
    no(await use(run.key, j, yes.permit), reason); no(await claim(run.key, k), reason); no(await start(who, [k]), reason);
    if (reason === 'system-off') { const l = await job(who, { url: 'https://jobs.lever.co/ok/0a1b2c3d-0000-4000-8000-00000000000f' }), r = await start(who, [l]); assert((await claim(r.key, l)).ok); }
    await db.sql(on); assert((await claim(run.key, k)).ok);
  }
  await db.sql(`update apply.config set min_version = '2.1.0'`);
  const who = await person(), j = await job(who);
  no(await start(who, [j]), 'version');
  assert((await rpc('apply_start', { p_jobs: [j], p_version: '2.10.0' }, who)).ok);
  for (const wrong of ['', null, 'x', '9.9.9.9.9', '99999999999999']) no(await rpc('apply_start', { p_jobs: [j], p_version: wrong }, who), 'version');
});
await test('the first install is off, and a second install changes nothing', async () => {
  await db.sql('create database second'); const root = new Session('root_user', 'second');
  await root.sql('grant create on database second to installer; alter schema public owner to installer; create schema auth; grant usage on schema auth to installer, anon, authenticated; create table auth.users (id uuid primary key, banned_until timestamptz, deleted_at timestamptz); create table auth.sessions (id uuid, user_id uuid, not_after timestamptz); create function auth.jwt() returns jsonb language sql as $$ select null::jsonb $$; grant all on auth.users, auth.sessions to installer; set role installer; create table public.subscriptions (user_id uuid, plan text, status text, current_period_start timestamptz, current_period_end timestamptz, created_at timestamptz); create table public.applications (id uuid, user_id uuid); reset role');
  runFile(join(top, 'sql/01-apply.sql'), 'installer', 'second');
  assert.equal(await root.sql('select (select is_on from apply.config), (select bool_or(is_on) from apply.systems)'), 'f|f');
  await root.sql(`select apply.turn('all', true); select apply.turn('lever', true); update apply.plans set per_month = 7`);
  runFile(join(top, 'sql/01-apply.sql'), 'installer', 'second');
  assert.equal(await root.sql('select (select is_on from apply.config), (select is_on from apply.systems where system = \'lever\'), (select min(per_month) from apply.plans)'), 't|t|7');
  runFile(join(top, 'sql/99-undo.sql'), 'installer', 'second');
  assert.equal(await root.sql(`select count(*) from pg_proc where proname like 'apply\\_%' union all select count(*) from pg_namespace where nspname = 'apply' union all select count(*) from pg_class where relname = 'applications'`), '0\n0\n1');
  root.close();
});

// ================================================================ results
await test('results: said twice, late proof, and never backwards', async () => {
  const who = await person(), j = await job(who), key = await send(who, j, 'not confirmed', { p_reason: 'noproof' });
  assert.deepEqual(await result(key, j, 'not confirmed', { p_reason: 'noproof' }), { ok: true, state: 'not confirmed' });
  assert.equal((await result(key, j, 'needs you', { p_pressed: false })).state, 'not confirmed');       // must not open the job again
  assert.equal((await result(key, j, 'sent', { p_reason: 'late', ...PROOF })).state, 'sent');
  for (const [state, more] of [['sent', { p_proof: 'other words' }], ['not confirmed', {}], ['failed', { p_pressed: false }], ['needs you', { p_pressed: false }], ['confirm with employer', PROOF]]) assert.equal((await result(key, j, state, more)).state, 'sent');
  const me = await mine(who); assert.deepEqual([me.plan.used, me.jobs[0].proof], [1, PROOF.p_proof]);
  assert.equal(await db.sql(`select sum(n) from apply.counts where what = 'sent'`), '1');
});
await test('results: twenty at once count once', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j); await use(run.key, j, yes.permit);
  await Promise.all(Array.from({ length: 21 }, (_, i) => result(run.key, j, 'sent', PROOF, doors[i % 3])));
  assert.equal((await mine(who)).plan.used, 1); assert.equal(await db.sql(`select sum(n) from apply.counts where what = 'sent'`), '1');
});
await test('results: what is refused', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]);
  no(await result(run.key, j, 'sent', PROOF), 'not-used');                                              // never asked
  no(await result(run.key, j, 'not confirmed'), 'not-used');
  const yes = await claim(run.key, j); no(await result(run.key, j, 'sent', PROOF), 'not-used');          // asked, not pressed
  await use(run.key, j, yes.permit);
  for (const [state, more] of [['sent', {}], ['sent', { p_proof: '  ' }], ['confirm with employer', {}], ['needs you', {}], ['failed', {}], ['pressing', {}], ['by hand', {}], [null, {}], ['not confirmed', { p_reason: 'Robin Vale, robin@example.com' }]]) no(await result(run.key, j, state, more), 'fields');
  assert.equal((await row(j)).state, 'pressing');
});
await test('results: after Stop, signing out and 12 hours they still arrive. After 30 days they do not', async () => {
  const who = await person(), j = await job(who), run = await start(who, [j]), yes = await claim(run.key, j); await use(run.key, j, yes.permit);
  await rpc('apply_stop', {}, who); await db.sql(`delete from auth.sessions; update apply.runs set ends_at = now() - interval '1 day'`);
  assert.equal((await result(run.key, j, 'not confirmed')).state, 'not confirmed');
  await db.sql(`update apply.runs set started_at = now() - interval '30 days'; select apply.sweep()`);
  no(await result(run.key, j, 'sent', PROOF), 'signed-out');
});
await test('results: "needs you" after the click by the page\'s own refusal opens the job for a new approval, and the day still counts it', async () => {
  const who = await person(), j = await job(who); await send(who, j, 'needs you', { p_reason: 'refused', p_pressed: true });
  assert.equal((await mine(who)).today, 1); await send(who, j); assert.equal((await mine(who)).today, 2);
});
await test('results: pressed and never heard of again stays blocked, and the real answer can still come', async () => {
  const who = await person(), [j, k] = [await job(who), await job(who)], run = await start(who, [j, k]);
  for (const each of [j, k]) await use(run.key, each, (await claim(run.key, each)).permit);
  await db.sql(`update apply.jobs set pressed_at = pressed_at - interval '61 minutes'; select apply.sweep()`);
  assert.deepEqual([(await row(j)).state, (await row(j)).reason], ['not confirmed', 'no-result']); no(await start(who, [j]), 'duplicate');
  assert.equal((await result(run.key, j, 'sent', PROOF)).state, 'sent'); assert.equal((await result(run.key, k, 'needs you', { p_reason: 'changed', p_pressed: false })).state, 'needs you');
  await send(who, k);
});
await test('proof: no email addresses, no phone numbers, 600 characters', async () => {
  const who = await person(), j = await job(who);
  await send(who, j, 'sent', { p_proof: 'Thank you for applying! We wrote to robin.vale+jobs@example.com and may call +1 (214) 555-0123. ' + 'x'.repeat(3000) });
  const { proof } = await row(j); assert(!/robin|214|0123/.test(proof) && proof.includes('Thank you for applying') && proof.length === 600);
});
await test('the person says how it went', async () => {
  const who = await person(), j = await job(who); await send(who, j, 'not confirmed');
  const ref = (await row(j)).id;
  assert.equal((await rpc('apply_tell', { p_ref: ref, p_went: false }, who)).state, 'not confirmed'); no(await start(who, [j]), 'duplicate');
  assert.equal((await rpc('apply_tell', { p_ref: ref, p_went: true }, who)).state, 'sent'); assert.equal((await mine(who)).plan.used, 1);
  assert.equal((await rpc('apply_tell', { p_ref: ref, p_went: false }, who)).state, 'sent');
});
await test('Start: what it does not take', async () => {
  const who = await person(), j = await job(who);
  for (const jobs of [null, [], {}, '"x"', [null], [1], [{}], [j, j], Array(26).fill(j), [{ ...j, id: 'x' }], [{ ...j, answers: 'yes' }], [{ ...j, files: undefined }], [{ ...j, company: ' ' }], [{ ...j, url: 'x'.repeat(3000) }]]) no(await start(who, jobs), 'fields');
  for (const url of ['http://boards.greenhouse.io/a/jobs/1', 'https://boards.greenhouse.io.evil.example/a/jobs/1', 'https://x@boards.greenhouse.io/a/jobs/1', 'https://evil.example/?https://boards.greenhouse.io/a/jobs/1', 'https://boards.greenhouse.io/a/jobs/x']) no(await start(who, [{ ...j, url }]), 'link');
  const k = await job(who, { url: 'https://example.com/' }), some = await start(who, [j, k]); assert.deepEqual([some.jobs, some.refused], [[j.id], [{ id: k.id, reason: 'link' }]]);
});

// ================================================================ our numbers, the pause, forgetting
await test('numbers: right, and nothing about a person in them', async () => {
  const who = await person(), [j, k] = [await job(who, { company: 'Secret Firm' }), await job(who)]; await send(who, j);
  const run = await start(who, [k]); await result(run.key, k, 'needs you', { p_reason: 'question', p_pressed: false });
  const l = await job(who), r2 = await start(who, [l]); await result(r2.key, l, 'failed', { p_reason: 'robin-vale-dallas', p_pressed: false });
  no(await claim(r2.key, l), 'used');
  const door = doors[0]; await door.sql('begin; set local role service_role'); const all = await door.json('select public.apply_numbers()'); await door.sql('commit');
  assert.deepEqual(all.counts.map(({ what, reason, n }) => [what, reason, n].join('/')).sort(), ['allowed//1', 'failed/other/1', 'needs you/question/1', 'pressed//1', 'refused/used/1', 'sent//1', 'start//3']);
  const text = JSON.stringify(all); for (const word of [who.id, j.id, 'ecret', 'robin', 'firm']) assert(!text.includes(word), word);
});
const failing = async (people, each, reason = 'no-form') => { for (let p = 0; p < people; p++) { const who = await person(); for (let i = 0; i < each; i++) { const j = await job(who), run = await start(who, [j]); if (!run.ok) return run.reason; await result(run.key, j, 'needs you', { p_reason: reason, p_pressed: false }); } } };
const isPaused = () => db.sql(`select paused_at is not null from apply.systems where system = 'greenhouse'`).then((said) => said === 't');
await test('pause: when a system jumps, and it stays until a person lifts it', async () => {
  for (let i = 0; i < 4; i++) { const who = await person(); await send(who, await job(who)); }
  await failing(2, 2); assert.equal(await isPaused(), false);
  await failing(1, 1); assert.equal(await isPaused(), true);
  const who = await person(); no(await start(who, [await job(who)]), 'system-off');
  assert.match(await db.sql(`select why from apply.systems where system = 'greenhouse'`), /^automatic: 5 of the last 9 failed, 3 people/);
  assert.equal(await db.sql(`select paused_at is null from apply.systems where system = 'lever'`), 't');
  await db.sql(`select apply.turn('greenhouse', true)`); assert.equal(await failing(2, 2), undefined); assert.equal(await isPaused(), false);   // the old failures no longer count
});
await test('pause: not by one or two people, not by questions, not by its usual share', async () => {
  await failing(1, 12); await failing(1, 12); assert.equal(await isPaused(), false);
  await fresh(); await failing(6, 3, 'question'); assert.equal(await isPaused(), false);
  await fresh(); await db.sql(`insert into apply.counts values (current_date - 1, 'greenhouse', 'sent', '', 60), (current_date - 1, 'greenhouse', 'needs you', 'no-form', 40)`);
  for (let i = 0; i < 6; i++) { const who = await person(); await send(who, await job(who)); }
  await failing(5, 1); assert.equal(await isPaused(), false);
});
await test('forget: at once what can go, all of it after 31 days, and no way around the limits', async () => {
  const who = await person(), j = await job(who); await rpc('apply_set_limit', { p_limit: 1 }, who);
  const key = await send(who, j), other = await person(); await send(other, await job(other));
  assert((await rpc('apply_forget', {}, who)).ok);
  const left = await db.json(`select to_jsonb(j) from apply.jobs j where user_id = '${who.id}'`);
  for (const each of ['proof', 'answers_print', 'files_print', 'application_id', 'run_id', 'permit_hash']) assert.equal(left[each], null, each);
  no(await result(key, j, 'sent', PROOF), 'signed-out'); no(await start(who, [await job(who)]), 'daily'); no(await start(who, [j]), 'duplicate'); assert.equal((await mine(who)).plan.used, 1);
  await db.sql(`update apply.jobs set forget_at = now() where user_id = '${who.id}'; select apply.sweep()`);
  assert.equal(await db.sql('select count(*) from apply.jobs'), '1');
});
await test('the hourly clean-up deletes what the README says', async () => {
  const who = await person(), j = await job(who), k = await job(who); await send(who, j); await start(who, [k]);
  await db.sql(`update apply.jobs set approved_at = now() - interval '33 days'; select apply.sweep()`);
  const one = await row(j); assert.deepEqual([one.company, one.tenant, one.answers_print, one.files_print, one.proof], ['', '', null, null, PROOF.p_proof]); assert.equal(await row(k), null);
  await db.sql(`update apply.jobs set approved_at = now() - interval '181 days'; select apply.sweep()`); assert.equal((await row(j)).proof, null);
  no(await start(who, [j]), 'duplicate');
});
await test('many people and the clean-up at once: nobody waits for ever', async () => {
  const all = []; for (let i = 0; i < 12; i++) { const who = await person(); all.push([who, [await job(who), await job(who, { url: `https://jobs.lever.co/t${i}/0a1b2c3d-0000-4000-8000-${String(i).padStart(12, '0')}` })]]); }
  let sweeping = true; const sweeps = (async () => { while (sweeping) await db.sql('select apply.sweep()'); })();
  await Promise.all([0, 1, 2].map(async (d) => { for (const [who, jobs] of all.filter((_, i) => i % 3 === d)) { const run = await start(who, d ? jobs : [...jobs].reverse(), doors[d]); for (const j of jobs) { const yes = await claim(run.key, j, {}, doors[d]); assert(yes.ok); await use(run.key, j, yes.permit, doors[d]); await result(run.key, j, 'sent', PROOF, doors[d]); } } }));
  sweeping = false; await sweeps; assert.equal(await db.sql(`select sum(n) from apply.counts where what = 'sent'`), '24');
});

// ================================================================ the client, over HTTP, with the browser's clock wrong
let mode = 'ok', calls = [];
const http = createServer(async (ask, reply) => {
  let body = ''; for await (const part of ask) body += part;
  calls.push([ask.url, body]);
  const name = ask.url.split('/').pop(), answer = (status, text) => { reply.writeHead(status, { 'content-type': 'application/json' }); reply.end(text); };
  if (mode === 'silent') return;
  if (mode === 'broken') return answer(500, '{"message":"x"}');
  if (mode === 'strange') return answer(200, '{"ok":"yes"}');
  if (mode === 'page') return answer(200, '<html>');
  try { const said = JSON.stringify(await rpc(name, JSON.parse(body))); if (mode === 'lost') return ask.socket.destroy(); answer(200, said); } catch (error) { answer(400, JSON.stringify({ message: error.message })); }
});
await new Promise((done) => http.listen(0, '127.0.0.1', done));
const disk = {}, heard = { alarm: [], start: [] }, alarms = new Set();
globalThis.chrome = { storage: { local: { get: async (name) => ({ [name]: structuredClone(disk[name]) }), set: async (all) => Object.assign(disk, structuredClone(all)) } }, alarms: { create: async (name) => alarms.add(name), clear: async (name) => alarms.delete(name), onAlarm: { addListener: (f) => heard.alarm.push(f) } }, runtime: { onStartup: { addListener: (f) => heard.start.push(f) } } };
const { SERVER } = await import('../client/server.js'); const gate = await import('../client/gate.js');
const ours = { url: `http://127.0.0.1:${http.address().port}`, key: 'public' };
Object.assign(SERVER, ours);
const packet = () => ({ id: randomUUID(), text: 'Robin Vale\nCook', given: [{ ask: 'Can you lift 40 pounds?', answer: 'Yes' }], profile: { firstName: 'Robin' }, resume: { base64: 'AAAA' } });
async function ready_() { const who = await person(), j = await job(who), run = await start(who, [j]); return { who, j, key: run.key, ask: { runKey: run.key, job: j.id, url: j.url, answers: j.answers, files: j.files, version: V } }; }

await test('client: no server set, down, slow, broken, strange: never a permission', async () => {
  const { ask, j } = await ready_();
  Object.assign(SERVER, { url: '', key: '' }); await assert.rejects(gate.claimSubmit(ask));
  Object.assign(SERVER, { url: 'http://127.0.0.1:1', key: 'public' }); await assert.rejects(gate.claimSubmit(ask));
  Object.assign(SERVER, ours);
  for (mode of ['broken', 'strange', 'page', 'silent']) { const t = Date.now(); await assert.rejects(gate.claimSubmit(ask)); assert(Date.now() - t < 7000); assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: print('a') }), false); }
  mode = 'ok'; assert.equal((await row(j)).state, 'waiting');
  const yes = await gate.claimSubmit(ask); assert(yes.ok); assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token }), true); assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token }), false);
});
await test('client: a lost yes sends nothing and does not use up the job', async () => {
  const { ask, j, who } = await ready_();
  mode = 'lost'; await assert.rejects(gate.claimSubmit(ask)); mode = 'ok'; assert.equal((await row(j)).state, 'allowed');
  await gate.report({ runKey: ask.runKey, job: ask.job, state: 'needs you', reason: 'no-server', pressed: false }); assert.equal((await row(j)).state, 'needs you'); await send(who, j);
});
await test('client: a lost yes to the click means no click. It stays blocked until we are told', async () => {
  const { ask, j, who } = await ready_(), yes = await gate.claimSubmit(ask);
  mode = 'lost'; assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token }), false); mode = 'ok'; no(await start(who, [j]), 'duplicate');
  await gate.report({ runKey: ask.runKey, job: ask.job, state: 'needs you', reason: 'no-server', pressed: false }); await send(who, j);
});
await test('client: a browser clock that is a day off, either way, changes nothing', async () => {
  const real = Date.now;
  for (const off of [-86400000, 86400000, 7 * 60000, -7 * 60000]) {
    const { ask } = await ready_(); Date.now = () => real() + off;
    try { const yes = await gate.claimSubmit(ask), left = yes.expiresAt - Date.now(); assert(yes.ok && left > 50000 && left <= 60000, String(left)); assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token }), true); } finally { Date.now = real; }
  }
  // a clock set back can't keep a permission alive: ours decides
  const { ask, j } = await ready_(), yes = await gate.claimSubmit(ask); await db.sql(`update apply.jobs set allowed_at = allowed_at - interval '60 seconds' where application_id = '${j.id}'`); assert.equal(await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token }), false);
});
await test('client: results wait on disk and are repeated, in order, until answered', async () => {
  const { ask, j } = await ready_(), yes = await gate.claimSubmit(ask); await gate.usePermit({ runKey: ask.runKey, job: ask.job, token: yes.token });
  mode = 'broken'; assert.equal(await gate.report({ runKey: ask.runKey, job: ask.job, state: 'not confirmed', reason: 'noproof' }), false);
  mode = 'lost'; assert.equal(await gate.report({ runKey: ask.runKey, job: ask.job, state: 'sent', reason: 'late', proof: 'Thank you for applying' }), false);
  assert.equal(disk.applyReports.length, 2); assert(alarms.has('apply-reports')); mode = 'ok';
  heard.alarm[0]({ name: 'apply-reports' }); await gate.sendReports();
  assert.equal(disk.applyReports.length, 0); assert.equal((await row(j)).state, 'sent'); assert.equal(await db.sql(`select sum(n) from apply.counts where what in ('sent', 'not confirmed')`), '2'); assert(!alarms.has('apply-reports'));
});
await test('client: what goes to our server holds no answer, no name and no file', async () => {
  const p = packet(), printKey = applyPrints.newKey(), prints = await applyPrints.of(p, printKey), who = await person(), j = { ...await job(who), ...prints }; calls = [];
  const run = await start(who, [j]); await gate.claimSubmit({ runKey: run.key, job: j.id, url: j.url, ...prints, version: V, plan: 'secret plan', facts: { gender: 'x' } });
  const text = JSON.stringify(calls); for (const word of ['Robin', 'lift', 'AAAA', printKey, 'secret', 'gender']) assert(!text.includes(word), word);
});
await test('fingerprints: the page and the extension agree, and every change shows', async () => {
  const p = packet(), k = applyPrints.newKey(), first = await applyPrints.of(p, k);
  const page = { id: p.id, resumeText: p.text, answers: p.given, profile: { website: '', firstName: ' Robin ' }, resume: { ...p.resume, name: 'a.pdf' }, letter: null }; assert.deepEqual(await applyPrints.of(page, k), first);
  const differ = async (change, which) => { const c = structuredClone(p); change(c); const now = await applyPrints.of(c, k); for (const each of ['answers', 'files']) assert.equal(now[each] !== first[each], which.includes(each), each); };
  await differ((c) => { c.given[0].answer = 'No'; }, 'answers'); await differ((c) => { c.profile.phone = '1'; }, 'answers'); await differ((c) => { c.text += '.'; }, 'answers'); await differ((c) => { c.resume.base64 = 'AAAB'; }, 'files'); await differ((c) => { c.letter = { base64: 'BBBB' }; }, 'files'); await differ((c) => { c.id = randomUUID(); }, 'answers files');
  assert.notDeepEqual(await applyPrints.of(p, applyPrints.newKey()), first); await assert.rejects(applyPrints.of(p, ''));
});

console.log(`\n${passed} passed, ${failed.length} failed${failed.length ? ': ' + failed.join(' | ') : ''}`);
process.exit(failed.length ? 1 : 0);
