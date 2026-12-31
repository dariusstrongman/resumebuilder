/* next-job.js (12-30): "Paste your next job" under a finished resume. The resume is already there; one paste and one press lead to the pay step.
   With uses left on a code, or Pro, the order runs without a payment (the Tailor page decides that, as always). Nothing is sent from here.
   ATSNextJob.mount(box, { resume, email, code, left }) - resume: the person's own text; code and left: a pack code that still has uses. */
(function () {
  var MIN = 50, MAX = 20000;
  function mount(box, order) {
    if (!box || !order || !(order.resume || '').trim() || !window.ATSHandoff) return false;
    var covered = order.code && order.left > 0;
    box.className = 'next-job';
    box.innerHTML = '<h2 id="nextJobTitle">Paste your next job</h2><p id="nextJobSub">Your resume is already loaded.' + (covered ? ' This one uses your code, ' + Number(order.left) + ' left.' : '') + '</p>'
      + '<label class="sr" for="nextJobText">Job posting</label><textarea id="nextJobText" rows="5" placeholder="Paste the full job posting here." aria-describedby="nextJobSub nextJobErr" autocomplete="off" spellcheck="false"></textarea>'
      + '<p id="nextJobErr" class="next-job__err" role="alert" hidden></p><button type="button" class="btn btn--navy">Tailor for this job' + (covered ? '' : ' &middot; $1.00') + '</button>';
    var text = box.querySelector('textarea'), error = box.querySelector('.next-job__err'), button = box.querySelector('button');
    var say = function (words) { error.textContent = words; error.hidden = !words; if (words) text.focus(); };
    var reader = window.ATSReadLink ? ATSReadLink.mount(text, { asks: 'Paste the full job posting, or its link.' }) : null;      // assets/read-link.js; null while it is off
    text.addEventListener('input', function () { say(''); });
    button.addEventListener('click', function () {
      var job = text.value.trim();
      if (job.replace(/https?:\/\/\S+/g, '').trim().length < MIN) return say(reader && reader.words() ? reader.words() : /https?:\/\//.test(job) ? 'Paste the text of the posting. We can’t open links.' : 'Paste the full posting: title, duties and requirements.');
      if (job.length > MAX) return say('That is over 20,000 characters. Paste only the posting.');
      button.disabled = true;
      if (window.ATSAnalytics) ATSAnalytics.track('sell_click', { offer: 'next_job' });
      window.ATSHandoff.putTailor({ source: 'workspace', workspace: true, mode: 'tailor', promo: covered ? order.code : '', job: job, resumeText: order.resume, email: order.email || '', cover: false, pages: order.pages === '2' ? '2' : '1', at: Date.now() })
        .then(function () { location.assign('/tailor.html#from-home'); });
      setTimeout(function () { button.disabled = false; }, 20000);
    });
    box.hidden = false;
    if (window.ATSAnalytics) ATSAnalytics.track('sell_shown', { offer: 'next_job' });
    return true;
  }
  window.ATSNextJob = { mount: mount };
})();
