// The whole edge between Autopilot and the line of the apply server (store.mjs). Autopilot puts in, asks to stop, reads. It never touches a step, a claim or a page.
// Without the store's own check right before Submit (mayGo) nothing may go out, so a store that does not know "stop" and "list" is refused here
export function queueOf(store, beside = null) {
  if (typeof store.stop !== 'function' || typeof store.list !== 'function') throw new Error('This store has no line for Autopilot yet');
  return {
    add: (person, application, options) => { store.person(person); return store.add(person, application, options); },
    stop: (person, id) => store.stop(person, id),
    list: (person) => store.list(person),
    kept: (person) => { const { me, facts, answers = [], standing } = store.kept(person); return { me, facts: facts || {}, answers: answers.map(({ ask, answer }) => ({ ask, answer })), standing: standing?.on === true }; },
    applied: (person) => [store, beside].flatMap((each) => each ? each.replies.rows(person) : []).map(({ title, company }) => ({ title, company })),   // also what they told us they sent by hand
    get halted() { return store.halted; },
  };
}
