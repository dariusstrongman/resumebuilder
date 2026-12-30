// The posting check's engine (assets/posting-match.js). Run: node --test tests/posting-match.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import '../assets/posting-match.js';

const { read, check } = globalThis.ATSPosting;
const POSTING = `Assistant Store Manager
Responsibilities
Own weekly scheduling and new hire training for a team of 20.
Lead inventory management and loss prevention. Provide a safe environment.
Requirements
- 2+ years in retail with customer service and cash handling
- Microsoft Excel required
- Express interest in growth and access to reliable transport
Preferred qualifications
- Bilingual (Spanish)
- Experience with Workday or Kronos
`;
const names = (r, k, v) => r.skills.filter((s) => s[k] === v).map((s) => s.word).sort();

test('required, preferred and mentioned follow the posting', () => {
  const r = read(POSTING);
  assert.deepEqual(names(r, 'level', 'required'), ['cash handling', 'customer service', 'microsoft excel']);
  assert.deepEqual(names(r, 'level', 'preferred'), ['bilingual', 'kronos', 'spanish', 'workday']);
  assert.ok(names(r, 'level', 'mentioned').includes('inventory management'));
});

test('plain English words are not product names', () => {
  const all = read(`${POSTING}\nWe swift and lever our way. Sage advice. You will excel in your work. it is OK, us and them. rn md`).skills.map((s) => s.word);
  for (const w of ['express', 'access', 'safe', 'swift', 'lever', 'sage', 'excel', 'rn', 'md', 'inventory']) assert.ok(!all.includes(w), w);
});

test('names that a plain word split loses', () => {
  const all = read('You must have C#, C++, .NET, R, Go, Node.js and CI/CD. Python/SQL is a plus. Knowledge of SAP.').skills.map((s) => s.word);
  for (const w of ['c#', 'c++', '.net', 'r', 'go', 'node.js', 'ci/cd', 'python', 'sql', 'sap']) assert.ok(all.includes(w), w);
});

test('a resume is compared: there, close, or missing', () => {
  const r = check(POSTING, 'Jo Lee\nServed customers with great customer service.\nManaged inventory for one store.\nExcel, POS\nTrained new hires');
  const s = Object.fromEntries(r.skills.map((x) => [x.word, x.status]));
  assert.equal(s['customer service'], 'have');
  assert.equal(s['microsoft excel'], 'have');
  assert.equal(s['inventory management'], 'near');
  assert.equal(s['loss prevention'], 'miss');
  assert.equal(s.workday, 'miss');
});

test('short forms and long forms count as the same skill', () => {
  const r = check('Requirements: AWS, CRM, RN license, Python', 'Amazon Web Services; customer relationship management; Registered Nurse; Java/Python.');
  assert.deepEqual(names(r, 'status', 'miss'), []);
});

test('Java is not JavaScript, and no resume means no verdicts', () => {
  assert.equal(check('Must know Java and SQL.', 'JavaScript and MySQL').skills.filter((s) => s.status !== 'miss').length, 0);
  assert.equal(check(POSTING, '  ').compared, false);
});

test('a posting pasted as one block still splits required from preferred', () => {
  const r = read(`We run three busy clinics in the city and our patients come first, every day of the week and every hour we are open to them. Must have BLS and medication administration. Epic is preferred. ${'We care. '.repeat(10)}`);
  assert.deepEqual(names(r, 'level', 'required'), ['bls', 'medication administration']);
  assert.deepEqual(names(r, 'level', 'preferred'), ['epic']);
});

test('a requirement line gives full certificate names, plain skills and the conditions', () => {
  const r = read('Data Center Technician II. Requirements: 3+ years working with server hardware, Linux, fiber and copper cabling, ServiceNow ticketing and Python scripting. CompTIA Network+ required. Preferred: Kubernetes, Terraform, AWS certification. Must be able to lift 50 lbs and work rotating shifts.');
  assert.deepEqual(names(r, 'level', 'required'), ['comptia network+', 'fiber and copper cabling', 'linux', 'python', 'server hardware', 'servicenow']);
  assert.deepEqual(names(r, 'level', 'preferred'), ['aws certification', 'kubernetes', 'terraform']);
  assert.deepEqual(r.asks, ['3+ years', 'lift 50 lbs', 'rotating shifts']);
  assert.ok(r.own.some((l) => l.text.includes('server hardware')));
});

