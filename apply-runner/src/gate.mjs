import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';

// A door out for one job, for some minutes. It sits outside the browser's container and is that container's only way out. It cannot read what goes
// through: it looks at the name in the first TLS message, and only the names of that job's system get a connection. Then it closes by itself.
const MOST = 60, HELLO = 16384;

// the name a TLS client asks for. '' when there is none, null when more bytes are needed
export function nameOf(data) {
  if (data.length < 5) return null;
  if (data[0] !== 22 || data[1] !== 3) return '';
  const length = data.readUInt16BE(3);
  if (length > HELLO) return '';
  if (data.length < 5 + length) return null;
  try {
    let at = 5; if (data[at] !== 1) return '';
    at += 4 + 2 + 32; at += 1 + data[at]; at += 2 + data.readUInt16BE(at); at += 1 + data[at];
    const end = Math.min(5 + length, at + 2 + data.readUInt16BE(at)); at += 2;
    while (at + 4 <= end) { const type = data.readUInt16BE(at), size = data.readUInt16BE(at + 2); at += 4; if (type === 0) { if (data[at + 2] !== 0) return ''; const long = data.readUInt16BE(at + 3); return data.toString('latin1', at + 5, at + 5 + long).toLowerCase(); } at += size; }
  } catch (_) { /* no greeting we know */ }
  return '';
}
// Only the public internet. A name that points into our own network gets nothing, whoever owns the name
const INSIDE = new net.BlockList();
for (const [address, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]]) INSIDE.addSubnet(address, bits);
export const isPublic = (address) => net.isIPv4(address) && !INSIDE.check(address);
export async function dialPublic(host) { const address = (await dns.resolve4(host)).find(isPublic); if (!address) throw new Error('no public address'); return net.connect({ host: address, port: 443 }); }

// listen: a socket file or 0 for a port of this machine. note(what): host names, counts and bytes, never what was said
export async function openGate({ hosts, until, listen = 0, dial = dialPublic, note = () => {}, now = Date.now }) {
  const names = new Set(hosts), all = new Set(), seen = {}; let open = true;
  const count = (host, what, more = 1) => { const one = seen[host] ||= { opened: 0, refused: 0, failed: 0, up: 0, down: 0 }; one[what] += more; };
  const server = net.createServer((from) => {
    all.add(from); from.on('close', () => all.delete(from)); from.on('error', () => from.destroy());
    if (!open || now() >= gate.until || all.size > MOST) return from.destroy();
    from.setTimeout(8000, () => from.destroy());
    let data = Buffer.alloc(0);
    const hear = async (part) => {
      data = Buffer.concat([data, part]);
      const name = nameOf(data);
      if (name === null && data.length < HELLO + 5) return;
      from.off('data', hear); from.pause();
      if (!names.has(name)) { count(/^[a-z0-9.-]{1,120}$/.test(name || '') ? name : 'no name', 'refused'); return from.destroy(); }
      let to; try { to = await dial(name); } catch (_) { count(name, 'failed'); return from.destroy(); }
      if (!open || from.destroyed) return to.destroy();
      all.add(to); count(name, 'opened');
      to.on('error', () => { count(name, 'failed'); to.destroy(); from.destroy(); });
      to.on('close', () => { all.delete(to); count(name, 'up', to.bytesWritten); count(name, 'down', to.bytesRead); from.destroy(); });
      from.on('close', () => to.destroy());
      from.setTimeout(120000); to.setTimeout(120000, () => to.destroy());
      to.write(data); from.pipe(to); to.pipe(from); from.resume();
    };
    from.on('data', hear);
  });
  const gate = {
    until, seen, get open() { return open && now() < gate.until; },
    extend(time) { if (gate.open) gate.until = Math.max(gate.until, time); return gate.until; },
    close() { if (!open) return; open = false; clearInterval(clock); server.close(); for (const each of all) each.destroy(); if (typeof listen === 'string') fs.rmSync(listen, { force: true }); note(seen); }
  };
  const clock = setInterval(() => { if (now() >= gate.until) gate.close(); }, 500); clock.unref?.();
  await new Promise((done, fail) => { server.once('error', fail); server.listen(typeof listen === 'string' ? listen : { host: '127.0.0.1', port: listen }, done); });
  if (typeof listen === 'string') fs.chmodSync(listen, 0o666); else gate.port = server.address().port;
  return gate;
}
