// Workday, only on our servers, where nobody sits in front of the page. Runs after the extension's own Workday file and adds what that one leaves to the person: it reads the choices of
// every list first, answers the voluntary questions, tells an error after "Save and Continue", and stops at a sign-in. It presses nothing and types nothing on an account page.
globalThis.applySites.workday.more(({ $, $$, auto, seen, textOf, tidy, canon, kindOf, collect, find, read, isEmpty, isTheirs, meaning, optionLabel, oneOf, choices, stop, footer, errorsNow, boxes, groupsOf, formOf }) => {
// The voluntary questions: gender, race, veteran, disability and the like. What the person chose in our settings goes in.
// Chose nothing: the page's own "I do not wish to answer". Chose "ask me", or something this page has no choice for: left for them, never declined over their head
const DECLINES = /\b(do(n't| not)|not) (wish|want|care|choose) to\b|\b(prefer|choose|wish) not to\b|^(i )?decline\b|\bnot (to )?(disclose|answer|specified|declared)\b/i;
const TOPICS = [['pronouns', /\bpronouns?\b/i], ['trans', /\btransgender\b/i], ['orientation', /\bsexual orientation\b/i], ['disability', /\bdisabilit(y|ies)\b/i], ['veteran', /\bveterans?\b|\bmilitary\b/i], ['hispanic', /^(?!.*\brac(e|ial)\b).*\b(hispanic|latin[oax])\b/i], ['race', /\brac(e|es|ial)\b|\bethnic(ity|ities)?\b/i], ['gender', /\bgender\b|\bsex\b/i]];
const PLAIN = { disability: 'Do you have a disability?' };   // the federal form asks "Please check one of the boxes below", and only its choices say what it is about
const topicOf = (field, options) => TOPICS.find(([, pattern]) => pattern.test(field.label))?.[0] || (options.filter((each) => /\bdisabilit/i.test(each)).length > 1 ? 'disability' : '');
function voluntary(field, ctx, options) {
  const topic = topicOf(field, options);
  if (!topic || !options.length || !/^(list|prompt|radio|boxes)$/.test(field.kind)) return null;
  const chose = ctx.facts[topic] || (topic === 'hispanic' && ctx.facts.race === 'decline' ? 'decline' : '');
  const pick = (hits) => hits.length !== 1 ? null : field.kind === 'boxes' ? { all: hits, ok: (now) => now.length === 1 && canon(now[0]) === canon(hits[0]) } : { ...oneOf(hits[0]), deep: true };   // two that fit are no answer
  if (!chose || chose === 'decline') return pick(options.filter((each) => DECLINES.test(tidy(each).replace(/\u2019/g, "'"))));
  if (chose === 'ask') return null;
  const ask = TOPICS.find(([name]) => name === topic)[1].test(field.label) ? field.label : PLAIN[topic];
  const said = globalThis.applyQuestions?.answer({ ask, options, many: field.kind === 'boxes', kind: 'select' }, ctx.facts, { company: ctx.tools.match.company });
  if (said?.do !== 'fill' || said.topic !== topic || !said.pick?.length) return null;
  const mine = said.pick.map((i) => options[i]);
  return mine.length === 1 ? pick(mine) : field.kind === 'boxes' ? { all: mine, ok: (now) => now.length === mine.length && mine.every((each) => now.some((one) => canon(one) === canon(each))) } : null;
}
// what a list offers, read once per question: a saved answer goes in only when exactly one of the page's own choices says it
const offered = new Map();   // step|question -> its choices. Kept: gone over a second time, a list that holds our own answer is not opened again, and it is still known as ours
async function readChoices(ctx) {
  const step = kindOf(ctx.step);
  if (!/^(info|questions|private)$/.test(step)) return;
  for (const { id } of collect()) {
    const field = find(id);
    if (!field || offered.has(ctx.step + '|' + id) || (ctx.asked ||= new Set()).has(id) || isTheirs(field) || !/^(list|prompt|radio|boxes)$/.test(field.kind) || /^(list|prompt)$/.test(field.kind) && !isEmpty(read(field)) || step === 'info' && (meaning(field) || !field.required) || stop()) continue;
    const now = /^(radio|boxes)$/.test(field.kind) ? $$('input', field.box).map(optionLabel) : (await choices({ workday: id }, ctx.tools)) || [];
    ctx.asked.add(id);
    if (now.length) offered.set(ctx.step + '|' + id, now);
  }
}
// after "Save and Continue": the page stays and says what is wrong, in its own words
function refused() {
  if (!footer() || stop()) return '';
  const rows = $$(auto('errorBanner')).filter(seen).flatMap((box) => [...box.children].filter((el) => !el.matches(auto('errorHeading'))).map(textOf)), said = rows.length ? rows : $$(auto('inputAlert', 'errorMessage')).filter(seen).map(textOf);
  return said.filter(Boolean).join(' ').slice(0, 300) || (errorsNow().length ? 'The page marks an answer as wrong.' : '');
}
return { voluntary, readChoices, optionsOf: (field, ctx) => offered.get(ctx.step + '|' + field.id), site: {
  stops: { signin: 'This company wants you to sign in or make an account first. We do not do that for you, so we stopped here. Nothing was sent. Please finish this one yourself.',
    code: 'This company asks for a code before the form. We stopped here. Nothing was sent. Please finish this one yourself.', captcha: 'This company asks if you are a person. We stopped here. Nothing was sent. Please finish this one yourself.' },
  refused,
  // a promise with its words above it, in a part of its own ("Terms and Conditions"): that part, when it holds no other question
  edge: (item) => { const field = item.workday && find(item.workday), part = field?.notice && groupsOf(field.box)[0]?.el; return part && boxes(formOf() || part).filter((box) => part.contains(box)).length === 1 ? part : null; },
} };
});
