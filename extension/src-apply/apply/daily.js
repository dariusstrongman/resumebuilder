// Hands-free: starts by itself once a day, inside rules the person set and approved in our own page. No Chrome parts in the checks below,
// so the same rules can run anywhere.
//   daily: { on, mode: 'ask' (the list is made, the person sends it with one press) | 'rules' (sent without asking), when: 'open' | 'HH:MM', titles: [], places: [], lowest: 0-100, limit, approvedAt, lastDay, tries, summary }
export const RENEW_DAYS = 30;   // after this the person says yes again
const DAY = 24 * 60 * 60 * 1000;
const plain = (text) => ' ' + String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
export const dayOf = (time) => { const at = new Date(time); return [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((part) => String(part).padStart(2, '0')).join('-'); };

export function cleanRules(raw) {
  const list = (value, most) => (Array.isArray(value) ? value : []).map((each) => String(each).trim().slice(0, 100)).filter(Boolean).slice(0, most);
  const number = (value, low, high, or) => Number.isFinite(+value) && value !== '' ? Math.min(high, Math.max(low, Math.round(+value))) : or;
  return { mode: raw.mode === 'rules' ? 'rules' : 'ask', when: /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.when) ? raw.when : 'open', titles: list(raw.titles, 20), places: list(raw.places, 20), lowest: number(raw.lowest, 0, 100, 70), limit: number(raw.limit, 1, 25, 10) };
}

// '' when it may start now, otherwise why not
export function due(daily, now) {
  if (!daily?.on) return 'off';
  if (!daily.titles?.length) return 'rules';
  if (now - daily.approvedAt > RENEW_DAYS * DAY) return 'renew';
  if (daily.lastDay === dayOf(now)) return 'done';
  if (daily.when !== 'open') {
    const [hour, minute] = daily.when.split(':').map(Number), at = new Date(now);
    if (at.getHours() * 60 + at.getMinutes() < hour * 60 + minute) return 'early';
  }
  if (daily.tryAt && now < daily.tryAt) return 'wait';
  return '';
}

// Is this job inside what the person approved? The site picks the jobs, and this checks each one again.
export function inside(daily, job) {
  const title = plain(job.title), place = plain(job.place);
  if (!daily.titles.some((each) => plain(each).trim().split(' ').every((word) => title.includes(' ' + word + ' ')))) return 'title';
  if (daily.places.length && !daily.places.some((each) => place.includes(plain(each)))) return 'place';
  if (!(Number.isFinite(job.match) && job.match >= daily.lowest)) return 'match';
  return '';
}
