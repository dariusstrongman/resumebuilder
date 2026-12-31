import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Box } from '../src/box.mjs';
import { browsers } from '../src/boxes.mjs';
import { loadEngine } from '../src/engine.mjs';
import { phone } from '../src/phone.mjs';
import { Runner } from '../src/runner.mjs';
import { Store } from '../src/store.mjs';
const require = createRequire(import.meta.url);
export const { chromium } = require('playwright');
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export const fake = require('./fake-company.cjs');
export const { application, uuid, ANSWERS } = fake.world;
// every system on, for the tests only
export const ON = Object.fromEntries(['greenhouse', 'lever', 'hireology', 'steps'].map((id) => [id, { server: 'on', why: 'test', restart: id === 'steps' }]));
// and every mode open. In modes.json two of them are locked
export const OPEN = Object.fromEntries(['review', 'hybrid', 'auto'].map((id) => [id, { open: true }]));
export const FACTS = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no', gender: 'decline', race: 'decline', veteran: 'decline', disability: 'decline', hispanic: 'decline' };
export const until = async (test, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) { const now = await test(); if (now) return now; } return null; };

export async function world({ slots = 2, perHost = 50, lease = 6000, holdMs = 60000, now, modes = OPEN, switches = ON, ...more } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'runner-')), key = randomBytes(32).toString('hex'), errors = [], told = [];
  const w = { company, engine, dir, key, errors, told, file: path.join(dir, 'queue.db'), runners: [] };
  w.applyFile = path.join(dir, 'apply-sends.json'); w.applySends = (on) => fs.writeFileSync(w.applyFile, JSON.stringify({ on }));   // off until a test says on
  w.store = new Store(w.file, new Box(key), engine, { switches, modes, lease, now, stopFile: path.join(dir, 'STOP'), applyFile: w.applyFile });
  w.runner = async (options = {}) => {
    const store = new Store(w.file, new Box(key), engine, { switches, modes, lease, now, stopFile: path.join(dir, 'STOP'), applyFile: w.applyFile });
    const runner = new Runner({ store, engine, chromium: browsers() || chromium, local: company.port, name: 'r' + (w.runners.length + 1), slots, perHost, holdMs, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, notify: (person, id, code) => told.push([person, id, code]), hooks: { error: (error) => errors.push(String(error.stack || error)), ...options.hooks }, ...more, ...options });
    const web = await phone({ store, runner });
    w.runners.push({ runner, web });
    runner.start();
    return Object.assign(runner, { web });
  };
  w.person = (id, options = {}) => { w.store.person(id, { limit: 25, mode: 'auto', ...options }); return w.store.link(id); };
  w.add = (person, site, n, application_ = {}, options = {}) => w.store.add(person, application(site, n, application_), { facts: FACTS, ...options });
  w.job = (n) => w.store.one(uuid(n));
  w.state = (n) => { const held = w.job(n); return held && { step: held.row.step, code: held.row.code, wait: held.row.wait, live: held.row.live, why: held.job.why, job: held.job }; };
  w.settled = (n, ms) => until(() => { const now = w.state(n); return now && (engine.DONE.has(now.step) || now.wait) && now; }, ms).then((now) => now || w.state(n));
  w.api = async (token, method, at, body, address = w.runners[0].web.address) => { const reply = await fetch(`${address}/api/${at}`, { method, headers: { authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) }); return { status: reply.status, ...await reply.json() }; };
  // the person looks at the card and presses Send, without a phone around it
  w.send = async (n, { answers, agreed, seal, person } = {}) => { const held = w.job(n); return w.store.send(person ?? held.row.person, held.row.id, { seal: seal ?? w.store.cardOf(held).seal, answers, agreed }); };
  w.shut = async () => { for (const { runner, web } of w.runners) { await runner.stop(); web.stop(); } company.stop(); w.store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
export function report(name) {
  let good = 0, bad = 0;
  return { ok(test, what, more) { if (test) { good++; console.log('  ok   ' + what); } else { bad++; console.log('  FAIL ' + what + (more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 1500))); } return !!test; }, end() { console.log(`${name}: ${good} good, ${bad} bad`); return bad; } };
}
