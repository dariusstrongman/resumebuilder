// test-password-devices.mjs (12-31): a password change or reset signs out the other devices, and this one stays signed in.
// The REAL supabase-js runs in two separate browser contexts (two devices of one invented member) against a stand-in sign-in server on this computer.
//   node scripts/test-password-devices.mjs --lib supabase.js [--shots folder]      exit 1 on any failure
//   --lib: one file from https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2 (what the pages load), saved before the run
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, ROOT = fileURLToPath(new URL('..', import.meta.url)), SHOTS = arg('--shots');
if (!arg('--lib')) { console.log('--lib is missing, see the top of this file'); process.exit(2); }
const LIB = readFileSync(arg('--lib')), KEY = 'sb-jjiizicwjldusuteffnb-auth-token', SUPA = 'https://jjiizicwjldusuteffnb.supabase.co', NEW = 'long enough words';
const TYPES = { '.txt': 'text/plain', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 300)); } };

const site = createServer((q, s) => { let f = join(ROOT, normalize(decodeURIComponent(q.url.split('?')[0]))); if (/[\\/]$/.test(f)) f += 'index.html'; if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); s.end(readFileSync(f)); });
await new Promise((r) => site.listen(0, '127.0.0.1', r)); const URL_ = 'http://127.0.0.1:' + site.address().port;

// the stand-in: sessions live here. A token counts while its session exists, as at Supabase's /user. how: what /logout does ('ok', '500', 'drop', 'refused').
// It does NOT end other sessions by itself on a password change, so only the page's own call can.
function supabase() {
  const S = { how: 'ok', sessions: new Set(), password: 'old', log: [] }, user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'riley@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  S.start = () => { const id = randomUUID(), exp = Math.floor(Date.now() / 1000) + 3600; S.sessions.add(id); return { access_token: [b({ alg: 'HS256', typ: 'JWT' }), b({ sub: user.id, session_id: id, exp }), 'c2ln'].join('.'), refresh_token: 'r-' + id, token_type: 'bearer', expires_in: 3600, expires_at: exp, user }; };
  S.answer = async (r) => {
    const q = r.request(), u = new URL(q.url()), m = q.method(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, *', 'access-control-allow-methods': '*' };
    const say = (status, o) => r.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: o === undefined ? '' : JSON.stringify(o) });
    if (m === 'OPTIONS') return say(200, {});
    let sid = ''; try { sid = JSON.parse(Buffer.from((q.headers().authorization || '').split('.')[1], 'base64url')).session_id; } catch {}
    const gone = () => say(403, { code: 'session_not_found', error_code: 'session_not_found', msg: 'Session from session_id claim in JWT does not exist' });
    if (u.pathname === '/auth/v1/user') { if (!S.sessions.has(sid)) return gone(); if (m === 'PUT') { S.password = JSON.parse(q.postData()).password; S.log.push('password'); } return say(200, user); }
    if (u.pathname === '/auth/v1/logout') {
      S.log.push('logout ' + u.searchParams.get('scope'));
      if (S.how === 'drop') return r.abort(); if (S.how === '500') return say(500, { code: 'unexpected_failure', msg: 'x' });
      if (S.how === 'refused') { S.sessions.delete(sid); return gone(); }
      if (!S.sessions.has(sid)) return gone(); for (const x of [...S.sessions]) if (x !== sid) S.sessions.delete(x); return say(204);
    }
    if (u.pathname === '/auth/v1/token') return say(400, { code: 'refresh_token_not_found', error_code: 'refresh_token_not_found', msg: 'x' });   // no pass runs out during the test
    if (u.pathname.startsWith('/rest/v1/')) return say(200, /vnd\.pgrst\.object/.test(q.headers().accept || '') ? null : []);
    return say(200, {});
  };
  return S;
}

