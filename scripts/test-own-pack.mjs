// test-own-pack.mjs (12-31): a signed-in person who owns a 10-pack is never asked for $1 on the Tailor page. Invented people; Supabase, the order server and Stripe are stand-ins.
// Run: node scripts/test-own-pack.mjs [--width 390|1440] [--only words] [--part 1/4] [--shots DIR]      exit 1 on any failure
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { world } from './dashboard_world.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, W = +arg('--width', 1440), ONLY = arg('--only', ''), DIR = arg('--shots', ''), [PART, PARTS] = arg('--part', '1/1').split('/').map(Number);
if (DIR) mkdirSync(DIR, { recursive: true });
const RESUME = 'Jordan Sample\njordan.sample@example.com | Dallas, TX\n\nEXPERIENCE\nStore Manager, Sample Street Group, 2019-2025\n- Ran daily opening and closing for a team of 14 people.\n- Built the weekly schedule and kept it inside the budget.\n\nEDUCATION\nBA, Sample College, 2018';
const JOB = 'Store Manager at Foxglove Partners\nPlan the week, hire and train the team, and keep the schedule inside its budget. Count the cash and report to the district manager.';
const pack = (code, left, day = 1) => ({ id: code, user_id: 'u-1', code, uses_remaining: left, uses_total: 10, created_at: `2026-12-${String(day).padStart(2, '0')}T12:00:00Z` });
const pro = (used) => ({ subscriptions: [{ user_id: 'u-1', plan: 'pro_monthly', status: 'active', created_at: '2026-12-20T00:00:00Z', current_period_start: new Date(Date.now() - 864e6).toISOString(), current_period_end: new Date(Date.now() + 1728e6).toISOString() }],
  resumego_sessions: Array.from({ length: used }, (_, i) => ({ id: 's' + i, user_id: 'u-1', stripe_session_id: 'PRO:' + i, status: 'complete', created_at: new Date(Date.now() - 864e5).toISOString() })) });
const b = await createRequire(import.meta.url)('playwright').chromium.launch();
let all = 0, bad = 0, nth = 0;

