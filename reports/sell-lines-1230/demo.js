// The four blocks in every state, with invented data. ?w=b shows the second wording, ?only=ID one state alone. Clicks land in window.did, counts in window.counts.
(async function () {
  var q = new URLSearchParams(location.search), w = q.get('w') === 'b' ? 'b' : 'a', only = q.get('only');
  window.did = []; window.counts = [];
  window.ATSAnalytics = { track: function (e, p) { counts.push([e, p]); } };
  for (var f of ['gap-offer', 'job-nudge', 'pay-quote', 'posting-pay']) {
    var src = await (await fetch('/assets/' + f + '.js')).text();
    var s = document.createElement('script'); s.textContent = src.replace("var SHOW = 'a'", "var SHOW = '" + w + "'"); document.head.append(s);
  }
  var TITLES = ['Shift Lead', 'Buyer', 'Operations Manager', 'Dispatcher', 'Store Manager'];
  function jobs(saved, ready, noPosting) {
    return Array.from({ length: saved }, function (_, i) { return { id: 'demo-' + i, title: TITLES[i % 5], company: 'Juniper Freight', stage: 'saved', resumeId: i < ready ? 'r-' + i : '', posting: i >= saved - (noPosting || 0) ? '' : 'Invented posting' }; })
      .concat([{ id: 'sent', stage: 'applied', resumeId: '' }]);
  }
  var gap = function (o) { return function (h) { ATSGapOffer.mount(h, Object.assign({ page: 'demo', go: function () { did.push('go'); } }, o)); }; };
  var nudge = function (o) { return function (h) { window.nudge = ATSJobNudge.mount(h, Object.assign({ plan: 'free', packUses: 0, tailorAll: function (ids) { did.push(ids); }, buyPack: function () { did.push('pack'); } }, o)); }; };
  function payButton(h, first) { var r = document.createElement('div'), b = document.createElement('button'); r.className = 'payrow'; b.className = 'btn btn--main'; b.type = 'button'; b.setAttribute('data-pay', ''); b.textContent = 'Tailor my resume, $1'; h.append(r); r.append(b); first(r, b); }
  var pay = function (text) { return function (h) { payButton(h, function (r, b) { var s = document.createElement('div'); r.prepend(s); window.payline = ATSPostingPay.mount(s, text, { pay: b }); }); }; };
  var STATES = [
    ['gap', 'The check: a gap', gap({ asks: 13, have: 6, near: 3, must: 2 })],
    ['gap-none', 'The check: nothing found on the resume', gap({ asks: 9, have: 0, near: 0, must: 5 })],
    ['gap-good', 'The check: a good match', gap({ asks: 13, have: 11, near: 1, must: 0 })],
    ['gap-thin', 'The check: a thin posting', gap({ asks: 2, have: 1, near: 0, must: 0 })],
    ['jobs-uses', 'Saved jobs: 7 uses left', nudge({ jobs: jobs(5, 1), packUses: 7 })],
    ['jobs-few', 'Saved jobs: 2 uses left, 4 waiting', nudge({ jobs: jobs(5, 1), packUses: 2 })],
    ['jobs-single', 'Saved jobs: no uses, 4 waiting', nudge({ jobs: jobs(5, 1) })],
    ['jobs-one', 'Saved jobs: no uses, 1 waiting', nudge({ jobs: jobs(3, 2) })],
    ['jobs-pack', 'Saved jobs: no uses, 8 waiting', nudge({ jobs: jobs(9, 1) })],
    ['jobs-missing', 'Saved jobs: one without a posting', nudge({ jobs: jobs(5, 1, 1) })],
    ['jobs-pro', 'Saved jobs: Pro', nudge({ jobs: jobs(5, 1), plan: 'pro' })],
    ['quote', 'A quote at the pay button', function (h) { payButton(h, function (r, b) { ATSQuote.mount(r, { pay: b }); }); }],
    ['pay-range', 'The pay in the posting: a year', pay('Operations Manager, Juniper Freight\nSalary: $68,000 to $76,000 a year, plus a $5,000 sign-on bonus.')],
    ['pay-hour', 'The pay in the posting: an hour', pay('Line Cook\nPay: Up to $25/hour')],
    ['pay-go', 'The pay in the posting, with its own button', function (h) { ATSPostingPay.mount(h, 'Buyer\nPay: $24.50 - $29.00 per hour', { go: function () { did.push('go'); } }); }]
  ];
  STATES.forEach(function (s) {
    if (only && only !== s[0]) return;
    var box = document.createElement('div'), t = document.createElement('h2'), h = document.createElement('div');
    box.className = 'st'; box.id = s[0]; t.textContent = s[1]; h.className = 'host'; box.append(t, h); document.getElementById('demo').append(box);
    s[2](h);
  });
  window.ready = STATES.map(function (s) { return s[0]; });
})();
