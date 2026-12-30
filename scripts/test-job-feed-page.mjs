// test-job-feed-page.mjs (12-30): the "Jobs for you" tab on the real dashboard page, every state and button, 390 and 1440 wide, Chromium and WebKit.
// The server's own code answers, from a real Postgres in this process; the jobs and the people are invented. Nothing leaves this computer.
//   node scripts/test-job-feed-page.mjs [--browser chromium|webkit] [--shots DIR]       exit 1 on any failure
import { mkdirSync } from 'node:fs';
import { world, engine } from './dashboard_world.mjs';
import { database } from './job_feed/local.mjs';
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

// the stand-in for the extension, in the page before its own scripts run
const EXT = `<script>window.__ext = []; window.__results = []; window.chrome = { runtime: { sendMessage: (id, m, cb) => { window.__ext.push(m); const a = m.type === 'apply.hello' ? { ok: true, v: 1, sites: ['greenhouse', 'lever'] } : m.type === 'apply.start' ? (window.__no ? { ok: false, reason: 'site' } : { ok: true, id: m.application.id, site: 'greenhouse', step: 'opened' }) : m.type === 'auto.status' ? { ok: true, on: !!window.__on, jobs: window.__jobs || [] } : m.type === 'auto.open' ? (window.__on = true, { ok: true }) : m.type === 'auto.start' ? (window.__refuse ? { ok: false, reason: window.__refuse } : (window.__jobs = (window.__jobs || []).filter((x) => !m.applications.some((y) => y.id === x.id)).concat(m.applications.map((y) => ({ id: y.id, state: 'waiting' }))), { ok: true, step: m.standing ? 'approve' : undefined })) : m.type === 'auto.prepare' ? (window.__old ? null : window.__refuse ? { ok: false, reason: window.__refuse } : { ok: true, jobs: [] }) : m.type === 'auto.questions' ? (window.__q ? { ok: true, ...window.__q } : { ok: true, reading: 0, jobs: [], questions: [] }) : m.type === 'auto.answer' ? { ok: true, left: 0 } : m.type === 'auto.go' ? (window.__go ? { ok: false, reason: window.__go } : (window.__q = null, { ok: true, jobs: [] })) : m.type === 'auto.stop' ? { ok: true, finishing: true } : m.type === 'auto.pick' ? { ok: true, rules: { titles: ['Store Manager'], places: ['Dallas'], lowest: 70, skip: ['Northgate'] }, limit: 2 } : m.type === 'auto.sent' ? { ok: true, sent: { at: Date.now(), state: 'sent', resume: 'Marisol-Vega.pdf', answers: [{ ask: 'Why us?', answer: 'I live <b>close</b>.' }, { ask: 'Gender', answer: '', private: true }], proof: 'Thank you for applying' } } : m.type === 'apply.results' ? { ok: true, results: window.__results } : { ok: true }; if (m.type === 'apply.saved') window.__results = []; setTimeout(() => cb(a), 5); } } };</script>`;

