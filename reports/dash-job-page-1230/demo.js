/* demo.js: the list and the host around the job page, all in this browser. Invented people and companies only.
   ?state=NAME opens a job at once, ?plan=pro, ?save=ok|slow|never|fail, ?blocks=1 fills the two mount points. */
(function () {
  var q = new URLSearchParams(location.search), host = document.getElementById('job'), list = document.getElementById('list'), page = null, now = new Date();
  function day(n) { return ATSDate.format(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n)); }
  function at(n, h, m) { return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, h, m || 0).toISOString(); }
  var RESUME = ['DANIELLE OSEI', 'HUMAN RESOURCES COORDINATOR', 'Charlotte, NC | 704-555-0188 | danielle.osei@example.com', '', 'PROFESSIONAL SUMMARY', 'Restaurant general manager moving into human resources, with 10 years in restaurant management and an HR management certificate in progress. Hires and onboards about 30 hourly employees a year and keeps the I-9 and personnel records for a staff of 42.', '', 'PROFESSIONAL EXPERIENCE', '**General Manager** | Copper Kettle Grill | Charlotte, NC\tApr 2019 - Present', '* Interview, hire and onboard about 30 hourly staff a year.', '* Keep I-9 forms, time cards and personnel files for all staff and send payroll to ADP every two weeks.', '* Handle write-ups and conflict between employees with the area manager.', '* Changed the first-week training, bringing hourly turnover down from 110% to 74% in two years.', '* Run a 120-seat restaurant with 42 employees and $2.6M in yearly sales.', '**Assistant Manager** | Copper Kettle Grill | Charlotte, NC\tJun 2016 - Mar 2019', '* Trained servers and hosts and wrote the server training checklist.', '* Closed the restaurant four nights a week and counted the drawers.', '', 'SKILLS & CERTIFICATIONS', 'Recruiting and Onboarding: Interviewing, Hiring, New Hire Orientation, Training', 'HR Records and Payroll: I-9 Forms, Personnel Files, ADP, Time Cards', 'Certifications: Human Resource Management Certificate, in progress, expected May 2027', '', 'EDUCATION', '**B.A. in Psychology** | University of North Carolina Wilmington\t2015'].join('\n');
  var LETTER = 'Dear Hiring Team,\n\nI hire and train about 30 people a year at Copper Kettle Grill, and I keep the files that go with them: I-9 forms, time cards and personnel records for a staff of 42.\n\nWhen I changed our first-week training, hourly turnover went from 110% to 74% in two years. I would like to bring that work to Larkspur Supply Co.\n\nI am finishing my HR management certificate and can start in February.\n\nThank you for your time,\nDanielle Osei';
  var POSTING = 'Human Resources Coordinator\nLarkspur Supply Co., Charlotte, NC\n\nAbout the job\nYou will help 180 warehouse and office employees from their first day on. You will report to the HR manager.\n\nWhat you will do\n- Schedule interviews and prepare offers\n- Run new hire orientation every other Monday\n- Keep I-9 forms and personnel files complete\n- Answer questions about pay, time off and benefits\n\nWhat you bring\n- 2 years in HR or in managing hourly staff\n- Experience with ADP or a similar payroll system\n- Clear, friendly writing\n\nPay: $52,000 to $58,000 a year';
  var EVIL = '<img src=x onerror="window.hacked=1"><script>window.hacked=1<\/script>';
  var made = at(-6, 9), resume = { id: 'r1', title: 'HR Coordinator, Larkspur', text: RESUME, created_at: at(-5, 10) };
  function job(id, more) { return Object.assign({ id: id, title: 'Human Resources Coordinator', company: 'Larkspur Supply Co.', place: 'Charlotte, NC', url: 'https://example.com/jobs/hr-coordinator', posting: POSTING, stage: 'saved', follow_up: null, interview_at: null, notes: '', resume: null, letter: null, created_at: made, updated_at: made }, more); }
  var JOBS = {
    'new': job('new'),
    ready: job('ready', { resume: resume }),
    applied: job('applied', { stage: 'applied', resume: resume, letter: { text: LETTER } }),
    waiting: job('waiting', { stage: 'applied', resume: resume, letter: { text: LETTER }, follow_up: day(5), notes: 'Applied on their site.\nMarisol in HR said they decide in two weeks.' }),
    today: job('today', { stage: 'applied', resume: resume, follow_up: day(0) }),
    overdue: job('overdue', { stage: 'applied', resume: resume, letter: { text: LETTER }, follow_up: day(-4), notes: 'Ask Marisol Vance about the start date.' }),
    tomorrow: job('tomorrow', { stage: 'interview', resume: resume, letter: { text: LETTER }, interview_at: at(1, 14), notes: 'Video call with Marisol Vance and the warehouse lead.\nAsk: who runs orientation today?' }),
    'interview-no-date': job('interview-no-date', { stage: 'interview', resume: resume }),
    interviewed: job('interviewed', { stage: 'interview', resume: resume, interview_at: at(-1, 10), follow_up: day(6) }),
    offer: job('offer', { stage: 'offer', resume: resume, letter: { text: LETTER }, notes: '$55,000, start Feb 1. Reply by Friday.' }),
    closed: job('closed', { stage: 'closed', resume: resume, letter: { text: LETTER }, follow_up: day(-20), notes: 'They hired from inside. Marisol said to try again in spring.' }),
    'closed-no-resume': job('closed-no-resume', { stage: 'closed' }),
    empty: { id: 'empty', title: '', company: '', place: '', url: '', posting: '', stage: 'saved', follow_up: null, interview_at: null, notes: '', resume: null, letter: null, created_at: null, updated_at: null },
    'no-company': job('no-company', { company: '', title: 'Night Shift Baker' }),
    long: job('long', { title: 'Senior Regional Human Resources Operations and Employee Relations Coordinator, Warehouse, Transportation and Retail Support (Bilingual English and Spanish, Weekend Rotation, Second Shift), Southeast Division', company: 'Larkspur Supply and Distribution Holdings Company of the Carolinas', place: 'Charlotte, Concord, Gastonia, Huntersville or Rock Hill, on site four days a week', posting: Array(30).fill(POSTING).join('\n\n'), resume: Object.assign({}, resume, { text: RESUME + '\n' + Array.from({ length: 120 }, function (_, i) { return '* Extra line ' + (i + 1) + ' of a very long work history.'; }).join('\n') }), notes: Array(12).fill('Called the front desk and left a message for the hiring manager.').join('\n') }),
    evil: job('evil', { title: EVIL, company: EVIL, place: EVIL, url: 'javascript:window.hacked=1', posting: EVIL, notes: EVIL + '</textarea>' + EVIL, resume: { id: 'r9', title: EVIL, text: EVIL + '\n* ' + EVIL, created_at: 'soon' }, letter: { text: EVIL }, follow_up: 'x', interview_at: 'y', stage: 'applied' })
  };
  window.DEMO = { jobs: JOBS, saves: [], calls: [], mode: q.get('save') || 'ok', plan: q.get('plan') || 'free', backs: 0 };
  function wait(ms, fail) { return new Promise(function (yes, no) { setTimeout(function () { fail ? no(new Error('demo')) : yes(); }, ms); }); }
  function open(id) {
    host.hidden = false;
    page = window.DEMO.page = ATSJobPage.mount(host, JOBS[id], {
      plan: DEMO.plan,
      save: function (patch) {
        DEMO.saves.push(JSON.parse(JSON.stringify(patch)));
        if (DEMO.mode === 'never') return new Promise(function () {});
        return wait(DEMO.mode === 'slow' ? 6000 : 250, DEMO.mode === 'fail').then(function () { Object.assign(JOBS[id], patch); rows(); });
      },
      tailor: function (j) { DEMO.calls.push(['tailor', j.id]); if (DEMO.mode === 'fail') return wait(100, true); },
      openResume: function (rid, format) { DEMO.calls.push(['open', rid, format]); if (DEMO.mode === 'fail') return wait(100, true); },
      remove: function (j) { DEMO.calls.push(['remove', j.id]); return wait(200, DEMO.mode === 'fail').then(function () { delete JOBS[id]; rows(); }); },
      back: function () { DEMO.backs++; list.hidden = false; host.hidden = true; page.destroy(); page = null; }
    });
    list.hidden = true;
    if (q.get('blocks')) [['[data-job-match]', 'Match with the posting'], ['[data-job-emails]', 'Emails about this job']].forEach(function (x) { var s = document.createElement('section'); s.className = 'demo-block'; s.textContent = x[1] + ' (another piece goes here)'; host.querySelector(x[0]).append(s); });
  }
  function rows() {
    var ul = list.querySelector('ul');
    Object.keys(JOBS).forEach(function (id) {
      var b = ul.querySelector('[data-id="' + id + '"]') || document.createElement('button'), j = JOBS[id];
      if (!b.isConnected) { var li = document.createElement('li'); b.type = 'button'; b.dataset.id = id; b.append(document.createElement('strong'), document.createElement('span')); b.onclick = function () { open(id); }; li.append(b); ul.append(li); }
      b.children[0].textContent = (j.title || 'Untitled job').slice(0, 80); b.children[1].textContent = 'Example: ' + id.replace(/-/g, ' ') + ' \u00b7 ' + j.stage;
    });
    ul.querySelectorAll('button').forEach(function (b) { if (!JOBS[b.dataset.id]) b.parentNode.remove(); });
  }
  rows();
  if (JOBS[q.get('state')]) open(q.get('state'));
})();