async function person(name, { t = {}, out = false, foreign = {}, hash = '', slow = 300, badCheck = () => false, renewed = true, proFails = false, lag = false, ...more }, steps) {
  if (ONLY && !name.includes(ONLY) || nth++ % PARTS !== PART - 1) return;
  const ok = (what, yes, got) => { all++; if (!yes) { bad++; console.log(`FAIL ${W} ${name}: ${what}  ${String(JSON.stringify(got)).slice(0, 300)}`); } };
  const w = await world({ t, ...(out ? { user: null, inject: "<script>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(!/auth-token/.test(k))s.call(this,k,v)}}</script>" } : {}), ...more });
  const c = await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 900 }, isMobile: W < 600, hasTouch: W < 600 }), p = await c.newPage(), runs = [], pays = [], errs = [], kept = {}; let failed = 0, proUsed = (t.resumego_sessions || []).length;
  p.setDefaultTimeout(9000); p.on('pageerror', (e) => errs.push(e.message));
  const find = (code) => w.t.resumego_packs.find((r) => r.code === code);
  await c.route('**/*', (r) => (r.request().url().startsWith(w.url) ? r.fallback() : r.request().url().includes('stripe') ? r.fulfill({ contentType: 'text/html', body: 'stripe' }) : r.abort()));
  await p.route('**/__order', async (r) => {
    const q = JSON.parse(r.request().postData() || '{}'), say = (x) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
    if (q.mode === 'validate_promo') { if (badCheck()) return r.fulfill({ status: 502, body: 'bad gateway' }); const left = find(q.code)?.uses_remaining ?? foreign[q.code] ?? 0; return say(left > 0 ? { valid: true, uses_remaining: left } : { valid: false }); }
    if (q.mode === 'tailor_result') { const a = kept[q.result_ticket]; if (q.discard) delete kept[q.result_ticket]; return say(a || { pending: true }); }
    if (q.mode !== 'tailor') return say({});
    // like the server: it goes on when the page is gone, and keeps the answer under the ticket
    const done = async (x) => { runs.push(q); await new Promise((k) => setTimeout(k, slow)); if (q.result_ticket) kept[q.result_ticket] = x; return say(x).catch(() => {}); };
    const own = find(q.promo_code);
    if (q.promo_code) { if (own ? own.uses_remaining < 1 : !foreign[q.promo_code]) return say({ error: 'That code is used up.' }); if (own) own.uses_remaining--; return done({ resume_text: RESUME + '\nFinished', cover_letter: q.include_cover_letter ? 'Dear team' : '' }); }
    if (w.t.subscriptions.length && renewed && proFails) { failed++; return say({ error: 'The resume could not be made.' }); }
    if (w.t.subscriptions.length && renewed && proUsed < 50) { proUsed++; if (!lag) w.t.resumego_sessions.push({ id: 'n' + proUsed, user_id: 'u-1', stripe_session_id: 'PRO:n' + proUsed, status: 'complete', created_at: new Date().toISOString() }); return done({ resume_text: RESUME + '\nFinished' }); }
    pays.push(q); return say({ payment_url: 'https://checkout.stripe.com/c/pay/cs_test_invented' });
  });
  const s = {
    p, w, ok, runs, pays, failed: () => failed, price: () => p.locator('#btnPrice').innerText(), status: async () => ((await p.locator('#promoInputWrap').isVisible()) ? p.locator('#promoStatus').innerText() : ''),
    open: async () => { await p.goto(w.url + '/tailor/' + hash); await p.waitForFunction(() => window.ATSEmail && /known|over/.test(window.planState) && !window.promoChecking); await p.waitForTimeout(150); },
    again: async () => { await p.locator('dialog.tailor-progress').getByText('Back to workspace').click(); await p.waitForTimeout(1200); await s.press(); await p.waitForTimeout(2500); },
    unsure: async () => { await p.getByText('We could not check your plan or your 10-pack. Nothing was charged.').waitFor(); ok('Try again is there', await p.getByRole('button', { name: 'Try again' }).isVisible()); ok('still on the page, no run', /tailor/.test(p.url()) && !runs.length, runs.length); },
    type: async (code) => { if (!(await p.locator('#promoCode').isVisible())) await p.click('#promoToggle'); await p.fill('#promoCode', code); await p.waitForFunction((c) => getPromoCode() === c, code); },
    fill: async (mode = 'tailor', letter = false) => {
      if (!(await p.locator('#go-cv').isVisible())) await p.click('[data-cv-swap]'); await p.fill('#go-cv', RESUME); await p.click('[data-save-text]');
      await p.locator(`[name="resumeMode"][value="${mode}"]`).check({ force: true }); if (mode === 'tailor') await p.fill('#go-job', JOB);
      await p.fill('#userEmail', 'jordan.sample@gmail.com'); if (letter) await p.locator('#coverLetter').check({ force: true });
    },
    press: () => p.locator('[data-main-action]').click(), ran: () => p.waitForFunction(() => document.querySelector('dialog.tailor-progress[data-done]')), paid: () => p.waitForURL(/stripe/),
    shot: async (n) => { if (DIR) { await p.locator('[data-main-action]').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${DIR}/${W}-${n}.png` }); } },
    usesPack: async (left, code) => { ok('the button', (await s.price()) === 'Uses 1 of your ' + left, await s.price()); ok('the line', (await s.status()) === `From your 10-pack, ${left} left`, await s.status()); ok('the code', (await p.inputValue('#promoCode')) === code, await p.inputValue('#promoCode'));
      const wide = await p.evaluate(() => { const b = document.querySelector('[data-main-action]'); return document.documentElement.scrollWidth > innerWidth || b.scrollWidth > b.clientWidth + 1; }); ok('nothing is cut off', !wide); },
    freeRunOnly: async (code) => { await s.ran(); ok('one run, still on the page', runs.length === 1 && /tailor/.test(p.url()), runs.length); ok('it used', (runs[0]?.promo_code || '') === code, runs[0]?.promo_code); },
    freeRun: async (code) => { await s.ran(); ok('one run, no payment', runs.length === 1 && !pays.length, [runs.length, pays.length]); ok('it used', (runs[0]?.promo_code || '') === code, runs[0]?.promo_code); }
  };
  try { await steps(s); } catch (e) { ok('goes through', false, e.message.split('\n')[0]); await s.shot('FAIL-' + name.replace(/\W+/g, '-')); }
  ok('no script errors', !errs.length, errs); await c.close(); w.close();
}
const P = (...r) => ({ resumego_packs: r });

for (const mode of ['tailor', 'cleanup']) for (const letter of [false, true]) await person(`ten left, ${mode}${letter ? ' with a letter' : ''}`, { t: P(pack('PACK-AAAA-0001', 10)) }, async (s) => {
  await s.open(); await s.fill(mode, letter); await s.usesPack(10, 'PACK-AAAA-0001'); s.ok('the letter is included', (await s.p.locator('#coverLetterPrice').textContent()) === 'included'); await s.shot(`ten-${mode}-${letter}`);
  await s.press(); await s.freeRun('PACK-AAAA-0001'); s.ok('the letter goes with it', !!s.runs[0]?.include_cover_letter === letter);
});
await person('one left', { t: P(pack('PACK-AAAA-0001', 1)) }, async (s) => {
  await s.open(); await s.fill(); await s.usesPack(1, 'PACK-AAAA-0001'); await s.shot('one'); await s.press(); await s.freeRun('PACK-AAAA-0001');
  await s.p.waitForTimeout(1200); s.ok('afterwards it is $1 again, said before the press', (await s.price()) === '$1.00', await s.price());
});
await person('several packs', { t: P(pack('PACK-NEWW-0003', 10, 9), pack('PACK-GONE-0000', 0, 1), pack('PACK-OLDD-0002', 1, 5)) }, async (s) => {
  await s.open(); await s.fill(); await s.usesPack(11, 'PACK-OLDD-0002'); await s.press(); await s.freeRun('PACK-OLDD-0002');
  await s.p.waitForTimeout(1200); await s.usesPack(10, 'PACK-NEWW-0003'); await s.p.locator('dialog.tailor-progress').getByText('Back to workspace').click(); await s.press(); await s.p.waitForFunction(() => document.querySelector('dialog.tailor-progress[data-done]')).catch(() => 0); await s.p.waitForTimeout(500);
  s.ok('the next order takes the next pack', s.runs[1]?.promo_code === 'PACK-NEWW-0003' && !s.pays.length, s.runs.map((r) => r.promo_code));
});
await person('Pro with a pack', { t: { ...P(pack('PACK-AAAA-0001', 10)), ...pro(3) } }, async (s) => { await s.open(); await s.fill(); s.ok('Pro goes first', (await s.price()) === 'Free with Pro' && !(await s.p.inputValue('#promoCode')), await s.price()); await s.press(); await s.freeRun(''); });
await person('Pro, 50 used, with a pack', { t: { ...P(pack('PACK-AAAA-0001', 10)), ...pro(50) } }, async (s) => { await s.open(); await s.fill(); await s.usesPack(10, 'PACK-AAAA-0001'); await s.press(); await s.freeRun('PACK-AAAA-0001'); });
await person('signed out', { out: true }, async (s) => { await s.open(); await s.fill(); s.ok('$1', (await s.price()) === '$1.00', await s.price()); s.ok('no code box', !(await s.p.locator('#promoInputWrap').isVisible())); await s.press(); await s.paid(); s.ok('one checkout', s.pays.length === 1 && s.pays[0].amount === 100, s.pays.length); });
await person('signed in, no pack', { t: {} }, async (s) => { await s.open(); await s.fill('tailor', true); s.ok('$1.50', (await s.price()) === '$1.50', await s.price()); await s.press(); await s.paid(); s.ok('one checkout', s.pays.length === 1 && s.pays[0].amount === 150); });
await person('pack used up', { t: P(pack('PACK-GONE-0000', 0)) }, async (s) => { await s.open(); await s.fill(); s.ok('$1', (await s.price()) === '$1.00', await s.price()); s.ok('no old code in the box', !(await s.p.inputValue('#promoCode'))); await s.press(); await s.paid(); s.ok('one checkout', s.pays.length === 1); });
await person('another code in the address', { t: P(pack('PACK-AAAA-0001', 10)), foreign: { 'PACK-GIFT-0009': 4 }, hash: '?promo=PACK-GIFT-0009' }, async (s) => { await s.open(); await s.fill(); s.ok('their choice stays', (await s.price()) === 'Free with code' && (await s.p.inputValue('#promoCode')) === 'PACK-GIFT-0009', await s.price()); await s.press(); await s.freeRun('PACK-GIFT-0009'); });
await person('another code typed', { t: P(pack('PACK-AAAA-0001', 10)), foreign: { 'PACK-GIFT-0009': 4 } }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoClose'); await s.p.click('#promoToggle'); await s.p.fill('#promoCode', 'pack-gift-0009'); await s.p.waitForFunction(() => getPromoCode() === 'PACK-GIFT-0009'); s.ok('says so', (await s.price()) === 'Free with code', await s.price()); await s.press(); await s.freeRun('PACK-GIFT-0009'); });
await person('code taken out', { t: P(pack('PACK-AAAA-0001', 10)) }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoClose'); await s.p.waitForTimeout(300); await s.p.evaluate(() => updateProStatus(RESUMEGO_USER_ID)); await s.p.waitForTimeout(700); s.ok('it stays out', (await s.price()) === '$1.00' && !(await s.p.inputValue('#promoCode')), await s.price()); await s.press(); await s.paid(); s.ok('one checkout', s.pays.length === 1); });
let reads = 0;
await person('packs not read once', { t: P(pack('PACK-AAAA-0001', 10)), fail: (q) => q.table === 'resumego_packs' && q.cols === 'code,uses_remaining' && !reads++ }, async (s) => { await s.open(); await s.fill(); s.ok('the failed read happened', reads === 1, reads); await s.press(); await s.freeRun('PACK-AAAA-0001'); });
await person('packs never read', { t: P(pack('PACK-AAAA-0001', 10)), fail: (q) => q.table === 'resumego_packs' }, async (s) => { await s.p.addInitScript(() => localStorage.setItem('atsPlan', JSON.stringify({ uid: 'u-1', packCredits: 10 }))); await s.open(); await s.fill(); s.ok('the code box is open', await s.p.locator('#promoCode').isVisible()); s.ok('the price is said', (await s.price()) === '$1.00'); await s.shot('unread'); await s.press(); await s.unsure(); await s.shot('unsure'); s.ok('no checkout', !s.pays.length); s.w.fail = null; await s.p.getByRole('button', { name: 'Try again' }).click(); await s.freeRun('PACK-AAAA-0001'); });
await person('pressed before the packs are read', { t: P(pack('PACK-AAAA-0001', 10)), delay: (q) => (q.table === 'resumego_packs' ? 4000 : 0) }, async (s) => { await s.p.goto(s.w.url + '/tailor/'); await s.p.waitForFunction(() => window.ATSEmail); await s.fill(); await s.press(); await s.freeRun('PACK-AAAA-0001'); });
await person('double press', { t: P(pack('PACK-AAAA-0001', 10)) }, async (s) => { await s.open(); await s.fill(); await s.p.evaluate(() => { const b = document.querySelector('[data-main-action]'); b.click(); b.click(); }); await s.freeRun('PACK-AAAA-0001'); await s.p.waitForTimeout(500); s.ok('one is used', s.w.t.resumego_packs[0].uses_remaining === 9 && s.runs.length === 1, s.runs.length); });
await person('a draft is kept without the pack', { t: P(pack('PACK-AAAA-0001', 10)) }, async (s) => {
  await s.open(); await s.fill('tailor', true); await s.p.waitForTimeout(300); const kept = await s.p.evaluate(() => Object.values(sessionStorage).join(' ')); s.ok('the resume is in the draft', /Sample Street/.test(kept)); s.ok('the code is not', !/PACK-AAAA/.test(kept));
  await s.p.reload(); await s.p.waitForFunction(() => window.planState === 'known' && !window.promoChecking && getPromoCode()); await s.p.waitForTimeout(300); await s.usesPack(10, 'PACK-AAAA-0001'); await s.press(); await s.freeRun('PACK-AAAA-0001'); s.ok('the letter is back too', s.runs[0]?.include_cover_letter === true);
});
for (const [what, promo, want] of [['an empty open code box', '', 'PACK-OLDD-0002'], ['a used-up pack of theirs', 'PACK-GONE-0000', 'PACK-OLDD-0002'], ['their newer pack', 'PACK-NEWW-0003', 'PACK-NEWW-0003']])
  await person('an old draft with ' + what, { t: P(pack('PACK-GONE-0000', 0, 1), pack('PACK-OLDD-0002', 1, 5), pack('PACK-NEWW-0003', 10, 9)) }, async (s) => {
    await s.open(); await s.fill(); await s.p.waitForTimeout(200);
    const put = await s.p.evaluate((code) => { const k = Object.keys(sessionStorage).find((x) => /"editorText"/.test(sessionStorage.getItem(x))); if (!k) return ''; const d = JSON.parse(sessionStorage.getItem(k)); d.promo = code; d.promoOpen = true; window.__old = [k, JSON.stringify(d)]; const keep = Storage.prototype.setItem; addEventListener('pagehide', () => keep.call(sessionStorage, ...window.__old)); return k; }, promo);
    s.ok('the draft was found', !!put); await s.p.reload(); await s.p.waitForFunction(() => window.planState === 'known' && !window.promoChecking); await s.p.waitForTimeout(500); await s.usesPack(11, want); await s.press(); await s.freeRun(want);
  });
// the money review of 12-31, its cases and the two it left open
const A = 'PACK-AAAA-0001', B = 'PACK-BBBB-0002', GIFT = 'PACK-GIFT-0009', two = () => P(pack(A, 1, 1), pack(B, 10, 2));
const late = (used) => { const x = pro(used); x.subscriptions[0].current_period_end = new Date(Date.now() - 36e5).toISOString(); return x; };
for (const [what, t, wait] of [['last credit, refreshed before the answer', () => P(pack(A, 1)), 1000], ['last credit of two packs, refreshed before the answer', two, 1000], ['credits left, refreshed before the answer', () => P(pack(A, 5)), 1000], ['last credit, back after it finished', () => P(pack(A, 1)), 0], ['last credit of two packs, back after it finished', two, 0]])
  await person('review: ' + what, { t: t(), slow: 2500 }, async (s) => {
    await s.open(); await s.fill(); await s.press(); await s.p.waitForTimeout(1000); s.p.on('dialog', (d) => d.accept().catch(() => 0));
    if (wait) await s.p.reload(); else { await s.p.goto('about:blank'); await s.p.waitForTimeout(2500); await s.p.goto(s.w.url + '/tailor/'); }
    await s.p.waitForFunction(() => window.planState === 'known' && !window.promoChecking); await s.p.waitForTimeout(wait); await s.press(); await s.p.waitForTimeout(8500);
    s.ok('one order, one credit, no checkout', s.runs.length === 1 && !s.pays.length, [s.runs.map((r) => r.promo_code), s.pays.length]); s.ok('the finished resume is shown', await s.p.locator('dialog.tailor-progress[data-done]').isVisible());
  });
await person('review: own code taken out and typed back, two orders', { t: P(pack(A, 10)) }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoClose'); await s.type(A); await s.press(); await s.ran(); await s.again(); s.ok('both use the pack', s.runs.length === 2 && s.runs.every((r) => r.promo_code === A) && !s.pays.length, [s.runs.length, s.pays.length]); });
await person('review: gift code over their pack, two orders', { t: P(pack(A, 10)), foreign: { [GIFT]: 4 } }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoClose'); await s.type(GIFT); await s.press(); await s.ran(); await s.again(); s.ok('both use the gift', s.runs.length === 2 && s.runs.every((r) => r.promo_code === GIFT) && !s.pays.length, [s.runs.map((r) => r.promo_code), s.pays.length]); });
for (const lag of [false, true]) await person('review: the 50th of Pro, then one more' + (lag ? ', counted late' : ''), { t: { ...P(pack(A, 10)), ...pro(49) }, lag }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.ran(); await s.again(); s.ok('Pro, then the pack', s.runs.length === 2 && !s.runs[0].promo_code && s.runs[1].promo_code === A, s.runs.map((r) => r.promo_code)); s.ok('still on the page', /tailor/.test(s.p.url())); });
await person('review: the code check fails once', { t: P(pack(A, 10)), badCheck: ((n) => () => !n++)(0) }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.freeRun(A); });
let down = true;
await person('review: the code check fails on and on', { t: P(pack(A, 10)), badCheck: () => down }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.unsure(); s.ok('no checkout', !s.pays.length, s.pays.length); down = false; await s.p.getByRole('button', { name: 'Try again' }).click(); await s.freeRun(A); });
await person('review: signed out, the check of a typed code fails', { out: true, foreign: { [GIFT]: 4 }, badCheck: () => true }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoToggle'); await s.p.fill('#promoCode', GIFT); await s.p.waitForTimeout(900); await s.press(); await s.unsure(); s.ok('no checkout', !s.pays.length, s.pays.length); await s.p.click('#promoClose'); await s.press(); await s.paid(); s.ok('without the code they can pay', s.pays.length === 1); });
await person('review: the plan is never read', { t: P(pack(A, 10)), fail: (q) => q.table === 'subscriptions' }, async (s) => { await s.p.goto(s.w.url + '/tailor/'); await s.p.waitForFunction(() => window.planState === 'failed'); await s.fill(); await s.press(); await s.unsure(); s.ok('still here', !/stripe/.test(s.p.url())); s.w.fail = null; await s.p.getByRole('button', { name: 'Try again' }).click(); await s.freeRunOnly(A); });
await person('review: Pro, the plan is never read', { t: pro(3), fail: (q) => q.table === 'subscriptions' }, async (s) => { await s.p.goto(s.w.url + '/tailor/'); await s.p.waitForFunction(() => window.planState === 'failed'); await s.fill(); await s.press(); await s.freeRun(''); });
await person('review: Pro past its period, renewed', { t: { ...P(pack(A, 10)), ...late(3) } }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.freeRun(''); s.ok('the pack is whole', s.w.t.resumego_packs[0].uses_remaining === 10); });
await person('review: Pro past its period, renewed, and the run fails', { t: { ...P(pack(A, 10)), ...late(3) }, proFails: true }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.p.waitForTimeout(2500); s.ok('it was tried as Pro', s.failed() === 1, s.failed()); s.ok('no credit, no checkout', s.w.t.resumego_packs[0].uses_remaining === 10 && !s.runs.length && !s.pays.length, [s.runs.length, s.pays.length]); });
await person('review: Pro past its period, ended', { t: { ...P(pack(A, 10)), ...late(3) }, renewed: false }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.freeRunOnly(A); });
await person('review: a code taken out stays out after a refresh', { t: P(pack(A, 10)) }, async (s) => { await s.open(); await s.fill(); await s.p.click('#promoClose'); await s.p.waitForTimeout(400); await s.p.reload(); await s.p.waitForFunction(() => window.planState === 'known'); await s.p.waitForTimeout(700); s.ok('it stays out', (await s.price()) === '$1.00' && !(await s.p.inputValue('#promoCode')), await s.price()); await s.type(A); await s.press(); await s.freeRun(A); });
await person('review: the pack ran out in another window', { t: P(pack(A, 1, 1), pack(B, 3, 2)) }, async (s) => { await s.open(); await s.fill(); s.w.t.resumego_packs[0].uses_remaining = 0; await s.press(); await s.p.waitForTimeout(2000); s.ok('said, no checkout', !s.pays.length && !s.runs.length, [s.runs.length, s.pays.length]); });
await person('review: the code is kept nowhere', { t: P(pack(A, 10)) }, async (s) => { await s.open(); await s.fill(); await s.press(); await s.ran(); await s.p.waitForTimeout(600); const at = await s.p.evaluate((c) => [...Object.entries(localStorage), ...Object.entries(sessionStorage), ['dataLayer', JSON.stringify(window.dataLayer || [])]].filter(([, v]) => v.includes(c)).map(([k]) => k), A); s.ok('not in storage or analytics', !at.length, at); });
console.log(`${W}${ONLY ? ' ' + ONLY : ''}: ${all - bad} of ${all} right`); await b.close(); process.exit(bad || !all ? 1 : 0);
