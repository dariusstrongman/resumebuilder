// link-reader/net.ts: the only way out of this function. Every address is checked, resolved once, and the connection goes to
// exactly the address that was checked (so a name that changes its answer between check and use gains nothing).
// Redirects are never followed here: read.ts sends every hop through the same checks.

export type Dial = (host: string, ip: string, port: number, tls: boolean) => Promise<Deno.Conn>;
export type Resolve = (host: string) => Promise<string[]>;
export type Reply = { status: number; headers: Headers; body: Uint8Array };
export type Send = (url: URL, opt: { accept: string; maxBytes: number; signal: AbortSignal }) => Promise<Reply>;

export type Why = "badlink" | "refused" | "slow" | "big" | "down";
export class Stop extends Error {
  constructor(public why: Why, detail = "") { super(detail || why); }
}

export const AGENT = "JobLinkReader";       // the name robots.txt rules are matched against
const MAX_HEAD = 64 * 1024;

// ------------------------------------------------------------------ links
const INSIDE = /(^|\.)(localhost|localdomain|local|internal|intranet|lan|home|corp|private|test|invalid|example|onion|arpa)$/;
const OURS = /(^|\.)supabase\.(co|in|com|red|net)$/;   // never call back into the platform this runs on

export function checkUrl(raw: string | URL): URL {
  let u: URL;
  try { u = new URL(String(raw).trim()); } catch { throw new Stop("badlink"); }
  if (u.href.length > 2000) throw new Stop("badlink", "too long");
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Stop("badlink", "scheme");
  if (u.username || u.password) throw new Stop("badlink", "credentials");
  if (u.port && u.port !== "80" && u.port !== "443") throw new Stop("badlink", "port");
  const host = u.hostname.replace(/\.$/, "");
  // URL() has already turned 0x7f.1, 2130706433 and the like into dotted form; no job page lives on a bare address
  if (host.startsWith("[") || /^[\d.]+$/.test(host)) throw new Stop("badlink", "bare address");
  if (!host.includes(".") || INSIDE.test(host) || OURS.test(host)) throw new Stop("badlink", "inside name");
  if (!/^[a-z0-9_-]+(\.[a-z0-9_-]+)+$/.test(host)) throw new Stop("badlink", "name");
  if (host !== u.hostname) u.hostname = host;
  u.hash = "";
  return u;
}

// ------------------------------------------------------------------ addresses
const V4: [string, number][] = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["168.63.129.16", 32], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];
function v4(ip: string): number | null {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!m) return null;
  let n = 0;
  for (let i = 1; i < 5; i++) { if (+m[i] > 255) return null; n = n * 256 + +m[i]; }
  return n;
}
function v6(ip: string): number[] | null {
  let h: string;
  try { h = new URL(`http://[${ip.split("%")[0]}]/`).hostname.slice(1, -1); } catch { return null; }
  const [a, b] = h.split("::"), left = a ? a.split(":") : [], right = b ? b.split(":") : [];
  const all = b === undefined ? left : [...left, ...Array(8 - left.length - right.length).fill("0"), ...right];
  return all.length === 8 ? all.map((x) => parseInt(x, 16)) : null;
}
export function isPublic(ip: string): boolean {
  const n = v4(ip);
  if (n !== null) return !V4.some(([net, bits]) => Math.floor(n / 2 ** (32 - bits)) === Math.floor(v4(net)! / 2 ** (32 - bits)));
  const p = v6(ip);
  if (!p) return false;
  if ((p[0] & 0xe000) !== 0x2000) return false;              // only global unicast 2000::/3 (this drops ::1, fc00::, fe80::, ::ffff:, 64:ff9b::)
  if (p[0] === 0x2001 && p[1] < 0x0200) return false;        // 2001::/23, Teredo among them
  if (p[0] === 0x2001 && p[1] === 0x0db8) return false;
  if (p[0] === 0x2002) return false;                         // 6to4 carries a v4 address inside
  if (p[0] === 0x3fff && p[1] < 0x1000) return false;
  return true;
}

