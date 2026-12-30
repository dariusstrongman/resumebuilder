// What the person settled once, at the start, so that no form stops for it again. Both are theirs to change at any time.
//   private questions   "Decline to answer" unless they chose something else, also "ask": ask me every time
//   standard boxes      ticked for them ONLY after a yes of their own, given under exactly these words. The words, the time and the choice are kept
export const PRIVATE_FACTS = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'trans', 'pronouns'];
export const STANDING_WORDS = 'Tick this standard box for me on every application: that my information is true and complete. I see it each time before I press Send.';
export const withDefaults = (facts) => ({ ...Object.fromEntries(PRIVATE_FACTS.map((id) => [id, 'decline'])), ...Object.fromEntries(Object.entries(facts || {}).filter(([, value]) => value !== '' && value !== null && value !== undefined)) });

// "what I said is true", and nothing else. The WHOLE text has to be such a sentence: a list of bad words would always miss one ("... and I live within 30 miles"),
// and that would be a statement to an employer that the person never made. A wording this does not know is one tap for the person
const V = '(?:certify|confirm|declare|attest|acknowledge|affirm)', W = '(?:information|answers|statements|application|details|responses)', S = '(?:true|accurate|correct|complete|truthful)';
const ONLY = new RegExp(`^(?:by (?:checking|ticking|selecting) this box,? )?i (?:hereby )?${V}(?: and ${V})? (?:that )?(?:(?:all|any|of|the|my|this|these|above|foregoing) )*(?:${W})(?:(?:,| and|,? or) (?:my )?${W})*` +
  `(?: (?:that )?(?:i have |i've |i )?(?:provided|given|submitted|supplied|entered|made|contained|stated)(?: by me)?)?(?: (?:in|on|with|within|above|here|herein)(?: (?:this|my|the))?(?: (?:job|employment|online))?(?: (?:application|form|resume))?)?` +
  `,? (?:is|are) ${S}(?:(?:,| and|, and) ${S})*(?: to the best of my knowledge(?: and belief)?)?$`, 'i');
const flat = (text) => String(text || '').replace(/[*\u2022]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.!]$/, '');
// a short name above the box ("Certification") may stand there, but no name that speaks of anything else
const NAME = /^[\w ]{1,40}$/, OTHER = /\b(i|my|me|you|your|consent|agree)\b|arbitrat|waiv|release|background|privacy|policy|terms|notice|signature|authori[sz]|marketing/i;
export function standard({ kind, text, ask }) {
  const box = flat(text), name = flat(ask);
  if (kind !== 'tick' || box.length > 400 || name.length > 400 || !ONLY.test(box)) return false;
  return !name || name === box || ONLY.test(name) || (NAME.test(name) && !OTHER.test(name));
}
// only under our own words, letter for letter. Anything else is no yes
export const standingOf = (raw, now = Date.now()) => raw && raw.words === STANDING_WORDS ? { on: true, words: STANDING_WORDS, at: now } : { on: false, at: now };
export const SAID = 'Yes, as you told us in My answers';
