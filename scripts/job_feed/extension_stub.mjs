// extension_stub.mjs (12-30): a stand-in for the Chrome extension in the preview, so Autopilot can be looked at. It sends nothing: every "send" is only shown.
export const STUB = `<script>window.ATS_AUTOPILOT = 1; (function () {
  var S = JSON.parse(sessionStorage.getItem('stub') || 'null') || { on: false, jobs: [], today: [] }, keep = function () { sessionStorage.setItem('stub', JSON.stringify(S)); };
  var ASK = [{ key: 'w', ask: 'Are you able to work weekends?', kind: 'yesno' }, { key: 's', ask: 'Which shift works best for you?', kind: 'choice', options: ['Days', 'Evenings', 'Nights', 'Any'] }, { key: 'v', ask: 'Will you now or in the future require sponsorship?', kind: 'yesno', private: true }, { key: 'y', ask: 'Why would you like to work with us?', kind: 'long', max: 600 }];
  window.chrome = { runtime: { sendMessage: function (id, m, cb) { var a = { ok: true };
    if (m.type === 'apply.hello') a = { ok: true, v: 1, sites: [] }; else if (m.type === 'apply.results') a = { ok: true, results: [] };
    else if (m.type === 'auto.open') { S.on = true; alert('Preview: here the extension opens its own settings page (titles, places, lowest match, most a day, companies to skip, your answers). It is now switched on.'); setTimeout(function () { document.dispatchEvent(new Event('visibilitychange')); }, 50); }
    else if (m.type === 'auto.status') a = { ok: true, on: S.on, jobs: S.jobs }; else if (m.type === 'auto.prepare') { m.applications.forEach(function (x) { if (S.today.indexOf(x.id) < 0) S.today.push(x.id); }); a.jobs = []; }
    else if (m.type === 'auto.questions') a = { ok: true, reading: 0, jobs: S.today.map(function (i, k) { return { id: i, state: 'questions', more: k === 1 }; }), questions: S.today.length ? ASK.map(function (q, k) { return Object.assign({ jobs: k % 2 ? S.today.slice(0, 1) : S.today }, q); }) : [] };
    else if (m.type === 'auto.go') { S.jobs = S.jobs.concat(S.today.map(function (i, k) { return k % 3 === 1 ? { id: i, state: 'needs you', why: 'The form asked something new on its second page.', asks: ['What hourly pay are you looking for?'] } : { id: i, state: 'sent' }; })); S.today = []; }
    else if (m.type === 'auto.start') m.applications.forEach(function (x) { S.jobs = S.jobs.filter(function (j) { return j.id !== x.id; }).concat({ id: x.id, state: 'sent' }); }); else if (m.type === 'auto.stop') { S.today = []; a.finishing = false; }
    else if (m.type === 'auto.sent') a = { ok: true, sent: { at: Date.now(), state: 'sent', resume: 'Marisol-Vega.pdf', answers: [{ ask: ASK[0].ask, answer: 'Yes' }, { ask: ASK[2].ask, answer: '', private: true }], proof: 'Preview only: nothing was sent.' } };
    keep(); setTimeout(function () { cb(a); }, 60); } } };
})();</script>`;
