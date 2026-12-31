// Every test of the job application extension, several at a time, one log for each.
//   node all.cjs [part of a name ...] [--jobs=4] [--out=folder] [--list] [--webkit]
// --webkit: the tests that need only a page, in WebKit (see webkit.cjs). Those that load the extension itself run in Chromium only.
// Needs a display server (xvfb-run) and python-xlib for the tests with a real window, like run.sh. Nothing is sent to any real site.
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const args = process.argv.slice(2), flag = (name, or) => args.find((each) => each.startsWith(`--${name}=`))?.split('=')[1] ?? or;
const only = args.filter((each) => !each.startsWith('--')), jobs = +flag('jobs', Math.max(2, os.cpus().length)), out = path.resolve(flag('out', path.join(os.tmpdir(), 'apply-logs')));
const S = 'xvfb-run', suites = [];
const add = (name, file, params = [], more = {}) => { if (fs.existsSync(path.join(__dirname, file))) suites.push({ name, file, params, ...more }); };
// slow ones first, so nothing long is left alone at the end
for (const n of [1, 2, 3, 4]) add(`breaker-worker ${n}`, 'breaker-worker.test.cjs', [], { env: { PART: `${n}/4` }, slow: 9 });
for (const n of [1, 2, 3]) add(`auto ${n}`, 'auto.test.cjs', [], { env: { PART: `${n}/3` }, slow: 8 });
for (const id of ['phenom', 'ukg', 'apploi', 'adp', 'dayforce']) { add(`hourly score ${id}`, 'hourly/score.cjs', [id], { slow: 7 }); }
for (const [id, hard] of [['phenom', 'slow,labels,extra'], ['ukg', 'redraw,revert,extra'], ['apploi', 'slow,redraw,extra'], ['adp', 'slow,extra'], ['dayforce', 'redraw,extra']]) add(`hourly hostile ${id}`, 'hourly/score.cjs', [id, 'first', '--hostile=' + hard], { slow: 5 });
add('hourly gates', 'hourly/gates.test.cjs'); add('hourly flow', 'hourly/flow.test.cjs', [], { screen: true });
for (const n of [1, 2, 3, 4]) add(`workday score ${n}`, 'workday/score.cjs', [`--part=${n}/4`], { slow: 8 });
for (const n of [1, 2, 3, 4]) add(`workday hostile ${n}`, 'workday/score.cjs', [`--part=${n}/4`, '--hostile'], { slow: 8 });
add('workday pages', 'workday/pages.test.cjs'); for (const n of [1, 2, 3, 4]) add(`workday whole ${n}`, 'workday/whole.cjs', [`--part=${n}/4`], { slow: 8 }); for (const fault of ['voluntary', 'first', 'entry', 'choice']) add(`planted mistake workday whole ${fault}`, 'workday/whole.cjs', ['whole', '--who=bettina,lucian,hana', '--break=' + fault], { fails: true }); add('workday flow', 'workday/flow.test.cjs', [], { screen: true });
for (const id of ['careerplug', 'paylocity', 'jazzhr', 'hireology']) { add(`small score ${id}`, 'small-business/score.cjs', [id], { slow: 6 }); add(`small hostile ${id}`, 'small-business/score.cjs', [id, '--hostile'], { slow: 6 }); }
for (const [id, parts] of [['jazzhr', 4], ['ukg', 5], ['adp', 5]]) { for (let n = 1; n <= parts; n++) add(`practice ${id} ${n}`, 'practice/score.cjs', [id, `--part=${n}/${parts}`, '--at=6'], { slow: 8 }); for (const n of [1, 2]) add(`practice ends ${id} ${n}`, 'practice/ends.cjs', [id, `--part=${n}/2`], { slow: 2 }); add(`practice panel ${id}`, 'practice/panel.test.cjs', [id], { screen: true, slow: 2 }); add(`planted mistake practice ${id}`, 'practice/score.cjs', [id, 'short', 'yes-and-no', '--break', '--who=mara'], { fails: true }); }
for (const id of ['paylocity', 'apploi']) for (const n of [1, 2, 3, 4]) add(`systems-a ${id} ${n}`, 'systems-a/score.cjs', [id, `--part=${n}/4`], { slow: 6 });
for (const id of ['paylocity', 'apploi']) add(`planted mistake systems-a ${id}`, 'systems-a/score.cjs', [id, 'short', '--break', '--part=1/4'], { fails: true });
add('small signals', 'small-business/signals.test.cjs');
for (const id of ['ashby', 'smartrecruiters', 'workable', 'bamboohr']) { add(`modern score ${id}`, 'modern/run.cjs', [id], { slow: 6 }); add(`modern hostile ${id}`, 'modern/run.cjs', [id, '--mode=slow,redraw,rewrite,odd,lose', '--who=robin'], { slow: 6 }); }
add('modern guards', 'modern/guards.test.cjs', [], { slow: 4 });
for (const id of ['ashby', 'smartrecruiters', 'workable', 'dayforce']) for (const n of [1, 2]) add(`systems-c ${id} ${n}`, 'systems-c/score.cjs', [id, `--part=${n}/2`, '--at=5'], { slow: 7 });   // whole applications, twenty people
add('systems-c signs', 'systems-c/signs.test.cjs');
add('oracle copy', 'sites/oracle/copy.cjs', ['plain'], { slow: 6 }); add('oracle copy slow', 'sites/oracle/copy.cjs', ['slow'], { slow: 6 }); add('oracle signs', 'sites/oracle/signs.cjs');
for (const id of ['taleo', 'paycor', 'icims', 'successfactors']) { add(`second score ${id}`, 'second-row/score.cjs', [id], { slow: 7 }); add(`second hostile ${id}`, 'second-row/score.cjs', [id, '--hostile=twist', '--person=robin'], { slow: 5 }); }
for (const id of ['taleo', 'paycor', 'icims', 'successfactors', 'adpmyjobs']) add(`second flow ${id}`, 'second-row/flow.test.cjs', [id], { slow: 4 });
add('second pages', 'second-row/pages.test.cjs', [], { slow: 3 });
add('score greenhouse', 'score.cjs', ['greenhouse'], { slow: 4 }); add('score lever', 'score.cjs', ['lever'], { slow: 4 });
add('look-alikes', 'proof.test.cjs'); add('breaker', 'breaker.test.cjs', [], { slow: 5 }); add('fields nobody can see', 'hidden-fields.test.cjs', [], { slow: 5 }); add('flow', 'flow.test.cjs', [], { screen: true, slow: 3 });
// mistakes put in on purpose: each of these has to fail, or its score proves nothing
for (const id of ['ashby', 'smartrecruiters', 'workable', 'bamboohr']) add(`planted mistake ${id}`, 'modern/run.cjs', [id, 'first', '--break', '--who=robin'], { fails: true });
add('planted mistake systems-c', 'systems-c/score.cjs', ['ashby', 'short', '--who=abel,rosa', '--break'], { fails: true });
for (const [id, fault] of [['taleo', 'order'], ['paycor', 'part'], ['icims', 'gate'], ['icims', 'proof'], ['successfactors', 'send']]) add(`planted mistake ${id} ${fault}`, 'second-row/score.cjs', [id, '--fault=' + fault], { fails: true, slow: 3 });
for (const fault of ['index', 'first', 'pill', 'entry', 'own']) add(`planted mistake workday ${fault}`, 'workday/score.cjs', ['--break=' + fault, `--part=${fault === 'pill' ? 2 : 1}/2`], { fails: true, slow: 3 });
add('near misses', 'near-misses.test.cjs', [], { slow: 3 }); add('questions rules', 'questions/rules.test.cjs'); add('questions score', 'questions/score.cjs');
for (const file of fs.readdirSync(__dirname).filter((each) => /^one-.*\.test\.cjs$/.test(each))) add(file.replace(/\.test\.cjs$/, ''), file, [], { screen: true });
for (const n of [1, 2, 3, 4]) add(`unseen ${n}`, 'unseen/score-unseen.cjs', ['--part', `${n}/4`, '--out', path.join(out, `unseen-${n}.json`)], { slow: 9 });
add('unseen opened', 'unseen/score-unseen.cjs', ['--set', 'opened.json', '--out', path.join(out, 'unseen-opened.json')], { slow: 3 });
add('line up', 'lineup.test.cjs', [], { screen: true, slow: 5 }); add('line up tabs', 'lineup-tabs.cjs', [], { screen: true, slow: 2 });
for (const n of [1, 2]) add(`unseen2 ${n}`, 'unseen2/score-unseen2.cjs', ['--part', `${n}/2`, '--out', path.join(out, `unseen2-${n}.json`)], { slow: 8 });
for (const n of [1, 2, 3]) add(`reader boards ${n}`, '../boards.test.cjs', [], { env: { PART: `${n}/3` }, slow: 3 });
add('reader button', '../button.test.cjs', [], { screen: true }); add('reader handoff', '../handoff.test.cjs'); add('reader resume', '../resume.test.cjs'); add('reader trim', '../trim.test.mjs');

