/* demo_own_file.js (12-31): only for scripts/demo_all.mjs, never on the site. Holds the original file of the person's own resume in the memory of the demo, so View
   (assets/own-resume.js) shows their own layout: a PDF as it is, Word drawn page by page. What the real site would need: docs/demo-1231/original-file.md */
(function () {
  'use strict';
  var HOME = '/scripts/demo_vendor/', loading = {};
  function at(row) { return '/demo-file?id=' + encodeURIComponent(row.id) + '&at=' + encodeURIComponent(row.added_at); }
  function script(name) { return loading[name] = loading[name] || new Promise(function (ok, no) { var s = document.createElement('script'); s.src = HOME + name; s.onload = ok; s.onerror = function () { loading[name] = null; s.remove(); no(new Error(name)); }; document.head.append(s); }); }
  async function put(row, file) { var r = await fetch(at(row), { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: await window.ATSReader.bytes(file) }); if (!r.ok || !(await r.json()).ok) throw new Error('not kept'); }

  function base64(u) { var s = ''; for (var i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); }
  // a font this device does not have: the nearest kind, never the browser's own default
  function fonts(css) { return css.replace(/(font-family|--docx-[\w-]+-font)\s*:\s*([^;}]+)/g, function (all, k, v) { return /serif\b/.test(v) ? all : k + ': ' + v.trim() + (/times|georgia|garamond|cambria|book|palatino|roman/i.test(v) ? ', Georgia, serif' : ', Carlito, Arial, Helvetica, sans-serif'); }); }
  // Word's bullets are letters of Symbol and Wingdings, which phones and many computers do not have
  var SIGNS = { '\uf0b7': '\u2022', '\uf0a7': '\u25aa', '\uf06f': '\u25cb', '\uf0d8': '\u27a2', '\uf0fc': '\u2713', '\uf076': '\u2756', '\uf0e0': '\u2192', '\uf02d': '\u2013', '\uf0be': '\u2013', '\uf028': '\u260e', '\uf02a': '\u2709' };
  function signs(t) { return t.replace(/[\uf000-\uf0ff]/g, function (c) { return SIGNS[c] || '\u2022'; }); }
  async function word(host, blob) {
    await script('jszip.min.js'); await script('docx-preview.min.js');
    var out = document.createElement('div'), css = document.createElement('div'), all = document.createElement('div');
    await window.docx.renderAsync(blob, out, css, { inWrapper: false, renderAltChunks: false, renderComments: false, useBase64URL: true });
    if (!out.querySelector('section') || !out.textContent.trim()) return false;
    [].forEach.call(css.querySelectorAll('style'), function (s) { s.textContent = signs(fonts(s.textContent)).replace(/font-family: (Symbol|Wingdings)[^;]*;/g, 'font-family: Arial, sans-serif;');
      // the space between a bullet and its words is a tab, which has no width in a page: as wide as the hanging indent
      var hang = '', rule = /p\.(docx-num-[\w-]+) \{[^}]*?text-indent: -([\d.]+)pt/g, m; while ((m = rule.exec(s.textContent))) hang += 'p.' + m[1] + ':before{display:inline-block;min-width:' + m[2] + 'pt;text-indent:0}'; s.textContent += hang;
      // what a file says about plain paragraphs and plain tables stands under a name that those do not carry
      (s.textContent.match(/\.docx (p|table), \1\.[\w-]+/g) || []).forEach(function (x) { var tag = /docx (\w+)/.exec(x)[1], name = x.split(tag + '.')[1]; [].forEach.call(out.querySelectorAll(tag + ':not([class*="docx_"])'), function (e) { e.classList.add(name); }); });
    });
    var walk = document.createTreeWalker(out, 4), t; while ((t = walk.nextNode())) if (/[\uf000-\uf0ff]/.test(t.data)) t.data = signs(t.data);
    [].forEach.call(out.querySelectorAll('[style*="font-family"]'), function (e) { e.setAttribute('style', fonts(e.getAttribute('style'))); });
    [].forEach.call(out.querySelectorAll('a[href]'), function (a) { if (/^(https?:|mailto:|tel:)/i.test(a.getAttribute('href'))) { a.target = '_blank'; a.rel = 'noopener'; } else a.removeAttribute('href'); });
    // its own styles stay in there and ours stay out
    var box = all.attachShadow({ mode: 'open' }), own = document.createElement('style');
    own.textContent = ':host{display:block}section{margin:0 auto 14px;background:#fff;color:#000;box-shadow:0 0 0 1px #dfe5ef,0 16px 34px -22px rgba(11,31,58,.45)}section:last-child{margin-bottom:0}'; box.append(css, own, out); host.replaceChildren(all);
    var wide = Math.max.apply(null, [].map.call(out.querySelectorAll('section'), function (s) { return s.offsetWidth; }));
    function fit() { if (host.clientWidth && wide) out.style.zoom = Math.min(1, host.clientWidth / (wide + 2)); }
    fit(); new ResizeObserver(fit).observe(host); return true;
  }
  async function show(host, row, text) {
    var r = await fetch(at(row)); if (!r.ok) return false; var b = await r.arrayBuffer(), u = new Uint8Array(b); if (!u.length) return false;
    if (u[0] === 0x50 && u[1] === 0x4B) return word(host, new Blob([b]));
    return (await window.ATSPaper.pages(host, { pdf: base64(u), text: text, label: row.name })).ok;
  }
  window.ATSOwnFile = { put: put, show: show };
  // somebody trying the demo has no resume at hand, and on a phone no file at all: one press gives the made-up person's own
  function sample(d) {
    var file = d.querySelector('input[type=file]'), acts = d.querySelector('.own-acts'); if (!file || !acts || d.querySelector('.demo-cv')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'demo-cv'; b.textContent = 'Demo: use Jordan\u2019s resume';
    b.style.cssText = 'display:block;margin:12px auto 0;min-height:44px;padding:8px 16px;border:1px dashed #6B5A93;border-radius:10px;background:#F6F2FF;color:#43345F;font:inherit;font-weight:600;cursor:pointer';
    b.onclick = async function () {
      b.disabled = true;
      try { var r = await fetch('/demo-resume'); if (!r.ok) throw new Error('no file'); var t = new DataTransfer(); t.items.add(new File([await r.blob()], 'Jordan Sample resume.pdf', { type: 'application/pdf' })); file.files = t.files; file.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) { b.textContent = 'That did not work. Press again'; }
      b.disabled = false;
    };
    acts.after(b);
  }
  new MutationObserver(function () { [].forEach.call(document.querySelectorAll('dialog.own-box[open]'), sample); }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
})();
