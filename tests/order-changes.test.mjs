// order-changes.test.mjs (12-30): the list of changed lines and putting lines back, on six invented people's real engine results.
import { readFileSync } from 'node:fs';
const M = { exports: {} }, dir = new URL('.', import.meta.url);
new Function('module', 'window', readFileSync(new URL('../assets/order-changes.js', dir), 'utf8'))(M, undefined);
const C = M.exports, people = JSON.parse(readFileSync(new URL('order-changes-cases.json', dir), 'utf8')); let bad = 0;
const ok = (good, name, seen) => { if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen)?.slice(0, 400)); } };
const key = (t) => t.replace(/\*\*/g, '').toLowerCase().replace(/[^a-z0-9%$+#]+/g, ' ').trim(), bullets = (t) => t.split('\n').filter((l) => /^\* /.test(l)).map((l) => key(l));
const digits = (t) => (t.match(/\d[\d,.]*/g) || []).length;
for (const { id, source, finished } of people) {
  const list = C.list(source, finished), own = key(source);
  ok(list.length > 3 && new Set(list.map((c) => c.id)).size === list.length, id + ': a list, every change has its own name', list.map((c) => c.id));
  ok(C.apply(source, finished, []) === finished, id + ': nothing undone gives the finished text, letter for letter');
  ok(JSON.stringify(C.list(source, finished)) === JSON.stringify(list), id + ': the same list every time');
  ok(list.every((c) => c.before.every((t) => own.includes(key(t)))), id + ': "your words" are really theirs', list.filter((c) => !c.before.every((t) => own.includes(key(t)))));
  ok(list.every((c) => c.after.every((t) => finished.replace(/\*\*/g, '').includes(t))), id + ': "new words" are really in the finished resume');
  const shown = new Set(list.flatMap((c) => c.after.map(key))); ok(bullets(finished).every((b) => shown.has(b) || own.includes(b)), id + ': every bullet that is not word for word theirs is listed', bullets(finished).filter((b) => !shown.has(b) && !own.includes(b)));
  for (const c of list) {
    const back = C.apply(source, finished, [c.id]), have = back.split('\n').map(key);
    ok(c.before.every((t) => have.includes(key(t))) && c.after.every((t) => c.before.some((b) => key(b) === key(t)) || !have.includes(key(t))), id + ' ' + c.kind + ' undone: their words are back, ours are gone', [c, back.slice(0, 200)]);
    const rest = finished.split('\n').filter((l) => !c.after.some((t) => key(t) === key(l))), left = back.split('\n'); ok(rest.filter((l) => l.trim() && !left.includes(l)).length <= (c.kind === 'added' ? 1 : 0), id + ': nothing else moved or went', rest.filter((l) => l.trim() && !left.includes(l)));
  }
  const all = C.apply(source, finished, list.map((c) => c.id)); ok(/PROFESSIONAL EXPERIENCE/.test(all) && !/\n{4,}/.test(all) && (all.match(/^\*\*/gm) || []).length === (finished.match(/^\*\*/gm) || []).length, id + ': all undone keeps every job and heading');
  ok(!/Certif|Training/.test(finished.split('SKILLS')[1] || '') || /Certif|Training/.test(all), id + ': certificates stay when the skills go back');
}
for (const { id, source, finished } of people) {   // no line of a block may lose its heading, no heading its block
  const all = C.apply(source, finished, C.list(source, finished).map((c) => c.id)).split('\n'); let head = '', after = 0;
  all.forEach((l, n) => { if (n > 3 && l && l === l.toUpperCase() && !/^[*|]/.test(l) && l.length < 48) { ok(!head || after, id + ': "' + head + '" has lines'); head = l; after = 0; } else if (l) { ok(n < 4 || head, id + ': a line without a heading', l); after++; } });
  ok(!all.some((l, n) => /^(?:Languages|Certifications|Training): /.test(l) && !all.slice(Math.max(0, n - 8), n).some((x) => /^SKILLS/.test(x))), id + ': certificates and languages stay under their heading', all.slice(-14));
}
// what is shown first, what is folded, and the sentence on top
for (const { id, source, finished } of people) {
  const list = C.list(source, finished), r = C.rate(source, finished, ''), ids = (l) => l.map((c) => c.id).sort().join();
  ok(ids(list) === ids(r.changes) && r.changes.every((c, i, a) => !i || !a[i - 1].small || c.small), id + ': every change once, the small ones last');
  ok(r.changes.filter((c) => c.small).every((c) => c.kind === 'changed' && c.size <= 2 * c.before.length) && r.small === r.changes.filter((c) => c.small).length, id + ': small is really small');
  const n = r.changes.filter((c) => !c.small && c.kind === 'changed' && !/^(Summary|Skills)$/.test(c.where)).flatMap((c) => c.after).length; ok(!n || r.told.includes(n + (n === 1 ? ' line' : ' lines') + ' reworked'), id + ': the sentence counts what is there', [n, r.told]);
  ok(!/job/.test(r.told) && r.changes.every((c) => !c.words.length), id + ': no posting, no word from the job');
}
{ const src = 'Pat Lee\nExperience\nCook, Blue Door, Austin TX, 2019 - 2021\n- Made soup for guests\n- Kept the kitchen clean\n', fin = 'PAT LEE\n\nPROFESSIONAL EXPERIENCE\n**Cook** | Blue Door | Austin, TX\t2019 - 2021\n* Made soup for the guests.\n* Kept the kitchen clean and sanitized under HACCP rules.\n';
  const only = C.rate(src, fin.replace(' and sanitized under HACCP rules', ''), 'HACCP'), job = C.rate(src, fin, 'Line cook\nFollow HACCP rules. Strong team player.');
  ok(only.told === 'Only 1 small wording fix. The rest of your words were kept as they were.', 'only small fixes: said plainly', only.told); ok(/1 word from the job added|2 of the job’s words added/.test(job.told) && job.changes[0].words.includes('HACCP') && job.small === 1, 'a word of the job is marked', [job.told, job.changes]);
  ok(!C.rate(src + '- HACCP certified\n', fin, 'HACCP rules')?.changes.some((c) => c.words.includes('HACCP')), 'a word they had themselves is not ours'); }
const small = 'Pat Lee\nExperience\nCook, Blue Door, Austin TX, 2019 - 2021\n- made soup\n', done = 'PAT LEE\n\nPROFESSIONAL EXPERIENCE\n**Cook** | Blue Door | Austin, TX\t2019 - 2021\n* Made soup.\n';
ok(C.list(small, done).length === 0, 'only a capital and a full stop: nothing to show', C.list(small, done));
ok(C.list('', done).every((c) => c.kind === 'added') && C.list(small, '').length === 0 && C.apply(small, done, ['nope']) === done, 'no source, no result, a made-up name: no crash, nothing changes');
console.log(bad ? 'FAILED ' + bad : 'order changes ok: ' + people.length + ' people'); process.exit(bad ? 1 : 0);
