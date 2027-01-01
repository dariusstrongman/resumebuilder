// Made-up grader answers for the result's check and preview. Nobody real, no server, no AI.
export const RESUME = `Dana Whitlock
Tulsa, OK | 918-555-0142 | dana.whitlock@example.com

Experience
Shift Lead, Copper Kettle Cafe, Tulsa   March 2021 - Present
- Responsible for training new staff on the register and opening routine
- Handled customer complaints
- Worked on weekly stock orders

Barista, Copper Kettle Cafe, Tulsa   2019 - 2021
- Made drinks and kept the bar clean

Skills
Microsoft Office, communication, teamwork`;
const FIX = { before: 'Responsible for training new staff on the register and opening routine', after: 'Trained new staff on the register and the opening routine', why: 'It opens with what you did, not with what you were responsible for.' };
const PROBLEMS = [
  { title: 'Duties without results', severity: 'high', quote: 'Handled customer complaints', description: 'The three Shift Lead lines say what the job was, not what came of it; add one thing that got better because of you, such as fewer stock-outs or faster openings.' },
  { title: 'No size of the team or the shop', severity: 'high', quote: 'Shift Lead, Copper Kettle Cafe, Tulsa March 2021 - Present', description: 'A reader cannot tell how big the job was. State how many people you led and how many customers came in on a busy day.' },
  { title: 'Skills anyone could list', severity: 'medium', quote: 'Microsoft Office, communication, teamwork', description: '"Communication" and "teamwork" do not tell you apart; replace them with tools and tasks you can show, such as the register system and stock ordering.' },
  { title: 'The barista job has one line', severity: 'low', quote: 'Made drinks and kept the bar clean', description: 'Two years are covered by a single line; add a second one about the busiest shift or a task you were trusted with.' },
  { title: 'Months missing on the older job', severity: 'medium', description: 'The barista job shows years only; write the month you started and the month you left.' },
  { title: 'No opening summary', severity: 'medium', description: 'The page starts with the job list; write two lines on the job you want and the experience you bring to it.' },
  { title: 'Vague wording in one line', severity: 'low', description: '"Worked on weekly stock orders" hides your part; say whether you counted, ordered or approved.' },
  { title: 'Complaints line says too little', severity: 'low', description: 'The line about complaints stops at the task; name the usual problem and how you settled it.' },
];
export const answer = (score, n, fixed = true) => ({
  score, grade: 'C', document_type: 'resume',
  summary: score >= 80 ? 'The shift lead work at Copper Kettle is clear, with real tasks and dates that hold up.' : 'Three years leading shifts at Copper Kettle come through, but the lines stop at duties.',
  strengths: ['Phone and email are easy to find', 'A promotion from barista to shift lead', 'Plain headings in the usual order'],
  issues: PROBLEMS.slice(0, n), ats_compatibility: { score: 90, notes: 'Found: name, phone, email, two jobs and a skills list.' },
  ...(fixed ? { fix: FIX } : {}),
});
// the states worth looking at: name -> [score, problems, one line fixed?]
export const CASES = { '78': [78, 4, true], '78-no-line': [78, 4, false], '35': [35, 8, true], '92': [92, 2, true], '84': [84, 4, true], two: [64, 2, false], one: [72, 1, false], none: [92, 0, false] };
