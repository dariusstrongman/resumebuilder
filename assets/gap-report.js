// GAP_REPORT (12-29): the ATS gap report in its own space on the results page. The files show first; this asks for the report after,
// says "Checking keywords" meanwhile, tries once more by itself, and says plainly when it could not be made. The box has one height in
// every state, so nothing below it moves; only "Show details" opens more. A refresh shows the same report from this tab.
(function (root) {
  var KEEP = 'atshack:gap:', WAIT = 60000;
  var SAY = {
    none: 'Clean up has no gap report, because there is no job posting to compare with.',
    expired: 'This report is no longer stored. Your resume files are not affected.',
    failed: 'We could not finish the gap report. Your resume files are complete and not affected.'
  };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function strings(list) { return (Array.isArray(list) ? list : []).filter(function (x) { return typeof x === 'string' && x.trim(); }); }
  function valid(r) { return !!r && typeof r.score === 'number' && isFinite(r.score); }
  function kept(key) { try { var r = JSON.parse(sessionStorage.getItem(KEEP + key)); return valid(r) ? r : null; } catch (_) { return null; } }
  function keep(key, report) { try { sessionStorage.setItem(KEEP + key, JSON.stringify(report)); } catch (_) {} }
  function pause(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }

  async function ask(order) {
    var body = { mode: 'grade', gap_report: true };
    if (order.session) body.session_id = order.session;
    else { body.result_ticket = order.ticket; body.job_posting = order.job; }
    var response = await fetch(root.WEBHOOK_URL || 'https://n8n.stromation.com/webhook/resume-tailor', {   // success.html has no app.js
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(WAIT) : undefined
    });
    return response.json();
  }
  // { report } or { say, retry }
  async function fetchReport(order) {
    var tries = 0, polls = 0;
    for (;;) {
      var answer = null;
      try { answer = await ask(order); } catch (_) {}
      if (answer && valid(answer.gap_report)) return { report: answer.gap_report };
      if (answer && answer.none) return { say: SAY.none };
      if (answer && answer.expired) return { say: SAY.expired };
      if (answer && answer.pending && polls++ < 20) { await pause(3000); continue; }
      if (answer && answer.stop) return { say: SAY.failed + ' Write to contact@atshack.com and we will look at it.' };
      if (++tries > 1) return { say: SAY.failed, retry: true };
      await pause(1500);
    }
  }

  function chips(title, words, kind) {
    var row = el('div', 'gap__row'), box = el('div', 'gap__chips');
    row.append(el('h4', '', title));
    if (words.length) words.forEach(function (w) { box.append(el('span', 'gap__chip gap__chip--' + kind, w)); });
    else box.append(el('span', 'gap__plain', kind === 'bad' ? 'None found.' : 'None of the posting’s skills by name.'));
    row.append(box);
    return row;
  }

  // options: result (the finished order), session (Stripe session of a paid order)
  function mount(host, options) {
    var result = options.result || {}, gap = result.gap || {};
    var order = { session: options.session || '', ticket: gap.ticket || '', job: gap.job || '' };
    var key = order.session || order.ticket || options.key || '';
    var number = ++mount.count;
    host.className = 'gap';
    host.setAttribute('aria-labelledby', 'gap-title-' + number);
    host.hidden = false;
    var top = el('div', 'gap__top'), mark = el('div', 'gap__mark'), text = el('div', 'gap__text'), more = el('div', 'gap__more');
    var title = el('h3', 'gap__title', 'ATS gap report'), line = el('p', 'gap__line'), counts = el('p', 'gap__counts');
    var button = el('button', 'gap__button');
    title.id = 'gap-title-' + number;
    button.type = 'button';
    line.setAttribute('role', 'status');
    more.id = 'gap-more-' + number;
    more.hidden = true;
    text.append(title, line, counts);
    top.append(mark, text, button);
    host.replaceChildren(top, more);

    function state(name, message) {
      host.dataset.state = name;
      host.removeAttribute('data-open');
      line.textContent = message;
      line.title = '';
      counts.textContent = '';
      mark.replaceChildren();
      button.hidden = true;
      button.onclick = null;
      button.removeAttribute('aria-expanded');
      more.hidden = true;
      more.replaceChildren();
    }
    function show(report) {
      var matched = strings(report.skills_matched), missing = strings(report.skills_missing), wins = strings(report.recommendations);
      state('ready', report.summary || 'Your resume compared with the posting.');
      line.title = line.textContent;
      mark.append(el('b', '', String(Math.round(report.score))), el('span', '', 'of 100'));
      counts.textContent = matched.length + ' matched, ' + (missing.length ? missing.length + ' still missing: ' + missing.join(', ') : 'none missing');
      more.append(chips('Matched', matched, 'good'), chips('Still missing', missing, 'bad'));
      if (wins.length) {
        var row = el('div', 'gap__row'), list = el('ol');
        wins.forEach(function (w) { list.append(el('li', '', w)); });
        row.append(el('h4', '', 'Quick wins'), list);
        more.append(row);
      }
      button.hidden = false;
      button.textContent = 'Show details';
      button.setAttribute('aria-expanded', 'false');
      button.setAttribute('aria-controls', more.id);
      button.onclick = function () {
        more.hidden = !more.hidden;
        host.toggleAttribute('data-open', !more.hidden);   // the whole sentence shows with the details
        button.textContent = more.hidden ? 'Show details' : 'Hide details';
        button.setAttribute('aria-expanded', String(!more.hidden));
      };
      if (key) keep(key, report);
    }
    async function run() {
      state('checking', 'Checking keywords. Your files are ready, so there is no need to wait.');
      var got = await fetchReport(order);
      if (got.report) return show(got.report);
      state('failed', got.say);
      if (got.retry) {
        button.hidden = false;
        button.textContent = 'Try again';
        button.onclick = function () { run(); title.setAttribute('tabindex', '-1'); title.focus({ preventScroll: true }); };
      }
    }
    var ready = valid(result.ats_report) ? result.ats_report : key ? kept(key) : null;
    if (ready) show(ready);
    else if (order.session || order.ticket) run();
    else state('failed', SAY.expired);
  }
  mount.count = 0;
  root.ATSGapReport = { mount: mount };
})(window);