test('having the tool is not having the certificate; a license by its short name is', () => {
  const one = (p, cv) => check(p, cv).skills[0].status;
  assert.equal(one('AWS certification required.', 'Built servers on AWS'), 'miss');
  assert.equal(one('CompTIA Network+ required.', 'CompTIA A+ and network support'), 'miss');
  assert.equal(one('Active RN license required.', 'Registered Nurse, Texas'), 'have');
});

// 70 postings written and marked by a person-style reader who never saw this code (12-29). Before: 24% found.
// On the last 20, scored once before any of their words were added, it found 56%. The floors only stop it from getting worse.
test('70 marked postings: finds most, adds little, and only words from the posting', () => {
  const off = new Set('and or of the a an in for with to skills skill experience certified certification certificate license certifications software systems system basic & / valid current'.split(' '));
  const tok = (s) => s.toLowerCase().replace(/[’']s\b/g, '').replace(/[^a-z0-9+#&./-]+/g, ' ').replace(/[-/]/g, ' ').split(' ').map((w) => w.replace(/^[.]+|[.]+$/g, '').replace(/(?<=\w{3})s$/, '')).filter((w) => w && !off.has(w));
  const same = (f, g) => {
    const a = new Set(tok(f)), b = new Set(tok(g)), n = [...a].filter((x) => b.has(x)).length;
    if (!a.size || !b.size) return f.toLowerCase() === g.toLowerCase();
    if (/,| and | or |\//.test(g) && n === a.size) return true;
    if (/,| and | or |\//.test(f) && n === b.size) return true;
    if ([...b].some((x) => /[+\d]/.test(x) && !a.has(x)) && n === a.size && a.size < b.size) return false;
    return n / a.size >= 0.5 && n / b.size >= 0.5;
  };
  let gold = 0, hit = 0, shown = 0, extra = 0;
  for (const p of JSON.parse(readFileSync(new URL('./postings.json', import.meta.url), 'utf8'))) {
    const found = read(p.text).skills.map((s) => s.label), flat = p.text.toLowerCase().replace(/\s+/g, ' ');
    gold += p.skills.length; hit += p.skills.filter((g) => found.some((f) => same(f, g.name))).length;
    shown += found.length; extra += found.filter((f) => !p.skills.some((g) => same(f, g.name))).length;
    for (const f of found) assert.ok(flat.includes(f.toLowerCase().replace(/\s+/g, ' ')), `"${f}" is not in posting ${p.id}`);
  }
  assert.ok(hit / gold >= 0.84, `found ${hit} of ${gold}`);
  assert.ok(extra / shown <= 0.16, `added ${extra} of ${shown}`);
});

test('a 20,000 character paste is read quickly', () => {
  for (const text of ['install repair and test the big old heavy rusty '.repeat(420), 'Requirements: ' + 'experience with alpha beta, gamma and delta, '.repeat(440), 'A'.repeat(20000), 'must have Alpha Beta Gamma '.repeat(740)]) {
    const t0 = performance.now();
    read(text.slice(0, 20000));
    assert.ok(performance.now() - t0 < 1500, `${Math.round(performance.now() - t0)} ms`);
  }
});

// Kept from the old keyword tool's tests (G-14, G-15).
test('accents stay whole; "R&D" is not R; plain "go" is not Go', () => {
  const es = read('Buscamos gestión de proyectos y comunicación. La gestión del equipo y la comunicación importan.').words.map((w) => w.word);
  assert.ok(es.includes('gestión') && es.includes('comunicación') && !es.includes('gesti'));
  const all = (t) => read(t).skills.map((s) => s.word);
  assert.ok(!all('Requirements: lead the R&D group and plan the research budget.').includes('r'));
  assert.ok(!all('Requirements: go to market strategy and go live with the new launch plan.').includes('go'));
});
