// test-editor-parse.mjs (12-10): the editor must NEVER silently drop a line of a saved resume.
// Runs RC.textToResume + RC.plainText over synthetic fixtures of every format seen in the 72 real saved resumes
// (plain ALL CAPS headings, "* " bullets, **bold** job/degree lines, "**Label:** a, b" skills) plus every other
// heading/bullet dress a resume can come in, and a seeded shuffle of all of them. Fails if any input line has a word
// that is missing from the rendered document. Synthetic text only; no customer data.   Run: node scripts/test-editor-parse.mjs
import { createRequire } from 'node:module';
const RC = createRequire(import.meta.url)('../assets/editor/resume-core.js');
let fail = 0, n = 0;
// a section heading with nothing under it is not content, so it is not required to appear
const isHead = l => /^(#+\s*)?\**\s*(professional summary|summary|professional experience|work experience|experience|skills|education|certifications|volunteer work|projects)\s*:?\**$/i.test(l);
const words = s => String(s).toLowerCase().match(/[a-z0-9]+/g) || [];
// returns the input lines that did not make it into the rendered document (a skills "Label:" prefix under 24 chars is the editor's own rule, so it is not counted)
function dropped(text) {
  const out = new Set(words(RC.plainText(RC.textToResume(text))));
  const lost = [];
  String(text).split('\n').map(s => s.trim()).filter(Boolean).forEach((l, i) => { if (i === 0) return; if (isHead(l)) return; const w = words(l); if (w.length && !w.every(x => out.has(x))) lost.push(l); });
  return lost;
}
const check = (name, text) => { n++; const lost = dropped(text); if (lost.length) { fail++; console.log('FAIL', name, '- dropped', lost.length, 'line(s), e.g.', JSON.stringify(lost[0])); } else console.log('ok  ', name); };

const body = (head, bul, boldJobs) => {
  const J = (t, o) => boldJobs ? `**${t}**${o ? ' | ' + o : ''}` : t + (o ? '\n' + o : '');
  return ['Jordan Avery', 'Operations Coordinator', 'Austin, TX | jordan@example.test | 555-010-0100', '',
    head('PROFESSIONAL SUMMARY'), 'Coordinator with 6 years scheduling freight and managing carrier relationships.', '',
    head('EXPERIENCE'), J('Operations Coordinator', 'Northline Freight | Austin, TX | 2021 - Present'),
    bul + 'Scheduled 40+ daily pickups across 3 regional carriers', bul + 'Cut late dispatches from 12% to 4% in one year',
    J('Office Assistant', 'Brightway Dental | Austin, TX | 2018 - 2021'), bul + 'Managed front desk for 2 dentists and 60 patients a week', '',
    head('SKILLS'), bul + 'Excel, Google Workspace, carrier portals, scheduling', '',
    head('CERTIFICATIONS'), bul + 'Certified Logistics Associate | Example Institute | 2020', '',
    head('EDUCATION'), boldJobs ? '**A.A. Business** | Lone Star College | 2018' : 'A.A. Business\nLone Star College | 2018', '',
    head('VOLUNTEER WORK'), bul + 'Food bank driver, weekends'].join('\n');
};
const heads = { caps: h => h, bold: h => `**${h}**`, md: h => '## ' + h.charAt(0) + h.slice(1).toLowerCase(), colon: h => h.charAt(0) + h.slice(1).toLowerCase() + ':', title: h => h.split(' ').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ') };
for (const [hn, hf] of Object.entries(heads)) for (const bul of ['* ', '- ', '\u2022 ']) for (const bold of [true, false]) check(`headings=${hn} bullets="${bul.trim()}" ${bold ? 'bold job lines' : 'plain job lines'}`, body(hf, bul, bold));

// the real saved-resume shape, literally (the one all 72 rows share): caps headings, "* " bullets, **bold** titles, **Label:** skills
check('real shape: caps + "* " + **bold** + **Label:** skills', ['Jordan Avery', 'Operations Coordinator | Austin, TX | jordan@example.test', '', 'PROFESSIONAL SUMMARY', 'Coordinator with 6 years in freight.', '', 'PROFESSIONAL EXPERIENCE',
  '**Operations Coordinator** | Northline Freight | Austin, TX | 2021 - Present', '* Scheduled 40+ daily pickups', '* Cut late dispatches from 12% to 4%', '**Office Assistant** | Brightway Dental | 2018 - 2021', '* Managed the front desk', '',
  'SKILLS', '**Systems:** Excel, Google Workspace, carrier portals', '**Languages:** English, Spanish', '', 'EDUCATION', '**A.A. Business** | Lone Star College | 2018', '', 'CERTIFICATIONS', '* Certified Logistics Associate | Example Institute | 2020'].join('\n'));

// edge cases that used to vanish
check('no headings at all', 'Jordan Avery\nOperations Coordinator\n\n**Operations Coordinator, Northline Freight** (2021-present)\n* Scheduled 40+ daily pickups\n* Cut late dispatches\n\n* Excel and Google Workspace');
check('text before the first heading', 'Jordan Avery\nOperations Coordinator\n\n* Scheduled 40+ daily pickups\n**Side note in bold**\nSOMETHING UNKNOWN\n* Item under an unknown heading');
check('bullets before any job line in EXPERIENCE', 'Jordan Avery\nOperations Coordinator\n\nEXPERIENCE\n* A bullet with no job above it\nPlain job title line\nCompany | Austin | 2020 - 2021\n* Did the work');
check('education with bullets and extra lines', 'Jordan Avery\nOperations Coordinator\n\nEDUCATION\n* A.A. Business, Lone Star College\n* Honors list, 2 semesters\nRelevant coursework: logistics');
check('summary written as bullets', 'Jordan Avery\nOperations Coordinator\n\nSUMMARY\n* Six years in freight\n* Strong with carriers');
check('only a name and a title', 'Jordan Avery\nOperations Coordinator');

// long skill lines (12-24 review): two or more labelled skill lines keep every word, and a second save changes nothing
{
  const long = ['Jordan Avery', 'Software Engineer', '', 'SKILLS', '**Programming Languages:** Python, Java, JavaScript, TypeScript, Go, Rust, Ruby, Scala, Perl, Kotlin, Swift, C++, C#, PHP, Haskell, Elixir, Clojure',
    '**Tools and Platforms:** Docker, Kubernetes, Terraform, Ansible, Jenkins, GitHub Actions, AWS, Azure, GCP, Datadog, Grafana, Prometheus, Kafka, Redis, Postgres, MySQL'].join('\n');
  const once = RC.cleanData(RC.textToResume(long)).data, twice = RC.cleanData(JSON.parse(JSON.stringify(once))).data;
  const text = RC.plainText(once), lost = ['Perl', 'Scala', 'Postgres', 'MySQL', 'Programming Languages', 'Tools and Platforms'].filter(w => !text.includes(w));
  n++; if (lost.length || JSON.stringify(once) !== JSON.stringify(twice)) { fail++; console.log('FAIL long skill lines - lost', lost, 'second save identical:', JSON.stringify(once) === JSON.stringify(twice)); } else console.log('ok   long skill lines kept whole and saved twice identically');
}

// class check: a seeded shuffle of every line kind in every dress must never lose a line
let seed = 12345; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
const pool = ['PROFESSIONAL SUMMARY', '**SUMMARY**', '## Summary', 'Experience:', 'EXPERIENCE', '**EXPERIENCE**', 'Work Experience', 'SKILLS', '**Skills**', 'EDUCATION', '**EDUCATION**', 'CERTIFICATIONS', 'VOLUNTEER WORK', 'PROJECTS',
  '**Operations Coordinator** | Northline Freight | Austin, TX | 2021 - Present', '**Dispatcher**', 'Plain Job Title', 'Acme Corp | Dallas, TX | Mar 2020 - Present', '* Scheduled pickups', '- Cut late dispatches', '\u2022 Managed the desk',
  '**Systems:** Excel, Google Workspace', 'A plain sentence about the work.', 'Austin, TX | jordan@example.test', '', '', '**A.A. Business** | Lone Star College | 2018', 'Lone Star College | 2018'];
let shuffled = 0, shuffleBad = 0;
for (let r = 0; r < 600; r++) { const L = ['Jordan Avery', 'Operations Coordinator']; for (let k = 3 + rnd(14); k > 0; k--) L.push(pool[rnd(pool.length)]); const lost = dropped(L.join('\n')); shuffled++; if (lost.length) { shuffleBad++; if (shuffleBad <= 3) console.log('  shuffle drop', JSON.stringify(lost[0]), 'in', JSON.stringify(L.slice(2))); } }
n++; if (shuffleBad) { fail++; console.log('FAIL shuffle:', shuffleBad, 'of', shuffled, 'random resumes lost a line'); } else console.log('ok   shuffle: ' + shuffled + ' random resumes, no line lost');
console.log(fail ? `${fail} of ${n} FAILED` : `all ${n} passed`); process.exit(fail ? 1 : 0);
