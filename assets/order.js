/* order.js: the private order page (order.html). The link in the order email opens it as /order.html#t=TOKEN.
   The first script in the page takes the token out of the address bar and keeps it in this tab (ATSOrderLink). Here it goes into the body of
   one POST and nowhere else: no link, no address, no log. Everything the server says is text: it is set with textContent, never as HTML.
   One answer has the order, the resume and the letter. A file that is missing gets its own Try again; its words are shown meanwhile. */
(function (root) {
  // its own address, not the site's: that workflow keeps no run data at all, so the link's token is never saved anywhere
  var ASK = 'https://n8n.stromation.com/webhook/atshack-order';
  var MAIL = 'contact@atshack.com', LIMIT = 45000, SLOW = 12000, LETTER_EVERY = 10000, LETTER_FOR = 120000;
  var MIME = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
  var $ = function (id) { return document.getElementById(id); };
  var grid = $('orderGrid'), failed = $('orderFail'), title = $('orderTitle'), status = $('orderStatus');
  var link = root.ATSOrderLink, now = -1, turn = 0, data = null, state = '', timers = [], calls = [], urls = [], wait = null, asked = false;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function words(v, max) { var t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; max = max || 90; return t.length > max ? t.slice(0, max - 1).trim() + '…' : t; }
  function say(line) { if (status.textContent !== line) status.textContent = line; }
  function mail() { var a = el('a', '', MAIL); a.href = 'mailto:' + MAIL; return a; }
  function later(ms, run) { var mine = turn; timers.push(setTimeout(function () { if (mine === turn) run(); }, ms)); }
  function day(v) {
    var d = typeof v !== 'string' ? null : /^\d{4}-\d{2}-\d{2}$/.test(v) ? root.ATSDate.parse(v) : new Date(v);
    return d && !isNaN(d) ? d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : '';
  }
  function span(seconds) { return seconds < 90 ? seconds + ' second' + (seconds === 1 ? '' : 's') : Math.ceil(seconds / 60) + ' minutes'; }

  // ---- the one request. Resolves to { data } or { code, after }; the HTTP status is never looked at.
  // daily totals only: the call carries one word, never the link, and nothing waits for it
  function tally(what) { try { fetch(ASK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'order_count', what: what }), keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(function () {}); } catch (_) {} }
  function ask(ms, first) {
    var stop = new AbortController(), over = setTimeout(function () { stop.abort(); }, ms || LIMIT);
    calls.push(stop);
    return fetch(ASK, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'order_page', token: link.token(now), again: !first }),
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', signal: stop.signal
    }).then(function (r) { return r.json(); }).then(function (a) {
      if (a && a.ok === true && a.order && typeof a.order === 'object' && a.resume && typeof a.resume === 'object') return { data: a };
      var after = a && Number(a.retry_after);
      return { code: String((a && a.error_code) || ''), after: after > 0 ? Math.min(86400, Math.ceil(after)) : 30 };
    }).catch(function () { return { code: '' }; }).then(function (a) { clearTimeout(over); return a; });
  }

  // ---- files
  // a file is a download only when it really is one: whole base64 that starts like a PDF or a Word file
  function file(part, kind) {
    var v = part && part[kind + '_base64'];
    if (typeof v !== 'string' || !v) return null;
    try {
      var b = atob(v), u = new Uint8Array(b.length);
      for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return b.slice(0, 4) === (kind === 'pdf' ? '%PDF' : 'PK\x03\x04') ? u : null;
    } catch (_) { return null; }
  }
  var KIND = { pdf: 'PDF', docx: 'Word' };
  function files(host, part, group) {
    var names = root.ATSFileNames.forOrder({ file_names: data.file_names, resume_text: textOf(data.resume) }), whose = group === 'resume' ? 'resume' : 'cover letter';
    var row = host.querySelector('.order__row'), note = host.querySelector('.order__note'), missing = [];
    row.replaceChildren.apply(row, ['pdf', 'docx'].map(function (kind) {
      var bytes = file(part, kind), b;
      if (bytes) {
        b = el('a', 'tp-button' + (group === 'resume' && kind === 'pdf' ? ' order__main' : ''), 'Download ' + KIND[kind]);
        b.href = URL.createObjectURL(new Blob([bytes], { type: MIME[kind] })); urls.push(b.href); b.download = names[group][kind];
        b.addEventListener('click', function () { tally('download'); });
      } else {
        missing.push(KIND[kind]);
        b = el('button', 'tp-button order__again', 'Try ' + KIND[kind] + ' again'); b.type = 'button';
        b.onclick = function () { again(host, group, kind, b); };
      }
      b.dataset.file = kind; b.append(el('span', 'sr', ' (' + whose + ')'));
      return b;
    }));
    note.hidden = !missing.length;
    note.textContent = !missing.length ? '' : (missing.length > 1 ? 'The files did not load.' : 'The ' + missing[0] + ' file did not load.') + ' You can read all the words on this page.';
  }
  function textOf(part) { return part && typeof part.text === 'string' ? part.text : ''; }
  function again(host, group, kind, b) {
    var mine = turn, note = host.querySelector('.order__note');
    b.disabled = true; b.firstChild.data = 'Getting ' + KIND[kind] + '…';
    ask().then(function (a) {
      if (mine !== turn) return;
      if (a.data) {
        var part = a.data[group === 'resume' ? 'resume' : 'letter'];
        if (part) { data[group === 'resume' ? 'resume' : 'letter'] = part; data.file_names = a.data.file_names; files(host, part, group); }
        else b.disabled = false;
        if (part && file(part, 'pdf') && (group === 'resume' ? $('orderPaper') : $('letterPaper')).dataset.paper !== 'pages') sheet(group);
        var next = host.querySelector('[data-file=' + kind + ']');
        if (next.tagName === 'A') { if (document.activeElement === document.body) next.focus({ preventScroll: true }); return; }
        b = next; b.disabled = false;
        b.firstChild.data = 'Try ' + KIND[kind] + ' again'; b.focus({ preventScroll: true });
        note.hidden = false; note.replaceChildren('The ' + KIND[kind] + ' file is still not here. Try again in a minute, or write to ', mail(), '.');
        return;
      }
      b.firstChild.data = 'Try ' + KIND[kind] + ' again'; note.hidden = false;
      if (a.code === 'rate_limited') {
        note.textContent = 'That was a lot of tries. You can try again in ' + span(a.after) + '.';
        return later(a.after * 1000, function () { b.disabled = false; note.textContent = 'You can try the ' + KIND[kind] + ' file again now.'; });
      }
      b.disabled = false; b.focus({ preventScroll: true });
      if (a.code === 'expired' || a.code === 'not_found') note.replaceChildren('This link has expired. Write to ', mail(), ' for this file.');
      else note.replaceChildren('We couldn’t get the ' + KIND[kind] + ' file. Try again, or write to ', mail(), '.');
    });
  }

  // ---- the papers
  function plain(host, text, line) {
    var box = el('div', 'order__words'), first = true;
    text.split(/\r\n?|\n/).forEach(function (raw) {
      var t = raw.replace(/\*\*/g, '').replace(/^#{1,6}\s+/, '').trim(), item = /^[-*•●▪◦‣]\s*(\S.*)$/.exec(t);
      if (!t) { if (!first) box.append(el('p', 'w-gap')); return; }
      var head = !item && !first && t.length < 46 && t === t.toUpperCase() && /[A-ZÀ-Þ]{3}/.test(t);
      box.append(el('p', first && host.id === 'orderPaper' && t.length < 60 ? 'w-name' : head ? 'w-head' : item ? 'w-item' : '', item ? item[1] : t)); first = false;
    });
    if (first) box.append(el('p', '', 'There is nothing to show here yet.'));
    host.replaceChildren(el('p', 'order__say', line), box); host.dataset.paper = 'words';
  }
  function sheet(group) {
    var resume = group === 'resume', host = $(resume ? 'orderPaper' : 'letterPaper'), part = resume ? data.resume : data.letter, mine = turn;
    var pdf = file(part, 'pdf') ? part.pdf_base64 : null;
    if (!pdf) { host.__paperTurn = (host.__paperTurn || 0) + 1; return plain(host, textOf(part), 'These are the words of your ' + (resume ? 'resume' : 'cover letter') + '.'); }
    root.ATSPaper.pages(host, { pdf: pdf, text: textOf(part), label: resume ? 'Your resume' : 'Your cover letter' }).then(function (shown) {
      if (mine === turn && !shown.ok && host.dataset.paper === 'none') plain(host, textOf(part), 'The preview did not load, so here are the words. The PDF itself is complete.');
    });
  }

  // ---- the letter: none, ready, on its way, or not made
  function letter() {
    var host = $('orderLetter'), kind = data.letter_status, part = data.letter && typeof data.letter === 'object' ? data.letter : null;
    if (kind === 'ready' && !part) kind = 'failed';
    if (kind !== 'ready' && kind !== 'pending' && kind !== 'failed') kind = 'none';
    host.hidden = kind === 'none'; host.dataset.letter = kind; $('letterStage').hidden = kind !== 'ready';
    if (kind === 'none') return;
    if (kind === 'ready') { host.querySelector('.order__row').hidden = false; files(host, part, 'cover_letter'); sheet('letter'); }
    if (kind === 'pending') pending(host, Date.now());
    if (kind === 'failed') tell(host, ['We couldn’t finish your cover letter. Write to ', mail(), ' with your order number and we’ll fix it.']);
  }
  function tell(host, parts) {
    var note = host.querySelector('.order__note');
    host.querySelector('.order__row').hidden = true; note.hidden = false; note.replaceChildren.apply(note, parts);
  }
  function pending(host, from) {
    var row = host.querySelector('.order__row'), note = host.querySelector('.order__note');
    row.hidden = false; row.replaceChildren(soon('Download PDF'), soon('Download Word'));
    note.hidden = false; note.textContent = 'Still being written. It will show up here by itself.';
    function next(ms) {
      var left = from + LETTER_FOR - Date.now();
      if (left <= 0) return late();
      later(Math.min(ms, left), function () {
        left = from + LETTER_FOR - Date.now();
        if (left <= 0) return late();
        var mine = turn, began = Date.now();
        ask(Math.min(LIMIT, left)).then(function (a) {
          if (mine !== turn) return;
          if (a.data && a.data.letter_status !== 'pending') { data.letter = a.data.letter; data.letter_status = a.data.letter_status; data.file_names = a.data.file_names; return letter(); }
          if (a.code === 'expired' || a.code === 'not_found') return late();
          next(a.code === 'rate_limited' ? Math.max(LETTER_EVERY, a.after * 1000) : Math.max(0, LETTER_EVERY - (Date.now() - began)));
        });
      });
    }
    function late() {
      var b = el('button', 'tp-button', 'Check again'); b.type = 'button';
      b.onclick = function () { pending(host, Date.now()); title.focus({ preventScroll: true }); };
      tell(host, ['Your cover letter is not ready yet. Check again in a few minutes, or write to ', mail(), '.', b]);
    }
    next(LETTER_EVERY);
  }
  function soon(label) { var s = el('span', 'tp-button is-soon', label); s.setAttribute('aria-hidden', 'true'); return s; }

  // ---- the whole page
  function facts() {
    var o = data.order, list = $('orderFacts'), job = words(o.job_title), company = words(o.company), made = day(o.date), changed = o.updated_at ? day(o.updated_at) : '', until = day(o.expires_at), number = words(o.number, 40);
    function add(name, value, small) { if (!value) return; var d = el('div'), v = el('dd', '', value); if (small) v.append(el('small', '', small)); d.append(el('dt', '', name), v); list.append(d); }
    list.replaceChildren();
    add('Made for', job || company || (o.kind === 'cleanup' ? 'Any job' : 'Your job posting'), job && company ? company : '');
    add('Date', made || (changed && 'Updated ' + changed), made && changed ? 'Updated ' + changed : '');
    add('Order', number);
    add('Link works until', until);
    list.hidden = !list.childElementCount;
    var line = 'Tailored for ' + (job || company) + (job && company ? ' at ' + company : '');
    say(o.kind === 'cleanup' ? 'Cleaned up and ready to send.' : job || company ? line + (/[.…!?]$/.test(line) ? '' : '.') : 'Tailored to your job posting.');
  }
  function fresh(id) { var copy = $(id).cloneNode(true); copy.classList.add('is-new'); $(id).replaceWith(copy); }
  function show(answer) {
    data = answer; state = 'ready';
    var at = $('orderStage').getBoundingClientRect().top;
    wait = null;     // the light keeps moving until the page itself is drawn in its place
    title.textContent = 'Your resume is ready';
    facts();
    files($('orderResume'), data.resume, 'resume'); letter();
    grid.removeAttribute('aria-busy');
    // the letter's buttons come above the facts, and on a phone above the sheet: those fade in at their place instead of sliding down
    if (!$('orderLetter').hidden) fresh('orderAbout');
    if (Math.abs($('orderStage').getBoundingClientRect().top - at) > 1) { fresh('orderStage'); if (data.letter_status === 'ready' && data.letter) sheet('letter'); }
    sheet('resume');
    if (root.ATSOrderView) root.ATSOrderView.start({ token: function () { return link.token(now); }, updated: updated, wanted: flag('see') });
  }
  // "Update my files" (order-view.js) brings the redrawn resume: page, PDF and Word change together
  function updated(a) {
    data.resume = a.resume; data.file_names = a.file_names; data.order.updated_at = a.updated_at;
    facts(); files($('orderResume'), data.resume, 'resume'); sheet('resume');
  }
  // left by the finished result this page was opened from: open on the changes; the order was made a moment ago
  function flag(name) { try { var k = 'atshack:order:' + name, v = sessionStorage.getItem(k); if (name === 'see') sessionStorage.removeItem(k); return v; } catch (_) { return null; } }
  function stop(info, acts, tips) {
    state = 'failed'; grid.hidden = true; failed.hidden = false; $('orderTips').hidden = false;
    info.ref = root.ATSFail.read('').ref;
    root.ATSFail.show($('orderFailBox'), info, acts, { focus: !!asked });
    $('orderTips').querySelector('ul').replaceChildren.apply($('orderTips').querySelector('ul'), tips.map(function (t) { var li = el('li'); li.append.apply(li, t); return li; }));
  }
  var EMAIL = ['Use the button in your newest order email.'], WRITE = function () { return ['Write to ', mail(), '. Your order number or the email you ordered with helps us find it.']; };
  function problem(a) {
    // the page of an order made a moment ago is stored right after its files were shown
    if (a.code === 'not_found' && link.token(now) && Date.now() - Number(flag('new')) < 180000) { say('Your order was just finished. Its page opens in a few seconds.'); return later(5000, load); }
    if (a.code === 'not_found') return stop({ cause: 'unknown', title: 'We couldn’t find this order.', line: 'The link may be cut off or out of date. Open it again from your order email.' }, {}, [EMAIL, ['If you copied the link, copy all of it.'], WRITE()]);
    if (a.code === 'expired') return stop({ cause: 'unknown', title: 'This link has expired.', line: 'Email us and we’ll help you get your files.' }, {}, [['Look for the PDF and Word files in your order email.'], WRITE()]);
    if (a.code === 'none') return stop({ cause: 'unknown', title: 'Open this page from your email.', line: 'Your order email has a “Download your files” button. It opens your resume here, with no sign-in.' }, {}, [['Search your inbox for ATSHack.'], ['Look in the spam folder too.'], WRITE()]);
    if (a.code === 'rate_limited') {
      state = 'waiting';
      say('Lots of visits just now. Your files will load in ' + span(a.after) + '.');
      return later(a.after * 1000, function () { load(); });
    }
    var off = root.navigator && navigator.onLine === false;
    stop({ cause: off ? 'offline' : 'down', act: 'retry', title: off ? 'You’re offline.' : 'We couldn’t load your files.', line: off ? 'Connect to the internet and try again.' : 'This is a problem on our side or with the connection. Try again in a minute.' },
      { retry: function () { asked = true; begin(); } }, [['Keep this page open. Your link still works after a refresh.'], WRITE()]);
  }
  // ---- 9 more for $4, asked beside the files. Those two calls go to the shop, which keeps a record of a failed call, so they carry only the
  // sha256 of the link's token: it finds the order and can't open it. No answer in time = no offer, never an error.
  function shop(body, ms) {
    var stop = new AbortController(), over = setTimeout(function () { stop.abort(); }, ms); calls.push(stop);
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(link.token(now))).then(function (sum) {
      body.deal_order = Array.from(new Uint8Array(sum), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      return fetch('https://n8n.stromation.com/webhook/resume-tailor', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    }).then(function (r) { return r.json(); }).finally(function () { clearTimeout(over); });
  }
  function offer() { return Promise.resolve().then(function () { return shop({ mode: 'pack_status' }, 15000); }).then(function (a) { return a && a.deal || null; }).catch(function () { return null; }); }
  function buy() {
    tally('offer_pressed');
    return shop({ mode: 'buy_pack' }, LIMIT).catch(function () { throw new Error(''); }).then(function (a) {
      if (a && a.payment_url) { location.assign(a.payment_url); return new Promise(function () {}); }   // the button stays off until the page leaves
      if (a && a.deal_over) { $('orderDeal').hidden = true; title.focus({ preventScroll: true }); say('This offer has ended. Your files are still here.'); return; }
      throw new Error('');
    });
  }
  function deal(answer) {
    var box = $('orderDeal');
    if (!answer || !root.ATSSell || state !== 'ready' || !root.ATSSell.deal(box, answer, buy)) return;
    box.classList.add('is-new'); tally('offer_shown');
  }
  function load() {
    state = 'loading';
    say('Getting your files. This takes a few seconds.');
    later(SLOW, function () { if (state === 'loading') say('This is taking a bit longer. Please keep this page open.'); });
    var mine = turn;
    var sale = offer(), soon = Promise.race([sale, new Promise(function (r) { setTimeout(r, 1200); })]);
    ask(0, true).then(function (a) {
      if (mine !== turn) return;
      if (!a.data) return problem(a);
      // the offer gets a moment to arrive with the files, so nothing slides down later
      soon.then(function () { if (mine !== turn) return; show(a.data); sale.then(function (d) { if (mine === turn) deal(d); }); });
    });
  }
  // back to the first frame: nothing of an earlier order stays on screen or in memory
  function clear() {
    turn++; data = null; timers.forEach(clearTimeout); timers = []; calls.forEach(function (c) { c.abort(); }); calls = []; urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = [];
    failed.hidden = true; root.ATSFail.show($('orderFailBox'), null); grid.hidden = false; grid.setAttribute('aria-busy', 'true');
    title.textContent = 'Your order';
    var row = $('orderResume').querySelector('.order__row'); row.replaceChildren(soon('Download PDF'), soon('Download Word'));
    $('orderResume').querySelector('.order__note').hidden = true;
    if (root.ATSOrderView) root.ATSOrderView.clear();
    $('orderDeal').hidden = true; $('orderDeal').replaceChildren();
    $('orderLetter').hidden = true; $('letterStage').hidden = true; $('letterPaper').replaceChildren(); ghosts();
    $('orderAbout').classList.remove('is-new'); $('orderStage').classList.remove('is-new');
    if (wait) wait.stop();
    wait = root.ATSPaper.wait($('orderPaper'), { text: '' });
  }
  function ghosts() {
    $('orderFacts').hidden = false;
    $('orderFacts').replaceChildren.apply($('orderFacts'), [0, 1, 2, 3].map(function () { var d = el('div', 'is-ghost'); d.setAttribute('aria-hidden', 'true'); d.append(el('dt', '', 'Order'), el('dd', '', 'Order')); return d; }));
  }
  function begin() {
    clear();
    if (now < 0) return problem({ code: 'none' });
    if (!link.token(now)) return problem({ code: 'not_found' });     // not a link of ours: nothing is sent
    if (asked) title.focus({ preventScroll: true });
    load();
  }
  // a second order opened in this tab, and the way back to the first one
  function moved() {
    var before = now, fresh = /^#t=/.test(location.hash);
    now = link.take(now);
    if (fresh || now !== before) { asked = false; scrollTo(0, 0); begin(); }
  }
  addEventListener('hashchange', moved);
  addEventListener('popstate', moved);
  addEventListener('pageshow', function (e) { if (e.persisted && state === 'loading') begin(); });
  now = link.take(-1);
  begin();
})(window);
