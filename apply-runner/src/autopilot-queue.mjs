import { PRIVATE_FACTS } from './standing.mjs';

// The whole edge between Autopilot and the line of the apply server (store.mjs). Autopilot puts in, asks to stop, reads. It never touches a step, a claim or a page.
// Without the store's own check right before Submit (mayGo) nothing may go out, so a store that does not know "stop" and "list" is refused here
// cards: the same cards the page shows (dashboard.mjs), so both always say the same
// The setup used to save "decline" for the private questions without anybody choosing it. Only from setup 2 on is a "decline" their own. Without a choice a question stays empty
export const chosen = (facts) => Object.fromEntries(Object.entries(facts || {}).filter(([id, value]) => !(value === 'decline' && PRIVATE_FACTS.includes(id) && !(facts.setup >= 2))));
export function queueOf(store, beside = null, cards = null) {
  if (typeof store.stop !== 'function' || typeof store.lane !== 'function' || !cards) throw new Error('This store has no line for Autopilot yet');
  return {
    add: (person, application, { tz, ...options }) => { store.person(person, { tz }); return store.add(person, application, { ...options, own: true }); },
    stop: (person, id) => store.stop(person, id),
    // byHand: the person stopped this one job. unsent: the record proves that Submit was never pressed, no mark of a sent one and no "Next" that may have sent it
    how: (person, id) => { const held = store.one(id, person); return held ? { byHand: !!held.row.stop, unsent: !store.known(held) && store.mayRestart(held.job) } : { byHand: false, unsent: true }; },
    list: (person) => cards(person),
    kept: (person) => { const { me, facts, answers = [], standing } = store.kept(person); return { me, facts: chosen(facts), answers: answers.map(({ ask, answer }) => ({ ask, answer })), standing: standing?.on === true }; },
    applied: (person) => [store, beside].flatMap((each) => each ? each.replies.rows(person) : []).map(({ title, company }) => ({ title, company })),   // also what they told us they sent by hand
    get halted() { return store.halted; },
  };
}
