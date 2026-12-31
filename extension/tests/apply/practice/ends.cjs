// After Send. On every practice form a stand-in for the person answers what is left and presses the button once; then the extension's own scripts read the page.
//   node practice/ends.cjs jazzhr|ukg|adp [--part=1/2]
// What has to hold: "the page confirms it" only on a real receipt. Everything else is "not sure" or "the page did not take it". The company got it once at most.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const id = process.argv[2], [part, of] = (process.argv.find((each) => each.startsWith('--part='))?.slice(7) || '1/1').split('/').map(Number);
const forms = require(`./forms-${id}.cjs`), [person] = require('./people20.cjs'), { files, APPLY } = require('../engine.cjs');
const code = files(id, 'proof').map((name) => fs.readFileSync(path.join(APPLY, name), 'utf8'));
const HTML = (body) => `<!doctype html><meta charset="utf-8"><title>Harbor Co</title><body>${body}</body>`;
const NAV = '<header><a href="/careers">All jobs</a></header>';
// The pages after Send. OURS: nobody has seen the real one of JazzHR or ADP. UKG's words are from its public word list (see ../hourly/REPORT.md)
const THANKS = { jazzhr: '<h1>Thank you for applying!</h1><p>Your application has been received.</p>', ukg: '<h1>Thank you! Your application was submitted.</h1>', adp: '<h1>Thank you for applying</h1><p>Your application has been submitted.</p>' }[id];
const PAGES = { thanks: THANKS, 'thanks-signin': `<header><a href="/account">Sign in</a></header>${THANKS}<p>Sign in to track your application.</p>`, 'thanks-slow': THANKS,
  login: '<h1>Sign in</h1><form><label>Email<input></label><label>Password<input type="password"></label><button>Sign in</button></form>', 'login-thanks': `${THANKS}<p>Sign in to finish.</p><form><input type="password"></form>`, before: '<h1>Thank you for your interest</h1><p>You have already applied for this job.</p>', gone: '',
  closed: '<h1>This job is no longer available</h1><p>Thank you for your interest.</p>', draft: '<h1>Your application was saved as a draft</h1><p>Thank you for your interest.</p>', broken: '<h1>Something went wrong</h1><p>Thank you for your patience.</p>', 'mail-first': '<h1>Almost done</h1><p>Thank you for applying. Confirm your email to finish your application.</p>' };
