// test-glide-account.mjs (12-30): Plan and Settings in the Glide look, for every kind of person. Invented people, every order answered on this computer (scripts/dashboard_world.mjs).
//   node scripts/test-glide-account.mjs [--browser chromium|webkit] [--width 390|1024|1440] [--shots DIR]      exit 1 on any failure
// Without --browser and --width the six pairs run side by side. A browser that is missing is a failure, not a skip.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { ROOT, engine, world } from './dashboard_world.mjs';
import { STATES } from './dash_states.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, pause = (ms) => new Promise((r) => setTimeout(r, ms));
const WIDTHS = ['390', '1024', '1440'], SHOTS = arg('--shots');
if (!arg('--browser') || !arg('--width')) {
  const pairs = (arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']).flatMap((b) => (arg('--width') ? [arg('--width')] : WIDTHS).map((w) => [b, w]));
  const codes = await Promise.all(pairs.map(([b, w]) => new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--browser', b, '--width', w, ...(SHOTS ? ['--shots', SHOTS] : [])], { stdio: 'inherit' }).on('close', done))));
  console.log(codes.some(Boolean) ? 'test-glide-account: FAILED' : 'test-glide-account: every pair passed'); process.exit(codes.some(Boolean) ? 1 : 0);
}
const width = +arg('--width'), e = await engine(arg('--browser'), 20 + WIDTHS.indexOf(arg('--width'))); let n = 0, bad = 0, blind = 0;   // blind: a phone-sized WebKitGTK window never gets the focus from the screen, so no ring can be drawn in it; the same rules are checked in the other five
const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', e.name, width, name, JSON.stringify(seen ?? '').slice(0, 400)); } };
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), end = (id) => day(STATES[id].t.subscriptions[0].current_period_end), short = (d) => d.replace(/, \d{4}$/, '');

// every text in the panel against what is behind it (WCAG AA), and every field's edge (3 to 1). The dark card counts with its lightest blue.
const CONTRAST = `(() => {
  const rgb = (c) => { const m = c.match(/[\\d.]+/g).map(Number); return [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; }, lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, over = (t, b) => [0, 1, 2].map((i) => t[i] * t[3] + b[i] * (1 - t[3]));
  const behind = (x) => { for (let p = x; p; p = p.parentElement) { if (p.classList.contains('g-dark')) return [36, 72, 127]; if (p.classList.contains('page-h')) return [18, 48, 92]; const c = rgb(getComputedStyle(p).backgroundColor); if (c[3] > .99) return c.slice(0, 3); } return [255, 255, 255]; };
  const out = [], panel = document.querySelector('html[data-tab=plan] #planView, html[data-tab=settings] #settingsView');
  for (const x of panel.querySelectorAll('*')) { const s = getComputedStyle(x); if (!x.getClientRects().length || s.visibility === 'hidden' || x.closest('[aria-hidden=true]') && !x.closest('.pick__marks')) continue;
    if ([...x.childNodes].some((c) => c.nodeType === 3 && c.data.trim())) { const b = behind(x), r = ratio(over(rgb(s.color), b), b), big = parseFloat(s.fontSize) >= 24 || parseFloat(s.fontSize) >= 18.66 && s.fontWeight >= 700; if (r < (big ? 3 : 4.5)) out.push(x.textContent.trim().slice(0, 30) + ' ' + r.toFixed(2)); }
    if (x.matches('input:not([type=range])')) { const r = ratio(rgb(s.borderTopColor), behind(x.parentElement)); if (r < 3) out.push('#' + x.id + ' edge ' + r.toFixed(2)); } }
  return out; })()`;
// every control that can be reached: its ring is 3px and 3 to 1 against what is around it
const FOCUS = `(() => { const out = [], panel = document.querySelector('html[data-tab=plan] #planView, html[data-tab=settings] #settingsView'), was = document.activeElement, y = scrollY;
  for (const x of panel.querySelectorAll('a[href],button,summary,input')) { if (x.disabled || !x.getClientRects().length || getComputedStyle(x).visibility === 'hidden') continue; x.focus({ preventScroll: true }); x.getAnimations().forEach((a) => a.finish()); const s = getComputedStyle(x), want = x.closest('.g-dark') ? 'rgb(255, 181, 71)' : 'rgb(43, 95, 196)'; if (s.outlineStyle !== 'solid' || parseFloat(s.outlineWidth) < 3 || s.outlineColor !== want) out.push((x.id || x.textContent.trim()) + ' ' + s.outline); }
  was && was.focus && was.focus({ preventScroll: true }); scrollTo(0, y); return out; })()`;
const TOUCH = `[...document.querySelectorAll('html[data-tab=plan] #planView :is(a.g-btn,a.g-link,button), html[data-tab=settings] #settingsView :is(a.g-btn,button,input)')].filter((x) => x.getClientRects().length && !x.closest('.saved')).filter((x) => x.getBoundingClientRect().height < 43.5).map((x) => x.id || x.textContent)`;
const PRICES = ['$1', '$5', '$15', '$99'];   // the prices of the page before this look; the slider's sums are checked in test-dash-plan.mjs

async function at(id, tab, f) {
  const N = `${id} ${tab}: `, s = STATES[id], w = await world(structuredClone({ ...s, fail: null, feed: null, apply: null })); w.fail = s.fail || null; w.feed = s.feed || null; w.apply = s.apply || null; w.delay = (q) => (slow && q.table ? 500 : 0); let slow = true; const t = await e.tab(width);
  const text = () => t.text(`#${tab}View`), says = async (...l) => { const x = await text(); for (const y of l) ok(N + 'says ' + y, x.includes(y), x); }, not = async (...l) => { const x = await text(); for (const y of l) ok(N + 'does not say ' + y, !x.includes(y)); };
  try {
    await t.go(w.url + '/account.html#' + tab);
    // where things stand while it loads is where they stand afterwards
    const where = `['.g-head h1', '.have, .plan-failed .acc-problem', '.set__c'].map((q) => { const x = [...document.querySelectorAll('#${tab}View :is(' + q + ')')].find((x) => x.getClientRects().length); return x ? Math.round(x.getBoundingClientRect().top) : null; })`;
    let before = null; try { if (await t.js("document.getElementById('dashboard').classList.contains('is-loading')")) before = await t.js(where); } catch {}
    ok(N + 'the loading page was seen', !!before); slow = false; await t.ready(); await pause(120); if (before && id !== 'not-loaded') ok(N + 'title and first card stay where they were', JSON.stringify(before) === JSON.stringify(await t.js(where)), [before, await t.js(where)]);
    const cls = await t.js('window.__cls || 0'); ok(N + 'no layout jump', cls < .02, cls);
    if (SHOTS) { await pause(950); await t.shot(join(SHOTS, `${id}-${tab}-${width}-${arg('--browser')}.png`)); }
    if (f) await f({ t, w, N, says, not, text });
    const low = await t.js(CONTRAST); ok(N + 'contrast', !low.length, low);
    await t.key('Tab'); if (await t.js('document.hasFocus()')) { const dim = await t.js(FOCUS); ok(N + 'visible focus', !dim.length, dim); } else blind++; const small = await t.js(TOUCH); ok(N + 'large enough to press', !small.length, small);
    ok(N + 'one amber button at most', await t.js(`[...document.querySelectorAll('#${tab}View :is(.g-btn--go,.btn--main,.submit-btn:not(.submit-btn--light))')].filter((x) => x.getClientRects().length && getComputedStyle(x).backgroundColor === 'rgb(255, 181, 71)').length`) <= 1);
    ok(N + 'nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth + 1')); ok(N + 'no script errors', !(await t.js('window.__errs.length')), await t.js('window.__errs'));
    if (tab === 'plan') { const say = await t.text('#pickSay'), all_ = await text(), seen = [...new Set(all_.replace(say, '').replace(await t.text('#pickSay'), '').match(/\$\d+(\.\d+)?/g) || [])].filter((p) => !PRICES.includes(p)); ok(N + 'no new price', !seen.length, seen); }
    ok(N + 'no dash as a pause', !/[\u2013\u2014]| - /.test(await text()));
  } catch (x) { ok(N + 'walk', false, x.message); }
  await t.close(); w.close();
}
const orders = (w) => w.log.filter((x) => x.path === '/__order'), next = (t) => t.text('#haveNext');
const go = async ({ t, N }, words) => ok(N + 'the next step', (await t.text('#haveGo')).replace(/\u00a0/g, ' ') === words && await t.js("new URL(document.getElementById('haveGo').href).pathname") === '/tailor/', await t.text('#haveGo'));
const incl = async ({ t, N, says }) => { await says('What your Pro includes', 'A resume tailored to each job', 'A cover letter with each one', 'Every resume saved', 'One list for all your jobs'); ok(N + 'each part leads there', (await t.js("[...document.querySelectorAll('#inclCard a')].map((a) => a.getAttribute('href')).join()")) === '/tailor/,#resumes,#jobs'); };
const ask = async ({ t, w, N }, press, want) => { const from = orders(w).length; await t.js(press); await pause(300); const o = orders(w).slice(from).map(({ path, access_token, site_url, user_email, ...x }) => x); ok(N + 'the billing call is the old one', JSON.stringify(o) === JSON.stringify(want), o); await t.js("(document.querySelector('.fail__ok, dialog[open] button, .fail button') || { click() {} }).click()"); };

// ---- Plan
await at('free-new', 'plan', async (c) => { await c.says('Pay as you go', '$1', 'nothing renews'); await c.not('so far', 'What your Pro includes'); await go(c, 'Tailor my resume · $1'); ok(c.N + 'words', /Start with one job/.test(await next(c.t)));
  await ask(c, "document.getElementById('buyPackBtn').click()", [{ mode: 'buy_pack' }]); await ask(c, "document.getElementById('planCta').click(); document.querySelector('[name=planChoice][value=pro_yearly]').click(); document.getElementById('planContinue').click()", [{ mode: 'create_subscription', plan: 'pro_yearly', user_id: 'u-1' }]); await c.t.js("document.querySelector('#planPicker .modal__close').click()"); });
await at('free-one', 'plan', async (c) => { await c.says('You have tailored 1 resume so far.', '$1', 'nothing renews'); await go(c, 'Tailor my resume · $1'); ok(c.N + 'words', /Found another job/.test(await next(c.t))); });
await at('free-pack', 'plan', async (c) => { await c.says('7', 'of 10 credits left', 'never expire and nothing renews'); await go(c, 'Tailor my resume · 1 credit'); await c.not('Nearly used up'); await c.t.click('#codeOpen'); await c.t.type('#claimCode', 'PACK-ABCD-EFGH'); await ask(c, "document.getElementById('claimPackBtn').click()", [{ mode: 'claim_pack', code: 'PACK-ABCD-EFGH' }]); });
await at('pack-low', 'plan', async (c) => { await c.says('1', 'of 10 credits left', 'Nearly used up. Use it when you find a job you like.', 'never expire', 'Buy another 10-pack'); await go(c, 'Tailor my resume · 1 credit'); await c.not('hurry', 'last chance', 'only'); });
await at('pro-busy', 'plan', async (c) => { await c.says('Pro, monthly', '31', '$15 a month', '$15 on ' + end('pro-busy')); await incl(c); await go(c, 'Tailor my resume'); ok(c.N + 'words', /It is included/.test(await next(c.t))); await ask(c, "document.getElementById('planCta').click()", [{ mode: 'customer_portal', user_id: 'u-1' }]); });
await at('pro-yearly', 'plan', async (c) => { await c.says('Pro, yearly', '$99 a year', '$99 on ' + end('pro-yearly')); await incl(c); await go(c, 'Tailor my resume'); });
await at('pro-limit', 'plan', async (c) => { await c.says('2 left.'); await incl(c); });
await at('pro-out', 'plan', async (c) => { await c.says('You used all 50.'); await go(c, 'Tailor my resume · $1'); ok(c.N + 'no line that calls it included', !(await c.t.seen('#haveNext'))); });
await at('pro-cancelled', 'plan', async (c) => { await c.says('You canceled. Pro stays on until ' + end('pro-cancelled'), 'yours to use until ' + short(end('pro-cancelled')), 'Nothing more', 'Pro ends'); await incl(c); await c.not('Next payment'); });
await at('pay-failed', 'plan', async (c) => { await c.says('go through', 'Fix my payment', 'Waiting for your card'); await c.not('What your Pro includes', 'Tailor my resume'); await ask(c, "document.getElementById('payFix').click()", [{ mode: 'customer_portal', user_id: 'u-1' }]); });
await at('not-loaded', 'plan', async (c) => { await c.says('We could not load your plan'); await c.not('$', 'What your Pro includes'); });
await at('long-names', 'plan');

// ---- Settings
const groups = (t) => t.js("[...document.querySelectorAll('#settingsView .set__t h2')].filter((h) => h.getClientRects().length).map((h) => h.textContent).join()");
await at('chosen', 'settings', async ({ t, N, says }) => { ok(N + 'the groups', await groups(t) === 'About you,Finding jobs,My answers for applications,Email,Privacy and data,For developers', await groups(t)); await says('Your job search', 'Open my answers', 'riley@example.com', 'Your resume text and postings are never used to train an AI model.'); });
await at('free-new', 'settings', async ({ t, N }) => ok(N + 'no part that is not switched on', await groups(t) === 'About you,Finding jobs,Email,Privacy and data,For developers', await groups(t)));
await at('long-names', 'settings');
await at('pro-busy', 'settings', async ({ t, w, N, says }) => {
  const tall = () => t.js("document.querySelector('.set__c').offsetHeight + ',' + document.getElementById('settingsRoleInput').closest('.set__c').offsetHeight + ',' + Math.round(document.getElementById('setSecCard').getBoundingClientRect().top + scrollY)"), h = await tall(), said = (f) => t.text(`#settings${f}Saved`), until = (f, re) => t.until(`${re}.test(document.getElementById('settings${f}Saved').textContent)`);
  await t.type('#settingsNameInput', 'Robin'); await until('Name', '/^Saved$/'); ok(N + 'Saved, and it is saved', w.t.profiles[0].display_name === 'Robin'); ok(N + 'Saved moves nothing', await tall() === h, [h, await tall()]);
  w.fail = (q) => q.table === 'profiles' && q.act === 'upsert'; await t.type('#settingsRoleInput', 'Shift Lead'); await until('Role', '/Not saved. Check your connection/'); ok(N + 'no connection moves nothing', await tall() === h, [h, await tall()]); if (SHOTS) await t.shot(join(SHOTS, `not-saved-${width}-${arg('--browser')}.png`)); ok(N + 'contrast of the message', !(await t.js(CONTRAST)).length, await t.js(CONTRAST));
  w.fail = null; w.refuse = (q) => q.table === 'profiles' && q.act === 'upsert' && 'row-level security'; await t.js("document.querySelector('#settingsRoleSaved button').click()"); await until('Role', '/^Not saved\\. Try again/'); ok(N + 'a refusal does not blame the connection', !/connection/.test(await said('Role')), await said('Role'));
  w.refuse = (q) => q.table === 'profiles' && q.act === 'upsert' && 'Error: signed-out'; await t.js("document.querySelector('#settingsRoleSaved button').click()"); await until('Role', '/Sign in again/'); ok(N + 'the words stay', await t.js("document.getElementById('settingsRoleInput').value") === 'Shift Lead' && w.t.profiles[0].target_role !== 'Shift Lead');
  w.refuse = null; await t.js("document.querySelector('#settingsRoleSaved button').click()"); await until('Role', '/^Saved$/'); ok(N + 'and then it is saved', w.t.profiles[0].target_role === 'Shift Lead');
  await t.click('#settingsAvatarBtn'); ok(N + 'the picture opens', await t.seen('#avatarModal')); await t.js("document.querySelector('#avatarModal .modal__close').click()");
  await t.click('#changePasswordBtn'); ok(N + 'the password form', await t.seen('#pwNew')); await t.click('#goneOpen'); await says('Do you want your account deleted for good?', 'Nobody can bring them back', 'Nothing is deleted until you send the email. A person then does it within 30 days.'); ok(N + 'nothing is deleted', !w.log.some((x) => x.act === 'delete'));
  if (SHOTS) { await t.js("document.getElementById('gonePart').scrollIntoView({ block: 'center', behavior: 'instant' })"); await pause(500); await t.shot(join(SHOTS, `delete-${width}-${arg('--browser')}.png`)); }
});
await at('pro-busy', 'settings', async ({ t, N }) => { await t.js("document.querySelector('#apiPart summary').click()"); await pause(200); ok(N + 'the API opens', await t.js("document.getElementById('apiPart').open")); });

// ---- glide.css: every name of the first version is still there, and it holds only names and variables
const css = readFileSync(join(ROOT, 'assets/glide.css'), 'utf8').replace(/\/\*[^]*?\*\//g, '');
for (const x of ['.g-card', '.g-btn', '.g-btn--go', '.g-tile', '.g-ring', '.g-chip', '.g-chip--no', '--g-soft', '--g-line', '--g-navy', '--g-amber', '--g-tint', '--g-ok', '--g-okb', '--g-warnb', '--g-warn', '--g-ease']) ok('glide.css has ' + x, css.includes(x + (x[0] === '-' ? ':' : '')));
const other = [...css.replace(/@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*\}/g, '').replace(/@media\([^{]*\{/g, '').matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1]).filter((q) => !/\.g-|^\.dash$/.test(q)); ok('glide.css styles no page', !other.length, other);
await e.close(); console.log(`test-glide-account ${e.name} ${width}: ${n - bad} of ${n}${bad ? '' : ', ALL PASS'}${blind ? `, focus rings not checked on ${blind} pages (this window has no focus)` : ''}`); process.exit(bad || blind && !(e.name === 'WebKitGTK' && width < 600) ? 1 : 0);
