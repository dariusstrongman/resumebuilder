import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, fake, application, FACTS, sleep, until } from './kit.mjs';
import { aboutThem } from '../src/apply-sends.mjs';
import { Autopilot, VERSION, WORDS } from '../src/autopilot.mjs';
import { queueOf } from '../src/autopilot-queue.mjs';
import { searchList } from '../src/autopilot-search.mjs';
import { browsers } from '../src/boxes.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door } from '../src/door.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Runner } from '../src/runner.mjs';
import { Store } from '../src/store.mjs';

// The whole way in practice: door, dashboard, Autopilot, the real line, the real runner with its browsers, and companies that only exist here.
// 3 invented people, 30 invented jobs. No outside address is ever dialed: every way ends at the fake company
const { ANSWERS } = fake.world, SITE = 'https://www.atshack.com';
export const ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222', CAT = '33333333-3333-4333-8333-333333333333', NAMES = { [ANN]: 'Ann', [BEN]: 'Ben', [CAT]: 'Cat' };
export const N = (i) => 760000 + +i;
const add = (html) => ({ tail: `<script>addEventListener("load", () => { const b = document.querySelector("form button[type=submit]"); b.insertAdjacentHTML("beforebegin", ${JSON.stringify(html)}); });</script>` });
const field = (ask, id = 'zz' + ask.length) => add(`<label for=${id}>${ask}*</label><input id=${id} required>`);
// [match, what is special about the posting, what the form does]
export const JOBS = {
  1: [98], 2: [97], 3: [96, { company: 'Harbor Co 1, Inc.' }], 4: [95, {}, field('How many warehouses have you run')], 5: [94, {}, field('Have you ever been convicted of a felony?')], 6: [93, {}, field('Signature')],
  7: [92, {}, add('<label><input type=checkbox id=rel required> I release the company from any claim and agree to arbitration*</label>')], 8: [91, {}, { code: '12AB34CD' }], 9: [90, {}, { closed: true }], 10: [89, {}, { go: 'thanks', thanks: '<h1>Hello</h1>' }],
  11: [88], 12: [87, { pay_min: null, pay_max: null, pay_unit: null }], 13: [86, { shift: null, kind: null }], 14: [99, { pay_min: 12, pay_max: 15 }], 15: [99, { shift: 'Nights' }], 16: [99, { kind: 'Part time' }], 17: [99, { miles: 80 }], 18: [99, { title: 'Senior Dispatch Coordinator' }],
  19: [99, { company: 'Badger Freight LLC' }], 20: [40], 21: [99, { system: 'workday', url: 'https://acme.wd5.myworkdayjobs.com/x/job/760021' }], 22: [99, { step: 2 }], 23: [99], 24: [78], 25: [76], 26: [75], 27: [85], 28: [84], 29: [83], 30: [99, {}, { status: 403 }] };
const box = (text) => add(`<label><input type=checkbox id=bx required> ${text}*</label>`);
// ten more for the coordinator's rules about private questions and boxes, all on Greenhouse's standard form
export const RULED = {
  31: [98], 32: [97, {}, { must: ['gender'] }], 33: [96, {}, box('I certify that the information in this application is true and complete.')], 34: [95, {}, box('I certify that my information is true and I agree to be contacted by text message.')],
  35: [94, {}, field('Type your full name as your signature')], 36: [93, {}, box('I consent to a background check.')], 37: [92, {}, box('I understand that employment is at-will.')], 38: [91, {}, box('I agree to binding arbitration.')], 39: [90, {}, box('I agree to the terms and conditions.')],
  40: [89, {}, add('<label for=dis>Do you have a disability? (required)</label><input id=dis>')],
  41: [88, {}, box(`I certify that ${'all of the information, answers and statements '.repeat(4)}I have provided in this application are true and complete to the best of my knowledge. I also agree to arbitration`)], 42: [87, {}, box('I certify that my information is true. <a href=/terms>Terms</a>')] };
