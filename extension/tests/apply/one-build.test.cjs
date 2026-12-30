// The build a person gets: the switches, the permissions and their reasons, the notices, size and speed.
//   node one-build.test.cjs        Needs no display. Prints the measured numbers
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawnSync } = require('child_process');
const EXT = path.join(__dirname, '../..'), t = require('./tally.cjs')('the build'), py = process.platform === 'win32' ? 'py' : 'python3';
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'one-build-')), build = (where, args = []) => spawnSync(py, [path.join(where, 'build.py'), '--apply', ...args], { env: { ...process.env, EXT_OUT: out + '/' + path.basename(where) }, encoding: 'utf8' });
const made = build(EXT); t(made.status === 0, 'it builds', made.stderr || made.stdout);
const ROOT = `${out}/${path.basename(EXT)}/unpacked-apply`, read = (name) => fs.readFileSync(path.join(ROOT, name), 'utf8');
const manifest = JSON.parse(read('manifest.json')), switches = JSON.parse(fs.readFileSync(EXT + '/src-apply/switches.json')), on = Object.keys(switches).filter((id) => switches[id].submit).sort();

// ---- switches ----
t(Object.values(switches).every((each) => each.autopilot === false), 'Autopilot is off for every system');
t(fs.readdirSync(ROOT + '/apply/sites').filter((name) => name !== 'index.js').sort().join() === on.map((id) => id + '.js').join(), 'a system that is off is not in the build', on);
t(JSON.stringify(Object.keys(new Function('globalThis', read('apply/switches.js') + 'return globalThis.applySwitches')({})).sort()) === JSON.stringify(on), 'the switches say the same');
// a build with a wrong switch is refused
const copy = out + '/copy'; fs.cpSync(EXT, copy, { recursive: true, filter: (from) => !/[\\/]tests([\\/]|$)/.test(from.slice(EXT.length)) });
const flip = (id, more) => { fs.writeFileSync(copy + '/src-apply/switches.json', JSON.stringify({ ...switches, [id]: { ...switches[id], ...more } })); return build(copy); };
t(flip('workday', { submit: true, autopilot: true }).status !== 0, 'Autopilot can not be switched on where the system\'s own file forbids it');
t(flip('ashby', { submit: false, autopilot: true }).status !== 0, 'nor for a system that is off');
fs.writeFileSync(copy + '/src-apply/switches.json', JSON.stringify(Object.fromEntries(Object.entries(switches).slice(1)))); t(build(copy).status !== 0, 'a system without a switch stops the build');

