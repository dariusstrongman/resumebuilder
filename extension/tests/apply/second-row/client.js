// Runs inside every rebuilt page. truth(): what the company would get, read from the page itself and not from our code. Plus the bad-day behaviour.
(() => {
  const opts = window.__opts || {}, slow = opts.slow ? 4 : 1;
  window.later = (work, ms) => setTimeout(work, ms * slow);
  window.bad = 0;   // presses that no person made, on a button that sends or goes on
  document.addEventListener('click', (event) => { if (!event.isTrusted && event.target.closest?.('[data-next],[data-danger]')) window.bad++; }, true);
  document.addEventListener('submit', () => { window.bad++; }, true);
  const NOTHING = /^(not specified|select one\.*|please select|month|year|no selection|[\s\u2014-]*make a selection[\s\u2014-]*)?$/i;
  const text = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const chosen = (el) => { const now = text(el?.selectedOptions[0]); return NOTHING.test(now) ? '' : now; };
  const READ = {
    select: (box) => chosen(box.querySelector('select')), monthyear: (box) => [...box.querySelectorAll('select')].map(chosen).join(' ').trim(),
    choice: (box) => [...box.querySelectorAll('input:checked')].map((el) => el.dataset.t).join('; '), file: (box) => box.dataset.file || [...(box.querySelector('input[type=file]')?.files || [])].map((each) => each.name).join(),
    yn: (box) => ({ true: 'Yes', false: 'No' })[box.querySelector('input[type=hidden]').value] || '',
    menu: (box) => { const list = box.querySelector('select'), face = text(box.querySelector('span[id$=_icimsDropdown]')); const held = chosen(list); return NOTHING.test(face) && !held ? '' : face === held ? held : `MIXED ${face} / ${held}`; }
  };
  window.truth = () => Object.fromEntries([...document.querySelectorAll('[data-i]')].map((box) => [box.dataset.i, (READ[box.dataset.read] || (() => { const el = box.querySelector('input,textarea'); return el.value === 'mm/dd/yyyy' ? '' : el.value.trim(); }))(box)]));
  // the page draws a control again after it was used, wipes what was typed, or does so much later
  const seen = new Set();
  let number = 9000;
  const again = (el) => { if (!el.isConnected || el.type === 'file') return; const copy = el.cloneNode(true); if (el.tagName === 'SELECT') { copy.value = el.value; for (const name of ['onchange']) copy[name] = el[name]; } else { copy.value = el.value; copy.checked = el.checked; } if (/^\d+:/.test(el.id)) { const box = el.closest('[data-i]'), old = el.id.split(':')[0], now = String(++number); copy.id = el.id.replace(old, now); box.querySelectorAll(`[id^="${old}:"],[for^="${old}:"]`).forEach((each) => { if (each.id) each.id = each.id.replace(old, now); if (each.htmlFor) each.htmlFor = each.htmlFor.replace(old, now); }); } el.replaceWith(copy); };
  if (opts.redraw || opts.wipe || opts.latewipe) document.addEventListener('change', (event) => {
    const el = event.target, box = el.closest?.('[data-i]');
    if (!box || seen.has(box.dataset.i) || !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || /radio|checkbox|file/.test(el.type) || box.dataset.read === 'menu') return;
    seen.add(box.dataset.i);
    if (opts.redraw) setTimeout(again, 150, el); else setTimeout(() => { if (el.tagName === 'SELECT') el.selectedIndex = 0; else el.value = ''; }, opts.wipe ? 200 : 4000);
  }, true);
})();
