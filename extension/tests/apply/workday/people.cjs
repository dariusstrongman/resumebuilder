// The three invented people of ../people.cjs, with what a careful person would put on Workday, written by hand from their resume and saved answers.
// `answers`: what they saved for themselves, each with the exact question it belongs to. `right.said` holds the same by a short name, for key.cjs.
const base = require('../people.cjs');
const SPONSOR = 'Will you now or in the future require sponsorship for employment visa status (e.g., H-1B visa status, spouse visa, etc)?';
const US = ['United States of America'], CODE = ['United States of America (+1)'];
const answer = (rows) => ({ answers: rows.map(([, ask, value]) => ({ ask, answer: value })), said: Object.fromEntries(rows.map(([name, , value]) => [name, value])) });
const robin = answer([
  ['auth', 'Are you legally authorized to work in the United States?', 'Yes'], ['sponsor', SPONSOR, 'No'], ['over18', 'Are you at least 18 years of age?', 'Yes'], ['source', 'How Did You Hear About Us?', 'LinkedIn'], ['phoneType', 'Phone Device Type', 'Mobile'],
  ['street', 'Address Line 1', '12 Alder Street'], ['zip', 'Postal Code', '98402'], ['worked', 'Have you previously worked for Harbor Co?', 'No'], ['gender', 'Gender', 'I do not wish to answer'], ['convicted', 'Have you ever been convicted of a crime?', 'No'],
  ['capacity', 'Have you ever worked at Harbor Co in the following capacity:', ['I have not worked for Harbor Co in the past.']], ['neverHarbor', 'Do you currently, or have you previously, worked at Harbor Co or a company acquired by Harbor Co as an employee, contractor, consultant, or temp?', 'No, I have never worked at Harbor Co']]);
const devon = answer([
  ['auth', 'Are you legally authorized to work in the United States?', 'Yes'], ['veteran', 'Please select the veteran status which most accurately describes your status.', 'I am not a veteran'], ['disability', 'Please check one of the boxes below:', 'I do not want to answer'],
  ['source', 'How Did You Hear About Us?', 'Employee Referral'], ['terms', 'I attest that all information provided in this employment application is true, complete and accurate. Yes, I have read and consent to the terms and conditions', 'Yes'], ['speaks', 'Which languages do you speak?', ['English', 'Spanish']]]);
module.exports = {
  robin: { ...base.robin, answers: robin.answers, right: { first: ['Robin'], last: ['Vale'], email: ['robin.vale@example.com'], phone: ['2535550142'], city: ['Tacoma'], state: ['Washington'], country: US, code: CODE,
    linkedin: ['https://linkedin.com/in/robin-vale-demo'], links: ['https://linkedin.com/in/robin-vale-demo', 'https://github.com/robinvaledemo', 'https://robinvale.example.com'], resume: ['Robin-Vale.pdf'], letter: ['Robin-Vale-letter.pdf'], skills: ['Routing', 'Phone Support', 'Excel'], company: ['Fern Movers'], highest: ["Bachelor's Degree"], languages: [], said: robin.said,
    work: [{ title: 'Dispatch Coordinator', company: 'Fern Movers', place: 'Tacoma, WA', current: true, from: '3/2021', to: '', notes: 'Plans routes for nine vans and answers drivers by phone' }, { title: 'Warehouse Clerk', company: 'Juniper Freight', place: 'Olympia, WA', current: false, from: '6/2018', to: '2/2021', notes: 'Checked in 40 loads a week' }],
    schools: [{ school: 'University of Washington', degree: ["Bachelor's Degree", 'Bachelors', 'BA'], field: ['Business Administration'], from: '', to: '2018' }] } },
  // three names that can split two ways, two jobs at once, one without a month, a school the lists don't have, studies not finished, nothing saved
  ana: { ...base.ana, answers: [], right: { email: ['ana.torres@example.com'], phone: ['2175550188'], city: ['Springfield'], state: ['Illinois'], country: US, code: CODE, links: [], resume: ['resume_ana.pdf'], skills: [], languages: [], said: {},
    work: [{ title: 'Certified Nursing Assistant', company: 'Lakeside Care Home', place: 'Springfield, IL', current: true, from: '1/2022', to: '', notes: 'Cares for 12 residents a shift' }, { title: 'Home Health Aide', company: 'Kindred Hands', place: 'Springfield, IL', current: true, from: '', to: '', notes: 'Weekend visits' }],
    schools: [{ school: 'Prairie Oak College', degree: [], field: ['Nursing'], from: '', to: '2027' }] } },
  devon: { ...base.devon, answers: devon.answers, languages: [{ name: 'Spanish', fluent: true, levels: { Overall: '4 - Fluent' } }], right: { first: ['Devon'], last: ['Marsh'], email: ['devon.new@example.com'], phone: ['5125550117'], city: ['Austin'], state: ['Texas'], country: US, code: CODE,
    linkedin: ['https://www.linkedin.com/in/devon-marsh-demo'], links: ['https://www.linkedin.com/in/devon-marsh-demo'], resume: ['Devon Q Marsh.pdf'], skills: [], languages: ['Spanish'], company: [], highest: ["Master's Degree"], said: devon.said,
    work: [{ title: 'Operations Lead', company: 'Copper Kettle Foods', place: 'Dallas, TX', current: false, from: '2/2017', to: '8/2024', notes: 'Ran two shifts' }],
    schools: [{ school: 'University of Texas at Austin', degree: ['MBA'], field: [], from: '', to: '2016' }, { school: 'Texas State University', degree: ["Bachelor's Degree", 'Bachelors', 'BS'], field: ['Economics'], from: '', to: '2012' }] } }
};
