import './sites/index.js';   // written by build.py: one import for every file in sites/

export const SITES = Object.values(globalThis.applySites);
export function siteOf(link) {
  let url;
  try { url = new URL(link); } catch (_) { return null; }
  if (url.protocol !== 'https:' || url.username || url.port) return null;
  const site = SITES.find((each) => each.host.test(url.hostname));
  const form = site?.open(url);
  return form ? { id: site.id, name: site.name, host: new URL(form).hostname, origin: new URL(form).origin + '/*', form, key: site.key(url),
    autopilot: site.autopilot !== false, receipt: site.receipt || 'guess' } : null;   // 'guess': nobody has seen the page after a send, so it can never say "sent"
}
// the job's number on any page of its system, also on the receipt, which is no job link itself
export function sameJob(link, site) {
  try { const url = new URL(link); return url.hostname === site.host && !!site.key && SITES.find((each) => each.id === site.id)?.key(url) === site.key; } catch (_) { return false; }
}
