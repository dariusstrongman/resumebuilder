// What the person settled once, at the start, so that no form stops for it again. Both are theirs to change at any time.
//   private questions   "Decline to answer" unless they chose something else, also "ask": ask me every time
//   standard boxes      ticked for them ONLY after a yes of their own, given under exactly these words. The words, the time and the choice are kept
export const PRIVATE_FACTS = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'trans', 'pronouns'];
export const STANDING_WORDS = 'Tick these standard boxes for me on every application: that my information is true and complete, and that I have read the company\'s privacy notice. I see each one before I press Send.';
export const withDefaults = (facts) => ({ ...Object.fromEntries(PRIVATE_FACTS.map((id) => [id, 'decline'])), ...Object.fromEntries(Object.entries(facts || {}).filter(([, value]) => value !== '' && value !== null && value !== undefined)) });

// "what I said is true" and "I have read the notice". Not a fact about them ("I have the correct license") and no consent ("I consent to the processing")
const SAY = /\b(certif(y|ies)|confirm|declare|attest|acknowledge|affirm)\b/i, WHAT = /\b(information|answers|statements|application|details|responses)\b/i, SO = /\b(true|accurate|correct|truthful)\b/i;
const NOTICE = /\bprivacy (policy|notice|statement)\b|\bdata protection notice\b/i, SEEN = /\b(have |has )?(read|reviewed)\b|\backnowledge\b/i, MORE = /\b(consent|agree|accept|permission|allow)\b/i, FACT = /\bI (am|can|have (?!(read|reviewed|provided|given|submitted|supplied|entered|made)\b)|will|possess|hold|meet)\b/i;
// Anything here, in the box's own text, and the person reads and ticks it themselves
const HEAVY = /arbitrat|waiv|class action|jury|release|background|investigat|credit (report|check)|consumer report|drug|alcohol|polygraph|medical|examination|non-?compet|non-?solicit|confidential|indemnif|liab(le|ility)|at-?will|terminat|dismiss|perjury|penalt|prosecut|legal(ly)? (binding|action)|sign(ed|ature|ing)\b|\bsms\b|text messag|phone calls?|marketing|newsletter|talent (pool|community)|future (opportunit|opening|position|role)|share (my|your)|third part|contact (my|your)|(former|previous|current) employer|reference|authori[sz]e|only applicant|myself|personally (complet|fill|wrot)|without (the )?(help|assistance|use)|artificial|\bAI\b|\bbots?\b|automat|salary|relocat/i;
export function standard({ kind, text, ask }) {
  const all = `${ask}\n${text}`;
  return kind === 'tick' && all.length <= 1500 && !HEAVY.test(all) && !MORE.test(all) && !FACT.test(all) && (SAY.test(all) && WHAT.test(all) && SO.test(all) || NOTICE.test(all) && SEEN.test(all));
}
// only under our own words, letter for letter. Anything else is no yes
export const standingOf = (raw, now = Date.now()) => raw && raw.words === STANDING_WORDS ? { on: true, words: STANDING_WORDS, at: now } : { on: false, at: now };
export const SAID = 'Yes, as you told us in My answers';