// The runtime's own resolver, or DNS over HTTPS at one fixed place where the runtime has none.
export const resolve: Resolve = async (host) => {
  for (const kind of ["A", "AAAA"] as const) {
    let found: string[];
    try {
      found = await Deno.resolveDns(host, kind);
    } catch (e) {
      if (e instanceof Deno.errors.NotFound) continue;
      const r = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${kind}`, {
        headers: { accept: "application/dns-json" }, redirect: "error", signal: AbortSignal.timeout(4000),
      });
      const say = await r.json() as { Answer?: { type: number; data: string }[] };
      found = (say.Answer || []).filter((a) => a.type === (kind === "A" ? 1 : 28)).map((a) => String(a.data));
    }
    if (found.length) return found;
  }
  return [];
};

export const dial: Dial = async (host, ip, port, tls) => {
  const conn = await Deno.connect({ hostname: ip, port });
  if (!tls) return conn;
  try {
    const safe = await Deno.startTls(conn, { hostname: host, alpnProtocols: ["http/1.1"] });
    await safe.handshake();
    return safe;
  } catch (e) { try { conn.close(); } catch { /* already closed */ } throw e; }
};

// ------------------------------------------------------------------ one GET
class Wire {
  buf = new Uint8Array(0);
  total = 0;
  constructor(private conn: Deno.Conn, private max: number) {}
  async more(): Promise<boolean> {
    const part = new Uint8Array(32 * 1024), n = await this.conn.read(part);
    if (n === null) return false;
    this.total += n;
    if (this.total > this.max + MAX_HEAD) throw new Stop("big");
    const next = new Uint8Array(this.buf.length + n);
    next.set(this.buf); next.set(part.subarray(0, n), this.buf.length);
    this.buf = next;
    return true;
  }
  async until(mark: string, cap: number): Promise<string> {
    let from = 0;
    for (;;) {
      for (let i = from; i + mark.length <= this.buf.length; i++) {
        let k = 0;
        while (k < mark.length && this.buf[i + k] === mark.charCodeAt(k)) k++;
        if (k === mark.length) {
          const out = new TextDecoder("latin1").decode(this.buf.subarray(0, i));
          this.buf = this.buf.subarray(i + mark.length);
          return out;
        }
      }
      if (this.buf.length > cap) throw new Stop("down", "head too long");
      from = Math.max(0, this.buf.length - mark.length);
      if (!await this.more()) throw new Stop("down", "cut off");
    }
  }
  // takes n bytes straight into parts, so a large body is not copied again with every packet
  async take(n: number, into: Uint8Array[]) {
    while (n > 0) {
      if (!this.buf.length && !await this.more()) throw new Stop("down", "cut off");
      const part = this.buf.subarray(0, n);
      into.push(part); n -= part.length; this.buf = this.buf.subarray(part.length);
    }
  }
}
function join(parts: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}
async function gunzip(raw: Uint8Array, max: number): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  let n = 0;
  const reader = new Blob([raw as unknown as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return join(parts);
      if ((n += value.length) > max) throw new Stop("big", "unpacked");
      parts.push(value);
    }
  } finally { reader.cancel().catch(() => {}); }
}

async function talk(conn: Deno.Conn, url: URL, opt: { accept: string; maxBytes: number }, agent: string): Promise<Reply> {
  const ask = new TextEncoder().encode([
    `GET ${url.pathname}${url.search} HTTP/1.1`, `Host: ${url.host}`, `User-Agent: ${agent}`, `Accept: ${opt.accept}`,
    "Accept-Language: en-US,en;q=0.8", "Accept-Encoding: gzip", "Connection: close", "", "",
  ].join("\r\n"));
  for (let at = 0; at < ask.length;) at += await conn.write(ask.subarray(at));

  const wire = new Wire(conn, opt.maxBytes);
  let status = 0, headers = new Headers();
  do {
    const lines = (await wire.until("\r\n\r\n", MAX_HEAD)).split("\r\n");
    const m = /^HTTP\/1\.[01] (\d{3})/.exec(lines[0]);
    if (!m) throw new Stop("down", "not http");
    status = +m[1]; headers = new Headers();
    for (const l of lines.slice(1)) {
      const c = l.indexOf(":");
      if (c > 0) try { headers.append(l.slice(0, c).trim(), l.slice(c + 1).trim()); } catch { /* a header we cannot read is a header we do not need */ }
    }
  } while (status >= 100 && status < 200);
  if (status === 204 || (status >= 300 && status < 400)) return { status, headers, body: new Uint8Array(0) };

  const parts: Uint8Array[] = [], size = headers.get("content-length");
  if (/chunked/i.test(headers.get("transfer-encoding") || "")) {
    for (;;) {
      const line = (await wire.until("\r\n", 4096)).split(";")[0].trim();
      if (!/^[0-9a-f]{1,8}$/i.test(line)) throw new Stop("down", "bad chunk");
      const n = parseInt(line, 16);
      if (!n) break;
      if (n > opt.maxBytes) throw new Stop("big");
      await wire.take(n, parts);
      await wire.until("\r\n", 4);
    }
  } else if (size !== null) {
    if (!/^\d+$/.test(size)) throw new Stop("down", "bad length");
    if (+size > opt.maxBytes) throw new Stop("big");
    await wire.take(+size, parts);
  } else {
    do { if (wire.buf.length) { parts.push(wire.buf); wire.buf = new Uint8Array(0); } } while (await wire.more());
  }
  let body = join(parts);
  const packed = (headers.get("content-encoding") || "identity").toLowerCase();
  if (packed === "gzip" || packed === "x-gzip") { if (body.length) body = await gunzip(body, opt.maxBytes); }
  else if (packed !== "identity") throw new Stop("down", "encoding");
  if (body.length > opt.maxBytes) throw new Stop("big");
  return { status, headers, body };
}

export function makeSend(over: { resolve?: Resolve; dial?: Dial; agent?: string; allow?: (ip: string) => boolean } = {}): Send {
  const find = over.resolve || resolve, open = over.dial || dial, allow = over.allow || isPublic, agent = over.agent || `${AGENT}/1.0`;
  return async (raw, opt) => {
    const url = checkUrl(raw);
    let conn: Deno.Conn | null = null, done = false;
    const close = () => { done = true; try { conn?.close(); } catch { /* already closed */ } };
    const late = new Promise<never>((_, no) => {
      const stop = () => { close(); no(new Stop("slow")); };
      if (opt.signal.aborted) stop(); else opt.signal.addEventListener("abort", stop, { once: true });
    });
    late.catch(() => {});
    const work = async () => {
      const ips = await find(url.hostname);
      if (!ips.length) throw new Stop("badlink", "no such name");
      if (!ips.every(allow)) throw new Stop("badlink", "inside address");     // one inside answer spoils the whole name
      const tls = url.protocol === "https:";
      conn = await open(url.hostname, ips[0], +url.port || (tls ? 443 : 80), tls);
      if (done) { close(); throw new Stop("slow"); }
      return await talk(conn, url, opt, agent);
    };
    try {
      return await Promise.race([work(), late]);
    } catch (e) {
      if (e instanceof Stop) throw e;
      throw new Stop(opt.signal.aborted ? "slow" : "down", (e as Error)?.message);
    } finally { close(); }
  };
}
