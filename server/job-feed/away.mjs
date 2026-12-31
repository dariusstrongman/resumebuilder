// away.mjs (12-31): one request to a page a stranger named. Everything that keeps such a request harmless is in this file and nowhere else:
//   https on the usual port, a name and never a number; every address the name has must be public, and the connection goes to the very address that was
//   looked at (a name cannot change its mind in between); no cookies, no sign-in, no script; 5 seconds and 1 MB, counted while it is
//   unpacked; text only. What is over is over: the name service, the line and the unpacker all stop with the answer.
// It never follows a redirect: links.mjs looks at the next address first and asks again.
import { Resolver } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import { outside } from '../../supabase/functions/_shared/job-feed/open.mjs';

const NAME = 'job-link-reader', UA = `Mozilla/5.0 (compatible; ${NAME}/1.0)`, shut = new BlockList(), open6 = new BlockList();
for (const [a, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) shut.addSubnet(a, n);
open6.addSubnet('2000::', 3, 'ipv6');                                                                       // the only part of IPv6 that is the open internet, so ::1, fc00::, fe80::, ::ffff:10.0.0.1 and 64:ff9b:: are all out
for (const [a, n] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]]) shut.addSubnet(a, n, 'ipv6');   // tunnels that carry an IPv4 address inside, and examples
export const isPublic = (ip) => { const v = isIP(ip); return v === 4 ? !shut.check(ip) : v === 6 ? open6.check(ip, 'ipv6') && !shut.check(ip, 'ipv6') : false; };
const err = (code) => Object.assign(new Error(code), { code });
/** Names asked by a resolver of our own. Never dns.lookup: that waits in the few places the whole program shares, and the sign-in needs one of them too. Gives back how to stop it. */
export const resolver = ({ servers, timeout = 2000, tries = 2, late = 1000 } = {}) => (host, o, done) => {
  const r = new Resolver({ timeout, tries }), all = []; let left = 2, over = false, clock = null; if (servers) r.setServers(servers);
  const end = (e) => { if (over) return; over = true; clearTimeout(clock); r.cancel(); if (all.length) done(null, all); else done(e || err('name')); };
  const got = (family) => (e, l) => { if (over) return; for (const address of l || []) all.push({ address, family }); if (!--left) end(e); else if (all.length) clock = setTimeout(end, late); };      // one kind of address is there: the other gets a second more
  r.resolve4(host, got(4)); r.resolve6(host, got(6)); return () => { over = true; clearTimeout(clock); r.cancel(); };
};
const names = resolver();

/** The name service, with our look at every address it gives. One that is not public is enough to say no. */
const guarded = (ask, stop) => (host, o, done) => stop(ask(host, { all: true, family: o.family || 0 }, (e, list) => {
  if (e) return done(err('name')); if (!list.length || !list.every((x) => isPublic(x.address))) return done(err('inside'));
  return o.all ? done(null, list) : done(null, list[0].address, list[0].family);
}));

