import { timingSafeEqual } from 'node:crypto';
import { CONSENT, wordsFor } from './apply-sends.mjs';
import { randomBytes, createHash } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { autopilotCall } from './autopilot-web.mjs';
import { theirs } from './apply-sends.mjs';
import { asksAboutUs } from './rules-server.mjs';
import { SAID, STANDING_WORDS, blanked, chosenOnly, emptied, standingOf, stillEmpty, together, usable } from './standing.mjs';
import { numbers } from './track.mjs';

// What "Jobs for you" talks to: DASHBOARD-CALLS.md, on top of the same queue and the same rules as the phone page. It has no network. door.mjs stands in
// front of it, checks the sign-in and says who is asking; nobody else has the secret between the two. Bodies are never logged.
const WEB = path.join(import.meta.dirname, '../web'), FILES = { live: ['live.html', 'text/html'], 'live.js': ['live.js', 'text/javascript'], 'live.css': ['live.css', 'text/css'] }, TICKET = 30 * 60000;
const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
const sha = (text) => createHash('sha256').update(text).digest('hex'), words = (text, most) => typeof text === 'string' && text.trim().length > 0 && text.length <= most;
const body = (request, most) => new Promise((done, no) => { const all = []; let size = 0; request.on('data', (part) => { size += part.length; if (size > most) { no(new Error('size')); request.destroy(); } else all.push(part); }); request.on('end', () => { try { const said = all.length ? JSON.parse(Buffer.concat(all)) : {}; if (!said || typeof said !== 'object' || Array.isArray(said)) throw new Error('body'); done(said); } catch (error) { no(error); } }); request.on('error', no); });
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const KIND = { tick: 'tick', pick: 'choice', sign: 'sign' }, STATE = { waiting: 'queued' };

