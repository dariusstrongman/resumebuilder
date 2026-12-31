// autopilot_preview.mjs (12-30): the Autopilot page, to click through. Invented person, jobs and companies, a stand-in for our server: nothing is opened or sent.
//   node scripts/autopilot_preview.mjs [port]      PGlite must be in .job-feed (sh scripts/apply-preview.sh fetches it)
import { createServer } from 'node:http';
import { applyWorld } from './job_feed/apply_world.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub } from './job_feed/autopilot_stub.mjs';
const port = +process.argv[2] || 4610, ME = { profile: { firstName: 'Marisol', lastName: 'Vega', email: 'marisol.vega@example.com', phone: '214-555-0136', city: 'Dallas', state: 'TX', zip: '75201' }, facts: {}, yes: null, approved: 1 }, kinds = [['1', 'Start here: set it up', { demo: true }], ['2', 'It is on', { state: 'running' }], ['3', 'It is paused', { state: 'paused' }]];
for (const [i, k] of kinds.entries()) { const stub = applyStub({ me: ME }); autopilotStub(stub, k[2]); k.w = await applyWorld({ port: port + 1 + i, stub }); }
createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><title>Autopilot, preview</title><body style="font:20px/1.6 system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h1 style="font-size:28px">Autopilot, preview</h1><p>Everything here is made up. Nothing is sent to anyone.</p><ul>' + kinds.map((k) => `<li style="margin:12px 0"><a href="${k.w.url}/account.html${k[0] === '1' ? '#feed' : '#autopilot'}">${k[1]}</a></li>`).join('') + '</ul>'); }).listen(port, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + port + '/'));
