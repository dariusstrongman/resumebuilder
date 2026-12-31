// ready-line.js: the small "Ready to send" line where a finished resume is handed over (the Tailor window, success.html, order.html, app.js).
// The same six checks as the resume editor (assets/editor/resume-check.js), on the words and the page count of the file itself.
// All six hold: the line is there. Anything else, or anything that does not load: no line, and nobody is asked for anything.
let tools;
function script(src) {
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
}
function load() {
  return tools = tools || Promise.all([
    window.ResumeCore || script('/assets/editor/resume-core.js?v=1231pages'), window.ResumeCheck || script('/assets/editor/resume-check.js?v=1231pages'),
    fetch('/assets/editor/look-spec.json?v=1231pages').then((r) => { if (!r.ok) throw new Error('look'); return r.json(); })
  ]).then((all) => ({ core: window.ResumeCore.setLook(all[2]), check: window.ResumeCheck }));
}
// pages: how many the drawn file has. want: the length that was asked for ('1' or '2'), when this page knows it.
export async function isReady({ text, pages, want }) {
  try {
    if (!text || !(pages >= 1)) return false;
    const { core, check } = await load(), d = core.cleanData(core.textToResume(text)).data;
    return check.review(d, core, { pages, limit: core.pageWant(want, core.yearsOf(d)) }).ready;
  } catch (_) { return false; }
}
// Two pages picked, one page made: said once, under the line (the Tailor window says it itself, in its own sentence: apart). hold: something is named to check first, so no "Ready to send".
export const KEPT = 'You picked 2 pages. Everything fit on 1, so we kept it to 1.';
export const kept = (want, pages) => String(want) === '2' && pages === 1;
// host keeps the line's place from the start, so nothing moves when it comes
export async function readyLine(host, o) {
  const turn = host.__readyTurn = (host.__readyTurn || 0) + 1, good = !o.hold && await isReady(o);
  if (turn !== host.__readyTurn) return good;
  host.replaceChildren();
  if (good) {
    const tick = document.createElement('span'), line = document.createElement('span');
    tick.setAttribute('aria-hidden', 'true');
    tick.style.cssText = 'display:inline-block;width:11px;height:6px;border:solid currentColor;border-width:0 0 2px 2px;transform:translateY(-4px) rotate(-45deg);margin-right:8px';
    line.style.cssText = 'color:#1E7A46;font-weight:650;font-size:15px;line-height:22px;letter-spacing:0;white-space:nowrap;font-family:var(--f-text,inherit)';
    line.append(tick, 'Ready to send');
    host.append(line);
  }
  if (!o.apart && kept(o.want, o.pages)) {
    const note = document.createElement('span');
    note.style.cssText = 'display:block;color:inherit;font-weight:400;font-size:14px;line-height:20px;letter-spacing:0;font-family:var(--f-text,inherit)';
    note.textContent = KEPT;
    host.append(note);
  }
  return good;
}
