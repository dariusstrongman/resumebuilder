// test-dash-plan.mjs (12-30): the Plan and Settings tabs and the empty states, for every invented person of dash_states.mjs.
//   node scripts/test-dash-plan.mjs [--browser chromium|webkit] [--width 390|768|1440]       exit 1 on any failure
import { engine, world } from './dashboard_world.mjs';
import { STATES } from './dash_states.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, pause = (ms) => new Promise((r) => setTimeout(r, ms));
const e = await engine(arg('--browser', 'chromium')); let n = 0, bad = 0;
const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 300)); } };
const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
for (const width of arg('--width', '390,768,1440').split(',').map(Number)) {
  async function at(id, tab, f) {
    const N = `${e.name.split(' ')[0]} ${width} ${id} ${tab}: `, w = await world(structuredClone({ ...STATES[id], fail: null })); w.fail = STATES[id].fail || null; const t = await e.tab(width);
    const seen = (words) => t.js(`document.querySelector('html[data-tab] #${tab}View').innerText.includes(${JSON.stringify(words)})`), says = async (...l) => { for (const x of l) ok(N + 'says ' + x, await seen(x), await t.text(`#${tab}View`)); }, not = async (...l) => { for (const x of l) ok(N + 'does not say ' + x, !(await seen(x))); };
    try {
      await t.go(w.url + '/account.html#' + tab); await t.ready(); await pause(150); ok(N + 'nothing jumps while it loads', await t.js('window.__cls') < .05, await t.js('window.__cls')); await f({ t, w, N, says, not });
      ok(N + 'one amber button at most', await t.js(`[...document.querySelectorAll('#${tab}View .btn--main, #${tab}View .svr-btn--main, #${tab}View .job-btn--main')].filter((x) => x.getClientRects().length).length`) <= 1);
      ok(N + 'nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth + 1')); ok(N + 'no script errors', !(await t.js('window.__errs.length')), await t.js('window.__errs'));
    } catch (x) { ok(N + 'walk', false, x.message); }
    await t.close(); w.close();
  }
  const end = (id) => day(STATES[id].t.subscriptions[0].current_period_end), slide = (t, v) => t.js(`(() => { const i = document.getElementById('pickN'); i.value = ${v}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
  const portal = (w) => w.log.filter((x) => x.path === '/__order' && x.mode === 'customer_portal').length, orders = (w) => w.log.filter((x) => x.path === '/__order').length;

  await at('free-new', 'plan', async ({ t, w, N, says, not }) => {
    await says('Pay as you go', '$1', 'for each tailored resume', 'Upgrade to Pro', 'Buy a 10-pack', '$15', '$99 a year'); await not('None yet', 'Manage billing');
    for (const [v, words, best] of [[1, 'Pay $1 each time', ''], [5, 'A 10-pack costs the same', ''], [6, 'Take a 10-pack', 'pack'], [20, 'Take 2 10-packs', 'pack'], [25, 'Three 10-packs or Pro', 'pack pro'], [31, 'Go Pro', 'pro'], [50, 'Go Pro', 'pro']]) { await slide(t, v); const s = await t.text('#pickSay'), b = [await t.seen('#packBest') && 'pack', await t.seen('#proBest') && 'pro'].filter(Boolean).join(' '); ok(N + v + ' a month', s.includes(words) && b === best, [s, b]); }
    ok(N + 'the code field waits', !(await t.seen('#claimCode'))); await t.click('#codeOpen'); ok(N + 'the code field opens and has the cursor', await t.js("document.activeElement.id === 'claimCode'")); await t.click('#claimPackBtn'); ok(N + 'an empty code says what to do', /receipt email/.test(await t.text('#claimMsg')) && !orders(w));
    await t.click('#planCta'); ok(N + 'the plans open, nothing is ordered', await t.seen('#planPicker') && !orders(w));
  });
  await at('free-pack', 'plan', async ({ t, N, says }) => { await says('7', 'of 10 credits left', 'Tailor my resume\u00a0\u00b7 1 credit', 'Show my code', 'Add another code'); await slide(t, 6); ok(N + 'credits cover it', /You have enough/.test(await t.text('#pickSay')) && !(await t.seen('#packBest'))); await slide(t, 12); ok(N + 'only the rest is counted', /For the 5 your credits/.test(await t.text('#pickSay')), await t.text('#pickSay')); await t.click('#packCreditsView'); ok(N + 'the code is shown', /PACK-TEST-0000/.test(await t.text('#resumeModal'))); });
  await at('pro-busy', 'plan', async ({ t, w, N, says, not }) => { await says('Pro, monthly', '31', 'of 50 resumes left', '19 used', 'You get 50 new ones on ' + end('pro-busy'), '$15 on ' + end('pro-busy')); await not('Upgrade', 'Buy a', 'Costs least'); ok(N + 'the bar', await t.js("document.getElementById('haveBar').getAttribute('aria-valuenow') === '31' && document.getElementById('haveFill').style.width === '62%'")); await t.js("document.getElementById('planCta').click()"); await pause(300); ok(N + 'billing opens with Stripe', portal(w) === 1); await t.js("(document.querySelector('.fail__ok, dialog[open] button, .fail button') || { click() {} }).click()"); });
  await at('pro-fresh', 'plan', async ({ says }) => says('50', 'None used yet'));
  await at('pro-limit', 'plan', async ({ says }) => says('2 left until ' + end('pro-limit') + '. After that, each resume takes $1.'));
  await at('pro-out', 'plan', async ({ says }) => says('You used all 50. Until ' + end('pro-out') + ', each resume takes $1.', 'Tailor my resume\u00a0\u00b7 $1'));
  await at('pro-yearly', 'plan', async ({ t, N, says }) => { await says('Pro, yearly', '$99 a year', '$99 on ' + end('pro-yearly')); const m = /new ones on (.+?\d{4})/.exec(await t.text('#haveWhen')); ok(N + 'the 50 come back within a month', m && Date.parse(m[1]) - Date.now() < 32 * 864e5, m && m[1]); });
  await at('pro-cancelled', 'plan', async ({ says, not }) => { await says('You canceled. Pro stays on until ' + end('pro-cancelled'), 'Nothing more', 'Pro ends', 'deleted 30 days after'); await not('Next payment', 'new ones on', 'Upgrade'); });
  await at('pay-failed', 'plan', async ({ t, w, N, says, not }) => { await says('go through', 'Fix my payment', 'Waiting for your card'); await not('Upgrade to Pro', 'Buy a', 'Tailor my resume'); await t.js("document.getElementById('payFix').click()"); await pause(300); ok(N + 'the fix opens billing, no new order', portal(w) === 1 && orders(w) === 1); });
  await at('not-loaded', 'plan', async ({ says, not }) => { await says('We could not load your plan', 'Try again'); await not('Pay as you go', 'Upgrade'); });
  await at('long-names', 'plan', async ({ says }) => says('43'));

  await at('pro-busy', 'settings', async ({ t, w, N, says }) => {
    await t.type('#settingsNameInput', 'Robin'); await t.until("/^Saved$/.test(document.getElementById('settingsNameSaved').textContent)"); ok(N + 'the name saves itself', w.t.profiles[0].display_name === 'Robin' && w.t.profiles[0].target_role === 'Operations Manager', w.t.profiles[0]);
    w.fail = (q) => q.table === 'profiles' && q.act === 'upsert'; await t.type('#settingsRoleInput', 'Shift Lead'); await t.until("/Not saved/.test(document.getElementById('settingsRoleSaved').textContent)"); ok(N + 'the words stay', await t.js("document.getElementById('settingsRoleInput').value") === 'Shift Lead'); w.fail = null; await t.js("document.querySelector('#settingsRoleSaved button').click()"); await t.until("/^Saved$/.test(document.getElementById('settingsRoleSaved').textContent)"); ok(N + 'Try again saves', w.t.profiles[0].target_role === 'Shift Lead');
    await t.type('#settingsNameInput', ''); await t.until("/Type a name/.test(document.getElementById('settingsNameSaved').textContent)"); ok(N + 'an empty name is not saved', w.t.profiles[0].display_name === 'Robin'); await t.js("location.hash = '#plan'"); await pause(150); await t.js("location.hash = '#settings'"); await pause(150); ok(N + 'the old name is back', await t.js("document.getElementById('settingsNameInput').value") === 'Robin');
    await t.type('#settingsRoleInput', 'Night Lead'); await t.js("location.hash = '#plan'"); await pause(500); ok(N + 'leaving the tab saves too', w.t.profiles[0].target_role === 'Night Lead', w.t.profiles[0]); await t.js("location.hash = '#settings'"); await pause(150);
    await t.click('#changePasswordBtn'); await t.type('#pwNew', 'short'); await t.click('#pwSave'); ok(N + 'a short password is explained', /too short/.test(await t.text('#pwMsg')) && !w.log.some((x) => x.auth === 'update')); await t.type('#pwNew', 'long enough words'); await t.js("document.getElementById('pwSave').click()"); await t.until("document.getElementById('pwForm').hidden"); ok(N + 'the new one is set and not kept on the page', w.log.some((x) => x.auth === 'update') && !(await t.js("document.getElementById('pwNew').value")));
    await t.click('#goneOpen'); await says('nobody can bring them back', 'unused 10-pack credits', 'You still have Pro', 'within 30 days'); const href = await t.js("document.getElementById('goneSend').href"); ok(N + 'the email is ready, nothing is deleted here', /^mailto:contact@atshack\.com\?subject=delete%20account&body=/.test(href) && !w.log.some((x) => x.act === 'delete'), href); await t.click('#goneNo'); ok(N + 'Keep my account closes it', !(await t.seen('#gonePart'))); ok(N + 'no job search part without the mark', !(await t.seen('#setJobs')));
  });
  await at('chosen', 'settings', async ({ t, N, says }) => { await says('Your job search', 'Open Jobs for you'); ok(N + 'no answers for applications without that mark', !(await t.seen('#setApply'))); });
  await at('long-names', 'settings', async ({ says }) => says('featherstonehaugh-wellington'));
  await at('free-new', 'jobs', async ({ t, N, says }) => { await says('Getting started', 'Grade your resume'); ok(N + 'one next step', await t.js("document.querySelectorAll('.step--next').length") === 1); });
  await at('free-new', 'resumes', async ({ t, N, says }) => { await t.until("document.querySelector('.svr-empty')"); await says('Tailor your first resume', 'The ones you make show up here'); });
  await at('pro-busy', 'resumes', async ({ t, says }) => { await t.until("document.querySelector('.svr-count')"); await says('8 saved', 'Open one to read it'); });
}
await e.close(); console.log(`test-dash-plan: ${n - bad} of ${n}${bad ? '' : ', ALL PASS'}`); process.exit(bad ? 1 : 0);
