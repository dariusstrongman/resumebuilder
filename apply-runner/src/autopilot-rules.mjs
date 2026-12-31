// What a person wants (rules) against one job from the job server's search. Nothing here sends, saves or asks anybody.
// The one principle: nobody looks at the job before it goes out. So what we are not told is a no. Only for pay, hours and shift, which most postings leave out,
// the person decides once for all three (unsaid): 'skip' = leave it out, 'ask' = wait for their tap, and in Auto, where nobody is asked, leave it out. 'apply' = apply anyway. A stated value that breaks a rule is always a no.
export const LEVELS = { any: null, intern: [0], entry: [1], lead: [2], manager: [3], director: [4, 5] };
const SHIFTS = ['day', 'evening', 'night', 'weekend'], HOURS = ['full', 'part'], FAR = 250, REMOTE = ['no', 'also', 'only'];
const YEAR = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
const line = (value, most) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';
export const flat = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['\u2019]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// "Amazon.com, Inc." and "Amazon" are one company
export const firm = (text) => { const all = flat(text).replace(/ com\b/g, ''); return all.replace(/( (inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|co|company|plc|gmbh|holdings))+$/, '').replace(/^the /, '') || all; };

const tight = (text) => firm(text).replace(/ /g, '');
// one company, however it is spelled: "Wal-Mart Stores" and "Walmart", "7-Eleven" and "7Eleven"
export const oneFirm = (text) => tight(text);
// Is it one they do not want? Rather one too many, as in the line (store.never): the name anywhere in the company's, as whole words, or as the company's own corner of the hiring system
function skipped(names, { company, url }) {
  const words = firm(company).split(' '), all = new Set(); for (let from = 0; from < words.length; from++) for (let to = from + 1; to <= words.length; to++) all.add(words.slice(from, to).join(''));
  try { const { hostname, pathname } = new URL(url); for (const each of [pathname.split('/')[1], ...hostname.split('.').slice(0, -2)]) if (tight(each).length > 3) all.add(tight(each)); } catch (_) { /* no address */ }
  return names.some((each) => all.has(tight(each)));
}
// "Remote" in the list, and the posting's own title or place says that it is not
const ONSITE = /\b(hybrid(?! cloud)|on ?site|in ?office|in the office|in person|not remote)\b/;
export const away = (job) => job.remote === true && !ONSITE.test(flat(`${job.title} ${job.place || ''}`));

// How senior a title is: 0 internship, 1 worker, 2 lead or senior, 3 runs a place or a team, 4 runs many, 5 the top, null: the title does not say.
// The same order of checks as supabase/functions/_shared/job-feed/level.mjs; that file is not in this container
const MANY = /\b(district|regional|region|area|zone|multi( ?(unit|store|site))?|division|divisional|market|national)\b.*\b(manager|mgr|director|leader|supervisor)\b|\bdirector\b|\bhead of\b/;
const NOT_A_BOSS = /\b(project|program|product|account|case|care|relationship|community|category|social media|content|territory|contract|marketing|brand) (manager|mgr)\b/;
export function levelOf(title) {
  const t = flat(title);
  if (/\b(manager|management|leader(ship)?) (in training|trainee|training program)\b/.test(t)) return 2;
  if (/\b(interns?|internship|externship|apprentice(ship)?|trainee|work study|co op)\b|\bstudent (worker|assistant|associate|nurse|aide|employee)\b/.test(t)) return 0;
  if (/\bassistant to\b|\b(executive|administrative|personal) assistant\b/.test(t)) return 1;
  if (/\b(entry level|new grad(uate)?s?|junior|jr)\b/.test(t)) return 1;
  if (/\b(assistant|asst|associate|deputy|co|shift|department|dept|night|overnight) (\w+ ){0,3}(manager|mgr|leader)\b/.test(t)) return 2;
  if (/\b(store|shop) manager\b/.test(t) && !/\b(district|regional|area|multi)\b/.test(t)) return 3;
  if (/\b(vp|vice president|chief|president)\b/.test(t)) return 5;
  if (/\b(assistant|asst|associate|deputy)\b.*\bdirector\b|\bstore (director|leader)\b/.test(t)) return 3;
  if (MANY.test(t)) return 4;
  if (/\b(manager|mgr|superintendent)\b/.test(t) && !NOT_A_BOSS.test(t)) return 3;
  if (/\b(supervisor|lead|leader|key ?holder|senior|sr|staff engineer|foreman|forewoman|principal)\b/.test(t)) return 2;
  if (/\b(associates?|clerk|cashier|crew|team member|attendant|helper|aide|rep|representative|stocker|barista|worker|handler|picker|packer|assistant|salesperson|staff)\b/.test(t)) return 1;
  return null;
}

// Who has the last word. auto: every job that fits goes out. hybrid: from "alone" percent on it goes out, the other fitting ones wait for one tap. review: each one waits
export const MODES = { auto: 'Every job we can send that fits your rules is sent without asking you.', hybrid: 'Strong matches are sent without asking you. The other jobs that fit wait for one tap.', review: 'Nothing is sent before you tap it.' };
export const barOf = ({ mode, alone }) => mode === 'auto' ? 0 : mode === 'hybrid' ? alone : 101;   // the percent from which nobody is asked
export const goes = (bar, job) => bar <= 100 && (bar === 0 || Number.isFinite(job.pct) && job.pct >= bar);

// Rules from the disk: only what readRules itself would have written. One field missing (an older version, a broken save) would be a rule that nobody checks any more
export function sound(rules) { const { rules: all } = readRules(rules, Infinity); return !!all && Object.keys(all).every((name) => JSON.stringify(all[name]) === JSON.stringify(rules[name])); }

// -> { rules } in one fixed shape, or { field } that is wrong. Nothing is repaired in silence: a rule they did not mean is worse than an error
export function readRules(raw, maxDay = 3) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { field: 'rules' };
  const no = (field) => ({ field }), list = (value, all, most = all.length) => Array.isArray(value) && value.length <= most && value.every((each) => all.includes(each)) ? [...new Set(value)] : null;
  const titles = Array.isArray(raw.titles) && raw.titles.length && raw.titles.length <= 5 ? raw.titles.map((each) => typeof each === 'string' ? { title: line(each, 120), level: 'any' } : { title: line(each?.title, 120), level: each?.level ?? 'any' }) : null;
  if (!titles || titles.some(({ title, level }) => title.length < 2 || !Object.hasOwn(LEVELS, level))) return no('titles');
  const remote = raw.remote ?? 'also', place = line(raw.place, 120), miles = raw.miles ?? 25, pay = raw.pay ?? null, pay_unit = raw.pay_unit ?? 'year';
  if (!REMOTE.includes(remote)) return no('remote');
  if (!place && remote !== 'only') return no('place');
  if (!(Number.isInteger(miles) && miles >= 1 && miles <= FAR)) return no('miles');
  if (!['hour', 'year'].includes(pay_unit)) return no('pay_unit');
  if (pay !== null && !(Number.isFinite(pay) && pay > 0 && pay < (pay_unit === 'hour' ? 1000 : 2e6))) return no('pay');
  const shifts = list(raw.shifts ?? [], SHIFTS), hours = list(raw.hours ?? [], HOURS), match = raw.match ?? 0, mode = raw.mode ?? 'hybrid', alone = raw.alone ?? Math.max(85, Number.isInteger(match) ? match : 0), most = raw.most ?? 1;
  if (!shifts) return no('shifts');
  if (!hours) return no('hours');
  if (raw.skip !== undefined && !(Array.isArray(raw.skip) && raw.skip.length <= 100 && raw.skip.every((each) => line(each, 120) && firm(each)))) return no('skip');
  if (!(Number.isInteger(match) && match >= 0 && match <= 95)) return no('match');
  if (!Object.hasOwn(MODES, mode)) return no('mode');
  if (!(Number.isInteger(alone) && alone >= Math.max(1, match) && alone <= 100)) return no('alone');
  if (!(Number.isInteger(most) && most >= 1 && most <= maxDay)) return no('most');
  const unsaid = raw.unsaid ?? 'ask'; if (!['skip', 'ask', 'apply'].includes(unsaid)) return no('unsaid');
  return { rules: { titles, place, miles, remote, pay, pay_unit, shifts, hours, skip: (raw.skip || []).map((each) => line(each, 120)), match, mode, alone, most, unsaid } };
}

