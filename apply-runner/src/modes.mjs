// Who presses Send. The one place that decides it, asked inside the same database step that records a send (store.claim).
//   review   the person taps Send on every application. The default, and the only one that is open (modes.json)
//   hybrid   a strong match with nothing open goes by itself, the rest is reviewed
//   auto     everything with nothing open goes by itself
// In all three an open question, an agreement, a signature, a bot check and a sign-in stop the run long before it asks here.
export const MODES = ['review', 'hybrid', 'auto'], STRONG = 85;
export const modeOf = (wanted, open) => MODES.includes(wanted) && open?.[wanted]?.open === true ? wanted : 'review';   // a locked or unknown mode is Review, also for people who chose it before it was locked
export const alone = (mode, match) => mode === 'auto' || mode === 'hybrid' && Number.isFinite(match) && match >= STRONG;

// Did the person see everything that is about to go out? go.shown: every question with the answer that stood on their screen, or that they gave there.
// One question more, or one other answer, and it goes back to them. Each pair counts once, so two boxes with the same words need two
export function covered(go, plan) {
  if (!go) return false;
  const day = (value) => String(value).trim().replace(/^(\d\d?)\/(\d\d?)\/(\d{4})$/, (_, month, date, year) => [year, month.padStart(2, '0'), date.padStart(2, '0')].join('-'));   // 01/04/2027 and 2027-01-04 are one day
  const alike = (seen, sent) => { const part = sent.match(/^(\d\d?)\/(\d{4})$/); return seen === sent || !!part && seen.startsWith(`${part[2]}-${part[1].padStart(2, '0')}-`); };   // a box for month and year only
  const left = go.shown.map(([ask, value]) => [ask, [].concat(Array.isArray(value) ? [value.join(', '), value.join(' | ')] : value).map(day)]);   // several ticks: pages write them one way or the other
  for (const [ask, value] of plan) {
    const at = left.findIndex(([name, values]) => name === ask && values.some((each) => alike(each, day(value))));
    if (at >= 0) left.splice(at, 1); else if (!go.agreed?.includes(ask)) return false;   // a box they ticked: page-more.js only ticks it under the very same text
  }
  return true;
}
