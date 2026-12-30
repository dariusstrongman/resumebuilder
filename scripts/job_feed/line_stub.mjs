// line_stub.mjs (12-30): a stand-in for the Chrome extension in the preview, so "Line up my 10" can be looked at. It opens and sends nothing.
// Every few seconds one more job goes through by itself, so the list can be watched.
export const LINE = `<script>window.ATS_LINEUP = 1; (function () {
  var S = JSON.parse(sessionStorage.getItem('line') || 'null') || { on: false, jobs: [], today: [], results: [], at: 0 }, ends = [['sent', 'page'], ['sent', 'person'], ['closed'], ['sent', 'page']];
  function keep() { sessionStorage.setItem('line', JSON.stringify(S)); }
  function move() {
    if (!S.on || Date.now() - S.at < 5000) return; var i = S.jobs.findIndex(function (x) { return x.now; }), e = ends[i % 4]; S.at = Date.now(); if (i < 0) { S.on = false; return; }
    S.jobs[i] = { id: S.jobs[i].id, step: e[0], by: e[1] }; if (e[0] === 'sent') S.results.push({ id: S.jobs[i].id, answer: 'sent', at: Date.now() });
    if (S.jobs[i + 1]) S.jobs[i + 1] = { id: S.jobs[i + 1].id, step: 'open', now: true, left: (i + 1) % 3 }; else S.on = false;
  }
  window.chrome = { runtime: { sendMessage: function (id, m, cb) { var a = { ok: true }; move();
    if (m.type === 'apply.hello') { a.v = 1; a.sites = ['greenhouse', 'lever', 'workday', 'icims', 'paycom', 'ukg', 'ultipro', 'adp', 'smartrecruiters', 'workable', 'ashby', 'jobvite', 'bamboohr', 'hireology', 'paylocity', 'oracle', 'taleo']; }
    else if (m.type === 'apply.results') a.results = S.results; else if (m.type === 'apply.saved') S.results = S.results.filter(function (x) { return m.ids.indexOf(x.id) < 0; });
    else if (m.type === 'lineup.start') { S = { on: true, at: Date.now(), results: [], today: [], jobs: m.applications.map(function (x, i) { return i ? { id: x.id, step: 'waiting' } : { id: x.id, step: 'open', now: true, left: 2 }; }) }; a.jobs = S.jobs.length; }
    else if (m.type === 'lineup.status') { a.on = S.on; a.jobs = S.jobs; } else if (m.type === 'lineup.focus') alert('Preview: here the window with the open application comes to the front.'); else if (m.type === 'lineup.stop') { S.on = false; S.jobs = []; }
    else if (m.type === 'auto.prepare') S.today = m.applications.map(function (x) { return x.id; });
    else if (m.type === 'auto.questions') { a.reading = 0; a.jobs = S.today.map(function (i) { return { id: i, state: 'questions' }; }); a.questions = S.today.length ? [{ key: 'w', ask: 'Are you able to work weekends?', kind: 'yesno', jobs: S.today }, { key: 's', ask: 'Which shift works best for you?', kind: 'choice', options: ['Days', 'Evenings', 'Nights', 'Any'], jobs: S.today.slice(0, 1) }] : []; }
    keep(); setTimeout(function () { cb(a); }, 60); } } };
})();</script>`;
