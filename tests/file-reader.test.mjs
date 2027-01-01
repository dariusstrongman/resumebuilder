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

// ---- reading, with stand-in readers and a clock 100 times as fast
const GOODPAGE = { numPages: 1, getPage: async () => ({ getTextContent: async () => ({ items: PAGE.split('\n').map((str, i) => ({ str, height: 10, width: 300, transform: [1, 0, 0, 1, 0, 700 - i * 14] })) }) }) };
function world(pdf, word) {
  const tried = [], w = { mammoth: word && { extractRawText: async () => ({ value: word }) } };
  const document = { createElement: () => ({ remove() {} }), head: { appendChild: (s) => setTimeout(() => {
    tried.push(s.src); const n = tried.length;
    w.pdfjsLib = { GlobalWorkerOptions: {}, getDocument: () => ({ promise: pdf(n), destroy: async () => {} }) }; s.onload();
  }, 0) } };
  class FileReader { readAsArrayBuffer() { this.result = new Uint8Array([1, 2, 3, 4]).buffer; setTimeout(() => this.onload(), 0); } }
  vm.runInContext(src('assets/file-reader.js'), vm.createContext({ window: w, document, FileReader, setTimeout: (f, ms) => setTimeout(f, ms / 100), clearTimeout }));
  return { read: (name) => w.ATSReader.read({ name, size: 4 }), tried };
}
const never = new Promise(() => {});
test('mixed-up text is never handed on, so no box can be filled with it', async () => {
  await assert.rejects(world(null, PAGE.replace(/(\S)(?=\S)/g, '$1 ')).read('a.docx'), (e) => e.file === 'jumbled' && !('resumeText' in e));
});
test('a worker that never answers: the backup takes over after about 12 seconds', async () => {
  const t = world((n) => n === 1 ? never : Promise.resolve(GOODPAGE)), began = Date.now();
  assert.match((await t.read('a.pdf')).text, /forklifts/);
  assert.match(t.tried[1], /cdnjs/); assert.ok(Date.now() - began < 300, 'not the 60 second wait');
});
test('two silent workers end it, with the reader words', async () => {
  const t = world(() => never);
  await assert.rejects(t.read('a.pdf'), (e) => e.file === 'reader'); assert.equal(t.tried.length, 2);
});
