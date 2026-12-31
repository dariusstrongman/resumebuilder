// test-handover.mjs (12-31): what a person sees on /tailor/ when they come from their dashboard: clean words. No bold marks of a saved resume, no tags of an employer's posting, in the preview, under Edit text and in what is sent.
// Invented people (scripts/dash_people.mjs), local test servers only; the order itself is caught in the page and goes nowhere.
//   node scripts/test-handover.mjs [--browser chromium|webkit] [--width 1440|390]      exit 1 on any failure
import { engine } from './dashboard_world.mjs';
import { person, shut } from './dash_people.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), Q = JSON.stringify;
let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, Q(seen ?? '').slice(0, 600)); } };
const e = await engine(arg('--browser') || 'chromium'), TAG = /<\/?[a-z]|&lt;|&amp;/i, val = (id) => `(document.getElementById('${id}') || {}).value || ''`, ORDER = "[...document.querySelectorAll('#feedView button')].find((b) => /^Tailor my resume,\\s\\$1$/.test(b.textContent.trim()) && b.getClientRects().length)";
const HTML = '<div><h3>Overview</h3><p>Help the store manager run <b>evening shifts</b> and look after the people on the floor.</p><ul><li>Lead the closing team</li><li>Handle cash &amp; the nightly count</li></ul><script>window.__ran = 1</script><img src="x" onerror="window.__ran = 2"></div>';
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) {
  const N = `${e.name.split(' ')[0]} ${width} `;
  const part = async (name, f) => { const w = await person('none'), t = await e.tab(width); let at = 'open'; try { await f(t, w, N + name + ': ', (x) => { at = x; }); ok(N + name + ': no script errors', !((await t.js('window.__errs')) || []).length, await t.js('window.__errs')); } catch (x) { ok(N + name + ': at ' + at, false, x.message); } await t.close(); w.close(); };
  // the preview, Edit text, and the order: the same clean words three times
  const clean = async (t, w, M, at, name) => {
    at('tailor'); await t.until("location.pathname === '/tailor/'", 15000); await t.until(`(${val('go-cv')}).length > 200 || document.body.innerText.includes(${Q(name)})`, 12000); await wait(400);
    const seen = await t.text('.resume-pane'); ok(M + 'the preview has the resume, and no marks', seen.includes(name) && !seen.includes('**'), seen.slice(0, 300));
    at('edit'); await t.js("document.querySelector('[data-edit-text]').click()"); await wait(200); const text = await t.js(val('go-cv')); ok(M + 'Edit text has the same clean words', text.includes(name) && !text.includes('**'), text.slice(0, 300)); return text;
  };
  await part('from a job', async (t, w, M, at) => {
    const own = w.t.resumes.map((r) => r.tailored_resume_text).filter((x) => x.includes('**')), name = /\*\*([^*\n]+)\*\*/.exec(own[0])[1]; ok(M + 'their saved resumes do have marks', own.length > 0);
    await t.go(w.url + '/account.html#feed'); await t.ready(); await t.until("document.querySelectorAll('.jf-job').length > 0", 12000); await t.js("document.querySelector('.jf-job').click()"); at('the switch'); await t.until("!!document.querySelector('.jf-switch input')", 12000); await wait(600); await t.js("{ const i = document.querySelector('.jf-switch input'); if (!i.checked) i.click(); }"); at('the button'); await t.until(`!!(${ORDER})`, 12000); await t.js(`(${ORDER}).click()`);
    const text = await clean(t, w, M, at, name), post = await t.js(val('go-job')); ok(M + 'the posting is there, without a tag', post.length > 50 && !TAG.test(post), post.slice(0, 300));
    at('order'); await t.js("window.__sent = []; { const real = window.fetch; window.fetch = (u, o) => { if (o && typeof o.body === 'string' && /resume/.test(o.body)) { window.__sent.push(o.body); return new Promise(() => {}); } return real(u, o); }; } { const m = document.getElementById('userEmail'); m.value = 'sam@example.com'; m.dispatchEvent(new Event('input', { bubbles: true })); m.dispatchEvent(new Event('change', { bubbles: true })); m.form.requestSubmit(); }"); await t.until('window.__sent.length > 0', 8000);
    const sent = await t.js('window.__sent[0]'); ok(M + 'what is sent is those very words', !sent.includes('**') && sent.includes(name) && sent.includes(Q(text.slice(0, 40)).slice(1, -1)), sent.slice(0, 300));
  });
  await part('from a resume', async (t, w, M, at) => {
    const name = /\*\*([^*\n]+)\*\*/.exec(w.t.resumes.map((r) => r.tailored_resume_text).find((x) => x.includes('**')))[1];
    await t.go(w.url + '/account.html#resumes'); await t.ready(); at('the button'); await t.until("!!document.querySelector('.svr-row--new [data-act=tailor]')", 12000); await t.js("document.querySelector('.svr-row--new [data-act=tailor]').click()"); await clean(t, w, M, at, name);
  });
  await part('odd words', async (t, w, M, at) => {
    await t.go(w.url + '/account.html#plan'); await t.ready(); const keep = '* one star\n5**2 stays, a * b stays\n**lonely stays\n', put = (job) => t.js(`window.ATSHandoff.putTailor({ source: 'account', mode: 'tailor', resumeText: ${Q('**Sam Sample**\n**Clerk, Northside,** **Dallas** |2020\n' + keep + '- Ran the desk, and more words so that this is long enough to be a resume.')}, job: ${Q(job)}, at: Date.now() }).then(() => 1)`);
    for (const [what, job] of [['HTML', HTML], ['HTML sent as text', HTML.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')]]) {
      at(what); await put(job); await t.go(w.url + '/tailor/'); await t.until(`/evening shifts/.test(${val('go-job')})`, 9000); const p = await t.js(val('go-job')); ok(M + what + ': words and lines, no tag', !TAG.test(p) && /^Overview\n/.test(p) && /\n- Handle cash & the nightly count/.test(p) && !/__ran/.test(p), p); ok(M + what + ': nothing in it runs', !(await t.js('window.__ran')));
      if (what === 'HTML') { await t.js("document.querySelector('[data-edit-text]').click()"); const c = await t.js(val('go-cv')); ok(M + 'only whole pairs go', c.startsWith('Sam Sample\nClerk, Northside, Dallas |2020\n' + keep), c); }
      await t.js("sessionStorage.clear()"); await t.go(w.url + '/account.html#plan'); await t.ready();
    }
    at('plain'); const plain = 'Pay < $20 an hour & more > 2 shifts.\n\nLead the closing team of a store in Dallas, every evening.'; await put(plain); await t.go(w.url + '/tailor/'); await t.until(`/closing team/.test(${val('go-job')})`, 9000); ok(M + 'a plain posting stays letter by letter', (await t.js(val('go-job'))) === plain, await t.js(val('go-job')));
  });
}
await e.close(); await shut(); console.log(bad ? `${bad} of ${n} failed` : `all ${n} good`); process.exit(bad ? 1 : 0);
