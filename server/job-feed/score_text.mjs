// score_text.mjs (01-01): {action:'match_posting', job:{ title, company, text }} on /job-feed: the match percent of every saved resume with a posting somebody pasted as a link.
// The number is the one of the Jobs page: the posting is read like a posting of the list (scripts/job_feed/2_trim.mjs, fromStapply in sources.mjs), and core.mjs counts it (against). Nothing is stored or logged.
//   -> { ok: true, scores: [{ resume: id, pct: 0..100 or null }] }, the newest resume first      null: this posting names nothing that can be counted
import { against, saidOf } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { family } from '../../supabase/functions/_shared/job-feed/family.mjs';
import { asksOf } from '../../supabase/functions/_shared/job-feed/hard.mjs';
import { facts, linesOf, needsOf, tidy } from '../../supabase/functions/_shared/job-feed/sources.mjs';
export const MOST = 40, LEAST = 50;
/** The posting as the list would hold it. */
export function jobFrom({ title, text }, posting) {
  const fam = family(title, text), long = tidy(text).replace(/\n{3,}/g, '\n\n').trim().slice(0, 15000);
  return { title, family: fam, ...facts(title, long, ''), needs: needsOf(linesOf(text, posting.read), posting.read, posting.known, fam, title), posting: long, hard: asksOf(title, long) };
}
/** o: { posting: ATSPosting, body, person() -> { resumes, prefs, loaded_at }, turn, breathe } */
export async function scoreText({ posting, body, person, turn, breathe }) {
  const job = body.job || {}, title = typeof job.title === 'string' ? job.title.trim().slice(0, 160) : '', text = typeof job.text === 'string' ? job.text.slice(0, 20000) : '', bad = { status: 400, body: { ok: false, why: 'job' } };
  if (title.length < 3 || text.trim().length < LEAST) return bad;
  const who = await person(), done = await turn();
  try {
    const j = jobFrom({ title, text }, posting), scores = [];
    for (const r of who.resumes) { await breathe(); scores.push({ resume: r.id, pct: against(posting.check, j, r, who, saidOf(body)) }); }
    return { status: 200, body: { ok: true, scores } };
  } finally { done(); }
}
