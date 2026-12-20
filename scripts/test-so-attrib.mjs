// test-so-attrib.mjs (12-20): whole-class check for SelfOperate sales attribution on atshack.com.
// 1) every served page loads /assets/so-attrib.js inside <head> (a landing on any page saves the tag);
// 2) the script, run on planted inputs: first touch kept, 30-day expiry, clean-up rules, only n8n checkout calls change,
//    no tag = byte-identical requests.   Run: node scripts/test-so-attrib.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execSync } from 'node:child_process';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
let fails = 0;
const ok = (cond, name) => { if (!cond) { fails++; console.log('FAIL ' + name); } };

const SKIP = ['assets/menubar.html', 'email-templates/', 'extension/'];
const pages = execSync('git ls-files "*.html"', { cwd: root, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean)
  .filter((f) => !SKIP.some((s) => f.startsWith(s)));
for (const f of pages) {
  const s = fs.readFileSync(path.join(root, f), 'utf8');
  const head = (s.match(/<head[\s\S]*?<\/head>/i) || [''])[0];
  ok(/<script src="\/assets\/so-attrib\.js"><\/script>/.test(head), `page loads so-attrib.js in <head>: ${f}`);
}
ok(pages.length > 50, 'found the site pages');

const code = fs.readFileSync(path.join(root, 'assets/so-attrib.js'), 'utf8');
const N8N = 'https://n8n.stromation.com/webhook/resume-tailor';
function boot(search, store = {}, now = 1_800_000_000_000) {
  const calls = [];
  const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const win = { localStorage: ls, location: { search }, fetch: (u, i) => { calls.push([u, i]); return Promise.resolve(); } };
  const ctx = { window: win, localStorage: ls, location: win.location, URLSearchParams, JSON, Date: { now: () => now }, Object, String, Array };
  ctx.window.window = win;
  vm.runInNewContext(code, ctx);
  return { win, store, calls, send: (u, body) => { win.fetch(u, { method: 'POST', body: JSON.stringify(body) }); return calls.length ? JSON.parse(calls[calls.length - 1][1].body) : null; } };
}

// capture
let p = boot('?utm_source=SelfOperate&utm_campaign=alex-j12&so=job_123');
let t = JSON.parse(p.store['atshack.so_attrib']);
ok(t.so_src === 'selfoperate' && t.so_campaign === 'alex-j12' && t.so === 'job_123', 'utm link is saved, lower-cased');
let b = p.send(N8N, { mode: 'tailor', a: 1 });
ok(b.so_src === 'selfoperate' && b.so_campaign === 'alex-j12' && b.so === 'job_123' && b.a === 1, 'Tailor checkout carries the tag');
ok(p.send('https://n8n.stromation.com/webhook/builder-pay-v2', { action: 'create_session' }).so === 'job_123', 'Builder $1 checkout carries the tag');
ok(p.send(N8N, { mode: 'buy_pack' }).so_src === 'selfoperate', '10-pack checkout carries the tag');
ok(p.send(N8N, { mode: 'create_subscription' }).so_src === 'selfoperate', 'Pro checkout carries the tag');
ok(!('so_src' in p.send(N8N, { mode: 'tailor_result' })), 'non-checkout n8n call unchanged');
p.win.fetch('https://abc.supabase.co/rest/v1/x', { method: 'POST', body: '{"mode":"tailor"}' });
ok(p.calls[p.calls.length - 1][1].body === '{"mode":"tailor"}', 'non-n8n request unchanged');
p.win.fetch(N8N, { method: 'POST', body: 'not json' });
ok(p.calls[p.calls.length - 1][1].body === 'not json', 'non-JSON body unchanged');
ok(p.send(N8N, { mode: 'tailor', so_src: 'other' }).so_src === 'other', 'a tag already in the body is kept');

// first touch, expiry
const store = {};
boot('?so_src=selfoperate&so=first', store, 1_000);
boot('?utm_source=google&so=second', store, 2_000);
ok(JSON.parse(store['atshack.so_attrib']).so === 'first', 'first touch wins inside 30 days');
p = boot('', store, 1_000 + 30 * 864e5 + 1);
ok(!('so_src' in p.send(N8N, { mode: 'tailor' })) && !store['atshack.so_attrib'], 'tag expires after 30 days');
boot('?utm_source=google', store, 1_000 + 31 * 864e5);
ok(JSON.parse(store['atshack.so_attrib']).so_src === 'google', 'new first touch after expiry');

// clean-up rules and no-tag identity
p = boot('?utm_source=%3Cscript%3E&so=x');
ok(!p.store['atshack.so_attrib'], 'bad source is not saved');
p = boot('?utm_source=selfoperate&utm_campaign=a%20b&so=bad%20id');
t = JSON.parse(p.store['atshack.so_attrib']);
ok(t.so_campaign === '' && t.so === '', 'bad campaign / job id dropped');
b = p.send(N8N, { mode: 'tailor' });
ok(!('so' in b) && !('so_campaign' in b), 'empty fields are not sent');
p = boot('');
const body = JSON.stringify({ mode: 'tailor', x: [1, 2] });
p.win.fetch(N8N, { method: 'POST', body });
ok(p.calls[0][1].body === body, 'no tag = byte-identical request');

console.log(fails ? `so-attrib: ${fails} FAIL` : `so-attrib: all checks pass (${pages.length} pages)`);
process.exit(fails ? 1 : 0);