const browser = await chromium.launch();
for (const width of [390, 1440]) {
  async function device(S, session) {
    const c = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, isMobile: width < 600, hasTouch: width < 600 });
    await c.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith(URL_)) return r.continue(); if (u.startsWith(SUPA)) return S.answer(r); if (/jsdelivr\.net\/npm\/@supabase\/supabase-js@2$/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: LIB }); return r.abort(); });
    const p = await c.newPage(); p.errors = []; p.on('pageerror', (e) => p.errors.push(e.message));
    if (session) { await p.goto(URL_ + '/robots.txt'); await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, session]); }
    return p;
  }
  // a fresh load of the dashboard: does it open, or send the person to sign in?
  const signedIn = async (p) => { await p.goto(URL_ + '/robots.txt'); await p.goto(URL_ + '/account.html#settings'); await p.waitForFunction(() => /login\.html/.test(location.href) || (document.getElementById('dashboard') && !document.getElementById('dashboard').classList.contains('is-loading')), null, { timeout: 15000 }); return !/login\.html/.test(p.url()); };
  const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${name}-${width}.png`) }); };
  const fits = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  const WAYS = {
    'dashboard': { start: async (S) => { const a = await device(S, S.start()); ok(width + ' dashboard: signed in before', await signedIn(a)); return a; },
      press: async (a) => { await a.click('#changePasswordBtn'); await a.fill('#pwNew', NEW); await a.click('#pwSave'); }, line: '#pwDone', again: '#pwOthers' },
    'email link': { start: async (S) => { const a = await device(S), s = S.start(); await a.goto(`${URL_}/reset-password.html#access_token=${s.access_token}&refresh_token=${s.refresh_token}&expires_in=3600&expires_at=${s.expires_at}&token_type=bearer&type=recovery`); await a.waitForFunction((k) => localStorage.getItem(k), KEY); return a; },
      press: async (a) => { await a.fill('#resetForm [name=password]', NEW); await a.fill('#resetForm [name=confirm]', NEW); await a.click('#resetForm [type=submit]'); }, line: '#resetForm .need', again: '#resetForm .need button:not(.need__x)' }
  };
  for (const [way, W] of Object.entries(WAYS)) for (const how of ['ok', '500', 'drop', 'refused']) {
    const N = `${width} ${way} ${how}: `, S = supabase(), other = await device(S, S.start()); let a;
    try {
      ok(N + 'the other device starts signed in', await signedIn(other)); a = await W.start(S); S.how = how; await W.press(a);
      const says = (w) => a.waitForFunction(([s, w]) => (document.querySelector(s)?.textContent || '').includes(w), [W.line, w], { timeout: 12000 }).then(() => true, () => false), text = () => a.locator(W.line).textContent({ timeout: 2000 }).catch(() => '');
      if (how !== 'ok') {
        ok(N + 'says plainly it could not', await says('Password changed. Your other devices could not be signed out.'), await text()); ok(N + 'the password is changed all the same', S.password === NEW);
        ok(N + 'never says they are out', !/(are|will be) signed out/.test(await text())); ok(N + 'fits', await fits(a)); if (how === '500') await shot(a, way.replace(' ', '-') + '-failed');
        if (how === 'refused') continue;      // this device's own sign-in is gone: nothing more to try from here
        ok(N + 'the other device is still in', await signedIn(other));
        if (way === 'email link') { await a.waitForTimeout(3000); ok(N + 'the page stays', /reset-password/.test(a.url()) && (await a.locator('#resetForm [type=submit]').textContent()).trim() === 'Open your account'); }
        const tries = () => S.log.filter((x) => x.startsWith('logout')).length, was = tries();
        await a.click(W.again); for (let i = 0; i < 40 && tries() === was; i++) await a.waitForTimeout(100); await a.waitForTimeout(400);
        ok(N + 'a second failure offers it again', tries() === was + 1 && await a.locator(W.again).isEnabled());
        S.how = 'ok'; await a.click(W.again);
      }
      ok(N + 'says it worked', await says('Password changed. Your other devices will be signed out within an hour.'), await text()); ok(N + 'fits', await fits(a)); if (how === 'ok') await shot(a, way.replace(' ', '-') + '-done');
      ok(N + 'the password is set once', S.log.filter((x) => x === 'password').length === 1, S.log);
      ok(N + 'only the others are signed out', S.log.filter((x) => x.startsWith('logout')).every((x) => x === 'logout others'), S.log);
      if (way === 'email link') ok(N + 'the account opens', await a.waitForURL(/account\.html/, { timeout: 8000 }).then(() => true, () => false));
      ok(N + 'the other device is signed out on its next load', !(await signedIn(other))); ok(N + 'its saved sign-in is gone', !(await other.evaluate((k) => localStorage.getItem(k), KEY)));
      ok(N + 'this device stays signed in', await signedIn(a)); ok(N + 'no page errors', !a.errors.length, a.errors);
    } catch (e) { ok(N + 'ran to the end', false, e.message); } finally { await other.context().close(); if (a) await a.context().close(); }
  }
  { // after a failure the big button opens the account, and does not set the password again
    const S = supabase(), W = WAYS['email link'], a = await W.start(S); S.how = '500'; await W.press(a); await a.locator(W.again).waitFor(); await a.click('#resetForm [type=submit]');
    ok(width + ' Open your account opens it', await a.waitForURL(/account\.html/, { timeout: 8000 }).then(() => true, () => false)); ok(width + ' one password change', S.log.filter((x) => x === 'password').length === 1, S.log); await a.context().close();
  }
}
await browser.close(); site.close();
console.log(bad ? `FAILED ${bad} of ${n}` : `password-devices: all ${n} checks pass`); process.exit(bad ? 1 : 0);
