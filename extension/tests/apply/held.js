// What a rebuilt form holds. window.truth() is what the site would send; every rebuilt form reports through this.
export const { shape, lists, siteGuess } = window.__form;
export const held = shape.fields.map(() => '');   // a value, or a function that reads it
window.truth = () => held.map((value) => typeof value === 'function' ? value() : value);
window.sent = 0;
// "receiver": what the invented company's server does with an application. Used by the Autopilot tests; without it a send only counts.
export async function deliver(show) {
  // as the real sites do: an open required question keeps the form where it is. The star can also stand behind the text of a tick box
  const open = shape.fields.findIndex((field, i) => (field.required || field.options?.some(([text]) => /[*\u2731]\s*$/.test(text))) && !window.truth()[i]);
  if (window.__form.receiver && open >= 0) return show('This field is required.');
  window.sent++;
  const answer = window.__form.receiver && await fetch(location.pathname + '/submit', { method: 'POST', body: JSON.stringify(window.truth()) }).then((reply) => reply.json(), () => ({ go: 'lost' }));
  if (!answer) return;
  if (answer.wait) await new Promise((done) => setTimeout(done, answer.wait));
  if (answer.go === 'thanks') location.href = window.__form.thanks;
  if (answer.go === 'error') location.href = location.pathname + '/oops';
  if (answer.go === 'invalid') show('Please check this answer.');
  if (answer.go === 'code') document.querySelector('form').insertAdjacentHTML('beforeend', '<fieldset id="email-verification"><legend>We sent a code to your email</legend><input id="security-input-0" maxlength="1"></fieldset>');
}
export const ready = () => { document.documentElement.dataset.ready = '1'; };
