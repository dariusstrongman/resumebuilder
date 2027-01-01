// Check attribution on every served page and exercise checkout and grader email with planted visits.
// Run: node scripts/test-so-attrib.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
let fails = 0;
const ok = (cond, name) => { if (!cond) { fails++; console.log('FAIL ' + name); } };

const SKIP = ['reports/', 'assets/menubar.html', 'email-templates/', 'extension/', 'order.html'];     // order.html is a private page: no visit counting there (test-order-page.mjs checks that)
const pages = execSync('git ls-files "*.html"', { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
  .filter((f) => !SKIP.some((s) => f.startsWith(s)));
for (const f of pages) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  const head = (s.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  ok(/<script src="\/assets\/so-attrib\.js"><\/script>/.test(head), `page loads so-attrib.js in <head>: ${f}`);
}
ok(pages.length > 50, 'found the site pages');

const code = fs.readFileSync(path.join(root, 'assets/so-attrib.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const N8N = 'https://n8n.stromation.com/webhook/resume-tailor';
const GRADER = 'https://jjiizicwjldusuteffnb.supabase.co/functions/v1/grader-relay';
const FT_KEY = 'atshack.first_touch';
const NOW = 1_800_000_000_000;
const DAY = 864e5;
function boot(search, store = {}, now = NOW, { referrer = '', land = '/', navigator = {} } = {}) {
  const calls = [];
  const elements = {};
  const win = {
    localStorage: {
      getItem: (key) => store[key] ?? null,
      setItem: (key, value) => { store[key] = String(value); },
      removeItem: (key) => { delete store[key]; },
    },
    location: new URL(land + search, 'https://www.atshack.com'),
    addEventListener() {}, document: { documentElement: { style: { setProperty() {} }, setAttribute() {}, removeAttribute() {} }, referrer, getElementById: (id) => elements[id] ?? null, querySelectorAll: () => [], addEventListener() {} },
    navigator, URL, URLSearchParams, Date: { now: () => now }, setInterval() {}, MutationObserver: class { observe() {} disconnect() {} },
    SelfOperate: { existing: true },
    fetch: (url, init) => { calls.push([url, init]); return new Promise(() => {}); },
  };
  win.window = win;
  const ctx = vm.createContext(win);
  vm.runInContext(code, ctx);
  return {
    win, store, calls,
    send(url, body) {
      win.fetch(url, { method: 'POST', body: JSON.stringify(body) });
      return JSON.parse(calls.at(-1)[1].body);
    },
    sendGrader() {
      vm.runInContext(app, ctx);
      elements.graderEmailCapture = {};
      elements.graderEmailInput = { value: 'visitor@example.com' };
      elements.graderEmailBtn = { querySelector: () => null };
      win.ATSEmail = { validateField: () => true };
      win._graderLastResult = { score: 80 };
      win._graderResumeText = 'Sample resume';
      win.sendGraderReport('visitor@example.com');
      return calls.at(-1);
    },
  };
}

// capture
let p = boot('?utm_source=SelfOperate&utm_medium=Email&utm_campaign=alex-j12&so=job_123');
let t = JSON.parse(p.store['atshack.so_attrib']);
ok(t.so_src === 'selfoperate' && t.so_campaign === 'alex-j12' && t.so === 'job_123', 'utm link is saved, lower-cased');
const taggedFt = { src: 'selfoperate', med: 'email', camp: 'alex-j12', land: '/' };
let b = p.send(N8N, { mode: 'tailor', a: 1 });
ok(b.so_src === 'selfoperate' && b.so_campaign === 'alex-j12' && b.so === 'job_123' && b.a === 1, 'Tailor checkout preserves legacy tags and payload');
ok(JSON.stringify(b.ft) === JSON.stringify(taggedFt), 'Tailor checkout sends the cleaned first touch');
b = p.send('https://n8n.stromation.com/webhook/builder-pay-v2', { action: 'create_session' });
ok(b.so === 'job_123' && b.ft?.src === 'selfoperate', 'Builder $1 checkout carries both tags');
b = p.send(N8N, { mode: 'buy_pack' });
ok(b.so_src === 'selfoperate' && b.ft?.src === 'selfoperate', '10-pack checkout carries both tags');
b = p.send(N8N, { mode: 'create_subscription' });
ok(b.so_src === 'selfoperate' && b.ft?.src === 'selfoperate', 'Pro checkout carries both tags');
b = p.send(N8N, { mode: 'tailor_result' });
ok(!('so_src' in b) && !('ft' in b), 'non-checkout n8n call unchanged');
p.win.fetch('https://abc.supabase.co/rest/v1/x', { method: 'POST', body: '{"mode":"tailor"}' });
ok(p.calls[p.calls.length - 1][1].body === '{"mode":"tailor"}', 'non-n8n request unchanged');
p.win.fetch(N8N, { method: 'POST', body: 'not json' });
ok(p.calls[p.calls.length - 1][1].body === 'not json', 'non-JSON body unchanged');
b = p.send(N8N, { mode: 'tailor', so_src: 'other', so: 'other_job' });
ok(b.so_src === 'other' && b.so === 'other_job' && !('so_campaign' in b) && b.ft?.src === 'selfoperate', 'an existing legacy tag is kept and first touch is added');

// first touch, expiry
const store = {};
boot('?so_src=selfoperate&so=first', store, 1_000);
boot('?utm_source=google&so=second', store, 2_000);
ok(JSON.parse(store['atshack.so_attrib']).so === 'first', 'first touch wins inside 30 days');
p = boot('', store, 1_000 + 30 * 864e5 + 1);
ok(!('so_src' in p.send(N8N, { mode: 'tailor' })) && !store['atshack.so_attrib'], 'tag expires after 30 days');
boot('?utm_source=google', store, 1_000 + 31 * 864e5);
ok(JSON.parse(store['atshack.so_attrib']).so_src === 'google', 'new first touch after expiry');

// Legacy clean-up rules.
p = boot('?utm_source=%3Cscript%3E&so=x');
ok(!p.store['atshack.so_attrib'], 'bad source is not saved');
p = boot('?utm_source=selfoperate&utm_campaign=a%20b&so=bad%20id');
t = JSON.parse(p.store['atshack.so_attrib']);
ok(t.so_campaign === '' && t.so === '', 'bad campaign / job id dropped');
b = p.send(N8N, { mode: 'tailor' });
ok(!('so' in b) && !('so_campaign' in b), 'empty fields are not sent');

// First touch on a tagged landing, then a visit with different tags.
const landing = '/resume-grader.html';
const ftStore = {};
p = boot('?utm_source=%20Google%20&utm_medium=CPC&utm_campaign=Spring%2BSale', ftStore, NOW, { land: landing });
const utmFt = { src: 'google', med: 'cpc', camp: 'spring+sale', land: landing };
ok(JSON.stringify(p.win.SelfOperate.firstTouch()) === JSON.stringify(utmFt), 'UTMs and landing are exposed without the timestamp');
ok(p.win.SelfOperate.existing && p.win.soFirstTouch === p.win.SelfOperate.firstTouch, 'the namespace is preserved and the verifier alias shares the accessor');
t = JSON.parse(ftStore[FT_KEY]);
ok(t.t === NOW && t.src === 'google' && t.med === 'cpc' && t.camp === 'spring+sale' && t.land === landing, 'first touch is stored separately with its timestamp');
p = boot('?utm_source=Bing&utm_medium=paid&utm_campaign=second', ftStore, NOW + DAY, { land: '/pricing.html' });
ok(JSON.stringify(p.win.SelfOperate.firstTouch()) === JSON.stringify(utmFt) && ftStore[FT_KEY] === JSON.stringify(t), 'the first landing wins on the second visit');
p = boot('?utm_source=Bing', ftStore, NOW + 31 * DAY, { land: '/pricing.html' });
t = JSON.parse(ftStore[FT_KEY]);
ok(t.src === 'bing' && t.t === NOW + 31 * DAY && t.land === '/pricing.html', 'a 31-day-old touch is replaced');

// Referrers, including direct and returning visitors.
p = boot('', {}, NOW, { land: landing, referrer: 'https://example.org/search?q=private#fragment' });
const referredFt = { ref: 'https://example.org/search', land: landing };
ok(JSON.stringify(p.win.SelfOperate.firstTouch()) === JSON.stringify(referredFt), 'outside referrer keeps only its origin and path');
b = p.send(N8N, { mode: 'tailor' });
ok(!('so_src' in b) && b.ft?.ref === referredFt.ref, 'checkout sends first touch without a legacy tag');
for (const referrer of ['https://atshack.com/page?utm_source=google', 'http://www.atshack.com/previous', 'https://guide.atshack.com/subpage']) {
  p = boot('', {}, NOW, { referrer });
  ok(JSON.stringify(p.win.SelfOperate.firstTouch()) === '{"land":"/"}', `same-site referrer is omitted (${referrer})`);
}
p = boot('');
ok(p.send(N8N, { mode: 'tailor' }).ft?.land === '/', 'direct visitor checkout carries the landing');

// Privacy signals suppress first touch while preserving legacy attribution.
for (const navigator of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) {
  p = boot('?utm_medium=email', {}, NOW, { navigator });
  ok(Object.keys(p.store).length === 0 && p.win.SelfOperate.firstTouch() === null, 'privacy signal leaves first-touch storage empty');
  const body = '{ "mode": "tailor", "x": [1, 2] }';
  p.win.fetch(N8N, { method: 'POST', body });
  ok(p.calls[0][1].body === body, 'checkout with no attribution is byte-identical');
  p = boot('?utm_source=selfoperate&so=Job_123', { [FT_KEY]: ftStore[FT_KEY] }, NOW + 31 * DAY, { navigator });
  b = p.send(N8N, { mode: 'tailor' });
  ok(b.so === 'Job_123' && !('ft' in b) && p.store[FT_KEY] === ftStore[FT_KEY], 'privacy signal suppresses stored ft while keeping legacy attribution');
}

// Clean both captured data and preexisting storage before sending.
p = boot('?utm_source=%3Cscript%3E&utm_medium=a%20b&utm_campaign=%2Bstart', {}, NOW, { referrer: 'ftp://example.org/path' });
ok(JSON.stringify(p.win.SelfOperate.firstTouch()) === '{"land":"/"}', 'invalid URL tags and non-HTTP referrers are omitted');
p = boot('', { [FT_KEY]: JSON.stringify({ src: ' ABC '.repeat(12), med: 'B'.repeat(60), camp: 'C'.repeat(70), ref: 'https://example.org/a?private', land: '/' + 'd'.repeat(130), extra: 'field', t: NOW }) });
b = p.send(N8N, { mode: 'tailor' });
ok(JSON.stringify(b.ft) === JSON.stringify({ med: 'b'.repeat(40), camp: 'c'.repeat(60), land: '/' + 'd'.repeat(119) }), 'stored ft is cleaned, truncated and limited to contract fields');
p = boot('', { [FT_KEY]: JSON.stringify({ src: '<script>', med: 'x y', camp: '+bad', ref: 'javascript:alert(1)', land: 'no-slash', t: NOW }) });
ok(p.win.SelfOperate.firstTouch() === null && !('ft' in p.send(N8N, { mode: 'tailor' })), 'an entirely invalid touch is omitted');

// Simulate an older app.js that sends the grader email without first touch.
p = boot('?utm_source=SelfOperate&utm_medium=Email&utm_campaign=alex-j12&so=job_123');
const graderBody = { mode: 'grade-email', email: 'visitor@example.com' };
b = p.send(GRADER, graderBody);
ok(JSON.stringify(b) === JSON.stringify({ ...graderBody, ft: taggedFt }), 'fetch wrapper adds only cleaned first touch to the grader email POST');

const graderPassthrough = [
  [GRADER, 'POST', '{ "mode": "tailor" }', 'a different grader mode'],
  [GRADER, 'POST', '{ "mode": "grade-email", "ft": { "src": "existing" } }', 'existing grader first touch'],
  [GRADER, 'POST', '{ "mode": "grade-email", "ft": null }', 'explicitly null grader first touch'],
  [GRADER, 'PUT', '{ "mode": "grade-email" }', 'a non-POST grader request'],
  [GRADER + '?test=1', 'POST', '{ "mode": "grade-email" }', 'the grader URL with a query string'],
  [GRADER.replace('/grader-relay', '/other-function'), 'POST', '{ "mode": "grade-email" }', 'another Supabase function'],
  ['https://abc.supabase.co/functions/v1/grader-relay', 'POST', '{ "mode": "grade-email" }', 'a different Supabase host'],
];
for (const [target, method, body, label] of graderPassthrough) {
  p.win.fetch(target, { method, body });
  ok(p.calls.at(-1)[1].body === body, `fetch wrapper leaves ${label} unchanged`);
}

// Exercise the real app.js grader email call with the browser fetch stub.
p = boot('', {}, NOW, { land: landing, referrer: 'https://example.org/search?q=private' });
let [url, init] = p.sendGrader();
b = JSON.parse(init.body);
ok(url === GRADER && init.method === 'POST' && b.mode === 'grade-email' && b.email === 'visitor@example.com' && b.grade.score === 80 && b.resume === 'Sample resume' && JSON.stringify(b.ft) === JSON.stringify(referredFt), 'grader email POST carries the first touch and report');
p = boot('', {}, NOW, { navigator: { globalPrivacyControl: true } });
[, init] = p.sendGrader();
ok(!('ft' in JSON.parse(init.body)), 'grader email POST omits ft when opted out');

console.log(fails ? `so-attrib: ${fails} FAIL` : `so-attrib: all checks pass (${pages.length} pages)`);
process.exit(fails ? 1 : 0);
