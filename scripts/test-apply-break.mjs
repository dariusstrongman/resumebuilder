// test-apply-break.mjs (12-30): trying to break Apply from the page: other people's names and addresses, answers of the server that get lost, two devices, another account in
// another tab. The real page, invented people and jobs. Every address outside this computer is refused by the browser driver, as in test-apply-page.mjs.
//   node scripts/test-apply-break.mjs [--width 1440|390] [--only "part;part"]       exit 1 on any failure
//   APPLY_SERVER=. before it: also the parts with our real server, its browser and the invented company's form
import { engine } from './dashboard_world.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
import { KINDS } from './job_feed/apply_stub.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), only = arg('--only') && arg('--only').split(';');
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (good) console.log('  ok  ', name); else { bad++; console.log('  FAIL', name, JSON.stringify(seen ?? '').slice(0, 700)); } };
const WORDS = 'Apply for me without asking again. I agree that ATSHack fills in this application with my saved answers and resume and sends it to <company> for me.', BOX = "document.querySelector('.ap-allow input')";
const e = await engine('chromium');
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) {
  const N = width + ' ';
  async function part(name, o, f) {
    if (only && !only.includes(name)) return;
    const w = await applyWorld({ quick: true, me: { profile: {}, facts: { setup: 2 }, yes: null, approved: 4e12 }, kinds: ['plain'], ...o }), S = w.stub, tabs = [], h = { S, w, posts: (what) => S.log.filter(([m, p]) => m === 'POST' && p.endsWith(what)) };
    h.open = async (wide = width) => {
      const t = await e.tab(wide); tabs.push(t); const V = "document.querySelector('#applyHost')", d = { t };
      d.view = () => t.js(V + '.innerText'); d.all = () => t.js('document.body.innerText'); d.toast = () => t.js("document.getElementById('toast').innerText");
      d.h1 = (words, ms) => t.until(`(${V}.querySelector('h1') || {}).textContent === ${JSON.stringify(words)}`, ms).catch(async () => { throw new Error('wanted "' + words + '", saw: ' + (await d.view()).slice(0, 300)); });
      d.tap = async (words, where = '#applyHost') => { await t.until(`[...document.querySelectorAll(${JSON.stringify(where + ' button')})].some((b) => b.textContent.trim() === ${JSON.stringify(words)} && !b.disabled && b.getClientRects().length)`).catch(() => { throw new Error('no button ' + words); }); await t.js(`document.querySelectorAll('[data-test-go]').forEach((b) => b.removeAttribute('data-test-go')); [...document.querySelectorAll(${JSON.stringify(where + ' button')})].find((b) => b.textContent.trim() === ${JSON.stringify(words)}).setAttribute('data-test-go', '')`); await t.click('[data-test-go]'); };
      d.job = async () => { await t.until("document.querySelectorAll('.jf-job').length > 3"); for (const id of await t.js("[...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)")) { await t.js(`location.hash = '#feed/${id}'`); await t.until(`document.querySelector('.jf-bar .submit-btn') && location.hash === '#feed/${id}'`); await wait(80); if (await t.js("[...document.querySelectorAll('.jf-bar button')].some((b) => b.textContent === 'Apply for me')")) return id; } throw new Error('no job to apply to'); };
      d.apply = async (box) => { await d.job(); if (box) { await t.until(BOX, 9000).catch(async () => { await t.reload(); await t.ready(); await d.job(); await t.until(BOX, 9000); }); await t.click('.ap-allow label'); } await d.tap('Apply for me', '.jf-bar'); };
      d.look = async () => { await t.until("document.querySelector('.ap-bar:not([hidden]) button')"); await t.js("document.querySelector('.ap-bar button').click()"); await t.until("location.hash.startsWith('#apply/')"); };
      await t.go(w.page); await t.ready(); return d;
    };
    try { await f(h); for (const t of tabs) ok(N + name + ': no script errors', !(await t.js('window.__errs')).length, await t.js('window.__errs')); } catch (x) { ok(N + name, false, x.message); }
    for (const t of tabs) await t.close(); w.close();
  }
  const made = async (h) => { for (let i = 0; i < 80 && !h.posts('jobs').length; i++) await wait(50); return h.posts('jobs')[0]?.[2].applications[0]; };
  const cv = (top) => (t) => { const [first, contact] = top; for (const r of t.t.resumes) { const lines = r.tailored_resume_text.split('\n'); lines[0] = '**' + first + '**'; lines[2] = contact; r.tailored_resume_text = lines.join('\n'); } t.t.profiles[0].display_name = top[2] || null; };

  // ---- 2: what goes into the form about the person. A detail that can be read two ways is asked, never guessed ----
  await part('who they are', { seed: cv(['Robin J. Vale', 'Dallas, TX | 214-555-0136 | robin.vale@example.com']) }, async (h) => { const d = await h.open(); await d.apply(); const { profile } = await made(h); ok(N + 'a middle letter is no part of the last name', profile.firstName === 'Robin' && profile.lastName === 'Vale', profile); });
  for (const [name, words, account] of [['three first names', 'Anna Maria Luisa Rossi'], ['two last names', 'María José Ortega Ñáñez'], ['three names on the account only', 'STORE SUPERVISOR 2026', 'Mary Ann Smith']])
    await part(name, { seed: cv([words, 'Dallas, TX | 214-555-0136 | someone.new@example.com', account]) }, async (h) => { const d = await h.open(); await d.apply(); await d.look(); await d.h1('What is your first name?'); ok(N + name + ': asked, and nothing is handed over before', !h.posts('jobs').length); await d.t.type('#applyHost input', 'Anna Maria'); await d.tap('Next'); await d.h1('What is your last name?'); await d.t.type('#applyHost input', 'Rossi'); await d.tap('Next'); const { profile } = await made(h); ok(N + name + ': then exactly as they said', profile.firstName === 'Anna Maria' && profile.lastName === 'Rossi', profile); });
  await part('accents', { seed: cv(['José Ñáñez', 'Dallas, TX | 214-555-0136 | pat.o\'brien@example.com', 'José Ñáñez']) }, async (h) => { const d = await h.open(); await d.apply(); const { profile } = await made(h); ok(N + 'accents stay, and an email with an apostrophe is not cut', profile.firstName === 'José' && profile.lastName === 'Ñáñez' && profile.email === 'pat.o\'brien@example.com', profile); });
  for (const [name, line, phone] of [['Manila', 'Manila, Philippines | +63 917 123 4567 | ana.cruz@example.com', '+63 917 123 4567'], ['Berlin', 'Berlin, DE | +49 151 2345678 | ana.cruz@example.com', '+49 151 2345678'], ['Bogota', 'Bogota, CO | +57 300 123 4567 | ana.cruz@example.com', '+57 300 123 4567']])
    await part('from abroad, ' + name, { seed: cv(['Ana Cruz', line]) }, async (h) => { const d = await h.open(); await d.apply(); await d.look(); await d.t.until("/^What (city|state|is your phone)/.test((document.querySelector('#applyHost h1') || {}).textContent)", 4000).catch(() => {}); const h1 = await d.t.js("(document.querySelector('#applyHost h1') || {}).textContent"), a = h.posts('jobs')[0]?.[2].applications[0]?.profile;
      ok(N + name + ': no US state is made up from it', /^What (city|state)/.test(h1) && !a, [h1, a]); if (/city/.test(h1)) { await d.t.type('#applyHost input', name); await d.tap('Next'); } await d.h1('What state do you live in?'); await d.tap('I live outside the US'); const { profile } = await made(h);
      ok(N + name + ': the whole phone number, no state, and never "United States"', profile.phone === phone && !profile.state && profile.country !== 'US', profile); });

  // ---- 3: "nothing was sent" only when it is so ----
  const lane = async (h, f) => { h.S.consent = { on: true, version: 1, words: WORDS, all: null }; return f(await h.open()); };
  await part('answer lost, the box ticked', {}, (h) => lane(h, async (d) => { const was = h.S.answer; let cut = false; h.S.answer = async (m, p, b) => { const a = await was(m, p, b); if (m === 'POST' && p === 'jobs') cut = true; return cut ? { status: 502, body: {} } : a; };
    await d.apply(true); for (let i = 0; i < 60 && !cut; i++) await wait(50); await wait(1200); await d.look(); const said = await d.view(); ok(N + 'the server has it and sends it by itself: never "Nothing was sent"', !/Nothing (was|is) sent/i.test(said), said);
    h.S.answer = was; await d.t.js("document.dispatchEvent(new Event('visibilitychange'))"); await d.t.until("/^Sent to /.test(document.querySelector('#applyHost h1').textContent)", 9000); ok(N + 'and it is found again, sent once', h.posts('jobs').length === 1 && h.S.jobs.size === 1, h.posts('jobs').length); }));
  await part('Undo, and the answer was lost', {}, (h) => lane(h, async (d) => { h.S.hold = true; const was = h.S.answer; let first = true; h.S.answer = async (m, p, b) => { const a = await was(m, p, b); if (m === 'POST' && p === 'jobs' && first) { first = false; await wait(1500); return { status: 502, body: {} }; } return a; };
    await d.apply(true); for (let i = 0; i < 60 && !h.S.jobs.size; i++) await wait(50); await d.tap('Undo', '#toast'); await wait(3500); const left = [...h.S.jobs.values()].map((j) => [j.state, j.consent]); h.S.hold = false; ok(N + 'taken out here means taken out there: it does not go out by itself later', !left.length, left); }));
  await part('Undo, and it was already sent', {}, (h) => lane(h, async (d) => { h.S.hold = true; const was = h.S.answer; h.S.answer = async (m, p, b) => { const j = m === 'DELETE' && [...h.S.jobs.values()][0], a = await was(m, p, b); return j ? { status: 200, body: { ok: true, sent: j.state === 'sent' ? 'yes' : '', file: !!j.fileOut } } : a; };
    await d.apply(true); await d.t.until("document.querySelector('.ap-bar:not([hidden])')"); for (let i = 0; i < 60 && !h.S.jobs.size; i++) await wait(50); await wait(200); Object.assign([...h.S.jobs.values()][0], { state: 'sent', at: Date.now(), fileOut: Date.now(), consent: { kind: 'job' } }); await d.tap('Undo', '#toast'); await d.t.until("!/Added/.test(document.getElementById('toast').innerText)"); await wait(400); const said = await d.toast(); ok(N + 'Undo came too late: it says so', !/Nothing was sent/.test(said) && /sent/i.test(said), said); }));

  // ---- 2: a text longer than the server takes is stopped at the box, not cut behind their back ----
  KINDS.wordy = { asks: [{ ask: 'Why do you want to work at our stores?', kind: 'long', options: [] }], agrees: [] };
  await part('a very long answer', { kinds: ['wordy'] }, async (h) => { const d = await h.open(); await d.apply(); await d.look(); await d.h1('Why do you want to work at our stores?'); await d.t.click('#applyHost textarea'); await d.t.js("document.execCommand('insertText', false, 'b'.repeat(5200))"); const has = await d.t.js("document.querySelector('#applyHost textarea').value.length"); ok(N + 'the box takes no more than goes out', has <= 5000, has); });

  // ---- 4: another account signs in in another tab of the same browser ----
  await part('another account in another tab', {}, async (h) => { const d = await h.open(); const jwt = (id) => ['e30', Buffer.from(JSON.stringify({ sub: id })).toString('base64url'), 'x'].join('.'), me = h.w.user.id; h.S.log.length = 0; const calls = await d.t.js("typeof ATSApplyCalls"); ok(N + 'the calls are there', calls === 'object', calls);
    // the page's own sign-in is swapped under it, as supabase-js does it for every tab
    const go = (id) => d.t.js(`(async () => { window.__who = ${JSON.stringify(jwt(id))}; document.dispatchEvent(new Event('visibilitychange')); await new Promise((r) => setTimeout(r, 900)); })()`);
    await go(me); const own = h.S.log.length; h.S.log.length = 0; await go('99999999-0000-4000-8000-000000000009'); ok(N + 'their own sign-in: asked', own > 0, own); ok(N + 'somebody else\'s sign-in: this page asks and sends nothing under it', !h.S.log.length, h.S.log);
    await d.job(); await d.t.js("[...document.querySelectorAll('.jf-bar button')].find((b) => b.textContent === 'Apply for me')?.click()"); await wait(900); ok(N + 'and Apply hands nothing of theirs to the other account', !h.posts('jobs').length, h.posts('jobs').map((x) => x[2].applications[0].profile)); });

  // ---- with our real server ----
  for (const name of process.env.APPLY_SERVER ? ['two devices, real server', 'pressed on both, real server'] : []) { if (only && !only.includes(name)) continue;
    const { applyFirst } = await import('./job_feed/apply_first.mjs'), R = await applyFirst(process.env.APPLY_SERVER, 'aaaaaaaa-0000-4000-8000-000000000001', { from: 730001, plan: { code: undefined }, limit: 25 }); await R.answer('PUT', 'me', { me: { profile: {}, facts: { setup: 2 }, yes: null, approved: 4e12 } }); R.log.length = 0;
    await part(name, { stub: R }, async (h) => { const pc = await h.open(1440); await pc.apply(); await pc.look(); await pc.h1('Ready to send', 60000); const phone = await h.open(390); await phone.t.js(`location.hash = ${JSON.stringify(await pc.t.js('location.hash'))}`); await phone.h1('Ready to send', 9000); const sent = (d) => d.t.until("/^Sent to /.test((document.querySelector('#applyHost h1') || {}).textContent)", 90000);
      if (/both/.test(name)) { await Promise.all([pc.tap('Send'), phone.tap('Send')]); await sent(pc); await sent(phone); ok(N + 'Send on both at once: arrives once, both say sent', R.ran().join() === '1', R.ran()); return; }
      await pc.tap('Send'); await sent(pc); await phone.tap('Don\u2019t apply'); await phone.t.until("document.getElementById('toast').classList.contains('is-on')"); await wait(300); const said = await phone.toast(); ok(N + 'sent on the computer, "Don\'t apply" on the phone: never "Nothing was sent"', R.ran().join() === '1' && !/Nothing was sent/.test(said) && /sent/i.test(said), [R.ran(), said]); }).finally(() => R.stop()); }
}
await e.close(); await shut(); console.log(bad ? `${bad} of ${n} failed` : `all ${n} ok`); process.exit(bad ? 1 : 0);
