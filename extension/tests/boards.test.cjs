// Every board, plus pages in general: is the right job read, whole and clean? Set PART=1/3 to run a third of the pages.
const { start, report, sleep } = require('./kit.cjs');
const { boards, sites, JOB, OTHER, German, Japanese } = require('./fixtures.cjs');
const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
const gov = { ...JOB, company: 'Bureau of Imaginary Harbors' };
const expect = {
  'https://www.linkedin.com/feed/': { view: 'none' },
  'https://www.indeed.com/jobs?q=none': { view: 'none' },
  'https://www.usajobs.gov/job/800000001': { job: gov, tail: 'A valid driver license is a plus, not a must.' },
  'https://careers-harborpine.icims.com/jobs/1201/dispatch-coordinator/job?in_iframe=1': { skip: true },
  'https://www.juniperstreet.example/careers/pastry-lead': { job: OTHER, tail: 'after 60 days.' },
  'https://www.nordkante.example/karriere/disponent': { job: German, tail: 'sicheren Arbeitsplatz.' },
  'https://kakuu.example/recruit/haisha': { job: Japanese, tail: 'ご応募お待ちしております。' },
  'https://careers.brightyard.example/open/2': { job: { ...OTHER, company: '' }, tail: 'after 60 days.' },
  'https://careers.brightyard.example/graph': { job: JOB },
  'https://www.indeed.com/jobs?q=dispatch&vjk=2': { job: JOB, place: 'Irving, TX', has: ['$24 - $28 an hour', 'Day shift'], not: ['Full job description', 'Other companies', 'salaries', 'Career articles', '3.1'] },
  'https://www.indeed.com/viewjob?jk=new': { job: JOB, place: 'Irving, TX', not: ['Career articles', 'Other companies'] },
  'https://www.ziprecruiter.com/jobs-search?search=yard': { job: JOB, place: 'Hutchins, TX' },
  'https://www.indeed.com/jobs?q=dispatch&l=x&vjk=button': { job: JOB, place: 'Irving, TX', has: ['$24 - $28 an hour'], not: ['3.1', 'salaries'] },
  'https://www.indeed.com/jobs?q=dispatch&l=x&vjk=twin': { job: JOB, place: 'Irving, TX', has: ['$24 - $28 an hour'], not: ['3.1', 'salaries'] },
  'https://www.indeed.com/jobs?q=dispatch&l=x&vjk=inline': { job: JOB, place: 'Irving, TX', has: ['$24 - $28 an hour'], not: ['3.1', 'salaries'] },
  'https://www.indeed.com/jobs?q=dispatch&l=x&vjk=card': { job: JOB, place: 'Irving, TX', has: ['$24 - $28 an hour'], not: ['3.1', 'salaries'] },
  'https://www.indeed.com/jobs?q=dispatch&vjk=3': { view: 'edit', job: { title: JOB.title, company: '' }, tail: 'Monday to Friday.', not: ['job 3'] },
  'https://www.unknownboard.example/find?q=dispatch': { view: 'edit', job: { title: JOB.title, company: '' }, tail: 'Monday to Friday.' },
  'https://hiring.saltmarsh.example/en-us/jobs/job/20570850': { job: JOB, tail: 'A valid driver license is a plus, not a must.', has: ['Basic qualifications\n- 2 years of experience in dispatch', 'Preferred qualifications\n'], not: ['Similar jobs', 'Night loader', 'be kind'] },
  'https://jobs.quietpear.example/en-us/details/114438158/coordinator': { job: { ...JOB, company: 'Quiet Pear' }, tail: 'A valid driver license is a plus, not a must.', has: ['Minimum Qualifications'], not: ['Submit Resume', 'About us'] },
  'https://jobs.quietpear.example/en-us/search': { view: 'none' },
  'https://www.usajobs.gov/job/800000002': { job: gov, tail: 'A valid driver license is a plus, not a must.', has: ['Duties', 'Conditions of employment'], not: ['How to apply', 'read each application', 'Help\n'] },
  'https://jobs.lever.co/harborpine': { view: 'none' },
  'https://www.linkedin.com/jobs/view/dispatch-coordinator-4400000009': { job: JOB, tail: '- Full-time, Monday to Friday.', numbered: true, has: ['1. Plan the weekly', '8. A valid driver license'], place: 'Tacoma, WA' },
  'https://news.example/how-to-write-a-resume': { view: 'none' }, 'https://shop.example/teapot': { view: 'none' }, 'https://www.brightyard.example/careers': { view: 'none' },
  'https://tiny.example/jobs/helper': { view: 'edit', job: { title: 'Shop helper', company: "Ann's Corner" }, tail: 'stop by.' },
  'https://long.example/jobs/lead': { job: { ...JOB, title: 'Program Lead' }, long: true },
  'https://www.framed.example/careers/coordinator': { view: 'framed' },
  'https://plain.example/notes': { view: 'none' },
  'https://slow.example/jobs/late': { job: { ...OTHER, company: '' }, tail: 'after 60 days.' }
};
(async () => {
  const kit = await start();
  const t = report(`boards ${part}/${parts}`);
  const urls = [...Object.keys(boards), ...Object.keys(sites)].filter((url) => !expect[url]?.skip).filter((_, i) => i % parts === part - 1);
  for (const url of urls) {
    const want = { view: 'found', job: JOB, tail: 'Monday to Friday.', ...expect[url] };
    const page = await kit.open(url);
    const popup = await kit.popup(page);
    let state = await popup.until(want.view, 2500);
    t.ok(state?.view === want.view, `${url} shows ${want.view}`, state);
    if (want.view === 'found' && state?.view === 'found') {
      const company = state.company.split(' \u00b7 ')[0];
      t.ok(state.title === want.job.title && (company === want.job.company || (!want.job.company)), `${url} title and company`, state);
      if (want.place) t.ok(state.company.endsWith(want.place), `${url} place`, state);
      await popup.click('edit');
      state = await popup.state();
      const lines = state.text.split('\n');
      if (!want.long) t.ok(state.text.trim().endsWith(want.tail), `${url} reads to the end`, state.text.slice(-200));
      for (const part of want.has || []) t.ok(state.text.includes(part), `${url} has ${JSON.stringify(part)}`, state.text.slice(0, 900));
      for (const part of want.not || []) t.ok(!state.text.includes(part), `${url} leaves out ${JSON.stringify(part)}`, state.text.slice(-500));
      if (want.job !== Japanese && !want.numbered) t.ok(lines.filter((line) => /^- \S/.test(line)).length >= 5, `${url} keeps its bullets`, state.text.slice(0, 400));
      t.ok(!/Show more|\u2026 more|Voluntary self|self identification|Easy Apply|Night Shift|<[a-z]|&amp;|\n\n\n|^- ?$/m.test(state.text), `${url} has nothing extra`, state.text);
    }
    if (want.view === 'edit') t.ok(state.title === want.job.title && state.company === want.job.company && state.text.endsWith(want.tail), `${url} fields`, state);
    if (url.startsWith('https://plain')) {
      await popup.close();
      await page.evaluate(() => getSelection().selectAllChildren(document.getElementById('pick')));
      state = await (await kit.popup(page)).until('edit');
      t.ok(state.view === 'edit' && /selected/.test(state.why) && state.text.includes('Plan the weekly'), 'selected text is offered for a check', state);
    }
    // the same page, another job: always the one showing now
    if (await page.evaluate(() => typeof window.pick === 'function')) {
      const again = await kit.popup(page);
      await again.until('found');
      await page.evaluate(() => { pick(1); pick(0); pick(1); });
      const end = Date.now() + 2500;
      do { state = await again.state(); await sleep(50); } while (state.title !== OTHER.title && Date.now() < end);
      t.ok(state.title === OTHER.title && state.company.startsWith(OTHER.company) && state.text.includes('Juniper'), `${url} follows a changed job`, state);
      await page.evaluate(() => pick(0));
      await again.click('go');
      await sleep(200);
      state = await again.state();
      t.ok(kit.tailorPages().length === 0 && state.title === JOB.title && /changed/.test(state.fail), `${url} stops when the job changed before the click`, state);
    }
    await page.close();
  }
  t.ok(kit.orders.length === 0 && kit.outside.every((url) => !/atshack/.test(url)), 'nothing was sent anywhere', kit.orders);
  await kit.stop();
  t.end();
})().catch((error) => { console.error(error); process.exit(1); });