export const rows = (only = Object.keys(JOBS)) => only.map(Number).map((i) => { const [pct, more = {}] = JOBS[i] || RULED[i]; return { id: N(i), title: 'Dispatch Coordinator', company: 'Harbor Co ' + i, place: 'Tacoma, WA', remote: false, miles: 5, pay_min: 24, pay_max: 29, pay_unit: 'hour', kind: 'Full time', shift: 'Days', pct, system: 'greenhouse', step: 1, url: `https://job-boards.greenhouse.io/acme${i}/jobs/${N(i)}`, ...more }; });
export const RULES = { titles: [{ title: 'dispatch coordinator', level: 'entry' }], place: 'Tacoma, WA', miles: 25, remote: 'also', pay: 20, pay_unit: 'hour', shifts: ['day'], hours: ['full'], skip: ['Badger Freight'], match: 60, mode: 'auto', most: 20 };

export async function practice({ slots = 3, maxDay = 25, pace = 300, every = 700, port = 0, who, whole = false } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-run-')), at = (name) => path.join(dir, name), secret = randomBytes(32).toString('hex'), box = new Box(randomBytes(32).toString('hex')), errors = [], notes = [];
  // Greenhouse's form without its questions about the person (self-identification, accommodations): each of them stops an application, and that has its own job here (5)
  const standard = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../../extension/tests/apply/sites/greenhouse/shapes.json')))['greenhouse-19'], shape = JSON.parse(JSON.stringify(standard)); shape.fields = shape.fields.filter(({ label, section }) => !aboutThem(`${label} ${section || ''}`));
  for (const [i, [, , plan]] of Object.entries(JOBS)) company.plan[N(i)] = { ...(whole ? {} : { shape }), ...plan };
  for (const [i, [, , { must = [], ...plan } = {}]] of Object.entries(RULED)) { const all = JSON.parse(JSON.stringify(standard)); for (const each of all.fields) if (must.includes(each.id)) each.required = true; company.plan[N(i)] = { shape: all, ...plan }; }
  const w = { company, dir, errors, notes, accounts: { plan: true, locked: false, mark: true }, jobs: (list) => fs.writeFileSync(at('jobs.json'), JSON.stringify(list)), switch: (said) => fs.writeFileSync(at('autopilot.json'), JSON.stringify(said)), lane: (systems) => fs.writeFileSync(at('lane.json'), JSON.stringify({ systems })) };
  w.jobs(rows()); w.switch({ on: true, systems: { greenhouse: true }, people: [ANN, BEN, CAT] }); w.lane(['greenhouse']);
  const open = (name) => new Store(at(name), box, engine, { switches: { greenhouse: { server: 'on', why: 'practice' } }, modes: { review: { open: true } }, stopFile: at('STOP'), laneFile: at('lane.json'), lease: 6000, rulesDaily: maxDay });
  w.store = open('practice.db'); w.other = open('queue.db');
  const inner = path.join(os.tmpdir(), `in-${randomBytes(4).toString('hex')}.sock`), oops = (error) => errors.push(String(error.stack || error));
  w.boot = async ({ autopilot = true } = {}) => {
    const mine = new Map(); w.ways = mine; w.pilot = autopilot ? new Autopilot({ file: at('autopilot-practice.db'), box, queue: queueOf(w.store, w.other, (person) => w.web.cards(person)), search: searchList(at('jobs.json')), switchFile: at('autopilot.json'), maxDay, pace, error: oops }) : null;
    w.store.mayGo = autopilot ? (person, id) => w.pilot.mayGo(person, id) : undefined;
    w.runner = new Runner({ store: w.store, engine, chromium: browsers() || chromium, ways: (id) => mine.get(id) || null, trust: 'fake', name: 'dash', slots, perHost: slots, mostWaiting: 2, holdMs: 45000, temp: at('temp'), sandbox: process.getuid?.() !== 0, hooks: { error: oops } });
    w.web = dashboard({ store: w.store, beside: w.other, pilot: w.pilot, runner: w.runner, secret, ways: mine, limit: maxDay }); fs.rmSync(inner, { force: true }); await w.web.listen(inner); w.runner.start(); if (every) w.pilot?.begins(every);
  };
  // nobody says goodbye: the browsers are gone, and a new server starts on the same files
  w.kill = async (how) => { const { runner } = w; w.pilot?.ends(); runner.going = false; clearInterval(runner.beat); const all = [...runner.sessions.values()]; for (const each of all) { each.gone = 'killed'; clearInterval(each.clock); } w.web.stop(); await Promise.all(all.map((each) => each.browser?.close().catch(() => {}))); w.pilot?.db.close(); await w.boot(how); };
  await w.boot();
  w.front = door({ who: who || (async (token) => NAMES[token] ? { id: token, chosen: true } : null), runner: inner, secret, real: true, ports: true, folder: dir, dial: async () => net.connect(company.port, '127.0.0.1'), accountsMs: 1000, accounts: async (ids) => { if (!w.accounts) throw new Error('nobody answers'); return Object.fromEntries(ids.map((id) => [id, w.accounts[id] || w.accounts])); }, note: (what) => notes.push(what) });
  await w.front.listen(port); w.port = w.front.server.address().port;
  w.call = (person, method, where, said) => new Promise((done, no) => { const data = said === undefined ? null : Buffer.from(JSON.stringify(said)), to = http.request({ host: '127.0.0.1', port: w.port, path: '/apply/' + where, method, headers: { authorization: 'Bearer ' + person, origin: SITE, 'x-forwarded-for': '9.9.9.' + person[0], ...(data ? { 'content-length': data.length } : {}) } }, (reply) => { const all = []; reply.on('data', (part) => all.push(part)); reply.on('end', () => { try { done({ status: reply.statusCode, ...JSON.parse(Buffer.concat(all)) }); } catch (error) { no(error); } }); }); to.on('error', no); to.end(data); });
  const { resume, resumeText, country } = application('greenhouse', 1); w.kit = { profile: {}, resume, resumeText, country, tz: 'America/Los_Angeles' };
  // the setup and the first run, exactly as the page does it
  w.begin = async (person, rules = {}, facts = FACTS, picked = false) => {
    await w.call(person, 'PUT', 'me', { me: { profile: {}, facts, picked } }); await w.call(person, 'PUT', 'answers', { answers: ANSWERS.greenhouse });
    const put = await w.call(person, 'PUT', 'autopilot', { rules: { ...RULES, ...rules }, kit: w.kit }), first = await w.call(person, 'POST', 'autopilot/first', {}), state = await w.call(person, 'GET', 'autopilot'), start = await w.call(person, 'POST', 'autopilot/start', { words: state.words, version: state.version });
    return { put, first, state, start };
  };
  w.log = (person) => w.call(person, 'GET', 'autopilot/log');
  w.ended = (person, test, ms = 240000) => until(async () => { await sleep(1000); const log = await w.log(person); return test(log) && log; }, ms);
  w.got = (i) => company.count(N(i)); w.all = () => Object.keys(JOBS).filter((i) => w.got(i)).map((i) => [+i, w.got(i)]);
  // a day later for everything on disk, so nobody has to wait for midnight
  w.tomorrow = () => { const DAY = 86400000; w.pilot.run('update picks set at = at - ?, ended_at = ended_at - ?', DAY, DAY); w.pilot.run('update riders set next_at = 0'); w.store.run('update claims set at = at - ?', DAY); w.pilot.asked.clear(); w.pilot.found.clear(); };
  w.shut = async () => { w.pilot?.ends(); await w.runner.stop(); w.web.stop(); w.front.stop(); company.stop(); w.pilot?.db.close(); w.store.db.close(); w.other.db.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
export { VERSION, WORDS };
// node autopilot-world.mjs PORT: stays open for the page. The sign-in is the person's number as the token
if (process.argv[1] === import.meta.filename) { const w = await practice({ port: +process.argv[2] || 8791, every: 2000, pace: 5000 }); console.log(JSON.stringify({ port: w.port, people: NAMES })); process.on('SIGTERM', async () => { await w.shut(); process.exit(0); }); }
