/* job-emails.js (12-30): the right email for where a job stands, ready to copy. The texts are in job-emails-texts.js, the look in job-emails.css.
 *
 *   var box = ATSJobEmails.mount(host, job, { name: 'Riley Example', plan: 'free' | 'pro', upgrade: function () {}, save: optional, saved: optional });
 *   box.update(job); box.destroy();
 *
 * job   { id, title, company, stage: 'saved' | 'applied' | 'interview' | 'offer' | 'closed', interview_at, ... }. Other fields are not read.
 *       interview_at is a day ('2027-01-07'), a local time ('2027-01-07T14:00') or a time with its zone. Midnight counts as "no time given".
 * save  function ({ job_id, email_id, subject, body }) after an edit. subject and body are null when the person goes back to our text.
 *       Without it edits live in the page and end with it. saved is { email_id: { subject, body } }, what save was given before.
 *
 * No network calls, and nothing is ever sent: the person copies the text or opens it in their own email app.
 * All stored text is set as text, never as HTML.
 */
(function (root) {
  'use strict';

  // WHO SEES WHAT, one switch: how many full emails a free account gets in each stage. Infinity opens them all. Pro always has them all.
  var FREE_FULL_EMAILS_PER_STAGE = 1;

  var MAILTO_LIMIT = 1900;   // Windows and some mail apps cut a longer address; then the text is copied and the app opens with the subject
  var WHO = 'their first name';
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // ---------------------------------------------------------------- the texts, no page needed (tested by scripts/test-job-emails.mjs)
  // one line, and no square brackets: those mean "blank" here
  function line(v) { return (v == null ? '' : String(v)).replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().replace(/\[/g, '(').replace(/\]/g, ')'); }
  function balanced(s) { return s.split('(').length === s.split(')').length; }
  // a posting's title can carry shift, place and number: keep the longest whole part that reads like a title
  function shortTitle(v) {
    var t = line(v), re = /,\s| [-\u2013\u2014|\/] | \(/g, best = '', m;
    if (t.length <= 60) return t;
    while ((m = re.exec(t))) { var part = t.slice(0, m.index); if (part.length <= 60 && part.length >= 4 && balanced(part)) best = part; }
    return best || t;
  }
  function realCompany(v) { var c = line(v); return /^(n\/?a|none|unknown|confidential|company|not (given|listed|specified)|[-\u2013\u2014?.]+)$/i.test(c) ? '' : c; }

  function readWhen(v) {
    var m = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/.exec(v instanceof Date && !isNaN(v) ? v.toISOString() : String(v || ''));
    if (!m) return null;
    if (!m[4] || (m[4] === '00' && m[5] === '00')) return { at: new Date(+m[1], +m[2] - 1, +m[3]), time: false };
    var d = v instanceof Date ? v : new Date(String(v).replace(' ', 'T').replace(/([+-]\d\d)$/, '$1:00'));
    return isNaN(d) ? null : { at: d, time: true };
  }
  function midnight(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function daysAgo(d, now) { return Math.round((midnight(now) - midnight(d)) / 86400000); }

  function facts(job, name, now) {
    var f = { title: shortTitle(job.title), company: realCompany(job.company), name: line(name) || '[your name]', day: '', met: '', state: 'none' };
    // "the Marketing Internship", not "the Marketing Internship role"
    f.the_role = f.title ? 'the ' + f.title + (/\b(role|position|job|internship|apprenticeship|fellowship|residency)$/i.test(f.title) ? '' : ' role') : 'the [job title] role';
    f.role_at = f.the_role + (f.company ? ' at ' + f.company : '');
    f.day_time = '[day and time]';
    var w = readWhen(job.interview_at);
    if (w) {
      var d = w.at, ago = daysAgo(d, now), h = d.getHours(), date = MONTHS[d.getMonth()] + ' ' + d.getDate();
      if (ago <= 0) f.day = DAYS[d.getDay()] + ', ' + date;   // a day that has passed is not one to confirm or move
      if (f.day) f.day_time = f.day + ' at ' + (w.time ? (h % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + (h < 12 ? ' AM' : ' PM') : '[time]');
      if (ago < 0 || (ago === 0 && w.time && d > now)) f.state = 'ahead';
      else { f.state = ago > 7 ? 'long ago' : 'done'; f.met = ago === 0 ? 'today' : ago === 1 ? 'yesterday' : 'on ' + (ago < 7 ? DAYS[d.getDay()] : date); }
    }
    return f;
  }
  function put(text, f) {
    return text
      .replace(/<<(\w+):([\s\S]*?)\|\|([\s\S]*?)>>/g, function (_, key, yes, no) { return f[key] ? yes : no; })
      .replace(/\bthe \{title\} role\b/g, '{the_role}')
      .replace(/\{(\w+)\}(\.?)/g, function (_, key, dot) { var v = f[key] || ''; return v + (dot && /\.$/.test(v) ? '' : dot); });   // "Larkspur Supply Co." ends the sentence by itself
  }
  function fill(email, job, name, now) {
    var f = facts(job || {}, name, now || new Date());
    return { subject: put(email.subject, f), body: email.body.map(function (p) { return put(p, f); }).join('\n\n') };
  }
  function texts() { return root.ATSJobEmailTexts || { stages: {}, emails: [] }; }
  function stageOf(job) { return Object.prototype.hasOwnProperty.call(texts().stages, job.stage) ? job.stage : 'applied'; }
  function bestOf(stage, job, now) {
    if (stage !== 'interview') return '';
    var s = facts(job, '', now).state;
    return s === 'ahead' ? 'interview-confirm' : s === 'long ago' ? 'interview-checkin' : 'interview-thanks';
  }
  // the stage's emails, the best one first; full is false when this plan sees only the name
  function listFor(job, plan, now) {
    var stage = stageOf(job), best = bestOf(stage, job, now || new Date());
    var all = texts().emails.filter(function (e) { return e.stage === stage; });
    all.sort(function (a, b) { return (b.id === best) - (a.id === best); });
    return all.map(function (e, i) { return { email: e, full: plan === 'pro' || i < FREE_FULL_EMAILS_PER_STAGE }; });
  }
  function labelsIn(text) { var out = []; text.replace(/\[([^\[\]\n]+)\]/g, function (_, l) { if (out.indexOf(l) < 0) out.push(l); }); return out; }
  // which blanks are still open. A half-deleted one counts, and so does "Hi ," with the name taken out.
  function openBlanks(text, labels) {
    return labels.filter(function (l) {
      return text.indexOf('[' + l.slice(0, 4)) >= 0 || text.indexOf(l.slice(-4) + ']') >= 0 || (l === WHO && /^\s*Hi\s*,/.test(text));
    });
  }
  function mailto(subject, body) {
    var s = 'mailto:?subject=' + encodeURIComponent(subject), full = s + '&body=' + encodeURIComponent(body.replace(/\n/g, '\r\n'));
    return full.length <= MAILTO_LIMIT ? { url: full, whole: true } : { url: s, whole: false };
  }

  // ---------------------------------------------------------------- the page
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function button(cls, text, f) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', f); return b; }
  function lock() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z'); s.appendChild(p); return s;
  }
  function words(list) { return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]; }

  // what a person sees in the box, as plain text
  function plain(box) {
    var out = '';
    (function walk(node) {
      for (var n = node.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) out += n.data;
        else if (n.nodeName === 'BR') out += '\n';
        else { if (/^(DIV|P)$/.test(n.nodeName) && out && !/\n$/.test(out)) out += '\n'; walk(n); }
      }
    })(box);
    return out.replace(/\r\n?/g, '\n').replace(/\u00a0/g, ' ');
  }
  function draw(box, text, labels) {
    box.textContent = '';
    var at = 0;
    text.replace(/\[([^\[\]\n]+)\]/g, function (all, l, i) {
      if (labels.indexOf(l) < 0) return;
      box.appendChild(document.createTextNode(text.slice(at, i)));
      box.appendChild(el('span', 'je-blank', all));
      at = i + all.length;
    });
    box.appendChild(document.createTextNode(text.slice(at)));
  }
  function select(node) { var r = document.createRange(), s = root.getSelection(); r.selectNodeContents(node); s.removeAllRanges(); s.addRange(r); }
  function editable(box, name) {
    box.setAttribute('role', 'textbox'); box.setAttribute('aria-label', name); box.tabIndex = 0; box.spellcheck = true;
    try { box.contentEditable = 'plaintext-only'; } catch (e) { box.contentEditable = 'true'; }
    var plainOnly = box.contentEditable === 'plaintext-only';
    if (!plainOnly) box.contentEditable = 'true';
    function insert(t) { document.execCommand('insertText', false, t); }
    box.addEventListener('paste', function (e) {
      var t = e.clipboardData && e.clipboardData.getData('text/plain');
      if (t == null || (plainOnly && box.getAttribute('aria-multiline'))) return;
      e.preventDefault(); insert(box.getAttribute('aria-multiline') ? t : t.replace(/\s+/g, ' '));
    });
    box.addEventListener('drop', function (e) { if (!plainOnly) e.preventDefault(); });
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing) return;
      if (!box.getAttribute('aria-multiline')) e.preventDefault();
      else if (!plainOnly) { e.preventDefault(); document.execCommand('insertLineBreak'); }
    });
  }

  function copyNow(text) {   // the old way: works at once, inside the tap
    var was = document.activeElement, ta = el('textarea', 'je-off'), ok = false;
    ta.value = text; ta.readOnly = true; document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
    try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove(); if (was && was.focus) was.focus({ preventScroll: true });
    return ok;
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyNow(text); });
    return Promise.resolve(copyNow(text));
  }

  function mount(host, job, opts) {
    opts = opts || {}; job = Object.assign({}, job);
    var edits = {}, picked = '', shown = null, key = '', timer = 0, unsaved = null, gone = false;
    var clock = function () { return opts.now ? new Date(opts.now) : new Date(); };
    Object.keys(opts.saved || {}).forEach(function (id) { var s = opts.saved[id]; if (s && typeof s.body === 'string') edits[id] = { subject: line(s.subject), body: s.body }; });

    // the frame is built once; only its texts change
    var box = el('section', 'je'), head = el('h3', 'je-h'), list = el('div', 'je-list'), locks = el('ul', 'je-locks'), more = el('p', 'je-more'), sheet = el('div', 'je-sheet');
    var when = el('p', 'je-when'), subject = el('div', 'je-subject'), body = el('div', 'je-body'), bar = el('div', 'je-bar'), acts = el('div', 'je-acts'), live = el('p', 'je-off');
    list.setAttribute('role', 'group'); live.setAttribute('role', 'status'); body.setAttribute('aria-multiline', 'true');
    head.id = 'je-' + Math.random().toString(36).slice(2, 9); box.setAttribute('aria-labelledby', head.id); list.setAttribute('aria-labelledby', head.id);
    editable(subject, 'Subject'); editable(body, 'Email');
    var reset = button('je-link je-reset', 'Undo edits', function () {
      delete edits[shown.id]; keep({ job_id: job.id, email_id: shown.id, subject: null, body: null }); show(shown); say('Our text is back.'); body.focus({ preventScroll: true });
    });
    var copyBody = button('btn btn--main je-btn', 'Copy email', function () { guard('Copy anyway', function () { doCopy(copyBody, body, bodyText()); }); });
    var copySubject = button('btn btn--out je-btn', 'Copy subject', function () { doCopy(copySubject, subject, subjectText()); });
    var openMail = button('btn btn--out je-btn', 'Open in my email app', function () { guard('Open anyway', doOpen); });
    var top = el('div', 'je-top'), row = el('div', 'je-row');
    row.appendChild(el('span', 'je-tag', 'Subject')).setAttribute('aria-hidden', 'true'); row.appendChild(subject);
    top.appendChild(when); top.appendChild(reset);
    [copyBody, copySubject, openMail].forEach(function (b) { acts.appendChild(b); });
    [top, row, body, bar, acts].forEach(function (n) { sheet.appendChild(n); });
    var side = el('div', 'je-side'); side.appendChild(list);
    [head, side, sheet, locks, more, live].forEach(function (n) { box.appendChild(n); });
    host.textContent = ''; host.appendChild(box);

    function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
    function bodyText() { return plain(body).replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, ''); }
    function subjectText() { return line2(plain(subject)); }
    function line2(t) { return t.replace(/\s+/g, ' ').trim(); }
    function left() { return openBlanks(bodyText(), shown.labels); }

    // ---- the line above the buttons: blanks left, a gentle question, or what just happened. It keeps its height.
    function note(text, buttons, cls) {
      bar.className = 'je-bar' + (cls ? ' ' + cls : ''); bar.textContent = '';
      bar.appendChild(el('span', 'je-note', text)); (buttons || []).forEach(function (b) { bar.appendChild(b); });
    }
    function status() {
      var open = left();
      if (!open.length) return note(shown.labels.length ? 'No blanks left. Read it once, then copy.' : 'Read it once, then copy.');
      var b = [button('je-link', open.length > 1 ? 'Next blank' : 'Fill it in', next)];
      if (open.indexOf(WHO) >= 0 && body.querySelector('.je-blank')) b.push(button('je-link', 'No name? Use \u201cHello\u201d', hello));
      note(open.length === 1 ? '1 blank to fill in' : open.length + ' blanks to fill in', b);
    }
    function guard(anyway, go) {
      var open = left();
      if (!open.length) return go();
      var t = 'Still blank: ' + words(open) + '.';
      note(t, [button('je-link', open.length > 1 ? 'Fill them in' : 'Fill it in', next), button('je-link je-link--soft', anyway, function () { status(); go(); })], 'is-ask'); say(t);
    }
    function openSpans() { return [].filter.call(body.querySelectorAll('.je-blank'), function (s) { return /^\[[\s\S]*\]$/.test(s.textContent) && shown.labels.indexOf(s.textContent.slice(1, -1)) >= 0; }); }
    function next() {
      var s = openSpans(), sel = root.getSelection(), from = sel.rangeCount && body.contains(sel.anchorNode) ? sel.getRangeAt(0) : null, target = s[0];
      if (from) for (var i = 0; i < s.length; i++) if (!s[i].contains(from.startContainer) && from.comparePoint(s[i], 0) > 0) { target = s[i]; break; }
      body.focus({ preventScroll: true }); if (!target) return;
      select(target); if (target.scrollIntoView) target.scrollIntoView({ block: 'nearest' });
      status();
    }
    function hello() {
      var s = openSpans().filter(function (n) { return n.textContent === '[' + WHO + ']'; })[0], before = s && s.previousSibling;
      if (!before || !/Hi $/.test(before.data || '')) return next();
      before.data = before.data.replace(/Hi $/, 'Hello'); s.remove(); edited(); say('The email now starts with Hello.'); body.focus({ preventScroll: true });
    }

    // ---- edits
    function keep(change) {
      if (typeof opts.save !== 'function') return;
      if (unsaved && unsaved.email_id !== change.email_id) flush();
      unsaved = change; clearTimeout(timer); timer = setTimeout(flush, 600);
    }
    function flush() { clearTimeout(timer); var c = unsaved; unsaved = null; if (c) try { opts.save(c); } catch (e) {} }
    function edited() {
      var now = { subject: subjectText(), body: bodyText() }, same = now.subject === shown.subject && now.body === shown.body;
      if (same) delete edits[shown.id]; else edits[shown.id] = now;
      keep({ job_id: job.id, email_id: shown.id, subject: same ? null : now.subject, body: same ? null : now.body });
      [].forEach.call(body.querySelectorAll('.je-blank'), function (s) { s.classList.toggle('is-done', openBlanks(s.textContent, shown.labels).length === 0); });
      reset.classList.toggle('is-off', same); status();
    }
    body.addEventListener('input', edited); subject.addEventListener('input', edited);
    body.addEventListener('click', function (e) {   // one tap on a blank selects it, so typing replaces it
      var s = e.target.closest && e.target.closest('.je-blank'), sel = root.getSelection();
      if (s && openSpans().indexOf(s) >= 0 && sel.isCollapsed) select(s);
    });

    // ---- copy and open
    function doCopy(btn, from, text) {
      btn.style.minWidth = btn.offsetWidth + 'px';
      copy(text).then(function (ok) {
        if (gone) return;
        if (!ok) { from.focus({ preventScroll: true }); select(from); var t = 'Your browser did not let us copy. The text is selected, so you can copy it yourself.'; note(t); return say(t); }
        var label = btn === copyBody ? 'Copy email' : 'Copy subject';
        btn.textContent = 'Copied'; say(btn === copyBody ? 'Email copied.' : 'Subject copied.');
        clearTimeout(btn._t); btn._t = setTimeout(function () { btn.textContent = label; }, 2000);
      });
    }
    function doOpen() {
      var m = mailto(subjectText(), bodyText()), t = 'If your email app did not open, use Copy email.';
      if (!m.whole) t = copyNow(bodyText()) ? 'This one is long, so we copied the text. Paste it into the new email.' : 'This one is too long to pass along. Use Copy email, then paste it into the new email.';
      var a = el('a'); a.href = m.url; a.hidden = true; box.appendChild(a); a.click(); a.remove();
      note(t); say(t);
    }

    // ---- drawing
    function show(item) {
      shown = item;
      var e = edits[item.id] || item;
      when.textContent = item.when; subject.textContent = e.subject; draw(body, e.body, item.labels);
      reset.classList.toggle('is-off', !edits[item.id]);
      [].forEach.call(list.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.email === item.id)); });
      status();
    }
    function render() {
      var stage = stageOf(job), now = clock(), items = listFor(job, opts.plan, now).map(function (x) {
        var t = fill(x.email, job, opts.name, now);
        return { id: x.email.id, label: x.email.label, gets: x.email.gets || '', when: x.email.when, full: x.full, subject: t.subject, body: t.body, labels: labelsIn(t.body) };
      });
      var k = JSON.stringify([job.id, stage, items]);
      if (k === key) return;   // nothing a reader would notice: leave the caret where it is
      key = k; head.textContent = texts().stages[stage] || '';
      var mine = items.filter(function (i) { return i.id === picked && i.full; })[0] || items.filter(function (i) { return i.full; })[0];
      list.textContent = ''; locks.textContent = '';
      items.forEach(function (i) {
        if (i.full) { var b = button('je-pick', i.label, function () { picked = i.id; if (shown.id !== i.id) show(i); }); b.dataset.email = i.id; list.appendChild(b); }
        else {   // the title, a lock, and what it does; never its text
          var row = el('li', 'je-lock'), words = el('div'); row.appendChild(lock()); words.appendChild(el('b', '', i.label)); words.appendChild(el('span', 'je-off', ', in Pro')); words.appendChild(el('p', '', i.gets)); row.appendChild(words); locks.appendChild(row);
        }
      });
      var locked = items.some(function (i) { return !i.full; });
      more.textContent = ''; more.hidden = locks.hidden = !locked;
      if (locked) { more.appendChild(document.createTextNode('Pro opens all of these. ')); if (typeof opts.upgrade === 'function') more.appendChild(button('je-link', 'See Pro, $15 a month', function () { opts.upgrade(); })); }
      sheet.hidden = !mine;
      if (!mine) return;
      var on = shown && shown.id === mine.id && body.contains(document.activeElement), kept = edits[mine.id];
      if (on && kept) { shown = mine; [].forEach.call(list.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.email === mine.id)); }); when.textContent = mine.when; return edited(); }   // someone is typing here
      show(mine);
    }
    render();

    return {
      update: function (nextJob) {
        if (gone) return;
        nextJob = Object.assign({}, nextJob);   // our own copy, so a host may change its object in place
        if (nextJob.id !== job.id) { flush(); edits = {}; picked = ''; shown = null; }
        else if (stageOf(nextJob) !== stageOf(job)) picked = '';
        else if (shown) picked = shown.id;   // the same stage: stay on the email that is open
        job = nextJob; render();
      },
      destroy: function () { if (gone) return; flush(); gone = true; clearTimeout(copyBody._t); clearTimeout(copySubject._t); box.remove(); }
    };
  }

  var api = { mount: mount, model: { fill: fill, listFor: listFor, openBlanks: openBlanks, labelsIn: labelsIn, mailto: mailto, shortTitle: shortTitle, MAILTO_LIMIT: MAILTO_LIMIT } };
  root.ATSJobEmails = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
