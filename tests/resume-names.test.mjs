// node tests/resume-names.test.mjs : what a resume is called when nobody named it (assets/saved-resumes.js). Invented people only.
// The latest job title comes from the resume's own words or not at all: a wrong name is the worst answer.
import fs from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({}); ctx.window = ctx; ctx.document = { addEventListener() {} };
vm.runInContext(fs.readFileSync(new URL('../assets/saved-resumes.js', import.meta.url), 'utf8'), ctx);
const A = ctx.ATSSavedResumes; let bad = 0, n = 0;
const same = (name, got, want) => { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('FAIL', name, '\n   got ', JSON.stringify(got), '\n   want', JSON.stringify(want)); } };
const cv = (body, head = 'JOB') => `RILEY EXAMPLE\n${head}\nDallas, TX | riley@example.com\n\nPROFESSIONAL SUMMARY\nAn operations manager at heart.\n\nPROFESSIONAL EXPERIENCE\n${body}\n\nEDUCATION\n**Teacher Certificate** | Invented College\t2027`;
const T = [
  ['our own layout', '**Operations Manager** | Larkspur Supply Co. | Dallas, TX\tJan 2021 to Present\n* Led 12 people.\n**Shift Lead** | Oakhollow\t2016 to 2020', 'Operations Manager'],
  ['nurse', '**RN, ICU** | Redfern Medical\t2022 to Present\n* Charge nurse on nights', 'RN'],
  ['nurse, all capitals', '**REGISTERED NURSE** | REDFERN MEDICAL\t2022 to Present', 'Registered Nurse'],
  ['driver', '**CDL A TRUCK DRIVER** | Juniper Freight\t2019 to Present', 'CDL A Truck Driver'],
  ['office', '**it support specialist II** | Copperline\t03/2020 to 05/2024', 'IT Support Specialist II'],
  ['abbreviations that spell nothing stay', '**HVAC AND BMS TECHNICIAN** | Copperline\t2020 to 2024', 'HVAC and BMS Technician'],
  ['the operating room', '**OR NURSE** | Redfern\t2020 to 2024', 'OR Nurse'],
  ['of, and', '**DIRECTOR OF SALES AND MARKETING** | Redfern\t2020 to 2024', 'Director of Sales and Marketing'],
  ['a department after a comma', '**Director, Operations** | Redfern\t2020 to 2024', 'Director, Operations'],
  ['the job that ended last, not the one that stands first', '**Cashier** | Tidewater\t2015 to 2017\n* a\n**Store Manager** | Tidewater\t2018 to Present\n* b', 'Store Manager'],
  ['two current jobs: the first', '**Barista** | A\t2022 to Present\n* a\n**Tutor** | B\t2021 to Present', 'Barista'],
  ['months count', '**Server** | A\tMar 2024 to May 2024\n* a\n**Host** | B\tJun 2024 to Aug 2024', 'Host'],
  ['company first', 'Larkspur Supply Co., Dallas, TX\t2020 to Present\nWarehouse Supervisor\n* a', 'Warehouse Supervisor'],
  ['company first, on one line', '**Larkspur Supply Co.** | Fleet Manager | Dallas\t2020 to Present', 'Fleet Manager'],
  ['plain with commas', 'Warehouse Lead, Pinecrest Goods, 2021 to 2026\nLed a team of 12 and cut picking errors.', 'Warehouse Lead'],
  ['title at company', 'Shift Lead at Juniper Freight, 2020 to Present', 'Shift Lead'],
  ['two jobs in one', '**Owner/Operator** | Self\t2020 to Present', 'Owner/Operator'],
  ['no dates at all: the first', '**Line Cook** | Maple & Main\n* a\n**Dishwasher** | Maple & Main', 'Line Cook'],
  ['very long', '**Senior Regional Director of Enterprise Customer Implementation and Support Operations** | A\t2020 to Present', 'Senior Regional Director of Enterprise Customer Implementation and Support Operations'],
  ['the latest cannot be read: an older one is not used', '**Larkspur Supply Co.** | Dallas\t2022 to Present\n* a\n**Cashier** | Tidewater\t2015 to 2017', ''],
  ['company only', '**Larkspur Supply Co.** | Dallas\t2022 to Present', ''],
  ['a sentence is not a title', 'Worked with the store manager\n* helped the supervisor', ''],
  ['a bullet is not a title', '* Warehouse Manager of the year', ''],
  ['the boss is not the person: Supervisor:', '**Team Member** | Tidewater\t2020 to Present\nSupervisor: Dana Lee\n* a', ''],
  ['the boss is not the person: Reports to:', '**Customer Service** | Tidewater\t2020 to Present\nReports to: Store Manager\n* a', ''],
  ['another language', '**Leiter Einkauf** | Larkspur GmbH\t2020 to Present', '']
];
for (const [name, body, want] of T) same(name, A.latestTitle(cv(body)), want);
same('no work section', A.latestTitle('RILEY EXAMPLE\nOPERATIONS MANAGER | LOGISTICS\n\nSKILLS\nExcel, Team Lead'), '');
same('volunteer work is not a job', A.latestTitle('RILEY EXAMPLE\n\nVOLUNTEER EXPERIENCE\n**Coach** | Club\t2020 to Present'), '');
same('headings in other dress', A.latestTitle('Riley Example\n\n**Work Experience**\nAssembler | A | 2020 to 2022\n\n## Education\n**Teacher** | B\t2024'), 'Assembler');
for (const odd of ['', null, undefined, 42, 'A'.repeat(90000), ('**' + 'a '.repeat(99) + '**\t2020\n').repeat(300), 'EXPERIENCE\n' + 'a, '.repeat(9000), 'EXPERIENCE\n' + ('Aa '.repeat(30) + '| 2020\n').repeat(300)]) { const t = performance.now(); same('odd input gives nothing', A.latestTitle(odd), ''); const ms = performance.now() - t; if (ms > 60) { bad++; console.log('SLOW', ms, String(odd).slice(0, 30)); } }

