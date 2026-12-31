// What the person settled once, at the start, so that no form stops for it again. Both are theirs to change at any time.
//   private questions   exactly what they chose, "I do not want to answer" and "ask me every time" included. Nothing chosen: left empty when the form allows it, asked when it does not
//   standard boxes      ticked for them ONLY after a yes of their own, given under exactly these words. The words, the time and the choice are kept
export const PRIVATE_FACTS = ['gender', 'race', 'hispanic', 'veteran', 'disability', 'orientation', 'trans', 'pronouns'];
export const STANDING_WORDS = 'Tick this standard box for me on every application: that my information is true and complete. I see it each time before I press Send.';
// Until 12-30 "decline" stood there without anybody having chosen it. So it only counts when the page says the person picked it themselves (picked); any other is as if nothing was chosen
export const chosenOnly = (facts, picked) => Object.fromEntries(Object.entries(facts || {}).filter(([id, value]) => value !== '' && value !== null && value !== undefined && (picked === true || value !== 'decline' || !PRIVATE_FACTS.includes(id))));

// What came with this press goes over what was saved before. A private question they left empty here stays empty: an older choice never comes back through it
// Nor does it through a choice that does not count (a "decline" nobody picked)
export function together(kept, said) {
  const old = chosenOnly(kept?.facts, kept?.picked), now = said?.facts || {};
  for (const id of PRIVATE_FACTS) if (said?.picked === true || Object.hasOwn(now, id)) delete old[id];
  return { ...old, ...chosenOnly(now, said?.picked) };
}

// ---- an answer they emptied stays empty: also in the answers saved by their question, and in what already stands in the line ----
const none = (value) => value === undefined || value === null || value === '' || Array.isArray(value) && !value.length;
// Wide on purpose: a word too many only means one more question for them, a word too few brings back what they emptied. assets/apply.js knows the same words (OWN), scripts/test-private-words.mjs holds the two together
const ABOUT = [[/\bgender\b|\bsex\b|\bg[eé]nero\b|\b(?:fe)?males?\b|\b(?:wo)?m[ae]n\b|\bnon-?\s?binary\b|gender-?\s?queer|\bcis(?:gender)?\b|\bidentify\b/i, ['gender']],
  [/\brac(e|es|ial)\b(?! condition)|ethnic|\braza\b|\betnia\b|\b(?:african|asian|native|indigenous|arab|pacific) ?-?(?:american|islander|people|hawaiian)s?\b|\b(?:asian|caucasian|biracial|indigenous|african|alaska native|middle eastern)\b|\b(?:are you|i am|identify as) (?:an? )?(?:black|white|native|brown)\b|\bblack or\b|\b(?:people|persons?|wom[ae]n|m[ae]n) of colou?r\b|\bbipoc\b|\bskin colou?r\b|\bancestry\b|\b(?:ethnic|national) origin\b/i, ['race']],
  [/hispanic|\blatin(?:[oax]|e|os|as|es)\b|\bchican[oax]\b|\bspanish (?:origin|descent)\b/i, ['race', 'hispanic']],
  [/veteran|military|armed (?:forces|services)|\bnational guard\b|\bmarine corps\b|\bmarines\b|\bcoast guard\b|\bair force\b|\bspace force\b|\bnavy\b|\b(?:the|u\.?s\.?|states|active|reserve) army\b|\barmy reserves?\b|\bactive duty\b|\bservice ?-?members?\b|\buniformed services?\b/i, ['veteran']],
  [/disab|discapacidad|impairment|\bimpaired\b|chronic (?:condition|illness|disease)|\bhandicap|cc-?\s?305|neuro-?\s?diver|\b(?:medical|health) condition/i, ['disability']],
  [/sexual orientation|orientaci[oó]n sexual|\bsexuality\b|\bsexual (?:identity|preference)|\bqueer\b|\b(?:gay|lesbian|bisexual|heterosexual|homosexual|asexual|pansexual)\b/i, ['orientation']], [/lgbt/i, ['orientation', 'trans']],
  [/transg[eé]n|\btrans\b|\btranssexual|\bassigned at birth\b|\bcis(?:gender)?\b/i, ['trans']], [/pronoun|pronombre/i, ['pronouns']]];
// which private settings a question is about. A group is one thing: "Are you Hispanic?" may be settled by either of its two
export const groupsOf = (ask) => ABOUT.filter(([words]) => words.test(String(ask))).map(([, ids]) => ids);
// the settings this change left without an answer. Only what it speaks about: all of them when the person picked them themselves, otherwise the ones it names or takes away
const spoken = (id, { facts, picked }, old = {}) => picked === true || Object.hasOwn(facts || {}, id) || !none(old[id]);
// emptied for this one job by its question, and not by its setting: the same as the setting emptied
export const blanked = (said, asks) => ({ ...said, facts: { ...said?.facts, ...Object.fromEntries(asks.flatMap(groupsOf).flat().map((id) => [id, ''])) } });
// a page that was open since before they emptied it still sends the old choice. Emptied counts until they choose again in the setup
export const stillEmpty = (kept, said) => ({ ...said, facts: { ...said?.facts, ...Object.fromEntries(PRIVATE_FACTS.filter((id) => kept?.emptied?.[id]).map((id) => [id, ''])) } });
// answers saved by their question that may still be used: not when the setting for the same thing says nothing, "ask me every time" or "I do not want to answer"
export function usable(answers, facts, said, old = {}) {
  const quiet = (id) => spoken(id, said, old) && (none(facts[id]) || ['ask', 'decline'].includes(facts[id]));
  return (answers || []).filter(({ ask }) => !groupsOf(ask).some((ids) => ids.every(quiet)));
}
// kept.emptied: when each private setting was emptied last, and each saved answer. A job from before that moment does not use them any more (store.unfilled)
export function emptied(kept, facts, said, at) {
  const out = { ...kept.emptied };
  for (const id of PRIVATE_FACTS) if (!none(facts[id])) delete out[id]; else if (spoken(id, said, kept.facts)) out[id] = at;
  return out;
}
export function without(packet, { emptied: off = {}, gone = {} }, since) {
  const out = (id) => off[id] > since, drop = ({ ask }) => gone[ask] > since || groupsOf(ask).some((ids) => ids.every(out));
  if (!PRIVATE_FACTS.some(out) && !Object.values(gone).some((at) => at > since)) return packet;
  return { ...packet, facts: Object.fromEntries(Object.entries(packet.facts || {}).filter(([id]) => !out(id))), given: (packet.given || []).filter((each) => !drop(each)), ...(packet.agreed ? { agreed: packet.agreed.filter((each) => each.kind !== 'own' || !drop(each)) } : {}) };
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
// The words are right, and the page has nothing else with them: no link, nothing folded away, no words behind the box (page-more.js says what it found as "more"). Only then somebody else may tick it
export const plainTruth = (each) => standard(each) && !each.links?.length && !each.more;
// only under our own words, letter for letter. Anything else is no yes
export const standingOf = (raw, now = Date.now()) => raw && raw.words === STANDING_WORDS ? { on: true, words: STANDING_WORDS, at: now } : { on: false, at: now };
export const SAID = 'Yes, as you told us in My answers';
