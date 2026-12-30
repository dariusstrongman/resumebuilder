// The job sites where a person can turn on the on-page button. Each one is asked for on its own, only when they turn it on.
export const SITES = [
  { id: 'linkedin', domain: 'linkedin.com', origin: 'https://www.linkedin.com/*', host: /^www\.linkedin\.com$/ },
  { id: 'indeed', domain: 'indeed.com', origin: 'https://*.indeed.com/*', host: /(^|\.)indeed\.com$/ },
  { id: 'glassdoor', domain: 'glassdoor.com', origin: 'https://*.glassdoor.com/*', host: /(^|\.)glassdoor\.com$/ },
  { id: 'ziprecruiter', domain: 'ziprecruiter.com', origin: 'https://www.ziprecruiter.com/*', host: /^www\.ziprecruiter\.com$/ },
  { id: 'dice', domain: 'dice.com', origin: 'https://www.dice.com/*', host: /^www\.dice\.com$/ }
];

export function siteFor(url) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' ? SITES.find((site) => site.host.test(hostname)) || null : null;
  } catch (_) {
    return null;
  }
}
