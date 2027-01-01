// apply_world.mjs (12-30): the dashboard with "Jobs for you" and applying switched on, on this computer only: invented jobs in a real Postgres in this process, an invented
// person, and the stand-in for our apply server. For the preview (scripts/apply_preview.mjs), the test and the pictures. Nothing leaves this computer.
import { readFileSync } from 'node:fs';
import { world } from '../dashboard_world.mjs';
import { at, database } from './local.mjs';
import { applyStub } from './apply_stub.mjs';
import { PEOPLE, tables } from './people.mjs';
const FIRMS = ['Northgate Home & Garden', 'Harbor & Pine', 'Copper Lane', 'Fieldhouse Outdoor', 'Willow Market', 'Juniper Row', 'Oak & Ember', 'Bramble Books', 'Tilden Supply', 'Marlow Kitchen', 'Larkspur Home', 'Pepperell Shoes', 'Quill & Paper', 'Sundry Lane', 'Hollis Hardware'];
const TOWNS = [['Dallas', 32.79, -96.77], ['Plano', 33.03, -96.69], ['Irving', 32.81, -96.95], ['Frisco', 33.16, -96.82], ['Garland', 32.91, -96.63]], TITLES = ['Store Manager', 'Assistant Store Manager', 'Retail Store Manager', 'Store Team Manager'], SYSTEMS = ['greenhouse', 'workday', 'lever', 'icims', 'smartrecruiters'];
const NEEDS = ['Requirements\n2 years of retail experience\nCash handling, scheduling, inventory management and payroll\nVisual merchandising and Microsoft Excel\nP&L reporting', 'Requirements\nSpanish, cash handling, POS systems\nLoss prevention\nHigh school diploma or GED', 'Requirements\nVisual merchandising, scheduling, customer service\nP&L reporting', 'Requirements\nWorkday, KPI reporting, scheduling\nCustomer service and coaching\nForklift certification'];
export const LONG = 'Senior Assistant Store Manager for Home, Garden and Seasonal Departments, Evenings and Weekends (Bilingual Spanish Preferred)';
export function madeUp(many = 24) {
  const day = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
  return Array.from({ length: many }, (_, i) => { const [city, lat, lon] = TOWNS[i === 4 ? 0 : (i * 2) % 5], paid = i % 3 !== 2; return { id: 1000 + i, mark: i, title: i === 4 ? LONG : TITLES[i % 4], company: i === 4 ? 'Whitcombe, Ashgrove and Fennimore Family Department Stores of North Texas' : FIRMS[i % 15] + (i >= 15 ? ' ' + ['North', 'South', 'West', 'East'][Math.floor(i / 15) % 4] + (i >= 60 ? ' ' + Math.floor(i / 15) : '') : ''), city, state: 'TX', lat, lon, remote: false,
    pay_min: paid ? (i % 2 ? 21 : 56000 + (i % 10) * 500) : null, pay_max: paid ? (i % 2 ? 24.5 : 64000 + (i % 10) * 500) : null, pay_unit: paid ? (i % 2 ? 'hour' : 'year') : null, family: 'store-manager', system: i === 7 ? 'smallsite' : SYSTEMS[i % 5], url: i % 5 === 0 ? 'https://job-boards.greenhouse.io/madeup/jobs/' + (100000 + i) : 'https://jobs.example.com/' + i, posted: day(Math.floor(i / 2) % 28), needs: NEEDS[i % 4], posting: NEEDS[i % 4], kind: i % 2 ? 'Part time' : 'Full time', shift: null }; });
}
/** the newest first, whatever the match says (why: asLive in looks.mjs) */
export const steady = (a, body) => { if (body.action === 'list' && a.body && a.body.jobs) a.body.jobs.sort((x, y) => (y.posted || '').localeCompare(x.posted || '') || x.id - y.id); return a; };
let db = null; const gone = new Set();
/** o: { many, stub options, stub, port, inject, before(d) } -> the world, with w.stub, w.gone (closed postings) */
export async function applyWorld(o = {}) {
  const many = o.many ?? 24, key = many + ''; if (!db) { db = await database({ stillOpen: async (u) => (gone.has(u) ? 'closed' : 'open') }); await db.on(true); }
  if (db.key !== key) { if (db.ids) await db.rpc('job_feed_drop', { p_ids: db.ids }); const jobs = madeUp(many); for (let i = 0; i < jobs.length; i += 100) await db.rpc('job_feed_put', { p: jobs.slice(i, i + 100) }); db.ids = jobs.map((j) => j.id); db.key = key; }
  gone.clear(); await db.sql('update job_feed_jobs set closed_at = null, checked_at = null');
  const p = PEOPLE.pro; await db.person(p); await db.ask(p.id, { action: 'save', prefs: p.search }); const stub = o.stub || applyStub(o); stub.pdf = readFileSync(at('tests/papers/one-page.pdf'));
  const t = tables(p); t.user.app_metadata = { job_feed: true, ...(o.unmarked ? {} : { apply: true }) }; if (o.seed) o.seed(t);
  const ask = async (b) => steady(await db.ask(p.id, b), b);
  const w = await world({ ...t, port: o.port, inject: '<script>Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" });window.ATS_ASK_FEW = 99;window.ATSPaperBase = "/assets/vendor/pdfjs-3.11.174/"</script>' + (o.inject || ''), apply: (...a) => stub.answer(...a), feed: o.feed ? (b) => o.feed(b, ask) : ask });
  return Object.assign(w, { stub, gone, page: w.url + '/account.html#feed' });
}
export const shut = async () => { if (db) await db.close(); db = null; };
