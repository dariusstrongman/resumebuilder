/* need.js (12-30): pressing a button always shows something where the person is looking.
   ATSNeed.say(button, words, options): one short line right above the button, read out by screen readers.
     options.fields  what is missing, first one first: [element] or [{ box: outlined element, focus: element that takes the cursor }]
     options.filled  function -> true once nothing is missing; asked on every input, then the line goes by itself
     options.retry   function: adds "Try again" beside the words
     options.tone    'ok' for good news, 'wait' while something is still running
   ATSNeed.clear(button)
   The page moves smoothly to the first missing box; the line stays with the button, also in the fixed bar on a phone. Styles are in here so any page can use it. */
(function () {
  if (window.ATSNeed) return;
  var css = document.createElement('style');
  css.textContent = '.need{box-sizing:border-box;width:100%;margin:0 0 8px;padding:9px 12px;border-radius:10px;background:#F7E3DF;color:#7E2A1E;font:650 14px/1.4 var(--f-text,system-ui,sans-serif);text-align:left}'
    + '.need[data-tone=ok]{background:#DDF2E5;color:#185c39}.need[data-tone=wait]{background:#EEF1F8;color:#141A2C}'
    + '.need button{margin-left:8px;padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:2px;cursor:pointer}.need button:focus-visible{outline:3px solid #0B1F3A;outline-offset:2px;border-radius:3px}'
    + '.is-missing{outline:2.5px solid #C2402D!important;outline-offset:2px;border-radius:12px}';
  document.head.appendChild(css);
  var live = new Map();
  function clear(button) {
    var now = live.get(button); if (!now) return;
    now.line.remove(); now.boxes.forEach(function (box) { box.classList.remove('is-missing'); });
    now.inputs.forEach(function (input) { input.removeAttribute('aria-invalid'); if (input.getAttribute('aria-describedby') === now.line.id) input.removeAttribute('aria-describedby'); });
    document.removeEventListener('input', now.check, true); document.removeEventListener('change', now.check, true); live.delete(button);
  }
  function say(button, words, options) {
    options = options || {}; clear(button);
    var line = document.createElement('p'), fields = (options.fields || []).filter(Boolean).map(function (f) { return f.nodeType ? { box: f, focus: f } : f; });
    line.className = 'need'; line.id = 'need-' + Math.random().toString(36).slice(2, 8); line.dataset.tone = options.tone || 'need';
    line.setAttribute('role', options.tone ? 'status' : 'alert');
    button.before(line); line.append(words);   // the words go in after the element is there, so a screen reader hears them
    if (options.retry) { var again = document.createElement('button'); again.type = 'button'; again.textContent = 'Try again'; again.addEventListener('click', function () { clear(button); options.retry(); }); line.append(again); }
    var inputs = fields.map(function (f) { return f.focus; }).filter(function (n) { return n && n.matches('input,textarea,select'); });
    inputs.forEach(function (input) { input.setAttribute('aria-invalid', 'true'); if (!input.hasAttribute('aria-describedby')) input.setAttribute('aria-describedby', line.id); });
    fields.forEach(function (f) { f.box.classList.add('is-missing'); });
    var check = function () { if (options.filled && options.filled()) clear(button); };
    live.set(button, { line: line, boxes: fields.map(function (f) { return f.box; }), inputs: inputs, check: check });
    document.addEventListener('input', check, true); document.addEventListener('change', check, true);
    var first = fields[0];
    if (first) {
      if (first.focus) first.focus.focus({ preventScroll: true });
      var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, box = first.box.getBoundingClientRect();
      if (box.top < 70 || box.bottom > innerHeight - (innerWidth <= 600 ? 130 : 0)) window.scrollTo({ top: scrollY + box.top - Math.max(80, (innerHeight - box.height) / 2 - 40), behavior: calm ? 'auto' : 'smooth' });
    }
    return line;
  }
  window.ATSNeed = { say: say, clear: clear, check: function (button) { var now = live.get(button); if (now) now.check(); } };
})();
