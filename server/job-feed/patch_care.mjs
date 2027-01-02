// patch_care.mjs (01-01): the signs of a fake job, put into the live job server (Autopilot's own search, inside.mjs). Live is newer than the repo in one line there, so the whole file is not copied over.
// Used on a COPY of the program. Every place has to be there exactly once, or nothing at all is written. The lines come from inside.mjs beside this file, so they are the tested ones.
//   node patch_care.mjs <folder of the program> [--check]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const at = process.argv[2], look = process.argv.includes('--check'), file = join(at, 'server/job-feed/inside.mjs'), mine = readFileSync(new URL('./inside.mjs', import.meta.url), 'utf8').replace(/\r\n/g, '\n').split('\n');
const line = (words) => { const all = mine.filter((l) => l.includes(words)); if (all.length !== 1) throw new Error('not once here: ' + words); return all[0]; };
const care = line("import '../../assets/job-care.js'"), why = line('Autopilot never sees the posting'), signs = line('const signs = new Map()'), over = mine[mine.indexOf(care) - 1], next = mine[mine.indexOf(signs) + 1], wrong = [];
const EDITS = [['\n' + over + '\n', '\n' + over + '\n' + care + '\n'], ['\n' + next + '\n', '\n' + why + '\n' + signs + '\n' + next + '\n'], ['level: j.level })) } };', 'level: j.level, signs: signs.get(j.id) })) } };']];
if (!existsSync(join(at, 'assets/job-care.js'))) wrong.push('assets/job-care.js is missing: copy it first');
let t = readFileSync(file, 'utf8'); if (t.includes('job-care.js')) wrong.push('it is patched already');
if (!wrong.length) for (const [from, to] of EDITS) { const n = t.split(from).length - 1; if (n !== 1) { wrong.push(`"${from.trim().slice(0, 60)}" is there ${n} times`); break; } t = t.replace(from, () => to); }
if (wrong.length) { console.error('Nothing was changed.\n' + wrong.join('\n')); process.exit(1); }
if (!look) writeFileSync(file, t);
console.log((look ? 'Fits: ' : 'Patched: ') + 'server/job-feed/inside.mjs');
