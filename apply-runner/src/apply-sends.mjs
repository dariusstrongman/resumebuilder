import fs from 'node:fs';
import { plainTruth, standard } from './standing.mjs';

// "Apply" as the go-ahead for one application. This file decides when that is enough; store.claim asks it inside the step that records a send.
// Off (apply-sends.json) or any doubt: the person gets the card and presses Send, as before.
export const APPLY_WORDS = 'Pressing Apply sends this application';
// The consent: one box, once, and the application goes to its end without Check and Send. Another way to say yes than the press above, with the same doubts (below) and the same gate.
// The words stand here and nowhere else, so what is recorded is what was shown. lane.json says for which systems it counts; no file, or not named: off
export const CONSENT = { version: '2026-12-30', words: 'Apply for me without asking again. I agree that ATSHack fills in this application with my saved answers and resume and sends it to <company> for me. I confirm my answers are true, and that I accept the company\'s privacy notice linked with the job.' };
// A box that says "my information is true", and nothing else (standing.mjs reads the whole text), may be ticked under words that say so. Autopilot's say it with exactly this sentence
export const TRUTH = 'You may tick a box that says my information is true.';
export const truthIn = ({ kind, words }) => kind === 'rules' ? words.includes(TRUTH) : words.includes('I confirm my answers are true');
export const wordsFor = (company) => CONSENT.words.replace('<company>', () => company);
export const laneOf = (file) => { try { const { systems } = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(systems) ? systems : []; } catch (_) { return []; } };
// kind: job (this one), all (a setting of the person, copied when the job is added), rules (Autopilot: it brings its own words, and only our own code may say it)
export function consentOf(consent, { company, own = false }) {
  if (!consent || typeof consent !== 'object') return null;
  const { kind, version, words, rules } = consent;
  if (kind === 'rules') return own && typeof words === 'string' && words.length > 20 && words.length < 4000 && version ? { kind, version: String(version).slice(0, 40), words, rules: rules ?? null } : null;
  return ['job', 'all'].includes(kind) && version === CONSENT.version && typeof words === 'string' && words.replace(/\s+/g, ' ').trim() === wordsFor(company).replace(/\s+/g, ' ').trim() ? { kind, version, words } : null;
}
const DAY = 86400000;
// read fresh every time, so switching off counts at once. Anything but a clear "on" is off
export const isOn = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')).on === true; } catch (_) { return false; } };

// The press, as the dashboard hands it over: { at, shown, job, url }. It counts for this one job and for nothing else
export function pressOf(raw, now) {
  const { press } = raw;
  if (!press || typeof press !== 'object') return { reason: 'no-press' };
  if (press.shown !== APPLY_WORDS) return { reason: 'other-words' };
  if (press.job !== raw.id || press.url !== raw.url) return { reason: 'other-job' };
  if (!Number.isFinite(press.at) || press.at > now + 60000 || press.at <= now - DAY) return { reason: 'old-press' };
  return { press: { at: press.at, words: APPLY_WORDS } };
}
export const fresh = (press, now) => !!press && press.words === APPLY_WORDS && now - press.at < DAY;

