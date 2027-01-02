// Only a resume made for an application (Apply, Autopilot) asks for no email. Runs the page's own functions with made-up helpers; nothing is sent.
//   node scripts/test-no-email.mjs
import fs from 'node:fs';
const page = fs.readFileSync(new URL('../account-flow.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n'); let bad = 0;
const ok = (yes, what, saw) => { if (!yes) { bad++; console.log('FAIL', what, JSON.stringify(saw ?? '')); } };
const take = (name) => { const at = page.indexOf(`async function ${name}(`), end = page.indexOf('\n    }\n', at); if (at < 0 || end < 0) throw new Error(name); return page.slice(at, end + 6).replace(/await import\('[^']+'\)/g, 'await flow_()'); };
globalThis.window = { location: {} }; globalThis.location = { origin: 'https://www.atshack.com', href: '' };
const real = await import('../assets/tailor-flow.js'), F = Object.getPrototypeOf(async function () {}).constructor;
async function run(name, x, { pro = false, packs = [] } = {}) {
  let sent = null; const no = () => {}, flow_ = async () => ({ buildTailorBody: real.buildTailorBody, requestTailoring: async (b) => { sent = b; return name === 'buyForJob' ? { payment_url: '#' } : { resume_text: 'x', resume_id: 'r2' }; } });
  const has = { flow_, jobStore: { reload: async () => {}, get: () => null }, store: { find: no, refresh: async () => {} }, letters: {}, own: { is: () => false }, readTexts: async () => {}, words: { r1: 'Pat Example resume' }, withSaid: async (t) => t, isPro: pro, proLeft: 5, totalCredits: 3, packsR: { packs }, user: { id: 'u1', email: 'pat@example.com' }, packToken: async () => 't', WEBHOOK: '', isKept: async () => true, document: { dispatchEvent: no }, CustomEvent: class {}, stepOf: no, paidNo: {}, notePaid: no, setTimeout: (f) => f() };
  await new F(...Object.keys(has), 'x', `${take(name)}\nreturn ${name}(x);`)(...Object.values(has), x); return sent;
}
const job = '00000000-0000-4000-8000-000000000001', posting = 'A job posting that is long enough.';
const pro = await run('tailorQuietly', { job, from: 'r1', posting }, { pro: true }), pack = await run('tailorQuietly', { job, from: 'r1', posting, letter: true }, { packs: [{ code: 'PACK-A', uses_remaining: 2 }] }), bought = await run('buyForJob', { job: { id: job, posting }, from: 'r1' });
for (const [b, what] of [[pro, 'Pro'], [pack, 'pack']]) ok(b.no_email === true && b.job_id === job && b.user_id === 'u1' && b.access_token === 't', what + ': says it is for an application', b);
const wired = /\n\s*write: (function\(x\) \{.*?\}), buy:/.exec(page)[1]; let gave = null; new Function('tailorQuietly', `return ${wired}`)((x) => { gave = x; })({ job, from: 'r1', posting, letter: true });
const hand = await run('tailorQuietly', gave, { pro: true }); ok(!('no_email' in hand) && hand.job_id === job && hand.include_cover_letter === true, '"Write it" in the panel of a job we can\'t apply to: the email stays', hand);
ok(/best: toSend, tailor: tailorQuietly, files:/.test(page) && page.match(/tailorQuietly/g).length === 3, 'Apply and Autopilot call it directly, nobody else does');
ok(pack.promo_code === 'PACK-A', 'the pack pays'); ok(bought && !('no_email' in bought), 'bought for a job: the email stays', bought);
ok(!('no_email' in real.buildTailorBody({ resume: 'a', job: 'b', email: 'c' })), 'the Tailor page never asks for it');
const files = ['account-flow.html', ...fs.readdirSync(new URL('../assets/', import.meta.url)).filter((f) => /\.js$/.test(f)).map((f) => 'assets/' + f)]; const where = files.filter((f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').includes('no_email'));
ok(where.join() === 'account-flow.html' && page.split('no_email = true').length === 2, 'in one place only', where);
console.log(bad ? `${bad} bad` : 'ok: 8 checks'); process.exit(bad ? 1 : 0);