// ways: the open ways to real jobs by job id, filled from what the door says. null: against the fake company only
export function dashboard({ store, beside = null, pilot = null, forgetMore = () => {}, runner, secret, ways = null, systems = ['greenhouse'], real = false, limit = 10, line = 10, stopMs = 12000, site = 'https://www.atshack.com' }) {
  // taken out by the person: it stops, we see that it has stopped, and only then it goes. all: also the line in "Did they get back to you?"
  async function takeOut(person, id, all = true) {
    const idle = store.takeOut(person, id), busy = () => runner?.sessions.get(id);
    if (!idle || busy()) { busy()?.watch?.(); for (const end = Date.now() + stopMs; Date.now() < end && (busy() || !store.stopped(person, id)); ) await new Promise((done) => setTimeout(done, 100)); if (busy()) return { ok: false, reason: 'closing' }; }
    const got = store.clear(person, id, all); if (!beside || !got.ok) return got;
    beside.takeOut(person, id); const other = beside.clear(person, id, all);   // practice and real jobs stand in two files
    return !other.ok || other.reason ? { ...got, ...(other.ok ? {} : other) } : got.reason ? other : got;
  }
  const files = beside ? [store, beside] : [store];   // what the person says about themselves, and every "no", goes into both. A yes to sending only into the one it was given in
  const tickets = new Map(), pass = Buffer.from(secret);
  if (pass.length < 32) throw new Error('The secret between the door and the runner is too short');
  runner.address ||= 'here';   // a page that waits for its person is marked with where it is open. There is only one place
  const card = ({ row, job }) => {
    const live = !!row.live && row.wait === 'live' || row.step === 'held' && !!row.live, ready = row.wait === 'review' && !row.go;
    const step = live && row.step === 'SUBMITTING' && row.code === 'code' && job.codeStep;   // the company sent them a code
    const state = ready ? 'check' : step ? step.trying ? 'checking' : 'confirm with employer' : live && row.step !== 'held' ? 'needs you' : row.go !== null && !store.engine.DONE.has(row.step) || row.step === 'SUBMITTING' ? 'sending' : store.engine.STATE[row.step] || 'working';
    const said = { id: row.id, ...(job.feed === undefined ? {} : { feed: job.feed }), title: job.title, company: job.company, place: job.place || '', pay: job.pay || '', link: job.site.form, resume: '', tailored: null, state: STATE[state] || state, code: row.code, why: job.why || '', proof: row.step === 'sent' ? job.proof || '' : '',
      at: row.ended_at || row.queued_at, seen: '', rows: [], asks: [], agrees: [], picture: (ready || store.engine.DONE.has(row.step)) && !!store.get('select 1 from shots where job = ?', row.id), live, ...(real === false ? { practice: true } : {}), step: row.step === 'SUBMITTING' ? 'submit' : job.fileOut && row.step === 'filling' ? 'attach' : row.step === 'filling' ? 'fill' : ['queued', 'opening'].includes(row.step) ? 'open' : '', copy: row.copy !== null && store.engine.DONE.has(row.step) && row.step !== 'needs', fileOut: job.fileOut || 0 };
    if (step) Object.assign(said, { code: 'emailed', why: `${job.company || 'The company'} emailed you a code. Type it here, then your application goes out.`, codeTill: step.till, codeTries: step.tries, codeSentTo: step.to, codeKind: step.kind, codeFrom: step.from || '', codeSays: step.says || '', codeNew: job.codes || 0, codeAgain: (job.codes || 0) < 3 });
    if (job.consent) { if (row.consent === 1) said.consent = { kind: job.consent.kind }; if (job.consentStop && row.step === 'needs') said.consentStop = job.consentStop; }
    if (row.step === 'queued' && !row.stop) Object.assign(said, row.after > store.now() ? { from: row.after } : store.place(row.person, row.id, runner.places));
    if (ready && !live && row.purge_at) said.until = row.purge_at;   // it waits for them without a browser, until then
    if (row.wait === 'again') Object.assign(said, { canAgain: store.canAgain({ row, job }), ...(job.codeStep ? { codeTill: job.codeStep.till, codeSentTo: job.codeStep.to } : {}) });
    const packet = store.read(row).packet(); said.resume = packet?.resume?.name || '';
    if (ready) {
      const { plan, asks, agreements, stops, seal, said: given = [], vows = [] } = store.cardOf({ row, job }), done = new Set(given.map(([ask]) => ask)), agreed = new Map(vows);
      const yes = store.kept(row.person).standing?.on === true;   // asked again every time: a yes they took back does not count any more
      Object.assign(said, { seen: seal, rows: [...plan.filter(([ask]) => !done.has(ask)), ...given.map(([ask, answer]) => [ask, [].concat(answer).join(', ')]), ...agreements.flatMap(({ text }, id) => agreed.has(id) ? [[text, agreed.get(id) === true ? 'Yes' : agreed.get(id)]] : []), ...agreements.filter((each, id) => each.standing && yes && !agreed.has(id)).map(({ text }) => [text, SAID])], later: stops || [], asks: asks.filter(({ ask }) => !done.has(ask)).map(({ ask, kind, options, max, now }) => ({ ask, kind, options, ...(max ? { max } : {}), ...(now ? { now } : {}), aboutUs: asksAboutUs(ask) })), agrees: agreements.map((each, id) => ({ ...each, id })).filter((each) => !(each.standing && yes) && !agreed.has(each.id)).map(({ id, ask, text, kind, options, links, standing }) => ({ id, ask, text, kind: KIND[kind], ...(options?.length ? { options } : {}), links: (links || []).map((each) => ({ text: each.text, url: each.href })), ...(standing ? { standing: true } : {}) })) });
    }
    return said;
  };
  // stopped or taken back: its page closes now, not at the runner's next look
  const look = (person, id = '') => { for (const each of runner.sessions.values()) if (each.held.row.person === person && (!id || each.job.id === id)) each.glance(); };
  const today = (person) => store.usedToday(person);
  // on the way or waiting for them. These count for the day too, so that nobody ends with ten cards and a limit of three
  const moving = (person) => store.all("select id from jobs where person = ? and (step in ('queued','opening','filling') or wait not in ('', 'again')) and after <= ?", person, store.now()).length;
  // their own clock, as their browser says it. Anything that is no time zone is ignored
  const clock = (person, tz) => { if (typeof tz === 'string' && tz.length < 60) try { store.person(person, { tz }); } catch (_) { /* no such place */ } };
  const way = (id, raw) => { let at; try { at = JSON.parse(raw); } catch (_) { return; } if (ways && at) ways.set(id, { ...at, at: Date.now() }); };
  const kept_ = (person) => { const all = store.kept(person).consentAll; return all?.version === CONSENT.version ? all : null; };   // given under older words: it counts no more, and they are asked again
  const LOOK = "step in ('opening','filling','SUBMITTING') or live != ''";   // somebody works on it, or its page is open for the person

  const server = http.createServer(async (request, response) => {
    const reply = (status, value) => response.writeHead(status, { ...HEAD, 'Content-Type': 'application/json' }).end(JSON.stringify(value));
    try {
      const url = new URL(request.url, 'http://runner'), [, what = '', id = '', part = ''] = url.pathname.split('/'), { method } = request;
      const from = Buffer.from(String(request.headers['x-door'] || ''));
      if (from.length !== pass.length || !timingSafeEqual(from, pass)) return reply(404, {});
      if (method === 'GET' && !id && Object.hasOwn(FILES, what)) { const [file, type] = FILES[what]; return response.writeHead(200, { ...HEAD, 'Content-Type': type + '; charset=utf-8', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors ${site}` }).end(fs.readFileSync(path.join(WEB, file))); }

      // ---- the live view: a key for one job, made for its owner a moment ago ----
      if (what === 'live' && id) {
        const key = /^Ticket ([\w-]{43})$/.exec(request.headers.authorization || '')?.[1], ticket = key && tickets.get(sha(key));
        if (!ticket || ticket.until < Date.now()) return reply(401, { reason: 'link' });
        const session = runner.sessions.get(ticket.job), live = session?.holding && session.held.row.person === ticket.person ? session.live : null;
        if (!live) return reply(409, { reason: 'closed' });
        if (method === 'POST' && id === 'open') { const { width, height } = await body(request, 2000); await live.start(width, height); return reply(200, { ok: true, company: session.job.company }); }
        if (method === 'POST' && id === 'input') { const said = await body(request, 20000), { job } = session; if (job.codeStep && job.step === 'SUBMITTING' && (said.kind === 'text' || said.kind === 'key' || said.kind === 'tap' && job.codeStep.byHand)) { if (!job.codeStep.byHand) { job.codeStep.byHand = true; session.save({ wait: 'live', live: runner.address }); } await session.codeMark(); }   // from now on only the company's own words can prove that no right code went in
          if (said.kind === 'tap') store.effort(ticket.person, ticket.job, { taps: 1, spot: 'live' }); return reply(200, { ok: await live.input(said), ...await live.where() }); }
        if (method === 'POST' && id === 'done') return reply(200, await session.done());
        if (method === 'GET' && id === 'stream') {
          response.writeHead(200, { ...HEAD, 'Content-Type': 'application/x-ndjson', 'X-Accel-Buffering': 'no' });
          const start = Date.now(), say = (value) => { if (response.writableLength < 4e5) response.write(JSON.stringify(value) + '\n'); if (value.end) response.end(); };
          const off = await live.see(say), tick = setInterval(async () => { if (ticket.until < Date.now()) return response.end(); say(await live.where()); }, 1500);
          say(await live.where());
          response.on('close', () => { clearInterval(tick); off(); store.effort(ticket.person, ticket.job, { seconds: Math.round((Date.now() - start) / 1000), spot: 'live' }); });
          return;
        }
        return reply(404, {});
      }

      // only from inside this machine, the door lets neither of them through: what a job's way carried, and the day counts
      if (what === 'used' && method === 'POST') { const { id: job, kb } = await body(request, 500), one = store.get('select person from jobs where id = ?', String(job)); if (one) store.effort(one.person, String(job), { kb: Math.min(1e6, +kb || 0) }); return reply(200, { ok: true }); }
      if (what === 'numbers' && method === 'GET') return reply(200, { real, ...numbers(store) });
      if (what === 'going' && method === 'GET') {
        const looks = [...runner.looking?.values() || []], ids = [...new Set([...runner.sessions.keys(), ...looks.map((each) => each.id), ...store.all('select id from jobs where ' + LOOK).map((each) => each.id)])];
        for (const [old, each] of ways || []) if (Date.now() - each.at > 20000 && !ids.includes(old)) ways.delete(old);
        return reply(200, { ids,
        // the runner took these out of the line and waits for their way. file: they pressed Send, or gave their consent, so the place for files may open too
        need: ways ? store.all("select * from jobs where step = 'opening'").filter((row) => runner.sessions.has(row.id) && !runner.sessions.get(row.id).way).map((row) => { const { job } = store.read(row); return { id: row.id, person: row.person, link: job.site.form, file: row.go !== null || !!job.fileOut || store.holds({ job, row }) }; }).concat(looks.filter((each) => !each.way).map(({ id: look, person, link }) => ({ id: look, person, link, file: false }))) : [] });   // Autopilot's look at a form (form-look.mjs): a way of its own, never with a place for files
      }
      if (what === 'autopilot-riders' && method === 'GET') return reply(200, { people: pilot?.riders() || [] });
      if (what === 'autopilot-accounts' && method === 'POST') { const { people = {} } = await body(request, 200000); for (const [id, each] of Object.entries(people)) if (UUID.test(id) && each && typeof each === 'object') pilot?.account(id, each); return reply(200, { ok: true }); }
      if (what === 'way' && method === 'POST') { const { id: job, none } = await body(request, 500); if (runner.looking?.has(String(job)) || store.get('select 1 from jobs where id = ?', String(job))) { if (none === true) ways?.set(String(job), { none: true, at: Date.now() }); else way(String(job), request.headers['x-way']); } return reply(200, { ok: true }); }   // after a restart of ours the door says it again
      const person = String(request.headers['x-person'] || '');
      if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(person)) return reply(401, {});
      store.person(person, { limit, mode: 'review' });
      if (what === 'autopilot') { if (id === 'on') return reply(200, { on: !!pilot?.on(person) }); return reply(...await autopilotCall(pilot, { method, part: id, person, read: (most) => body(request, most), before: +url.searchParams.get('before') || 0 })); }
      if (what === 'me' && method === 'DELETE') { await pilot?.forget(person); forgetMore(person); for (const each of [...runner.sessions.values()]) if (each.held.row.person === person) await each.drop('forget'); for (const [key, each] of tickets) if (each.person === person) tickets.delete(key); beside?.forget(person); store.forget(person); return reply(200, { ok: true }); }
      if (what === 'answers') {
        if (method === 'GET') return reply(200, { answers: store.kept(person).answers || [] });
        const said = await body(request, 300000);   // the settings are read after the body is here: while it was on its way, another page may have changed something, and an old copy would bring it back
        if (method === 'DELETE') { if (said.all !== true && !words(said.ask, 2000)) return reply(400, { ok: false, reason: 'fields' }); const now = store.now(); for (const each_ of files) { const kept = each_.kept(person), out = (kept.answers || []).filter((each) => said.all === true || each.ask === said.ask).map(({ ask }) => [ask, now]); each_.keep(person, { ...kept, gone: Object.fromEntries([...Object.entries(kept.gone || {}), ...out].slice(-200)), answers: said.all === true ? [] : (kept.answers || []).filter((each) => each.ask !== said.ask) }); } return reply(200, { ok: true }); }
        if (method !== 'PUT' || !Array.isArray(said.answers) || said.answers.length > 60 || !said.answers.every((each) => words(each?.ask, 2000) && words(each?.answer, 5000) && !asksAboutUs(each.ask))) return reply(400, { ok: false, reason: 'fields' });
        const fresh = said.answers.map(({ ask, answer, options, kind }) => ({ ask, answer, options: Array.isArray(options) ? options.filter((each) => words(each, 1000)).slice(0, 80) : [], kind: String(kind || 'text').slice(0, 20) }));
        for (const each_ of files) { const kept = each_.kept(person); each_.keep(person, { ...kept, answers: [...(kept.answers || []).filter((each) => !fresh.some(({ ask }) => ask === each.ask)), ...fresh].slice(-60) }); }
        return reply(200, { ok: true });
      }
      if (what === 'me') {   // once, at the start
        const shown = (one) => one?.on ? { words: one.words, at: one.at } : null;
        if (method === 'GET') { const kept = store.kept(person); return reply(200, { me: kept.me ? { ...kept.me, facts: chosenOnly(kept.facts, kept.picked), picked: kept.picked === true, yes: shown(kept.standing) } : null, yesWords: STANDING_WORDS }); }
        const said = await body(request, 60000), { me } = said, plain = (value) => value && typeof value === 'object' && !Array.isArray(value) && JSON.stringify(value).length < 20000;
        if (method !== 'PUT' || !plain(me) || !plain(me.profile || {}) || !plain(me.facts || {}) || me.yes && me.yes.words !== STANDING_WORDS) return reply(400, { ok: false, reason: 'fields' });
        const facts = chosenOnly(me.facts, me.picked);   // what they empty here is empty from now on: no answer saved by its question fills it again, and no job that stands in the line
        for (const each_ of files) { const kept = each_.kept(person); each_.keep(person, { ...kept, answers: usable(kept.answers, facts, me, kept.facts), emptied: emptied(kept, facts, me, store.now()), me: { profile: me.profile || {}, approved: Number.isFinite(me.approved) && me.approved > 0 ? Math.min(Math.round(me.approved), store.now()) : kept.me?.approved || 0 }, facts, picked: me.picked === true, standing: me.yes && kept.standing?.on ? kept.standing : standingOf(each_ === store ? me.yes : null, store.now()) }); }   // the first yes keeps its time
        return reply(200, { ok: true });
      }
      if (what === 'replies') {   // "Did they get back to you?" (replies.mjs)
        const { replies } = store, ok = (got) => reply(200, got);
        if (method === 'GET' && !id) return ok({ ok: true, jobs: replies.list(person) });
        if (method === 'DELETE' && UUID.test(id)) return ok(await takeOut(person, id));
        const said = await body(request, 3000);
        if (method === 'POST' && !id) return UUID.test(said.id || '') ? ok(replies.add(person, { id: said.id.toLowerCase(), title: said.title, company: said.company, place: said.place, sentAt: said.appliedAt }, 'person')) : reply(400, { ok: false, reason: 'fields' });
        if (method === 'POST' && UUID.test(id)) return ok(said.undo === true ? replies.undo(person, id) : replies.set(person, id, said.status));
        return reply(404, {});
      }
      if (what === 'consent') {   // "keep it for all jobs". Off also takes it back for what still stands in the line
        if (method === 'DELETE') { for (const each_ of files) { const { consentAll, ...rest } = each_.kept(person); each_.keep(person, rest); } const got = store.consentOff(person); beside?.consentOff(person); look(person); return reply(200, got); }
        const said = await body(request, 5000);
        if (method !== 'PUT' || said.all !== true || said.version !== CONSENT.version || said.words !== CONSENT.words) return reply(400, { ok: false, reason: 'fields' });
        if (!systems.some((each) => store.lane(each))) return reply(200, { ok: false, reason: 'off' });
        store.keep(person, { ...store.kept(person), consentAll: { at: store.now(), version: said.version, words: said.words } }); return reply(200, { ok: true });
      }
      if (what === 'stop' && method === 'POST') { const got = store.stopAll(person); beside?.stopAll(person); look(person); return reply(200, got); }
      if (what !== 'jobs') return reply(404, {});
      if (method === 'GET' && !id) return reply(200, { ...(real === false ? { practice: true } : {}), jobs: store.all('select * from jobs where person = ? order by queued_at desc, rowid desc limit 100', person).map((row) => card(store.read(row))), sites: store.halted ? [] : systems, quick: [], today: { sent: today(person), limit }, day: { used: today(person) + moving(person), limit, next: store.nextDay(person) }, room: { running: [...runner.sessions.values()].filter((each) => !each.holding).length, most: runner.places }, tailors: false, modes: ['review'], consent: store.lane(systems[0]) ? { on: true, version: CONSENT.version, words: CONSENT.words, all: kept_(person)?.at || null } : { on: false } });
      if (method === 'POST' && !id) {
        const said = await body(request, 8e6), [raw] = Array.isArray(said.applications) ? said.applications : [], kept = store.kept(person), refuse = (reason) => reply(200, { ok: false, jobs: [], refused: [{ id: String(raw?.id || ''), reason }] });
        if (!raw || said.applications.length !== 1) return reply(400, { ok: false, reason: 'fields' });
        clock(person, said.tz);
        const full = today(person) + moving(person) >= limit, next = full ? store.nextDay(person) : 0;
        if (full && said.tomorrow !== true) return reply(200, { ok: false, jobs: [], next, refused: [{ id: String(raw?.id || ''), reason: 'daily' }] });
        if (store.waiting(person) >= line) return refuse('line-full');
        const old = store.one(raw.id); if (old) return refuse(old.row.person === person && old.row.stop ? 'closing' : 'busy');   // closing: they took it out a moment ago and its page is still going away
        const { press, look: first, ...application } = raw;   // "Apply means send" is not for this door. look (first): the screen they pressed on promised that nothing goes before their Send, so the setting does not count for this one
        if (application.consent?.kind === 'rules') return refuse('fields');
        if (application.consent?.kind === 'all' && !kept_(person)) delete application.consent;   // a page from before they switched it off, on another device: it is asked again
        const mine = Array.isArray(raw.answers) ? raw.answers : [], blank = mine.filter((each) => each && [].concat(each.answer ?? '').join('').trim() === '').map(({ ask }) => ask), now = stillEmpty(kept, blanked(said, blank)), facts = together(kept, now), setting = first !== true && !application.consent && !!kept_(person) && store.lane(raw.system || systems[0]), read = store.now();   // blank: emptied for this one job
        const got = await store.add(person, { ...application, approvedAt: store.now(), ...(setting ? { consent: { kind: 'all', version: CONSENT.version, words: wordsFor(application.company) } } : {}), answers: [...mine.filter((each) => !blank.includes(each?.ask)), ...usable(kept.answers, facts, now).filter((each) => !mine.some((one) => one?.ask === each.ask)).map(({ ask, answer }) => ({ ask, answer }))].slice(0, 60) }, { facts, standing: kept.standing?.on === true, after: next, read });
        if (!got.ok) return refuse(got.reason);
        if ((setting || application.consent?.kind === 'all') && !kept_(person)) store.consentOff(person, got.id);   // switched off while this one was being taken in
        return reply(200, { ok: true, jobs: [card(store.one(got.id, person))], refused: [] });
      }
      const held = store.one(id, person);
      if (!held && beside?.one(id, person)) {   // it stands in the other file: a real one, while this is practice. Nobody works on it now, but it would go on later
        if (method === 'DELETE' && part === 'consent') return reply(200, beside.consentOff(person, id));
        if (method === 'DELETE' && !part) return reply(200, await takeOut(person, id, false));
        if (method === 'POST' && part === 'stop') return reply(200, beside.stop(person, id));
      }
      if (!held) return reply(404, {});
      if (method === 'DELETE' && part === 'consent') { const got = store.consentOff(person, id); look(person, id); return reply(200, got); }
      if (method === 'DELETE' && !part) return reply(200, await takeOut(person, id, false));
      if (method === 'GET' && !part) return reply(200, { ok: true, link: held.job.site.form, card: card(held) });
      if (method === 'POST' && part === 'later') return reply(200, { ok: true });
      if (method === 'POST' && part === 'effort') { const { seconds, taps, input } = await body(request, 2000); const { asks, agreements, said = [], vows = [] } = store.cardOf(held), ready = held.row.wait === 'review' && !held.row.go;
        store.effort(person, id, { seconds: Math.min(120, +seconds || 0), taps: Math.min(500, +taps || 0), input, spot: held.job.codeStep && held.row.live ? 'code' : !ready ? '' : asks.length > said.length || agreements.length > vows.length ? 'questions' : 'review' }); return reply(200, { ok: true }); }
      if (method === 'GET' && part === 'picture') { const picture = store.shotOf(id, person); return picture ? response.writeHead(200, { ...HEAD, 'Content-Type': 'image/jpeg' }).end(picture) : reply(404, {}); }
      if (method === 'GET' && part === 'copy') { const copy = store.copyOf(id, person); return copy ? reply(200, copy) : reply(404, {}); }
      if (method === 'GET' && part === 'resume') { const { resume } = held.packet() || {}; return resume ? response.writeHead(200, { ...HEAD, 'Content-Type': resume.type }).end(Buffer.from(resume.base64, 'base64')) : reply(404, {}); }
      if (method === 'POST' && part === 'code') {   // typed by them on our page, never written down
        const session = runner.sessions.get(id); return reply(200, session?.code?.(await body(request, 300)) || { ok: false, reason: 'closed' });
      }
      if (method === 'POST' && part === 'again') {   // a new code, or once more after an end where nothing was sent. Same job, same answers. One that is over may still be closing its browser: that is waited for
        const session = runner.sessions.get(id);
        if (session) { if (!store.engine.DONE.has(session.job.step)) { const got = await session.newCode(); if (!got.ok) return reply(200, got); } for (const end = Date.now() + 10000; Date.now() < end && runner.sessions.get(id); ) await new Promise((done) => setTimeout(done, 100)); }
        return reply(200, runner.sessions.get(id) ? { ok: false, reason: 'busy' } : await store.restart(person, id));
      }
      if (method === 'POST' && part === 'stop') { const got = store.stop(person, id); look(person, id); return reply(200, got); }
      if (method === 'POST' && part === 'live') {
        if (!held.row.live || !runner.sessions.get(id)?.holding) return reply(200, { ok: false, reason: 'closed' });
        way(id, request.headers['x-way']);
        const session = runner.sessions.get(id); if (session?.way && ways) { session.way = ways.get(id) || session.way; if (session.job.codeStep) { session.job.codeStep.till = session.way.until; session.save({ wait: 'live', live: runner.address }); } }   // more time, the same way
        for (const [old, each] of tickets) if (each.until < Date.now() || each.job === id) tickets.delete(old);   // the newest key ends the one before
        const key = randomBytes(32).toString('base64url'); tickets.set(sha(key), { person, job: id, until: Date.now() + TICKET });
        return reply(200, { ok: true, key });
      }
      if (method === 'POST' && part === 'answer') {
        const said = await body(request, 60000), got = store.answer(person, id, said);
        if (got.ok && said.remember === true && typeof said.answer === 'string' && !asksAboutUs(said.ask) && (got.emptied || !theirs(said.ask))) { const { kind, options } = held.job.card.asks.find(({ ask }) => ask === said.ask), fact = said.facts && typeof said.facts === 'object' && !Array.isArray(said.facts) && JSON.stringify(said.facts).length < 2000 && Object.keys(said.facts).length ? said.facts : null;
          for (const each_ of files) { const kept = each_.kept(person);
          // one place for one thing: what is a setting is kept as that setting, exactly as the setup keeps it, and never a second time under one form's words
          if (got.emptied) { const facts = { ...kept.facts, ...fact }; each_.keep(person, { ...kept, facts, emptied: emptied(kept, facts, { facts: fact || {} }, store.now()), gone: { ...kept.gone, [said.ask]: store.now() }, answers: (kept.answers || []).filter(({ ask }) => ask !== said.ask) }); }
          else if (fact) each_.keep(person, { ...kept, me: { profile: {}, approved: 0, ...kept.me }, facts: { ...kept.facts, ...fact }, emptied: emptied(kept, { ...kept.facts, ...fact }, { facts: fact }, store.now()), answers: (kept.answers || []).filter(({ ask }) => ask !== said.ask) });
          else each_.keep(person, { ...kept, answers: [...(kept.answers || []).filter(({ ask }) => ask !== said.ask), { ask: said.ask, answer: said.answer, options, kind }].slice(-60) }); } }
        return reply(200, { ...got, job: card(store.one(id, person)) });
      }
      if (method === 'POST' && part === 'send') {
        const said = await body(request, 300000), { agreements, said: given = [], vows = [] } = store.cardOf(held), before = new Map(vows);
        clock(person, said.tz);
        const next = today(person) >= limit ? store.nextDay(person) : 0;
        if (next && said.tomorrow !== true) return reply(200, { ok: false, reason: 'daily', next, job: card(held) });
        if (next && held.row.step === 'filling') { const open = runner.sessions.get(id); open?.park(); await open?.ended; }   // its page is still open for them. It closes, and comes back on their next day
        const yes = store.kept(person).standing?.on === true, agreed = agreements.map((each, i) => said.agreed?.[i] ?? before.get(i) ?? (each.standing && yes ? true : undefined));
        const sent = await store.send(person, id, { seal: said.seen, answers: { ...Object.fromEntries(given), ...said.answers }, agreed });
        if (sent.ok && next) store.later(person, id, next);
        return reply(200, sent.ok ? { ok: true, ...(next ? { from: next } : {}) } : { ok: false, reason: sent.reason, job: card(store.one(id, person)) });
      }
      reply(404, {});
    } catch (error) { if (response.headersSent) response.end(); else reply(/size|JSON|body|Unexpected/.test(error.message) ? 400 : 500, { ok: false, reason: 'fields' }); }
  });
  return { server, cards: (person) => store.all('select * from jobs where person = ?', person).map((row) => card(store.read(row))), listen: (at) => new Promise((done, no) => { server.once('error', no); server.listen(at, () => done(server)); }), stop: () => { server.closeAllConnections(); server.close(); } };
}
