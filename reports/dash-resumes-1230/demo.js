// The page's side of the saved resumes, played by an invented account. Open demo.html?n=4 (0, 1, 4, 80), &plan=free|pro_monthly, &fail=download,rename,remove,open,restore,
// &undo=0 (ask instead of undo), &state=loading|broken, &file=none (no PDF), &slow=ms, &bare=1 (rows as the live query sends them today, without text). Nothing leaves this computer.
(function () {
  var q = new URLSearchParams(location.search), n = q.has('n') ? +q.get('n') : 4, fail = (q.get('fail') || '').split(','), slow = +(q.get('slow') || 350), bare = q.get('bare') === '1';
  var ROLES = ['Operations Manager', 'Restaurant General Manager', 'Logistics Coordinator', 'Inventory Analyst', 'Shift Lead', 'Supply Planner', 'Fleet Manager', 'Purchasing Agent', 'Store Manager', 'Project Coordinator'];
  var FIRMS = ['Larkspur Supply Co.', 'Bright Harbor Foods', 'Juniper Freight', 'Copperline Tools', 'Maple & Main', 'Redfern Medical', 'Oakhollow Homes', 'Tidewater Paper', 'Summit Lane Outfitters', 'Fernbrook Dairy'];
  var SUMS = ['Runs day operations for a 60-person warehouse, with nine years in distribution and a steady safety record.', 'Restaurant general manager with 10 years of hiring, training and scheduling hourly teams.', 'Books loads, calls drivers and keeps customers posted across three states.', 'Counts, compares and explains stock for 300 stores, in Excel and SAP.'];
  function words(i) {
    var role = ROLES[i % 10];
    return 'RILEY EXAMPLE\n' + role.toUpperCase() + ' | ' + ['DISTRIBUTION', 'HIRING AND TRAINING', 'DISPATCH', 'STOCK CONTROL'][i % 4] + '\nDallas, TX | 555-0142 | riley@example.com\n\nPROFESSIONAL SUMMARY\n' + SUMS[i % 4] + '\n\nPROFESSIONAL EXPERIENCE\n**' + role + '** | Pinecrest Goods | Dallas, TX\tMar 2021 - Present\n* Leads a team of 12 on two shifts.\n* Cut picking errors by a third in one year.\n* Plans the weekly schedule and trains new hires.\n' + (i % 2 ? '* Reports stock and overtime to the site manager every Friday.\n' : '') + '**Team Lead** | Pinecrest Goods | Dallas, TX\tJun 2017 - Feb 2021\n* Ran the receiving dock and its records.\n* Kept 40 daily deliveries on time.\n\nSKILLS\nTools: Excel, SAP, handheld scanners\nPeople: Hiring, scheduling, safety talks\n\nEDUCATION\n**Associate degree in Business** | Invented College\t2017';
  }
  var LETTER = 'RILEY EXAMPLE\n\nDear Hiring Manager,\n\nI lead a warehouse team of 12 and would like to do the same for you. Last year we cut picking errors by a third.\n\nI would be glad to meet and talk about your day shift.\n\nBest regards,\n\nRiley Example';
  function row(i, more) { return Object.assign({ id: 'r-' + i, title: null, target_role: ROLES[i % 10], target_company: FIRMS[(i * 3) % 10], created_at: new Date(Date.UTC(2026, 11, 29, 16, 12) - i * 1.7 * 864e5).toISOString(), tailored_resume_text: words(i), cover_letter_text: i % 2 ? null : LETTER }, more); }
  // four that show the hard cases: a linked job, the same title at another firm, the person's own name, a plain "Tailored resume"
  var FOUR = [
    row(0, { target_company: null, title: 'Operations Manager', posting_text: 'Join our team! Larkspur Supply Co. is hiring an Operations Manager. Larkspur Supply Co. is an equal opportunity employer.' }),
    row(1, { target_role: 'Operations Manager', target_company: 'Bright Harbor Foods', title: 'Tailored resume', tailored_resume_text: words(0).replace(SUMS[0], SUMS[1]) }),
    row(2, { title: 'The one for Dana\u2019s referral' }),
    row(3, { title: 'Tailored resume', target_role: null, target_company: 'N/A', created_at: new Date(Date.now() - 26 * 864e5).toISOString() })
  ];
  var rows = n === 4 ? FOUR : Array.from({ length: n }, function (_, i) { return row(i); });
  if (q.get('evil')) rows = [row(0, { title: '<img src=x onerror="window.__pwn=1"><b>Name</b>', target_company: '"><script>window.__pwn=1<\/script>', tailored_resume_text: '<img src=x onerror="window.__pwn=1">\nCOOK | <b>x</b>\n* <svg onload="window.__pwn=1">' }), row(1, { title: null, target_role: 'Averyveryverylongjobtitlewithoutanyspacesatallinitwhichneverends'.repeat(2), target_company: 'A company with a remarkably long name that keeps going and going' })];
  if (bare) rows = rows.map(function (r) { return { id: r.id, title: r.title, target_role: r.target_role, target_company: r.target_company, created_at: r.created_at }; });
  var jobs = n ? [{ id: 'j-1', resume_id: rows[0].id, company: n === 4 ? 'Larkspur Supply Co.' : FIRMS[0], role: rows[0].target_role, status: 'interview' }] : [];
  var log = window.__log = [], pdf = {}, file = q.get('file');
  function wait(name, args) { log.push([name].concat(args)); return new Promise(function (ok, no) { setTimeout(function () { fail.indexOf(name) >= 0 ? no(new Error('invented failure')) : ok(); }, slow); }); }
  function base64(path) { return pdf[path] = pdf[path] || fetch(path).then(function (r) { return r.arrayBuffer(); }).then(function (b) { var s = '', u = new Uint8Array(b); for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }); }
  var shown = q.get('state') === 'loading' ? null : rows;
  window.__fail = fail; window.__rows = rows;
  var o = {
    resumes: shown, jobs: jobs, plan: q.get('plan') || 'free', failed: q.get('state') === 'broken', retry: function () { log.push(['retry']); window.list.update({ resumes: rows, failed: false }); },
    open: async function (id) {
      await wait('open', [id]); var r = rows.find(function (x) { return x.id === id; }), i = +id.slice(2);
      var a = { resume_text: r.tailored_resume_text || words(i), cover_letter_text: r.cover_letter_text || (bare && i % 2 === 0 ? LETTER : null) };
      if (file !== 'none') { a.resume_pdf_base64 = file === 'bad' ? btoa('not a pdf') : await base64('/tests/papers/' + (i % 2 ? 'one-page' : 'two-pages') + '.pdf'); if (a.cover_letter_text) a.cover_pdf_base64 = await base64('/tests/papers/letter.pdf'); }
      return a;
    },
    download: function (id, format) { return wait('download', [id, format]); },
    rename: function (id, name) { return wait('rename', [id, name]); },
    remove: function (ids) { return wait('remove', [ids]).then(function () { rows = rows.filter(function (r) { return ids.indexOf(r.id) < 0; }); return { error: null, deleted: ids, backup: ids }; }); },
    restore: function (answer, ids) { return wait('restore', [ids]); },
    tailorAgain: function (id) { log.push(['tailorAgain', id]); }, edit: function (id) { log.push(['edit', id]); }
  };
  if (q.get('undo') === '0') delete o.restore;
  window.list = ATSSavedResumes.mount(document.getElementById('host'), o);
  var nav = document.querySelector('.demo-bar');
  [['None', 'n=0'], ['One', 'n=1'], ['Four', 'n=4'], ['80', 'n=80'], ['Pro', 'n=4&plan=pro_monthly'], ['Everything fails', 'n=4&fail=download,rename,remove,open'], ['No file', 'n=4&file=none'], ['No undo', 'n=4&undo=0'], ['Loading', 'state=loading'], ['Did not load', 'state=broken'], ['Rows without text', 'n=4&bare=1']].forEach(function (x) { var a = document.createElement('a'); a.href = '?' + x[1]; a.textContent = x[0]; nav.append(a); });
})();