// ---- permissions ----
const listed = [...fs.readFileSync(EXT + '/PERMISSIONS.md', 'utf8').matchAll(/^\| `([^`]+)` \| (on install|when used) \| (.{20,}) \|$/gm)].map((hit) => ({ name: hit[1], when: hit[2] }));
const install = [...manifest.permissions, ...manifest.host_permissions], later = [...manifest.optional_permissions, ...manifest.optional_host_permissions];
t(listed.filter((each) => each.when === 'on install').map((each) => each.name).sort().join() === [...install].sort().join(), 'PERMISSIONS.md has a reason for everything Chrome asks at install', install);
t(listed.filter((each) => each.when === 'when used').map((each) => each.name).sort().join() === [...later].sort().join(), 'and for everything it asks later. Out of date: run build.py --apply --permissions', later);
t(!install.some((each) => /\*:\/\/|<all_urls>|https:\/\/\*\//.test(each)) && !later.some((each) => /^(\*|https):\/\/\*\/|<all_urls>/.test(each)), 'never every site');
t(manifest.host_permissions.join() === 'https://www.atshack.com/tailor/*' && !manifest.content_scripts.some((each) => each.matches.some((match) => !match.startsWith('https://www.atshack.com/'))), 'no job site is allowed or read before the person says yes');
const callers = fs.readdirSync(ROOT + '/apply').filter((name) => name.endsWith('.js') && /permissions\.request/.test(read('apply/' + name)));
t(callers.sort().join() === 'ask.js,auto.js' && /addEventListener\('click', async \(\) => \{\s*const allowed = await chrome\.permissions\.request\(\{ origins: \[job\.site\.origin\] \}\)/.test(read('apply/ask.js')), 'Chrome is only asked from our own window, on a click, for one address', callers);

// ---- notices ----
const notice = read('apply/THIRD-PARTY.txt');
t(['atsfill', 'Copyright (c) 2026 shbernal', 'Permission is hereby granted', 'Figtree', 'Newsreader'].every((word) => notice.includes(word)) && ['Figtree', 'Newsreader'].every((name) => /SIL OPEN FONT LICENSE/i.test(read(`fonts/${name}-OFL.txt`))), 'the notices are in the extension');
for (const name of fs.readdirSync(EXT + '/src-apply/apply/sites')) if (/atsfill/.test(fs.readFileSync(EXT + '/src-apply/apply/sites/' + name, 'utf8'))) t(notice.includes('`' + name + '`'), `${name} is named in the notices`);

// ---- size ----
const all = []; (function walk(dir) { for (const each of fs.readdirSync(dir, { withFileTypes: true })) { const at = path.join(dir, each.name); if (each.isDirectory()) walk(at); else all.push([path.relative(ROOT, at).replace(/\\/g, '/'), fs.statSync(at).size]); } })(ROOT);
const total = all.reduce((sum, [, size]) => sum + size, 0), kb = (bytes) => Math.round(bytes / 1024);
const { files } = require('./engine.cjs'), page = Object.fromEntries(on.map((id) => [id, files(id, 'panel').reduce((sum, name) => sum + all.find(([each]) => each === 'apply/' + name)[1], 0)])), heavy = Object.entries(page).sort((a, b) => b[1] - a[1])[0];
const zip = path.join(out, 'size.zip'); execFileSync(py, ['-c', 'import sys,os,zipfile\nz=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED)\nfor d,_,f in os.walk(sys.argv[1]):\n  for n in f: z.write(os.path.join(d,n),os.path.relpath(os.path.join(d,n),sys.argv[1]))', ROOT, zip]);
console.log(`size: ${all.length} files, ${kb(total)} KB, zipped ${kb(fs.statSync(zip).size)} KB. Into an application page: at most ${kb(heavy[1])} KB (${heavy[0]})`);
t(total < 1500 * 1024 && heavy[1] < 400 * 1024, 'it stays small', [total, heavy]);

// ---- speed ----
(async () => {
  const { chromium } = require('playwright'), browser = await chromium.launch(), tab = await browser.newPage();
  const load = []; let ask = 0;
  for (let i = 0; i < 7; i++) {
    await tab.goto('about:blank');
    const text = files(heavy[0]).map((name) => read('apply/' + name));
    load.push(await tab.evaluate((list) => { const start = performance.now(); for (const each of list) { const script = document.createElement('script'); script.textContent = each; document.head.append(script); } return performance.now() - start; }, text));
  }
  const questions = JSON.parse(fs.readFileSync(__dirname + '/questions/held.json')).map(({ q, opts }) => [q, opts]);
  ask = await tab.evaluate((list) => { const match = applyAnswers.maker({ facts: { driver: 'yes', age: '21plus', sponsor: 'no', authorized: 'yes' }, company: 'Harbor Co', country: 'US' }); const start = performance.now(); for (const [ask, options] of list) match({ ask, options, kind: 'own', el: {}, section: '' }); return (performance.now() - start) / list.length; }, questions);
  await browser.close();
  load.sort((a, b) => a - b);
  console.log(`speed: our scripts start in ${load[3].toFixed(1)} ms (middle of 7), one question takes ${ask.toFixed(2)} ms`);
  t(load[3] < 150 && ask < 5, 'it is fast', [load, ask]);
  t.end();
})();
