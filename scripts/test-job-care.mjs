// assets/job-care.js: who the newest employer is, and the signs of a fake job. Invented people and postings.      node scripts/test-job-care.mjs
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import '../assets/job-care.js';
// the apply server has the same file letter for letter (apply-runner/src/job-care.js, test/job-care.mark). After a change here: run with --mark, copy the file and the mark there
const MARK = new URL('./job-care.mark', import.meta.url), now = createHash('sha256').update(readFileSync(new URL('../assets/job-care.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16); if (process.argv.includes('--mark')) writeFileSync(MARK, now + '\n');
const { worksAt, signs } = globalThis.ATSJobCare; let good = 0, bad = 0;
const is = (what, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) good++; else { bad++; console.log('FAIL', what, '->', JSON.stringify(got), 'not', JSON.stringify(want)); } };
const works = (text, company, want = true) => is(`${company} | ${text.replace(/\n/g, ' / ').slice(0, 90)}`, !!worksAt(text, company), want);
const E = 'Ann Example\nDallas, TX | 555-0100\n\nEXPERIENCE\n';
const one = E + 'Store Manager | Walmart, Dallas, TX | Jan 2020 \u2013 Present\n- Hit target goals at Costco scale\n\nClerk | Kroger | 2015 - 2019\n- Worked\n\nEDUCATION\nBA, State College, 2014';
// one company, however it is written
for (const c of ['Walmart', 'Walmart Inc.', 'Wal-Mart Stores', 'The Walmart Company', 'WALMART', 'Walmart.com', "Sam's Club", 'Walmart Distribution Center']) works(one, c, c !== 'Wal-Mart Stores' ? true : true);
for (const c of ['Target', 'Costco', 'Kroger', 'Dallas Independent School District', 'State College', 'Store Manager Solutions', 'Ann Example LLC', 'Walton Foods', '']) works(one, c, false);
// the company over the title, under the title, in front of it, in a table row, and "at"
works(E + 'Brightway Foods, LLC\nShift Lead                         March 2021 - Current\n- Led', 'Brightway Foods');
works(E + 'Shift Lead\nBrightway Foods \u2022 Plano, TX \u2022 03/2021 to Present\n\u2022 Led', 'BrightWay Foods Inc');
works(E + 'Shift Lead, 2021 - Present\nThe Brightway Foods Co.\n\u2022 Led', 'Brightway Foods');
works(E + '**Shift Lead at Brightway Foods** (2021\u2013Present)\n- Led', 'Brightway Foods, Inc.');
works(E + 'Brightway Foods - Shift Lead - Since 2021\n- Led', 'Brightway Foods');
works(E + 'Crew Member, Taco Bell\n2022 \u2013 Now', 'Border Foods LLC dba Taco Bell');
works(E + 'Crew Member, Taco Bell\n2022 \u2013 Now', 'KFC');
works(E + 'RN | Kaiser Permanente | 2020 - Present', 'Kaiser Permanente Northwest');
works(E + 'Teller | Chase | 2020 - Present', 'JPMorgan Chase & Co.');
works(E + 'Sales | AT&T | 2020 - Present', 'AT&T');
works(E + 'Crew | 7-Eleven | 2020 - Present', '7 Eleven, Inc.');
works(E + "Crew | McDonald\u2019s | 2020 - Present", "McDonald's USA, LLC");
// two jobs at once: both count. A past job never does
const two = E + 'Cook | Mesa Grill | 2022 - Present\n- Cook\n\nDriver | Lyftline | 2021 - Present\n- Drive\n\nCashier | Oldco Mart | 2018 - 2021';
works(two, 'Mesa Grill'); works(two, 'Lyftline LLC'); works(two, 'Oldco Mart', false);
works(E + 'Cashier | Oldco Mart | 2018 - 2021\n- Rang up\n\nEDUCATION\nBA Business, Plains University, 2023 - Present', 'Plains University', false);
works(E + 'Cashier | Oldco Mart | 2018 - 2021', 'Oldco Mart', false);
// a word that many companies share, and a job title, are no company
works(E + 'Agent | United Airlines | 2020 - Present', 'United Rentals', false); works(E + 'Agent | United Airlines | 2020 - Present', 'United', false);
works(E + 'Marketing Manager | Oak & Co | 2020 - Present', 'Marketing Solutions', false); works(E + 'Home Health Aide | First Care | 2020 - Present', 'Home Depot', false);
works('I present reports to 2 teams now. Work to date: none', 'Reports', false);

const ids = (job) => signs(job).map(({ id }) => id), post = (text, more) => ({ title: 'Cook', company: 'Mesa Grill', url: 'https://mesagrill.com/jobs/1', text, ...more });
for (const [text, want] of [
  ['You will need to pay a refundable training fee of $50.', ['money']], ['Applicants must send a processing fee before the first day.', ['money']], ['We will mail you a check to deposit for your office supplies.', ['money']],
  ['Buy Amazon gift cards and send us the codes.', ['money']], ['Please send us a photo of your passport to begin.', ['papers']], ['Text me your bank account and routing number.', ['papers']],
  ['Contact the hiring manager on Telegram @jobs123.', ['chat']], ['Interviews are held via WhatsApp only.', ['chat']],
  // the opposite, or something else
  ['We never ask for a fee and will never contact you on Telegram.', []], ['Beware of scams. Fraudsters contact people on WhatsApp. They ask you to send your bank account number.', []], ['There is no application fee.', []], ['We pay your training fee.', []],
  ['Earn Amazon gift cards every month for good work.', []], ['You help members open bank accounts and read their account number.', []], ['Experience with WhatsApp Business API.', []], ['Direct deposit to your bank account every week.', []],
  ['Email your resume to mesagrill@gmail.com', []],
  // real wordings of honest employers that the first version hit
  ['When applying please provide your Social Security Number', []], ['You will be required to provide your Social Security Number (SSN) to conduct this background check.', []], ['Keep in contact with other team members (via Google Chat and/or phones)', []],
  ['By applying, you agree that we may contact you about your application by email and WhatsApp.', []], ['Messaging lets businesses reach and serve their customers on WhatsApp.', []], ['$250 non-refundable tuition application fee', []], ['Contractors register with the Tax Department and pay the one-time registration fee.', []], ['', []]]) is(text, ids(post(text)), want);
is('free mail, big name', ids(post('Email your resume to walmart.hr@gmail.com', { company: 'Walmart Inc.', url: 'https://careers.walmart.com/1' })), ['mail']);
is('wrong address', ids(post('Work', { company: 'Amazon', url: 'https://amazon-hiring.xyz/apply' })), ['address']); is('hiring system', ids(post('Work', { company: 'Amazon', url: 'https://boards.greenhouse.io/x/jobs/1234' })), []);
is('free page', ids(post('Work', { url: 'https://forms.gle/abc' })), ['address']);
is('pay', ids(post('', { title: 'Data Entry Clerk', pay_min: 65, pay_max: 80, pay_unit: 'hour' })), ['pay']); is('wrong unit', ids(post('', { title: 'Data Entry Clerk', pay_min: 45000, pay_unit: 'hour' })), []); is('fair pay', ids(post('', { title: 'Data Entry Clerk', pay_min: 22, pay_unit: 'hour' })), []); is('a real high one', ids(post('', { title: 'Staff Engineer', pay_min: 210000, pay_unit: 'year' })), []);
is('the mark of this file', readFileSync(MARK, 'utf8').trim(), now);
console.log(bad ? `${bad} FAIL, ${good} good` : `${good} good, all of them`); process.exit(bad ? 1 : 0);
