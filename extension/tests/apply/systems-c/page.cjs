// A whole practice application as one page of HTML: the rebuilt controls of ../sites/<id>/render.jsx, and around them what a real system adds:
// the way from page to page, the check of required questions, the send, and every way it can end. One address, nothing leaves the browser but
// the finished application, posted to /practice-arrived on the same host, where the test counts it.
const fs = require('fs'), path = require('path');
const SITES = path.join(__dirname, '../sites'), built = {};
const bundle = (id) => built[id] ||= require('esbuild').buildSync({ entryPoints: [path.join(SITES, id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const { people } = require('./people.cjs'), { STATES } = require('./people.cjs');
// the places and schools a real list would offer, with the namesakes beside them
const lists = (() => {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, '../lists.json'))), homes = Object.values(people).map((p) => [p.city, p.state]), more = [['Portland', 'TN'], ['Kansas City', 'KS'], ['Columbus', 'GA'], ['Charleston', 'SC'], ['Fayetteville', 'NC'], ['Springfield', 'MO'], ['Richmond', 'CA'], ['Newark', 'DE']];
  const long = { TN: 'Tennessee', SC: 'South Carolina', CA: 'California', DE: 'Delaware', ...STATES }, all = [...more, ...homes];
  return { ...base, city: [...new Set([...all.map(([city, state]) => `${city}, ${long[state]}, United States`), ...base.city])], leverCity: [...new Set([...all.map(([city, state]) => `${city}, ${state}, USA`), ...base.leverCity])], school: ['Larkfield High School', 'Prairie Oak College', 'Willow State University', 'Willow State University of Nursing', 'Fairlane State College', ...base.school] };
})();
// runs on the page. `form`: forms.cjs. Everything it needs is handed in
function around({ form, lists, hostile, source, end }) {
  const { id } = form, define = customElements.define.bind(customElements);
  customElements.define = (name, kind) => { if (!customElements.get(name)) define(name, kind); };   // the second page brings the same components again
  const P = window.practice = { at: 0, pages: [], arrived: 0, given: new Set() }, shape = () => form.pages[P.at], page = () => id === 'dayforce' ? shape().pages.find((each) => each.step === window.pageName()) : shape();
  const start = () => {
    delete document.documentElement.dataset.ready;
    window.__store = undefined; window.__form = { shape: shape(), lists, hostile, STATES: [], common: null, parsed: hostile.parse ? { first: 'Dock', last: 'Worker', city: 'Springfield Gardens', phone: '5550100999', jobs: [], schools: [] } : null }; window.__outcome = { fix: 'fix', check: 'check', sent: 'sent' }[end] || (end === 'signin' || end === 'account' ? 'sent' : 'quiet');
    document.getElementById('root').replaceWith(Object.assign(document.createElement('div'), { id: 'root' }));
    const script = document.createElement('script'); script.textContent = `(() => {${source}})()`; document.head.append(script);
  };
  // [field, value] for everything on the page in front
  P.truth = () => { const now = window.truth(); return id === 'dayforce' ? page().fields.concat(page().step === 'info' ? [{ id: 'resumeFile', label: 'Resume', required: true, is: 'resume' }] : []).flatMap((field) => field.entry ? Object.entries(now).filter(([name]) => name.startsWith(field.id + '[')).map(([name, value]) => [{ ...field, label: field.entry.find((each) => name.endsWith('.' + each.id)).label, id: name, required: field.entry.find((each) => name.endsWith('.' + each.id)).required }, value]) : [[field, now[field.id] || '']]) : page().fields.map((field, i) => [field, now[i] || '']); };
  const keyOf = (field) => field.id || field.name;
  P.open = () => P.truth().filter(([field, value]) => field.required && !value && !P.given.has(P.at + (field.id ? page().step : '') + keyOf(field))).map(([field]) => field.label);
  P.answerRest = () => { for (const [field, value] of P.truth()) if (!value) P.given.add(P.at + (field.id ? page().step : '') + keyOf(field)); };   // the person's own hand. Only noted, so it can't be mistaken for ours
  const problem = (text) => { document.querySelectorAll('.practice-problem').forEach((each) => each.remove()); const html = { smartrecruiters: `<oc-validation-summary class="practice-problem"><ul><li>${text}</li></ul></oc-validation-summary>`, ashby: `<div class="ashby-application-form-failure-container practice-problem"><div role="alert"><h2>Your form needs corrections</h2><p>${text}</p></div></div>`, workable: `<div role="alert" class="practice-problem">There are some issues with your application: ${text}</div>`, dayforce: `<div class="ant-form-item-explain-error practice-problem">${text}</div>` }[id]; (document.querySelector('main') || document.getElementById('root')).insertAdjacentHTML('beforeend', html); };
  const done = (html) => { document.getElementById('root').innerHTML = `<main>${html}</main>`; };
  const ASIDE = { signin: '<header><a href="#home">Harbor Co</a> <a href="#in">Sign in</a></header>', account: '<aside><h3>Your account</h3><p>Sign in to your candidate account to see all of your applications.</p><a href="#in">Sign in</a></aside>' };
  function arrive() {
    P.arrived++; P.pages.push(P.truth().map(([field, value]) => [field.label, value]));
    fetch('/practice-arrived?' + location.pathname, { method: 'POST', body: JSON.stringify({ job: location.pathname, answers: P.pages }) }).catch(() => {});
    if (ASIDE[end]) setTimeout(() => document.body.insertAdjacentHTML('afterbegin', ASIDE[end]), 100);   // before the thank-you, so that nobody can read that one alone
    setTimeout(() => {
      if (id === 'dayforce') {   // nobody has seen Dayforce's own page after a send, so this one is invented
        document.querySelectorAll('.ant-select-dropdown').forEach((each) => each.remove());
        if (/sent|signin|account/.test(end)) done('<h1>Thank you for applying</h1><p>Your application has been submitted.</p>');
        if (end === 'fix') problem('Please review the highlighted answers.');
        if (end === 'check') document.body.insertAdjacentHTML('beforeend', '<iframe title="recaptcha challenge" src="https://www.google.com/recaptcha/api2/bframe?x" width="400" height="580"></iframe>');
      }
      if (end === 'broken') problem('Something went wrong. Please try again.');
      if (end === 'expired') done('<h1>Your session has expired</h1><p>Thank you for your application. Sign in again to finish it.</p><label>Email <input></label><label>Password <input type="password"></label><button>Sign in</button>');
      if (end === 'draft') done('<h1>Thank you!</h1><p>Your application was saved as a draft. It has not been submitted yet.</p>');
    }, hostile.slow ? 2500 : 250);
  }
  const NEXT = { smartrecruiters: '[data-test="footer-next"]', dayforce: '[test-id="application-next-step"]' }[id], SEND = { smartrecruiters: '[data-test="footer-submit"]', ashby: '.ashby-application-form-submit-button', workable: '[data-ui="apply-button"]', dayforce: '[test-id="application-next-step"]' }[id];
  window.addEventListener('click', (event) => {   // before the page's own listeners
    const on = (css) => css && event.composedPath().some((el) => el.matches?.(css));
    const last = id !== 'dayforce' || shape().pages.at(-1) === page(), hold = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    if (!on(NEXT) && !on(SEND)) return;
    if (P.open().length) { hold(); return problem('Please answer: ' + P.open()[0]); }
    if (on(NEXT) && (id === 'smartrecruiters' || !last)) {
      hold(); P.pages.push(P.truth().map(([field, value]) => [field.label, value]));
      return void setTimeout(() => { if (id === 'dayforce') return window.go(); P.at++; history.pushState(null, '', shape().url); start(); }, hostile.slow ? 1500 : 150);
    }
    if (on(SEND) && last) arrive();
  }, true);
  start();
}
// more: { slow, late, rewrite ... } as in modern/run.cjs
function html(form, more = {}) {
  const hostile = { ...(form.slow ? { slow: 900, late: 1200 } : {}), ...(form.rewrites ? { parse: true } : {}), ...more }, safe = (value) => JSON.stringify(value).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Practice form</title></head><body style="font:16px/24px Arial;max-width:760px;margin:20px auto"><div id="root"></div><script>(${around})(${safe({ form, lists, hostile, source: bundle(form.id), end: form.end })})</script></body></html>`;
}
module.exports = { html, lists };
