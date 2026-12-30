// The changes to the shared engine that these systems need, as exact replacements. Nothing in src-apply is changed on this branch: the tests apply them to a copy.
//   node engine.cjs FOLDER      writes a changed copy of extension/src-apply/apply there, to look at or to take over
// Every hook is optional: a system without it runs as before (score.cjs greenhouse and lever are run with these changes too).
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, '../../../src-apply/apply');
const swap = (file, code, pairs) => pairs.reduce((now, [from, to]) => { if (now.split(from).length !== 2) throw new Error(`${file} has moved on, not found once: ${from.slice(0, 90)}`); return now.replace(from, () => to); }, code);
const CHANGES = {
  'fill.js': [
    // 1. what a system can say about its controls: home-made ones, ones to skip, its own headings, required marks and the words of a choice
    [`for (const el of form.querySelectorAll(HEADING + ',input,select,textarea')) {\n      if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {`,
     `const own = (el) => !!site.controls && el.matches(site.controls);\n    for (const el of form.querySelectorAll([HEADING, 'input,select,textarea', site.heading, site.controls].filter(Boolean).join())) {\n      if (site.skip?.(el)) continue;\n      if (!own(el) && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {`],
    [`if (/^(hidden|submit|button|image|reset|search|password)$/.test(type)`, `if (!own(el) && /^(hidden|submit|button|image|reset|search|password)$/.test(type)`],
    [`kind: type === 'file' ? 'file' : isPick(el)`, `kind: own(el) ? 'own' : type === 'file' ? 'file' : isPick(el)`],
    [`item.required = item.el.required ||`, `item.required = !!site.required?.(item) || item.el.required ||`],
    [`const choiceText = (el) => oneLine(`, `const choiceText = (el) => oneLine(site.choice?.(el) || `],
    [`const key = el.name || ask || el.id;`, `const key = el.name || site.group?.(el) || ask || el.id;`],
    // 2. repeated entries: which job or school belongs in this row
    [`    if (never) return { never: never[0] };\n`, `    if (never) return { never: never[0] };\n    const spot = site.row?.(item);\n    if (spot) return spot.part ? { key: 'row', spot } : {};\n`],
    [`  function valueOf(key, number, me, item) {`, `  const list = (kind, me) => kind === 'job' ? me.jobs : me.schools;
  const NAMES = { job: ['company', 'title'], school: ['school'] };
  // A row the page filled keeps its job, when exactly one fits. Empty rows get the ones left, in order. A row we do not know: then no empty row is safe, it could be the same job twice
  function plan(items, me) {
    const given = {};
    for (const kind of ['job', 'school']) {
      const rows = {}, spots = items.map((item) => [item, site.row?.(item)]).filter(([, spot]) => spot?.list === kind);
      for (const [item, { at, part }] of spots) { rows[at] ||= {}; if (NAMES[kind].includes(part) && valueNow(item)) rows[at][part] = valueNow(item); }
      const order = Object.keys(rows).map(Number).sort((a, b) => a - b), left = list(kind, me).map((_, i) => i), mine = given[kind] = {};
      let strange = false;
      for (const at of order) {
        const now = Object.entries(rows[at]);
        if (!now.length) continue;
        const fits = left.filter((i) => now.every(([part, value]) => same(value, list(kind, me)[i][part])));
        if (fits.length === 1) { mine[at] = fits[0]; left.splice(left.indexOf(fits[0]), 1); } else strange = true;
      }
      if (!strange) for (const at of order) if (!(at in mine) && left.length) mine[at] = left.shift();
      given[kind + 'Left'] = strange ? 0 : left.length;
    }
    return given;
  }
  const monthOf = (when) => when?.month ? { text: MONTHS[when.month - 1], test: (option) => norm(option) === MONTHS[when.month - 1] || norm(option) === MONTHS[when.month - 1].slice(0, 3) } : null;
  // a box that wants a day gets nothing: a resume does not say the day
  const dateOf = (when, el) => !when?.month ? null : el.type === 'month' ? text(\`\${when.year}-\${String(when.month).padStart(2, '0')}\`) : /^mm ?\\/ ?yyyy$/i.test(el.placeholder || '') ? text(\`\${String(when.month).padStart(2, '0')}/\${when.year}\`) : null;
  function entry({ list: kind, at, part }, me, item) {
    const one = list(kind, me)[me.rows?.[kind]?.[at]];
    if (!one) return null;
    switch (part) {
      case 'company': case 'title': case 'school': case 'field': return text(one[part]);
      case 'degree': return one.kind && item.kind !== 'text' ? { ...degreeOf(one.kind), text: '', also: one.kind === 'mba' ? (option) => DEGREES.master.test(norm(option)) : null } : null;
      case 'current': return one.current ? { text: 'Yes', test: (now) => !!now } : null;
      case 'start': return dateOf(one.start, item.el);
      case 'end': return one.current ? null : dateOf(one.end, item.el);
      case 'startMonth': return monthOf(one.start);
      case 'startYear': return text(one.start?.year);
      case 'endMonth': return one.current ? null : monthOf(one.end);
      case 'endYear': return one.current ? null : text(one.end?.year);
    }
    return null;
  }
  function valueOf(key, number, me, item) {
    if (key === 'row') return entry(number, me, item);`],
    [`valueOf(what.key, what.number || 0, me, item)`, `valueOf(what.key, what.spot || what.number || 0, me, item)`],
    [`    if (key === 'row') return entry(number, me, item);`, `    if (key === 'row') return entry(number, me, item);`],
    // a list can hold the full name of a state where we know both
    [`{ text: me.state, test: (option) => same(option, me.state)`, `{ text: me.state, name: me.stateName, test: (option) => same(option, me.state)`],
    // 3. a button that only opens a list, adds a file or an empty entry, and that the system names. Never one that sends, saves or goes on
    [`  function mark(el) {`, `  const SENDS = /submit|\\bsend\\b|\\bapply\\b|save|next|continue|finish|sign|delete|remove|accept|agree|withdraw/i;
  function open(el) {
    if (!site.openers || !el?.matches?.(site.openers) || el.type === 'submit' || el.getAttribute('aria-disabled') === 'true' || el.disabled || el === site.next?.(site.form?.()) || el === site.submit?.(site.form?.())) return false;
    if (el.tagName === 'A' && /^(https?:|\\/|\\?)/i.test(el.getAttribute('href') || '')) return false;
    if (!el.closest('[role="option"]') && SENDS.test(oneLine(el.innerText || el.value || el.getAttribute('aria-label')).slice(0, 60)) && !/^(select|open)\\b/i.test(oneLine(el.innerText)) && !(el.getAttribute('aria-haspopup') || el.matches('[role="combobox"],[id$="_selectButton"]'))) return false;
    for (const type of ['mousedown', 'mouseup', 'click']) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, view: window }));
    return true;
  }
  function mark(el) {`],
    [`const tools = { until, wait, press,`, `const tools = { open, attach, until, wait, press,`],
    // 4. what the person types is theirs, also in a page inside a frame
    [`  for (const type of ['input', 'change']) document.addEventListener(type, (event) => { if (event.isTrusted && event.target?.nodeType === 1) theirs.add(event.target); }, true);`,
     `  const watched = new WeakSet();
  const watch = (page) => { if (!page || watched.has(page)) return; watched.add(page); for (const type of ['input', 'change']) page.addEventListener(type, (event) => { if (event.isTrusted && event.target?.nodeType === 1) { theirs.add(event.target); theirs.add(page); } }, true); };
  watch(document);`],
    // a file can make the page read it and write over what the person typed: theirs goes back. Where it loads the page again, no file once they began to type
    [`        const [slot] = slots;\n`, `        const [slot] = slots;\n        if (site.reloads && theirs.has(slot.el.ownerDocument)) continue;\n        const typed = items.filter((item) => theirs.has(item.el) && /^(text|long|select)$/.test(item.kind)).map((item) => [item.el, item.el.value]);\n`],
    [`        await site.afterAttach?.(area, tools);\n`, `        await site.afterAttach?.(area, tools);\n        for (const [el, value] of typed) if (el.isConnected && el.value !== value) put(el, value);\n        if (!form.isConnected || !form.ownerDocument.defaultView || form.ownerDocument !== (site.page?.() || document)) { form = formOf() || form; items = collect(form); }   // a new page: the next file belongs there\n`],
    // 5. before: open closed parts. Files in a window of their own. After a file the page may be a new one. Empty entries for jobs that have no row yet
    [`      let items = collect(form);\n`, `      await site.prepare?.(form, tools);\n      const own = await site.files?.({ resume, letter }, tools);\n      if (own) { report.filled.push(...own.filled); report.left.push(...own.left); form = formOf() || form; }\n      let items = collect(form);\n`],
    [`      const done = new Set(report.filled.map((each) => each.key));\n      items = collect(form);\n`, `      const done = new Set(report.filled.map((each) => each.key));
      if (!form.isConnected || !form.ownerDocument.defaultView || form.ownerDocument !== (site.page?.() || document)) form = formOf() || form;
      items = collect(form);
      me = { ...me, rows: site.row ? plan(items, me) : null };
      for (const kind of ['job', 'school']) for (let more = me.rows?.[kind + 'Left'] || 0; more > 0; more--) {
        const before = collect(form).length, button = site.add?.(kind);
        if (!button || !open(button) || !(await until(() => collect(form).length > before, 3000))) break;
        items = collect(form); me.rows = plan(items, me);
      }\n`],
    [`      const plan = [];\n`, `      const sure = [];\n`],
    [`if (good) { plan.push({ item, want, key: what.key }); continue; }`, `if (good) { sure.push({ item, want, key: what.key }); continue; }`],
    [`} else if (want && now) { plan.push({ item, want, key: what.key }); continue; }`, `} else if (want && now) { sure.push({ item, want, key: what.key }); continue; }`],
    [`for (const { item, want, key } of plan) {\n        if (item.el.isConnected`, `for (const { item, want, key } of sure) {\n        if (!item.el.isConnected) item.el = site.find?.(item) || item.el;   // drawn again\n        if (item.el.isConnected`],
    [`item.all.filter((el) => el.checked)`, `(item.el.isConnected ? item.all : [item.el]).filter((el) => el.checked)`],
    [`report.filled.push({ key, label: item.label, value: valueNow(item), el: item.el });`, `report.filled.push({ key, label: item.label, value: valueNow(item), el: item.el, item, holds: () => { if (!item.el.isConnected) item.el = site.find?.(item) || item.el; return theirs.has(item.el) || !item.el.isConnected || check(item, want, key); } });`],
    [`    } finally {\n      window.removeEventListener('submit', stop, true);`, `      for (const each of report.left) if (each.item && !each.el.isConnected) each.el = each.item.el = site.find?.(each.item) || each.el;   // the list has to lead to what is on the page now\n    } finally {\n      window.removeEventListener('submit', stop, true);`],
    // 6. a system that is only recognised, and the last look before a page is left
    [`  const formOf = () => site.form?.() ||`, `  // what no longer holds the value we put in. For the panel, every second, and for just before "Next"
  const still = (report) => { const gone = report.filled.filter((each) => each.holds && !each.holds()); for (const each of gone) { report.filled.splice(report.filled.indexOf(each), 1); report.left.push({ label: each.label, why: '', open: false, required: each.item.required, el: each.item.el, item: each.item, byPage: !!valueNow(each.item) }); } return gone; };
  const formOf = () => { if (site.off?.()) return null; watch(site.page?.()); return anyForm(); };
  const anyForm = () => site.form?.() ||`],
    [`return { run, collect,`, `return { run, still, oneLine, collect,`]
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
  'panel.js': [
    [`  if (!job.here) return host.remove();\n`, `  if (!job.here) return host.remove();\n  if (applyFill.site.off?.()) return show('Apply on this page yourself', make('p', { textContent: 'We cannot fill in this page. On some of these pages the first Apply already sends. Then mark the job as Applied in your job list.' }));\n`],
    [`    tick();\n    const now = site.step?.() || '';\n    if (!now || now === at || !(form = applyFill.formOf())) return;\n    at = now;\n    await new Promise((done) => setTimeout(done, 700));\n    await fill();`,
     `    if (busy) return;\n    if (arrived()) { busy = true; await say('apply.pressed'); return askSent(); }\n    tick();\n    if (report && applyFill.still(report).length) list();   // the page changed what we put in\n    const now = site.step?.() || '';\n    if (!now || now === at || !(form = applyFill.formOf())) return;\n    at = now; busy = true;\n    try { await new Promise((done) => setTimeout(done, 700)); await fill(); } finally { busy = false; }`],
    [`  let at = site.step?.() || '';`, `  let at = site.step?.() || '', busy = false;`],
    // these systems send with a button that is no submit button. When the company's own receipt shows, ask. It is still the person who says yes
    [`  let form = null;\n`, `  let form = null;\n  const arrived = () => (site.inside || site.page) && !!site.received?.(applyFill.oneLine((site.page?.() || document).body?.innerText));\n`],
    [`    const block = site.stop?.();   // the person's own account`, `    if (arrived()) { await say('apply.pressed'); return askSent(); }\n    const block = site.stop?.();   // the person's own account`]
  ]
};
const read = (file) => { const code = fs.readFileSync(path.join(SRC, file), 'utf8').replace(/\r\n/g, '\n'); return CHANGES[file] ? swap(file, code, CHANGES[file]) : code; };
const plain = (file) => fs.readFileSync(path.join(SRC, file), 'utf8');
module.exports = { read, plain, files: Object.keys(CHANGES) };
if (require.main === module) { const to = process.argv[2]; fs.mkdirSync(to, { recursive: true }); for (const file of module.exports.files) fs.writeFileSync(path.join(to, file), read(file)); console.log('written:', module.exports.files.join(', ')); }
