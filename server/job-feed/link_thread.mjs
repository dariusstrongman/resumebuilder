// link_thread.mjs (12-31): the thread that reads strangers' pages, and does nothing else. A page that stops it stops only this one: link_door.mjs ends it and starts another.
import { parentPort } from 'node:worker_threads';
import { readLink } from './links.mjs';
parentPort.on('message', async ({ n, link }) => { let r; try { r = await readLink(link); } catch (e) { r = { why: 'away', code: String(e.code || e.name).slice(0, 40) }; } parentPort.postMessage({ n, r }); });
