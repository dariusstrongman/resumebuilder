// What the person settled once, at the start, so that no form stops for it again. Both are theirs to change at any time.
//   private questions   "Decline to answer" unless they chose something else
//   standard boxes      ticked for them ONLY after a yes of their own, given under exactly these words. The words, the time and the choice are kept
export const PRIVATE_FACTS = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'trans'];
export const STANDING_WORDS = 'Tick these standard boxes for me on every application: that my information is true and complete, and that I have read the company\'s privacy notice. I see each one before I press Send.';
export const withDefaults = (facts) => ({ ...Object.fromEntries(PRIVATE_FACTS.map((id) => [id, 'decline'])), ...Object.fromEntries(Object.entries(facts || {}).filter(([, value]) => value !== 'ask' && value !== '')) });

const TRUE = /\b(true|accurate|correct|complete|truthful)\b/i, PRIVACY = /\bprivacy (policy|notice|statement)\b|\bdata protection notice\b|processing of my personal (data|information)/i;
// Anything here, in the box's own text, and the person reads and ticks it themselves
const HEAVY = /arbitrat|waiv|class action|jury|release|background|investigat|credit (report|check)|consumer report|drug|alcohol|polygraph|medical|examination|non-?compet|non-?solicit|confidential|indemnif|liab(le|ility)|at-?will|terminat|dismiss|perjury|penalt|prosecut|legal(ly)? (binding|action)|sign(ed|ature|ing)\b|\bsms\b|text messag|phone calls?|marketing|newsletter|talent (pool|community)|future (opportunit|opening|position|role)|share (my|your)|third part|contact (my|your)|(former|previous|current) employer|reference|authori[sz]e|only applicant|myself|personally (complet|fill|wrot)|without (the )?(help|assistance|use)|artificial|\bAI\b|\bbots?\b|automat|salary|relocat/i;
export function standard({ kind, text, ask }) {
  const all = `${ask}\n${text}`;
  return kind === 'tick' && all.length <= 1500 && (TRUE.test(all) || PRIVACY.test(all)) && !HEAVY.test(all);
}
// only under our own words, letter for letter. Anything else is no yes
export const standingOf = (raw, now = Date.now()) => raw && raw.words === STANDING_WORDS ? { on: true, words: STANDING_WORDS, at: now } : { on: false, at: now };
export const SAID = 'Yes, as you told us in My answers';
