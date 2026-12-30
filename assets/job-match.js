/* job-match.js (12-30): how one saved job's posting compares with the resume for it. Styles: assets/job-match.css.
   The matching itself is the free Resume-to-Job Check (assets/posting-match.js, load it first). This file only shows its answer.

   var m = ATSJobMatch.mount(host, job, { resumeText, small, earlierText, onPosting });
   m.update(job, options)   both optional, options left out keep their value. The same input again changes nothing on the page.
   m.destroy()

   resumeText   the person's latest resume, used when the job has no resume of its own (job.resume.text).
   small        true: two quiet lines for a list row, only spans, so it may sit inside a link or a button.
   earlierText  the resume as it was before it was tailored for this job. Only then can the full version say what changed.
   onPosting    function (text, job): save a pasted posting, may return a promise. Without it no paste box is shown.

   Runs in this browser only: no request, nothing stored. Results are remembered in memory until the page closes.
   Every text here is untrusted and goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var MAX_POSTING = 20000, MAX_RESUME = 50000, MIN_POSTING = 100, MIN_RESUME = 50, KEEP = 200, LONG = 6000;
  var RANK = { required: 0, preferred: 1, mentioned: 2 }, LEVEL = { required: 'Required', preferred: 'Preferred', mentioned: 'Mentioned' };

  function str(v) { return typeof v === 'string' ? v : ''; }
  function upper(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function webLink(v) { try { var u = new URL(str(v)); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch (e) { return ''; } }

  // ---- the answer, kept small: no copy of the resume stays in it
  function short(text, at) {
    var t = text.replace(/^[\s\-–•*·]+/, ''), cut = text.length - t.length;
    t = t.trim();
    if (t.length <= 130) return t;
    var from = Math.max(0, at - cut - 50), part = t.slice(from, from + 125).replace(/\s+\S*$/, '');
    return (from ? '… ' + part.replace(/^\S*\s/, '') : part) + (from + 125 < t.length ? ' …' : '');
  }
  function lineOf(text, hit) {
    var from = text.lastIndexOf('\n', hit[0] - 1) + 1, to = text.indexOf('\n', hit[1]);
    return short(text.slice(from, to < 0 ? text.length : to), hit[0] - from);
  }
  function slim(r, compared) {
    var item = function (s) {
      var from = short(s.line || '', Math.max(0, (s.line || '').indexOf(s.label)));
      return { label: s.label, level: s.level, status: s.status || '', kind: s.kind || '', note: s.note || '', step: s.step || '', or: s.or || '', form: !!s.form,
        posting: from.toLowerCase().replace(/\W+/g, '') === s.label.toLowerCase().replace(/\W+/g, '') ? '' : from,
        resume: compared && s.hits && s.hits.length && s.kind !== 'years' ? lineOf(r.resume, s.hits[0]) : '' };
    };
    var all = r.skills.concat(r.conds.filter(function (c) { return !c.form; })).map(item);
    var count = all.filter(function (s) { return !s.or; }).sort(function (a, b) { return RANK[a.level] - RANK[b.level]; });
    var of = function (v) { return count.filter(function (s) { return s.status === v; }); };
    return { compared: compared, all: all, count: count, have: of('have'), near: of('near'), miss: of('miss'), either: all.filter(function (s) { return s.or; }),
      form: r.conds.filter(function (c) { return c.form; }).map(function (c) { return c.label; }), own: r.own.map(function (o) { return o.text; }) };
  }

  // Remembered by the texts themselves, the least used forgotten first.
  var known = new Map();
  function keyFor(posting, resume) { return posting.length + '\n' + posting + '\n' + resume; }
  function recall(key) { var r = known.get(key); if (r) { known.delete(key); known.set(key, r); } return r; }
  function compare(posting, resume) {
    var key = keyFor(posting, resume), r = recall(key);
    if (r) return r;
    // Without a resume a lone dash stands in for one: the check then sorts the posting the same way, and the count stays the same later.
    try { r = slim(root.ATSPosting.check(posting, resume || '-'), !!resume); } catch (e) { return { failed: true }; }
    known.set(key, r);
    if (known.size > KEEP) known.delete(known.keys().next().value);
    return r;
  }

  // ---- one job at a time, with room for the page in between
  var line = [], busy = false;
  function later(f) { if (root.requestIdleCallback) root.requestIdleCallback(f, { timeout: 400 }); else setTimeout(f, 16); }
  function next() {
    var one = line.shift();
    if (!one) { busy = false; return; }
    try { one(); } finally { later(next); }
  }
  function enqueue(f, first) { if (first) line.unshift(f); else line.push(f); if (!busy) { busy = true; later(next); } }
  function dequeue(f) { var i = line.indexOf(f); if (i >= 0) line.splice(i, 1); }

  // Rows wait until they are near the screen.
  var rows = new Map(), eye = null;
  function whenNear(host, f) {
    if (!root.IntersectionObserver) return f();
    eye = eye || new IntersectionObserver(function (seen) {
      seen.forEach(function (s) { var go = s.isIntersecting && rows.get(s.target); if (go) { forget(s.target); go(); } });
    }, { rootMargin: '300px 0px' });
    rows.set(host, f); eye.observe(host);
  }
  function forget(host) { if (rows.delete(host)) eye.unobserve(host); }

  // ---- words
  function names(list) {
    var shown = list.map(function (s) { return s.label; });
    return shown.length > 1 ? shown.slice(0, -1).join(', ') + ' and ' + shown[shown.length - 1] : shown.join('');
  }
  /** The one gap worth looking at first: required before preferred, something to do before years and school. */
  function firstGap(r) {
    var slow = function (s) { return s.kind === 'years' || s.kind === 'school' ? 1 : 0; };
    return r.miss.concat(r.near).sort(function (a, b) { return RANK[a.level] - RANK[b.level] || slow(a) - slow(b); })[0];
  }
  /** {title, text} or null, honest about where the job stands: a resume that is sent cannot be changed. */
  function nextStep(r, stage) {
    if (stage === 'offer' || stage === 'closed') return null;
    var gap = firstGap(r);
    if (stage === 'applied' || stage === 'interview') {
      if (!gap) return { title: 'Have one example ready for each thing above', text: 'Your resume names them. An interviewer may ask how you did it.' };
      return { title: 'Be ready for a question about “' + gap.label + '”', text: gap.status === 'near' ? 'Your resume is not clear on it. Say plainly what you have done.' : 'Your resume does not show it. Say plainly what you have done and what you have not.' };
    }
    if (!gap) return { title: 'Read the posting once more, then apply', text: 'Your resume shows everything we could name in it.' };
    return { title: upper(gap.label), text: { required: 'The posting requires it. ', preferred: 'The posting prefers it. ', mentioned: 'The posting mentions it. ' }[gap.level] + gap.step };
  }
  /** What tailoring changed. null when nothing did, or when it cannot be told. */
  function change(now, before) {
    if (!before || before.failed || !before.compared) return null;
    var was = {}, gained = [], lost = [];
    before.all.forEach(function (s) { was[s.label] = s; });
    now.all.forEach(function (s) {
      var b = was[s.label];
      if (!b) return;
      if (s.status === 'have' && b.status !== 'have' && !b.or) gained.push(s);
      if (b.status === 'have' && s.status !== 'have' && !s.or) lost.push(s);
    });
    return gained.length || lost.length ? { gained: gained, lost: lost } : null;
  }

  // ---- the list row
  // The number comes first, so a narrow row that cuts the names still says how many.
  function few(list) { return list.slice(0, 4).map(function (s, i) { return i ? s.label : upper(s.label); }).join(', ') + (list.length > 4 ? ' …' : ''); }
  function drawSmall(host, view) {
    var top = el('span', 'jmx-s1'), under = el('span', 'jmx-s2'), r = view.r;
    if (view.state === 'wait') top.textContent = 'Checking the posting';
    else if (view.state === 'posting') { top.textContent = 'No match yet'; under.textContent = view.short ? 'The saved posting is too short' : 'Add the posting text to see it'; }
    else if (view.state === 'failed') { top.textContent = 'No match yet'; under.textContent = 'We could not check this one'; }
    else if (!r.count.length) { top.textContent = 'Nothing we could name'; under.textContent = 'Read the posting’s own list'; }
    else if (view.state === 'resume') { top.textContent = 'Asks for ' + r.count.length + (r.count.length === 1 ? ' thing' : ' things'); under.textContent = 'Add a resume to see the match'; }
    else {
      top.append(el('b', '', r.have.length + ' of ' + r.count.length), (r.count.length === 1 ? ' thing' : ' things') + ' the posting asks for');
      under.textContent = r.miss.length ? r.miss.length + ' missing: ' + few(r.miss) : r.near.length ? r.near.length + ' not clear: ' + few(r.near) : 'Nothing missing that we could name';
    }
    if (view.state === 'match' && r.count.length) top.classList.add('is-known');
    under.title = under.textContent;
    // Read as two sentences, not one run of words.
    host.replaceChildren(top, el('span', 'jmx-sr', '. '), under);
  }

  // ---- the job's page
  function group(title, note, cls) {
    var g = el('section', 'jmx-g' + (cls ? ' ' + cls : ''));
    g.append(el('h4', 'jmx-gh', title));
    if (note) g.append(el('p', 'jmx-gn', note));
    return g;
  }
  function gaps(list) {
    var ul = el('ul', 'jmx-list');
    list.forEach(function (s) {
      var li = el('li', 'is-' + s.status), h = el('p', 'jmx-name');
      h.append(el('b', '', upper(s.label)), ' ', el('span', 'jmx-tag', LEVEL[s.level]));
      li.append(h);
      if (s.note) li.append(el('p', 'jmx-line is-note', s.note));
      if (s.posting) li.append(el('p', 'jmx-line', 'Posting: “' + s.posting + '”'));
      if (s.status === 'near' && s.resume) li.append(el('p', 'jmx-line', 'Resume: “' + s.resume + '”'));
      ul.append(li);
    });
    return ul;
  }
  function shown(list) {
    var ul = el('ul', 'jmx-list jmx-list--have');
    list.forEach(function (s) {
      var li = el('li', 'is-have');
      li.append(el('b', '', upper(s.label)));
      if (s.resume) li.append(el('p', 'jmx-line', '“' + s.resume + '”'));
      else if (s.posting) li.append(el('p', 'jmx-line', 'Posting: “' + s.posting + '”'));
      ul.append(li);
    });
    return ul;
  }
  function plain(list) {
    var ul = el('ul', 'jmx-plain');
    list.forEach(function (t) { ul.append(el('li', '', t)); });
    return ul;
  }
  function head(title, sub) {
    var h = el('header', 'jmx-head');
    h.append(el('h3', 'jmx-sum', title));
    if (sub) h.append(el('p', 'jmx-sub', sub));
    return h;
  }

  function drawAsk(host, view, save) {
    var url = webLink(view.job.url), can = typeof view.onPosting === 'function', id = 'jmx' + (++serial);
    host.replaceChildren(head(view.short ? 'The saved posting is too short to check' : 'Add the posting to see your match',
      'We compare the posting’s own words with your resume. ' + (can ? 'Paste all of it: duties, requirements and the rest.' : 'Add its text to this job, and the match appears here.')));
    if (url) {
      var p = el('p', 'jmx-open'), a = el('a', '', 'Open the posting');
      a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.append(el('span', 'jmx-sr', ', opens in a new tab'));
      p.append(a); host.append(p);
    }
    if (!can) return;
    var form = el('form', 'jmx-form'), lab = el('label', '', 'The job posting'), box = el('textarea'), b = el('button', 'btn btn--navy', 'Save and compare'), say = el('p', 'jmx-say');
    lab.htmlFor = box.id = id; box.maxLength = MAX_POSTING; box.rows = 7; box.value = view.short ? view.posting : ''; b.type = 'submit'; say.setAttribute('role', 'status');
    form.noValidate = true;
    form.append(lab, box, b, say);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (b.getAttribute('aria-disabled') === 'true') return;
      var text = box.value.trim();
      if (text.length < MIN_POSTING) { say.textContent = 'Paste a little more, at least a paragraph.'; box.focus(); return; }
      b.setAttribute('aria-disabled', 'true'); say.textContent = 'Saving';
      save(text, function () { b.removeAttribute('aria-disabled'); say.textContent = 'We could not save it. Your text is still here, so please try again.'; });
    });
    host.append(form);
  }
  var serial = 0;

  function drawFull(host, view) {
    var r = view.r, n = r && r.count.length;
    if (view.state === 'wait') { host.replaceChildren(head('Checking the posting')); return; }
    if (view.state === 'failed') { host.replaceChildren(head('We could not check this posting', 'Your job and your resume are safe. Refresh the page to try again.')); return; }
    if (!n) {
      host.replaceChildren(head('We could not name a requirement in this posting', r.own.length ? 'These are its own words. Read them next to your resume.' : 'Read it next to your resume. Some postings do not list what they ask for.'));
      if (r.own.length) host.append(plain(r.own));
    } else if (view.state === 'resume') {
      host.replaceChildren(head('This posting asks for ' + n + (n === 1 ? ' thing' : ' things') + ' we could name', view.shortResume ? 'Your resume has too little text to compare. Add a full one to see which of these it shows.' : 'Add a resume to see which of these it already shows.'));
      ['required', 'preferred', 'mentioned'].forEach(function (k) {
        var some = r.count.filter(function (s) { return s.level === k; }), g;
        if (some.length) { g = group({ required: 'Required', preferred: 'Preferred', mentioned: 'Also mentioned' }[k]); g.append(plain(some.map(function (s) { return upper(s.label); }))); host.append(g); }
      });
    } else {
      host.replaceChildren(head('Your resume shows ' + r.have.length + ' of ' + n + (n === 1 ? ' thing' : ' things') + ' the posting asks for',
        'Compared with ' + (view.own ? 'the resume you tailored for this job' : 'your latest resume') + '. We counted the skills, licenses, schooling and years we could name. This is a word check for you, not a score, and no employer sees it.'));
      var c = view.own && change(r, view.before), step = nextStep(r, view.stage), g;
      if (c) {
        g = el('div', 'jmx-change');
        if (c.gained.length) g.append(el('p', '', 'Since tailoring, your resume also shows ' + names(c.gained) + '. Check that each one is true for you.'));
        if (c.lost.length) g.append(el('p', '', 'It no longer shows ' + names(c.lost) + '. If that matters for this job, put it back.'));
        host.append(g);
      }
      if (step) {
        g = el('div', 'jmx-next');
        g.append(el('p', 'jmx-kick', 'Look at this first'), el('p', 'jmx-step', step.title), el('p', '', step.text));
        host.append(g);
      }
      var cols = el('div', 'jmx-cols'), left = el('div'), right = el('div');
      if (r.miss.length) { g = group('Missing (' + r.miss.length + ')', view.stage === 'saved' ? 'Add only what you have done. Leave the rest off.' : ''); g.append(gaps(r.miss)); left.append(g); }
      if (r.near.length) { g = group('Not clear (' + r.near.length + ')', 'Your resume comes close, or we could not tell.'); g.append(gaps(r.near)); left.append(g); }
      if (r.have.length) { g = group('On your resume (' + r.have.length + ')'); g.append(shown(r.have)); right.append(g); }
      [left, right].forEach(function (x) { if (x.childElementCount) cols.append(x); });
      host.append(cols);
      if (r.either.length) { g = group('Not needed as well', 'The posting takes one or the other.'); g.append(plain(r.either.map(function (s) { return upper(s.label) + ': your resume shows ' + s.or; }))); host.append(g); }
    }
    if (r.form.length) { var f = group('Be ready to answer', 'These rarely go on a resume. The application or the interview may ask.'); f.append(plain(r.form.map(upper))); host.append(f); }
    if (n) host.append(el('p', 'jmx-foot', 'A check like this can miss things. Read the posting too.'));
  }

  function mount(host, job, options) {
    var o = {}, gone = false, last = '', small = false, saving = 0;
    var work = function () { draw(true); };
    host.classList.add('jmx');

    function read() {
      var own = str(job.resume && job.resume.text).trim(), latest = str(o.resumeText).trim(), resume = (own || latest).slice(0, MAX_RESUME);
      return { job: job, posting: str(job.posting).trim().slice(0, MAX_POSTING), resume: resume.length < MIN_RESUME ? '' : resume, shortResume: !!resume && resume.length < MIN_RESUME,
        own: !!own, stage: str(job.stage) || 'saved', earlier: own ? str(o.earlierText).trim().slice(0, MAX_RESUME) : '', onPosting: o.onPosting };
    }
    function show(view) {
      host.dataset.state = view.state;
      if (small) drawSmall(host, view);
      else if (view.state === 'posting') drawAsk(host, view, save);
      else drawFull(host, view);
    }
    function draw(now) {
      var v = read();
      if (v.posting.length < MIN_POSTING) { v.state = 'posting'; v.short = !!v.posting; return show(v); }
      if (!root.ATSPosting) { v.state = 'failed'; return show(v); }
      var done = recall(keyFor(v.posting, v.resume)), diff = !small && v.earlier.length >= MIN_RESUME && v.earlier !== v.resume;
      // One job at a normal length is quick enough to arrive whole, with no waiting line first.
      if (!now && !(done && (!diff || recall(keyFor(v.posting, v.earlier)))) && (small || v.posting.length > LONG)) {
        v.state = 'wait'; show(v);
        if (small) whenNear(host, function () { enqueue(work); }); else enqueue(work, true);
        return;
      }
      v.r = done || compare(v.posting, v.resume);
      if (diff && !v.r.failed) v.before = compare(v.posting, v.earlier);
      v.state = v.r.failed ? 'failed' : v.r.compared ? 'match' : 'resume';
      show(v);
    }
    function save(text, failed) {
      var mine = ++saving, of = job;
      Promise.resolve().then(function () { return o.onPosting(text, of); }).then(function () {
        if (gone || mine !== saving || job.id !== of.id) return;
        var next = {}; for (var k in job) next[k] = job[k];
        next.posting = text;
        update(next);
        // The form that had the focus is gone: the result takes it.
        var h = host.querySelector('.jmx-sum'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
      }, function () { if (!gone && mine === saving && job.id === of.id) failed(); });
    }
    function update(nextJob, more) {
      if (gone) return;
      if (nextJob) { if (job && nextJob.id !== job.id) saving++; job = nextJob; }
      for (var k in more || {}) if (more[k] !== undefined) o[k] = more[k];
      job = job || {}; small = !!o.small;
      var v = read(), same = JSON.stringify([job.id, small, v.posting, v.resume, v.shortResume, v.own, v.stage, v.earlier, webLink(job.url), !!v.onPosting]);
      if (same === last) return;
      last = same;
      dequeue(work); forget(host);
      host.classList.toggle('jmx--small', small); host.classList.toggle('jmx--full', !small);
      draw(false);
    }
    update(job, options);
    return { update: update, destroy: function () {
      if (gone) return;
      gone = true; saving++; dequeue(work); forget(host);
      host.replaceChildren(); host.classList.remove('jmx', 'jmx--small', 'jmx--full'); delete host.dataset.state;
    } };
  }

  root.ATSJobMatch = { mount: mount };
})(typeof window === 'undefined' ? globalThis : window);
