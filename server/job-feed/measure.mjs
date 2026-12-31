// measure.mjs (12-30): how a small neighbour on the same machine feels what we do. Reads only; nothing about people.
//   node measure.mjs neighbour 127.0.0.1:9000            a stand-in for "the live API": a little counting, one small file written to the disk for sure
//   node measure.mjs ask URL SECONDS OUT.csv [DIR...]    asks URL once a second and writes: time, ms, answer, MB free of memory, MB used of each DIR's disk
//   node measure.mjs sum OUT.csv [FROM TO]               half, 95 of 100, 99 of 100, slowest; least memory free; most disk used
import { closeSync, fsyncSync, openSync, readFileSync, appendFileSync, writeFileSync, writeSync, statfsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
const [what, a, b, c, ...dirs] = process.argv.slice(2);
if (what === 'neighbour') {
  const [host, port] = a.split(':');
  createServer((q, s) => { let h = 'x'; for (let i = 0; i < 1500; i++) h = createHash('sha256').update(h).digest('hex'); if (q.url === '/disk') { const f = openSync('/var/tmp/neighbour', 'w'); writeSync(f, h.repeat(60)); fsyncSync(f); closeSync(f); } if (q.url === '/v1/usage') s.statusCode = 401; s.end(h); }).listen(+port, host);
} else if (what === 'ask') {
  const end = Date.now() + b * 1000, mb = (x) => Math.round(x / 1048576), free = () => mb(+/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1] * 1024), used = (d) => { try { const s = statfsSync(d); return mb((s.blocks - s.bfree) * s.bsize); } catch { return ''; } };
  writeFileSync(c, 't,ms,code,mem_free,' + dirs.join() + '\n');
  while (Date.now() < end) {
    const at = Date.now(), t = performance.now(); let code; try { const r = await fetch(a, { signal: AbortSignal.timeout(10000), headers: { Connection: 'close' } }); await r.text(); code = r.status; } catch (e) { code = 'none'; }
    appendFileSync(c, [Math.round(at / 1000), (performance.now() - t).toFixed(1), code, free(), ...dirs.map(used)].join() + '\n'); await new Promise((ok) => setTimeout(ok, Math.max(0, 1000 * (process.env.EVERY || 1) - (Date.now() - at))));
  }
} else if (what === 'sum') {
  const [head, ...rows] = readFileSync(a, 'utf8').trim().split('\n').map((l) => l.split(',')), r = rows.filter((x) => (!b || +x[0] >= +b) && (!c || +x[0] <= +c)), ms = r.map((x) => +x[1]).sort((x, y) => x - y), p = (q) => ms[Math.min(ms.length - 1, Math.floor(ms.length * q))];
  console.log(JSON.stringify({ asked: r.length, half: p(.5), p95: p(.95), p99: p(.99), slowest: ms.at(-1), answers: r.reduce((o, x) => { o[x[2]] = (o[x[2]] || 0) + 1; return o; }, {}), mem_free_least_mb: Math.min(...r.map((x) => +x[3])), disk_most_mb: Object.fromEntries(head.slice(4).map((d, i) => [d, Math.max(...r.map((x) => +x[4 + i]))])) }));
} else { console.error('neighbour | ask | sum'); process.exit(2); }
