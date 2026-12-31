/* need.js (12-30): pressing a button always shows something where the person is looking.
   ATSNeed.say(button, words, options): one short line right above the button, read out by screen readers.
     options.fields  what is missing, first one first: [element] or [{ box: outlined element, focus: element that takes the cursor }]
     options.filled  function -> true once nothing is missing; asked on every input, then the line goes by itself
     options.retry   function: adds "Try again" beside the words
     options.tone    'ok' or 'info' only informs: it goes by itself after 6 seconds, not while it is pointed at or holds the focus. 'wait' while something runs
     options.stay    keeps an informing line until it is closed (the person has to do something with it)
     options.link    { text, href } beside the words
     Every line has a close button. No tone = something is wrong or missing: it stays until it is solved or closed.
   ATSNeed.clear(button)
   The page moves smoothly to the first missing box; the line stays with the button, also in the fixed bar on a phone. Styles are in here so any page can use it. */
(function () {
  if (window.ATSNeed) return;
  var css = document.createElement('style');
  css.textContent = '.need{box-sizing:border-box;width:100%;margin:0 0 8px;padding:9px 12px;border-radius:10px;background:#F7E3DF;color:#7E2A1E;font:650 14px/1.4 var(--f-text,system-ui,sans-serif);text-align:left}'
    + '.need[data-tone=ok]{background:#DDF2E5;color:#185c39}.need[data-tone=wait],.need[data-tone=info]{background:#EEF1F8;color:#141A2C}'
    + '.need{position:relative;padding-right:44px}.need .need__x{position:absolute;top:0;right:0;width:40px;height:38px;margin:0;font-size:20px;line-height:1;text-decoration:none}.need a{color:inherit;font-weight:700;text-underline-offset:2px;white-space:nowrap}'
    + '.need button{margin-left:8px;padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:2px;cursor:pointer}.need button:focus-visible{outline:3px solid #0B1F3A;outline-offset:2px;border-radius:3px}'
    + '.is-missing{outline:2.5px solid #C2402D!important;outline-offset:2px;border-radius:12px}';
  document.head.appendChild(css);
  var live = new Map();
  function clear(button) {
    var now = live.get(button); if (!now) return;
    clearTimeout(now.timer); now.line.remove(); now.boxes.forEach(function (box) { box.classList.remove('is-missing'); });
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
    if (options.link) { var to = document.createElement('a'); to.href = options.link.href; to.textContent = options.link.text; line.append(' ', to); }
    var x = document.createElement('button'); x.type = 'button'; x.className = 'need__x'; x.setAttribute('aria-label', 'Close this message'); x.textContent = '\u00d7';
    x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); clear(button); if (button.focus) button.focus({ preventScroll: true }); }); line.append(x);
    var inputs = fields.map(function (f) { return f.focus; }).filter(function (n) { return n && n.matches('input,textarea,select'); });
    inputs.forEach(function (input) { input.setAttribute('aria-invalid', 'true'); if (!input.hasAttribute('aria-describedby')) input.setAttribute('aria-describedby', line.id); });
    fields.forEach(function (f) { f.box.classList.add('is-missing'); });
    var check = function () { if (options.filled && options.filled()) clear(button); };
    live.set(button, { line: line, boxes: fields.map(function (f) { return f.box; }), inputs: inputs, check: check });
    document.addEventListener('input', check, true); document.addEventListener('change', check, true);
    if ((options.tone === 'ok' || options.tone === 'info') && !options.stay) {
      var mine = live.get(button), run = function () { clearTimeout(mine.timer); mine.timer = setTimeout(function () { if (live.get(button) === mine) clear(button); }, 6000); }, hold = function () { clearTimeout(mine.timer); };
      line.addEventListener('mouseenter', hold); line.addEventListener('focusin', hold); line.addEventListener('mouseleave', run); line.addEventListener('focusout', run); run();
    }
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