// Questions only the person answers, also when we have an answer saved and also when the form does not insist
const HEALTH = /disab|accommodat|health|medic(al|ation|in)|pregnan|vaccin|immuni[sz]|covid|illness|injur|surger|\bdrugs?\b|marijuana|cannabis|\bthc\b|\bhiv\b|\bmental|impairment|handicap|substance|alcohol|tobacco|smok|nicotine/i;
const BACKGROUND = /convict|criminal|crime|felon|misdemeanou?r|arrest|guilty|no contest|offen[cs]e\b|indict|incarcerat|\bjail|\bprison|(pending|criminal) charges|charged with|\bdwi\b|\bdui\b|driving (record|history)|(traffic|moving) violation|(court|restraining) order|probation|parole|background[ -](check|screen|investigation)|sex offender|terminated|discharged|\bfired\b|asked to resign|bankrupt|credit (check|history|report)|lawsuit|security clearance/i;
const IDENTITY = /gender|\bsex\b|sexual|pronoun|transgender|lgbt|\brac(e|ial)\b|ethnic|hispanic|latin[oax]|veteran|military|armed forces|religio|\bage\b|birth|\b(18|21|eighteen|twenty[- ]one)\b[^.?]{0,20}(older|over|years)|marital|national origin|nationality|citizen|immigration|\bvisa\b|social security|\bssn\b|passport|licen[cs]e (number|no\b|#)|government[- ]issued|proof of identity|maiden name|\bphoto(graph)?\b|selfie/i;
const PERMIT = /authori[sz](ed|ation) to work|(legally|lawfully) (able|eligible|permitted|allowed|authori[sz]ed|work)|eligible to work|sponsor/i, WHICH = /citizen|\b(which|what|type)\b[^?]{0,40}\b(visa|status|permit)|immigration status/i;
export function aboutThem(words) {
  // "May you work here?" and "Do you need a sponsor?" with a saved yes or no are plain facts of the application. Which status somebody has is not
  const text = PERMIT.test(words) && !WHICH.test(words) ? words.replace(/\bvisa\b|\bimmigration\b/gi, ' ') : words;
  return HEALTH.test(text) ? 'health' : BACKGROUND.test(text) ? 'background' : IDENTITY.test(text) ? 'identity' : '';
}

const flat = (text) => String(text || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const CLOSED = /no longer (accepting|available|open|active)|(position|job|role|posting|requisition)( is| has been| was)? (now )?(filled|closed|expired|removed)|not accepting applications|applications (are|have) closed/i;
// "Do you accept our terms?" in a field for text is an agreement too, and a "Yes" saved for another form is no yes to this one's
const PLEDGE = /\b(do|will|would|can) you (hereby )?(agree|accept|consent|acknowledge|certify|attest|authori[sz]e|swear|declare|waive|release)\b|\bi (hereby )?(agree|accept|consent|acknowledge|certify|attest|authori[sz]e|swear|declare|waive|release)\b/i, YES = /^(yes|y|true|agreed?|accept(ed)?|ok|i\b.*)$/i;
// looks: one per page of the form, as page-more.js read it. still: the job's page, asked for once more. '' means: Apply is enough
// One rule for the questions about the person, for a hand-pressed Apply and for Autopilot alike (the coordinator's decision of 12-30).
// Under the consent such a question is no stop when it may stay empty and does: that says nothing about them. Nor when the answer is their own, to exactly this question ("answer"), or, for the
// voluntary ones (gender, veteran, disability and so on), their own setting, "decline" included. An answer about convictions and checks stays theirs, always, and so does everything that is signed
const VOLUNTARY = /disab|gender|\bsex\b|sexual|pronoun|transgender|lgbt|\brac(e|ial)\b|ethnic|hispanic|latin[oax]|veteran|military|armed forces/i, BEYOND = /accommodat|medic(al|ation|in)|pregnan|vaccin|immuni[sz]|covid|illness|injur|\bage\b|birth|citizen|national origin|social security|\bssn\b|passport/i;
export function doubt({ job, looks, still }) {
  const ours = (words) => !!job.consent?.truth && (standard({ kind: 'tick', text: words, ask: '' }) || (job.trueBoxes || []).some(({ ask, text }) => words === ask || !!words && text.startsWith(words)));
  if (!looks.length || looks.some((each) => !each)) return 'We could not read the whole form.';
  for (const { fields, unread, promises, beside = [], sign, byClick } of looks) {
    if (sign) return 'The form wants your signature.';
    if (promises.some((each) => !ours(each)) || beside.some((each) => !plainTruth(each))) return 'The form asks you to agree to something.';
    if (byClick) return 'Sending this form means agreeing to something.';
    if (unread.length) return 'There is something on the form we could not read.';
    for (const { ask, words, value, required, source } of fields) {
      const about = aboutThem(words);
      const settled = job.consent && (value ? about !== 'background' && (source === 'answer' || !!source && VOLUNTARY.test(ask) && !BEYOND.test(ask)) : !required);
      if (about && !settled) return `The form asks about your ${about}.`;
      if (source === 'answer' && PLEDGE.test(ask) && YES.test(value.trim())) return 'The form asks you to agree to something.';
      if (required && !value) return `One answer is missing: ${ask}`;
      if (value && !source) return `One answer is not from you or your resume: ${ask}`;
    }
  }
  if (!looks.some(({ page }) => ` ${flat(page)} `.includes(` ${flat(job.title)} `))) return 'The page does not show the job you picked.';
  if (!still || still.status !== 200 || !still.same) return 'We could not see that the job is still open.';
  if (CLOSED.test(still.text) || looks.some(({ page }) => CLOSED.test(page))) return 'The job looks closed.';
  return '';
}