// ---- the whole name, on the Jobs tab (nameOf) and in the list (describe): the same words
const NURSE = cv('**RN** | Redfern\t2022 to Present'), NONE = 'RILEY EXAMPLE\n\nSKILLS\nExcel', AD = 'Come and join a friendly team.\n\nAbout Maple & Main\nMaple & Main is hiring. Maple & Main is an equal opportunity employer. We have good benefits and a warm kitchen.';
let id = 0; const row = (x) => ({ id: 'r' + ++id, created_at: '2026-12-20T15:04:00Z', target_role: null, target_company: null, title: null, ...x });
const both = (name, x, text, ad, main, second) => { const r = row(x); if (text !== undefined) A.learn([{ id: r.id, tailored_resume_text: text, job_description: ad }]); const a = A.nameOf(r), b = A.describe(r); same(name, [a.main, a.sub, b.main, b.about], [main, second, main, second]); };
both('Resume cleanup', { title: 'Resume cleanup' }, NURSE, null, 'RN Resume', 'General');
both('no title saved', {}, NURSE, null, 'RN Resume', 'General');
both('nothing readable', { title: 'Resume cleanup' }, NONE, null, 'General Resume', '');
both('a posting without a job title or company', { title: 'Tailored resume' }, NURSE, 'Come and join a friendly team. Day shift, good pay.', 'RN Resume', 'Tailored');
both('neither', { title: 'Tailored resume' }, NONE, 'Come and join a friendly team.', 'Tailored Resume', '');
both('only the company is known', { title: 'Tailored resume' }, NURSE, AD, 'Resume for Maple & Main', 'Tailored');
both('the title finder echoed our own words', { title: 'Resume Cleanup', target_role: 'Resume Cleanup' }, NURSE, null, 'RN Resume', 'General');
both('the title finder answered with a sentence', { title: 'There is no job title in this posting.', target_role: 'There is no job title in this posting.' }, NURSE, null, 'RN Resume', 'General');
both('IM is a kind of doctor', { title: 'IM Physician', target_role: 'IM Physician', target_company: 'Acme' }, NURSE, null, 'IM Physician', 'Acme');
both('a machine word', { title: 'cs_live_a1b2c3d4e5f6' }, NURSE, null, 'RN Resume', 'General');
both('a typed name wins', { title: 'The one for Dana' }, NURSE, null, 'The one for Dana', '');
both('typed: "My resume" stays when nothing better is known', { title: 'My resume' }, NURSE, null, 'My resume', '');
const t = row({ title: 'Tailored resume', target_role: 'Night Shift Supervisor', target_company: 'Maple & Main' });
same('posting known: as before', [A.nameOf(t).main, A.describe(t).main, A.describe(t).about], ['Night Shift Supervisor at Maple & Main', 'Night Shift Supervisor', 'Maple & Main']);
const linked = row({ title: 'Tailored resume' }), jobs = [{ id: 'j', resume_id: linked.id, role: 'Shift Lead', company: 'Juniper Freight' }]; A.learn([{ id: linked.id, tailored_resume_text: NURSE }]);
same('it belongs to a saved job: called by that job', [A.nameOf(linked, null, jobs).main, A.describe(linked, jobs).main, A.describe(linked, jobs).about], ['Shift Lead at Juniper Freight', 'Shift Lead', 'Juniper Freight']);
const wait = row({ title: 'Resume cleanup' }); same('not read yet: said so, and read', [A.nameOf(wait).pending, A.toRead([wait, t, row({ title: 'Mine' })])], [true, [wait.id]]);
A.learn([], [wait.id]); same('the read failed: settled', [A.nameOf(wait).pending, A.nameOf(wait).main, A.toRead([wait])], [false, 'General Resume', []]);
const built = row({ title: 'Riley Example' }); A.learn([{ id: built.id, tailored_resume_text: NURSE }]); same('from the Builder, under the person\'s name', [A.nameOf(built, { [built.id]: 'Riley Example' }).main, A.nameOf(built, { [built.id]: 'Riley Example' }).sub], ['RN Resume', 'Made in the Builder']);
console.log(`${n} name checks, ${bad} failed`); process.exit(bad ? 1 : 0);
