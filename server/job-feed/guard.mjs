// guard.mjs (12-30): room on the disk and in the memory, looked at before a refresh starts and every second while it runs. Too little: the run is
// stopped at once, the list people see stays, and the reason goes to state/refresh.json, which /job-feed/health says out loud for the watcher.
import { readFileSync, statfsSync } from 'node:fs';
export const LEAST = { disk: 1.0, mem: 1.5, root: 2.0 };       // GB that must stay free while it runs: the list's own disk, the memory of the machine, the server's own disk
const gb = (b) => b / 1073741824, disk = (d) => { const s = statfsSync(d); return gb(s.bavail * s.bsize); };
export const seen = (home) => ({ disk: disk(home), root: disk('/'), mem: gb(+/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))[1] * 1024) });
const words = { disk: 'the disk of the list', root: "the server's own disk", mem: 'memory' };
/** null when there is room, else the plain reason. need: what must be free, in GB */
export function tight(now, need) { for (const k of ['disk', 'root', 'mem']) if (need[k] && now[k] < need[k]) return `NOT ENOUGH ROOM: ${words[k]} has ${now[k].toFixed(1)} GB free, ${need[k].toFixed(1)} needed`; return null; }
/** Calls stop(reason) once, when it gets tight. Gives back a function that ends the watch. */
export function watch(home, stop, { every = 1000, look = seen, least = LEAST } = {}) { const t = setInterval(() => { let why; try { why = tight(look(home), least); } catch (e) { why = 'the free room cannot be read: ' + e.code; } if (why) { clearInterval(t); stop(why); } }, every); return () => clearInterval(t); }
