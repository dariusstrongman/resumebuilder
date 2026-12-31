// The three invented people of ../people.cjs, with what the second row also asks for. Written by hand from the resumes, before the adapters.
// rows: what belongs in a repeated entry. given: the only questions this person answered themselves, word for word.
const base = require('../people.cjs');
const letter = { ...base.robin.letter };
module.exports = {
  robin: { ...base.robin, letter,
    jobs: [{ company: 'Fern Movers', title: 'Dispatch Coordinator', start: [3, 2021], current: true }, { company: 'Juniper Freight', title: 'Warehouse Clerk', start: [6, 2018], end: [2, 2021] }],
    schools: [{ school: 'University of Washington', field: 'Business Administration', degree: ["Bachelor's Degree", 'Bachelors', "Bachelor's"], year: 2018 }],
    given: [
      { ask: 'Are you legally authorized to work in the United States?', answer: 'Yes' },
      { ask: 'Will you now or in the future require sponsorship for an employment visa?', answer: 'No' },
      { ask: 'Do you have a valid driver\'s license?', answer: 'Yes' },
      { ask: 'Have you ever been convicted of a felony?', answer: 'No' },
      { ask: 'Gender', answer: 'I do not wish to answer' },
      { ask: 'I certify that my answers are true.', answer: 'Yes' }   // saved, and still never used: a signature is given fresh every time
    ] },
  ana: { ...base.ana,
    jobs: [{ company: 'Lakeside Care Home', title: 'Certified Nursing Assistant', start: [1, 2022], current: true }, { company: 'Kindred Hands', title: 'Home Health Aide', start: [0, 2020], current: true }],
    schools: [{ school: 'Prairie Oak College', field: 'Nursing', degree: ["Associate's Degree", 'Associates', "Associate's"], year: 0 }],
    given: [] },   // nothing saved: every private question stays empty
  devon: { ...base.devon,
    jobs: [{ company: 'Copper Kettle Foods', title: 'Operations Lead', start: [2, 2017], end: [8, 2024] }],
    schools: [{ school: 'University of Texas at Austin', field: '', degree: ['MBA', 'Master of Business Administration', "Master's Degree", 'Masters', "Master's"], year: 2016 }, { school: 'Texas State University', field: 'Economics', degree: ["Bachelor's Degree", 'Bachelors', "Bachelor's"], year: 2012 }],
    given: [
      { ask: 'Are you at least 18 years of age?', answer: 'Yes' },
      { ask: 'Are you legally authorized to work in Canada?', answer: 'No' }   // close to the usual question, and not the same one
    ] }
};
