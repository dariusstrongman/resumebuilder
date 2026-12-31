// The three invented people of ../people.cjs, plus what is right for repeated work and school entries. Written by hand from their resumes,
// before the adapters. A kind that is missing has no sure answer for that person, so any value there is wrong.
const people = require('../people.cjs');
const now = ['Currently Working Here', 'Current'];
const more = {
  robin: {
    job0Company: ['Fern Movers'], job0Title: ['Dispatch Coordinator'], job0Start: ['03/2021'], job0StartMonth: ['March'], job0StartYear: ['2021'], job0Current: now,
    job1Company: ['Juniper Freight'], job1Title: ['Warehouse Clerk'], job1Start: ['06/2018'], job1End: ['02/2021'], job1StartMonth: ['June'], job1StartYear: ['2018'], job1EndMonth: ['February'], job1EndYear: ['2021'],
    school0Name: ['University of Washington'], school0Field: ['Business Administration'], school0Year: ['2018'], school0Done: ['Yes']
  },
  ana: {   // two jobs at once; for the second only the year is known; the studies are not finished
    job0Company: ['Lakeside Care Home'], job0Title: ['Certified Nursing Assistant'], job0Start: ['01/2022'], job0StartMonth: ['January'], job0StartYear: ['2022'], job0Current: now,
    job1Company: ['Kindred Hands'], job1Title: ['Home Health Aide'], job1StartYear: ['2020'], job1Current: now,
    school0Name: ['Prairie Oak College'], school0Field: ['Nursing']
  },
  devon: {   // one job, over. The first school's subject is not written down: the second one's must not land beside it
    job0Company: ['Copper Kettle Foods'], job0Title: ['Operations Lead'], job0Start: ['02/2017'], job0End: ['08/2024'], job0StartMonth: ['February'], job0StartYear: ['2017'], job0EndMonth: ['August'], job0EndYear: ['2024'],
    school0Name: ['University of Texas at Austin'], school0Year: ['2016'], school0Done: ['Yes']
  }
};
// added after the first run: JazzHR's own wording for the MBA on Devon's resume. The run had counted this right answer as wrong
more.devon.highestEducation = [...people.devon.right.highestEducation, 'College - Master of Business Administration'];
module.exports = Object.fromEntries(Object.entries(people).map(([who, person]) => [who, { ...person, right: { ...person.right, ...more[who] } }]));
