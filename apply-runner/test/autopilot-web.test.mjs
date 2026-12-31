import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door } from '../src/door.mjs';
import { searchOver } from '../src/autopilot-search.mjs';
import { queueOf } from '../src/autopilot-queue.mjs';
import { Store } from '../src/store.mjs';
import { VERSION, WORDS } from '../src/autopilot.mjs';
import { KIT, PEOPLE, RULES, job, world } from './autopilot-stand.mjs';

// The way from outside: door, dashboard, Autopilot. The real door and the real dashboard, a stand-in for the line, nobody's form
let good = 0, bad = 0; const [A, B] = PEOPLE, ok = (test, what, more) => { if (test) { good++; console.log('  ok   ' + what); } else { bad++; console.log('  FAIL ' + what + ' ' + JSON.stringify(more)?.slice(0, 700)); } };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-web-')), at = (name) => process.platform === 'win32' ? `\\\\.\\pipe\\${name}-${process.pid}` : path.join(dir, name + '.sock'), SECRET = 's'.repeat(40);
const w = world({ jobs: Array.from({ length: 60 }, (_, i) => job(i + 1, { pct: 80 })), maxDay: 60 }), store = new Store(path.join(dir, 'queue.db'), new Box('ab'.repeat(32)), { DONE: new Set(), STATE: {}, HARD_DAILY: 25 }, { modes: { review: { open: true } } });
const web = dashboard({ store, pilot: w.p, runner: { sessions: new Map() }, secret: SECRET }); await web.listen(at('inside'));
const facts = { plan: true, locked: false, mark: true }, looked = [];
const chosen = new Set([A]), gate = door({ who: async (token) => ({ id: token, chosen: chosen.has(token), pro: true }), real: true, runner: at('inside'), secret: SECRET, folder: dir, accountsMs: 100, accounts: async (ids) => { looked.push(ids); if (facts.down) throw new Error('down'); return Object.fromEntries(ids.map((id) => [id, { ...facts }])); } }); await gate.listen(0); const { port } = gate.server.address();
const call = async (who, method, where, said) => { const reply = await fetch(`http://127.0.0.1:${port}/apply/${where}`, { method, headers: { authorization: 'Bearer ' + who, origin: 'https://www.atshack.com' }, body: said && JSON.stringify(said) }); return { status: reply.status, ...await reply.json() }; };
try {
  ok((await call(A, 'GET', 'status')).autopilot === true && (await call(B, 'GET', 'status')).autopilot === false, 'status: only for chosen members'); ok((await call(B, 'GET', 'autopilot')).status === 403 && (await call(B, 'POST', 'autopilot/start', {})).status === 403, 'nobody else gets in');
  ok((await call(A, 'PUT', 'autopilot', { rules: { ...RULES, most: 60 }, kit: KIT })).ok && (await call(A, 'POST', 'autopilot/fits', { rules: RULES })).fits === 60, 'save and count'); ok((await call(A, 'POST', 'autopilot/first', {})).jobs.length === 5 && (await call(A, 'POST', 'autopilot/start', { words: WORDS, version: VERSION })).state === 'running', 'first and start');
  ok(looked.at(-1).join() === A, 'the plan is looked up at the start'); facts.plan = false; ok((await call(A, 'POST', 'autopilot/resume')).reason === 'plan', 'no plan, no start'); await new Promise((done) => setTimeout(done, 300)); await w.p.tick(); ok(w.p.state(A).state === 'paused' && w.q.arrived(A).length === 0, 'the plan ended while they were away: the door notices, Autopilot stops', w.p.state(A).state);
  facts.plan = true; ok((await call(A, 'POST', 'autopilot/resume')).state === 'running', 'and goes on when they press resume'); await w.p.tick(); w.q.run('delete from jobs'); w.p.run('delete from picks'); w.p.run('update riders set next_at = 0'); w.p.found.clear();
  w.fresh = () => w.p.account(A, facts); await w.rounds(55); const one = await call(A, 'GET', 'autopilot/log'), two = await call(A, 'GET', `autopilot/log?before=${one.more}`); ok(one.sent.length === 49 && one.going.length === 1 && two.sent.length === 6 && two.more === null && !two.sent.some(({ id }) => one.sent.some((each) => each.id === id)), 'the record in two pages', [one.sent?.length, two]);
  ok((await call(A, 'GET', 'autopilot/on')).status === 404 && (await call(A, 'DELETE', 'autopilot')).status === 404 && (await call(A, 'POST', 'autopilot/wake', { system: 'greenhouse' })).status === 404, 'our own calls are not open to the outside');
  chosen.delete(A); ok((await call(A, 'POST', 'autopilot/resume')).status === 403 && (await call(A, 'POST', 'autopilot/pause')).state === 'paused' && (await call(A, 'POST', 'autopilot/withdraw')).state === 'new', 'not chosen any more: pause and withdraw still work, nothing else');
  ok((await call(A, 'DELETE', 'me')).ok && w.p.get('select count(*) n from picks').n === 0 && w.p.get('select count(*) n from kits').n === 0 && w.p.get('select count(*) n from consents').n === 0, 'delete everything takes Autopilot along');
  let no = ''; try { queueOf(store); } catch (error) { no = error.message; } ok(/no line/.test(no), 'a store that cannot stop or list is refused');
  const asked = [], feed = http.createServer((request, response) => { const all = []; request.on('data', (part) => all.push(part)); request.on('end', () => { asked.push(JSON.parse(Buffer.concat(all))); if (asked.length === 1) { response.writeHead(429, { 'Retry-After': '2' }); return response.end('{"ok":false,"why":"busy"}'); } response.end(JSON.stringify({ ok: true, jobs: [job(1)], more: false })); }); }); await new Promise((done) => feed.listen(at('feed'), done));
  const got = await searchOver(at('feed'), 5000, 20)({ title: 'cook', page: 0, exact: true, applied: [{ url: 'https://a.example/1', company: '', title: '' }, { url: 'not one', company: 'A', title: 'Cook' }, { url: '', company: 'A', title: '' }] }); ok(asked.length === 2 && JSON.stringify(asked[1].applied) === '[{"url":"https://a.example/1","company":null,"title":null},{"url":null,"company":"A","title":"Cook"}]', 'busy: asked again; rows it would refuse stay here', asked[1]); ok(got.jobs.length === 1 && asked[0].search.title === 'cook' && asked[0].rules.exact === true, 'the search over its socket'); feed.close(); ok(await searchOver(at('nobody'))({ title: 'cook' }).then(() => false, () => true) && await searchOver('')({}).then(() => false, () => true), 'and without anybody there: an error, no answer made up');
} catch (error) { bad++; console.log('  FAIL broke: ' + error.stack + ' ' + (error.cause?.stack || '')); } finally { gate.stop(); web.stop(); w.end(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`autopilot-web: ${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
