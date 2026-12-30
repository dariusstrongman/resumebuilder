// The application systems we fill in. "origin" is what Chrome asks the person to allow, the first time a job on that system is used.
// "form" turns the job's link into the page with the form; "id" is the part of the address that has to match, so a resume never lands on another job.
export const SITES = [
  {
    id: 'greenhouse', name: 'Greenhouse', host: /^(job-boards|boards)(\.eu)?\.greenhouse\.io$/,
    form: (url) => /^\/[\w-]+\/jobs\/\d+/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[\w-]+\/jobs\/\d+/)[0] : '',
    key: (url) => url.pathname.match(/\/jobs\/(\d+)/)?.[1]
  },
  {
    id: 'lever', name: 'Lever', host: /^jobs(\.eu)?\.lever\.co$/,
    form: (url) => /^\/[^/]+\/[0-9a-f-]{36}/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[^/]+\/[0-9a-f-]{36}/)[0] + '/apply' : '',
    key: (url) => url.pathname.match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0]
  }
];
export function siteOf(link) {
  let url;
  try { url = new URL(link); } catch (_) { return null; }
  if (url.protocol !== 'https:' || url.username || url.port) return null;
  const site = SITES.find((each) => each.host.test(url.hostname));
  const form = site?.form(url);
  return form ? { id: site.id, name: site.name, host: url.hostname, origin: url.origin + '/*', form, key: site.key(url) } : null;
}
