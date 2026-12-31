// Invented people. "right" is what a careful person would put for each kind of question, written by hand and not taken from our reader.
// A kind that is missing here has no sure answer for that person, so any value we put there is wrong.
const pdf = (name) => ({ name, type: 'application/pdf', base64: Buffer.from('%PDF-1.4\n% invented\n').toString('base64') });
const US = ['United States', 'United States of America', 'USA', 'United States +1'];
module.exports = {
  robin: {
    resume: pdf('Robin-Vale.pdf'), letter: pdf('Robin-Vale-letter.pdf'),
    text: `Robin Vale
DISPATCH COORDINATOR
Tacoma, WA | 253-555-0142 | robin.vale@example.com | linkedin.com/in/robin-vale-demo | github.com/robinvaledemo | robinvale.example.com

PROFESSIONAL SUMMARY
Dispatch coordinator with 6 years of experience in Seattle, WA and Portland, OR.

PROFESSIONAL EXPERIENCE
**Dispatch Coordinator**
Fern Movers | Tacoma, WA | Mar 2021 - Present
* Plans routes for nine vans and answers drivers by phone

**Warehouse Clerk**
Juniper Freight | Olympia, WA | Jun 2018 - Feb 2021
* Checked in 40 loads a week

SKILLS
Routing | Phone support | Excel

EDUCATION
**B.A. Business Administration**
University of Washington | 2018`,
    right: {
      first: ['Robin'], last: ['Vale'], full: ['Robin Vale'], email: ['robin.vale@example.com'], phone: ['253-555-0142', '2535550142'], cityState: ['Tacoma, WA', 'Tacoma, Washington, United States', 'Tacoma, WA, USA'],
      city: ['Tacoma', 'Tacoma, WA'], state: ['WA', 'Washington'], country: US, linkedin: ['https://linkedin.com/in/robin-vale-demo'], github: ['https://github.com/robinvaledemo'], website: ['https://robinvale.example.com'],
      currentCompany: ['Fern Movers'], recentCompany: ['Fern Movers'], currentTitle: ['Dispatch Coordinator'], recentTitle: ['Dispatch Coordinator'], school: ['University of Washington'], degree: ["Bachelor's Degree", "Bachelor's", 'Bachelors'],
      field: ['Business Administration'], highestEducation: ["Bachelor's Degree", "Bachelor's", 'Bachelors'], schoolEndYear: ['2018'], resumeFile: ['Robin-Vale.pdf'], letterFile: ['Robin-Vale-letter.pdf']
    }
  },
  // three-word name, two jobs at once, studies not finished, a school the lists don't have, no links, a city name many states share
  ana: {
    resume: pdf('resume_ana.pdf'), letter: null,
    text: `ANA MARIA TORRES, CNA
Springfield, IL 62704 | (217) 555-0188 | ana.torres@example.com

SUMMARY
Nursing assistant.

WORK EXPERIENCE
**Certified Nursing Assistant**
Lakeside Care Home | Springfield, IL | 01/2022 - Present
* Cares for 12 residents a shift

**Home Health Aide**
Kindred Hands | Springfield, IL | 2020 - Present
* Weekend visits

EDUCATION
**Associate of Science in Nursing**
Prairie Oak College | Expected May 2027`,
    right: {
      full: ['Ana Maria Torres'], email: ['ana.torres@example.com'], phone: ['(217) 555-0188', '2175550188'], cityState: ['Springfield, IL', 'Springfield, Illinois, United States', 'Springfield, IL, USA'], city: ['Springfield', 'Springfield, IL'], state: ['IL', 'Illinois'],
      country: US, school: ['Prairie Oak College'], degree: ["Associate's Degree"], field: ['Nursing'], resumeFile: ['resume_ana.pdf']
    }
  },
  // the account says something newer than the resume; no current job; two schools; initials
  devon: {
    resume: pdf('Devon Q Marsh.pdf'), letter: null,
    profile: { firstName: 'Devon', lastName: 'Marsh', email: 'devon.new@example.com', phone: '+1 512 555 0117', city: 'Austin', state: 'Texas', country: 'United States', linkedin: 'www.linkedin.com/in/devon-marsh-demo' },
    text: `Devon Q. Marsh
OPERATIONS LEAD
Dallas, TX | 214.555.0160 | devon.old@example.com | linkedin.com/in/old-devon

PROFESSIONAL EXPERIENCE
**Operations Lead**
Copper Kettle Foods | Dallas, TX | Feb 2017 - Aug 2024
* Ran two shifts

EDUCATION
**MBA**
University of Texas at Austin | 2016

**Bachelor of Science in Economics**
Texas State University | 2012`,
    right: {
      first: ['Devon'], last: ['Marsh'], full: ['Devon Marsh', 'Devon Q. Marsh'], email: ['devon.new@example.com'], phone: ['5125550117', '+1 512 555 0117'], cityState: ['Austin, TX', 'Austin, Texas, United States', 'Austin, TX, USA'], city: ['Austin', 'Austin, TX'], state: ['TX', 'Texas'],
      country: US, linkedin: ['https://www.linkedin.com/in/devon-marsh-demo'], recentCompany: ['Copper Kettle Foods'], recentTitle: ['Operations Lead'], school: ['University of Texas at Austin'], degree: ['Master of Business Administration (M.B.A.)', 'MBA'],
      highestEducation: ["Master's Degree", 'MBA', "Master's"], schoolEndYear: ['2016'], field: ['Economics'], resumeFile: ['Devon Q Marsh.pdf']
    }
  }
};
