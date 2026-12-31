// lane6_lines.mjs (12-31): the lines lane 6 needs in account.html, exactly as they have to stand there. Only lane 1 edits that file: `node scripts/lane6_lines.mjs --write` puts them in, once.
// Until then scripts/dashboard_world.mjs serves the page with them, so previews and tests show what the joined page will show. A line that is already there is left alone.
//   node scripts/lane6_lines.mjs            says which are missing       exit 1 when one fits nowhere any more
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const SET = '^(answers|search|settings|api|privacy)$';
export const LINES = [
  ['My answers, Job search and Privacy are parts of Settings: the first paint', "d.setAttribute('data-tab', api ? 'settings' : /^(resumes|plan|settings)$/.test(h) ? h :", `d.setAttribute('data-tab', api || /${SET}/.test(h) ? 'settings' : /^(resumes|plan)$/.test(h) ? h :`],
  ['... the first paint, #answers is no longer Jobs', "feed && (!h || /^(feed(\\/|$)|answers$)/.test(h)) ? 'feed' : 'jobs');", "feed && (!h || /^feed(\\/|$)/.test(h)) ? 'feed' : 'jobs');"],
  ['... the tab script', "h === 'api' ? 'settings' : /^(resumes|plan|settings)$/.test(h) ? h : root.hasAttribute('data-feed') && (!h || /^(feed(\\/|$)|answers$)/.test(h)) ? 'feed' : 'jobs'; }", `/${SET}/.test(h) ? 'settings' : /^(resumes|plan)$/.test(h) ? h : root.hasAttribute('data-feed') && (!h || /^feed(\\/|$)/.test(h)) ? 'feed' : 'jobs'; }`],
  ['... a new part starts at the top, like every page', "var job = /^#((jobs?|feed|edit|apply|autopilot\\/do)\\/|answers$)/.test(location.hash), back = /#((jobs|edit|apply|autopilot\\/do)\\/|answers$)/.test(e.oldURL)", "var job = /^#(jobs?|feed|edit|apply|autopilot\\/do)\\//.test(location.hash), back = /#(jobs|edit|apply|autopilot\\/do)\\//.test(e.oldURL)"],
  ['the numbers of "So far" on Plan and billing', "left: function(n) { proLeft = n; }, drawn:", "left: function(n) { proLeft = n; }, jobs: function() { return jobStore && !jobStore.failed ? jobStore.jobs() : null; }, drawn:"],
  ['the saved search, for the rows of the part Job search', "searchNow = r.prefs || {}; say.textContent", "searchNow = r.prefs || {}; document.dispatchEvent(new CustomEvent('atshack:search', { detail: searchNow })); say.textContent"],
  ['the words on its button', "searchNow.title ? 'Change my search' : 'Start my search'", "searchNow.title ? 'Change search' : 'Start my search'"],
  ['the texts of all saved resumes in one question, for "From your resume" in My answers', "window.ATSApplySetup = { open: async function(x) {", "window.ATSApplySetup = { resumes: async function() { await readTexts(store.rows.map(function(r) { return r.id; })); return store.rows.map(function(r) { return { name: resumeName(r).main, at: r.created_at, text: words[r.id] || '' }; }); }, open: async function(x) {"]
];
export const lines = (html) => LINES.reduce((t, [, was, is]) => (t.includes(is) ? t : t.replace(was, () => is)), html);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = fileURLToPath(new URL('../account.html', import.meta.url)), t = readFileSync(f, 'utf8'); let lost = 0;
  for (const [what, was, is] of LINES) { const s = t.includes(is) ? 'there' : t.includes(was) ? 'missing' : (lost++, 'FITS NOWHERE'); console.log(s + ': ' + what); }
  if (process.argv.includes('--write')) writeFileSync(f, lines(t)); process.exit(lost ? 1 : 0);
}
