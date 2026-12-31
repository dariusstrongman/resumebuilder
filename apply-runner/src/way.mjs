// The way to one real job, and nothing else. Two systems, their own job addresses, and the few names their forms need (read from the public pages, 12-30).
// Asked in three places that do not trust each other: the door before it opens a gate, the gate for every connection, the runner for every request.
const id = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
export const SYSTEMS = {
  greenhouse: {
    job: /^https:\/\/(?:job-boards|boards)\.greenhouse\.io(\/[\w-]{1,80}\/jobs\/\d{4,20})\/?$/,
    hosts: ['job-boards.greenhouse.io', 'boards.greenhouse.io', 'job-boards.cdn.greenhouse.io', 'api-geocode-earth-proxy.greenhouse.io', 'email-address-validator.us.greenhouse.io',
      'grnhse-prod-jben-us-east-1.s3.amazonaws.com',   // the file goes here the moment it is attached
      'www.recaptcha.net', 'www.google.com', 'www.gstatic.com'],
    only: { 'www.google.com': /^\/recaptcha\// , 'www.gstatic.com': /^\/recaptcha\// , 'www.recaptcha.net': /^\/recaptcha\// }, pages: ['job-boards.greenhouse.io', 'boards.greenhouse.io'], after: /^(\/confirmation)?\/?$/
  },
  lever: {
    job: new RegExp(`^https://jobs\\.lever\\.co(/[\\w.-]{1,80}/${id})(?:/apply)?/?$`, 'i'),
    hosts: ['jobs.lever.co',   // the file goes here the moment it is attached (parseResume)
      'cdn.lever.co', 'hcaptcha.com', 'js.hcaptcha.com', 'newassets.hcaptcha.com', 'api.hcaptcha.com', 'api2.hcaptcha.com'],
    only: {}, pages: ['jobs.lever.co'], after: /^(\/apply|\/thanks)?\/?$/
  }
};
// the job behind an address: { system, path, link } or null. No query, no other port, no user name: what is not exactly a job is no job
export function jobOf(link) {
  let url; try { url = new URL(link); } catch (_) { return null; }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) return null;
  const plain = url.origin + url.pathname;
  for (const [system, { job }] of Object.entries(SYSTEMS)) { const hit = plain.match(job); if (hit) return { system, path: hit[1], link: plain }; }
  return null;
}
// file: only from their Send on. Before it the place for files is no name of this form
const FILES = /\.amazonaws\.com$/;
export const hostsOf = (system, file = false) => Object.hasOwn(SYSTEMS, system) ? SYSTEMS[system].hosts.filter((host) => file || !FILES.test(host)) : [];
// one request of the page. main: it is the page itself that goes somewhere. Then only this job's own pages count
export function mayGo({ system, path, file = false }, link, main = false) {
  let url; try { url = new URL(link); } catch (_) { return false; }
  if (/^(data|blob|about):$/.test(url.protocol)) return !main || url.href === 'about:blank';
  const at = SYSTEMS[system];
  if (!at || !/^(https|wss):$/.test(url.protocol) || url.port || !hostsOf(system, file).includes(url.hostname) || at.only[url.hostname] && !at.only[url.hostname].test(url.pathname)) return false;
  if (!main) return true;
  return at.pages.includes(url.hostname) && (url.pathname === '/robots.txt' || url.pathname.startsWith(path) && at.after.test(url.pathname.slice(path.length)));
}
