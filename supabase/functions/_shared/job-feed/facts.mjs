// facts.mjs (12-31): two plain facts of a posting for the page of one job: the years it asks for and the license it names.
//   factsOf(title, posting, hard) -> { years: '2+ years' | '', license: 'RN license' | '' }      '': the posting does not say, so the page says "Not listed"
// Read from the posting's own words, by the rule the page used while it still got the whole text (assets/job-feed.js, yearsIn). Nothing here decides the match number.
import { tidy, unfold } from './sources.mjs';
import { paperIn } from './hard.mjs';
const YEARS = /(\d{1,2})\s*(\+)?(?:\s*(?:-|–|to)\s*(\d{1,2}))?\s*(\+)?\s*(?:\([^)]{1,12}\)\s*)?(?:years?|yrs?)\b(?!\s*(?:old|of age))/i, OURS = /\b(?:we|our|us|company|founded|since|serving|warranty|vest\w*|contract)\b/i;
export function yearsOf(posting) {
  for (const l of unfold(tidy(String(posting || '').slice(0, 80000))).split(/\n|[.;!?](?=\s)/)) {
    const m = YEARS.exec(l); if (!m || +m[1] < 1 || +m[1] > 20 || (m[3] && (+m[3] <= +m[1] || +m[3] > 30)) || /\d$/.test(l.slice(0, m.index)) || OURS.test(l) || !(/experience/i.test(l) || !l.slice(0, m.index).replace(/^[\s\-*•]+/, ''))) continue;
    return m[1] + (m[3] ? ' to ' + m[3] : m[2] || m[4] ? '+' : '') + (m[1] === '1' && !m[3] && !m[2] && !m[4] ? ' year' : ' years');
  }
  return '';
}
export const factsOf = (title, posting, hard) => ({ years: yearsOf(posting), license: paperIn(hard && hard.lic, title + '\n' + (posting || '')) });
