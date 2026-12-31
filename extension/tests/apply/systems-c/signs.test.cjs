// What a page says after Send, and which questions are promises.   node signs.test.cjs
// A thank-you counts only when it stands there clearly. An offer to sign in beside it takes nothing away; a sign-in that is still needed does.
const { chromium } = require('playwright'), { forms } = require('./forms.cjs'), t = require('../tally.cjs')('systems-c signs');
const code = (id) => require('../engine.cjs').code(id, 'proof', 'auto-submit'), forma = { ashby: (text) => `<div class="ashby-application-form-success-container"><div role="status"><h2>Success</h2><p>Your application was successfully submitted.</p></div></div>${text}`, workable: (text) => `<main><h2>Thank you!</h2><p>Your application has been submitted successfully.</p></main>${text}`, smartrecruiters: (text) => `<oc-success-page><div data-test="success-page"><div data-test="success-page-confirmation">Application submitted!</div></div></oc-success-page>${text}`, dayforce: (text) => `<main><h1>Thank you for applying</h1><p>Your application has been submitted. Your reference number is 4711.</p></main>${text}` };
const YES = ['', '<a href="#in">Sign in</a>', '<p>Sign in to your candidate account to see all of your applications.</p>', '<p>Log in to your profile to track this application.</p>', '<p>If you have already applied before, sign in to view your applications.</p>'];
const NO = ['<p>Sign in to your account to finish your application.</p>', '<p>Sign in to continue.</p>', '<p>Sign in to your account to view and complete your application.</p>', '<p>Log in to your account.</p>', '<p>Your session has expired.</p>', '<p>Verify your email to complete your application.</p>', '<p>Something went wrong.</p>', '<label>Password <input type="password"></label>', '<button>Submit application</button>', '<p>This is a draft.</p>', '<p>You have already applied for this job.</p>'];
(async () => {
  const browser = await chromium.launch();
  await Promise.all(Object.keys(forma).map(async (id) => {
    const page = await browser.newPage(), { url } = forms(id).short, after = id === 'smartrecruiters' ? url.replace(/\?.*/, '/success') : url;
    const show = async (address, body) => { await page.unrouteAll(); await page.route('**/*', (route) => route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html', body: `<!doctype html><body style="background:#fff;color:#111">${body}</body>` }) : route.abort()); await page.goto(address); for (const each of code(id)) await page.addScriptTag({ content: each }); return page.evaluate((form) => applyProof.read(applyFill.site, form), url); };
    for (const text of YES) { const out = await show(after, forma[id](text)); t(id === 'dayforce' ? out === '' : !!out, `${id}: ${id === 'dayforce' ? 'never a yes, nobody has seen its page' : 'a thank-you stays one beside'} "${text}"`, out); }
    for (const text of NO) t(await show(after, forma[id](text)) === '', `${id}: not confirmed with "${text}"`);
    t(await show(after.replace(/7000/, '7001').replace(/7000/g, '7001'), forma[id]('')) === '', `${id}: the thank-you of another job`);
    if (id === 'dayforce') {
      const form = (note) => `<main><div class="ant-form-item"><input id="jobPostingApplication_personalInfo_email"></div>${note}<button test-id="application-next-step">Submit</button></main>`, refused = async (note) => { await show(url, form(note)); return page.evaluate(() => applyFill.site.refused()); };
      t(await refused('') === '' && await refused('<div class="ant-form-item-explain-error" style="display:none">Required</div>') === '' && /zip/i.test(await refused('<div class="ant-form-item-explain-error">Please enter a zip code</div>')), 'dayforce: the page\'s own error is read, a hidden one is not');
    }
    if (id === 'workable') {   // which words are a promise of the person
      const kind = (ask) => page.evaluate((words) => { document.body.innerHTML = `<form data-ui="application-form"><div data-ui="section-fields"><div><label><span><span id="QA_1_label"><strong>${words}</strong></span></span></label><input name="QA_1" data-ui="QA_1" aria-labelledby="QA_1_label"></div></div><button data-ui="apply-button">Submit application</button></form>`; const [item] = applyFill.collect(applyFill.formOf()); return !!item.pledge || /consent|signature/i.test(applyFill.decide(item).never || ''); }, ask);
      for (const ask of ['Are you bound by a non-compete agreement?', 'Do you have a non-compete or non-solicitation agreement?', 'Preferred Contact Method']) t(!await kind(ask), `no promise: ${ask}`);
      for (const ask of ['I agree to the non-compete agreement', 'Do you agree to sign a non-compete agreement?', 'Are you bound by a non-compete agreement? I agree to disclose it.', 'Arbitration agreement', 'You may contact me about other jobs', 'Confidentiality agreement', 'I have read the terms and conditions']) t(await kind(ask), `a promise: ${ask}`);
    }
    await page.close();
  }));
  await browser.close();
  t.end();
})().catch((error) => { console.error(error); process.exit(1); });
