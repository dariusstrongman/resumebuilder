// The resume for one job: the edge between Autopilot and whoever makes it. Autopilot knows only these two calls, so the maker can be replaced without touching anything else.
//   order({ id, person, job: { id, title, company, place, url }, resume, resumeText, letter })   -> { ok: true }, or { ok: false } = not taken, nothing was begun and nothing costs anything
//       letter: null, or how the form takes it: { as: 'file' } or { as: 'text', max }. Autopilot calls this at most once for one job, also after a crash
//   look({ id, person })   -> { state: 'making' | 'failed' | 'unknown' } or { state: 'ready', id, person, job, resume: { name, type, base64 }, resumeText, letter: { name, type, base64, text } }
//       id, person, job: whose it is, said again by the maker. Anything that is not exactly the one we asked for is not used
// Neither call may wait for the resume itself.
import { flat } from './autopilot-rules.mjs';

const MOST = 5 * 1024 * 1024 * 4 / 3 + 4, words = (text, least, most) => typeof text === 'string' && text.trim().length >= least && text.length <= most;
// a whole file: its beginning and its end are there
function whole(file) {
  if (!file || typeof file !== 'object' || !words(file.name, 1, 150) || typeof file.base64 !== 'string' || !file.base64 || file.base64.length > MOST || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.base64)) return false;
  const data = Buffer.from(file.base64, 'base64');
  if (file.type === 'application/pdf') return /\.pdf$/i.test(file.name) && data.subarray(0, 5).toString('latin1') === '%PDF-' && data.subarray(-1024).toString('latin1').includes('%%EOF');
  if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return /\.docx$/i.test(file.name) && data.subarray(0, 4).toString('latin1') === 'PK\x03\x04' && data.subarray(-66000).includes('PK\x05\x06', 0, 'latin1');
  return false;
}
// What the maker said, against what was asked: { why } or { doc }. why: 'making' | 'failed' | 'wrong'
// want: { id, person, job, letter, before: the text of the person's own resume, last: their last name }
export function readMade(said, want) {
  if (!said || typeof said !== 'object' || said.state === 'making') return { why: 'making' };
  if (said.state !== 'ready') return { why: said.state === 'failed' || said.state === 'unknown' ? 'failed' : 'making' };
  const { id, person, job, resume, resumeText, letter } = said, wrong = { why: 'wrong' };
  if (id !== want.id || person !== want.person || String(job) !== want.job || !whole(resume) || !words(resumeText, 50, 50000)) return wrong;
  // their own resume has their last name in it, so the one made from it has it too
  const last = flat(want.last), has = (text) => ` ${flat(text)} `.includes(` ${last} `);
  if (last && has(want.before) && !has(resumeText)) return wrong;
  const file = ({ name, type, base64 }) => ({ name, type, base64 }), doc = { id, person, job: want.job, resume: file(resume), resumeText };
  if (!want.letter) return { doc };   // the form has no place for one: whatever came along stays out
  if (!letter || want.letter.as === 'file' && !whole(letter) || want.letter.as === 'text' && !words(letter.text, 20, Math.min(want.letter.max || 5000, 5000))) return wrong;
  return { doc: { ...doc, letter: want.letter.as === 'file' ? file(letter) : { text: letter.text } } };
}

// Practice and tests: nobody is asked, nothing is paid. The same resume with one more line, and a letter that says which job it is for
export const pdf = (text) => Buffer.from(`%PDF-1.4\n% ${text.replace(/[^\x20-\x7e]+/g, ' ')}\n%%EOF\n`).toString('base64');
export function madeUp() {
  const orders = new Map();
  return {
    orders,
    async order(ask) { orders.set(ask.id, ask); return { ok: true }; },
    async look({ id }) {
      const ask = orders.get(id); if (!ask) return { state: 'unknown' };
      const { person, job, resume, resumeText, letter } = ask, text = `Dear hiring team, I would like to work as ${job.title} at ${job.company}.`, type = 'application/pdf';
      return { state: 'ready', id, person, job: job.id, resume: { name: resume.name.replace(/\.\w+$/, '') + '.pdf', type, base64: pdf(`for ${job.id}`) }, resumeText: `${resumeText}\nFor ${job.title}, ${job.company}`.slice(0, 50000), ...(letter ? { letter: { name: 'Cover Letter.pdf', type, base64: pdf(`letter for ${job.id}`), text } } : {}) };
    }
  };
}
