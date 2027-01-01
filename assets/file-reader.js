/* file-reader.js (12-31): the ONE place that opens a resume file (PDF or Word) in the browser. Every page that takes a file goes through it.
   ATSReader.read(file)           -> Promise of { text, display }   text with its line breaks
   ATSReader.pdfLib()             -> Promise of pdf.js (paper.js draws pages with it)
   ATSReader.take(file)           keep the file's bytes and load its reader as soon as it is picked: a file that later moves, changes or goes back
                                  to a cloud folder can still be read
   ATSReader.check(file)          -> null, or the error for a file we cannot take (type, size)
   ATSReader.report(error, file, tool)   tells analytics which kind of failure and which kind of file. Never the name or the contents.
   Every failure is an Error with .file = one of the keys of WORDS, and .title and .line from there. fail.js shows those words with a
   "Paste text instead" button. A new kind of failure = a new key in WORDS; tests/file-reader.test.mjs walks the whole list.
   The readers come from this site. If that copy does not load or does not start: the outside copy (same version, checked by its hash), then
   this site once more. Nothing that failed is remembered, so the next press starts clean. */
(function (root) {
  if (root.ATSReader) return;
  var MAX = 5 * 1024 * 1024, WAIT = 15000, STALL = 12000;
  var WORDS = {
    type:   ['We need a PDF or a Word .docx.', 'Save your resume as one of those, or paste the text.'],
    doc:    ['That is an old Word file (.doc).', 'Save it as .docx or PDF, or paste the text.'],
    size:   ['That file is over 5 MB.', 'Choose a smaller one, or paste the text.'],
    empty:  ['That file is empty.', 'Choose another copy, or paste the text.'],
    gone:   ['Your device would not open that file.', 'If it is in a cloud folder, download it first. Or paste the text.'],
    locked: ['That file has a password.', 'Save a copy without it, or paste the text.'],
    oldword: ['That Word file is locked or in the old format.', 'Save it as a .docx without a password, or paste the text.'],
    broken: ['That file would not open.', 'It may be damaged. Save it again as a PDF, or paste the text.'],
    scan:   ['We found no text in that file.', 'It may be a scan or a picture. Paste the text, or try a Word file.'],
    jumbled: ['The letters in that file came out mixed up.', 'Some design tools do that. Paste the text, or try a Word file.'],
    reader: ['The file reader did not load.', 'Check your connection, or paste the text.']
  };
  var LIBS = {
    pdf: { name: 'pdfjsLib', own: '/assets/vendor/pdfjs-3.11.174/', out: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', file: 'pdf.min.js',
      hash: 'sha384-/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e' },
    word: { name: 'mammoth', own: '/assets/vendor/mammoth-1.8.0/', out: 'https://unpkg.com/mammoth@1.8.0/', file: 'mammoth.browser.min.js',
      hash: 'sha384-/cXAMbzovUIKbBERjPmR3SnPTh8siWr5lsvFYj1Uq4XP0yaJUZJmsh0YXyGv5P0y' }
  };

  function error(key, extra) {
    var w = WORDS[key] || WORDS.broken;
    return Object.assign(new Error(w[0] + ' ' + w[1]), { name: 'FileError', file: WORDS[key] ? key : 'broken', title: w[0], line: w[1] }, extra);
  }
  function known(e) { return e && e.file && WORDS[e.file] ? e : error('broken'); }
  function kind(file) { var m = /\.(pdf|docx|doc)$/i.exec((file && file.name) || ''); return m ? m[1].toLowerCase() : 'other'; }
  function check(file) {
    var k = kind(file);
    if (k === 'doc') return error('doc');
    if (k === 'other') return error('type');
    if (file.size > MAX) return error('size');
    return null;
  }

  // ---- the readers
  var loading = {};
  function script(lib, base) {
    return new Promise(function (resolve) {
      var s = document.createElement('script'), timer = setTimeout(done, WAIT);
      function done() { clearTimeout(timer); if (root[lib.name]) { if (lib.name === 'pdfjsLib') root.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js'; } else s.remove(); resolve(!!root[lib.name]); }
      if (base === lib.out) { s.crossOrigin = 'anonymous'; s.integrity = lib.hash; }
      s.onload = s.onerror = done;
      s.src = base + lib.file;
      document.head.appendChild(s);
    });
  }
  function bases(lib) { return lib.name === 'pdfjsLib' && root.ATSPaperBase ? [root.ATSPaperBase, root.ATSPaperBase] : [lib.own, lib.out, lib.own]; }   // order.html takes no outside script
  // from: which copy to start with (a copy that loaded but would not start is skipped)
  function load(which, from) {
    var lib = LIBS[which], list = bases(lib);
    if (root[lib.name] && !from) return Promise.resolve(root[lib.name]);
    if (loading[which]) return loading[which];
    if (from) root[lib.name] = undefined;
    function next(i) {
      if (i >= list.length) throw error('reader');
      return script(lib, list[i]).then(function (ok) { return ok ? root[lib.name] : next(i + 1); });
    }
    loading[which] = Promise.resolve(from || 0).then(next);
    var clear = function () { loading[which] = null; };
    loading[which].then(clear, clear);
    return loading[which];
  }

  // ---- the bytes: read once, kept while the file is, and handed out as a copy because pdf.js uses up what it gets
  var kept = new WeakMap();
  function bytes(file) {
    if (!kept.has(file)) {
      var p = new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () { resolve(r.result); };
        r.onerror = function () { reject(error('gone')); };
        r.readAsArrayBuffer(file);
      });
      kept.set(file, p);
      p.catch(function () { kept.delete(file); });
    }
    return kept.get(file).then(function (b) { if (!b.byteLength) throw error('empty'); return b.slice(0); });
  }
  function take(file) {
    if (!file || check(file)) return;
    bytes(file).catch(function () {});
    load(kind(file) === 'pdf' ? 'pdf' : 'word').catch(function () {});
  }

  // ---- text
  // pdf.js gives pieces with positions: put them back together as lines. The tailor engine cannot read a resume that is one flat line.
  function pageText(items) {
    var lines = [], line = '', prior = null;
    (items || []).forEach(function (item) {
      if (!('str' in item) || !item.str.trim() && !item.hasEOL) return;
      var height = Math.abs(item.height) || 10, x = item.transform[4], y = item.transform[5];
      if (prior && Math.abs(y - prior.y) > Math.min(2.5, height * 0.22)) { lines.push(line.trim()); line = ''; }
      if (line && prior && x - prior.end > height * 0.08 && !/\s$/.test(line) && !/^\s/.test(item.str)) line += ' ';
      line += item.str;
      prior = { y: y, end: x + item.width };
      if (item.hasEOL) { if (line.trim()) lines.push(line.trim()); line = ''; prior = null; }      // an empty end of a line after a line is not an empty line
    });
    if (line.trim()) lines.push(line.trim());
    return lines.join('\n').trim();
  }
  /** A link that stands only behind a word or a picture ("LinkedIn") is not in the text of a file: the words alone would lose it. Their own profile, GitHub and site are put where the word stands, else behind the line with the email. */
  function withLinks(text, urls) {
    var lines = text.split('\n'), top = Math.min(lines.length, 12);
    [[/^https?:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[^\s?#]+/i, /linked ?in(?!\.com)/i], [/^https?:\/\/(www\.)?github\.com\/[\w-]+\/?$/i, /git ?hub(?!\.com)/i], [/^https?:\/\/(?!([\w-]+\.)*(linkedin|github|google|facebook|instagram|twitter|x|youtube|credly)\.com)[^\s]+$/i, /\b(portfolio|personal (web)?site|website)\b/i, true]].forEach(function (k) {
      var u = (urls || []).filter(function (x) { return k[0].test(x); })[0], m, i; if (!u) return; var bare = k[0].exec(u)[0].replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); if (text.toLowerCase().indexOf(bare.toLowerCase()) >= 0) return;
      for (i = 0; i < top; i++) if ((m = k[1].exec(lines[i])) && lines[i].length < 200) { lines[i] = lines[i].slice(0, m.index) + bare + lines[i].slice(m.index + m[0].length); return; }
      if (k[2]) return; for (i = 0; i < top; i++) if (/\S@\S+\.\w/.test(lines[i])) { lines[i] += ' | ' + bare; return; }
    }); return lines.join('\n');
  }
  var CONTROL = /[\x00-\x08\x0B\x0C\x0E-\x1F]/g;
  // Design tools can place every letter on its own ("B P - C E O"), which nothing can use. What is NOT that, and used to be refused (12-31):
  // a name or headings with spaced letters (J O H N  D O E) over a normal page, tabs and empty lines in a Word file, a few bullets that come
  // out as control characters.
  function jumbled(text) {
    if (!text) return true;
    if ((text.match(CONTROL) || []).length > Math.max(4, text.length * 0.05)) return true;
    var body = text.split('\n').filter(function (l) { return !/^\s*(?:[^\s]\s+){2,}[^\s]\s*$/.test(l); }).join(' ');
    var words = body.split(/\s+/).filter(Boolean), single = 0, run = 0, most = 0, letters = 0;
    if (body.replace(/\s/g, '').length < text.replace(/\s/g, '').length * 0.5) return true;   // mostly single letters
    if (words.length < 20) return false;
    words.forEach(function (w) { letters += w.length; if (/^[A-Za-z]$/.test(w)) { single++; most = Math.max(most, ++run); } else run = 0; });
    return single / words.length > 0.25 || letters / words.length < 2.8 || most >= 12;
  }
  function finish(text, flat) {
    var display = text.replace(CONTROL, '').trim();
    if (display.length <= 50) throw error('scan', { resumeText: display });
    if (jumbled(text)) throw error('jumbled');   // the mixed-up text stays here: a box with a paid order behind it must never be filled with it
    return { text: display.indexOf('\n') > -1 || !flat ? display : flat.replace(CONTROL, '').trim(), display: display };
  }

  function starts(b, codes) { var u = new Uint8Array(b, 0, Math.min(b.byteLength, codes.length)); return codes.every(function (c, i) { return u[i] === c; }); }

  function pdfError(e) {
    var name = e && e.name, m = String(e && e.message || e || '');
    if (e && e.file) return e;
    if (name === 'PasswordException') return error('locked');
    if (/worker/i.test(m)) return error('reader');
    return error('broken');
  }
  // a worker that never answers counts as one that did not start
  function answered(promise) {
    var timer;
    return Promise.race([promise, new Promise(function (_, reject) { timer = setTimeout(function () { reject(error('reader', { stalled: true })); }, STALL); })])
      .finally(function () { clearTimeout(timer); });
  }
  async function readPdf(file) {
    var stalled = false;
    for (var go = 0; ; go++) {
      var lib = await load('pdf', go), task = null;
      try {
        task = lib.getDocument({ data: new Uint8Array(await bytes(file)), isEvalSupported: false });
        var pdf = await answered(task.promise), pages = [], flat = [], urls = [];
        for (var n = 1; n <= pdf.numPages; n++) {
          var items = [];
          try { var page = await pdf.getPage(n); items = (await page.getTextContent()).items; if (n < 3) try { (await page.getAnnotations()).forEach(function (a) { var u = a.url || a.unsafeUrl; if (u) urls.push(String(u)); }); } catch (_) {} } catch (e) { if (pdf.numPages === 1) throw e; }   // one bad page does not lose the others
          pages.push(pageText(items));
          flat.push(items.map(function (i) { return i.str || ''; }).join(' '));
        }
        return finish(withLinks(pages.join('\n\n').trim(), urls), flat.join('\n\n'));
      } catch (e) {
        var is = pdfError(e);
        // the worker did not start: a fresh reader from the next copy. pdf.js itself remembers that failure for as long as the page is open.
        // A silent one is replaced once: a second silence is an answer, about 24 seconds in all.
        if (is.file !== 'reader' || go + 1 >= bases(LIBS.pdf).length || is.stalled && stalled) { if (is.file === 'reader') root.pdfjsLib = undefined; throw is; }
        stalled = stalled || !!is.stalled;
      } finally { if (task) task.destroy().catch(function () {}); }
    }
  }
  async function readWord(file) {
    var b = await bytes(file);
    if (starts(b, [0xD0, 0xCF, 0x11, 0xE0])) throw error('oldword');
    var lib = await load('word'), got;
    try { got = await lib.extractRawText({ arrayBuffer: b }); } catch (e) { throw error('broken'); }
    var urls = []; try { var html = (await lib.convertToHtml({ arrayBuffer: b }, { ignoreEmptyParagraphs: true })).value || ''; html.replace(/<a [^>]*href="([^"]+)"/g, function (_, u) { urls.push(u.replace(/&amp;/g, '&')); }); } catch (_) {}
    return finish(withLinks((got.value || '').trim(), urls));
  }
  async function read(file) {
    var no = check(file);
    if (no) throw no;
    var timer, slow = new Promise(function (_, reject) { timer = setTimeout(function () { reject(error('reader')); }, 60000); });   // a reader that hangs must not hold the page
    try { return await Promise.race([kind(file) === 'pdf' ? readPdf(file) : readWord(file), slow]); } catch (e) { throw known(e); } finally { clearTimeout(timer); }
  }

  var told = new WeakMap();
  function report(e, file, tool) {
    try {
      var reason = known(e).file, was = file && told.get(file);
      if (was === reason) return;
      if (file) told.set(file, reason);
      var say = root.track || root.ATSAnalytics && root.ATSAnalytics.track || function (n, p) { if (root.gtag) root.gtag('event', n, p); };
      say('file_read_failed', { reason: reason, file_type: kind(file), tool: tool });
    } catch (_) {}
  }

  root.ATSReader = { read: read, take: take, check: check, bytes: bytes, pdfLib: function () { return load('pdf'); }, report: report, error: error, known: known, jumbled: jumbled, pageText: pageText, WORDS: WORDS };
})(window);
