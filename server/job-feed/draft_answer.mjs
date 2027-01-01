// draft_answer.mjs (01-01): {action:'draft_answer', ask, resumes:[ids] } on /job-feed: a first draft for a written question of a form ("Describe your experience using SQL"), for the person to
// change or to say yes to. No AI writes it: it is made of their own lines, word for word, from the jobs and projects in their own resumes, so nothing in it can be invented. A resume that says nothing
// about what is asked gives no draft, and neither does a question that is about the company, about a wish or about them as a person. Nothing is stored or logged.
//   -> { ok: true, draft: '' or the text, from: [{ resume, line }] }
export const LINES = 3, LONG = 1200;
const DONE = /\b(experience|background|used|using|use|worked|work(?:ing)? with|built|building|project|example|time (?:when|you)|describe|tell us|familiar|proficien\w*|skills?|knowledge)\b/i;
const OTHER = /\b(why (?:do|are|would|did) you|why us|salary|compensation|pay (?:range|expect\w*)|available|availability|start date|notice period|sponsor\w*|visa|authoriz\w*|convict\w*|disabilit\w*|veteran|gender|race|refer(?:red|ral)|hear about|relocat\w*|agree|consent|certify|how many|how much|years?)\b/i;
const PART = /^[A-Z][A-Z &/,'-]{3,60}$/, WORK = /EXPERIENCE|EMPLOYMENT|WORK|PROJECTS?|CAREER|INTERNSHIPS?|VOLUNTEER/, DATE = /\b(?:19|20)\d\d\b|\bpresent\b/i;
/** The lines under each job and project: [{ where, line }] */
export function linesOf(text) {
  const out = []; let on = false, where = '';
  for (const raw of String(text || '').replace(/\r/g, '').split('\n')) {
    const l = raw.trim(); if (!l) continue;
    const plain = l.replace(/[*#]/g, '').trim(); if (PART.test(plain) && plain.split(' ').length < 6) { on = WORK.test(plain); where = ''; continue; } if (!on) continue;
    const job = /^\*\*(.+?)\*\*(.*)$/.exec(l); if (job) { const more = job[2].split(/[|\t]/).map((x) => x.trim()).filter((x) => x && !DATE.test(x)); where = [job[1].trim(), more[0]].filter(Boolean).join(', '); continue; }
    const b = /^[-*\u2022\u00b7]\s+(.{12,})$/.exec(l); if (b) out.push({ where, line: b[1].trim() });
  }
  return out;
}
/** check: the one of assets/posting-match.js, so a skill is found here exactly where the match finds it */
export function draftFrom(check, ask, resumes) {
  const none = { draft: '', from: [] }, q = String(ask || '').replace(/\s+/g, ' ').trim(); if (q.length < 8 || q.length > 2000 || !DONE.test(q) || OTHER.test(q)) return none;
  const want = 'Requirements\n- ' + q, names = check(want, '').skills.map((s) => s.label); if (!names.length || names.length > 12) return none;
  for (const r of resumes) {      // the lines of one resume only: the first that says something. Two versions of one job never stand side by side
    const hits = linesOf(r.text).map((x, at) => ({ ...x, at, has: check(want, x.line).skills.filter((s) => s.status === 'have').map((s) => s.label) })).filter((x) => x.has.length), got = [], met = new Set(); if (!hits.length) continue;
    while (got.length < LINES && hits.length) { const gain = (x) => x.has.filter((n) => !met.has(n)).length, top = hits.reduce((a, b) => (gain(b) > gain(a) ? b : a)); hits.splice(hits.indexOf(top), 1); top.has.forEach((n) => met.add(n)); got.push(top); }
    let draft = '', last = null; const from = []; for (const x of got.sort((a, b) => a.at - b.at)) { const t = (x.where && x.where !== last ? (draft ? '\n' : '') + x.where + ': ' : draft ? ' ' : '') + x.line.replace(/([^.!?])$/, '$1.'); if ((draft + t).length > LONG) break; draft += t; last = x.where; from.push({ resume: r.id, line: x.line }); }
    if (draft) return { draft, from };
  }
  return none;
}
