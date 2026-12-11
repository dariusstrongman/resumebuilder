// test-edit-link.mjs (12-10): "Edit this resume" shows only for a signed-in buyer, with this order's exact row id.
// Run: node scripts/test-edit-link.mjs
import { createRequire } from 'node:module';
const { resolveEditHref } = createRequire(import.meta.url)('../assets/edit-link.js');
let fail = 0; const eq = (a, b, m) => { if (a !== b) { fail++; console.log('FAIL', m, JSON.stringify(a), '!==', JSON.stringify(b)); } };
const fake = (user, rowsByCall) => { let n = 0, queried = 0; return { get queried() { return queried; },
  auth: { getUser: async () => ({ data: { user } }) },
  from: () => ({ select: () => ({ eq: () => ({ order: () => ({ limit: async () => { queried++; return { data: rowsByCall[Math.min(n++, rowsByCall.length - 1)] }; } }) }) }) }) }; };
const T = 'Jane Doe\nEngineer';
const old = { id: 'old-1', tailored_resume_text: 'Someone else resume' };
const mine = { id: 'mine-7', tailored_resume_text: 'Jane  Doe\nEngineer ' };
const o = { tries: 3, wait: 1 };
// guest: no link, and the resumes table is never queried
let g = fake(null, [[mine]]); eq(await resolveEditHref(g, T, o), '', 'guest hidden'); eq(g.queried, 0, 'guest no query');
// signed in, row saved: exact id of this order (not the newest other row, not src=latest)
eq(await resolveEditHref(fake({ id: 'u1' }, [[old, mine]]), T, o), '/dashboard/edit/?id=mine-7', 'signed-in exact id');
// signed in, not saved yet: hidden while only older rows exist, shown once the save confirms
eq(await resolveEditHref(fake({ id: 'u1' }, [[old], [old], [mine, old]]), T, o), '/dashboard/edit/?id=mine-7', 'appears after save confirms');
eq(await resolveEditHref(fake({ id: 'u1' }, [[old]]), T, o), '', 'never saved stays hidden (no older-resume link)');
console.log(fail ? 'FAILED ' + fail : 'edit-link tests pass'); process.exit(fail ? 1 : 0);
