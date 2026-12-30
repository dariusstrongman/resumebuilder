/* Invented people, companies and postings for the demo page and scripts/test-job-match.mjs. */
(function (root) {
  var latest = 'Marisol Vantree\nDallas, TX | marisol@example.com\n\nSUMMARY\nWarehouse lead with 6 years in shipping and receiving.\n\nEXPERIENCE\nWarehouse Lead, Pinecrest Goods, Mar 2021 to Present\n- Led a team of 12 on the evening shift and trained new hires\n- Ran cycle counts and kept inventory accuracy at 99 percent\n- Loaded and unloaded trailers with a sit-down forklift\n- Built weekly schedules in Excel\n\nWarehouse Associate, Fernhollow Freight, Jun 2018 to Feb 2021\n- Picked and packed 140 orders a day with RF scanners\n- Checked shipping documents before each truck left\n\nEDUCATION\nHigh school diploma, Larkfield High School, 2017\n\nCERTIFICATIONS\nOSHA 10';
  var tailored = latest.replace('Ran cycle counts and kept inventory accuracy at 99 percent', 'Ran cycle counting and inventory management, with accuracy at 99 percent').replace('Loaded and unloaded trailers with a sit-down forklift', 'Loaded and unloaded trailers with a sit-down forklift, and coached safety meetings').replace('Warehouse lead with', 'Warehouse supervisor with').replace('Led a team of 12 on the evening shift and trained new hires', 'Led a team of 12 on the evening shift: scheduling, new hire training and safety training');
  var posting = 'Warehouse Supervisor\nBright Harbor Foods, Dallas, TX\n\nAbout the role\nBright Harbor Foods is looking for a supervisor to run the evening shift at our Dallas distribution center. You will lead a team of 15 and keep orders moving safely and on time.\n\nWhat you will do\n- Lead shift scheduling, safety training and new hire training\n- Own cycle counting and inventory management for the building\n- Load and unload trailers when the team needs a hand\n- Work with drivers and customers when an order is late\n- Prepare shipping documents and daily reports\n\nRequirements\n- 3+ years of warehouse experience\n- High school diploma or GED\n- Forklift certification\n- Experience with RF scanners and a warehouse management system\n- Microsoft Excel\n- Able to lift 50 lbs\n\nPreferred\n- OSHA 30\n- Bilingual (Spanish)\n- Experience with Manhattan or Blue Yonder\n\nWe offer medical insurance, paid holidays and a 401(k) match.';
  function job(more) {
    var j = { id: 'job-1', title: 'Warehouse Supervisor', company: 'Bright Harbor Foods', place: 'Dallas, TX', url: 'https://jobs.example.com/4410', posting: posting, stage: 'saved', follow_up: null, interview_at: null, notes: '', resume: null, letter: null, created_at: '2026-12-20T15:00:00Z', updated_at: '2026-12-20T15:00:00Z' };
    for (var k in more || {}) j[k] = more[k];
    return j;
  }
  var own = { id: 'r-1', title: 'Warehouse Supervisor', text: tailored, created_at: '2026-12-21T15:00:00Z' };
  var all = posting.split('\n').filter(function (l) { return l; }).join('\n') + '\n';
  // Everything on the resume, in the resume's own words.
  var easy = 'Shipping Associate\nFernbrook Dairy, Irving, TX\nWe are a family dairy with two buildings and a small, steady crew that looks after each order.\nRequirements\n- RF scanners\n- Cycle counts\n- High school diploma';
  var evil = '<img src=x onerror="window.__hit=1"><script>window.__hit=1<\/script>';
  // Each state on its own: [name, job, options].
  var states = {
    tailored: [job({ resume: own }), { resumeText: latest, earlierText: latest }],
    latest: [job(), { resumeText: latest }],
    applied: [job({ stage: 'applied' }), { resumeText: latest }],
    all: [job({ title: 'Shipping Associate', company: 'Fernbrook Dairy', posting: easy }), { resumeText: latest }],
    noresume: [job(), {}],
    noposting: [job({ posting: '' }), { resumeText: latest, onPosting: function () { return new Promise(function (r) { setTimeout(r, 300); }); } }],
    nopostinglist: [job({ posting: '', url: 'javascript:alert(1)' }), { resumeText: latest }],
    unnamed: [job({ posting: 'Front Desk Person\nCome and work with us at Oakhollow Homes. We are open every day and we like people who show up on time and care about others. Ask for Lou at the desk.\nRequirements\n- Someone who shows up and is kind to everyone who walks in' }), { resumeText: latest }],
    unsafe: [job({ title: evil, company: evil, posting: posting + '\nRequirements\n- ' + evil + ' Photoshop required\n- ' + 'Averylongword'.repeat(20) }), { resumeText: latest + '\n' + evil + ' Photoshop' }]
  };
  // 60 different postings of an ordinary length, so nothing is answered from memory.
  var TRADES = [['Warehouse Supervisor', 'cycle counting, RF scanners, forklift certification, inventory management'], ['Dental Assistant', 'digital x-rays, sterilization, four-handed dentistry, CPR certification, Dentrix'], ['Bookkeeper', 'QuickBooks, accounts payable, payroll, bank reconciliation, Microsoft Excel'], ['Line Cook', 'food safety, prep, grill, ServSafe, inventory'], ['Help Desk Technician', 'Active Directory, Windows 11, ticketing, CompTIA A+, networking'], ['Office Coordinator', 'scheduling, Outlook, data entry, invoicing, travel booking']];
  var FIRMS = ['Larkspur Supply Co.', 'Juniper Freight', 'Copperline Tools', 'Redfern Medical', 'Oakhollow Homes', 'Tidewater Paper', 'Summit Lane Outfitters', 'Fernbrook Dairy'], STAGES = ['saved', 'saved', 'applied', 'interview', 'saved', 'closed', 'offer'];
  var filler = '\nAbout us\nWe have served this town for many years. Our crew is steady, our buildings are clean and the work matters to the people who depend on it. We answer every application and we tell you where you stand.\nWhat a day looks like\nYou start with a short talk with the team, look at what is late and decide what comes first. You keep notes that the next shift can use. You ask when you are not sure. In the afternoon you check the work, close what is done and plan the next day with your lead.\n- Answer phones and greet visitors when the desk is busy\n- Keep the work area clean and safe\n- Prepare reports for the manager each week\n- Order supplies and receive deliveries\n- Train new hires on the steps of the job\n';
  function many(n) {
    return Array.from({ length: n }, function (_, i) {
      var t = TRADES[i % 6], firm = FIRMS[(i * 3) % 8], skills = t[1].split(', ');
      return job({ id: 'many-' + i, title: t[0], company: firm, stage: STAGES[i % 7], resume: i % 3 ? null : own,
        posting: i % 12 === 7 ? '' : t[0] + '\n' + firm + ', store ' + (100 + i) + filler + filler.replace(/crew/g, 'team ' + i) + 'Requirements\n- ' + (1 + i % 5) + '+ years of experience\n- High school diploma or GED\n' + skills.map(function (s) { return '- ' + s.charAt(0).toUpperCase() + s.slice(1) + '\n'; }).join('') + 'Preferred\n- Bilingual (Spanish)\n- Microsoft Office\n- Customer service\nReference number ' + (7000 + i * 13) + '.' });
    });
  }
  root.DEMO = { states: states, many: many, latest: latest, tailored: tailored, posting: posting, job: job, long: all };
})(typeof window === 'undefined' ? globalThis : window);
