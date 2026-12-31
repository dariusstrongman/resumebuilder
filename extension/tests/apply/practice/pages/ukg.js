// A practice form of UKG Pro Recruiting: the rebuilt page of ../../sites/ukg (ids, web components, editors over the page) with our own questions in it,
// and what comes after Send. NOT from a real page: the questions, the legal text, the signature and the pages after Send. UKG shows its form only after a sign-in.
import { send } from './after.js';
const { form, person } = window.__practice;
window.__form = { shape: form.shape, common: form.common, hostile: form.hostile || {}, account: person };
const build = () => {
  require('../../sites/ukg/render.jsx');
  const box = document.createElement('div'); box.dataset.automation = 'practice-note'; document.querySelector('#OpportunityApply').prepend(box);
  const press = send(form, () => window.needed().map(({ label }) => label), (text) => { box.dataset.automation = /correct/.test(text) ? 'error-messages' : 'notice'; box.textContent = text; });
  document.addEventListener('click', (event) => { if (event.target.closest('[data-automation="btn-submit"]')) { window.sent--; press(); } if (event.target.closest('[data-automation="save"]')) window.save(); });
};
if (form.slow) setTimeout(build, form.slow); else build();
