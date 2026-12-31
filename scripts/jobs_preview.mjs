// jobs_preview.mjs (12-30): the Jobs page to click through, as each kind of person. Invented people and jobs, nothing is opened or sent.   sh scripts/jobs-preview.sh [port]
import { createServer } from 'node:http';
import { look } from './job_feed/looks.mjs';
const PORT = +process.argv[2] || 4390, ALL = [['Pro, can apply', { apply: true }], ['Pro, apply switched off', {}], ['No plan', { plan: 'none' }]], links = [];
// the free person is one row in the invented database, so ten-pack and no plan share their three jobs of the day
ALL.push(['Ten-pack', { plan: 'pack' }]);
for (const [i, [name, o]] of ALL.entries()) links.push([name, (await look({ ...o, port: PORT + 1 + i })).page]);
createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><meta name=viewport content="width=device-width"><title>Jobs, preview</title><body style="font:18px/1.6 system-ui;max-width:560px;margin:48px auto;padding:0 20px"><h1 style="font-size:26px">Jobs, preview</h1><p>Invented people and jobs. Only on this computer.</p><ul>' + links.map(([n, u]) => `<li><a href="${u}">${n}</a></li>`).join('') + '</ul>'); }).listen(PORT, '127.0.0.1', () => console.log('ready  http://127.0.0.1:' + PORT + '/\nStop it with Ctrl+C'));
