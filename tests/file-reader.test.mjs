// Every reason a resume file cannot be read must reach the person in its own words, with the paste button (12-31: they all fell through to
// "That didn't go through. Try again in a minute.").   node --test tests/file-reader.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const window = { navigator: { onLine: true }, sessionStorage: { getItem: () => null } };
const ctx = vm.createContext({ window, navigator: window.navigator, sessionStorage: window.sessionStorage, setTimeout, clearTimeout });
vm.runInContext(src('assets/file-reader.js'), ctx);
vm.runInContext(src('assets/fail.js'), ctx);
const R = window.ATSReader, F = window.ATSFail;
const isFile = (info, what) => {
  assert.equal(info.cause, 'file', what + ' -> ' + info.title);
  assert.equal(info.act, 'paste', what);
  assert.doesNotMatch(info.title + info.line, /in a minute|didn.t go through/, what);
};

test('every key shows its own words, as an error and as plain text', () => {
  for (const key of Object.keys(R.WORDS)) for (const o of [{ free: true }, { run: true }, { paste: true }]) {
    const info = F.read(R.error(key), o);
    isFile(info, key);
    assert.equal(info.title, R.WORDS[key][0]);
  }
});
test('the reader only throws keys that have words', () => {
  const used = [...src('assets/file-reader.js').matchAll(/\berror\('([a-z]+)'/g), ...src('app.js').matchAll(/ATSReader\.error\('([a-z]+)'/g), ...src('assets/tailor-flow.js').matchAll(/ATSReader\.error\('([a-z]+)'/g)].map((m) => m[1]);
  assert.ok(used.length > 8);
  for (const key of used) assert.ok(R.WORDS[key], key);
  assert.equal(R.error('nonsense').file, 'broken');
  assert.equal(R.known(new TypeError('boom')).file, 'broken');
});
test('the older sentences are recognised too', () => {
  for (const s of ['This PDF has no readable text layer. It may be scanned. Please paste your resume text instead.', 'Please save your .doc file as .docx or PDF, or paste your text.', 'This Word file could not be read. Please paste your text instead.',
    'We could not read this file. Try saving it again, or paste your resume text.', 'Could not read the file. Try the Paste text tab.', 'We could not read your file.', 'We could not read enough text from your file.',
    'File is too large. The limit is 5 MB.', 'Please upload a PDF or Word document.', 'Save this Word file as .docx or PDF.', 'PDF reader not loaded. Try refreshing the page, or use the Paste Text tab.']) isFile(F.read(s, { free: true }), s);
  isFile(F.read(new Error('anything at all'), { free: true, file: true }), 'unknown, from a file');
});
test('a failed grade is not called a file problem', () => {
  for (const e of ['Grading failed. Try again in a moment.', 'Could not parse grader response', new SyntaxError('Unexpected token <')]) {
    const info = F.read(e, { free: true });
    assert.equal(info.cause, 'down'); assert.equal(info.act, 'retry'); assert.match(info.title, /finish your grade/);
  }
});
const PAGE = 'Warehouse lead with nine years in shipping and receiving.\nManaged a team of 12 people across two shifts and cut late orders.\nTrained new staff on scanners, forklifts and safety rules every month.\n';
test('a good page is not refused for its heading, bullets, tabs or empty lines', () => {
  assert.equal(R.jumbled('J O R D A N  E X A M P L E\n' + PAGE + 'S K I L L S\n' + PAGE), false);
  assert.equal(R.jumbled(PAGE.replace(/^/gm, '\x01 ') + PAGE.replace(/^/gm, '\x01 ')), false);
  assert.equal(R.jumbled('Jordan Example\n\n\n\n\n\nClerk\t\t\t\t\t\t2019\n\n\n\n\n\nClerk\t\t\t\t\t\t2018\n' + PAGE), false);
  assert.equal(R.jumbled(PAGE.replace(/(\S)(?=\S)/g, '$1 ')), true);
});
test('wrong kinds of file are refused before reading', () => {
  const k = (name, size = 10) => R.check({ name, size })?.file;
  assert.deepEqual([k('a.pdf'), k('A.DOCX'), k('old.doc'), k('a.txt'), k('noext'), k('r.pdf.exe'), k('a.pdf', 6 * 1024 * 1024)], [undefined, undefined, 'doc', 'type', 'type', 'type', 'size']);
});
