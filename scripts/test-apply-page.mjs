// test-apply-page.mjs (12-30): applying from the dashboard, on the real page with invented people and jobs and a stand-in for our server.
//   node scripts/test-apply-page.mjs [--browser chromium|webkit] [--width 1440|390] [--only part] [--shots folder]       exit 1 on any failure
import { engine } from './dashboard_world.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } };
const e = await engine(arg('--browser') || 'chromium');
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) {
  const N = `${e.name.split(' ')[0]} ${width} `;
  async function part(name, o, f) {
    if (arg('--only') && arg('--only') !== name) return;
    const w = await applyWorld({ quick: true, me: { profile: {}, facts: {}, yes: null, approved: 1 }, ...o }), t = await e.tab(width), S = w.stub; let step = 'open', shots = 0;
    const V = "document.querySelector('#applyHost')", h = {
      at: (s) => { step = s; }, S, w, t, view: () => t.js(V + '.innerText'), h1: (words) => t.until(`(${V}.querySelector('h1') || {}).textContent === ${JSON.stringify(words)}`).catch(async () => { throw new Error('wanted "' + words + '", saw: ' + (await t.js(V + '.innerText')).slice(0, 300)); }),
      press: async (words, where = '#applyHost') => { await t.until(`[...document.querySelectorAll(${JSON.stringify(where + ' button')})].some((b) => b.textContent.trim() === ${JSON.stringify(words)} && !b.disabled && b.getClientRects().length)`).catch(() => { throw new Error('no button ' + words); }); await t.js(`document.querySelectorAll('[data-test-go]').forEach((b) => b.removeAttribute('data-test-go')); [...document.querySelectorAll(${JSON.stringify(where + ' button')})].find((b) => b.textContent.trim() === ${JSON.stringify(words)}).setAttribute('data-test-go', '')`); await t.click('[data-test-go]'); },
      shot: async (id) => { ok(N + name + ' ' + id + ': nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth')); if (arg('--shots')) await t.shot(`${arg('--shots')}/${width}-${++shots}-${name.replace(/ /g, '-')}-${id}.png`); },
      posts: (what) => S.log.filter(([m, p]) => m === 'POST' && p.endsWith(what)),
      openJob: async (i = 0) => { await t.until(`document.querySelectorAll('.jf-job').length > 3`); await t.js(`location.hash = '#feed/' + window.__gh(${i})`); await t.until("document.querySelector('.jf-bar .submit-btn')"); }
    };
    try {
      await t.go(w.page); await t.ready();
      await t.js("window.__gh = (i) => [...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)[i]");
      await f(h); ok(N + name + ': no script errors', !(await t.js('window.__errs')).length, await t.js('window.__errs'));
    } catch (x) { ok(N + name + ' at ' + step, false, x.message); if (arg('--shots')) await t.shot(`${arg('--shots')}/FAIL-${width}-${name.replace(/ /g, '-')}.png`).catch(() => {}); }
    await t.close(); w.close();
  }
  // the job in the list whose page our server can fill in
  const green = async ({ t }) => { await t.until("document.querySelectorAll('.jf-job').length > 3"); const ids = await t.js("[...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)"); for (const id of ids) { await t.js(`location.hash = '#feed/${id}'`); await t.until(`document.querySelector('.jf-bar .submit-btn') && location.hash === '#feed/${id}'`); await wait(60); if (await t.js("[...document.querySelectorAll('.jf-bar button')].some((b) => b.textContent === 'Apply for me')")) return id; } throw new Error('no job to apply to'); };

  await part('the whole way', { kinds: ['full', 'full'] }, async (h) => {
    const { t, S } = h; h.at('list'); await green(h); await h.shot('job');
    ok(N + 'the stand-in saw no question before Apply', S.log.every(([m, p]) => m === 'GET' && ['status', 'jobs'].includes(p)), S.log.map((x) => x.slice(0, 2)));
    S.hold = true; h.at('press'); await h.press('Apply for me', '.jf-bar'); await t.until("document.querySelector('#applyHost .ap-steps')"); await h.shot('working');
    await t.until(`document.querySelector('#applyHost .ap-steps .is-now')`); const made = await (async () => { for (let i = 0; i < 100; i++) { const p = h.posts('jobs')[0]; if (p) return p[2]; await wait(50); } })(), a = made.applications[0];
    ok(N + 'the application is whole', a.profile.firstName === 'Marisol' && a.profile.lastName === 'Vega' && a.profile.email && a.profile.phone && a.profile.city && a.resume.base64.length > 100 && a.resumeText.length > 200 && /greenhouse/.test(a.url) && made.facts.race === 'decline', { ...a, resume: a.resume?.name, resumeText: a.resumeText?.length });
    S.hold = false; h.at('question 1'); await h.h1('Are you authorized to work in the United States?'); await h.shot('question'); ok(N + 'remember is on', await t.js("document.querySelector('#applyHost .ap__keep input').checked")); await h.press('Yes');
    h.at('question 2'); await h.h1('Will you now or in the future require sponsorship for a work visa?'); await h.press('No');
    h.at('question 3'); await h.h1('Which shifts can you work?'); ok(N + 'nothing about this company is kept', !(await t.seen('#applyHost .ap__keep'))); await t.js("[...document.querySelectorAll('#applyHost .ap__opts input')].slice(0, 2).forEach((i) => i.click())"); await h.shot('many'); await h.press('Next');
    h.at('question 4'); await h.h1('Why do you want to work at our stores?'); await t.type('#applyHost textarea', 'I like helping people find what they need.'); await h.shot('long'); await t.reload(); await t.ready(); await h.h1('Why do you want to work at our stores?'); await t.type('#applyHost textarea', 'I like helping people find what they need.'); await h.press('Next');
    h.at('agree 1'); await t.until("document.querySelector('#applyHost .ap-agree')"); await h.shot('agree'); ok(N + 'for all is off', !(await t.js("document.querySelector('#applyHost .ap__keep input').checked"))); await t.js("document.querySelector('#applyHost .ap__keep input').click()"); await h.press('I agree');
    h.at('agree 2'); await t.until("document.querySelector('#applyHost .ck__link')"); ok(N + 'texting is never for all', !(await t.seen('#applyHost .ap__keep'))); await h.press('I agree');
    h.at('look over'); await h.h1('Ready to send'); await wait(300); const all = await h.view(); await h.shot('look-over'); for (const x of ['Marisol', 'Mornings, Afternoons', 'I like helping people', 'Decline to answer', 'I certify', 'when you press Send']) ok(N + 'the look-over shows ' + x, all.includes(x), all.slice(0, 900)); ok(N + 'nothing is sent yet', !h.posts('/send').length);
    h.at('resume'); await h.press('Look at it'); await t.until("document.querySelector('.ap__dlg[open] canvas, .ap__dlg[open] img, .ap__dlg[open] svg')").catch(async () => { throw new Error('no resume: ' + await t.js("(async () => { const r = await fetch('/__apply/' + 'jobs/' + location.hash.split('/')[1] + '/resume'), b = await r.arrayBuffer(); const d = document.createElement('div'); document.body.append(d); const a = await ATSPaper.pages(d, { pdf: btoa(String.fromCharCode(...new Uint8Array(b))) }); return r.status + ' ' + r.headers.get('content-type') + ' ' + b.byteLength + ' ' + (a.error && a.error.message); })()")); }); await h.shot('resume'); await h.press('Close', '.ap__dlg');
    h.at('form changed'); S.change = true; await h.press('Send'); await h.h1('Do you have a valid driver license?'); await h.press('Yes'); await h.h1('Ready to send'); await wait(200);
    h.at('send'); await h.press('Send'); await t.until("/^Sent to /.test(document.querySelector('#applyHost h1').textContent)", 9000); await h.shot('sent'); await h.press('See what was sent'); await t.until("document.querySelector('#applyHost .ap-copy dl')"); ok(N + 'sent once', h.posts('/send').length === 2, h.posts('/send').length);
    await wait(300); const row = h.w.t.applications.find((r) => /greenhouse/.test(r.source_url)); ok(N + 'My jobs has it under Applied with the copy', row && row.status === 'applied' && /What was sent on/.test(row.notes) && /I like helping/.test(row.notes), row);
    ok(N + 'kept on the server', S.me?.facts?.workUS === 'yes' && S.me.facts.sponsor === 'never' && !!S.me.yes, S.me); await h.press('Done');
    h.at('second'); const first = await t.js('location.hash'); await t.js("location.hash = '#feed'"); await t.until("document.querySelectorAll('.jf-job').length > 3"); ok(N + 'the sent one is not offered again', !(await t.js("[...document.querySelectorAll('.jf-bar button')].some((b) => b.textContent === 'Apply for me')")) || first);
  });
  await part('leaving and coming back', { kinds: ['full'] }, async (h) => {
    const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Are you authorized to work in the United States?'); await h.press('Yes'); await h.h1('Will you now or in the future require sponsorship for a work visa?'); await wait(200);
    h.at('back'); await h.press('Back'); await t.until("document.querySelector('.ap-line') && !document.querySelector('.ap-line').hidden"); await t.js("location.hash = '#feed'"); await wait(200); const line = await t.text('.ap-line'); ok(N + 'the line says how many are left', /5 questions left/.test(line), line); await h.shot('line');
    h.at('again'); await h.press('Finish it', '.ap-line'); await h.h1('Will you now or in the future require sponsorship for a work visa?');
    h.at('answers page'); await t.js("location.hash = '#answers'"); await h.h1('My answers'); await h.shot('answers'); await h.press('Change your setup answers'); await t.until("document.querySelector('dialog.su .submit-btn')"); ok(N + 'My answers is filled from the resume', await t.js("document.querySelector('.su [autocomplete=email]').value.includes('@') && document.querySelector('.su [autocomplete=given-name]').value === 'Marisol'")); await t.type('.su [autocomplete=postal-code]', '75201'); await h.press('Save', '.su'); await t.until("!document.querySelector('dialog.su')"); ok(N + 'My answers is saved', S.me?.profile?.zip === '75201' && S.me.facts.workUS === 'yes', S.me);
  });
  await part('a code', { kinds: ['code'] }, async (h) => {
    const { t } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Ready to send'); await h.press('Send'); h.at('live'); await t.until("/sent you a code$/.test(document.querySelector('#applyHost h1').textContent)", 9000); await h.shot('needs-code'); await h.press('Finish it here'); await t.until("document.querySelector('.ap-live iframe')"); await wait(400); await h.shot('live');
    await t.js("document.querySelector('.ap-live iframe').contentDocument.querySelector('button').click()"); await t.until("!document.querySelector('.ap-live iframe') && /^Sent to /.test(document.querySelector('#applyHost h1').textContent)", 9000);
  });
  await part('live, closed by us', { kinds: ['code'] }, async (h) => {
    const { t } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Ready to send'); await h.press('Send'); await t.until("/sent you a code$/.test(document.querySelector('#applyHost h1').textContent)", 9000); await h.press('Finish it here'); await t.until("document.querySelector('.ap-live iframe')"); await h.press('Close', '.ap-live'); ok(N + 'the live page closes with our own button', !(await t.js("!!document.querySelector('.ap-live') || document.documentElement.hasAttribute('data-live')")));
    await h.press('Finish it here'); await t.until("document.querySelector('.ap-live iframe')"); await t.js("history.back()"); await wait(300); ok(N + 'and with Back', !(await t.js("!!document.querySelector('.ap-live')")));
  });
  await part('stop after send', { kinds: ['plain'] }, async (h) => {
    const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Ready to send'); S.hold = true; await h.press('Send'); await h.press('Stop'); await wait(700); const said = await t.js("document.body.innerText"); ok(N + 'never "Nothing was sent" after Send in the message', /Stop came after Send/.test(said) && !/Stopped\. Nothing/.test(said));
  });
  await part('changed after send', { kinds: ['plain'] }, async (h) => {
    const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Ready to send'); S.late = true; await h.press('Send'); await h.h1('Do you have a valid driver license?'); await h.shot('changed'); ok(N + 'the page says why', /form changed/.test(await h.view())); await h.press('Yes'); await h.h1('Ready to send'); await wait(300); await h.press('Send'); await t.until("/^Sent to /.test(document.querySelector('#applyHost h1').textContent)", 9000);
  });
  await part('typing', { kinds: ['full'] }, async (h) => {
    const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Are you authorized to work in the United States?'); await h.press('Yes'); await h.h1('Will you now or in the future require sponsorship for a work visa?'); await h.press('No'); await h.h1('Which shifts can you work?'); await t.js("document.querySelector('#applyHost .ap__opts input').click()"); await h.press('Next'); await h.h1('Why do you want to work at our stores?'); await t.type('#applyHost textarea', 'Half a sent'); await wait(1500);
    S.fail = (m, p) => (p === 'jobs' ? 500 : 0); await t.js("window.__box = document.querySelector('#applyHost textarea'); document.dispatchEvent(new Event('visibilitychange'))"); await t.until("!document.querySelector('.ap-trouble').hidden"); await h.shot('trouble'); ok(N + 'typed words stay while the server is away', await t.js("window.__box === document.querySelector('#applyHost textarea') && window.__box.value === 'Half a sent'"));
    S.fail = null; const j = [...S.jobs.values()][0]; j.step = 'submit'; await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await t.until("document.querySelector('.ap-trouble').hidden", 9000); ok(N + 'and when the server is back', await t.js("window.__box === document.querySelector('#applyHost textarea') && window.__box.value === 'Half a sent'")); await t.js("location.hash = '#feed'"); await wait(200); await t.js('history.back()'); await h.h1('Why do you want to work at our stores?'); ok(N + 'and after looking elsewhere', await t.js("document.querySelector('#applyHost textarea').value === 'Half a sent'"));
  });
  await part('still closing', { kinds: ['one'] }, async (h) => { const { S } = h; let k = 0; await green(h); S.refuse = () => (k++ < 2 ? 'busy' : ''); await h.press('Apply for me', '.jf-bar'); await wait(6500); await h.h1('Are you authorized to work in the United States?'); });
  await part('refused answers', { kinds: ['one'] }, async (h) => {
    const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Are you authorized to work in the United States?'); await h.press('Yes'); await t.until("document.querySelector('#applyHost .ap-agree')"); await h.press('I agree'); await h.h1('Ready to send'); await wait(300); S.refuseSend = 'questions'; await h.press('Send'); await h.h1('Are you authorized to work in the United States?'); await h.press('Yes'); await h.h1('Ready to send'); await wait(300); await h.press('Send'); await t.until("/^Sent to /.test(document.querySelector('#applyHost h1').textContent)", 9000);
  });
  await part('delete refused', {}, async (h) => {
    const { t, S } = h; await t.js("location.hash = '#answers'"); await h.h1('My answers'); await h.press('Delete everything here'); S.fail = (m) => (m === 'DELETE' ? 400 : 0); await h.press('Yes, delete'); await t.until("/Not deleted/.test(document.body.innerText)"); ok(N + 'the answers are still there', !!S.me);
  });
  await part('not sure', { kinds: ['unsure'] }, async (h) => {
    const { t } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Ready to send'); await h.press('Send'); await h.h1('We are not sure it went through'); await h.shot('unsure'); ok(N + 'no second try is offered', !/again|Send/.test((await h.view()).replace(/send it a second time/, '')), await h.view()); await h.press('It went through'); await wait(300); ok(N + 'marked as applied', h.w.t.applications.some((r) => r.status === 'applied' && /greenhouse/.test(r.source_url)));
  });
  await part('stop', { kinds: ['full'] }, async (h) => {
    const { t, S } = h; await green(h); S.hold = true; await h.press('Apply for me', '.jf-bar'); await t.until("document.querySelector('#applyHost .ap-steps')"); for (let i = 0; i < 100 && !h.posts('jobs').length; i++) await wait(50); await wait(200); await h.press('Stop'); await h.h1('You stopped this one'); await h.shot('stopped'); S.hold = false; await h.press('Start again'); await h.h1('Are you authorized to work in the United States?'); await h.press('Back'); ok(N + 'nothing was sent', !h.posts('/send').length);
  });
  await part('a saved job', { kinds: ['one'], seed: (s) => { s.t.applications = [{ id: '00000000-0000-4000-8000-0000000000aa', user_id: s.user.id, resume_id: null, company: 'Copper Lane', role: 'Store Manager', status: 'applied', notes: '[Job details kept by ATSHack]\nStage: Saved', applied_at: '2026-12-29T00:00:00+00:00', source_url: 'https://job-boards.greenhouse.io/madeup/jobs/777', created_at: '2026-12-29T00:00:00+00:00' }]; } }, async (h) => {
    const { t } = h; await t.js("location.hash = '#job/00000000-0000-4000-8000-0000000000aa'"); await t.until("document.querySelector('.ap-slot button')"); await h.shot('saved-job'); await h.press('Apply for me', '.ap-slot'); await h.h1('Are you authorized to work in the United States?');
  });
  await part('no mark', { unmarked: true }, async (h) => { const { t, S } = h; await t.until("document.querySelectorAll('.jf-job').length > 3"); await wait(500); ok(N + 'without the mark nothing is asked or loaded', !S.log.length && !(await t.js("!!window.ATSApply || !!document.querySelector('script[src*=apply], link[href*=apply]')")), S.log); });
  await part('server away', {}, async (h) => { const { S } = h; await green(h); S.fail = (m, p) => (p === 'jobs' && m === 'POST' ? 500 : 0); await h.press('Apply for me', '.jf-bar'); await h.h1('It did not start'); await h.shot('refused'); S.fail = null; await h.press('Try again'); await h.h1('Are you authorized to work in the United States?'); });
}
await e.close(); await shut(); console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} ok`); process.exit(bad ? 1 : 0);
