// link_door.mjs (12-31): {action:'read_link', link} on /job-feed, for "Add a job" and for the tailor. The only question a visitor without an account may ask, so
// their share is small. First our own list, by the address; only then the internet (links.mjs, in its own thread). Never logged or stored: the link, the person,
// the text. An answer is kept in memory for ten minutes, so the same posting is not asked for twice.
//   { ok: true, job: { title, company, place, pay, text, closed, cut } }      a field that is not in the posting is ''
//   { ok: false, why }      link | never (a site that forbids it) | closed | refused | robots | slow | away | no-job | often | off (READ_LINKS in service.env is not "on")
import { Worker } from 'node:worker_threads';
import { limiter } from './limits.mjs';
import { barred, linkOf, MOST, payOf, spellings } from './links.mjs';

const HOUR = 3600000, DAY = 24 * HOUR, KEEP = 600000, LONG = 11000;
export const LINKS = { person: [10, 60000], personDay: [100, DAY], guest: [4, 60000], guestDay: [20, DAY], guests: [60, 60000], host: [60, 60000], atOnce: { person: 8, guest: 4 } };

/** One row of our own list as a job. null: its text was cut or is thin, the company's own page is better. */
export function fromList(r) {
  if (!r || !r.title || (r.posting || '').length < 200 || r.posting.length > 14900) return null; const town = [r.city, r.state].filter(Boolean).join(', ');
  return { title: r.title, company: r.company || '', place: r.remote ? (town ? 'Remote, ' + town : 'Remote') : town, pay: r.pay_unit ? payOf(r.pay_min, r.pay_max, 'USD', r.pay_unit) : '', text: r.posting.slice(0, MOST).trim(), closed: !!r.closed_at, cut: false };
}
/** Our own list, asked by address. Only when the list has its index for that: without it one question would read a million rows. */
export function list(db, { now = Date.now } = {}) {
  let there = false, look = 0;
  return async (u) => {
    if (now() > look) { look = now() + 300000; there = (await db.query("select 1 from pg_indexes where schemaname = 'public' and tablename = 'job_feed_jobs' and indexdef like '%USING hash (url)%'")).rows.length > 0; }
    return there ? fromList((await db.query('select title, company, city, state, remote, pay_min, pay_max, pay_unit, posting, closed_at from job_feed_jobs where url = any($1::text[]) order by closed_at nulls first limit 1', [spellings(u)])).rows[0]) : null;
  };
}
/** The reading thread, started with the first question. */
export function thread(file = new URL('./link_thread.mjs', import.meta.url), long = LONG) {
  let w = null, next = 1; const wait = new Map();
  const end = (why) => { const old = w; w = null; old?.terminate(); for (const f of [...wait.values()]) f({ why }); };
  function start() { const me = w = new Worker(file, { resourceLimits: { maxOldGenerationSizeMb: 160 }, env: {} }); me.on('message', ({ n, r }) => wait.get(n)?.(r)); me.on('error', () => { if (w === me) end('no-job'); }); me.on('exit', () => { if (w === me) end('away'); }); me.unref(); }
  const read = (link) => new Promise((yes) => { if (!w) start(); const n = next++, clock = setTimeout(() => end('slow'), long); wait.set(n, (r) => { clearTimeout(clock); wait.delete(n); yes(r); }); w.postMessage({ n, link }); });
  read.close = () => end('away'); return read;
}
/** Members and visitors have their own places, their own share of a site and their own thread: whatever visitors send, a member's link is read. */
export function linkDoor({ on = false, ours = async () => null, read = thread(), guestRead = thread(), note = () => {}, limits = LINKS, now = Date.now } = {}) {
  const l = Object.fromEntries(Object.entries(limits).filter(([, v]) => Array.isArray(v)).map(([k, [n, per]]) => [k, limiter(n, { per, now })])), kept = new Map(), under = { person: new Map(), guest: new Map() };
  const often = (s) => ({ status: 429, body: { ok: false, why: 'often' }, wait: s });
  async function find(u, kind) {
    let job = null; try { job = await ours(u); } catch (e) { note('link list ' + String(e.code || e.name).slice(0, 40)); } if (job) return { ok: true, job };
    if (!l.host(kind + ' ' + u.hostname)) return { ok: false, why: 'away' };
    const r = await (kind === 'person' ? read : guestRead)(u.href); if (r.code) note('link ' + r.code); if (r.why) return { ok: false, why: r.why }; const { title, company, place, pay, text, closed, cut } = r; return { ok: true, job: { title, company, place, pay, text, closed, cut } };
  }
  /** who: the person's id, '' for a visitor; ip: their address as limits.mjs counts it */
  return async function answer(link, who, ip) {
    if (!on) return { status: 200, body: { ok: false, why: 'off' } };
    if (who ? !l.person(who) : !l.guest(ip)) return often(20); const u = typeof link === 'string' ? linkOf(link) : null, kind = who ? 'person' : 'guest', mine = under[kind];
    if (!u) return { status: 200, body: { ok: false, why: 'link' } }; if (barred(u)) return { status: 200, body: { ok: false, why: 'never' } };
    const k = u.href, was = kept.get(k); if (was && was.till > now()) return { status: 200, body: was.body };
    if (!mine.has(k)) {
      if (mine.size >= limits.atOnce[kind]) return often(5); if (who ? !l.personDay(who) : !l.guestDay(ip) || !l.guests('all')) return often(600);
      mine.set(k, find(u, kind).then((body) => { kept.delete(k); kept.set(k, { body, till: now() + (['slow', 'away'].includes(body.why) ? 20000 : KEEP) }); if (kept.size > 200) kept.delete(kept.keys().next().value); return body; }).finally(() => mine.delete(k)));
    }
    return { status: 200, body: await mine.get(k) };
  };
}
