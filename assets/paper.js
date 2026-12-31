/* paper.js (12-29): the resume on paper, one look everywhere.
   ATSPaper.pages(host, { pdf, text, label, first, small })  draws the PDF's own pages (first: only the first one; small: for a picture the size of a card), the same file the download button gives. No PDF, or a drawing that fails:
                                               a plain card with an Open PDF button, never a redrawn copy in another style.
   ATSPaper.wait(host, { text, file, say })    the person's own resume on paper with a light moving down it. Only CSS moves, so it keeps moving
                                               while the page is busy. .say(words) changes the one line of text; .stop() ends the movement.
   pdf.js is the copy the upload already uses, loaded only when a page is drawn. A page that takes no outside script (order.html) sets
   window.ATSPaperBase to the same version kept in this repo. */
(function (root) {
  var BASE = root.ATSPaperBase || 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', loading, number = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function reader() {
    if (root.pdfjsLib) return Promise.resolve(ready());
    loading = loading || new Promise(function (resolve, reject) {
      var s = el('script'); s.src = BASE + 'pdf.min.js';
      s.onload = function () { root.pdfjsLib ? resolve() : reject(new Error('no reader')); };
      s.onerror = function () { loading = null; s.remove(); reject(new Error('no reader')); };
      document.head.append(s);
    });
    return loading.then(ready);
  }
  function ready() {
    var o = root.pdfjsLib.GlobalWorkerOptions; if (!o.workerSrc) o.workerSrc = BASE + 'pdf.worker.min.js';
    return root.pdfjsLib;
  }
  function bytes(base64) { var b = atob(base64), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function limit(promise, ms) { return Promise.race([promise, new Promise(function (_, no) { setTimeout(function () { no(new Error('too slow')); }, ms); })]); }

  // every page of a PDF as a picture of itself, drawn sharp for this screen
  async function draw(data, width, most, small) {
    var lib = await limit(reader(), 20000), doc = await limit(lib.getDocument({ data: data, isEvalSupported: false }).promise, 20000), out = [];
    var sharp = Math.min(3, Math.max(small ? 1 : 2, root.devicePixelRatio || 1)), fine = small ? Math.max(1, Math.ceil(4 / sharp)) : 1;      // small: letters of a few pixels stay even when they are drawn four times as large and then made small once, with care;
    for (var n = 1; n <= Math.min(doc.numPages, most || 1e4); n++) {
      var page = await doc.getPage(n), one = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: width * sharp * fine / one.width }), c = el('canvas', 'paper__page');
      c.width = Math.round(view.width); c.height = Math.round(view.height); c.style.aspectRatio = one.width + ' / ' + one.height;
      await limit(page.render({ canvasContext: c.getContext('2d', { alpha: false }), viewport: view }).promise, 20000);
      if (fine > 1) { var s = el('canvas', 'paper__page'), pen; s.width = Math.round(width * sharp); s.height = Math.round(width * sharp * one.height / one.width); s.style.aspectRatio = c.style.aspectRatio; pen = s.getContext('2d', { alpha: false }); pen.imageSmoothingQuality = 'high'; pen.drawImage(c, 0, 0, s.width, s.height); c.width = c.height = 0; c = s; }
      out.push(c);
    }
    doc.destroy();
    return out;
  }

  function place(host, sheets, label, text) {
    var box = el('div', 'paper');
    sheets.forEach(function (c, i) {
      var name = label + (sheets.length > 1 ? ', page ' + (i + 1) + ' of ' + sheets.length : '');
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', name);
      var f = el('figure', 'paper__sheet'); f.append(c);
      if (sheets.length > 1) f.append(el('figcaption', 'paper__count', 'Page ' + (i + 1) + ' of ' + sheets.length));
      box.append(f);
    });
    if (text) { var t = el('div', 'paper__text', text); t.id = 'paper-text-' + (++number); box.append(t); }
    host.replaceChildren(box);
    host.dataset.paper = 'pages';
    host.dataset.pages = sheets.length;
  }

  async function pages(host, o) {
    var turn = host.__paperTurn = (host.__paperTurn || 0) + 1, label = o.label || 'Your resume';
    if (!host.firstElementChild) { var blank = el('div', 'paper paper--blank'); blank.append(el('div', 'paper__page')); host.append(blank); }
    for (var look = 0; look < 60 && !host.clientWidth; look++) await new Promise(function (r) { requestAnimationFrame(r); });   // drawn at its real size, once it is on screen
    var width = Math.min(816, Math.max(o.small ? 40 : 280, (host.querySelector('.paper__page') || host).clientWidth || host.clientWidth || 620));
    try {
      if (!o.pdf) throw new Error('no file');
      var data = bytes(o.pdf), sheets = await draw(data, width, o.first ? 1 : 0, o.small);
      if (host.__paperTurn !== turn) return { ok: true, pages: sheets.length };
      place(host, sheets, label, o.text);
      return { ok: true, pages: sheets.length };
    } catch (error) {
      if (host.__paperTurn !== turn) return { ok: false, pages: 0 };
      // no PDF: the finished words themselves, all of them, so the person can read what was made
      if (!o.pdf && String(o.text || '').trim()) {
        var read = el('div', 'paper paper--words'), edge = el('div', 'paper__frame'), page = own(o.text, true, /letter/i.test(label));
        page.removeAttribute('aria-hidden'); page.setAttribute('role', 'document'); page.setAttribute('aria-label', label);
        edge.append(page); read.append(edge); host.replaceChildren(read); host.dataset.paper = 'words'; return { ok: false, pages: 0, error: error };
      }
      var card = el('div', 'paper paper--none'), words = el('p', '', o.pdf ? 'The preview did not load. Your file is complete.' : 'There is no preview for this one.');
      card.append(words);
      if (o.pdf) {
        var open = el('a', 'paper__open', 'Open PDF');
        try { open.href = URL.createObjectURL(new Blob([bytes(o.pdf)], { type: 'application/pdf' })); } catch (_) { open.href = 'data:application/pdf;base64,' + o.pdf; }
        open.target = '_blank'; open.rel = 'noopener'; card.append(open);
      }
      if (o.text) card.append(el('div', 'paper__text', o.text));
      host.replaceChildren(card); host.dataset.paper = 'none';
      return { ok: false, pages: 0, error: error };
    }
  }

  // The person's own words on paper: name, headings, lines. For the wait, before a file exists, and whole when there is no PDF.
  function own(text, whole, letter) {
    var sheet = el('div', 'paper__page paper__own'), lines = String(text || '').split(/\r\n?|\n/), first = !letter, shown = 0;
    lines.forEach(function (raw) {
      var line = raw.replace(/\*\*/g, '').replace(/^#{1,6}\s+/, '').replace(/\s+/g, ' ').trim(); if (!line || shown > 90 && !whole) return;
      var bullet = /^(?:[-*–—•●▪◦‣]\s*)(\S.*)$/.exec(line), head = !bullet && !first && line.length < 46 && line === line.toUpperCase() && /[A-ZÀ-Þ]{3}/.test(line);
      sheet.append(el('p', first ? 'own-name' : head ? 'own-head' : bullet ? 'own-item' : '', bullet ? bullet[1] : line)); first = false; shown++;
    });
    if (!shown) for (var i = 0; i < 26; i++) { var b = el('p', 'own-bar' + (i % 8 === 0 ? ' own-bar--head' : '')); b.style.width = [38, 92, 86, 95, 78, 90, 84, 60][i % 8] + '%'; sheet.append(b); }
    sheet.setAttribute('aria-hidden', 'true');
    return sheet;
  }
  function wait(host, o) {
    var turn = host.__paperTurn = (host.__paperTurn || 0) + 1, box = el('div', 'paper paper--wait'), light = el('div', 'paper__light'), frame = el('div', 'paper__frame'), sheet = own(o.text);
    light.append(el('i'), el('i'), el('i')); light.setAttribute('aria-hidden', 'true');
    frame.append(sheet, light); box.append(frame); host.replaceChildren(box); host.dataset.paper = 'wait';
    // an uploaded PDF is shown as it is, as soon as it is drawn; the words stand there until then
    if (o.file && /\.pdf$/i.test(o.file.name || '')) o.file.arrayBuffer().then(function (b) { return draw(new Uint8Array(b), Math.min(816, sheet.clientWidth || 640)); }).then(function (c) {
      if (host.__paperTurn !== turn || !sheet.isConnected) return;
      c[0].setAttribute('aria-hidden', 'true'); sheet.replaceWith(c[0]); sheet = c[0];
    }).catch(function () {});
    return {
      say: function (words) { if (o.say && o.say.textContent !== words) o.say.textContent = words; },
      stop: function () { light.remove(); box.classList.remove('paper--wait'); }
    };
  }
  root.ATSPaper = { pages: pages, wait: wait };
})(window);