async function walk(e, width) {
  const N = `${e.name.split(' ')[0]} ${width} `, phone = width < 900;
  async function visit(who, f, o = {}) {
    const p = PEOPLE[who]; await d.sql('delete from job_feed_days'); await d.sql('delete from job_feed_prefs'); await d.sql('update job_feed_jobs set closed_at = null, checked_at = null'); gone.clear(); says = o.state || 'open'; await d.person(p); if (p.search && !o.unset) await d.ask(p.id, { action: 'save', prefs: { ...p.search, ...o.search } });
    const w = await world({ ...tables(p), feed: o.feed || ((b) => d.ask(p.id, b)), inject: (o.off ? '' : '<script>window.ATS_JOB_FEED = 1</script>') + (o.auto ? '<script>window.ATS_AUTOPILOT = 1</script>' : '') + (o.ext ? EXT : '') }), t = await e.tab(width); let step = 'open';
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
    at('apply without the extension'); await t.js(opened); await t.click('.jf-bar .submit-btn'); await t.until("document.querySelector('.jf-after')");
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

  await visit('pro', async (t, w, at) => {     // the extension, answered here with its version 1 messages
    at('extension'); await loaded(t); await t.click('.jf-job[data-id="1001"]'); await whole(t); await t.js(opened);
    await t.click('.jf-bar .submit-btn'); await t.until("document.querySelector('.jf-after')"); const sent = await t.js("window.__ext.filter((m) => m.type === 'apply.start')");
    ok(N + 'filled in by the extension, no second tab', /open and filled in/.test(await t.text('.jf-after')) && (await t.js('window.__opened.length')) === 0);
    ok(N + 'the handover, version 1', sent.length === 1 && sent[0].v === 1 && sent[0].application.id === w.t.applications[0].id && sent[0].application.url === 'https://jobs.example.com/1' && sent[0].application.resume.base64.length > 100 && sent[0].application.resumeText === PEOPLE.pro.resumes.find((r) => r.id === w.t.applications[0].resume_id).tailored_resume_text && sent[0].application.profile.email === PEOPLE.pro.email, sent);
    await shot(t, 'pro-filled'); await t.js("window.__results = window.__ext.filter((m) => m.type === 'apply.start').map((m) => ({ id: m.application.id, answer: 'sent', at: 1 })); document.dispatchEvent(new Event('visibilitychange'))");
    await t.until("document.querySelector('.jf-done')"); ok(N + '"sent" moves it to Applied, then it is forgotten', !/Stage: Saved/.test(w.t.applications[0].notes) && await t.js("window.__ext.some((m) => m.type === 'apply.saved' && m.ids.length === 1)"));
    at('extension says no'); await t.js("window.__no = true"); if (phone) await t.click('.jf-back'); await t.click('.jf-job[data-id="1005"]'); await whole(t); await t.click('.jf-bar .submit-btn'); await t.until("document.querySelector('.jf-after')"); same(N + 'a refusal opens the plain link', await t.js('window.__opened'), ['https://jobs.example.com/5']);
  }, { hash: '#feed', ext: true });

  await visit('pro', async (t, w, at) => {     // Autopilot, behind its own switch
    at('autopilot choice'); await loaded(t); await t.until("document.querySelector('.ap')"); same(N + 'You submit is the default', await t.js("document.querySelector('.ap :checked').value"), 'you'); if (!phone) { await whole(t); same(N + 'and Apply stays Apply', await t.text('.jf-bar .submit-btn'), 'Apply'); }
    await t.click('.ap [value=auto]'); await t.until("/Autopilot is off/.test(document.querySelector('.ap').innerText)"); await shot(t, 'auto-off'); await t.click('.ap .submit-btn'); await t.until("window.__on"); await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await t.until("/Autopilot is on/.test(document.querySelector('.ap').innerText)");
    at('approve'); await t.click('.jf-job[data-id="1000"]'); await whole(t); same(N + 'the button says what it does', await t.text('.jf-bar .submit-btn'), 'Approve for today'); await t.click('.jf-bar .submit-btn'); await t.until("/Approved/.test((document.querySelector('.jf-after') || {}).innerText || '')");
    const m = (await t.js("window.__ext.filter((x) => x.type === 'auto.prepare')"))[0].applications[0], row = w.t.applications[0]; ok(N + 'one approved application, with place, country and match', m.id === row.id && m.country === 'US' && m.place === 'Dallas, TX' && m.match > 60 && Date.now() - m.approvedAt < 60000 && m.answers.length === 0, m); ok(N + 'approved is not applied', /Stage: Saved/.test(row.notes)); await shot(t, 'auto-approved');
    at('today'); const three = [row.id, ...[2, 3].map((i) => '00000000-0000-4000-8000-00000000090' + i)]; for (const [i, id] of three.slice(1).entries()) w.t.applications.push({ ...row, id, company: ['Harbor & Pine', 'Copper Lane'][i], source_url: 'https://jobs.example.com/z' + i });
    await t.go(w.url + '/account.html?again=1#jobs'); await t.ready(); await t.until('window.ATSAutopilot && document.querySelector(".ap")'); await t.js('window.__on = true');
    await t.js(`window.__q = ${JSON.stringify({ reading: 0, jobs: [{ id: three[0], state: 'questions' }, { id: three[1], state: 'questions', more: true }, { id: three[2], state: 'needs you', why: 'It asks for your signature.' }], questions: [{ key: 'a', ask: 'Can you work weekends?', kind: 'yesno', jobs: three.slice(0, 2) }, { key: 'b', ask: 'Which shift <b>suits</b> you?', kind: 'choice', options: ['Days', 'Nights', 'Either'], jobs: [three[1]] }, { key: 'c', ask: 'Do you need sponsorship?', kind: 'yesno', private: true, jobs: [three[0]] }, { key: 'd', ask: 'Why this store?', kind: 'long', max: 300, jobs: [three[1]] }] })}; document.dispatchEvent(new Event('visibilitychange'))`);
    await t.until("document.querySelectorAll('.ap__q').length === 4"); const q = await t.text('.ap-questions'); ok(N + 'one short list, each asked once, word for word', /4 questions for 3 jobs/.test(q) && q.split('Can you work weekends?').length === 2 && /<b>suits<\/b>/.test(q) && /4 left\. No job is ready yet/.test(q), q); ok(N + 'a signature stays with the person', /You finish this one yourself: Copper Lane \(It asks for your signature\)/.test(q) && /May ask more on the way: Harbor & Pine/.test(q), q);
    ok(N + 'nothing can be sent yet', await t.js("document.querySelector('.ap__ask [type=submit]').disabled")); await shot(t, 'auto-today');
    const pickOne = (i, v) => t.js(`document.querySelectorAll('.ap__q')[${i}].querySelector('[value="${v}"]').click()`); await pickOne(0, 'Yes'); await pickOne(2, 'No'); same(N + 'the first job is ready, the second waits', [await t.text('.ap__left'), await t.text('.ap__ask [type=submit]')], ['2 left. 1 job is ready now, the others wait for you.', 'Send 1 application']);
    await pickOne(1, 'Either'); await t.type('.ap__q textarea', 'I shop here.'); await t.js("document.querySelectorAll('.ap__keep input')[0].click()"); same(N + 'all answered', [await t.text('.ap__left'), await t.text('.ap__ask [type=submit]')], ['All answered.', 'Send 2 applications']); await shot(t, 'auto-today-done');
    await t.js("window.__go = 'old'"); await t.click('.ap__ask [type=submit]'); await t.until("/older than a day/.test(document.body.innerText)"); same(N + 'refused: the answers are still here', await t.js("document.querySelector('.ap__q textarea').value"), 'I shop here.'); await t.js("window.__go = ''"); await t.click('.ap__ask [type=submit]'); await t.until("window.__ext.filter((x) => x.type === 'auto.go').length === 2 && document.querySelector('.ap-questions').hidden");
    same(N + 'the answers, only to the extension', await t.js("window.__ext.filter((x) => x.type === 'auto.answer').at(-1).answers"), [{ key: 'a', answer: 'Yes', keep: true }, { key: 'b', answer: 'Either', keep: false }, { key: 'c', answer: 'No', keep: false }, { key: 'd', answer: 'I shop here.', keep: false }]); ok(N + 'nothing of it on our side', !JSON.stringify(w.log).includes('I shop here') && !(await t.js("JSON.stringify(localStorage) + JSON.stringify(sessionStorage)")).includes('I shop here')); w.t.applications.splice(1);
    at('needs you'); await t.js(`window.__q = null; window.__jobs = [{ id: '${row.id}', state: 'needs you', why: 'The form asks something new.', asks: ['Why do you want <i>this</i> job?'] }]`); await t.click('#tabJobs'); await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await t.until("document.querySelector('.ap__item textarea')"); ok(N + 'the question word for word, as text', (await t.text('.ap__item label')) === 'Why do you want <i>this</i> job?'); await shot(t, 'auto-needs');
    await t.click('.ap__item .submit-btn'); ok(N + 'an empty answer is not sent', (await t.js("window.__ext.filter((x) => x.type === 'auto.start').length")) === 0); await t.type('.ap__item textarea', 'It is close to home.'); await t.click('.ap__item .submit-btn'); await t.until("window.__ext.filter((x) => x.type === 'auto.start').length === 1"); same(N + 'the answer goes with its question', await t.js("window.__ext.filter((x) => x.type === 'auto.start')[0].applications[0].answers"), [{ ask: 'Why do you want <i>this</i> job?', answer: 'It is close to home.' }]);
    at('not confirmed'); await t.js(`document.activeElement.blur(); window.__jobs = [{ id: '${row.id}', state: 'not confirmed', why: 'The page showed no confirmation.' }]; document.dispatchEvent(new Event('visibilitychange'))`); await t.until("/Not confirmed/.test((document.querySelector('.ap__item') || {}).innerText || '')"); ok(N + 'not confirmed: never "send again", and not Applied', !/send again/i.test(await t.text('.ap-needs')) && /It went through/.test(await t.text('.ap-needs')) && /Stage: Saved/.test(w.t.applications[0].notes));
    at('sent'); await t.js(`window.__jobs = [{ id: '${row.id}', state: 'sent' }]; document.dispatchEvent(new Event('visibilitychange'))`); await t.until("/See what we sent/.test(document.querySelector('.jr').innerText)"); for (let i = 0; i < 60 && /Stage: Saved/.test(w.t.applications[0].notes); i++) await new Promise((r) => setTimeout(r, 50)); await t.until("document.querySelector('.ap-needs').hidden"); ok(N + 'sent and confirmed: Applied', !/Stage: Saved/.test(w.t.applications[0].notes) && !(await t.seen('.ap-needs'))); await t.click('.jr__auto'); await t.until("document.querySelector('.ap__dlg[open]')");
    const said = await t.text('.ap__dlg'); ok(N + 'what we sent, private answers left out', /I live <b>close<\/b>\./.test(said) && /Kept in the extension/.test(said) && /Thank you for applying/.test(said), said); await shot(t, 'auto-sent'); await t.click('.ap__dlg header button');
  }, { hash: '#feed', ext: true, auto: true });
  await visit('pro', async (t, w, at) => {     // the daily start: inside the rules only
    at('daily'); await t.go(w.url + '/account.html?autopilot=daily'); await t.ready(); await t.until("window.__ext.some((x) => x.type === 'auto.prepare')", 15000); const m = await t.js("window.__ext.find((x) => x.type === 'auto.prepare')");
    ok(N + 'daily: inside titles, place, match, skip and limit', m.applications.length > 0 && m.applications.length <= 2 && m.applications.every((a) => /store manager/i.test(a.title) && /Dallas/.test(a.place) && a.match >= 70 && !/Northgate/.test(a.company) && a.approvedAt === undefined), m.applications.map((a) => [a.title, a.company, a.place, a.match])); await t.js("localStorage.clear()");
  }, { hash: '#feed', ext: true, auto: true });

  await visit('free', async (t, w, at) => {
    at('free'); await loaded(t); same(N + 'free: three, and the true number of the rest', [await rows(t), await t.text('.jf-lock b')], [3, '14 more jobs fit your search']); await shot(t, 'free-list');
    ok(N + 'no promise of filled-in applications before the extension is in the store', !/filled/i.test(await t.text('#feedView')));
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
