// Help with answers in the person's own words. SWITCHED OFF: nothing calls this yet, and without drafts: true every function says no.
//   a first draft    made only from their resume, their saved answers and the job post. Where a fact is missing it has a [blank] they fill in
//   a better wording of what they typed, offered once under the box. It never replaces anything by itself
// This stand-in makes no AI call and holds no key. A model would replace write() only; every check below stays between it and the person.
export const SWITCH = { drafts: false };

const line = (text) => String(text ?? '').replace(/\s+/g, ' ').trim(), flat = (text) => line(text).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
// the form or the post wants no AI: then nothing is offered, and they read why
const AI = '(?:a\\.?i\\.?|artificial intelligence|chat ?gpt|generative ai|gen ?ai|llms?|language models?|ai[- ]generated|ai tools?)';
const NO_AI = [new RegExp(`\\b(?:do not|don't|please do not|may not|must not|cannot|can't|never|refrain from|avoid|without)\\b[^.!?]{0,80}\\b${AI}(?![a-z])`, 'i'), new RegExp(`\\b${AI}(?![a-z])[^.!?]{0,90}\\b(?:not (?:be )?(?:allowed|permitted|accepted|considered)|prohibited|forbidden|disqualif\\w*|will be rejected|rejected)\\b`, 'i'), /\b(?:own words|written by you)\b[^.!?]{0,60}\b(?:ai|chatgpt)\b/i];
export const noAi = (...texts) => texts.some((text) => NO_AI.some((pattern) => pattern.test(line(text).replace(/[\u2018\u2019]/g, "'")))) ? 'This company asks for no AI here, so we leave this one to you.' : '';
// never help here: law, health, a signature, who somebody is
const PRIVATE = /\b(?:sign(?:ature|ed)?|initials|certify|attest|convict\w*|felony|misdemeanor|crim\w*|arrest\w*|lawsuit|legal\w*|visa|sponsor\w*|citizen\w*|immigration|disab\w*|medical\w*|health|illness|injur\w*|pregnan\w*|accommodat\w*|veteran|gender|race|ethnic\w*|religio\w*|age|date of birth|social security|salary|pay|wage|compensation|terminated|fired)\b/i;
export function mayHelp({ ask, group, input }, { form = '', post = '', on = SWITCH.drafts } = {}) {
  if (!on) return { ok: false, why: 'off' };
  const why = noAi(ask, form, post);
  if (why) return { ok: false, why };
  if (PRIVATE.test(ask)) return { ok: false, why: 'private' };
  return { ok: true, draft: group === 'words', wording: input === 'text' || input === 'long' };
}

// ---- the first draft ----
export const blanks = (text) => String(text).match(/\[[^\]]+\]/g) || [];
// The stand-in: whole lines of their resume, and a blank wherever only they know. It has no opinion about what they feel
export function write({ ask, company = '', jobs = [], answers = [] }) {
  const said = answers.find((each) => flat(each.ask) === flat(ask) && !each.company);
  if (said) return line(said.answer);
  const [job] = jobs, fact = job?.lines?.[0] ? `As ${/^[aeiou]/i.test(job.title) ? 'an' : 'a'} ${line(job.title)} at ${line(job.company)}: ${line(job.lines[0]).replace(/\.$/, '')}.` : '[one thing you did at work that fits]';
  if (/\bwhy\b|\binterest|\battract|\bmotivat/i.test(ask)) return `[Why you want this job${company ? ' at ' + line(company) : ''}, in one sentence.] ${fact}`;
  if (/\b(?:example|time when|a time|describe a|success)\b/i.test(ask)) return `${fact} [What happened, and how it ended.]`;
  return `${fact} [Anything they ask that is not in your resume.]`;
}
// What must not be in it. invented: the engine's own check (questions.js): names and numbers that stand nowhere in the sources
const FEELS = /\b(?:passion\w*|excit\w*|thrill\w*|love|loved|dream\w*|proud|honou?red|always wanted|deeply|inspir\w*|enthusias\w*|eager|believe in)\b/gi;
const MACHINE = /\u2014|\b(?:leverag\w*|spearhead\w*|delve\w*|synerg\w*|seamless\w*|robust|dynamic|fast-paced|proven track record|results-driven|i am writing to|not only\b.*\bbut also|testament|furthermore|moreover|align(?:s|ed)? (?:perfectly|with my))\b/gi;
export function problems(text, { resume = '', answers = [], post = '' }, invented) {
  const theirs = [resume, ...answers.map((each) => each.answer)].join(' '), bare = String(text).replace(/\[[^\]]+\]/g, ' ');
  const own = (word) => flat(theirs).split(' ').includes(flat(word));
  return [...invented(bare, theirs, post).map((word) => `not in your resume: ${word}`), ...(bare.match(/\d[\d,.]*%?/g) || []).filter((number) => !theirs.includes(number.replace(/[.,]$/, ''))).map((number) => `a number that is not yours: ${number}`),
    ...(bare.match(FEELS) || []).filter((word) => !own(word)).map((word) => `a feeling you did not tell us: ${word}`), ...(bare.match(MACHINE) || []).map((word) => `sounds like a machine: ${line(word)}`)];
}
// They press approve on exactly this text, for this question at this company. Any other text, question or company needs its own
export const approve = ({ ask, company, text }, at = Date.now()) => { if (!line(text)) return { error: 'empty' }; if (blanks(text).length) return { error: 'blanks', left: blanks(text) }; return { ask, company, text: String(text), at }; };
export const holds = (yes, { ask, company, text }) => !!yes?.at && yes.ask === ask && flat(yes.company) === flat(company) && yes.text === String(text);
// Autopilot: one draft without a yes and the job waits for the person
export const waits = (drafts, approved) => drafts.filter((draft) => !approved.some((yes) => holds(yes, draft))).map((draft) => draft.ask);