const WEBKIT = args.includes('--webkit'), PAGES = /^(?:(?:hourly|small|modern|second|workday) (?:score|hostile|gates|signals|guards|pages)|oracle|score |look-alikes|breaker$|planted|unseen|one-build)/;
const work = suites.filter((each) => !WEBKIT || PAGES.test(each.name)).filter((each) => !only.length || only.some((word) => each.name.includes(word))).sort((a, b) => (b.slow || 1) - (a.slow || 1));
if (args.includes('--list')) { console.log(work.map((each) => each.name).join('\n')); process.exit(); }
fs.mkdirSync(out, { recursive: true });
const py = process.platform === 'win32' ? 'py' : 'python3', build = path.join(__dirname, '../../build.py');
for (const more of [['--quiet'], ['--apply'], ['--apply', '--tests']]) execFileSync(py, [build, ...more], { stdio: ['ignore', 'ignore', 'inherit'] });   // once, so that no two tests build at the same moment
const began = Date.now(), rows = [];
const one = (each) => new Promise((done) => {
  const file = path.join(__dirname, each.file), start = Date.now(), log = path.join(out, each.name.replace(/\W+/g, '-') + '.log');
  const [bin, params] = WEBKIT ? [S, ['-a', process.execPath, '-r', path.join(__dirname, 'webkit.cjs'), file, ...each.params]] : each.screen ? [S, ['-a', '-s', '-screen 0 1280x900x24', process.execPath, file, ...each.params]] : [process.execPath, [file, ...each.params]];
  const child = spawn(bin, params, { env: { ...process.env, ...each.env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true }), text = [];
  child.stdout.on('data', (part) => text.push(part)); child.stderr.on('data', (part) => text.push(part));
  const late = setTimeout(() => { text.push(Buffer.from('\nSTOPPED: over the time limit\n')); try { process.kill(-child.pid, 'SIGKILL'); } catch (_) { /* gone already */ } }, 15 * 60000);
  child.on('close', (code) => { clearTimeout(late); const noticed = /WRONG|wrong|problems/.test(Buffer.concat(text)) && !/was not placed|not placed|ReferenceError|SyntaxError/.test(Buffer.concat(text)); if (each.fails) code = code === 1 && noticed ? 0 : 1; fs.writeFileSync(log, Buffer.concat(text)); rows.push({ test: each.name, ok: code === 0, seconds: Math.round((Date.now() - start) / 1000) }); console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${each.name} (${rows.at(-1).seconds} s)`); done(); });
});
(async () => {
  await Promise.all(Array.from({ length: jobs }, async () => { while (work.length) await one(work.shift()); }));
  const bad = rows.filter((each) => !each.ok);
  console.log(`\n${rows.length - bad.length} of ${rows.length} test files passed in ${Math.round((Date.now() - began) / 1000)} s. Logs: ${out}`);
  if (bad.length) console.log('FAILED: ' + bad.map((each) => each.test).join(', '));
  process.exit(bad.length ? 1 : 0);
})();
