// health.mjs (12-30): what the watcher reads. "list up to date" is the sentence it looks for; anything else is the reason, in plain words.
export const OLD_HOURS = 30;
export function says({ db, loaded, last, now = Date.now() }) {
  if (!db) return { up: false, text: 'Jobs for you: the database does not answer\n' };
  const age = loaded ? (now - new Date(loaded)) / 3600000 : Infinity;
  const list = !loaded ? 'no list yet' : last?.result === 'failed' ? `the last refresh failed (${last.why}); the list from before is still shown` : age > OLD_HOURS ? `the list is ${Math.round(age)} hours old` : last?.attention ? `list loaded, but ${last.attention}` : 'list up to date';
  return { up: true, text: 'Jobs for you: answers\n' + list + '\n' };
}
