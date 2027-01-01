// free_jobs_preview.mjs (12-31): the Jobs tab on the free plan, to click through on this computer only. Invented jobs and people; nothing is sent, ordered or paid.
//   node scripts/free_jobs_preview.mjs [port]      http://127.0.0.1:PORT/ opens the Jobs tab.  PORT+1: the same person, PORT+2: without a resume, PORT+3: with a 10-pack, PORT+4: Pro
import { createServer } from 'node:http';
import { free } from './job_feed/free_world.mjs';
const PORT = +process.argv[2] || 4783, f = await free(); let i = 0; for (const k of ['free', 'noresume', 'pack', 'pro']) await f.seat(k, { port: PORT + ++i });
createServer((q, s) => { s.writeHead(302, { Location: `http://127.0.0.1:${PORT + 1}/account.html#feed`, 'Cache-Control': 'no-store' }); s.end(); }).listen(PORT, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + PORT + '/ pid ' + process.pid));
