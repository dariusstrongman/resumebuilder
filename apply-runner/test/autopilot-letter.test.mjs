import { report, sleep, until } from './kit.mjs';
import { ANN, BEN, N, practice, rows } from './autopilot-world.mjs';
import { formLook } from '../src/form-look.mjs';

// The look at the form and the letter, in a real browser on the repo's own copy of Greenhouse's form: door, line, runner, everything but the companies, the search and the maker.
//   sh test/no-way-out.sh node test/autopilot-letter.test.mjs [parts of names, with commas]
const only = process.argv[2]?.split(','), t = report('autopilot letter ' + (only || '')), pages = (w, i) => w.company.log.filter(({ path }) => path.endsWith('/jobs/' + N(i))).length;
const look = (w, i, more = {}) => formLook(w.runner)({ id: '99999999-9999-4999-8999-99999999' + String(1000 + i), person: ANN, url: rows([i])[0].url, ...more });
const POPS = '<script>document.addEventListener("DOMContentLoaded", () => { const f = document.createElement("form"); f.method = "post"; f.action = location.pathname + "/submit"; f.target = "x"; document.body.append(f); f.submit(); f.remove(); });</script>';
const quiet = (options) => practice({ slots: 1, every: 100000, ...options });   // nothing goes by itself: only what the test asks for
const cases = {
  async 'sent'() {   // from the search to what the company received
    const w = await practice({ slots: 2 }); try {
      w.jobs(rows([90, 91, 92])); await w.begin(ANN); const log = await w.ended(ANN, (now) => now.sent.length === 3, 100000), [file] = w.received(90), [typed] = w.received(91), [none] = w.received(92);
      t.ok(log?.sent.length === 3 && [90, 91, 92].every((i) => w.got(i) === 1 && /\.pdf/.test(w.received(i)[0].resume)), 'three jobs, three sent', [log?.sent.length, w.errors.slice(0, 2)]);
      t.ok(/Cover Letter\.pdf/.test(file?.cover_letter) && w.received(90).length === 1, 'a place for a file: the letter arrived there, next to the resume', [file?.cover_letter, file?.resume]);
      t.ok(typed?.question_letter === 'Dear hiring team, I would like to work as Dispatch Coordinator at Harbor Co 91.', 'a field to type in: the letter for this very job stands there', typed?.question_letter);
      t.ok(none && !JSON.stringify(none).match(/hiring team|Cover Letter/), 'no place: nothing about a letter arrived', none); const asked = Object.fromEntries([...w.maker.orders.values()].map(({ job, letter }) => [job.id - N(0), letter?.as || ''])); t.ok(JSON.stringify(asked) === '{"90":"file","91":"text","92":""}', 'and the maker was asked for exactly that, once for each job', asked);
      const copies = await Promise.all(log.sent.map(({ id }) => w.call(ANN, 'GET', `jobs/${id}/copy`))); t.ok(copies.every((copy) => JSON.stringify(copy).includes('Harbor Co')), 'the record has the copy of each'); t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 2));
    } finally { await w.shut(); }
  },
  async 'look'() {   // what the look itself does and does not do
    const w = await quiet(); try {
      const got = []; for (const i of [90, 91, 92]) got.push(await look(w, i)); t.ok(got.map(({ ok, letter }) => ok && letter).join() === 'file,text,', 'a file, a field, none', got); t.ok(w.company.log.every(({ method }) => method === 'GET') && !w.company.uploads.length && !w.all().length && got[1].ask.startsWith('Cover Letter'), 'only pages were read: nothing was posted, nothing uploaded');
      t.ok(!w.runner.looking.size && !w.runner.sessions.size, 'and its page is closed');
      w.company.plan[N(1)] = { ...w.company.plan[N(1)], tail: '<script>fetch(location.pathname + "/submit", { method: "POST", body: "[]" }).catch(() => {}); navigator.sendBeacon(location.pathname + "/submit", "[]");</script>' + POPS };
      const eager = await look(w, 1); await sleep(500); t.ok(eager.ok && !w.got(1) && !w.company.log.some(({ method }) => method === 'POST'), 'a page that posts by itself: nothing of it leaves', [eager, w.got(1)]);
    } finally { await w.shut(); }
  },
  async 'no'() {
    const w = await quiet(); try {
      t.ok((await look(w, 9)).why === 'closed', 'a closed job'); w.company.plan[N(2)] = { ...w.company.plan[N(2)], tail: '<script>addEventListener("load", () => { document.body.insertAdjacentHTML("afterbegin", \'<iframe src="https://www.recaptcha.net/recaptcha/api2/bframe" title="recaptcha challenge" width="400" height="500"></iframe>\'); });</script>' }; const check = await look(w, 2); t.ok(check.ok === false && check.why === 'check', 'a bot check on the page: it stops there and touches nothing', check);
      w.company.plan[N(11)] = { ...w.company.plan[N(11)], tail: '<fieldset id="email-verification"><input id="security-input-0"></fieldset>' }; const code = await look(w, 11); t.ok(code.why === 'code', 'a page with a code step', code);
      const before = w.company.log.length; w.lane([]); t.ok((await look(w, 1)).why === 'later', 'the way switched off by us: nothing is opened'); w.lane(['greenhouse']); t.ok((await look(w, 1, { still: () => false })).why === 'later' && w.company.log.length === before, 'stopped: nothing is opened'); w.runner.hooks.room = () => 0; t.ok((await look(w, 1)).why === 'later' && w.company.log.length === before, 'no room for a browser: later'); w.runner.hooks.room = null;
      t.ok((await formLook(w.runner)({ id: 'x', person: ANN, url: 'https://careers.example/jobs/1' })).why === 'unread' && w.company.log.length === before, 'an address that is no job of a system we know: nothing is opened');
      w.company.plan[N(29)] = { ...w.company.plan[N(29)], slow: 1500 }; const stopped = await look(w, 29, { still: () => !pages(w, 29) }); t.ok(stopped.why === 'later' && pages(w, 29) === 1 && !w.runner.looking.size, 'stopped halfway: it gives up', stopped);
      const [a, b] = await Promise.all([look(w, 27), look(w, 28)]); t.ok(a.ok && b.why === 'later', 'one look at a time', [a, b]);
      t.ok((await look(w, 30)).why === 'refused' && (await look(w, 1)).why === 'refused', 'the company\'s server says no: no second try, neither here nor by the line');
    } finally { await w.shut(); }
  },
  async 'window'() {   // the runner itself: a page that opens a window of its own with a post in it, the moment it loads
    const w = await practice({ slots: 1 }); try { w.look = async () => ({ ok: true, letter: '' }); w.company.plan[N(1)] = { ...w.company.plan[N(1)], tail: POPS }; w.jobs(rows([1, 2])); await w.begin(ANN); const log = await w.ended(ANN, (now) => now.going.length === 0 && now.sent.length + now.yours.length + now.skipped.length === 2, 80000); t.ok(log && w.got(1) <= 1 && w.got(2) === 1, 'it takes nobody down with it, and nothing goes out twice', [log?.sent.length, w.got(1), w.got(2)]); } finally { await w.shut(); }
  },
  async 'stop'() {   // while the resume is made, over the real calls
    const w = await practice({ slots: 1 }); try {
      const real = w.maker; let made = false; w.maker = { order: (ask) => real.order(ask), look: async (ask) => made ? real.look(ask) : { state: 'making' } }; w.jobs(rows([90])); await w.begin(ANN); await until(() => real.orders.size === 1, 40000); const { going } = await w.log(ANN); t.ok(/is being made/.test(going[0]?.say) && going[0].state === 'queued', 'the page is told: in the queue, its resume is being made', going);
      const { state } = await w.call(ANN, 'POST', 'autopilot/pause'); made = true; await sleep(4000); const log = await w.log(ANN); t.ok(state === 'paused' && !w.got(90) && log.skipped[0]?.reason === 'stopped' && pages(w, 90) === 1, 'Pause while it is made: nothing goes out, the form is not opened again', [log.skipped, pages(w, 90)]);
      await w.kill(); await w.call(ANN, 'POST', 'autopilot/resume'); w.pilot.run('update riders set next_at = 0'); const end = await w.ended(ANN, (now) => now.sent.length === 1, 60000); t.ok(end && w.got(90) === 1 && real.orders.size === 1 && /Cover Letter\.pdf/.test(w.received(90)[0].cover_letter), 'a restart, then Resume: it goes out once, with the resume and letter from before, no second order', [w.got(90), real.orders.size]);
    } finally { await w.shut(); }
  }
};
for (const [name, run] of Object.entries(cases)) if (!only || only.includes(name)) { console.log(name); try { await run(); } catch (error) { t.ok(false, name + ' broke', String(error.stack)); } }
process.exit(t.end() ? 1 : 0);
