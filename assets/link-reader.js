// link-reader.js (12-30): paste a job link into a posting box and the posting's text takes its place, shown to be checked.
// One line on a page is enough:
//   <script src="/assets/link-reader.js" data-box="#go-job" data-after=".posting-stage" defer></script>
// data-box      the posting box (a textarea)
// data-after    where the note goes: right after the box's nearest parent that matches (default: right after the box)
// data-title, data-company   fields to fill too, unless the person typed in them
// data-keep-link   the link stays as the first line, for a page that saves it
// data-max      the longest text the box takes (default 20000)
// The box is never locked and never emptied: whatever is typed while the posting is read wins, and if reading fails the box is as it was.
// What comes back is put on the page as text only.
(function () {
  'use strict';
  var tag = document.currentScript, TIME = 30000;
  var CSS = '.lr{font:400 16px/1.45 var(--f-text,Figtree,system-ui,sans-serif);color:var(--ink,#141A2C);text-align:left}'
    + '.lr:not(:empty){margin:12px 0;scroll-margin:88px 0 120px}.posting-pane .lr:not(:empty){margin:0 16px 16px}'      // the Tailor page's pane has no padding of its own; its top and pay bars stay clear
    + '.lr__card{padding:14px 16px;border:1px solid var(--line-2,#D5DCE7);border-radius:var(--r-md,12px);background:var(--card,#fff);overflow-wrap:anywhere}'
    + '.lr__card p{margin:0;max-width:62ch}.lr__card p+p{margin-top:6px}.lr__card .lr__head{font-weight:700}'
    + '.lr__wait{display:flex;align-items:center;gap:12px}.lr__wait .lr__head{flex:1}'
    + '.lr__wait i{flex:none;width:18px;height:18px;border:2.5px solid var(--line-2,#D5DCE7);border-top-color:var(--field,#0B1F3A);border-radius:50%;animation:lr-turn .9s linear infinite}'
    + '@keyframes lr-turn{to{transform:rotate(1turn)}}@media (prefers-reduced-motion:reduce){.lr__wait i{animation:none;border-color:var(--field,#0B1F3A)}}'
    + '.lr dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 16px;margin:10px 0 12px}.lr dt{color:var(--ink-2,#4A546B)}.lr dd{margin:0;font-weight:600}.lr dd.lr__none{color:var(--ink-2,#4A546B);font-weight:400}'
    + '.lr__acts{display:flex;flex-wrap:wrap;gap:0 20px}.lr button{min-height:44px;margin:0;padding:0;border:0;background:none;color:var(--ink,#141A2C);font:600 16px/1.3 var(--f-text,Figtree,system-ui,sans-serif);text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
    + '.lr button:focus-visible{outline:3px solid var(--focus,#FFB547);outline-offset:2px;border-radius:4px}';

  // The box holds one link and nothing else. "www." and "jobs.site.com/123" count, a mail address does not.
  function linkIn(text) {
    var t = String(text || '').trim();
    if (!t || t.length > 2000 || /\s/.test(t)) return '';
    if (/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(t)) return t;
    if (/^www\.[^\s/@]+\.[a-z]{2,}(?:[/?#]|$)/i.test(t) || /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/[^\s]+$/i.test(t)) return 'https://' + t;
    return '';
  }
  function word(v, max) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function el(name, cls, text) { var e = document.createElement(name); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function whereTo(o) { return o.endpoint || (window.SUPABASE_URL ? window.SUPABASE_URL + '/functions/v1/link-reader' : ''); }

  function attach(box, o) {
    if (!box || box.dataset.linkReader) return null;
    box.dataset.linkReader = 'on'; o = o || {};
    if (!document.getElementById('lr-css')) { var st = el('style'); st.id = 'lr-css'; st.textContent = CSS; document.head.append(st); }
    var max = +o.max || 20000, note = el('div', 'lr'), run = null, tried = '', filled = null, own = false, typed = {};
    note.setAttribute('role', 'status');
    ((o.after && box.closest(o.after)) || box).after(note);

    function put(field, value) { field.value = value; own = true; try { field.dispatchEvent(new Event('input', { bubbles: true })); } finally { own = false; } }
    function button(text, act) { var b = el('button', '', text); b.type = 'button'; b.addEventListener('click', act); return b; }
    function card(head, lines, acts, list) {
      var c = el('div', 'lr__card'); c.append(el('p', 'lr__head', head));
      if (list) c.append(list);
      (lines || []).forEach(function (l) { if (l) c.append(el('p', '', l)); });
      if (acts && acts.length) { var d = el('div', 'lr__acts'); d.append.apply(d, acts); c.append(d); }
      note.replaceChildren(c);
    }
    function clear() { note.replaceChildren(); filled = null; }
    function stop() { if (run) { var r = run; run = null; clearTimeout(r.timer); r.ctl.abort(); } }
    function busy() {
      var c = el('div', 'lr__card lr__wait'), i = el('i'); i.setAttribute('aria-hidden', 'true');
      c.append(i, el('p', 'lr__head', 'Reading the posting'), button('Stop', function () { stop(); clear(); box.focus(); }));
      note.replaceChildren(c); see();
    }
    function see() { if (document.activeElement === box && note.scrollIntoView) note.scrollIntoView({ block: 'nearest' }); }
    function again(link) { return button('Try again', function () { read(link); }); }
    function failed(link, say, more) { card('This link was not read', [say], more ? [more] : []); }

    function fill(job, was, link, partly, ended) {
      var top = [['Job title', word(job.title, 200)], ['Company', word(job.company, 200)], ['Location', word(job.place, 300)], ['Pay', word(job.pay, 200)]];
      var head = (o.keepLink ? link + '\n\n' : '') + top.filter(function (t) { return t[1]; }).map(function (t) { return t[0] + ': ' + t[1]; }).join('\n');
      var whole = (head + '\n\n' + String(job.text).replace(/\r\n?/g, '\n').trim()).trim(), cut = whole.length > max;
      put(box, whole.slice(0, max).trim());
      [['title', top[0][1]], ['company', top[1][1]]].forEach(function (f) { if (o[f[0]] && f[1] && !typed[f[0]]) put(o[f[0]], f[1]); });
      filled = { text: box.value, was: was };
      box.scrollTop = 0;
      var dl = el('dl');
      top.forEach(function (t) { dl.append(el('dt', '', t[0]), el('dd', t[1] ? '' : 'lr__none', t[1] || 'Not found')); });
      card('Check what we read', [
        ended ? 'The end date on this posting has passed. Check that it is still open.' : '',
        cut ? 'The posting is very long, so we kept the first ' + max.toLocaleString('en-US') + ' characters.' : partly ? 'We may have missed some of it. Compare the text with the posting.' : 'The full text is in the box. Change anything that is off.'
      ], [button('Put the link back', function () { if (!filled) return; put(box, filled.was); clear(); box.focus(); })], dl);
    }

    async function read(link) {
      var where = whereTo(o), was = box.value;
      stop(); clear(); tried = link;
      var me = run = { ctl: new AbortController(), late: false };
      me.timer = setTimeout(function () { me.late = true; me.ctl.abort(); }, +o.time || TIME);
      busy();
      var a = null;
      try {
        if (!where) throw new Error('no address');
        var r = await fetch(where, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: link }), signal: me.ctl.signal, credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' });
        a = await r.json();
      } catch (e) { a = null; }
      if (run !== me) return;                                         // stopped, or something newer is in the box
      clearTimeout(me.timer); run = null;
      if (box.value !== was || box.disabled) return clear();
      var job = a && a.job && typeof a.job.text === 'string' && a.job.text.trim() ? a.job : null, say = a && word(a.say, 300);
      if (a && a.ok === true && job) return fill(job, was, link, a.read !== 'full', false);
      if (a && a.kind === 'closed' && job) return failed(link, say || 'This job may be closed.', button('Use its text anyway', function () { if (box.value === was) fill(job, was, link, a.read !== 'full', true); }));
      if (!a || !say) return failed(link, (me.late ? 'It took too long.' : 'We could not reach our reader.') + ' Your link is still in the box. You can also paste the posting\u2019s text.', again(link));
      failed(link, say, /^(slow|down|busy)$/.test(a.kind) ? again(link) : null);
    }

    function consider(force) {
      var link = linkIn(box.value);
      if (!link || box.disabled || box.readOnly || run || (!force && link === tried)) return;
      read(link);
    }
    box.addEventListener('input', function (e) {
      if (own) return;
      if (run) { stop(); clear(); }
      else if (note.firstChild && (!filled || !box.value.trim())) { clear(); }
      else if (filled && box.value !== filled.text) { var b = note.querySelector('.lr__acts'); if (b) b.remove(); }    // edited: going back would lose it
      if (!box.value.trim()) tried = '';
      if (/^insertFrom(Paste|Drop)/.test(e.inputType || '')) consider(true);
    });
    box.addEventListener('paste', function () { setTimeout(function () { if (!run && !filled) consider(false); }, 0); });       // browsers that do not name the kind of input
    box.addEventListener('change', function () { consider(false); });                                                      // a link typed by hand, once the person leaves the box
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && linkIn(box.value)) { e.preventDefault(); consider(true); } });
    ['title', 'company'].forEach(function (k) { if (o[k]) o[k].addEventListener('input', function () { if (!own) typed[k] = !!o[k].value.trim(); }); });
    return { read: function () { consider(true); }, stop: function () { stop(); clear(); } };
  }

  window.ATSLinkReader = { attach: attach, linkIn: linkIn };
  if (tag && tag.dataset.box) {
    var d = tag.dataset, find = function (s) { return s ? document.querySelector(s) : null; };
    var start = function () { attach(find(d.box), { after: d.after, title: find(d.title), company: find(d.company), keepLink: 'keepLink' in d, max: d.max, endpoint: d.endpoint }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})();
