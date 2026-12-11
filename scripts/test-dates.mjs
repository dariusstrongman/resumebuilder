// test-dates.mjs (12-10): save -> reload a date 3 times in America/Chicago with no drift, for both shapes the
// database can return (date column "yyyy-mm-dd", timestamptz "yyyy-mm-ddT00:00:00+00:00"), plus "today" after 6 PM.
// Run: TZ=America/Chicago node scripts/test-dates.mjs
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../assets/dates.js');
let fail = 0;
const eq = (a, b, m) => { if (a !== b) { fail++; console.log('FAIL', m, a, '!==', b); } };
eq(Intl.DateTimeFormat().resolvedOptions().timeZone, 'America/Chicago', 'run with TZ=America/Chicago');
for (const start of ['2026-12-10', '2026-03-08', '2026-11-01', '2026-01-01', '2026-12-31']) {
  for (const dbShape of [(v) => v, (v) => v + 'T00:00:00+00:00']) {
    let input = start;                       // what the <input type="date"> holds
    for (let i = 0; i < 3; i++) {
      const saved = input;                   // page writes the input value as-is
      const fromDb = dbShape(saved);         // what Supabase hands back
      input = D.format(D.parse(fromDb));     // page fills the input on reload
    }
    eq(input, start, `round trip x3 (${dbShape('x')})`);
    eq(D.parse(start).getDate(), +start.slice(8), 'parse gives the same calendar day');
  }
}
// the old code drifted: prove the test would catch it
const oldIso = (iso) => { const d = new Date(iso); const p = (n) => (n < 10 ? '0' + n : '' + n); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
eq(oldIso('2026-12-10') !== '2026-12-10', true, 'old parser drifts (sanity)');
// "today" late evening must be the local day, not the UTC day
const realNow = Date.now; Date.now = () => new Date(2026, 11, 10, 21, 30).getTime();
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [RealDate.now()])); } static now() { return Date.now(); } };
Date.now = () => new RealDate(2026, 11, 10, 21, 30).getTime();
eq(D.today(), '2026-12-10', 'today at 9:30 PM Central');
globalThis.Date = RealDate; Date.now = realNow;
console.log(fail ? `test-dates: FAIL (${fail})` : 'test-dates: PASS (5 dates x 2 db shapes x 3 save/reload, no drift; today at 9:30 PM ok)');
process.exit(fail ? 1 : 0);
