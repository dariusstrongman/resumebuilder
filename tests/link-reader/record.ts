// deno run -A tests/link-reader/record.ts <out folder> <file with links>: read each link live once and keep a small copy of what the
// sites answered, so the tests can run again without them. Kept as JSON (never as a page of our own site). Scripts, styles and tracking
// are dropped, and e-mail addresses, phone numbers and long codes are replaced, before anything is written.
import { DOMParser, type Element } from "@b-fuze/deno-dom";
import { inMemory } from "../../supabase/functions/link-reader/limits.ts";
import type { Send } from "../../supabase/functions/link-reader/net.ts";
import { readLink } from "../../supabase/functions/link-reader/read.ts";
import { forgetRobots } from "../../supabase/functions/link-reader/robots.ts";
import { liveSend } from "./tunnel.ts";

const [dir, file] = Deno.args, raw = Deno.env.get("RAW");
const KEEP = new Set(["id", "class", "itemprop", "itemtype", "itemscope", "content", "property", "name", "type", "href", "hidden", "style", "role", "datetime", "data-automation-id", "charset"]);
const mask = (s: string) => s.replace(/[\w.+%-]+(?:@|%40|&#64;|\\u0040)[\w-]+(?:\.[\w-]+)+/g, "name@example.com")
  .replace(/(?<![\w./-])(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?![\w-])/g, "555-555-0100").replace(/(?<![\w./-])\+\d{1,3}[ ()\d./-]{7,16}\d/g, "+1 555 555 0100")
  .replace(/email-protection#[0-9a-f]+/g, "email-protection")
  .replace(/(?:AIza|sk_|pk_|eyJ|AKIA|gh[pousr]_|xox)[\w.-]{10,}/g, "CODE");
function small(html: string): string {
  if (html.length < 3000) return mask(html);
  const d = new DOMParser().parseFromString(html, "text/html");
  const board = /(?:boards-api\.)?greenhouse\.io\/(?:v1\/boards\/|embed\/job_(?:board|app)(?:\/js)?\?[^"'\s<>]{0,60}for=)?[\w-]{2,80}/.exec(html)?.[0];
  for (const s of Array.from(d.querySelectorAll("script,style,svg,noscript,iframe,link,img,video,source,picture,input,select")) as Element[]) if (!/ld\+json/i.test(s.getAttribute("type") || "")) s.remove();
  for (const e of Array.from(d.querySelectorAll("*")) as Element[]) for (const a of e.getAttributeNames()) if (!KEEP.has(a) || (e.getAttribute(a) || "").length > 600 && !/content/.test(a)) e.removeAttribute(a);
  for (const m of Array.from(d.querySelectorAll("meta")) as Element[]) if (/csrf|token|verification|nonce|session/i.test(m.getAttribute("name") || "")) m.remove();
  return mask("<!doctype html>" + d.documentElement!.outerHTML.replace(/<!--[\s\S]*?-->/g, "").replace(/[ \t]+/g, " ").replace(/(?:\s*\n)+/g, "\n")) + (board ? `<!-- ${board} -->` : "");
}
const live = liveSend();
let n = +(Deno.env.get("FROM") || 1);
for (const link of (await Deno.readTextFile(file)).split("\n").map((l) => l.trim()).filter((l) => /^http/.test(l))) {
  const replies: Record<string, unknown> = {}, name = String(n++).padStart(2, "0");
  const send: Send = async (url, opt) => {
    try {
      const r = await live(url, opt), type = r.headers.get("content-type") || "";
      const label = /charset=["']?([\w-]+)/i.exec(type)?.[1] || "utf-8";
      let body = new TextDecoder(label).decode(r.body);
      if (raw && /html/.test(type)) await Deno.writeTextFile(`${raw}/${name}.html`, body);
      if (/html/.test(type) && !url.pathname.endsWith("robots.txt")) body = small(body);
      else if (url.hostname === "api.ashbyhq.com" && r.status === 200) { const d = JSON.parse(body), id = link.match(/[0-9a-f-]{36}/)?.[0]; body = mask(JSON.stringify({ jobs: d.jobs.filter((j: { id: string }, i: number) => j.id === id || i < 1) })); }
      else body = mask(body.slice(0, /robots/.test(url.pathname) ? 20_000 : 3e6));
      replies[url.href] = { status: r.status, type: type.replace(/charset=.*/, "charset=utf-8"), ...(r.headers.get("location") ? { location: r.headers.get("location") } : {}), body };
      return r;
    } catch (e) { replies[url.href] = { fails: (e as { why?: string }).why || "down" }; throw e; }
  };
  forgetRobots();
  const a = await readLink(link, { send, limits: inMemory() });
  await Deno.writeTextFile(`${dir}/${name}.json`, JSON.stringify({ link, saved: "2026-12-30", replies }, null, 1) + "\n");
  if (raw) await Deno.writeTextFile(`${raw}/${name}.answer.json`, JSON.stringify({ link, ...a }));
  console.log([name, a.kind, a.read || "", a.from || "", a.job?.title, a.job?.company, a.job?.place, a.job?.pay, a.job?.type, a.job?.text.length, link.slice(0, 90)].join(" | "));
}
