// test-job-feed-page.mjs (12-30): the "Jobs for you" tab on the real dashboard page, every state and button, 390 and 1440 wide, Chromium and WebKit.
// The server's own code answers, from a real Postgres in this process; the jobs and the people are invented. Nothing leaves this computer.
//   node scripts/test-job-feed-page.mjs [--browser chromium|webkit] [--shots DIR]       exit 1 on any failure
import { mkdirSync } from 'node:fs';
import { world, engine } from './dashboard_world.mjs';
import { database } from './job_feed/local.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { PEOPLE, tables } from './job_feed/people.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, SHOTS = arg('--shots'); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 300)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });

const FIRMS = ['Northgate Home & Garden', 'Harbor & Pine', 'Copper Lane', 'Fieldhouse Outdoor', 'Willow Market', 'Juniper Row', 'Oak & Ember', 'Bramble Books', 'Tilden Supply', 'Marlow Kitchen'], TOWNS = [['Dallas', 32.79, -96.77], ['Plano', 33.03, -96.69], ['Irving', 32.81, -96.95], ['Frisco', 33.16, -96.82], ['Garland', 32.91, -96.63]];
const NEEDS = ['Requirements\n2 years of retail experience\nCash handling, scheduling, inventory management and payroll\nVisual merchandising and Microsoft Excel\nP&L reporting', 'Requirements\nSpanish, cash handling, POS systems\nLoss prevention\nHigh school diploma or GED', 'Requirements\nWorkday, KPI reporting, scheduling\nCustomer service and coaching\nForklift certification'];
const day = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
const JOBS = Array.from({ length: 20 }, (_, i) => ({ id: 1000 + i, mark: i, title: ['Store Manager', 'Assistant Store Manager', 'Retail Store Manager'][i % 3], company: FIRMS[i % 10], city: TOWNS[i % 5][0], state: 'TX', lat: TOWNS[i % 5][1], lon: TOWNS[i % 5][2], remote: false,
  pay_min: i % 3 ? null : 56000 + i * 500, pay_max: i % 3 ? null : 64000 + i * 500, pay_unit: i % 3 ? null : 'year', family: 'store-manager', system: i % 2 ? 'greenhouse' : 'workday', url: 'https://jobs.example.com/' + i, posted: i === 19 ? null : day(i * 2), needs: NEEDS[i % 3], posting: 'The whole posting. ' + NEEDS[i % 3], kind: i % 2 ? 'Part time' : 'Full time', shift: i % 4 ? null : 'Nights' }))
  .concat([0, 1].map((i) => ({ id: 2000 + i, mark: i, title: 'Warehouse Associate', company: FIRMS[i], city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: 19, pay_max: 21.5, pay_unit: 'hour', family: 'warehouse-worker', system: 'paycom', url: 'https://jobs.example.com/w' + i, posted: day(1), needs: 'Requirements\nForklift, RF scanner, order picking' })))
  .concat([{ id: 3000, mark: 1, title: 'Store Manager <img src=x onerror=alert(1)>', company: '"><script>bad()</script>', city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: null, pay_max: null, pay_unit: null, family: 'store-manager', system: '', url: 'https://jobs.example.com/x', posted: day(0), needs: NEEDS[0] }]);
let says = 'open'; const gone = new Set(), d = await database({ stillOpen: async (u) => (gone.has(u) ? 'closed' : says) }); await d.rpc('job_feed_put', { p: JOBS }); await d.on(true);