const SAYS = { Days: ['day'], Evenings: ['evening'], Nights: ['night'], Weekends: ['weekend'], Rotating: ['day', 'evening', 'night'] };
// every rule for this job: [{ rule, ok: true | false | null }], null = the posting does not say. want: the title this job was found with
export function check(rules, job, want = null) {
  const out = [], say = (rule, ok) => out.push({ rule, ok });
  const wants = (want ? [want] : rules.titles).map(({ level }) => LEVELS[level]), level = levelOf(job.title);
  // a title without a word for it is a worker's job; it is no yes for somebody who wants to lead
  say('level', wants.some((all) => all === null || !!all?.includes(level ?? 1)));
  say('exact', job.step === undefined ? null : job.step === 1);   // a similar title, or farther away than asked: only the person can want that
  if (away(job)) say('remote', rules.remote !== 'no');
  else say('remote', rules.remote !== 'only'), say('distance', !Number.isFinite(job.miles) ? null : job.miles <= rules.miles);
  if (rules.pay) {
    const top = job.pay_max ?? job.pay_min, unit = Object.hasOwn(YEAR, job.pay_unit) && YEAR[job.pay_unit];   // a million a year is a wrong unit ("45,000 an hour"), so it says nothing. A range counts when its top reaches what they asked for, as in the search
    say('pay', !Number.isFinite(top) || !unit || top * unit >= 1e6 ? null : top * unit >= rules.pay * YEAR[rules.pay_unit] * .999);
  }
  if (rules.shifts.length) { const all = SAYS[job.shift]; say('shift', !job.shift ? null : !!all && all.every((each) => rules.shifts.includes(each))); }
  if (rules.hours.length) say('hours', !job.kind ? null : job.kind === 'Full time' ? rules.hours.includes('full') : job.kind === 'Part time' ? rules.hours.includes('part') : false);
  say('company', !!firm(job.company) && !skipped(rules.skip, job));   // "Amazon" also keeps "Amazon Web Services" away
  say('match', rules.match === 0 ? true : Number.isFinite(job.pct) ? job.pct >= rules.match : null);
  return out;
}
const UNSAID = { pay: 'the pay', hours: 'the hours', shift: 'the shift' };
// what the posting does not say about a rule of theirs. Nothing, when they said "apply anyway"
export const silent = (rules, job, want) => rules.unsaid === 'apply' ? [] : check(rules, job, want).filter(({ rule, ok }) => ok === null && UNSAID[rule]).map(({ rule }) => rule);
// '' = it fits. Otherwise the first rule that says no. In Hybrid and Review a job may fit and still have something silent: then it waits for a tap
export const misses = (rules, job, want) => check(rules, job, want).find(({ rule, ok }) => ok === false || ok === null && (!UNSAID[rule] || rules.unsaid === 'skip' || rules.unsaid !== 'apply' && rules.mode === 'auto'))?.rule || '';
export const silentWords = (list) => { const all = list.map((rule) => UNSAID[rule]); return all.length ? `They do not say ${all.length > 1 ? all.slice(0, -1).join(', ') + ' or ' + all.at(-1) : all[0]}.` : ''; };
