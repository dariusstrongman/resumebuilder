// crew.mjs (12-31): the threads that answer. Whatever happens to a thread, every request gets an answer: only then the places it holds (limits.mjs) are free again.
/** start(): a new Worker that takes { n, ...job } and says { n, status, body, code? }. work(job, ms?) -> that answer, or 500 when its thread ended, or 503 "busy" when no thread lives or the time is over. */
export function crew(start, { threads = 2, ms = 30000, again = 500, note = () => {} } = {}) {
  const wait = new Map(), all = []; let next = 1;
  const end = (n, r) => { const w = wait.get(n); if (!w) return; wait.delete(n); clearTimeout(w.t); w.me.jobs.delete(n); w.yes(r); };
  function hire(i) {
    const w = start(), me = { w, jobs: new Set(), alive: true }; all[i] = me;
    w.on('message', (m) => (m.n === undefined ? note(m.up ? 'thread up' : 'thread up, database not yet') : end(m.n, m)));
    w.on('error', (e) => { me.alive = false; note('thread ended ' + (e.code || e.name)); });
    w.on('exit', () => { me.alive = false; for (const n of [...me.jobs]) end(n, { status: 500, body: { ok: false, why: 'server' }, code: 'thread-ended' }); setTimeout(() => hire(i), again); });
  }
  for (let i = 0; i < threads; i++) hire(i);
  return { get size() { return wait.size; }, work: (job, most = ms) => new Promise((yes) => {
    const up = all.filter((x) => x.alive); if (!up.length) return yes({ status: 503, body: { ok: false, why: 'busy' }, code: 'no-thread' });
    const n = next++, me = up.reduce((a, b) => (b.jobs.size < a.jobs.size ? b : a)); me.jobs.add(n); wait.set(n, { yes, me, t: setTimeout(() => end(n, { status: 503, body: { ok: false, why: 'busy' }, code: 'thread-late' }), most) }); me.w.postMessage({ n, ...job }); }) };
}
