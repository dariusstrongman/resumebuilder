// A practice form of ADP Workforce Now: the rebuilt wizard of ../../sites/adp with our own questions in it, and what comes after Send.
// NOT from a real page: the questions, the job blocks, the legal text and everything after Send. ADP shows its wizard only after a code.
import { send } from './after.js';
const { form, person } = window.__practice;
window.__form = { shape: form.shape, account: person, hostile: form.hostile || {} };
const build = () => {
  require('../../sites/adp/render.jsx');
  const error = document.createElement('div'); error.id = 'error'; document.getElementById('root').prepend(error);
  const press = send(form, () => window.needed().map(({ label }) => label), (text) => { error.textContent = text; });
  document.addEventListener('click', (event) => { if (event.target.closest('#submitApplication')) { window.sent--; press(); } if (event.target.id === 'ja_sv_cw_next_footer_btn' && !window.needed().length) window.go(); });
};
if (form.slow) setTimeout(build, form.slow); else build();
