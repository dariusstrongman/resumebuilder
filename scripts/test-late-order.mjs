// test-late-order.mjs (12-24, J01): an order the server runs at once (code or Pro) that takes longer than the 60 s gateway cut
// still ends in the finished resume, with and without a cover letter. Time is faked, nothing is sent.
// Run: node scripts/test-late-order.mjs [path of tailor-flow.js]
import { readFileSync, readdirSync } from 'node:fs';
const file = process.argv[2] || new URL('../assets/tailor-flow.js', import.meta.url);
const source = readFileSync(file, 'utf8');
let bad = 0;
const ok = (c, m, seen) => { if (!c) bad++; console.log(c ? 'pass' : 'FAIL', m, c ? '' : JSON.stringify(seen)); };

async function order(body, answerAt) {
  let now = 0; const queue = []; const stored = {}; let events = 0, runs = 0;
  const after = (ms, fn) => queue.push({ at: now + ms, fn });
  const reply = (status, json) => ({ ok: status < 400, status, json: async () => { if (json === undefined) throw new SyntaxError('not JSON'); return json; } });
  const win = { WEBHOOK_URL: 'x', dispatchEvent: () => events++, addEventListener() {} };
  const fetch = (_, { body: raw }) => new Promise((done) => {
    const b = JSON.parse(raw);
    if (b.mode === 'tailor_result') {
      if (b.discard) { delete stored[b.result_ticket]; return after(1, () => done(reply(200, { ok: true }))); }
      return after(200, () => done(reply(200, stored[b.result_ticket] || { pending: true })));
    }
    runs++;
    const result = { resume_text: 'FINISHED', cover_letter_text: b.include_cover_letter ? 'LETTER' : undefined };
    after(answerAt, () => { if (b.result_ticket) stored[b.result_ticket] = result; if (answerAt < 60000) done(reply(200, result)); });
    if (answerAt >= 60000) after(60000, () => done(reply(504)));   // nginx: an HTML page, not JSON
  });
  const code = source.replace(/^export /gm, '');
  const requestTailoring = new Function('window', 'fetch', 'Date', 'setTimeout', 'crypto', 'CustomEvent', code + '\nreturn requestTailoring;')(
    win, fetch, { now: () => now }, (fn, ms) => after(ms, fn), globalThis.crypto, class { });
  let out; requestTailoring(body).then((r) => { out = r; }, (e) => { out = { error: String(e.message) }; });
  for (let i = 0; out === undefined && i < 5000; i++) {
    await new Promise((r) => setImmediate(r));
    if (out !== undefined || !queue.length) continue;
    queue.sort((a, b) => a.at - b.at); const next = queue.shift(); now = next.at; next.fn();
  }
  return { ...out, seconds: Math.round(now / 1000), events, runs };
}
const who = { 'code, no email': { promo_code: 'PACK-AAAA-BBBB' }, Pro: { user_id: 'u1', access_token: 't' } };
for (const [name, extra] of Object.entries(who)) for (const letter of [false, true]) for (const [label, at] of [['30 s', 30000], ['62 s', 62000], ['110 s', 110000]]) {
  const r = await order({ mode: 'tailor', resume: 'r', job_posting: '', include_cover_letter: letter, user_email: '', ...extra }, at);
  ok(r.resume_text === 'FINISHED' && r.runs === 1 && !!r.cover_letter_text === letter, `${name}, ${letter ? 'with' : 'no'} letter, answer after ${label}: the page gets the resume, sent once`, r);
}
const never = await order({ mode: 'tailor', resume: 'r', job_posting: '', include_cover_letter: false, promo_code: 'P' }, 1e9);
ok(/^We could not confirm whether your resume finished/.test(never.error || ''), 'no answer at all: the page says what to check, never "not charged"', never);
// class check: a Tailor order leaves the site only through requestTailoring, so none can miss the ticket
const root = new URL('../', import.meta.url);
const pages = [...readdirSync(root).filter((f) => /\.(js|html)$/.test(f)), ...readdirSync(new URL('assets/', root)).filter((f) => f.endsWith('.js')).map((f) => 'assets/' + f)];
const loose = pages.filter((f) => f !== 'assets/tailor-flow.js' && /fetch\([^;]{0,240}mode:\s*'tailor'/.test(readFileSync(new URL(f, root), 'utf8')));
ok(!loose.length, 'every Tailor order is sent by requestTailoring', loose);
// SIGN_IN_PROOF (12-29): the server trusts only a verified sign-in. The page builds the body with the user id alone, so the exit point must add the token.
const signIn = async (session, fresh) => {
  let sent = null, refreshed = 0;
  const win = { WEBHOOK_URL: 'x', dispatchEvent() {}, addEventListener() {}, __sb: { auth: {
    getSession: async () => ({ data: { session } }), refreshSession: async () => { refreshed++; return { data: { session: fresh } }; } } } };
  const fetch = async (_, { body }) => { const b = JSON.parse(body); if (b.mode === 'tailor') sent = b; return { ok: true, status: 200, json: async () => ({ resume_text: 'FINISHED' }) }; };
  const run = new Function('window', 'fetch', source.replace(/^export /gm, '') + '\nreturn { buildTailorBody, requestTailoring };')(win, fetch);
  win.RESUMEGO_USER_ID = 'u1';
  const out = await run.requestTailoring(run.buildTailorBody({ resume: 'r', job: 'j', cover: false, pages: '1', email: 'a@example.com' }));
  return { out, sent, refreshed };
};
const later = Math.floor(Date.now() / 1000) + 3000, past = Math.floor(Date.now() / 1000) - 10;
let si = await signIn({ access_token: 'good', expires_at: later });
ok(si.sent?.access_token === 'good' && si.sent.user_id === 'u1' && si.out.resume_text === 'FINISHED', 'a signed-in order from the page carries the sign-in', si);
si = await signIn({ access_token: 'old', expires_at: past }, { access_token: 'new', expires_at: later });
ok(si.sent?.access_token === 'new' && si.refreshed === 1, 'an expired sign-in is renewed before the order is sent', si);
si = await signIn(null, null);
ok(si.sent === null && /sign in again/i.test(si.out.error || ''), 'no sign-in to be had: nothing is sent and the page says to sign in', si);
process.exit(bad ? 1 : 0);
