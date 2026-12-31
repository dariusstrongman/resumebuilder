// level.mjs (12-30): how senior a job title is, so an internship or a district manager's job does not stand among the best for a store manager.
//   0 internship   1 worker, entry level   2 lead, supervisor, assistant manager, senior   3 runs one place or team   4 runs many   5 the top.   null: the title does not say
// Read from the title only, on both sides: the job's title, and the title the person looks for.
const MANY = /\b(district|regional|region|area|zone|multi[- ]?(unit|store|site)|division|divisional|market|national)\b.*\b(manager|mgr|director|leader|supervisor)\b|\bdirector\b|\bhead of\b/;
const NOT_A_BOSS = /\b(project|program|product|account|case|care|relationship|community|category|social media|content|territory|contract|marketing|brand|sales account) (manager|mgr)\b/;     // the job's name, not its level
export function levelOf(title) {
  const t = ' ' + String(title || '').toLowerCase().replace(/\bmanagers\b/g, 'manager').replace(/[.,/|()–—:]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (/\b(manager|management|leader(ship)?)[- ](in[- ]training|trainee|training program)\b/.test(t)) return 2;
  if (/\b(intern|interns|internship|externship|apprentice(ship)?|trainee|work[- ]study)\b|\bstudent (worker|assistant|associate|nurse|aide|employee)\b|\bco-?op\b(?!.*\b(manager|supervisor|director)\b)/.test(t)) return 0;
  if (/\bassistant to\b|\b(executive|administrative|personal) assistant\b/.test(t)) return 1;
  if (/\b(entry[- ]level|new grad(uate)?s?|junior|jr)\b/.test(t)) return 1;
  if (/\b(assistant|asst|associate|deputy|co|shift|department|dept|night|overnight)[- ]([\w&'-]+ ){0,3}(manager|mgr|leader)\b/.test(t)) return 2;
  if (/\b(store|shop) manager\b/.test(t) && !/\b(district|regional|area|multi)\b/.test(t)) return 3;
  if (/\b(vp|vice president|chief|president)\b/.test(t)) return 5;
  if (/\b(assistant|asst|associate|deputy)\b.*\bdirector\b|\bstore (director|leader)\b/.test(t)) return 3;
  if (MANY.test(t)) return 4;
  if (/\b(manager|mgr|superintendent)\b/.test(t) && !NOT_A_BOSS.test(t)) return 3;
  if (/\b(supervisor|lead|leader|key ?holder|senior|sr|foreman|forewoman|principal)\b/.test(t)) return 2;
  if (/\b(associate|associates|clerk|cashier|crew|team member|attendant|helper|aide|rep|representative|stocker|barista|worker|handler|picker|packer|assistant|salesperson|staff)\b/.test(t)) return 1;
  return null;
}
/** What the person typed can be more than one title. */
export const levelsOf = (typed) => String(typed || '').split(/\s*[,;/]\s*/).filter(Boolean).map(levelOf);
/** 1: the level they look for. Less: further away from it. No level typed ("registered nurse") counts as a worker, and senior jobs of that trade fit too. */
export function levelFit(wanted, title) {
  const got = levelOf(title); if (got === null || !wanted.length) return 1;
  return Math.max(...wanted.map((w) => {
    if (got === w) return 1; if (got === 0) return .15; if (w === null) return got <= 2 ? 1 : got === 3 ? .55 : .3;
    const d = got - w; return d === -1 ? .9 : d === 1 ? (got >= 4 ? .45 : .8) : d === -2 ? .5 : .3;
  }));
}
/** Two steps away or more: said in the list, so nobody has to find out from the posting. '' when it fits. */
export const levelSays = (wanted, title) => { const got = levelOf(title); if (got === null || !wanted.length || levelFit(wanted, title) > .55 || wanted.includes(got)) return ''; const w = Math.max(...wanted.map((x) => x ?? 1)); return got < w ? 'lower' : 'higher'; };
