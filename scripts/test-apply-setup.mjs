// test-apply-setup.mjs (12-30): the one-time setup before the first application (assets/apply-setup.js), on the real dashboard page with invented people and a stand-in for
// our server: resumes that agree, that disagree, a nearly empty one, none, and one that does not load. Also: nobody without the mark loads or asks anything.
//   node scripts/test-apply-setup.mjs [--browser chromium|webkit] [--width 390|1440] [--shots DIR]       exit 1 on any failure
import { mkdirSync } from 'node:fs';
import { engine } from './dashboard_world.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
import { PEOPLE } from './job_feed/people.mjs';
const only = process.argv.includes('--only') && process.argv[process.argv.indexOf('--only') + 1].split(';');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, SHOTS = arg('--shots'), pause = (ms) => new Promise((r) => setTimeout(r, ms)); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } };
const A = `Robin Vale
Dallas, TX 75201 | (214) 555-0142 | robin.vale@example.com | linkedin.com/in/robin-vale-example

SUMMARY
Store supervisor. Authorized to work in the US without sponsorship. Looking for $25 an hour. Secret clearance. No criminal record.

EXPERIENCE
**Store Supervisor**
Copper Lane | Dallas, TX | March 2021 - Present
* Ran a team of nine with two pharmacists next door

**Sales Associate**
Harbor & Pine | Plano, TX | June 2017 - February 2021
* Kept the shelves full

EDUCATION
**Associate of Arts in Business**
Collin Example College | Plano, TX | May 2017

SKILLS
Scheduling, Inventory, Cash handling

CERTIFICATIONS
Forklift operator, ServSafe

LANGUAGES
Languages: English, Spanish`;
const B = A.replace('(214) 555-0142', '(469) 555-0188').replace('Dallas, TX 75201', 'Austin, TX 78701').replace('**Associate of Arts in Business**', '**High School Diploma**').replace('robin.vale@example.com', 'ROBIN.VALE@example.com');
const row = (id, title, days, text) => ({ id, user_id: '', title, target_role: title, target_company: null, cover_letter_text: null, builder_json: null, created_at: new Date(Date.now() - days * 864e5).toISOString(), tailored_resume_text: text });
const world = (rows, more = {}) => applyWorld({ quick: true, kinds: ['one'], ...more, seed: (t) => { t.t.resumes = rows.map((r, i) => ({ ...r, id: PEOPLE.pro.resumes[i].id, user_id: t.user.id })); t.t.profiles[0].display_name = 'Robin Vale'; t.user.email = 'robin.vale@example.com'; } });
const HAS = "document.querySelector('dialog.su .submit-btn')", val = (k) => `document.querySelector('.su [data-k=${k}] input, .su [data-k=${k}] select').value`, PCT = "parseInt(document.querySelector('.su__pct').textContent)", pick = (k, v) => `document.querySelector('.su [data-k=${k}] input[value="${v}"]').click()`;
const EMPTY = ['workUS', 'sponsor', 'age', 'shifts', 'start', 'sms', 'site', 'stand', 'background', 'drugtest', 'crime', 'clearance', 'status'];
async function walk(e, width) {
  const N = `${e.name.split(' ')[0]} ${width} `;
  async function part(name, rows, more, f) {
    if (only && !only.includes(name)) return;
    const w = await world(rows, more), t = await e.tab(width), S = w.stub; let step = 'open'; const at = (s) => { step = s; };
    t.last = async (what) => (await t.text('.su__said')) + what; t.pic = async (s) => { if (SHOTS) await t.shot(`${SHOTS}/${e.name.split(' ')[0]}-${width}-${s}.png`); }; t.check = async (l, code) => { const v = await t.js(code); ok(N + name + ': ' + l, v === true, v); };
    const puts = () => S.log.filter((x) => x[0] === 'PUT' && x[1] === 'me'), posts = () => S.log.filter((x) => x[0] === 'POST' && x[1] === 'jobs');
    try { await t.go(w.page); await t.ready(); await f(t, w, S, at, { puts, posts }); const errs = await t.js('window.__errs || []'); ok(N + name + ': no script errors', !errs.length, errs); await t.check('nothing wider than the screen', 'document.documentElement.scrollWidth <= innerWidth + 1'); }
    catch (x) { ok(N + name + ' at ' + step, false, x.message); }
    await t.close(); w.close();
  }
const GO = "[...document.querySelectorAll('.jf-main button')].find((b) => b.textContent === 'Apply' && b.getClientRects().length)";
  // to a job whose form our server can fill in
  const find = async (t, not) => { await t.until("document.querySelectorAll('.jf-job').length > 3", 9000); for (const id of await t.js("[...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)")) { if (id === not) continue; await t.js(`location.hash = '#feed/${id}'`); await t.until(`document.querySelector('.jf-one[data-id="${id}"]:not([aria-busy]) > .jf-t .jf-main:not(.is-wait) .jf-go')`, 9000); await pause(80); if (await t.js(`!!(${GO})`)) return id; } throw new Error('no job to apply to'); };
  const press = async (t) => { await find(t); await t.js(`(${GO}).click()`); await t.until(HAS, 9000); };
  const never = async (t, name) => { for (const k of EMPTY) await t.check(k + ' starts empty', `document.querySelectorAll('.su [data-k=${k}] input').length > 1 && !document.querySelector('.su [data-k=${k}] input:checked')`); await t.check('pay starts empty', val('pay') + " === ''"); };

  await part('agree', [row('a1', 'Store Supervisor', 2, A), row('a2', 'Inventory Lead', 30, A)], {}, async (t, w, S, at, { puts, posts }) => {
    at('the screen'); await press(t); const first = (await t.js('location.hash')).split('/')[1]; await t.pic('agree-top'); await t.check('contact is filled in', `[${['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'zip'].map(val)}].join('|') === 'Robin|Vale|robin.vale@example.com|(214) 555-0142|Dallas|TX|75201'`);
    await t.check('no question about two answers', "!document.querySelector('.su__two')"); await never(t);
    await t.check('education from the resume', "document.querySelector('.su [data-k=education] input:checked').value === 'associate'"); await t.check('has a job now, from the resume', "document.querySelector('.su [data-k=employed] input:checked').value === 'yes'");
    await t.check('skills listed, years empty', "[...document.querySelectorAll('.su [data-k=skills] .su__item input')].map((i) => i.value).join('') === '' && /Scheduling/.test(document.querySelector('.su [data-k=skills]').innerText)");
    await t.check('only the listed licenses', "/Forklift/.test(document.querySelector('.su [data-k=certs]').innerText) && /ServSafe/i.test(document.querySelector('.su [data-k=certs]').innerText) && !/Pharmacist/.test(document.querySelector('.su [data-k=certs]').innerText)");
    await t.check('private: left empty; standing yes: off, words whole', "document.querySelector('.su input[name=su-own]:checked').value === '' && !document.querySelector('.su .ck__agree input').checked && document.querySelector('#suYes').innerText.length > 100");
    await t.check('what is left is said', "/left, each saves you a question: /.test(document.querySelector('.su__left').innerText)"); const before = await t.js(PCT); ok(N + 'agree: percent between', before > 20 && before < 70, before);
    at('nothing saved yet'); ok(N + 'agree: nothing sent before Approve', !puts().length && !posts().length, S.log.map((x) => x.slice(0, 2)));
    at('answers'); await t.js(pick('workUS', 'yes')); await t.until("document.querySelector('.su [data-k=anyEmployer]')"); await t.js(pick('anyEmployer', 'any')); for (const [k, v] of [['sponsor', 'never'], ['age', '21plus'], ['shifts', 'days'], ['start', '14'], ['sms', 'no'], ['site', 'onsite'], ['stand', 'yes'], ['background', 'yes'], ['drugtest', 'yes'], ['crime', 'none']]) await t.js(pick(k, v));
    await t.type('.su [data-k=pay] input', '22.50'); await t.type('.su [data-k=skills] .su__item input', '6'); await t.js("[...document.querySelectorAll('.su [data-k=certs] .su__tick input')].pop().click()"); await t.until("/1 left, each saves you a question: Security clearance/.test(document.querySelector('.su__left').innerText)"); ok(N + 'agree: not 100 with one left', await t.js(PCT) < 100);
    at('jump'); await t.js("document.querySelector('.su__left summary').click(); document.querySelector('.su__left li button').click()"); await pause(300); await t.until("(() => { const r = document.querySelector('.su [data-k=clearance]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.querySelector('.su [data-k=clearance]').contains(document.activeElement); })()"); await t.js(pick('clearance', 'none')); await t.until(PCT + ' === 100'); await t.pic('agree-full');
    await t.js("document.querySelector('.su .ck__agree input').click()"); at('refused save'); S.fail = (m, p) => m === 'PUT' && p === 'me' && 500; await t.click('.su .submit-btn'); await t.until("/Not saved/.test(document.querySelector('.su__said').innerText)"); await t.check('still there with the answers', `${PCT} === 100`); S.fail = null;
    at('approve'); const was = puts().length; await t.click('.su .submit-btn'); await t.until("!document.querySelector('dialog.su')"); ok(N + 'agree: one save', puts().length === was + 1); const m = puts().pop()[2].me;
    ok(N + 'agree: saved profile', m.profile.zip === '75201' && m.profile.phone === '(214) 555-0142' && m.approved > 0, m.profile); ok(N + 'the private choices are marked as their own', m.picked === true); ok(N + 'agree: saved facts', JSON.stringify([m.facts.workUS, m.facts.anyEmployer, m.facts.start, m.facts.pay, m.facts.shifts, m.facts.education, m.facts.crime, m.facts.gender, m.facts.disability]) === JSON.stringify(['yes', 'any', 14, { amount: 22.5, unit: 'hour' }, ['days'], 'associate', 'none', null, null]), m.facts);
    ok(N + 'agree: lists', JSON.stringify(m.facts.skills) === '[{"name":"Scheduling","years":6}]' && m.facts.certs.map((c) => c.id).join() === 'forklift,servsafe' && !('languages' in m.facts), [m.facts.skills, m.facts.certs]); ok(N + 'agree: the yes in the exact words', m.yes && /^Tick this standard box/.test(m.yes.words) && m.yes.at > 0, m.yes);
    at('applies'); await t.until("document.querySelector('.ap-bar:not([hidden])')"); for (let i = 0; i < 60 && !posts().length; i++) await pause(100); ok(N + 'agree: the application starts by itself', posts().length === 1 && posts()[0][2].applications[0].profile.phone === '(214) 555-0142', posts().length);
    at('second time'); await t.go('about:blank'); await t.go(w.page); await t.ready(); await find(t, +first); await t.check('setup is not fetched again before a press', '!window.ATSApplySetupScreen'); await t.js(`(${GO}).click()`); await pause(1200); await t.check('it opens only once', "!document.querySelector('dialog.su')"); await t.check('nothing kept in the browser', "!/555-0142|21plus/.test(JSON.stringify(localStorage) + JSON.stringify(sessionStorage))");
  });

  // somebody from abroad, new here: the setup comes first, and it must not turn them into an American
  await part('abroad', [row('m1', 'Store Supervisor', 2, A.replace('Dallas, TX 75201 | (214) 555-0142', 'Munich, DE | 0049 89 5550136'))], {}, async (t, w, S, at, { puts, posts }) => {
    const away = "[...document.querySelectorAll('.su .su__tick')].find((l) => l.innerText.trim() === 'I live outside the US').querySelector('input')", gone = (k) => `document.querySelector('.su [data-k=${k}]').getClientRects().length === 0`;
    at('the screen'); await press(t); await t.check('"Munich, DE" is no Delaware, and the whole number stands there', `[${val('city')}, ${val('state')}, ${val('phone')}].join() === ',,0049 89 5550136'`);
    const before = await t.js("document.querySelector('.su__left').innerText"); ok(N + 'abroad: state and ZIP stand among what is left', /State/.test(await t.js("document.querySelector('.su__left').textContent")) && /ZIP/.test(await t.js("document.querySelector('.su__left').textContent")), before);
    at('the box'); await t.js(`${away}.click()`); await t.check('state and ZIP are gone', `${gone('state')} && ${gone('zip')}`); await t.check('and are no must any more', "!/State|ZIP/.test(document.querySelector('.su__left').textContent)"); await t.pic('abroad');
    await t.js(`${away}.click()`); await t.check('taken back: they are asked again', `!(${gone('state')}) && /State/.test(document.querySelector('.su__left').textContent)`); await t.js(`(() => { const s = document.querySelector('.su [data-k=state] select'); s.value = 'TX'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await t.js(`${away}.click()`);
    at('typing'); await t.type('.su [data-k=city] input', 'Munich');
    at('approve'); await t.click('.su .submit-btn'); await t.until("!document.querySelector('dialog.su')"); const m = puts().pop()[2].me; ok(N + 'abroad: saved without a state, a ZIP or a country, also after one was chosen before', m.profile.abroad === true && m.profile.city === 'Munich' && m.profile.phone === '0049 89 5550136' && !('state' in m.profile) && !('zip' in m.profile) && !('country' in m.profile), m.profile);
    at('hand over'); for (let i = 0; i < 80 && !posts().length; i++) await pause(100); const one = posts()[0]?.[2].applications[0]?.profile; ok(N + 'abroad: handed over without a state, a ZIP or a country', !!one && one.city === 'Munich' && one.phone === '0049 89 5550136' && !one.state && !one.zip && !one.country, one);
  });

  await part('disagree', [row('b1', 'Store Supervisor', 2, A), row('b2', 'Inventory Lead', 30, B)], {}, async (t, w, S, at, { puts }) => {
    at('flags'); await press(t); const flags = await t.js("[...document.querySelectorAll('.su__two')].map((x) => x.dataset.two).join()"); ok(N + 'disagree: phone, place, education flagged; email in capitals is the same', flags === 'phone,place,education', flags);
    await t.check('the newest stands there', `${val('phone')} === '(214) 555-0142' && ${val('city')} === 'Dallas'`); await t.check('both values, with the resume each came from', "(() => { const x = document.querySelector('[data-two=phone]').innerText; return /214/.test(x) && /469/.test(x) && /Store Supervisor, /.test(x) && /Inventory Lead, /.test(x); })()"); await t.check('the one we use is marked', "[...document.querySelectorAll('[data-two=phone] .su__pick')].map((x) => x.classList.contains('is-on')).join() === 'true,false' && /We use the newest one/.test(document.querySelector('[data-two=phone]').innerText)"); await t.js("document.querySelector('[data-two=phone]').scrollIntoView({ block: 'center' })"); await t.pic('disagree');
    at('one tap'); const p = await t.js(PCT); await t.click('[data-two=phone] .su__pick:last-child'); await t.until("!document.querySelector('[data-two=phone]')"); await t.check('the older one, by one tap', `${val('phone')} === '(469) 555-0188'`); ok(N + 'disagree: it counted before too', await t.js(PCT) === p, [p, await t.js(PCT)]);
    await t.click('[data-two=place] .su__pick:last-child'); await t.check('town, state and ZIP together', `[${val('city')}, ${val('state')}, ${val('zip')}].join() === 'Austin,TX,78701'`);
    at('leave early'); await t.js("window.__edu = document.querySelector('.su [data-k=education] input:checked').value"); await t.click('.su .submit-btn'); await t.until("!document.querySelector('dialog.su')"); const m = puts().pop()[2].me; ok(N + 'disagree: what stood on the screen is saved, also where nobody tapped', m.facts.education === (await t.js('window.__edu')) && m.profile.phone === '(469) 555-0188' && m.profile.zip === '78701', m); ok(N + 'disagree: no yes, never asked facts missing', m.yes === null && !('workUS' in m.facts) && !('crime' in m.facts) && !('pay' in m.facts), m.facts); await t.until("document.querySelector('.ap-bar:not([hidden])')");
  });

  await part('typed', [row('t1', 'Store Supervisor', 2, A), row('t2', 'Inventory Lead', 30, B)], {}, async (t, w, S, at, { puts, posts }) => {
    at('typing settles it'); await press(t); await t.type('.su [data-k=phone] input', '214 555'); await t.until("!document.querySelector('[data-two=phone]')"); await t.click('.su .submit-btn'); await t.until("/phone number looks incomplete/.test(document.querySelector('.su__said').innerText)"); ok(N + 'typed: nothing saved', !puts().length);
    at('close and open'); await t.click('.su__x'); await t.until("!document.querySelector('dialog.su')"); await pause(400); ok(N + 'typed: closing applies nowhere', !posts().length && !puts().length); await press(t); await t.check('what was typed is still there', `${val('phone')} === '214 555'`);
    at('skip'); await t.js("[...document.querySelectorAll('.su__foot button')].find((b) => b.textContent === 'Skip for now').click()"); await t.until("document.querySelector('.ap-bar:not([hidden])')"); for (let i = 0; i < 60 && !posts().length; i++) await pause(100); ok(N + 'typed: skipping still applies, nothing saved', posts().length === 1 && !puts().length);
  });

  for (const [name, rows] of [['nearly empty', [row('c1', 'Notes', 2, 'Robin Jane Vale\nLooking for work')]], ['no resume', []]]) await part(name, rows, {}, async (t, w, S, at) => {
    at('the screen'); if (rows.length) await press(t); else { await t.until('window.ATSApplyCalls', 9000); await t.js("(async () => { for (const [k, u] of [['script', '/extension/src-apply/apply/questions-data.js'], ['script', '/extension/src-apply/apply/person.js'], ['link', '/assets/apply-setup.css'], ['script', '/assets/apply-setup.js']]) await new Promise((yes) => { const x = document.createElement(k); if (k === 'link') { x.rel = 'stylesheet'; x.href = u; } else x.src = u; x.onload = yes; document.head.append(x); }); ATSApplySetupScreen.open({ me: null, yesWords: 'Tick them.', who: { name: 'Robin Vale', email: 'robin.vale@example.com' }, resumes: async () => [], save: async (m) => { window.__me = m; }, next: () => { window.__next = 1; } }); })()"); await t.until(HAS); }
    await t.check('the account\u2019s email is there, phone is empty', `${val('email')} === 'robin.vale@example.com' && ${val('phone')} === ''`); await never(t); if (rows.length) await t.check('a name of three words is asked, not split', `${val('firstName')} === '' && /Robin Jane Vale/.test(document.querySelector('.su').innerText)`); await t.check('certs can be none', "/I have none/.test(document.querySelector('.su [data-k=certs]').innerText)"); await t.pic(name.replace(' ', '-'));
    if (!rows.length) { await t.check('it says there is no resume', "/no saved resume/.test(document.querySelector('.su').innerText)"); await t.click('.su .submit-btn'); await t.check('an empty phone is said once, not blocked', "/Your phone is empty/.test(document.querySelector('.su__said').innerText) && !window.__next"); await t.click('.su .submit-btn'); await t.until('window.__next === 1'); await t.check('saved without guesses', "!('workUS' in __me.facts) && !('education' in __me.facts) && !('certs' in __me.facts)"); }
  });

  await part('not loaded', [row('d1', 'Store Supervisor', 2, A)], {}, async (t, w, S, at) => {
    at('fail'); await find(t); const old = w.fail; w.fail = (q) => (q.table === 'resumes' && /tailored_resume_text/.test(q.cols || '') ? { error: { message: 'x' } } : null);
    await t.js(`(${GO}).click()`); await t.until(HAS, 15000); const x = await t.text('.su__body'); w.fail = old; if (/did not load/.test(x)) { await t.pic('not-loaded'); await t.js("[...document.querySelectorAll('.su button')].find((b) => b.textContent === 'Try again').click()"); await t.until(`${val('phone')} === '(214) 555-0142'`); } ok(N + 'not loaded: said, or it was read before', /did not load/.test(x) || /555-0142/.test(await t.js(val('phone'))), x.slice(0, 200));
  });

  await part('edit', [row('e1', 'Store Supervisor', 2, A)], { me: { profile: { firstName: 'Robin', lastName: 'Vale', phone: '(972) 555-0100' }, facts: { workUS: 'yes', crime: 'none', certs: [], later: 'kept' }, yes: null, approved: 5 } }, async (t, w, S, at) => {
    at('approved'); await find(t); await t.js(`(${GO}).click()`); await pause(1000); await t.until(HAS); await t.check('approved before this release with parts left out: shown once more, filled in', "/Finish your setup/.test(document.querySelector('.su').innerText) && /each saves you a question/.test(document.querySelector('.su__left').innerText)"); await t.check('email and place come from the resume, what they said stays', `${val('email')} === 'robin.vale@example.com' && ${val('city')} === 'Dallas' && ${val('phone')} === '(972) 555-0100'`); await t.pic('again');
    at('site'); await t.js("document.querySelectorAll('.su [data-k=site] input').forEach((i) => { if (i.value === 'remote') i.click(); })"); await t.check('at home only: no distance asked', "document.querySelector('.su [data-k=site] .su__extra').hidden"); await t.js("document.querySelector('.su [data-k=site] input[value=onsite]').click()"); await t.js("(() => { const s = document.getElementById('su-siteMiles'); s.value = '40'; s.dispatchEvent(new Event('change', { bubbles: true })); })()"); await t.type('#su-avail', 'Monday to Friday, any shift, from January 15'); await t.js("document.querySelector('.su [data-k=site]').scrollIntoView({ block: 'center' })"); await t.pic('site');
    await t.click('.su .submit-btn'); await t.until("!document.querySelector('dialog.su')"); { const m = S.me; ok(N + 'edit: distance and own words are kept', m.facts.siteMiles === 40 && m.facts.avail === 'Monday to Friday, any shift, from January 15' && m.profile.email === 'robin.vale@example.com' && m.profile.linkedin && m.approved > 5, m); }
    at('edit'); await t.js("(async () => { for (const u of ['/extension/src-apply/apply/questions-data.js', '/extension/src-apply/apply/person.js', '/assets/apply-setup.js']) await new Promise((yes) => { const x = document.createElement('script'); x.src = u; x.onload = yes; document.head.append(x); }); ATSApplySetupScreen.open({ edit: true, me: { profile: { phone: '(972) 555-0100' }, facts: { workUS: 'yes', crime: 'none', certs: [], later: 'kept' }, yes: null }, yesWords: 'Tick them.', who: {}, resumes: async () => [{ name: 'One', at: '2026-12-01', text: " + JSON.stringify(A) + " }], save: async (m) => { window.__me = m; }, next: () => { window.__next = 1; } }); })()"); await t.until(HAS);
    await t.check('what they said stands over the resume', `${val('phone')} === '(972) 555-0100' && document.querySelector('.su [data-k=crime] input:checked').value === 'none'`); await t.click('.su .submit-btn'); await t.until('window.__me'); await t.check('saved, unknown settings kept, no application', "__me.facts.later === 'kept' && Array.isArray(__me.facts.certs) && !window.__next");
  });

  await part('not marked', [row('f1', 'Store Supervisor', 2, A)], { unmarked: true }, async (t, w, S) => { await pause(1500); await t.check('nothing loaded', "!window.ATSApply && !window.ATSApplySetup && !document.querySelector('script[src*=\"questions-data\"],script[src*=\"apply-setup\"],script[src*=\"apply.js\"]')"); ok(N + 'not marked: nothing asked', !S.log.length, S.log); });
}
for (const b of (arg('--browser') || 'chromium,webkit').split(',')) { const e = await engine(b); for (const w of (arg('--width') || '390,1440').split(',')) await walk(e, +w); await e.close(); }
await shut(); console.log(`test-apply-setup: ${n - bad} of ${n}${bad ? '' : ', ALL PASS'}`); process.exit(bad ? 1 : 0);
