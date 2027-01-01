// demo_suggest.mjs (01-01): the ready-made suggested answers of scripts/demo_all.mjs, for its made-up person (OWN in demo_week.mjs). On the real site server/suggest writes them; the question and the answer have the same shape.
// Each one only comes when the resume says what it says (on). Short, plain, like talking. Another resume, or another question: none, and the box stays as it was.
const TEAM = /team of 12/i, TRAIN = /train 4 new people a year/i, LIST = /repeat errors by 18%/i, COUNT = /count stock every month/i, WEEK = /weekly schedule/i, HERE = /Sample Street Group/;
const SAY = [
  [/^why\b.*\bstores?\b/i, [
    { on: [TEAM, WEEK, COUNT], text: 'I run a store now with a team of 12, and I want to keep doing that kind of work. I plan the weekly schedule and count stock every month, so a lot of this would be familiar.' },
    { on: [TRAIN], text: 'I\u2019d like to help customers and train new people at your stores. I train 4 new people a year now on cash handling and customer service.' },
    { on: [LIST], text: 'At my store we cut repeat errors by 18% with a short daily checklist. I like fixing small things like that, and I\u2019d like to do it at your stores too.' }]],
  [/^why\b.*\b(us|here|company|team)\b/i, [
    { on: [TEAM, TRAIN], text: 'I want to keep working with people. Right now I lead a team of 12 and train 4 new people a year, and I\u2019d like to do that with you.' },
    { on: [WEEK, COUNT], text: 'I plan the weekly schedule and count stock every month where I work now. I like having things in order, and I\u2019d like to do that for you.' }]],
  [/\bscheduling\b/i, [
    { on: [TEAM, WEEK, HERE], text: 'I plan the weekly schedule for a team of 12 at Sample Street Group. I\u2019ve worked there since April 2022.' },
    { on: [TEAM, WEEK], text: 'I make the schedule every week. My team is 12 people, and everyone needs to know when they work.' }]]
];
// "Describe your experience with Python": a resume that only lists it, or does not name it, leads to one tap first, as on the real site. What is told is all that is said about it
const THING = /\b(Python|SQL|Excel|Forklift)\b/i, PLACES = ['At work', 'School projects', 'My own projects', 'Just learning'], WHERE = ['Yes, at work', 'Yes, in class or on my own', 'No'];
const on = (what, a, b) => (what ? a + what.replace(/[.\s]+$/, '') : b) + '.';
function told(thing, t) {
  const a = t.answer, w = String(t.what || '').trim();
  if (/^no$|haven.t/i.test(a)) return null;
  if (/learning/i.test(a)) return [`I\u2019m just learning ${thing} now. I haven\u2019t used it on a job yet.`, `I\u2019m new to ${thing}. I\u2019m learning it right now.`];
  if (/at work/i.test(a)) return [on(w, `I\u2019ve used ${thing} at work, on `, `I\u2019ve used ${thing} at work`), on(w, `At work I\u2019ve used ${thing}. It was for `, `${thing} isn\u2019t new to me. I\u2019ve used it at work`)];
  if (/^school/i.test(a)) return [on(w, `I\u2019ve used ${thing} on a school project, `, `I\u2019ve used ${thing} for school projects`), on(w, `So far I\u2019ve used ${thing} in school. The project was `, `So far I\u2019ve used ${thing} in school, not on a job yet`)];
  if (/^my own/i.test(a)) return [on(w, `I\u2019ve used ${thing} on my own project, `, `I\u2019ve used ${thing} on my own projects`), on(w, `I use ${thing} on my own time. My project is `, `I use ${thing} on my own time, for my own projects`)];
  return [`I\u2019ve used ${thing} in class or on my own.`, `${thing} isn\u2019t new to me. I\u2019ve used it in class or on my own.`];
}
/** -> { suggestions:[{ text }], tap?, why? }, the answer of server/suggest/suggest_answer.mjs */
export function suggestions({ ask, avoid, max, taps, required }, resumes) {
  const text = resumes.join('\n'), q = String(ask || '').trim(), row = SAY.find(([re]) => re.test(q)), had = Array.isArray(avoid) ? avoid : [], out = (l) => l.filter((t) => !had.includes(t) && (!max || t.length <= max)).map((t) => ({ text: t }));
  const thing = /experience/i.test(q) && (THING.exec(q) || [])[1];
  if (thing) {
    const lines = text.split('\n').filter((l) => new RegExp('\\b' + thing + '\\b', 'i').test(l)), t = (taps || []).find((z) => new RegExp('\\b' + thing + '\\b', 'i').test(z.ask)); if (lines.some((l) => /^\s*-/.test(l))) return { suggestions: [] };      // a line of their own work speaks of it: that one is shown
    if (!t) return { suggestions: [], tap: lines.length ? { ask: `Where have you used ${thing}?`, choices: PLACES, skill: thing, more: { ask: 'On what?', hint: 'a few words, like: a resume website', max: 60 } } : { ask: `Have you used ${thing}?`, choices: WHERE } };
    const l = told(thing, t); return l ? { suggestions: out(l) } : required ? { suggestions: out([`I haven\u2019t used ${thing}.`]) } : { suggestions: [], why: 'not-done' };
  }
  return { suggestions: out((row ? row[1] : []).filter((s) => s.on.every((re) => re.test(text))).map((s) => s.text)) };
}
