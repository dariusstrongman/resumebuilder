// One runner with its phone page. Prototype: RUNNER_LOCAL is the port of the fake company server, and there is no way out to anywhere else.
//   RUNNER_KEY=<64 hex> RUNNER_DB=file RUNNER_ENGINE=extension-build/unpacked-apply RUNNER_LOCAL=8443 node src/main.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Box } from './box.mjs';
import { browsers } from './boxes.mjs';
import { loadEngine } from './engine.mjs';
import { codes, notes } from './mail-codes.mjs';
import { phone } from './phone.mjs';
import { Runner } from './runner.mjs';
import { Store } from './store.mjs';

const env = process.env, num = (name, or) => env[name] === undefined ? or : +env[name];
const chromium = browsers() || createRequire(import.meta.url)('playwright').chromium;   // RUNNER_LAUNCHER: every browser in a container of its own
const engine = await loadEngine(path.resolve(env.RUNNER_ENGINE || path.join(import.meta.dirname, '../../extension-build/unpacked-apply')));
const box = new Box(env.RUNNER_KEY);
delete env.RUNNER_KEY;   // no child process inherits it
const switches = JSON.parse(fs.readFileSync(env.RUNNER_SWITCHES || path.join(import.meta.dirname, '../switches.json')));
const modes = JSON.parse(fs.readFileSync(env.RUNNER_MODES || path.join(import.meta.dirname, '../modes.json')));
const store = new Store(env.RUNNER_DB, box, engine, { switches, modes, stopFile: env.RUNNER_STOP || '', applyFile: env.RUNNER_APPLY || path.join(import.meta.dirname, '../apply-sends.json'), lease: num('RUNNER_LEASE', 30000) });
const runner = new Runner({ store, engine, chromium, local: num('RUNNER_LOCAL', 0), name: env.RUNNER_NAME || undefined, slots: num('RUNNER_SLOTS', 4), perHost: num('RUNNER_PER_HOST', 2), holdMs: num('RUNNER_HOLD', 600000), sandbox: env.RUNNER_SANDBOX !== 'off',
  temp: env.RUNNER_TEMP || path.join(os.tmpdir(), 'apply-runner'), hooks: { ...(env.RUNNER_MAIL ? { code: codes({ socket: env.RUNNER_MAIL }) } : {}), error: (error) => console.error(JSON.stringify({ error: String(error.message).split('\n')[0].slice(0, 200) })) } });
const web = await phone({ store, runner, port: num('RUNNER_PORT', 0), ...(env.RUNNER_MAIL ? { mail: notes({ socket: env.RUNNER_MAIL }) } : {}) });
runner.start();
console.log(JSON.stringify({ ready: runner.name, address: web.address }));
for (const name of ['SIGTERM', 'SIGINT']) process.on(name, async () => { setTimeout(() => process.exit(1), 8000).unref(); await runner.stop(); web.stop(); process.exit(0); });
