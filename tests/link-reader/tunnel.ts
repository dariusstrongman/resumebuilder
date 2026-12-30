// For a computer that may only reach the web through an HTTPS_PROXY (a CI box, for one): the same dial as net.ts, through that proxy.
// The proxy is given the name, so it does its own lookup; the address checks of net.ts still run first. Never part of the function.
import { type Dial, dial, makeSend } from "../../supabase/functions/link-reader/net.ts";

const via = Deno.env.get("HTTPS_PROXY") || Deno.env.get("https_proxy");
const tunnel: Dial = async (host, _ip, port, tls) => {
  const p = new URL(via!), conn = await Deno.connect({ hostname: p.hostname, port: +p.port });
  try {
    await conn.write(new TextEncoder().encode(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n\r\n`));
    let head = "";
    while (!head.includes("\r\n\r\n")) {
      const b = new Uint8Array(1), n = await conn.read(b);      // one byte at a time: nothing of the next conversation may be swallowed
      if (n === null || head.length > 8192) throw new Error("proxy");
      head += String.fromCharCode(b[0]);
    }
    if (!/^HTTP\/1\.\d 200/.test(head)) throw new Error("proxy " + head.slice(9, 12));
    return tls ? await Deno.startTls(conn, { hostname: host, alpnProtocols: ["http/1.1"] }) : conn;
  } catch (e) { conn.close(); throw e; }
};
export const liveSend = () => makeSend({ dial: via ? tunnel : dial });
