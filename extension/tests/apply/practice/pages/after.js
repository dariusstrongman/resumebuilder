// What the invented company does after Send. The same for all three systems. form.after:
//   thanks, thanks-signin (also offers "Sign in"), thanks-slow: the receipt       invalid: "please fix" stands on the form      oops: an unclear error on the form
//   silent: nothing happens          login: a sign-in page instead               before: "you already applied"                  gone: an empty page
// Every press is told to the server, which counts what it really got.
export function send(form, required, showError) {
  let pressed = false;
  return async () => {
    if (pressed) window.pressedAgain = true;
    window.sent = (window.sent || 0) + 1;
    const open = required();
    if (open.length || form.after === 'invalid') { await tell('refused'); return showError('Please correct the errors found with the application. ' + (open[0] || 'Phone') + ' is required.'); }
    pressed = true;
    if (form.after === 'oops') { await tell('oops'); return showError('Something went wrong. Please try again later.'); }
    await tell('got');
    if (form.after === 'silent') return;
    if (form.after === 'thanks-slow') await new Promise((done) => setTimeout(done, 7000));
    location.href = form.next;
  };
}
const tell = (what) => fetch('/practice-' + what + '?' + encodeURIComponent(window.__practice.form.name), { method: 'POST', body: JSON.stringify(window.truth()) }).catch(() => {});
export const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
