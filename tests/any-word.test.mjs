// A posting or a resume holds every word there is. A list asked with such a word must not answer with JavaScript's own names (12-30:
// a real posting with "constructor" in it stopped the Resume-to-Job Check). Run: node --test tests/any-word.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import '../assets/posting-match.js';

const at = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const WORDS = Object.getOwnPropertyNames(Object.prototype);   // constructor, toString, valueOf, __proto__, hasOwnProperty ...
const spell = (w) => [w, w.toLowerCase(), w.toUpperCase(), w[0].toUpperCase() + w.slice(1)];
const posting = (w) => `${w}\nRequirements\n- ${w}\n- Experience with ${w}, Excel and ${w} software\n- ${w} certification required, ${w} license preferred\n- 2+ ${w} of ${w} (${w})\n- ${w} skills: ${w}/${w}\n`;
const resume = (w) => `Jordan Avery\njordan@example.com\n${w}\nExperience\n${w}, ${w} Company, ${w} 2020 - ${w} 2023\n- ${w} the ${w} for 12 people in Excel\nSkills\n${w}, Excel, ${w}\n${w.toUpperCase()}\n`;

test('Resume-to-Job Check', () => {
  const { check, read } = globalThis.ATSPosting;
  const plain = check(posting('widget'), resume('widget'));
  for (const word of WORDS) for (const w of spell(word)) {
    const r = check(posting(w), resume(w));
    assert.ok(read(posting(w)).skills.every((s) => typeof s.word === 'string' && typeof s.count === 'number' && s.count > 0), w);
    assert.ok(r.skills.every((s) => typeof s.label === 'string' && ['have', 'near', 'miss'].includes(s.status)), w);
    assert.equal(r.skills.find((s) => s.word === 'microsoft excel' || s.word === 'excel').status, plain.skills.find((s) => s.word === 'microsoft excel' || s.word === 'excel').status, w);
    assert.ok(r.words.every((x) => typeof x.word === 'string' && Number.isInteger(x.count)), w + ' ' + JSON.stringify(r.words));
  }
});

test('length advice on the Tailor page', () => {
  const ctx = vm.createContext({ Date, URLSearchParams });
  vm.runInContext(at('../assets/job-ad-detect.js') + '\n' + at('../assets/page-advice.js'), ctx);
  const say = (w) => { const r = ctx.judgeResumeLength(resume(w).repeat(3), '2026-12-29'); return [r?.level, r?.words, r?.years, r?.jobs]; };
  for (const word of WORDS.filter((w) => !w.startsWith('_'))) assert.deepEqual(say(word), say('Widgetmaker'), word);
});

test('resume bullet analyzer', () => {
  const page = at('../resume-bullet-analyzer.html'), script = page.match(/<script>((?:(?!<\/script>)[^])*getElementById\('rbaBtn'\)[^]*?)<\/script>/)[1];
  const els = {}, el = () => ({ style: {}, classList: { add() {}, remove() {} }, on: {}, addEventListener(t, f) { this.on[t] = f; }, scrollIntoView() {} });
  const document = { createElement: () => ({ set textContent(v) { this.innerHTML = String(v); } }), getElementById: (id) => els[id] || (els[id] = el()), querySelectorAll: () => [], addEventListener() {} };
  vm.runInContext(script, vm.createContext({ document, window: {}, ATSNeed: { say() {}, clear() {} } }));
  for (const w of WORDS) { els.rbaInput.value = `${w} the ${w} for 12 people`; els.rbaBtn.on.click(); assert.match(els.rbaResults.innerHTML, /rba-badge [a-z]+">\d+</, w); }
});
