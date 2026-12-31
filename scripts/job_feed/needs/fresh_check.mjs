// fresh_check.mjs (12-30): postings and oddly written resumes labelled by somebody who has not seen the code. Every reason shown is held against the labels.
//   node scripts/job_feed/needs/fresh_check.mjs <folder with sample.ndjson, labels-*.ndjson, resumes.json>        exit 1 when a text is false about its posting, or more than 1 in 100 fitting jobs lands under 40
import '../../../supabase/functions/_shared/job-feed/stub.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { asksOf, judge, personOf } from '../../../supabase/functions/_shared/job-feed/hard.mjs';
import { PEOPLE, TRUE } from './people.mjs';
const dir = process.argv[2] + '/', lines = (f) => readFileSync(dir + f, 'utf8').trim().split('\n').map((x) => JSON.parse(x)), now = new Date('2026-12-30'), rows = lines('sample.ndjson');
const labels = readdirSync(dir).filter((f) => /^labels-\d+\.ndjson$/.test(f)).sort().flatMap(lines), odd = JSON.parse(readFileSync(dir + 'resumes.json', 'utf8')), flat = { part: 5, whole: 6 }, COVERS = { np: ['rn', 'lpn', 'cna'], rn: ['lpn', 'cna', 'cma'], lpn: ['cna', 'cma'], physician: ['np', 'rn'] };
const held = (t, l) => l.split('|').some((x) => t.licenses.some((m) => m === x || (COVERS[m] || []).includes(x))), people = odd.map((r) => ({ ...r, odd: true })).concat(process.argv.includes('--odd') ? [] : Object.entries(PEOPLE).map(([name, text]) => ({ name, text, truth: { years: TRUE[name][0], sure: true, degree: TRUE[name][1], degree_sure: true, licenses: { nurse: ['rn'], electrician: ['electrician'] }[name] || [], kinds: [] } })));
const DEG = ['', 'high school', 'associate', 'bachelor', 'master', 'doctorate'], out = new Map(), say = (k, x) => { if (!out.has(k)) out.set(k, new Map()); out.get(k).set(x, (out.get(k).get(x) || 0) + 1); };
// 1. the postings
const low = (o, i) => (o.length ? Math.min(...o.map((x) => x[i])) : 0), read = { years: 0, degree: 0, license: 0, clearance: 0 }, asked = new Map();
for (const l of labels) { l.other = l.opt.some((o) => !Array.isArray(o)); l.opt = l.opt.filter(Array.isArray);
  const r = rows[l.n], got = asksOf(r.t, r.x) || {}, o = got.opt || [], lic = (got.lic || []).flatMap((x) => x.split('|')), want = l.lic.flatMap((x) => x.split('|')), bad = []; asked.set(l.n, got);
  if (low(o, 0) === low(l.opt, 0)) read.years++; else bad.push(low(o, 0) > low(l.opt, 0) ? 'YEARS TOO MANY' : 'years not read'); if (low(o, 1) === low(l.opt, 1)) read.degree++; else bad.push(low(o, 1) > low(l.opt, 1) ? 'DEGREE TOO HIGH' : 'degree not read');
  if (lic.every((x) => want.includes(x)) && (lic.length > 0) === (want.length > 0)) read.license++; else bad.push(lic.some((x) => !want.includes(x)) ? 'LICENSE NOT ASKED' : 'license not read'); if (!!got.clear === !!l.clear) read.clearance++; else bad.push('clearance');
  if (bad.length) console.log(`posting #${l.n} ${r.t.slice(0, 55)} | ${bad.join(', ')} | label ${JSON.stringify(l.opt)} ${l.lic} "${(l.note || '').slice(0, 150)}" | read ${JSON.stringify(got)}`);
}
console.log(`postings: ${labels.length}. Right: years ${read.years}, degree ${read.degree}, license ${read.license}, clearance ${read.clearance}`);
// 2. the people
let good = 0, unknown = 0; for (const q of people) {
  const p = q.p = personOf(q.text, now), t = q.truth, bad = []; if (p.years === null || p.partial) unknown++; else if (Math.abs(p.years - t.years) > Math.max(.6, t.years * .12)) bad.push(`years ${p.years}, is ${t.years}${t.sure ? '' : ' (not sure)'}`);
  if (p.degree !== null && !p.unread && p.degree !== t.degree) bad.push(`degree ${p.degree}, is ${t.degree}`); for (const x of p.lic) if (!held(t, x)) bad.push('counts a paper not held: ' + x); for (const x of t.licenses) if (![...p.lic].some((m) => held({ licenses: [m] }, x))) bad.push(`${p.half.has(x) ? 'unsure about' : 'DOES NOT SEE'} ${x}`); if (p.clear === true && !t.clear) bad.push('counts a clearance');
  if (bad.length) console.log(`resume ${q.name} | ${bad.join(' | ')}`); else good++;
}
console.log(`people: ${people.length}, nothing wrong in ${good}, years left open in ${unknown}`);
// 3. every reason on every pair
let pairs = 0, reasons = 0, falseOnes = 0, fit = 0, under = 0, capped = 0, high = 0; for (const l of labels) for (const q of people) {
  const r = rows[l.n], t = q.truth, v = judge({ title: r.t, family: r.f, hard: asked.get(l.n) }, flat, q.p), who = `#${l.n} ${r.t.slice(0, 45)} | ${q.name}`; pairs++;
  const years = (y) => t.years >= y * .8 - .05, fits = (l.other || !l.opt.length || l.opt.some(([y, d]) => years(y) && (t.degree >= d || d === 1 || (l.eq && t.years >= (d - Math.max(1, t.degree)) * 2 + y)))) && l.lic.every((x) => held(t, x)) && (!l.clear || t.clear) && !(t.years < 2 && /\b(?:senior|sr|lead|principal|III|IV)\b/i.test(r.t)); if (v.gaps.length) capped++;
  for (const text of v.gaps.map((g) => g.text).concat(v.unsure)) {
    reasons++; const no = (why) => { falseOnes++; say('FALSE: ' + why, `#${l.n} ${r.t.slice(0, 60)} | ${text}`); }, year = /^From the posting: (\d+)(\+ year| month)/.exec(text), d = DEG.findIndex((x) => x && text.includes(x)), need = year && +year[1] / (year[2] === ' month' ? 12 : 1);
    if (year && !/, or (?!another)/.test(text)) { if (!l.opt.some((o) => Math.abs(o[0] - need) < .6)) no('years not asked'); } else if (/degree in/.test(text)) say('look: field', `#${l.n} ${r.t.slice(0, 60)} | ${text} | ${(r.x.match(/[^.\n]{0,50}(?:bachelor|associate|master|degree)[^.\n]{0,130}/i) || [''])[0]}`); else if (/license|certif|\bCDL\b/i.test(text)) { if (!l.lic.length) no('paper not asked'); } else if (/clearance/.test(text)) { if (!l.clear) no('clearance not asked'); } else if (/, or /.test(text) && l.opt.length > 1) say('look: several ways', `#${l.n} ${text} | ${JSON.stringify(l.opt)}`); else if (d > 0) { if (!l.opt.some((o) => o[1] === d)) no('degree not asked'); else if (/matching/.test(text) && !l.eq && !l.other && l.opt.length < 2) say('look: experience in its place', `#${l.n} ${text} | ${l.note}`); } else if (/another way in/.test(text)) say('look: open ways', `#${l.n} ${r.t.slice(0, 60)} | ${text} | ${JSON.stringify(l.opt)} ${l.other} ${l.note}`); else say('look: level', `#${l.n} ${r.t.slice(0, 60)} | ${text}`);
  }
  const other = l.kind && !(l.opt.some((o) => o[0] <= 0)) && v.gaps.some((g) => g.kind === 'years'); if (fits) fit++;
  if (fits && v.pct < 40) { if (!other) under++; say(other ? 'look: under 40, years in another kind of work' : 'FITS, but under 40', `${who} | ${v.pct} | ${v.gaps.map((g) => g.text).join(' ')} ${v.unsure.join(' ')} | ${t.years} years ${JSON.stringify(t.kinds)}`); }
  if (!fits && !v.gaps.length && v.pct > 75) { high++; say('left high', `#${l.n} ${r.t.slice(0, 45)}`); }
}
console.log(`pairs: ${pairs}, texts shown ${reasons}, false about the posting ${falseOnes}. Pairs that fit: ${fit}, under 40: ${under}. With a miss shown ${capped}, above 75 though something is missing ${high}`);
for (const [k, m] of out) { console.log('\n' + k + ' (' + m.size + ')'); if (k !== 'left high' || process.argv.includes('--high')) for (const x of [...m.keys()].slice(0, 40)) console.log('  ' + x.slice(0, 330)); }
process.exit(falseOnes || under > fit / 100 ? 1 : 0);