async function walk(e, width) {
  const N = `${e.name.split(' ')[0]} ${width} `, phone = width < 900;
  async function visit(who, f, o = {}) { if (arg('--only') && !o[arg('--only')]) return;
    const p = PEOPLE[who]; await d.sql('delete from job_feed_days'); await d.sql('delete from job_feed_prefs'); await d.sql('update job_feed_jobs set closed_at = null, checked_at = null'); gone.clear(); says = o.state || 'open'; await d.person(p); if (p.search && !o.unset) await d.ask(p.id, { action: 'save', prefs: { ...p.search, ...o.search } });
    const w = await world({ ...tables(p), feed: o.feed || ((b) => d.ask(p.id, b)), apply: o.apply && o.apply.answer, inject: (o.off ? '' : '<script>window.ATS_JOB_FEED = 1</script>') + (o.apply ? "<script>window.ATS_APPLY = '/__apply'</script>" : '') }), t = await e.tab(width); let step = 'open';
    try {
      await t.go(w.url + '/__blank'); if (o.before) await t.js(o.before); await t.go(w.url + '/account.html' + (o.hash || '')); await t.ready();
      await f(t, w, (s) => { step = s; });
      same(N + who + ': no script errors', await t.js('window.__errs || []'), []); ok(N + who + ': nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth + 1'), await t.js('document.documentElement.scrollWidth'));
      ok(N + who + ': no em dash', !/\u2014/.test(await t.text('#feedView')));
    } catch (x) { ok(N + who + ' at ' + step, false, x.message); if (SHOTS) await t.shot(`${SHOTS}/FAIL-${width}-${who}.png`).catch(() => {}); }
    await t.close(); w.close();
  }
  const shot = async (t, name) => { if (SHOTS) { await new Promise((r) => setTimeout(r, 350)); await t.shot(`${SHOTS}/${e.name.split(' ')[0]}-${width}-${name}.png`); } };
  const rows = (t) => t.js("document.querySelectorAll('.jf-job').length"), loaded = (t) => t.until("document.querySelector('.jf-job') && !document.querySelector('.jf-body[aria-busy]')"), whole = (t) => t.until("document.querySelector('.jf-one .jf-bar, .jf-one .jf-closed')");
  const opened = "window.__opened = []; window.open = (u) => { window.__opened.push(u); return {}; }";

  await visit('pro', async (t, w, at) => {
    at('list'); await t.until("document.documentElement.hasAttribute('data-feed')"); if (!(await t.js("document.documentElement.getAttribute('data-tab') === 'feed'"))) await t.click('#tabFeed'); await loaded(t);
    same(N + 'Pro: the count, and all of them', [await t.text('.jf-head h1'), await rows(t)], ['17 jobs for you', 17]);
    ok(N + 'best match first', await t.js("(() => { const r = [...document.querySelectorAll('.jf-m')].map((x) => x.textContent.split(' of ')).map(([a, b]) => a / parseInt(b)); return r[0] >= .75 && r.at(-1) < .75; })()") && (await t.text('.jf-sort [aria-pressed=true]')) === 'Best match'); await shot(t, 'pro-best');
    await t.click('.jf-sort button:last-child'); await t.until("document.querySelector('.jf-sort [aria-pressed=true]') && document.querySelector('.jf-sort [aria-pressed=true]').textContent === 'Newest'"); await loaded(t);
    ok(N + 'newest first, with its date', /Posted today/.test(await t.js("document.querySelector('.jf-job').innerText")) && /Pay not listed/.test(await t.text('.jf-list')) && /\d of \d+ matched/.test(await t.text('.jf-list')));
    ok(N + 'job text is only text', await t.js("!document.querySelector('.jf-list img, .jf-list script') && document.querySelector('.jf-list').innerText.includes('<img')"));
    await shot(t, 'pro-list');
    at('one job'); await t.click('.jf-job[data-id="1000"]'); await whole(t);
    if (phone) { ok(N + 'the phone shows the job alone', !(await t.seen('.jf-list')) && await t.seen('.jf-back')); ok(N + 'and starts at its top', (await t.js('scrollY')) === 0); }
    ok(N + 'on and not on the resume', /cash handling/i.test(await t.text('.jf-tags--yes')) && /P&L/i.test(await t.text('.jf-tags--no')), await t.text('.jf-one'));
    ok(N + 'the count is the same in the list and in the job', await t.js("document.querySelector('.jf-job[data-id=\"1000\"] .jf-m').textContent === document.querySelector('.jf-count').textContent"));
    ok(N + 'short facts', /Full time/.test(await t.text('.jf-facts')) && /Nights/.test(await t.text('.jf-facts')) && /2 years/.test(await t.text('.jf-facts')) && /Under a mile/.test(await t.text('.jf-facts')), await t.text('.jf-facts'));
    ok(N + 'the better resume is picked', /Store Supervisor/.test(await t.js("document.querySelector('#jfResume').selectedOptions[0].textContent")));
    ok(N + 'no posting text, a link instead', await t.js("document.querySelector('.jf-read a').href === 'https://jobs.example.com/0' && !document.querySelector('.jf-one').innerText.includes('Requirements')"));
    await shot(t, 'pro-job');
    await t.pick('#jfResume', PEOPLE.pro.resumes[1].id); await t.until("/Inventory Lead/.test(document.querySelector('#jfResume').selectedOptions[0].textContent)"); ok(N + 'the other resume, its own count', /Resume for this job/.test(await t.text('.jf-resume label'))); await t.pick('#jfResume', PEOPLE.pro.resumes[0].id);
    at('open the application'); await t.js(opened); await t.click('.jf-bar .submit-btn'); await t.until("document.querySelector('.jf-after')");
    same(N + 'Apply opens the company page', await t.js('window.__opened'), ['https://jobs.example.com/0']); ok(N + 'and asks, it does not assume', /Yes, I applied/.test(await t.text('.jf-after'))); await shot(t, 'pro-applied-ask');
    await t.until("true"); for (let i = 0; i < 40 && !w.t.applications.length; i++) await new Promise((r) => setTimeout(r, 50));
    ok(N + 'saved in My jobs, not yet applied', w.t.applications.length === 1 && w.t.applications[0].source_url === 'https://jobs.example.com/0' && /Saved/.test(JSON.stringify(w.t.applications[0])), w.t.applications);
    await t.click('.jf-after .jf-second'); await t.until("document.querySelector('.jf-done')"); ok(N + 'applied after the yes', w.t.applications.length === 1 && w.t.applications[0].status === 'applied' && !/Stage: Saved/.test(w.t.applications[0].notes), w.t.applications);
    if (phone) { await t.click('.jf-back'); await t.until("getComputedStyle(document.querySelector('.jf-side')).display !== 'none'"); } ok(N + 'the list says so', /Applied/.test(await t.text('.jf-job[data-id="1000"]')));
    at('change the search'); await t.click('.jf-change'); await t.until("document.querySelector('.jf-form')"); await shot(t, 'pro-search');
    await t.type('.jf-form input >> nth=1', 'Nowhereville'); await t.click('.jf-form .submit-btn'); await t.until("!document.querySelectorAll('.jf-bad')[1].hidden"); ok(N + 'a place we do not know', /could not find that place/.test(await t.text('.jf-form')));
    await t.type('.jf-form input >> nth=0', 'warehouse associate'); await t.type('.jf-form input >> nth=1', '75201'); await t.type('.jf-form input >> nth=2', '$18'); await t.pick('.jf-form select >> nth=1', 'hour'); await t.click('.jf-form .submit-btn'); await loaded(t);
    same(N + 'the new search', [await t.text('.jf-head h1'), await rows(t)], ['2 jobs for you', 2]); ok(N + 'few jobs: a way on', /Only 2 jobs fit right now/.test(await t.text('.jf-list')) && /\$19 - \$21.50 an hour/.test(await t.text('.jf-list')) && /\$18 an hour or more/.test(await t.text('.jf-chips')), await t.text('.jf-list')); await shot(t, 'few');
    at('nothing'); await t.click('.jf-change'); await t.type('.jf-form input >> nth=0', 'violin maker'); await t.click('.jf-form .submit-btn'); await t.until("document.querySelector('.jf-say')"); ok(N + 'nothing fits: wider or another search', /Nothing fits/.test(await t.text('.jf-say')) && /50 miles/.test(await t.text('.jf-say'))); await shot(t, 'none');
    at('reload'); await t.go(w.url + '/account.html'); await t.ready(); await t.until("document.querySelector('.jf-say')"); same(N + 'next visit starts here, search kept', await t.js("[document.documentElement.getAttribute('data-tab'), document.querySelector('.jf-chips').innerText.includes('violin maker')]"), ['feed', true]);
    await t.click('#tabJobs'); await t.until("document.documentElement.getAttribute('data-tab') === 'jobs'"); ok(N + 'My jobs has the job', await t.seen('#listPart') && /Store Manager/.test(await t.text('#listPart')));
  }, { hash: '#feed' });

  const more = [['Store Manager - Plano', 'Plano', 33.03, -96.69], ['Store Manager - Irving', 'Irving', 32.81, -96.95], ['Store Manager', 'Dallas', 32.79, -96.77], ['Retail Management Internship, Summer', 'Dallas', 32.79, -96.77], ['District Manager, Retail Stores', 'Dallas', 32.79, -96.77]].map(([title, city, lat, lon], i) => ({ ...JOBS[1], id: 5000 + i, mark: i, title, company: i < 3 ? 'Zebra & Finch' : 'Larkspur Home', city, lat, lon, url: 'https://jobs.example.com/m' + i, posted: day(0) })); for (const [i, h] of ['jobs.known.example', 'jobs.other.example'].entries()) more.push({ ...more[2], id: 5010 + i, mark: 10 + i, company: ['Known Phenom Shop', 'Other Phenom Shop'][i], system: 'phenom', url: 'https://' + h + '/us/en/job/R' + i }); await d.rpc('job_feed_put', { p: more });
  const stub = applyStub({ quick: true });
  await visit('pro', async (t, w, at) => {     // applying from here, behind its own switch, with a stand-in for our server
    const N2 = N + 'apply: ', home = () => t.text('.ap-card'), posts = () => stub.log.filter((x) => x[0] === 'POST' && x[1] === 'jobs'), sends = () => stub.log.filter((x) => /\/send$/.test(x[1])), again = () => t.js("document.dispatchEvent(new Event('visibilitychange'))"), savedOnes = () => w.t.applications.filter((x) => /Stage: Saved/.test(x.notes)).length;
    at('apply: offer'); await loaded(t); await t.until("/Pick my 10/.test((document.querySelector('.ap-card') || {}).innerText || '')"); ok(N2 + 'says who sends, no word about an extension', /You check each one and press Send/.test(await home()) && !/extension|chrome/i.test(await t.text('#feedView')), await home()); await shot(t, 'apply-offer');
    await t.click('.ap-how summary'); ok(N2 + 'three ways, two of them locked and said so', (await t.js("[...document.querySelectorAll('.ap-how input')].map((x) => [x.value, x.checked, x.disabled].join())")).join('|') === 'review,true,false|hybrid,false,true|auto,false,true' && (await home()).split('Not open yet').length === 3); await shot(t, 'apply-modes'); await t.click('.ap-how summary');
    at('apply: pick'); await t.js("document.querySelector('.ap-card [data-key=pick]').click()"); await t.until("document.querySelector('.ln__pick')", 20000); const k = await t.js("document.querySelectorAll('.ln__list .ln__pick').length"), firms = await t.js("[...document.querySelectorAll('.ln__list .ln__what')].map((x) => x.children[1].textContent)"); ok(N2 + 'at most 10, the towns once, no district job, nothing handed over yet', k > 3 && k <= 10 && firms.filter((x) => /Zebra & Finch/.test(x)).length === 1 && !/District|Internship/.test(await home()) && !posts().length, [k, firms]); ok(N2 + 'the pick says what filling in means', /Many companies receive your resume while we fill in/.test(await home())); await shot(t, 'apply-pick');
    await t.js("document.querySelectorAll('.ln__list .ln__pick input')[1].click()"); stub.refuse = (a) => (/Zebra/.test(a.company) ? 'company-limit' : ''); await t.click('.ap-card .submit-btn'); await t.until("/ready to check/.test((document.querySelector('.ap-card') || {}).innerText || '')", 20000); const sentOver = posts()[0][2].applications;
    ok(N2 + 'handed over: files, place, pay, the time of the pick, review', sentOver.length === k - 1 && sentOver.every((x) => x.resume.base64.length > 100 && x.show && typeof x.show.place === 'string' && Date.now() - x.approvedAt < 60000 && x.mode === 'review' && typeof x.strong === 'boolean' && x.resumeText), sentOver[0] && Object.keys(sentOver[0])); ok(N2 + 'the refused one is named with its reason', /Left out: Zebra & Finch \(two applications to one company in 30 days is the most\)/i.test(await t.text('#toast')), await t.text('#toast')); await t.js("document.querySelector('.toast__x').click()"); stub.refuse = null;
    ok(N2 + 'needs you: why, the company\'s form, and that it opens empty', /Needs you on the page/.test(await home()) && /asks you to sign in/.test(await home()) && /opens empty/.test(await home()), await home()); ok(N2 + 'nothing is Applied yet', savedOnes() === w.t.applications.length); await shot(t, 'apply-ready');
    at('apply: check'); const ready = [...stub.jobs.values()].filter((x) => x.state === 'check').length; await t.click('.ap-card [data-key=check]'); await t.until("document.documentElement.getAttribute('data-view') === 'check' && !!document.querySelector('.ck h1')"); ok(N2 + 'the bar stays, one job at a time', (await t.seen('#tabJobs')) && (await t.text('.ck__count')) === '1 of ' + ready, await t.text('.ck__count'));
    // go to the card with two questions and a promise
    for (let i = 0; i < ready && !/Why do you want/.test(await t.text('.ck__card')); i++) { await t.js("[...document.querySelectorAll('.ck__foot button')].find((b) => b.innerText === 'Later').click()"); await new Promise((r) => setTimeout(r, 60)); }
    const c = await t.text('.ck__card'); ok(N2 + 'open questions, the promise word for word, no box ticked for them', /2 questions are open/.test(c) && /I certify that the information in this application is true and complete\. I understand/.test(c) && !(await t.js("!!document.querySelector('.ck input:checked')")), c); ok(N2 + 'all answers are there to see', /See all 7 answers/.test(c)); await shot(t, 'apply-check');
    await t.click('.ck__foot .submit-btn'); await new Promise((r) => setTimeout(r, 200)); ok(N2 + 'Send with things open: shown, not sent', sends().length === 0 && (await t.js("document.querySelectorAll('.is-open').length")) === 3); same(N2 + 'what is left', await t.text('.ck__foot .ap__left'), '3 things left for you');
    await t.js("document.querySelector('.ck .ap__q [value=Yes]').click()"); await t.type('.ck textarea', 'I shop there every week.'); await t.js("document.querySelector('.ck__tick input').click()"); same(N2 + 'all done', await t.text('.ck__foot .ap__left'), 'Everything is answered.'); await shot(t, 'apply-check-done'); const was = await t.text('.ck h1') + await t.text('.ck__facts'); w.delay = (q) => (/\/send$/.test(q.path || '') ? 1500 : 0);
    const ms = await t.js("new Promise((y) => { const s = performance.now(), h = document.querySelector('.ck h1'), f = () => (document.querySelector('.ck h1') !== h ? y(performance.now() - s) : requestAnimationFrame(f)); document.querySelector('.ck__foot .submit-btn').click(); f(); })"); ok(N2 + 'the next one is there at once, sending behind it', ms < 200 && /1 application being sent/.test(await t.text('.ck__sending')) && (await t.text('.ck h1') + await t.text('.ck__facts')) !== was, [ms, await t.text('.ck__sending')]); for (let i = 0; i < 40 && !sends().length; i++) await new Promise((r) => setTimeout(r, 100)); w.delay = null;
    const s = sends()[0][2]; same(N2 + 'the answers go with their questions, and the card that was seen', [s.answers, s.agreed, typeof s.seen], [{ 'Are you able to work weekends?': 'Yes', 'Why do you want to work at our stores?': 'I shop there every week.' }, { 0: true }, 'string']); ok(N2 + 'nothing of it stays in the browser', !(await t.js("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)")).includes('I shop there'));
    // the same question again: the old answer stands there, marked. A signature is typed by the person. The form changed: it comes back.
    let signed = false, before = false, changed = false; for (let i = 0; i < 14 && await t.js("!!document.querySelector('.ck__foot')"); i++) {
      const v = await t.text('.ck__card'); if (/Your answer from before/.test(v) && /weekends/.test(v)) before = true; if (/Electronic signature/.test(v)) { signed = true; ok(N2 + 'nobody signs for them', (await t.js("document.querySelector('.ck__sign input').value")) === ''); await t.type('.ck__sign input', 'Marisol Vega'); }
      await t.js("document.querySelectorAll('.ck .ap__q').forEach((q) => { if (q.querySelector('input:checked')) return; const i = q.querySelector('input[type=radio],input[type=checkbox]'); if (i) i.click(); })"); if (await t.js("!!document.querySelector('.ck .ap__q input[type=text]')")) await t.type('.ck .ap__q input[type=text]', 'A friend'); if (await t.js("!!document.querySelector('.ck textarea')")) await t.type('.ck textarea', 'It is close to home.'); await t.js("document.querySelectorAll('.ck__tick input:not(:checked)').forEach((x) => x.click())");
      if (!changed) { stub.change = () => (stub.change = null, true); changed = true; } await t.js("document.querySelector('.ck__foot .submit-btn').click()"); await new Promise((r) => setTimeout(r, 250)); }
    ok(N2 + 'an answer from before is offered again, marked', before); ok(N2 + 'signed by hand', signed); await t.until("/last one/.test((document.querySelector('.ck h1') || {}).innerText || '')"); const twice = sends().reduce((m, x) => (m[x[1]] = (m[x[1]] || 0) + 1, m), {}); same(N2 + 'the changed form came back once and went out then', Object.values(twice).sort().at(-1), 2); await shot(t, 'apply-last');
    at('apply: after'); await new Promise((r) => setTimeout(r, 1800)); await again(); await t.click('.ck__done .submit-btn'); await t.until("!document.documentElement.hasAttribute('data-view')"); for (let i = 0; i < 60 && ![...stub.jobs.values()].every((x) => ['sent', 'not confirmed', 'needs you'].includes(x.state)); i++) { await again(); await new Promise((r) => setTimeout(r, 100)); } await new Promise((r) => setTimeout(r, 700));
    const sent = [...stub.jobs.values()].filter((x) => x.state === 'sent').length, unsure = [...stub.jobs.values()].filter((x) => x.state === 'not confirmed').length; same(N2 + 'only the confirmed ones are Applied', w.t.applications.filter((x) => x.status === 'applied' && !/Stage: Saved/.test(x.notes)).length, sent); ok(N2 + 'not confirmed: asked, never "send again"', !unsure || (/It went through/.test(await home()) && !/send again/i.test(await home())), [sent, unsure]); await shot(t, 'apply-after');
    if (unsure) { const b = "[...document.querySelectorAll('.ap__item button')].find((x) => x.innerText === 'It went through')"; await t.js(b + '.click()'); await t.until('!' + b); ok(N2 + 'the person says so: Applied', w.t.applications.filter((x) => x.status === 'applied' && !/Stage: Saved/.test(x.notes)).length === sent + 1); }
    at('apply: signed out'); stub.fail = () => true; await again(); await t.until("/did not load/.test(document.querySelector('.ap-card').innerText)"); ok(N2 + 'signed out is said', /signed out/.test(await home()), await home()); stub.fail = null;
  }, { hash: '#feed', apply: stub });
  await visit('pro', async (t, w, at) => {     // one job, from its own page; and a system we can't fill in
    at('apply: one job'); const s2 = applyStub({ quick: true }); w.apply = s2.answer; s2.sites = ['greenhouse']; await loaded(t); await t.until("!!document.querySelector('.ap-card')"); await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await new Promise((r) => setTimeout(r, 300)); await t.click('.jf-job[data-id="1000"]'); await whole(t); same(N + 'apply: a system we can\'t fill in opens plainly', await t.text('.jf-bar .submit-btn'), 'Open the application'); if (phone) await t.click('.jf-back');
    await t.click('.jf-job[data-id="1001"]'); await whole(t); same(N + 'apply: one we can', await t.text('.jf-bar .submit-btn'), 'Apply'); await t.click('.jf-bar .submit-btn'); await t.until("/We are filling it in/.test((document.querySelector('.jf-after') || {}).innerText || '')"); ok(N + 'apply: one job handed over, saved, not applied', s2.jobs.size === 1 && w.t.applications.length === 1 && /Stage: Saved/.test(w.t.applications[0].notes)); await t.click('#tabJobs'); await t.until("/Ready to check|Getting ready/.test((document.querySelector('.jr') || {}).innerText || '')"); ok(N + 'apply: My jobs says how it stands', true);
  }, { hash: '#feed', apply: applyStub({ quick: true }) });
  await d.rpc('job_feed_drop', { p_ids: more.map((j) => j.id) });

  await visit('free', async (t, w, at) => {
    at('free'); await loaded(t); same(N + 'free: three, and the true number of the rest', [await rows(t), await t.text('.jf-lock b')], [3, '14 more jobs fit your search']); await shot(t, 'free-list');
    ok(N + 'no promise of filled-in applications while that is off', !/filled/i.test(await t.text('#feedView')));
    const id = await t.js("document.querySelector('.jf-job').dataset.id"); if (phone) await t.click('.jf-job'); await whole(t); ok(N + 'free: Tailor for $1 and the plain link', /Tailor it to this job for \$1/.test(await t.text('.jf-bar')) && await t.js("document.querySelector('.jf-bar a.jf-second').target === '_blank'") && !/^Apply$/m.test(await t.text('.jf-bar'))); await shot(t, 'free-job');
    same(N + 'the server never sent the others', await t.js("fetch('/__feed', { method: 'POST', body: JSON.stringify({ action: 'job', id: " + [1000, 1001, 1002, 1003, 1004].find((x) => String(x) !== id) + " }) }).then((r) => r.json()).then((r) => r.ok ? 'open' : r.why)").then((x) => (x === 'open' ? 'one of the three' : x)) === 'open', false);
    at('tailor'); await t.click('.jf-bar .submit-btn'); await t.until("location.pathname === '/tailor/'"); const h = await t.js("new Promise((y) => { const r = indexedDB.open('atshack-handoff'); r.onsuccess = () => { const s = r.result.transaction('h').objectStore('h').getAll(); s.onsuccess = () => y(s.result[0] || null); }; })").catch(() => null);
    ok(N + 'the resume and what the job asks for go to Tailor', h === null || (/Marisol/.test(h.resumeText) && /The whole posting/.test(h.job)), h);
  }, { hash: '#feed' });

  await visit('free', async (t, w, at) => {
    at('closed'); await loaded(t); const id = await t.js("document.querySelector('.jf-job').dataset.id"); gone.add('https://jobs.example.com/' + (id === '3000' ? 'x' : id - 1000)); await d.sql('update job_feed_jobs set checked_at = null');
    if (phone) await t.click('.jf-job'); else { await t.go(w.url + '/account.html#feed'); await t.js('location.reload()'); await new Promise((r) => setTimeout(r, 300)); await t.ready(); } await t.until("document.querySelector('.jf-closed')"); ok(N + 'closed: said plainly, no buttons to apply', /has closed/.test(await t.text('.jf-one')) && !(await t.seen('.jf-bar'))); await shot(t, 'closed');
    await t.click('.jf-closed .jf-second'); await loaded(t); ok(N + 'and another job takes its place', (await rows(t)) === 3 && !(await t.js(`!!document.querySelector('.jf-job[data-id="${id}"]')`)));
  }, { hash: '#feed' });

  await visit('new', async (t, w, at) => {
    at('first time'); await t.until("document.querySelector('.jf-form')"); same(N + 'first time: filled from the profile', await t.js("[...document.querySelectorAll('.jf-form input')].slice(0, 2).map((x) => x.value)"), ['store manager', 'Dallas, TX']); await shot(t, 'first-time');
    await t.click('.jf-form .submit-btn'); await loaded(t); ok(N + 'no resume yet: jobs, no numbers, one way on', /No saved resume yet/.test(await t.text('.jf-side')) && !/matched/.test(await t.text('.jf-list'))); await shot(t, 'no-resume'); if (phone) await t.click('.jf-job'); await whole(t); ok(N + 'and what the job asks for', /What this job asks for/.test(await t.text('.jf-one')));
  }, { hash: '#feed' });

  { // more than one page, a posting with few details, a store number, a page we cannot read
    const extra = Array.from({ length: 70 }, (_, i) => ({ ...JOBS[i % 20], id: 4000 + i, mark: i, title: i ? 'Kiosk Manager' : '4821 KIOSK MANAGER - PLANO, TX STORE #4821', family: null, city: 'Dallas', lat: 32.79, lon: -96.77, url: 'https://jobs.example.com/k' + i, posted: day(i), ...(i === 1 ? { needs: '', kind: null, shift: null } : {}) })); await d.rpc('job_feed_put', { p: extra });
    await visit('pro', async (t, w, at) => {
      at('pages'); await loaded(t); const seen = [await rows(t)]; for (let i = 0; i < 2; i++) { await t.click('.jf-more'); await t.until(`document.querySelectorAll('.jf-job').length > ${seen.at(-1)}`); seen.push(await rows(t)); } same(N + 'Pro can page to the last job', [seen, await t.seen('.jf-more')], [[30, 60, 70], false]);
      ok(N + 'few details is said in the list', /Few details in this posting/.test(await t.text('.jf-job[data-id="4001"]')) && !/matched/.test(await t.text('.jf-job[data-id="4001"]'))); await t.click('.jf-job[data-id="4001"]'); await whole(t); ok(N + 'and in the job', /names no skills, licenses or years/.test(await t.text('.jf-one'))); await shot(t, 'few-details'); if (phone) await t.click('.jf-back');
      await t.click('.jf-job[data-id="4000"]'); await whole(t); same(N + 'a title to read', await t.text('.jf-one h2'), 'Kiosk Manager - Plano, TX'); ok(N + 'cannot tell: said, not claimed open', /Check it\u2019s still open/.test(await t.text('.jf-bar')));
    }, { hash: '#feed', search: { title: 'kiosk manager' }, state: 'unknown' });
    await d.rpc('job_feed_drop', { p_ids: extra.map((j) => j.id) });
  }

  let cut = 1; await visit('pro', async (t, w, at) => {
    at('failed'); await t.until("document.querySelector('.jf-say')"); ok(N + 'failed: said, with a way back', /did not load/.test(await t.text('.jf-say'))); await shot(t, 'failed'); cut = 0; await t.click('.jf-say .submit-btn'); await loaded(t); same(N + 'try again works', await rows(t), 17);
  }, { hash: '#feed', feed: async (b) => (cut && b.action === 'list' ? { cut: true } : d.ask(PEOPLE.pro.id, b)) });
  await visit('pro', async (t, w, at) => {
    at('slow'); await t.until("document.querySelector('.jf-bone')"); ok(N + 'waiting: an outline, and what it does', /Looking for jobs|Checking/.test(await t.text('.jf-head'))); await shot(t, 'loading'); await loaded(t);
  }, { hash: '#feed', feed: async (b) => { if (b.action === 'list') await new Promise((r) => setTimeout(r, 1500)); return d.ask(PEOPLE.pro.id, b); } });

  await d.on(false); await visit('pro', async (t, w, at) => {
    at('off'); await t.until("document.documentElement.getAttribute('data-tab') === 'jobs'"); await new Promise((r) => setTimeout(r, 200)); ok(N + 'switch off: no tab, My jobs is first', !(await t.seen('#tabFeed')) && await t.seen('#jobsHome') && !(await t.js("localStorage.getItem('atsJobFeed')")));
  }, { hash: '#feed', before: "localStorage.setItem('atsJobFeed', 'on')", unset: true });
  await visit('pro', async (t, w, at) => { at('function not there'); await new Promise((r) => setTimeout(r, 200)); ok(N + 'server function not deployed: the page is as before', !(await t.seen('#tabFeed')) && await t.seen('#jobsHome')); await shot(t, 'off'); }, { feed: async () => ({ status: 404, body: {} }), unset: true });
  let asked = 0; await visit('pro', async (t, w, at) => { at('not switched on in auth-config.js'); await new Promise((r) => setTimeout(r, 400)); ok(N + 'no switch on the page: nothing is asked and nothing is loaded', asked === 0 && !(await t.seen('#tabFeed')) && await t.seen('#jobsHome') && !(await t.js("!!document.querySelector('[src*=job-feed], [href*=job-feed]')"))); }, { off: true, hash: '#feed', before: "localStorage.setItem('atsJobFeed', 'on')", unset: true, feed: async () => { asked++; return { status: 404, body: {} }; } });
  await d.on(true);
}
const only = arg('--browser');
for (const name of only ? [only] : ['chromium', 'webkit']) {
  const e = await engine(name);
  for (const width of [1440, 390]) await walk(e, width);
  await e.close();
}
await d.close(); console.log(bad ? bad + ' of ' + n + ' failed' : 'ALL ' + n + ' PASS'); process.exit(bad ? 1 : 0);
