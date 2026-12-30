// health.mjs (12-30): what the watcher reads. "list up to date" is the sentence it looks for; anything else is the reason, in plain words.
export const OLD_HOURS = 30;
export function says({ db, loaded, last, now = Date.now() }) {
  if (!db) return { up: false, text: 'Jobs for you: the database does not answer\n' };
  const age = loaded ? (now - new Date(loaded)) / 3600000 : Infinity;
  const cut = last?.result === 'running' && now - new Date(last.started) > 4 * 3600000;       // longer than a run may take: the machine went down
  const list = !loaded ? last?.result === 'failed' ? `no list yet: the first load failed (${last.why})` : last?.result === 'running' && !cut ? 'no list yet: the first load is running' : 'no list yet' : last?.result === 'failed' || cut ? `the last refresh failed (${cut ? 'stopped in the middle' : last.why}); the list from before is still shown` : age > OLD_HOURS ? `the list is ${Math.round(age)} hours old` : last?.attention ? `list loaded, but ${last.attention}` : 'list up to date';
  return { up: true, text: 'Jobs for you: answers\n' + list + '\n' };
}
