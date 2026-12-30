// One of two processes that ask the queue for the same job at the same moment. Used by crash.test.mjs
import { Box } from '../src/box.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Store } from '../src/store.mjs';
const store = new Store(process.env.RUNNER_DB, new Box(process.env.RUNNER_KEY), await loadEngine(process.env.BUILT), { lease: 4000 });
process.on('message', (at) => { while (Date.now() < at); process.send(store.take(process.env.NAME, 50)?.job.id || ''); });
process.send('ready');
