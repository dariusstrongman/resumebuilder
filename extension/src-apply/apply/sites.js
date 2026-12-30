import './sites/index.js';   // written by build.py: one import for every file in sites/

export const SITES = Object.values(globalThis.applySites);
export function siteOf(link) {
  let url;
  try { url = new URL(link); } catch (_) { return null; }
  if (url.protocol !== 'https:' || url.username || url.port) return null;
  const site = SITES.find((each) => each.host.test(url.hostname));
  const form = site?.open(url);
  return form ? { id: site.id, name: site.name, host: new URL(form).hostname, origin: new URL(form).origin + '/*', form, key: site.key(url) } : null;
}
