// What one application took, kept without anything about the person: no name, no job, no company, no question, no answer. Job and person are only marks (box.mark),
// so that "delete everything" finds them. After that only a bare count is left: day, system, how it ended.
export const DAYS = 90;   // then a record is folded into the counts as well

// how it ended, in the words of the numbers page. gave: they had pressed Send. '' = not over
export function endOf(step, code, gave = false) {
  if (step === 'sent') return 'sent';
  if (step === 'held') return 'human check';   // it is in, but counts only after the employer's code
  if (step === 'unconfirmed') return 'not confirmed';
  if (!/^(needs|failed)$/.test(step)) return '';
  if (/^(captcha|signin|code|employer)$/.test(code)) return 'human check';
  if (/^(chrome-only|server-off|refused)$/.test(code)) return 'refused';
  if (/^(stopped|takeover)$/.test(code)) return 'stopped by them';
  if (/^(question|review)$/.test(code)) return gave ? 'form changed' : 'waiting';
  return 'not submitted';
}
export const ENDS = ['sent', 'not confirmed', 'not submitted', 'human check', 'refused', 'form changed', 'stopped by them', 'waiting'];

// ---- what it costs. Only rates somebody can look up, each with its name and the day it was read ----
export const RATES = {
  server: { usd: 0, name: 'Oracle Cloud Always Free, Ampere A1 (4 OCPU, 24 GB)', read: '2026-12-30' },
  // the same work on a paid machine, if the free one were full: Oracle's public price list, parts B93297 and B93298
  paid: { ocpuHour: 0.01, gbHour: 0.0015, name: 'Oracle price list, A1 above the free hours (B93297, B93298)', read: '2026-12-30' },
  ai: { usd: 0, name: 'no AI call in this service: the answers come from rules' }
};
export const MACHINE = { cores: 4, gb: 24, slice: { cores: 2, gb: 4 } };
const DAY = 86400;
// cpu: processor seconds, mb: the most memory its browser held, open: seconds a browser was open
export function costOf({ cpu = 0, mb = 0, open = 0 }) {
  const gbs = mb / 1024 * open;
  return { usd: RATES.server.usd + RATES.ai.usd, share: Math.max(cpu / (MACHINE.cores * DAY), gbs / (MACHINE.gb * DAY)), ifPaid: cpu / 3600 * RATES.paid.ocpuHour + gbs / 3600 * RATES.paid.gbHour };
}

// ---- the numbers: counts and averages only ----
const CENTRAL = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' });
export const dayOf = (at) => CENTRAL.format(at);
export function numbers(store, { days = 14, now = store.now() } = {}) {
  const from = dayOf(now - (days - 1) * DAY * 1000), rows = store.all("select * from efforts where steps != '[]'").map((row) => ({ ...row, day: dayOf(row.at) })), gone = store.all("select * from tallies where system != 'replies'");
  const all = [...rows.map((row) => ({ day: row.day, system: row.system, ended: row.ended || 'waiting', why: row.why, n: 1, row })), ...gone].filter(({ day }) => day >= from);
  const count = (list, name) => list.reduce((sums, each) => { const key = each[name] || ''; if (key) sums[key] = (sums[key] || 0) + each.n; return sums; }, {}), ofRows = (list) => list.flatMap(({ row }) => row ? [row] : []);
  const mean = (list, name) => list.length ? Math.round(list.reduce((sum, row) => sum + row[name], 0) / list.length * 10) / 10 : null;
  const sum = (list) => {
    const kept = ofRows(list), done = kept.filter(({ ended }) => ended === 'sent'), weighed = kept.filter(({ mb }) => mb > 0), costs = weighed.map((row) => costOf({ cpu: row.cpu, mb: row.mb, open: row.ours }));
    const average = (name) => costs.length ? costs.reduce((total, each) => total + each[name], 0) / costs.length : null;
    return { applications: list.reduce((total, { n }) => total + n, 0), ended: count(list, 'ended'), human_checks: kept.filter(({ checks }) => checks > 0).length, records: kept.length,
      average: { run_seconds: mean(done, 'ours'), their_seconds: mean(done, 'seconds'), their_taps: mean(done, 'taps'), asked: mean(kept, 'asked'), known: mean(kept, 'known'), memory_mb: mean(weighed, 'mb'), cpu_seconds: mean(weighed, 'cpu'), traffic_kb: mean(weighed, 'kb') },
      cost: { measured: weighed.length, usd_each: average('usd'), share_of_server_day: average('share'), if_paid_usd_each: average('ifPaid') } };
  };
  const by = (name) => Object.fromEntries([...new Set(all.map((each) => each[name]))].sort().map((key) => [key, sum(all.filter((each) => each[name] === key))]));
  return { v: 1, days, from, total: sum(all), why: count(all.filter(({ ended }) => ended !== 'sent' && ended !== 'waiting'), 'why'), by_system: by('system'), by_day: Object.fromEntries(Object.entries(by('day')).map(([day, { applications, ended }]) => [day, { applications, ended }])), ...(store.replies ? { replies: store.replies.counts() } : {}), rates: { server: RATES.server.name, paid: RATES.paid.name, ai: RATES.ai.name } };
}
