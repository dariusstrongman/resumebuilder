// patch_links.mjs (01-01): the few edits that the link reader and the match of a pasted posting need in files that are already there. Used on the repo and on a COPY of the program on the
// server, whose files are not all the same as in the repo: every place has to be there exactly once, or nothing at all is written.      node patch_links.mjs <folder of the program> [--check]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const at = process.argv[2], look = process.argv.includes('--check'), J = 'server/job-feed/', S = 'supabase/functions/_shared/job-feed/', NEW = ['away', 'link_door', 'link_thread', 'links', 'score_text', 'draft_answer'].map((n) => J + n + '.mjs');
const EDITS = {
  [S + 'open.mjs']: [['\nconst GONE = ', '\nexport const GONE = '], ['\nfunction feed(u) {', '\nexport function feed(u) {']],
  [S + 'core.mjs']: [['/** A title as a tag: "Junior AI engineer". */', `/** One resume against a posting that is not in the list (server/job-feed/score_text.mjs): the same count, the same day and the same search of theirs as in answer() below. */
export function against(check, j, r, who) {
  const looks = who.prefs && who.prefs.title ? find(who.prefs.title, {}) : null, since = Math.floor((Date.parse(who.loaded_at) || Date.now()) / 86400000) * 86400000, job = looks ? { ...j, want: wanted(typeOf(looks, j.title), j) } : j;
  return whole(check, job, r, personOf(r.text, new Date(since))).pct;
}
/** A title as a tag: "Junior AI engineer". */`]],
  [J + 'limits.mjs']: [['{ now = Date.now, most = 50000 } = {}) {', '{ now = Date.now, most = 50000, per = 60000 } = {}) {      // per: another time than a minute, in milliseconds'], ['* perMinute / 60000)', '* perMinute / per)']],
  [J + 'person.mjs']: [['chosen: u.app_metadata?.job_feed === true }', 'chosen: u.app_metadata?.job_feed === true, applies: u.app_metadata?.apply === true }']],
  [J + 'server.mjs']: [["import { BYTES, gate, read } from './inside.mjs';", "import { BYTES, gate, read } from './inside.mjs';\nimport { linkDoor } from './link_door.mjs';"],
    ['const note = (what) => console.log(JSON.stringify({ t: new Date().toISOString(), what }));', "const note = (what) => console.log(JSON.stringify({ t: new Date().toISOString(), what }));\n// A pasted job link (link_door.mjs) the match with it (score_text.mjs) and a draft for a written question (draft_answer.mjs): only with READ_LINKS=on in service.env, and only for accounts with the mark apply. Everybody else hears \"off\"\nconst LINKED = env.READ_LINKS === 'on', readLink = linkDoor({ on: LINKED, note });"],
    ['    if (!EVERYONE && !me.chosen &&', "    if (['read_link', 'match_posting', 'draft_answer'].includes(body.action)) {\n      if (!LINKED || !me.applies) return say(200, { ok: false, why: 'off' });\n      if (body.action === 'read_link') { const r = await readLink(body.link, id, ip); return say(r.status, r.body, r.wait && { 'Retry-After': String(r.wait) }); }\n      const r = await work({ user: id, token, body }); if (r.code) note('match failed ' + r.code); return say(r.status, r.body);\n    }\n    if (!EVERYONE && !me.chosen &&"]],
  [J + 'worker.mjs']: [["import { search } from './inside.mjs';", "import { search } from './inside.mjs';\nimport { MOST, scoreText } from './score_text.mjs';\nimport { draftFrom } from './draft_answer.mjs';"],
    ["    else if (body?.action === 'forget')", "    else if (body?.action === 'match_posting') r = await scoreText({ posting: globalThis.ATSPosting, body, turn, breathe, person: async () => { const [resumes, who] = await Promise.all([people.resumes(user, token, MOST), call('job_feed_who', { p_user: user }).catch(() => ({}))]); return { resumes, prefs: who.prefs, loaded_at: who.loaded_at }; } });\n    else if (body?.action === 'draft_answer') { const mine = await people.resumes(user, token, MOST), ids = Array.isArray(body.resumes) ? body.resumes.slice(0, MOST) : null, done = await turn(); try { r = { status: 200, body: { ok: true, ...draftFrom(globalThis.ATSPosting.check, body.ask, ids ? ids.map((id) => mine.find((x) => x.id === id)).filter(Boolean) : mine) } }; } finally { done(); } }\n    else if (body?.action === 'forget')"]]
};
if (!at) { console.error('patch_links.mjs <folder of the program> [--check]'); process.exit(2); }
const out = [], wrong = NEW.filter((f) => !existsSync(join(at, f))).map((f) => f + ' is missing');
for (const [file, edits] of Object.entries(EDITS)) {
  let t = ''; try { t = readFileSync(join(at, file), 'utf8'); } catch { wrong.push(file + ' is missing'); continue; }
  const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
  for (const [from, to] of edits) { const n = t.split(from).length - 1; if (n !== 1 || t.includes(to)) { wrong.push(`${file}: "${from.trim().slice(0, 50)}" ${t.includes(to) ? 'is patched already' : 'is there ' + n + ' times'}`); break; } t = t.replace(from, () => to); }
  out.push([file, crlf ? t.replace(/\n/g, '\r\n') : t]);
}
if (wrong.length) { console.error('Nothing was changed.\n' + wrong.join('\n')); process.exit(1); }
if (!look) for (const [file, t] of out) writeFileSync(join(at, file), t);
console.log((look ? 'Fits: ' : 'Patched: ') + out.map(([f]) => f).join(', '));
