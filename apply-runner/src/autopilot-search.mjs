import fs from 'node:fs';
import http from 'node:http';

// The job server's search, over a socket on this machine that only the apply server may open. It keeps nothing about the person: the resume text lives for this one question.
// person: a mark that says nothing to anybody, only for the limit over there. Pay and match are not filtered there: we count what each rule leaves out.
// { person, title, place, miles, remote, pay, pay_unit, exact, systems, applied, resume, page } -> { ok, jobs, total, more } or { ok: false, why: 'title' | 'place' | 'pay' | 'busy' | 'server' }
// One word or one row it does not know refuses the whole question, so only what it takes goes out: a row needs a full https address, or company and title
export const appliedRows = (rows = []) => rows.map(({ url, company, title }) => { let full = null; try { if (new URL(url).protocol === 'https:') full = url; } catch (_) { /* no address */ } return { url: full, company: company || null, title: title || null }; }).filter((row) => row.url || row.company && row.title);
// It answers one question at a time for everybody. "Busy" means: in two seconds again
export const searchOver = (socketPath, ms = 20000, wait = 2000, tries = 6) => async (ask) => {
  for (let i = 1; ; i++) { const said = await once(socketPath, ms, ask); if (said?.why !== 'busy' || i >= tries) return said; await new Promise((done) => setTimeout(done, wait + Math.random() * wait / 2)); }
};
const once = (socketPath, ms, ask) => new Promise((done, no) => {
  if (!socketPath) return no(new Error('no search'));
  const { person, title, place, miles, remote, pay, pay_unit, exact, systems, applied, resume, page } = ask;
  const body = Buffer.from(JSON.stringify({ person, search: { title, place: place || null, miles, remote, pay, pay_unit }, resume, rules: { systems, min_match: 0, exact, not_companies: [], pay_must_be_known: false }, applied: appliedRows(applied), page }));
  const request = http.request({ socketPath, method: 'POST', path: '/search', headers: { 'content-type': 'application/json', 'content-length': body.length }, timeout: ms }, (reply) => {
    const all = []; let size = 0;
    reply.on('data', (part) => { if ((size += part.length) > 8e6) request.destroy(new Error('size')); else all.push(part); });
    reply.on('error', no); reply.on('end', () => { try { done(JSON.parse(Buffer.concat(all))); } catch (error) { no(error); } });
  });
  const late = setTimeout(() => request.destroy(new Error('the search took too long')), ms * 3); request.on('close', () => clearTimeout(late));   // the timeout above only counts silence
  request.on('timeout', () => request.destroy(new Error('the search took too long'))); request.on('error', no); request.end(body);
});
// practice: a file with invented jobs, shaped like the rows of the search
export const searchList = (file) => async ({ title, systems, page }) => {
  const words = String(title).toLowerCase().split(/\W+/).filter(Boolean), all = file ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const jobs = all.filter((job) => systems.includes(job.system) && words.every((word) => job.title.toLowerCase().includes(word)));
  return { ok: true, jobs: jobs.slice(page * 50, page * 50 + 50).map((job) => ({ step: 1, ...job })), total: jobs.length, more: jobs.length > page * 50 + 50 };
};
