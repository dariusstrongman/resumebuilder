// Inside the dashboard's container, as the door would ask: one invented job goes all the way to the fake company, then everything is deleted again.
//   docker exec apply-dash node --no-warnings apply-runner/test/container-check.mjs        Only while the container talks to the fake company
import fs from 'node:fs';
import http from 'node:http';
if (process.env.RUNNER_REAL === 'yes') { console.log('This container talks to real companies. Nothing was done'); process.exit(1); }
const PERSON = '99999999-9999-4999-8999-999999999999', secret = fs.readFileSync(process.env.RUNNER_SECRET, 'utf8').trim(), id = crypto.randomUUID(), sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const ask = (method, path, body) => new Promise((done, no) => { const data = body && Buffer.from(JSON.stringify(body)), to = http.request({ socketPath: process.env.RUNNER_SOCKET, path, method, headers: { 'x-door': secret, 'x-person': PERSON, ...(data ? { 'content-length': data.length } : {}) } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); const raw = Buffer.concat(all); done(/json/.test(reply.headers['content-type']) ? JSON.parse(raw) : { size: raw.length }); }); to.on('error', no); to.end(data); });
const card = async (states) => { for (let i = 0; i < 90; i++) { const one = (await ask('GET', '/jobs')).jobs.find((each) => each.id === id); if (states.includes(one?.state)) return one; await sleep(700); } return null; };
const { createRequire } = await import('node:module'), { application } = createRequire(import.meta.url)('../../extension/tests/apply/world.cjs');
const { match, place, ...raw } = application('greenhouse', 7001), start = Date.now();
const taken = await ask('POST', '/jobs', { facts: { authorized: 'yes', sponsor: 'no' }, applications: [{ ...raw, id, mode: 'review', show: { place: 'Dallas, TX' } }] });
const ready = await card(['check', 'needs you', 'failed']), first = Date.now() - start, picture = ready?.picture ? await ask('GET', `/jobs/${id}/picture`) : {};
console.log('taken', taken.ok, '| card', ready?.state, ready?.code, ready?.why, '| seconds', first / 1000, '| rows', ready?.rows.length, 'asks', ready?.asks.length, 'agrees', ready?.agrees.length, '| picture', picture.size);
const again = Date.now(), sent = await ask('POST', `/jobs/${id}/send`, { seen: ready.seen, answers: Object.fromEntries(ready.asks.map(({ ask, options }) => [ask, options[0] || 'Yes'])), agreed: Object.fromEntries(ready.agrees.map(({ id: at }) => [at, true])) });
await sleep(600); const second = await ask('POST', `/jobs/${id}/send`, { seen: ready.seen, answers: {}, agreed: {} }); console.log('second press while the first one works:', second.ok ? 'TAKEN' : 'refused');
const end = await card(['sent', 'not confirmed', 'needs you', 'failed', 'check']);
console.log('send', sent.ok, sent.reason || '', '| end', end?.state, end?.proof, end?.why, '| seconds', (Date.now() - again) / 1000);
await ask('DELETE', '/me'); const left = (await ask('GET', '/jobs')).jobs.length; console.log('left after delete', left);
process.exit(end?.state === 'sent' && !second.ok && !left ? 0 : 1);
