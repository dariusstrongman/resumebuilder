import './sites/index.js';   // written by build.py: one import for every system that is switched on in switches.json
import './switches.js';      // written by build.py from switches.json

export const SITES = Object.values(globalThis.applySites);
const ENGINE = 'person * more questions-data questions work-wordings answers fill bridge';   // * is the system's own file
// the scripts for an application page, the same for the panel and for Autopilot
export const engineFiles = (id, ...more) => [...ENGINE.split(' '), ...more].map((name) => `apply/${name === '*' ? 'sites/' + id : name}.js`);
// Autopilot sends only where the system's file allows it AND its switch is on
export const mayAutopilot = (site) => site.autopilot !== false && globalThis.applySwitches[site.id]?.autopilot === true;
export function siteOf(link) {
  let url;
  try { url = new URL(link); } catch (_) { return null; }
  if (url.protocol !== 'https:' || url.username || url.port) return null;
  const site = SITES.find((each) => each.host.test(url.hostname));
  const form = site?.open(url);
  return form ? { id: site.id, name: site.name, host: new URL(form).hostname, origin: new URL(form).origin + '/*', form, key: site.key(url),
    autopilot: mayAutopilot(site), receipt: site.receipt || 'guess' } : null;   // 'guess': nobody has seen the page after a send, so it can never say "sent"
}
// the job's number on any page of its system, also on the receipt, which is no job link itself
export function sameJob(link, site) {
  try { const url = new URL(link); return url.hostname === site.host && !!site.key && SITES.find((each) => each.id === site.id)?.key(url) === site.key; } catch (_) { return false; }
}
// a page of the very same application that no longer names the job, such as a receipt. Under the address of its form, or at the one receipt address the system has for all its jobs (receiptAt), and only where the system's file says so
export function insideJob(link, site) {
  try { const url = new URL(link), form = new URL(site.form), its = SITES.find((each) => each.id === site.id); return url.origin === form.origin && !its.key(url) && !!its.inside?.(url) && (url.pathname.startsWith(form.pathname.replace(/\/$/, '') + '/') || !!its.receiptAt?.(url)); } catch (_) { return false; }
}
// the company's own address on systems that give each company one
export const placeOf = (site) => SITES.find((each) => each.id === site.id)?.origins.some((origin) => origin.includes('*.')) ? site.host : '';
