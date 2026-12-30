// The changes to fill.js and person.js that these systems need, as exact replacements. Applied in memory for the tests, never written to src-apply.
// A piece that is not found exactly once stops the test: then the engine has moved on and this list needs another look.
const swap = (code, pairs) => pairs.reduce((now, [from, to]) => { if (now.split(from).length !== 2) throw new Error('engine changed, not found once: ' + from.slice(0, 90)); return now.replace(from, () => to); }, code);

exports.fill = (code) => swap(code, [
  // 1. home-made controls that are not an input, select or textarea (list buttons, schedules, web components): seen, listed and handed to the system's own fill()
  [`for (const el of form.querySelectorAll(HEADING + ',input,select,textarea')) {\n      if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {`,
   `const own = (el) => !!site.controls && el.matches(site.controls);\n    for (const el of form.querySelectorAll(HEADING + ',input,select,textarea' + (site.controls ? ',' + site.controls : ''))) {\n      if (site.skip?.(el)) continue;\n      if (!own(el) && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {`],
  [`if (/^(hidden|submit|button|image|reset|search|password)$/.test(type)`, `if (!own(el) && /^(hidden|submit|button|image|reset|search|password)$/.test(type)`],
  [`items.push({ el, kind: type === 'file' ? 'file'`, `items.push({ el, kind: own(el) ? 'own' : type === 'file' ? 'file'`],
  [`item.required = item.el.required`, `item.required = site.required?.(item) ?? (item.el.required`],
  [`!!item.el.parentElement?.closest('.required-field');`, `!!item.el.parentElement?.closest('.required-field'));`],
  // 2. a button or link that only opens a list or a calendar, or is one of its choices, and that the system names as such
  [`if (!area || el.closest('button,a,input[type="submit"]')) return false;`,
   `const opens = site.openers && el.closest(site.openers);\n    if (opens?.matches('button[type="button"],a') && (opens.matches('[aria-haspopup="listbox"],[role="option"]') || opens.closest('[role="listbox"],.react-datepicker'))) { for (const kind of ['mousedown', 'mouseup', 'click']) opens.dispatchEvent(new MouseEvent(kind, { bubbles: true, cancelable: true, button: 0, view: window })); return true; }\n    if (!area || el.closest('button,a,input[type="submit"]')) return false;`],
  // 3. more.js answers first
  [`const want = what.key && item.kind !== 'file' ? valueOf(what.key, what.number || 0, me, item) : null;\n        const now = valueNow(item);`,
   `const extra = item.kind === 'file' ? null : applyMore.want(item, what, { me, saved, site });\n        let want = extra !== undefined ? extra : what.key ? valueOf(what.key, what.number || 0, me, item) : null;\n        let now = valueNow(item);\n        const undo = async () => { if (!want?.clear || theirs.has(item.el) || !valueNow(item) || !want.clear(valueNow(item))) return; if (want.off) await site.fill?.(item, want, '', tools); else if (/^(text|long)$/.test(item.kind)) put(item.el, ''); };   // what the page wrote and is known to be wrong goes\n        if (want && !want.test) { await undo(); now = valueNow(item); want = null; }`],
  [`if (good) { plan.push({ item, want, key: what.key }); continue; }`, `if (good) { plan.push({ item, want, key: what.key || '' }); continue; }`],
  [`if (item.kind !== 'pick' && item.kind !== 'select' && !theirs`, `if (!/^(pick|select|own|choice)$/.test(item.kind) && !theirs`],
  [`          if (!/^(pick|select|own|choice)$/`, `          await undo();\n          if (!/^(pick|select|own|choice)$/`],
  [`const key = el.name || ask || el.id;`, `const key = el.name || site.group?.(el) || ask || el.id;`],
  // 4. the page may draw fields again, or show new ones after an answer: go on until every field on it was looked at. recheck() is for just before "Next"
  [`async function run({ form, me, resume, letter }) {`,
   `async function run(input) {\n    let report, files = [], { form } = input;\n    for (let round = 0; round < 5; round++) {\n      report = await pass({ ...input, form, ...(round ? { resume: null, letter: null } : {}) });\n      if (!round) files = report.filled.filter((each) => /File$/.test(each.key));\n      await wait(300);\n      form = formOf() || form;\n      const known = new Set([...report.filled, ...report.left].map((each) => each.el));\n      if (!collect(form).some((item) => item.kind !== 'file' && !known.has(item.el))) break;\n    }\n    report.filled = [...files, ...report.filled.filter((each) => !/File$/.test(each.key))];\n    report.left = report.left.filter((each) => !(each.item?.kind === 'file' && files.some((file) => file.key === decide(each.item).key)));\n    report.recheck = async () => { const again = await run({ ...input, form: formOf() || form, resume: null, letter: null }); again.filled.unshift(...files); again.left = again.left.filter((each) => !(each.item?.kind === 'file' && files.length)); return again; };\n    return report;\n  }\n  async function pass({ form, me, resume, letter, saved = {} }) {`]
]);
exports.person = (code) => swap(code, [   // keep the place and the lines under each job
  [`out.push({ head: clean(head[1]), org: rest[0] || '', place: rest[1] || '', when });`,
   `const under = []; for (let n = i + 1; n < lines.length && !/^\\*\\*/.test(lines[n]); n++) if (/^[*\\u2022-] /.test(lines[n])) under.push(clean(lines[n].slice(2)));\n      out.push({ head: clean(head[1]), org: rest[0] || '', place: rest[1] || '', when, duties: under.join('\\n') });`],
  [`({ title: job.head, company: job.org, ...dates(job.when) })`, `({ title: job.head, company: job.org, place: job.place, duties: job.duties, ...dates(job.when) })`]
]);
