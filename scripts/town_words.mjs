// town_words.mjs (12-31): makes supabase/functions/_shared/job-feed/towns.mjs from supabase/seed/us_places.csv: the towns people are most likely to mean, for a city typed with a slip ("Dalas, TX").
//   node scripts/town_words.mjs      The list of places says how much land a town has, not how many people; the ZIP codes that belong to a town say that better.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL('../' + p, import.meta.url));
/** Every town and ZIP code; n: how many ZIP codes belong to the town. */
export function counted() {
  const cell = new Map(), zips = [];
  for (const l of readFileSync(at('supabase/seed/us_places.csv'), 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [name, state, a, b, size] = l.split(','), x = { name, state, lat: +a, lon: +b, r: Math.sqrt(+size / Math.PI), n: 0 }; if (/^\d/.test(name)) { zips.push(x); continue; }
    const k = Math.floor(x.lat) + '|' + Math.floor(x.lon); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(x);
}
  for (const z of zips) { let best = null, d = 25; for (let i = -1; i < 2; i++) for (let k = -1; k < 2; k++) for (const t of cell.get(Math.floor(z.lat) + i + '|' + (Math.floor(z.lon) + k)) || []) { if (t.state !== z.state) continue; const far = Math.max(0, 69 * Math.hypot(t.lat - z.lat, (t.lon - z.lon) * Math.cos(z.lat * Math.PI / 180)) - t.r); if (far < d || far === d && best && t.r > best.r) { d = far; best = t; } } if (best) best.n++; }
  return { towns: [...cell.values()].flat(), zips };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
const { towns } = counted();
const by = {}; for (const t of towns) if (t.n >= 3 && !/County|\(|\d/.test(t.name)) (by[t.state] ||= []).push([t.name, t.n]);
const body = Object.keys(by).sort().map((s) => s + ':' + by[s].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([n, c]) => n + '=' + c).join(',')).join('|');
writeFileSync(at('supabase/functions/_shared/job-feed/towns.mjs'), `// towns.mjs (12-31): the larger U.S. towns and how many ZIP codes belong to each. Made by scripts/town_words.mjs, not by hand. sources.mjs uses it to read a town typed with a slip.\nexport const TOWNS = '${body.replace(/'/g, "\\'")}'.split('|').flatMap((s) => s.slice(3).split(',').map((t) => { const i = t.indexOf('='); return [t.slice(0, i), s.slice(0, 2), +t.slice(i + 1)]; }));\n`);
console.log(Object.values(by).flat().length + ' towns');
}
