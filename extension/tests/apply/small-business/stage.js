// How a rebuilt page misbehaves, for every small business system. Set with shape.hostile:
//   slow: ms before the form is there     redraw: ms after the first change, the page builds the form again and keeps the values
//   forget: ms after the first change, the page builds it again and has lost everything     wipe: [id, ms] one box is emptied later
import { shape } from '../held.js';
export const hostile = shape.hostile || {};
export const stage = (show) => hostile.slow ? setTimeout(show, hostile.slow) : show();
export function once(run, ms) { let armed = true; return () => { if (armed && ms) { armed = false; setTimeout(run, ms); } }; }
export const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
// plain HTML pages: what each question holds, as a person sees it
export const held = (field, all) => {
  const text = (el) => el.closest('label')?.textContent.trim() || '';
  if (!all.length) return '';
  if (field.kind === 'file') return [...all[0].files].map((file) => file.name).join('');
  if (/^(checkbox|radio)$/.test(field.kind)) return all.filter((el) => el.checked).map(text).join('; ');
  if (field.kind === 'select') return all[0].value ? all[0].selectedOptions[0].textContent.trim() : '';
  return all[0].value.trim();
};
// redraws a plain form: new boxes, same or lost values
export function again(form, keep) {
  const old = [...form.querySelectorAll('input, select, textarea')].map((el) => [el.value, el.checked, el.files]);
  const html = form.innerHTML; form.innerHTML = html;
  if (keep) [...form.querySelectorAll('input, select, textarea')].forEach((el, i) => { if (el.type === 'file') el.files = old[i][2]; else { el.value = old[i][0]; el.checked = old[i][1]; } });
}
