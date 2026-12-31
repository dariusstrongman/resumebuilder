// Trying hard to break the line: never a second send, never one without a yes, and what we say about it is true. Only against the fake company.
//   node break-it.test.mjs [names, with commas] [part/parts]     "restart 1/4" runs every fourth moment, so that four can run side by side
import fs from 'node:fs';
import path from 'node:path';
import { ANN, BEN, dash } from './dash-kit.mjs';
import { report, sleep, until, uuid, FACTS } from './kit.mjs';
const only = process.argv[2]?.split(','), [part, parts] = (process.argv[3] || '1/1').split('/').map(Number), t = report('break it ' + [only || '', process.argv[3] || ''].join(' ')), errors = [];
const CODE = '12AB34CD', settled = (w, n, ms = 60000) => w.over(n, ms);
// what the record says has to fit what the company got
const honest = (now, count) => count <= 1 && (now.step === 'sent' ? count === 1 : now.step === 'needs' || now.step === 'failed' ? count === 0 : now.step === 'unconfirmed');

const cases = {
  async 'same job'() {   // one job, by every door and under every name we could think of, in the same moment
    const w = await dash({ slots: 3 }); try {
      const H = 'https://job-boards.greenhouse.io', B = 'https://boards.greenhouse.io', at = (n) => [`${H}/acme/jobs/${n}`, `${B}/acme/jobs/${n}`, `${H}/acme/jobs/${n}/`, `${H}/acme/jobs/${n}?gh_src=abc`, `${B}/Acme/jobs/${n}/?utm_source=x&gh_jid=1`, `${H}/acme/jobs/${n}#app`];
      const go = (n, ids, more = {}) => Promise.all(at(n).map((url, i) => w.apply(ANN, n, { id: uuid(ids + i), url, ...more })));
      const all = await go(770001, 77000100, { consent: w.consent(770001) }), ends = await Promise.all(all.map((_, i) => settled(w, 77000100 + i, 120000)));
      t.ok(all.every(({ ok }) => ok) && w.company.count(770001) === 1 && ends.filter(({ step }) => step === 'sent').length === 1 && ends.every((each) => each.step === 'sent' || /^(duplicate|twin)$/.test(each.code)), 'six applications for one job at once, with a consent: the company gets one', [ends.map(({ step, code }) => [step, code]), w.company.count(770001)]);
      const late = await w.apply(ANN, 770001, { id: uuid(77000109), url: at(770001)[1], consent: w.consent(770001) }), end = await settled(w, 77000109); t.ok(late.ok && end.code === 'duplicate' && w.seen(770001).filter(({ path: p }) => /770001\/?$/.test(p)).length <= 7 && w.company.count(770001) === 1, 'and one more afterwards: its page is not even opened', end.code);
      // two cards for the same job, looked at one after the other, Send on both at once, twice each
      for (const i of [0, 1]) { await w.apply(ANN, 770002, { id: uuid(77000200 + i), url: at(770002)[i] }); await settled(w, 77000200 + i); }
      const presses = await Promise.all([0, 1, 0, 1].map((i) => w.send(ANN, 77000200 + i))), two = await Promise.all([0, 1].map((i) => settled(w, 77000200 + i))); t.ok(presses.filter(({ ok }) => ok).length === 2 && w.company.count(770002) === 1 && two.filter(({ step }) => step === 'sent').length === 1, 'two cards for one job, Send on both, twice each: one goes out', [presses.map(({ ok, reason }) => ok || reason), two.map(({ step, code }) => [step, code])]);
      // the same id from two pages, and "Start again" from two pages after a code nobody typed
      const same = await Promise.all([1, 2, 3].map(() => w.apply(ANN, 770003, { consent: w.consent(770003) }))); const three = await settled(w, 770003); t.ok(same.filter(({ ok }) => ok).length === 1 && three.step === 'sent' && w.company.count(770003) === 1, 'the same press three times: taken once, sent once', same.map(({ ok, refused }) => ok || refused?.[0]?.reason));
      w.company.plan[770004] = { code: CODE }; await w.apply(ANN, 770004, { consent: w.consent(770004) }); await until(() => w.row(770004).code === 'code', 40000); await w.call(ANN, 'POST', `jobs/${uuid(770004)}/stop`, {}); await settled(w, 770004); w.company.plan[770004] = {};
      const again = await Promise.all([1, 2, 3].map(() => w.call(ANN, 'POST', `jobs/${uuid(770004)}/again`, {}))), other = await w.apply(ANN, 770004, { id: uuid(77000401), consent: w.consent(770004) }), four = [await settled(w, 770004), await settled(w, 77000401)]; t.ok(again.filter(({ ok }) => ok).length === 1 && other.ok && w.company.count(770004) === 1 && four.filter(({ step }) => step === 'sent').length === 1, '"Start again" three times and a new application beside it: one goes out', [again.map(({ ok, reason }) => ok || reason), four.map(({ step, code }) => [step, code])]);
      // the code typed on two pages at once
      w.company.plan[770005] = { code: CODE, wait: 800 }; await w.apply(ANN, 770005, { consent: w.consent(770005) }); await until(() => w.row(770005).code === 'code', 40000); const codes = await Promise.all([1, 2, 3].map(() => w.call(ANN, 'POST', `jobs/${uuid(770005)}/code`, { code: CODE }))); const five = await settled(w, 770005); t.ok(codes.filter(({ ok }) => ok).length === 1 && five.step === 'sent' && w.company.count(770005) === 1, 'the code three times at once: one goes out', [codes.map(({ ok, reason }) => ok || reason), five.step, w.company.count(770005)]);
      errors.push(...w.errors);
    } finally { await w.shut(); }
  },
  async 'last moment'() {   // Stop, "ask me first" and Autopilot off, a little later every time, from the first word on the page to after the press
    const w = await dash({ slots: 3 }); try {
      const bad = [], sum = {}; let k = 0; const steps = Array.from({ length: 48 }, (_, i) => i).filter((i) => i % parts === part - 1);
      w.store.mayGo = (person, id) => off.has(id) ? 'stopped' : ''; const off = new Set();
      const lane = async () => { for (; k < steps.length;) { const i = steps[k++], n = 771000 + i, how = ['stop', 'ask', 'pilot'][i % 3], id = uuid(n);
        if (how === 'pilot') await w.rules(ANN, n); else await w.apply(ANN, n, { consent: w.consent(n) });
        await until(() => w.typed(n).length || w.row(n).ended_at, 40000); await sleep(Math.floor(i / 3) * 260);
        let said, was; if (how === 'pilot') { was = w.row(n).step; off.add(id); said = { ok: was !== 'SUBMITTING' && was !== 'sent' }; } else said = await w.call(ANN, how === 'stop' ? 'POST' : 'DELETE', `jobs/${id}/${how === 'stop' ? 'stop' : 'consent'}`, how === 'stop' ? {} : undefined);
        const at = Date.now(), now = await settled(w, n); await sleep(900); const count = w.company.count(n), kept = said.ok && said.state !== 'SUBMITTING', key = `${how}: ${kept ? 'in time' : 'too late'}, ${now.step}`; sum[key] = (sum[key] || 0) + 1;
        if (!honest(now, count) || kept && count || kept && w.typed(n).some((each) => each.at > at + (how === 'pilot' ? 1600 : 400))) bad.push([i, how, said, now.step, now.code, count, w.typed(n).filter((each) => each.at > at).map((each) => [each.said, each.at - at])]);
        w.store.run('delete from claims where at < ?', Date.now() - 60000); } };
      await Promise.all([lane(), lane(), lane()]);
      t.ok(!bad.length && Object.keys(sum).some((each) => /in time/.test(each)) && Object.keys(sum).some((each) => /too late, sent/.test(each)), `${steps.length} times, 260 ms later each time: ${JSON.stringify(sum)}`, bad);
      // between the record and the press, all three
      for (const [n, work] of [[771101, () => w.store.stop(ANN, uuid(771101))], [771102, () => fs.writeFileSync(path.join(w.dir, 'STOP'), '')], [771103, () => off.add(uuid(771103))]]) { w.runner.hooks.submitting = async () => { w.runner.hooks.submitting = null; work(); }; if (n === 771103) await w.rules(ANN, n); else await w.apply(ANN, n, { consent: w.consent(n) }); const now = await settled(w, n); await sleep(1200); fs.rmSync(path.join(w.dir, 'STOP'), { force: true }); t.ok(now.step === 'needs' && !w.company.count(n) && !w.store.get('select 1 from presses where job = ? and sent_at is not null', uuid(n)), `between the record and the press: ${now.code}`, now.why); }
      // the switch for everybody, while a browser starts: back into the line, and out of it when it is over
      w.runner.hooks.browser = () => { w.runner.hooks.browser = null; fs.writeFileSync(path.join(w.dir, 'STOP'), ''); }; await w.apply(ANN, 771110, { consent: w.consent(771110) }); await sleep(7000); const held = w.row(771110), none = !w.seen(771110).length; fs.rmSync(path.join(w.dir, 'STOP')); const end = await settled(w, 771110); t.ok(held.step === 'queued' && none && end.step === 'sent' && w.company.count(771110) === 1, 'stopped for everybody while the browser starts: not opened, and it goes on by itself afterwards', [held.step, none, end.step]);
      errors.push(...w.errors);
    } finally { await w.shut(); }
  },
  async 'restart'() {   // killed at its first, second, third ... write, just before it and just after it. Then the person presses everything there is
    const w = await dash({ slots: 2, lease: 3000 }); try {
      const { store } = w, write = store.write, claim = store.claim, gone = new Set(), bad = [], sum = {}; let arm = null, up = Promise.resolve();
      const dead = (held) => held?.owner && gone.has(held.owner) && (() => { throw new Error('lost'); })();
      store.claim = async function (held, ...all) { dead(held); const got = await claim.call(store, held, ...all); dead(held); return got; };
      store.write = function (runner, held, more) { dead(held); if (!arm || held.job.id !== arm.id || !held.owner || ++arm.n !== arm.at) return write.call(store, runner, held, more); if (arm.after) write.call(store, runner, held, more); arm.hit = true; for (const each of w.runner.sessions.values()) gone.add(each.held.owner); up = w.kill(); throw new Error('lost'); };
      const kinds = ['plain', 'code', 'pilot'], rounds = []; for (const kind of kinds) for (let at = 1; at <= 14; at++) for (const after of [true, false]) rounds.push([kind, at, after]); const over = {};
      for (const [i, [kind, at, after]] of rounds.entries()) { if (i % parts !== part - 1 || over[kind] < at) continue;
        const n = 772000 + i; w.company.plan[n] = kind === 'code' ? { code: CODE } : {}; store.mayGo = () => '';
        arm = { id: uuid(n), n: 0, at, after, hit: false }; if (kind === 'pilot') await w.rules(ANN, n); else await w.apply(ANN, n, { consent: w.consent(n) });
        const type = async () => { await until(() => w.row(n).code === 'code' && w.runner.sessions.get(uuid(n))?.holding || w.row(n).ended_at, 40000); if (w.row(n).code === 'code') await w.call(ANN, 'POST', `jobs/${uuid(n)}/code`, { code: CODE }); };
        if (kind === 'code') await Promise.race([type(), until(() => arm.hit, 60000)]);
        await until(() => arm.hit || w.row(n).ended_at && !w.runner.sessions.get(uuid(n)), 60000); const { hit } = arm; arm = null; await up; if (!hit) over[kind] = Math.min(over[kind] ?? 99, at);
        if (hit && kind === 'pilot' && at % 2) store.mayGo = undefined;   // and it comes up without Autopilot
        if (hit && kind === 'code') { await until(() => w.row(n).ended_at || w.row(n).code === 'code', 30000); if (!w.row(n).ended_at) await type(); }
        const first = await settled(w, n), count = w.company.count(n); if (!honest(first, count) || !w.engine.DONE.has(first.step)) bad.push([kind, at, after, 'first', first.step, first.code, count]);
        const key = `${kind}: ${first.step} ${first.code}`.trim(); sum[key] = (sum[key] || 0) + 1;
        // everything there is to press, and the same job anew
        store.mayGo = () => ''; w.company.plan[n] = {}; await Promise.all([w.call(ANN, 'POST', `jobs/${uuid(n)}/again`, {}), w.call(ANN, 'POST', `jobs/${uuid(n)}/send`, { seen: 'x', answers: {}, agreed: {} }), w.apply(ANN, n, { id: uuid(n + 50000), consent: w.consent(n) })]);
        const ends = [await settled(w, n), await settled(w, n + 50000)], total = w.company.count(n); if (total > 1 || ends.some((each) => !w.engine.DONE.has(each.step)) || first.step === 'needs' && total !== 1 && !ends.some((each) => each.wait === 'review')) bad.push([kind, at, after, 'then', ends.map(({ step, code }) => [step, code]), total]);
        store.run('delete from claims'); }
      t.ok(!bad.length && Object.keys(sum).length > 2, `killed at every write: ${JSON.stringify(sum)}`, bad);
      errors.push(...w.errors.filter((each) => !/lost|has been closed|Target closed|Target page|browser has|ECONNRE|Protocol error|bring|disconnected/i.test(each)));
    } finally { await w.shut(); }
  },
  async 'stopped and killed'() {   // Stop or "ask me first", and the server dies before it could act on it. It used to stand in the line for ever
    const w = await dash({ slots: 2, lease: 3000 }); try {
      for (const [n, how] of [[773001, 'stop'], [773002, 'consent']]) {
        w.company.plan[n] = { slow: 6000 }; await w.apply(ANN, n, { consent: w.consent(n) }); await until(() => w.seen(n).length, 30000); clearInterval([...w.runner.sessions.values()][0]?.clock); const { runner } = w; for (const each of runner.sessions.values()) each.watch = () => {};
        await w.call(ANN, how === 'stop' ? 'POST' : 'DELETE', `jobs/${uuid(n)}/${how}`, how === 'stop' ? {} : undefined); await w.kill(); const now = await settled(w, n, 15000);
        t.ok(now?.step === 'needs' && now.code === 'stopped' && !w.company.count(n) && !w.typed(n).length && (how === 'stop' ? now.wait === '' : now.wait === 'again'), `${how}, then killed: it ends as stopped`, [now?.step, now?.code, now?.wait]);
      }
      // the way out is away, and they stop it meanwhile
      const { runner } = w; const ways = runner.ways; runner.ways = () => null; await w.apply(ANN, 773003, { consent: w.consent(773003) }); await until(() => w.row(773003).step === 'opening', 20000); await w.call(ANN, 'POST', `jobs/${uuid(773003)}/stop`, {}); const now = await settled(w, 773003, 25000); runner.ways = ways; t.ok(now?.code === 'stopped' && !w.seen(773003).length, 'stopped while there is no way out: it ends too', [now?.step, now?.code]);
    } finally { await w.shut(); }
  },
  async 'two people'() {   // the same jobs, the same moment, different answers. Nobody waits for ever, nobody gets the other's things
    const w = await dash({ slots: 3, gaps: { company: 300, system: 50 } }); try {
      const jobs = Array.from({ length: 8 }, (_, i) => 774001 + i), id = (who, n) => uuid(who === ANN ? n : n + 100000), named = (who, n) => ({ id: id(who, n), consent: w.consent(n), answers: w.raw(n).answers.map((each) => each.ask === 'Legal First Name' ? { ...each, answer: who === ANN ? 'Anna' : 'Benno' } : each) });
      const took = await Promise.all(jobs.flatMap((n) => [ANN, BEN].map((who) => w.apply(who, n, named(who, n))))), ends = await Promise.all(jobs.flatMap((n) => [settled(w, n, 170000), settled(w, n + 100000, 170000)]));
      const got = jobs.map((n) => (w.company.got[n] || []).map((each) => JSON.stringify(each).match(/Anna|Benno/g)?.filter((name, i, all) => all.indexOf(name) === i).join('+')).sort().join());
      t.ok(took.every(({ ok }) => ok) && ends.every(({ step }) => step === 'sent') && got.every((each) => each === 'Anna,Benno'), 'eight jobs, two people, all at once: each company gets one of each, with their own name', [ends.map(({ step, code }) => step + code), got]);
      const theirs = await Promise.all([['GET', ''], ['GET', '/copy'], ['POST', '/again', {}], ['POST', '/stop', {}], ['POST', '/send', {}], ['POST', '/code', { code: CODE }], ['DELETE', '/consent'], ['DELETE', '']].map(([method, at, body]) => w.call(BEN, method, `jobs/${uuid(jobs[0])}${at}`, body))); t.ok(theirs.every(({ status }) => status === 404 || status === 401) || !theirs.some(({ ok }) => ok), 'nobody reads, stops, sends or removes the other\'s', theirs.map(({ status, ok }) => [status, ok]));
      await w.apply(ANN, 774050, { consent: w.consent(774050) }); await w.apply(BEN, 774050, { id: uuid(874050), consent: w.consent(774050) }); await w.call(ANN, 'DELETE', 'consent'); const both = [await settled(w, 774050), await settled(w, 874050)]; t.ok(both[0].step !== 'sent' && both[1].step === 'sent' && w.company.count(774050) === 1, 'one takes the consent back: the other\'s goes on', both.map(({ step, code }) => [step, code]));
      await w.apply(ANN, 774060, { consent: w.consent(774060) }); await w.apply(BEN, 774060, { id: uuid(874060), consent: w.consent(774060) }); await until(() => w.typed(774060).length, 30000); await w.call(ANN, 'DELETE', 'me'); const last = await settled(w, 874060); t.ok(!w.row(774060) && last.step === 'sent' && !(JSON.stringify(w.store.all('select person from claims')).includes(ANN)), 'one has everything deleted in the middle of it: the other\'s goes on', [last.step, last.code]);
      errors.push(...w.errors);
    } finally { await w.shut(); }
  },
  async 'low memory'() {   // the machine takes browsers away whenever it likes, and the page's own process alone
    const w = await dash({ slots: 3 }); try {
      const procs = () => fs.readdirSync('/proc').filter((id) => /^\d+$/.test(id)).map((id) => { try { const [ppid] = fs.readFileSync(`/proc/${id}/stat`, 'utf8').split(') ')[1].split(' ').slice(1), cmd = fs.readFileSync(`/proc/${id}/cmdline`, 'utf8'); return { id: +id, ppid: +ppid, cmd }; } catch (_) { return null; } }).filter((each) => each && /chrom|headless/.test(each.cmd)), mine = () => { const all = procs(), own = new Set([process.pid]); for (let i = 0; i < 6; i++) for (const each of all) if (own.has(each.ppid)) own.add(each.id); return all.filter(({ id }) => own.has(id)); };
      let kills = 0; const jobs = Array.from({ length: 12 }, (_, i) => 775001 + i), took = await Promise.all(jobs.map((n) => w.apply(n % 2 ? ANN : BEN, n, { consent: w.consent(n) })));
      let on = true; const reaper = (async () => { while (on) { await sleep(1500 + Math.random() * 2500); const all = mine(), hit = all.filter(({ cmd }) => kills % 2 ? /type=renderer/.test(cmd) : !/type=/.test(cmd) && /remote-debugging/.test(cmd)); const one = hit[Math.floor(Math.random() * hit.length)]; if (one) { try { process.kill(one.id, 'SIGKILL'); kills++; } catch (_) { /* gone */ } } } })();
      const ends = await Promise.all(jobs.map((n) => settled(w, n, 170000))); on = false; await reaper; await sleep(1500); const wrong = jobs.map((n, i) => [n, ends[i].step, ends[i].code, w.company.count(n)]).filter(([, , , count], i) => !honest(ends[i], count) || !w.engine.DONE.has(ends[i].step));
      t.ok(took.every(({ ok }) => ok) && kills > 3 && !wrong.length, `${kills} browsers and pages killed at random: ${JSON.stringify(ends.reduce((all, { step, code }) => ({ ...all, [step + ' ' + code]: (all[step + ' ' + code] || 0) + 1 }), {}))}`, wrong);
      w.store.run('delete from claims'); for (const [i, n] of jobs.entries()) if (ends[i].step === 'unconfirmed') w.store.note({ job: ends[i].job, row: ends[i] }, 'runner');
      w.runner.hooks.room = () => 0; await w.apply(ANN, 775050, { consent: w.consent(775050) }); await sleep(3000); const waits = w.row(775050).step; w.runner.hooks.room = () => { throw new Error('nobody measures'); }; const end = await settled(w, 775050); w.runner.hooks.room = undefined; t.ok(waits === 'queued' && end.step === 'sent' && w.company.count(775050) === 1, 'no room: it waits; nobody measures: one at a time', [waits, end.step, end.code]);
    } finally { await w.shut(); }
  },
  async 'midnight'() {   // the day's limit, on the person's own clock, with the clock standing just before their midnight
    const tz = 'Asia/Kathmandu', clock = (at, zone) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(at).split(':').map(Number), left = 45; const [h, m, s] = clock(Date.now(), tz), shift = (86400 - left - (h * 3600 + m * 60 + s) + 86400) % 86400 * 1000;
    const w = await dash({ slots: 3, limit: 1, now: () => Date.now() + shift, daily: 1 }); try {
      const post = (n, body = {}) => w.apply(ANN, n, { consent: w.consent(n), approvedAt: w.store.now() }, { tz, ...body }), first = await post(776001), refused = await post(776002), keep = await post(776003, { tomorrow: true });
      const [hh, mm, ss] = clock(keep.jobs?.[0]?.from, tz); t.ok(first.ok && refused.refused?.[0]?.reason === 'daily' && keep.ok && hh + mm + ss === 0, 'one a day: the second is refused, the third is kept until their midnight', [first.ok, refused.refused, keep.jobs?.[0]?.from, hh, mm, ss]);
      // past the door's count: three at the gate at once, one place left in the day
      await until(() => w.row(776001).step === 'sent', 40000); const wasDay = w.store.dayOf(ANN); w.store.mayGo = () => ''; await w.rules(ANN, 776010); const over = await settled(w, 776010); t.ok(over.code === 'rules-day' || over.code === 'daily' ? !w.company.count(776010) && !w.seen(776010).length : false, 'the day is full: Autopilot\'s job is not even opened', [over.step, over.code]);
      t.ok(w.store.dayOf(ANN) === wasDay && w.row(776003).step === 'queued' && !w.seen(776003).length, 'the kept one is not touched before midnight', w.row(776003).step);
      const end = await settled(w, 776003, 100000), opened = w.seen(776003)[0]?.at + shift; t.ok(end.step === 'sent' && w.store.dayOf(ANN) !== wasDay && opened >= keep.jobs[0].from && w.company.count(776003) === 1 && w.store.usedToday(ANN) === 1, 'after midnight it goes by itself, once, and counts for the new day', [end.step, end.code, opened - keep.jobs[0].from, w.store.usedToday(ANN)]);
      const more = await post(776004); t.ok(more.refused?.[0]?.reason === 'daily', 'and then the new day is full', more.refused);
      errors.push(...w.errors);
    } finally { await w.shut(); }
    // Send for tomorrow while the page is still open for them (they had answered a check on it)
    const u = await dash({ slots: 2, limit: 1 }); try { u.runner.hooks.browser = (session) => { session.touched = true; }; await u.apply(ANN, 776201, { consent: u.consent(776201), answers: u.raw(1).answers.filter(({ ask }) => !/sponsorship/.test(ask)) }); await until(() => u.row(776201).wait === 'review', 40000); const still = !!u.runner.sessions.get(uuid(776201)); u.store.person(ANN, {}); u.store.run("insert into claims values (?, 'x', 'y', ?, 'runner')", ANN, Date.now()); const said = await u.send(ANN, 776201, { tomorrow: true }); await sleep(2500); const now = u.row(776201); t.ok(still && said.ok && said.from && now.step === 'queued' && now.after === said.from && !u.company.count(776201), 'Send for tomorrow with the page still open: it closes, and waits for the day', [still, said, now.step, now.code]); u.store.run('delete from claims'); u.store.run('update jobs set after = 0'); const end = await settled(u, 776201); t.ok(end.step === 'sent' && u.company.count(776201) === 1, 'and goes then, once', [end.step, end.code]); } finally { await u.shut(); }
    // one place left, three at the gate in the same moment
    const v = await dash({ slots: 3, limit: 1 }); try { const jobs = [776101, 776102, 776103]; for (const n of jobs) { v.store.person(ANN, { limit: 1 }); await v.store.add(ANN, { ...v.raw(n), approvedAt: Date.now(), consent: v.consent(n) }, { facts: FACTS }); } const ends = await Promise.all(jobs.map((n) => settled(v, n))); t.ok(ends.filter(({ step }) => step === 'sent').length === 1 && ends.filter(({ code }) => code === 'daily').length === 2 && jobs.reduce((sum, n) => sum + v.company.count(n), 0) === 1, 'three at the gate, one place left in the day: one goes', ends.map(({ step, code }) => [step, code])); } finally { await v.shut(); }
  },
  async 'clocks'() {   // days of 23, 24 and 25 hours, and zones where midnight does not exist. No browser
    let now = 0; const w = await dash({ now: () => now || Date.now() }); await w.runner.stop(); try {
      const bad = [], zones = [['America/New_York', '2026-11-01T04:05:00Z'], ['America/New_York', '2027-03-14T05:10:00Z'], ['America/Santiago', '2026-09-06T03:30:00Z'], ['Africa/Cairo', '2026-04-23T21:50:00Z'], ['Australia/Lord_Howe', '2026-10-03T13:20:00Z'], ['Pacific/Kiritimati', '2026-12-31T09:59:59Z'], ['Pacific/Pago_Pago', '2027-01-01T10:59:59Z'], ['Asia/Kathmandu', '2026-12-31T18:14:59Z']];
      for (const [i, [tz, at]] of zones.entries()) { now = Date.parse(at); const who = `4444444${i}-4444-4444-8444-444444444444`; w.store.person(who, { tz, limit: 1 }); const next = w.store.nextDay(who), here = w.store.dayOf(who); if (!(next > now && next - now <= 25 * 3600000 && w.store.dayOf(who, next - 1) === here && w.store.dayOf(who, next) !== here)) bad.push([tz, at, new Date(next).toISOString()]);
        // kept from the first minutes of the day until the next one begins, with the consent and the yes still good then
        const got = await w.store.add(who, { ...w.raw(777000 + i), approvedAt: now, consent: w.consent(777000 + i) }, { facts: FACTS, after: next }), early = w.store.take('x', 9); now = next - 1; const before = w.store.take('x', 9); now = next + 20 * 60000; const held = w.store.take('x', 9), no = held && (w.store.permit(held) || w.store.early(held)); if (!got.ok || early || before || !held || no) bad.push([tz, 'kept', got, !!early, !!before, !!held, no]);
        if (held) { w.store.note(held, 'runner'); if (w.store.usedToday(who) !== 1) bad.push([tz, 'counts']); now = w.store.nextDay(who) - 1; if (w.store.usedToday(who) !== 1) bad.push([tz, 'last moment']); now += 1; if (w.store.usedToday(who) !== 0) bad.push([tz, 'new day']); w.store.run('delete from jobs'); } }
      t.ok(!bad.length, 'eight days in seven zones: the next day begins at its first moment, a kept job waits for exactly that, and its yes is still good', bad);
      // a yes from two days ago
      now = Date.parse('2026-12-20T15:00:00Z'); w.store.person(ANN, {}); await w.store.add(ANN, { ...w.raw(777100), approvedAt: now, consent: w.consent(777100) }, { facts: FACTS }); now += 2 * 86400000; const old = w.store.take('x', 9); t.ok(w.store.early(old) === 'old', 'a yes from two days ago: its page is not opened any more', w.store.early(old));
    } finally { await w.shut(); }
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.includes(name)) { console.log(name); try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
t.ok(!errors.length, 'no errors', errors);
process.exit(t.end() ? 1 : 0);
