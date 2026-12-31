// resumes_preview.mjs (12-30): the Resumes page to click through, in every state. One invented person, only on this computer, nothing is bought or sent.
//   node scripts/resumes_preview.mjs [port]      then open http://127.0.0.1:4700
import { createServer } from 'node:http';
import { world } from './dashboard_world.mjs';
import { STATES, inject } from './resumes_states.mjs';
const port = +process.argv[2] || 4700, urls = []; let i = 0;
for (const s of Object.values(STATES)) { const w = await world(structuredClone({ ...s, inject, fail: null, delay: null, port: port + 1 + i++ })); w.fail = s.fail || null; w.delay = s.delay || null; urls.push([s.name, w.url + '/account.html#resumes']); }
createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Resumes, preview</title><body style="font:19px/1.6 system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h1 style="font-size:28px">Resumes, preview</h1><p>Everything here is made up. Only on this computer.</p><ul>' + urls.map(([n, u]) => `<li style="margin:10px 0"><a href="${u}">${n}</a></li>`).join('') + '</ul>'); }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
