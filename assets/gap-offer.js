/* gap-offer.js (12-30): the first thing the Resume-to-Job Check says: how many things the job asks for, how many the resume shows, and one button.
 *
 *   ATSGapOffer.mount(host, { asks: 13, have: 6, near: 3, must: 1, page: 'resume-grader', go: function () {} })  -> true, or false when switched off
 *
 * asks, have, near   counted by the check itself (assets/posting-match.js): all it could name, on the resume, close but not clear
 * must               how many the posting calls required and the resume does not show. With one of those missing we never say "good match".
 * go                 carries resume and posting to the Tailor page
 *
 * Fewer than MIN_ASKS things named: no numbers at all. Needs ats-tokens.css and sell-lines.css. No network calls.
 */
(function (root) {
  'use strict';
  var SHOW = 'a';   // the one switch: 'a' or 'b' is the wording, '' turns the block off (the check then shows its older heading and offer)

  var PRICE = '$1', MIN_ASKS = 4, GOOD = 0.8;
  var FILES = 'PDF and Word file by email in about 60 seconds. No account.';

  function stateOf(o) {
    if (!(o.asks >= MIN_ASKS)) return 'thin';
    if (o.have / o.asks >= GOOD && !o.must) return 'good';
    return o.have || o.near ? 'gap' : 'none';
  }
  function say(o) {
    var s = stateOf(o), b = SHOW === 'b';
    if (s === 'thin') return { state: s, head: [b ? 'This posting says too little to count.' : 'This posting is too thin for a fair count.'],
      line: 'We can still write your resume for it, using only what is already on it.', button: 'Write my resume for this job, ' + PRICE };
    if (s === 'good') return { state: s, head: b ? ['Your resume shows ', [o.have], ' of the ', [o.asks], ' things this job asks for.'] : ['Good match. This job asks for ', [o.asks], ' things. Your resume shows ', [o.have === o.asks ? 'all ' + o.asks : o.have], '.'],
      line: b ? 'You have the experience. Send it as a finished resume, written for this job.' : 'Now send the finished version, written for this job.', button: b ? 'Finish my resume for this job, ' + PRICE : 'Get the finished resume, ' + PRICE };
    if (s === 'none') return { state: s, head: ['This job asks for ', [o.asks], ' things. Your resume shows ', ['none'], ' of them yet.'],
      line: 'A rewrite can only use what is already on it. Have some of these? Add them first, then check again.', button: 'Rewrite it for this job, ' + PRICE };
    return { state: s, head: b ? ['Your resume shows ', [o.have], ' of the ', [o.asks], ' things this job asks for.'] : ['This job asks for ', [o.asks], ' things. Your resume shows ', [o.have], '.'],
      line: (o.near ? o.near + (o.near === 1 ? ' more is' : ' more are') + ' close, but not clear. ' : '') + 'We rewrite your resume for this job, using only what is already on it.', button: b ? 'Match it to this job for ' + PRICE : 'Fix it for ' + PRICE };
  }

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  // one sentence to a line
  function fillHead(head, parts) {
    var row = el('span', 'sl-row');
    parts.forEach(function (p) {
      if (typeof p !== 'string') return row.append(el('b', 'sl-num', String(p[0])));
      p.replace(/\. /g, '.\n').split('\n').forEach(function (s, i) { if (i) { head.append(row, ' '); row = el('span', 'sl-row'); } if (s) row.append(s); });
    });
    head.append(row);
  }
  function whole(v) { v = Math.floor(Number(v)); return v > 0 ? v : 0; }

  function mount(host, opts) {
    if (!SHOW) return false;
    var o = { asks: whole(opts.asks), have: whole(opts.have), near: whole(opts.near), must: whole(opts.must) }, t = say(o);
    function count(what) { try { root.ATSAnalytics.track('sell_line_' + what, { block: 'gap', wording: SHOW, state: t.state, page: opts.page || '' }); } catch (e) {} }

    var box = el('section', 'sl sl-gap is-' + t.state), head = el('h3', 'sl-head');
    fillHead(head, t.head);
    box.append(head);
    if (t.state !== 'thin' && o.asks <= 40) {   // one mark for each thing: there, close, missing
      var row = el('div', 'sl-marks'); row.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < o.asks; i++) row.append(el('i', i < o.have ? 'is-have' : i < o.have + o.near ? 'is-near' : ''));
      box.append(row);
    }
    box.append(el('p', 'sl-line', t.line));
    var b = el('button', 'btn btn--main sl-btn', t.button);
    b.type = 'button';
    b.addEventListener('click', function () { count('clicked'); opts.go(); });
    box.append(b, el('p', 'sl-fine', FILES));
    host.append(box);
    if (root.IntersectionObserver) {
      var seen = new IntersectionObserver(function (e) { if (e.some(function (x) { return x.isIntersecting; })) { seen.disconnect(); count('shown'); } }, { threshold: 0.5 });
      seen.observe(b);
    }
    return true;
  }

  root.ATSGapOffer = { mount: mount, say: say };
})(typeof window === 'undefined' ? globalThis : window);
