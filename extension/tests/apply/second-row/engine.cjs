// Four small changes these systems ask the owner of the engine for, as exact replacements in fill.js, worker.js, proof.js and panel.js.
// Nothing shared is changed on this branch: the tests apply them to a copy.   node engine.cjs FOLDER   writes the changed files there.
// Why: Taleo and SuccessFactors go on to an address that no longer names the job, and iCIMS works inside a frame. Other systems run as before.
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '../../../src-apply/apply');
const swap = (file, code, pairs) => pairs.reduce((now, [from, to]) => { if (now.split(from).length !== 2) throw new Error(`${file} has moved on, not found once: ${from.slice(0, 90)}`); return now.replace(from, () => to); }, code);
const CHANGES = {
  'fill.js': [   // the last look puts the country back, and the page then draws the state anew: find that one again too, or nobody hears that it is empty
    [`    if (wrong.length) await wait(500);\n`, `    if (wrong.length) await wait(500);
    for (const each of plan) if (wrong.length && !each.item.el.isConnected) {
      const hits = collect(formOf() || form).filter((item) => nameOf(item) === nameOf(each.item));
      if (hits.length === 1) each.item = hits[0];
      if (hits.length === 1 && !holds(each) && !theirs.has(each.item.el)) { await fillOne(each.item, each.want, each.key, me).catch(() => false); await wait(300); }
    }\n`]
  ],
  'proof.js': [
    [`  function words() {`, `  function words(page = document) {`],
    [`    if (document.body) walk(document.body);`, `    if (page?.body) walk(page.body);`],
    [`    if (location.origin !== made.origin || !(location.pathname + '/').startsWith(base + '/')) return '';`, `    const url = new URL(location.href), page = site.page?.() || document, other = site.key?.(url), mine = site.key?.(made);\n    if (location.origin !== made.origin || other && mine && other !== mine || !(location.pathname + '/').startsWith(base + '/') && !(site.inside && (site.inside(url) || other && other === mine))) return '';`],
    [`    const text = words();\n`, `    const text = words(page);\n`],
    [`    if ([...document.querySelectorAll('button,`, `    if ([...page.querySelectorAll('button,`],
    [`    if (document.querySelector('input[type="file"]`, `    if (page.querySelector('input[type="file"]`]
  ],
  'worker.js': [   // an address that no longer names the job still belongs to it, as long as this tab never showed another job
    [`    const here = siteOf(sender.url)?.key === entry.site.key;\n`, `    const at = siteOf(sender.url), same = at?.key === entry.site.key;\n    if (at && !same !== !!entry.lost) await change(sender.tab.id, { lost: !same });\n    const here = same || !at && !entry.lost && !!SITES.find((each) => each.id === entry.site.id)?.inside?.(new URL(sender.url));\n`]
  ],
  'panel.js': [   // a page we only know: say so, instead of waiting for a form for ever
    [`posting: 'Press Apply on this page' };`, `posting: 'Press Apply on this page', byhand: 'Fill in this page yourself' };`]
  ]
};
const read = (file) => { const code = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r\n/g, '\n'); return CHANGES[file] ? swap(file, code, CHANGES[file]) : code; };
const plain = (file) => fs.readFileSync(path.join(SRC, file), 'utf8');
module.exports = { read, plain, files: Object.keys(CHANGES) };
if (require.main === module) { const to = process.argv[2]; fs.mkdirSync(to, { recursive: true }); for (const file of module.exports.files) fs.writeFileSync(path.join(to, file), read(file)); console.log('written:', module.exports.files.join(', ')); }
