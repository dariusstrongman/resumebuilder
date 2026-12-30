// link-reader/handler.ts: who may ask, how often, and in what shape. POST {"url": "..."} from one of our own pages.
import type { Limits } from "./limits.ts";
import type { Send } from "./net.ts";
import { readLink, SAY } from "./read.ts";

export const PER_PERSON = { short: 12, shortSeconds: 600, day: 80 };
const AT_ONCE = 12, EVERYONE = 240;

// Cloudflare writes cf-connecting-ip itself; a visitor cannot. An IPv6 visitor owns a whole /64, so that is what is counted.
export function person(h: Headers): string {
  const ip = (h.get("cf-connecting-ip") || (h.get("x-forwarded-for") || "").split(",")[0] || "").trim().toLowerCase().slice(0, 60);
  if (!ip.includes(":")) return ip || "unknown";
  const [a, b] = ip.split("::"), left = a.split(":"), right = b ? b.split(":") : [];
  return (b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right]).slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "") || "0").join(":");
}

export function makeHandler(dep: { send: Send; limits: Limits; origins: string[] }) {
  let now = 0;
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin") || "", known = dep.origins.includes(origin);
    const reply = (status: number, body: unknown) => new Response(body === null ? null : JSON.stringify(body), {
      status,
      headers: {
        ...(known ? { "Access-Control-Allow-Origin": origin } : {}), "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type",
        "Vary": "Origin", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(body === null ? {} : { "Content-Type": "application/json; charset=utf-8" }),
      },
    });
    const bad = (status: number, kind: "badlink" | "busy") => reply(status, { ok: false, kind, say: SAY[kind] });
    if (req.method === "OPTIONS") return reply(204, null);
    if (req.method !== "POST") return bad(405, "badlink");
    if (!known) return bad(403, "badlink");
    if (+(req.headers.get("content-length") || 0) > 4096) return bad(413, "badlink");
    let url: unknown;
    try {
      const text = await req.text();
      if (text.length > 4096) return bad(413, "badlink");
      url = JSON.parse(text)?.url;
    } catch { return bad(400, "badlink"); }
    if (typeof url !== "string" || !url || url.length > 2000) return bad(400, "badlink");

    const who = person(req.headers);
    if (now >= AT_ONCE || !await dep.limits.take(`who ${who}`, PER_PERSON.short, PER_PERSON.shortSeconds) || !await dep.limits.take(`day ${who}`, PER_PERSON.day, 86_400) || !await dep.limits.take("everyone", EVERYONE, 60)) return bad(429, "busy");
    now++;
    try { return reply(200, await readLink(url, dep)); } finally { now--; }
  };
}
