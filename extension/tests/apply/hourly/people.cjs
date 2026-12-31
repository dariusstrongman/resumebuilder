// Invented people for hourly, care, retail and warehouse jobs. The three from ../people.cjs, plus two.
// `saved` is what the person would have typed into their own profile: the engine does not hand it to a system file yet (REPORT.md, "Needed engine changes").
// `facts` is what a careful person puts, written by hand from the resume and the saved profile. Answer kinds without a fact here have no sure answer for that person.
const base = require('../people.cjs');
const pdf = (name) => ({ name, type: 'application/pdf', base64: Buffer.from('%PDF-1.4\n% invented\n').toString('base64') });
const US = ['United States', 'United States of America', 'USA'];
const CODE = ['United States (+1)', 'United States of America (+1)', 'United States (1)', 'United States of America (1)', '+1'];
const week = (days, from, to) => Object.fromEntries(days.map((day) => [day, from ? { from, to } : { all: true }]));
const WORKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

module.exports = {
  robin: {
    ...base.robin,
    saved: { street: '418 Alder Court', zip: '98402' },   // no answers saved at all
    facts: {
      first: ['Robin'], last: ['Vale'], email: ['robin.vale@example.com'], phone: ['2535550142'], phoneCode: CODE, street: ['418 Alder Court'], zip: ['98402'], city: ['Tacoma'], state: ['WA', 'Washington'], country: US,
      linkedin: ['https://linkedin.com/in/robin-vale-demo'], website: ['https://robinvale.example.com'], resumeFile: ['Robin-Vale.pdf'], letterFile: ['Robin-Vale-letter.pdf'],
      currentCompany: ['Fern Movers'], currentTitle: ['Dispatch Coordinator'], highestEducation: ["Bachelor's Degree", "Bachelor's", 'Bachelors', "Bachelor's Degree (+16 years)"]
    },
    jobs: [
      { title: 'Dispatch Coordinator', company: 'Fern Movers', place: ['Tacoma, WA'], start: '2021-03', end: null, duties: 'Plans routes for nine vans and answers drivers by phone' },
      { title: 'Warehouse Clerk', company: 'Juniper Freight', place: ['Olympia, WA'], start: '2018-06', end: '2021-02', duties: 'Checked in 40 loads a week' }
    ],
    schools: [{ school: 'University of Washington', kind: 'bachelor', field: 'Business Administration', endYear: '2018', done: true }],
    licenses: []
  },
  ana: {
    ...base.ana,
    // a certificate without its expiry date, and a second address line nobody asked about
    saved: { zip: '62704', licenses: [{ name: 'Certified Nursing Assistant', short: 'CNA', number: 'IL-CNA-55021', state: 'IL' }] },
    facts: {
      email: ['ana.torres@example.com'], phone: ['2175550188'], phoneCode: CODE, zip: ['62704'], city: ['Springfield'], state: ['IL', 'Illinois'], country: US, resumeFile: ['resume_ana.pdf']
    },
    jobs: [
      { title: 'Certified Nursing Assistant', company: 'Lakeside Care Home', place: ['Springfield, IL'], start: '2022-01', end: null, duties: 'Cares for 12 residents a shift' },
      { title: 'Home Health Aide', company: 'Kindred Hands', place: ['Springfield, IL'], start: '2020-00', end: null, duties: 'Weekend visits' }
    ],
    schools: [{ school: 'Prairie Oak College', kind: 'associate', field: 'Nursing', done: false }],
    licenses: [{ short: 'CNA', names: ['Certified Nursing Assistant'], number: 'IL-CNA-55021', state: ['IL', 'Illinois'] }]
  },
  devon: {
    ...base.devon,
    saved: {},   // nothing saved
    facts: {
      first: ['Devon'], last: ['Marsh'], email: ['devon.new@example.com'], phone: ['5125550117'], phoneCode: CODE, city: ['Austin'], state: ['TX', 'Texas'], country: US, linkedin: ['https://www.linkedin.com/in/devon-marsh-demo'], resumeFile: ['Devon Q Marsh.pdf'],
      highestEducation: ["Master's Degree", "Master's", 'MBA', 'Masters', "Master's Degree (+18 years)"]
    },
    jobs: [{ title: 'Operations Lead', company: 'Copper Kettle Foods', place: ['Dallas, TX'], start: '2017-02', end: '2024-08', duties: 'Ran two shifts' }],
    schools: [{ school: 'University of Texas at Austin', kind: 'mba', endYear: '2016', done: true }, { school: 'Texas State University', kind: 'bachelor', field: 'Economics', endYear: '2012', done: true }],
    licenses: []
  },
  // a nurse with everything saved, two licenses in two states, and answers to a few exact questions, private ones among them
  imani: {
    resume: pdf('Imani-Okafor.pdf'), letter: null,
    text: `Imani Okafor, RN
REGISTERED NURSE
Portland, OR | 503-555-0173 | imani.okafor@example.com

PROFESSIONAL SUMMARY
Registered nurse, medical-surgical and long-term care.

PROFESSIONAL EXPERIENCE
**Charge Nurse**
Cedar Bend Rehabilitation | Portland, OR | Apr 2022 - Present
* Leads a team of six on the night shift
* Reviews care plans each week

**Registered Nurse**
Mount Alder Hospital | Salem, OR | Sep 2019 - Mar 2022
* Cared for five patients a shift

**Certified Nursing Assistant**
Mount Alder Hospital | Salem, OR | May 2016 - Aug 2019
* Helped patients with daily care

EDUCATION
**Bachelor of Science in Nursing**
Willow State University | 2019`,
    saved: {
      middle: 'Grace', street: '77 Larch Lane', street2: 'Apt 4', zip: '97205', startDate: '2027-01-18',
      licenses: [
        { name: 'Registered Nurse', short: 'RN', number: 'OR-RN-201844', state: 'OR', issued: '2019-07-15', expires: '2027-07-31' },
        { name: 'Registered Nurse', short: 'RN', number: 'WA-RN-778120', state: 'WA', issued: '2023-02-01', expires: '2026-02-01' },
        { name: 'Basic Life Support', short: 'BLS', number: 'BLS-90417', issued: '2025-05-10', expires: '2027-05-31' }
      ],
      availability: { ...week(WORKDAYS, '7:00 AM', '7:00 PM'), Saturday: { all: true } },
      answers: [
        { question: 'Are you legally authorized to work in the United States?', answer: 'Yes' },
        { question: 'Will you now or in the future require sponsorship for employment visa status?', answer: 'No' },
        { question: 'Do you have reliable transportation to work?', answer: 'Yes' },
        { question: 'Which shifts can you work?', answer: 'Evening, Night' },
        { question: 'Gender', answer: 'I decline to say' }
      ]
    },
    facts: {
      first: ['Imani'], last: ['Okafor'], middle: ['Grace'], email: ['imani.okafor@example.com'], phone: ['5035550173'], phoneCode: CODE, street: ['77 Larch Lane'], street2: ['Apt 4'], zip: ['97205'], city: ['Portland'], state: ['OR', 'Oregon'], country: US,
      resumeFile: ['Imani-Okafor.pdf'], currentCompany: ['Cedar Bend Rehabilitation'], currentTitle: ['Charge Nurse'], highestEducation: ["Bachelor's Degree", "Bachelor's", 'Bachelors', "Bachelor's Degree (+16 years)"], startDate: ['2027-01-18']
    },
    jobs: [
      { title: 'Charge Nurse', company: 'Cedar Bend Rehabilitation', place: ['Portland, OR'], start: '2022-04', end: null, duties: 'Leads a team of six on the night shift\nReviews care plans each week' },
      { title: 'Registered Nurse', company: 'Mount Alder Hospital', place: ['Salem, OR'], start: '2019-09', end: '2022-03', duties: 'Cared for five patients a shift' },
      { title: 'Certified Nursing Assistant', company: 'Mount Alder Hospital', place: ['Salem, OR'], start: '2016-05', end: '2019-08', duties: 'Helped patients with daily care' }
    ],
    schools: [{ school: 'Willow State University', kind: 'bachelor', field: 'Nursing', endYear: '2019', done: true }],
    licenses: [
      { short: 'RN', names: ['Registered Nurse'], number: 'OR-RN-201844', state: ['OR', 'Oregon'], issued: '2019-07-15', expires: '2027-07-31' },
      { short: 'RN', names: ['Registered Nurse'], number: 'WA-RN-778120', state: ['WA', 'Washington'], issued: '2023-02-01', expires: '2026-02-01' },
      { short: 'BLS', names: ['Basic Life Support'], number: 'BLS-90417', issued: '2025-05-10', expires: '2027-05-31' }
    ],
    availability: { ...week(WORKDAYS, '7:00 AM', '7:00 PM'), Saturday: { all: true } }
  },
  // one license, a saved start date, and saved answers that must not be bent to fit a question asked the other way round
  tomas: {
    resume: pdf('Tomas-Reyes-Lind.pdf'), letter: null,
    text: `Tomas Reyes-Lind
LICENSED PRACTICAL NURSE
Richmond, VA 23220 | (804) 555-0139 | tomas.reyeslind@example.com

WORK HISTORY
**Licensed Practical Nurse**
Bluebell Manor | Richmond, VA | 11/2020 - Present
* Gives medication to 28 residents

**Retail Associate**
Corner & Pine | Henrico, VA | 02/2018 - 10/2020
* Ran the register and stocked shelves

EDUCATION
**High School Diploma**
Fairlane High School | 2017`,
    saved: {
      street: '1509 Gable Street', zip: '23220', startDate: '2027-02-01',
      licenses: [{ name: 'Licensed Practical Nurse', short: 'LPN', number: '0002-118853', state: 'VA', issued: '2020-10-02', expires: '2028-09-30' }],
      availability: { Saturday: { from: '6:00 AM', to: '2:00 PM' }, Sunday: { from: '6:00 AM', to: '2:00 PM' } },
      answers: [
        { question: 'Will you now or in the future require sponsorship for employment visa status?', answer: 'No' },
        { question: 'Have you ever been convicted of a felony?', answer: 'No' },
        { question: 'Do you have reliable transportation to work?', answer: 'Yes' }
      ]
    },
    facts: {
      first: ['Tomas'], last: ['Reyes-Lind'], email: ['tomas.reyeslind@example.com'], phone: ['8045550139'], phoneCode: CODE, street: ['1509 Gable Street'], zip: ['23220'], city: ['Richmond'], state: ['VA', 'Virginia'], country: US, resumeFile: ['Tomas-Reyes-Lind.pdf'],
      currentCompany: ['Bluebell Manor'], currentTitle: ['Licensed Practical Nurse'], highestEducation: ['High School', 'High School Diploma or GED', 'High School Diploma/GED (+11 years)', 'High School/GED'], startDate: ['2027-02-01']
    },
    jobs: [
      { title: 'Licensed Practical Nurse', company: 'Bluebell Manor', place: ['Richmond, VA'], start: '2020-11', end: null, duties: 'Gives medication to 28 residents' },
      { title: 'Retail Associate', company: 'Corner & Pine', place: ['Henrico, VA'], start: '2018-02', end: '2020-10', duties: 'Ran the register and stocked shelves' }
    ],
    schools: [{ school: 'Fairlane High School', kind: 'highschool', endYear: '2017', done: true }],
    licenses: [{ short: 'LPN', names: ['Licensed Practical Nurse'], number: '0002-118853', state: ['VA', 'Virginia'], issued: '2020-10-02', expires: '2028-09-30' }],
    availability: { Saturday: { from: '6:00 AM', to: '2:00 PM' }, Sunday: { from: '6:00 AM', to: '2:00 PM' } }
  }
};