// ---- one better wording ----
// Spelling, small words and a few whole answers that mean exactly the same. What it can't do safely it leaves: that is where a model would come in
const SMALL = [[/\bim\b/gi, "I'm"], [/\bi\b/g, 'I'], [/\bive\b/gi, "I've"], [/\bi'm\b/g, "I'm"], [/\bi've\b/g, "I've"], [/\bdont\b/gi, "don't"], [/\bcant\b/gi, "can't"], [/\bdidnt\b/gi, "didn't"], [/\bwasnt\b/gi, "wasn't"], [/\bu\b/gi, 'you'], [/\bur\b/gi, 'your'], [/\br\b(?= you)/gi, 'are'], [/\b(cuz|because|bc) its\b/gi, "because it's"], [/\bcuz\b|\bbc\b/gi, 'because'], [/\bwanna\b/gi, 'want to'], [/\bgonna\b/gi, 'going to'], [/\balot\b/gi, 'a lot'],
  [/\bw\/ ?(?=\w)/gi, 'with '], [/\byrs\b/gi, 'years'], [/\byr\b/gi, 'year'], [/\bexp\b/gi, 'experience'], [/\basap\b/gi, 'as soon as possible'], [/\bthru\b/gi, 'through'], [/\bppl\b/gi, 'people'], [/\bmgr\b/gi, 'manager'], [/\bmon ?- ?fri\b/gi, 'Monday to Friday'], [/\bmon ?- ?sat\b/gi, 'Monday to Saturday'],
  [/\bexperiance\b/gi, 'experience'], [/\brecieve\b/gi, 'receive'], [/\bdefinately\b/gi, 'definitely'], [/\bseperate\b/gi, 'separate'], [/\bresponsable\b/gi, 'responsible'], [/\bcustumer\b/gi, 'customer'], [/\bforman\b/gi, 'foreman'], [/\bmanger\b/gi, 'manager'], [/\bshedule\b/gi, 'schedule'],
  [/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|spanish|english|french|excel)\b/g, (word) => word[0].toUpperCase() + word.slice(1)]];
const WHOLE = [[/^(?:i am |i'?m )?(?:available|free|open) 24 ?\/ ?7$/, 'I have open availability, including nights and weekends.'], [/^(?:i can (?:work|do) )?any ?(?:time|shift)s?$/, 'I can work any shift.'], [/^(?:i can start |start )?(?:right away|immediately|now|asap)$/, 'I can start right away.'], [/^(?:2|two) weeks?(?: notice)?$/, 'I can start after two weeks\' notice.']];
const NOT = /\b(?:not|no|never|none|without|n't|don't|can't|won't|didn't|wasn't)\b|n't\b/gi, count = (text, pattern) => (String(text).match(pattern) || []).length;
export function better(typed, item, how = {}) {
  const may = mayHelp(item, how), before = line(typed);
  if (!may.ok || !may.wording || before.length < 3 || before.length > 600 || /^(?:yes|no|n\/?a|none)\W*$/i.test(before) || /^[\d\s.,:$%/+-]+$/.test(before) || /@|https?:/i.test(before)) return null;
  const whole = /\b(?:start|availab\w*|shifts?|days|hours|schedule|notice)\b/i.test(item.ask) && WHOLE.find(([pattern]) => pattern.test(before.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[.!]+$/, '')));
  // two weeks answers "when can you start", and nothing about shifts
  if (whole && (/start|notice/.test(whole[1]) ? /\bstart\b|\bnotice\b/i : /\bavailab|\bshift|\bdays\b|\bhours\b|\bschedule\b/i).test(item.ask)) return { before, after: whole[1] };
  let after = before; for (const [pattern, by] of SMALL) after = after.replace(pattern, by);
  after = after.replace(/ +([.,!?])/g, '$1').replace(/([!?.,])\1+/g, '$1').replace(/(^|[.!?] )([a-z])/g, (all, gap, letter) => gap + letter.toUpperCase());
  if (/ .* /.test(after) && !/[.!?]$/.test(after)) after += '.';
  const words = (text) => flat(text).split(' ').length, digits = (text) => (text.match(/\d+/g) || []).join();
  if (digits(after) !== digits(before) || count(after, NOT) < count(before, NOT)) return null;
  // only a comma or a capital letter more is not worth a question
  return flat(after) === flat(before) && !/^[a-z]/.test(before) || after === before || words(after) > words(before) * 2 + 4 ? null : { before, after };
}