/** { status, to, type, text }. to: where a redirect points, '' when nowhere we may go. Throws { code }: link, name, inside, slow, big, type, line */
export function away(url, { ms = 5000, most = 1048576, accept = 'text/html, application/json;q=0.9', ask = names, send = request } = {}) {
  const u = outside(url); if (!u) return Promise.reject(err('link'));
  return new Promise((yes, no) => {
    let over = false, q, unpack, unask; const end = (f, v) => { if (over) return; over = true; clearTimeout(clock); unask?.(); q?.destroy(); unpack?.destroy(); f(v); }, clock = setTimeout(() => end(no, err('slow')), ms);
    try { q = send({ host: u.hostname, servername: u.hostname, port: 443, path: u.pathname + u.search, method: 'GET', agent: false, lookup: guarded(ask, (f) => { unask = typeof f === 'function' ? f : null; }), maxHeaderSize: 32768, headers: { Host: u.host, 'User-Agent': UA, Accept: accept, 'Accept-Encoding': 'gzip, br', 'Accept-Language': 'en-US,en;q=0.8' } }); } catch { return end(no, err('link')); }
    q.on('error', (e) => end(no, err(['inside', 'name'].includes(e.code) ? e.code : 'line')));
    let hints = 0; q.on('information', () => { if (++hints > 5) end(no, err('line')); });
    q.on('response', (r) => {
      const status = r.statusCode, type = String(r.headers['content-type'] || '').toLowerCase(); r.on('error', () => end(no, err('line')));
      if (status >= 300 && status < 400) { let to = ''; try { to = outside(new URL(r.headers.location || '', u).href)?.href || ''; } catch { /* nowhere */ } return end(yes, { status, to, type, text: '' }); }
      if (status !== 200) return end(yes, { status, to: '', type, text: '' });
      if (type && !/^(text\/(html|plain)|application\/([\w.-]+\+)?(json|xhtml\+xml))\s*(;|$)/.test(type)) return end(no, err('type'));
      if (+r.headers['content-length'] > most) return end(no, err('big'));
      const packed = String(r.headers['content-encoding'] || 'identity').trim().toLowerCase(), un = { identity: null, '': null, gzip: createGunzip, 'x-gzip': createGunzip, br: createBrotliDecompress, deflate: createInflate }[packed]; if (un === undefined) return end(no, err('type'));
      let from = r; if (un) { from = unpack = un(); from.on('error', () => end(no, err('line'))); let came = 0; r.on('data', (c) => { came += c.length; if (came > most) end(no, err('big')); }); r.pipe(from); }
      const parts = []; let size = 0;
      from.on('data', (c) => { if (over) return; size += c.length; if (size > most) return end(no, err('big')); parts.push(c); });
      from.on('end', () => { let d; try { d = new TextDecoder(/charset=["']?([\w-]+)/.exec(type)?.[1] || 'utf-8'); } catch { d = new TextDecoder(); } end(yes, { status, to: '', type, text: d.decode(Buffer.concat(parts)) }); });
      r.on('aborted', () => end(no, err('line')));
    });
    q.end();
  });
}

/** Does this site's robots.txt let us read this path? The group with our name, else the one for everybody; the longest rule decides, and Allow wins a tie. */
export function mayRead(robots, path) {
  const groups = []; let now = null, fresh = false;
  for (const raw of robots.slice(0, 500000).split(/\r\n?|\n/).slice(0, 5000)) {
    const l = raw.split('#')[0], at = l.indexOf(':'); if (at < 0) continue; const k = l.slice(0, at).trim().toLowerCase(), v = l.slice(at + 1).trim();
    if (k === 'user-agent') { if (!fresh) { now = { who: [], rules: [] }; groups.push(now); fresh = true; } now.who.push(v.toLowerCase()); }
    else if (k === 'allow' || k === 'disallow') { fresh = false; if (now && v) now.rules.push([k === 'allow', v.slice(0, 1000)]); }
  }
  const mine = groups.filter((g) => g.who.includes(NAME)), rules = (mine.length ? mine : groups.filter((g) => g.who.includes('*'))).flatMap((g) => g.rules); let best = -1, may = true;
  for (const [yes, rule] of rules) if ((rule.length > best || (rule.length === best && yes)) && fits(rule, path)) { best = rule.length; may = yes; }
  return may;
}
/** "/jobs/*?ref=" against a path, piece by piece: no expression made of a stranger's text */
function fits(rule, path) {
  const till = rule.endsWith('$'), bits = (till ? rule.slice(0, -1) : rule).split('*'); if (!path.startsWith(bits[0])) return false; let at = bits[0].length;
  for (let i = 1; i < bits.length; i++) { if (till && i === bits.length - 1) return path.length - bits[i].length >= at && path.endsWith(bits[i]); const k = path.indexOf(bits[i], at); if (k < 0) return false; at = k + bits[i].length; }
  return !till || at === path.length;
}