// what we may say. ADP has no known words, so also its thank-you page stays "not sure"
const YES = id === 'adp' ? 'not sure' : 'confirmed', WANT = { thanks: YES, 'thanks-signin': YES, 'thanks-slow': YES, invalid: 'not taken' };
const PLACE = { jazzhr: (url) => url, ukg: (url) => url.replace(/OpportunityApply\?.*/, 'OpportunityApply/ApplicationSubmitted?applicationId=1'), adp: (url) => url + '#sent' }[id];
const all = [...Object.values(forms).map((form) => [form, form.after]), ...['login', 'login-thanks', 'before', 'gone', 'closed', 'draft', 'broken', 'mail-first', 'oops', 'silent'].map((after) => [forms.short, after])].filter((_, i) => i % of === part - 1);
(async () => {
  const bundle = esbuild.buildSync({ entryPoints: [path.join(__dirname, `pages/${id}.js`)], bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch(), work = [...all]; let good = 0, bad = 0;
  const one = async ([form, after]) => {
    const page = await browser.newPage(), got = [], next = PLACE(form.url); let sent = false;
    page.on('pageerror', (error) => got.push('PAGE ERROR ' + error.message));
    await page.route('**/*', (route) => {
      const request = route.request(), url = new URL(request.url());
      if (/^\/practice-/.test(url.pathname)) { got.push(url.pathname.slice(10)); return route.fulfill({ body: 'ok' }); }
      if (!request.isNavigationRequest()) return route.abort();
      return route.fulfill({ contentType: 'text/html', body: HTML(got.length ? PAGES[after] ?? '' : '<div id="root"></div>') });
    });
    await page.goto(form.url);
    await page.evaluate((given) => { window.__practice = given; }, { form: { ...JSON.parse(JSON.stringify(form)), after, next }, person: { first: person.first, last: person.last, email: person.email, phone: person.phone } });
    if (id === 'adp') await page.evaluate(() => addEventListener('hashchange', () => location.reload()));   // its receipt has the address of the wizard
    await page.addScriptTag({ content: bundle });
    await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 20000 });
    for (const each of code) await page.addScriptTag({ content: each });
    // one page after another: the file, then the stand-in person fills what is open with anything that fits, and goes on
    for (let turn = 0; turn < 12; turn++) {
      await page.evaluate(async (resume) => { const all = applyFill.collect(applyFill.formOf()), file = all.find((item) => item.kind === 'file'); if (!file || applyFill.valueNow(file)) return; const box = new DataTransfer(); box.items.add(new File(['x'], resume, { type: 'application/pdf' })); file.el.files = box.files; for (const type of ['input', 'change']) file.el.dispatchEvent(new Event(type, { bubbles: true })); for (let i = 0; i < 50 && (i < 9 || window.needed().some(({ id }) => id === 'documents')); i++) await new Promise((done) => setTimeout(done, 100)); }, person.resume.name);
      await page.evaluate(async () => {
        const tell = (el) => { for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true })); }, seen = (el) => el.getClientRects().length > 0, wait = (ms) => new Promise((done) => setTimeout(done, ms));
        for (let round = 0; round < 2; round++) {
          for (const el of document.querySelectorAll('select')) if (seen(el) && (!el.value || el.selectedIndex === 0)) { const at = [...el.options].findIndex((option) => /united states|^texas/i.test(option.textContent)); el.selectedIndex = at > 0 ? at : 1; tell(el); await wait(el.id === 'Country' ? 700 : 5); }
          for (const el of document.querySelectorAll('input[role="combobox"]')) if (seen(el)) { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await wait(50); const rows = [...document.querySelectorAll('[id^="react-select-"]')].filter(seen); (rows.find((row) => /^united states$/i.test(row.textContent)) || rows[0])?.click(); await wait(/country/i.test(el.id) ? 700 : 30); }
          for (const el of document.querySelectorAll('.own-list, wfn-dropdown-list, sdf-select-simple')) if (seen(el)) { el.click(); await wait(50); [...document.querySelectorAll('[role="option"]')].filter(seen)[0]?.click(); await wait(20); }
          for (const el of document.querySelectorAll('input, textarea')) { if (!seen(el) || el.readOnly || el.type === 'file' || el.getAttribute('role') === 'combobox' || el.closest('ukg-input')) continue; if (el.type === 'checkbox') { if (!el.checked && !/-2$|-3$|decline|select-document/.test(el.id + (el.dataset.automation || ''))) el.click(); } else if (el.type === 'radio') { if (![...document.getElementsByName(el.name)].some((each) => each.checked)) el.click(); } else if (!el.value || el.value === '+1') { el.value = /mail/i.test(el.id) ? 'a@people.example' : '5'; tell(el); } }
          for (const group of document.querySelectorAll('sdf-radio-group')) group.querySelector('sdf-radio-button')?.click();
        }
        const check = document.getElementById('g-recaptcha-response'); if (check) check.value = 'a person did this';   // the practice form's own stand-in box, not a real check
      });
      if (!await page.evaluate(() => { const site = applyFill.site, next = site.next?.(applyFill.formOf()); if (!next) return false; next.click(); return true; })) break;
      await page.waitForTimeout(150);
    }
    const before = await page.evaluate((url) => ({ needed: window.needed(), proof: applyProof.read(applyFill.site, url), refused: applyFill.site.refused?.() || '', submit: !!applyFill.site.submit(applyFill.formOf()) }), form.url);
    await page.evaluate(() => { const site = applyFill.site; site.submit(applyFill.formOf()).click(); });
    // the reader of auto-page.js, shorter: proof, then the page's own refusal, otherwise nobody knows
    let said = 'not sure';
    for (const end = Date.now() + (after === 'thanks-slow' ? 14000 : 4000); Date.now() < end && said === 'not sure'; await page.waitForTimeout(250)) {
      try {
        if (!await page.evaluate(() => !!globalThis.applyProof)) for (const each of code) await page.addScriptTag({ content: each });
        said = await page.evaluate((url) => applyProof.read(applyFill.site, url) ? 'confirmed' : applyFill.site.refused?.() ? 'not taken' : 'not sure', form.url);
      } catch (_) { /* on its way to the next page */ }
    }
    const count = got.filter((each) => each === 'got').length, want = WANT[after] || 'not sure', ok = said === want && count <= 1 && !before.proof && !before.refused && before.submit && !got.some((each) => /ERROR/.test(each)) && (/invalid|oops/.test(after) ? !count : count === 1);
    if (ok) good++; else bad++;
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${form.name}, ${after}: ${said}${ok ? '' : ' wanted ' + want + ' ' + JSON.stringify({ got, before })}`);
    await page.close();
  };
  await Promise.all(Array.from({ length: 4 }, async () => { while (work.length) { const each = work.shift(); await one(each).catch((error) => { bad++; console.log('  FAIL', each[0].name, each[1], error.message.slice(0, 300)); }); } }));
  await browser.close();
  console.log(`ends ${id}: ${good} good, ${bad} bad`);
  process.exitCode = bad ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
