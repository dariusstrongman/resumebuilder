// What the person settled once, at the start, so that no form stops for it again. Both are theirs to change at any time.
//   private questions   exactly what they chose, "I do not want to answer" and "ask me every time" included. Nothing chosen: left empty when the form allows it, asked when it does not
//   standard boxes      ticked for them ONLY after a yes of their own, given under exactly these words. The words, the time and the choice are kept
export const PRIVATE_FACTS = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'trans', 'pronouns'];
export const STANDING_WORDS = 'Tick this standard box for me on every application: that my information is true and complete. I see it each time before I press Send.';
// Until 12-30 "decline" stood there without anybody having chosen it. So it only counts when the page says the person picked it themselves (picked); any other is as if nothing was chosen
export const chosenOnly = (facts, picked) => Object.fromEntries(Object.entries(facts || {}).filter(([id, value]) => value !== '' && value !== null && value !== undefined && (picked === true || value !== 'decline' || !PRIVATE_FACTS.includes(id))));

// What came with this press goes over what was saved before. A private question they left empty here stays empty: an older choice never comes back through it
export function together(kept, said) {
  const old = chosenOnly(kept?.facts, kept?.picked), now = said?.facts || {};
  for (const id of PRIVATE_FACTS) if (said?.picked === true || Object.hasOwn(now, id) && !now[id]) delete old[id];
  return { ...old, ...chosenOnly(now, said?.picked) };
}

// "what I said is true", and nothing else. The WHOLE text has to be such a sentence: a list of bad words would always miss one ("... and I live within 30 miles"),
// and that would be a statement to an employer that the person never made. A wording this does not know is one tap for the person
const V = '(?:certify|confirm|declare|attest|acknowledge|affirm)', W = '(?:information|answers|statements|application|details|responses)', S = '(?:true|accurate|correct|complete|truthful)';
const ONLY = new RegExp(`^(?:by (?:checking|ticking|selecting) this box,? )?i (?:hereby )?${V}(?: and ${V})? (?:that )?(?:(?:all|any|of|the|my|this|these|above|foregoing) )*(?:${W})(?:(?:,| and|,? or) (?:my )?${W})*` +
  `(?: (?:that )?(?:i have |i've |i )?(?:provided|given|submitted|supplied|entered|made|contained|stated)(?: by me)?)?(?: (?:in|on|with|within|above|here|herein)(?: (?:this|my|the))?(?: (?:job|employment|online))?(?: (?:application|form|resume))?)?` +
  `,? (?:is|are) ${S}(?:(?:,| and|, and) ${S})*(?: to the best of my knowledge(?: and belief)?)?$`, 'i');
const flat = (text) => String(text || '').replace(/[*\u2022]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[.!]$/, '');
// a short name above the box may stand there, but only one of these. "Drug free workplace" or "At will employment" would give the tick another meaning
const NAME = /^(?:(?:applicant|candidate|application|final|your)(?:'s)? )?(?:certification|certify|acknowledge?ment|attestation|declaration|confirmation|confirm|verification|statement|statement of (?:truth|accuracy)|(?:truth|accuracy|truthfulness)(?: of (?:your |the |my )?(?:information|application|answers))?)$/i;
export function standard({ kind, text, ask }) {
  const box = flat(text), name = flat(ask);
  if (kind !== 'tick' || box.length > 400 || name.length > 400 || !ONLY.test(box)) return false;
  return !name || name === box || ONLY.test(name) || NAME.test(name);
}
// only under our own words, letter for letter. Anything else is no yes
export const standingOf = (raw, now = Date.now()) => raw && raw.words === STANDING_WORDS ? { on: true, words: STANDING_WORDS, at: now } : { on: false, at: now };
export const SAID = 'Yes, as you told us in My answers';
