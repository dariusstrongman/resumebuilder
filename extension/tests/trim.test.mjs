// What is left out of a posting, and mostly what must stay. All text is invented. Run: node extension/tests/trim.test.mjs
import { trim } from '../src/shared/trim.js';
let bad = 0, good = 0;
const ok = (is, name, more) => { if (is) good++; else { bad++; console.log('  FAIL', name, JSON.stringify(more)); } };
const job = { company: 'Harbor & Pine Logistics', place: 'Tacoma, WA' };
const base = `About the job
Plan routes for nine vans.
- Valid CDL Class B license required
- Forklift certification within 90 days
- Night shift, 10 PM to 6 AM, weekends required
Pay: $24.50 - $29.00 per hour
Lifts up to 50 lbs. #1 in our region for safety. C# or F# is a plus.
Must have 3 years of experience.`;
const same = (text, name, extra = {}) => { const r = trim({ ...job, ...extra, text }); ok(r.text === text && !r.cut.length, name + ' stays', r.cut); };
const cuts = (text, line, name, extra = {}) => { const r = trim({ ...job, ...extra, text }); ok(!r.text.includes(line) && r.cut.length > 0, name + ' is left out', r.text); return r; };

same(base, 'a plain posting');
for (const line of ['#LI-Onsite', '#LI-AB1', '#LI-DNI', '#INDSJ1', '#J-18808-Ljbffr', '#LinkedIn', '#ZR123', 'Job ID: R-10234', '- Requisition ID: 2026-1187', 'Req #: 88123', 'Job Number 240031',
  'Posting ID: JR_00812', 'Learn more', 'Show more', 'Learn more about Harbor & Pine Logistics']) {
  const r = cuts(base + '\n' + line, line, line);
  ok(r.text === base, line + ': the rest is untouched', r.text.slice(-120));
}
ok(cuts('Drives a van daily. #LI-Onsite #LI-KM2\nNext line', '#LI', 'tags inside a line').text === 'Drives a van daily.\nNext line', 'the line itself stays');
ok(cuts(base + '\n\nJob ID\n\nR-10234\n\nBenefits', 'R-10234', 'an ID on its own line').text.endsWith('experience.\n\nBenefits'), 'what follows an ID stays');
// one-way doors: these look alike and must stay
for (const line of ['#LI-Remote', '#LI-Hybrid', 'Position: 3 openings', 'Job code of conduct applies', 'Job ID badge must be worn at all times', 'Learn more about the role', 'Learn more about our pension plan at 555 Pine St',
  'License number required', 'Req: 2 years with SAP', 'Position number 4 on the line, standing all day', 'Learn more about Harbor & Pine Logistics and what we ask of drivers', 'Shift ID 2 is nights', '#hiring', 'Reference: two past managers',
  'Job number', 'Requirements:', 'ID: must show a government ID']) same(base + '\n' + line, line);
ok(cuts(base + '\nThis job is remote.\n#LI-Remote', '#LI-Remote', 'a remote tag that repeats').text.endsWith('remote.'), 'the remote line stays');

const table = (rows) => base + '\n\nPay ranges by location:\n' + rows.join('\n') + '\n\nBenefits: dental, vision.';
let r = trim({ ...job, text: table(['Seattle, WA: $26.00 - $31.00', 'Tacoma, WA: $24.50 - $29.00', 'Denver, CO: $23.00 - $27.00', 'Newark, NJ: $27.00 - $32.00', 'California: $28 to $34']) });
ok(r.text.includes('Tacoma, WA: $24.50') && r.text.includes('Seattle, WA') && !/Denver|Newark|California/.test(r.text) && r.text.includes('Pay ranges by location') && r.text.endsWith('Benefits: dental, vision.'), "pay table keeps this job's state", r.text.slice(-300));
const others = table(['Denver, CO: $23.00 - $27.00', 'Newark, NJ: $27.00 - $32.00', 'Austin, TX: $28 - $34']);
same(others, 'a pay table without our place');
same(table(['Tacoma, WA: $24.50 - $29.00', 'Denver, CO: $23.00 - $27.00']), 'two pay lines');
same(table(['WA Night shift: $26 - $31', 'WA Day shift: $24 - $29', 'OR Weekend shift: $27 - $30']), 'pay by shift');
same(table(['Level 1: $24 - $29', 'Level 2: $28 - $33', 'Level 3: $33 - $39']), 'pay by level');
same(table(['Tacoma, WA: $24 - $29', 'Denver, CO: $23 - $27', 'Newark, NJ: $27 - $32']), 'a pay table when the place is unknown', { place: '' });
same(['Tacoma, WA: $24 - $29', 'Denver, CO: $23 - $27', 'Newark, NJ: $27 - $32', base, base.replace(/\d/g, '7')].join('\n'), 'a pay table at the top');

const blurb = 'Harbor & Pine Logistics moves food and medicine for small towns along the coast, and has done so with the same family owners since the first van in 1988.';
r = trim({ ...job, text: blurb + '\n\n' + base + '\n\nAbout us\n' + blurb });
ok(r.text.split(blurb).length === 2 && r.text.startsWith(blurb), 'the same long paragraph comes once', r.text);
same(base + '\n- Lift 50 lbs\n- Drive\n- Lift 50 lbs', 'short lines that repeat');
same('\u914d\u8eca\u4fc2\n\u30fb\u30eb\u30fc\u30c8\u3092\u4f5c\u308b\n\u7d66\u4e0e 25\u4e07\u5186', 'Japanese');
console.log(`trim: ${good} passed, ${bad} failed`);
process.exit(bad ? 1 : 0);
