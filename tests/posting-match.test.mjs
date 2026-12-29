// The posting check's engine (assets/posting-match.js). Run: node --test tests/posting-match.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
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
  assert.deepEqual(names(r, 'level', 'preferred'), ['bilingual', 'spanish', 'workday']);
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
