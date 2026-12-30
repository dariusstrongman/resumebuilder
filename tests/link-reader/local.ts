// The demo with the real function behind it, on this computer only:
//   deno run -A --config supabase/functions/link-reader/deno.json tests/link-reader/local.ts
// then open http://127.0.0.1:8788/reports/link-reader-1230/demo.html
// With SAVED=1 it answers from the saved pages after a short wait and without limits (for browser.mjs). ROOT serves another folder.
import { makeHandler } from "../../supabase/functions/link-reader/handler.ts";
import { inMemory } from "../../supabase/functions/link-reader/limits.ts";
import type { Limits } from "../../supabase/functions/link-reader/limits.ts";
import { pages, playback } from "./replay.ts";
import { liveSend } from "./tunnel.ts";

const saved = Deno.env.get("SAVED") === "1", rootDir = Deno.env.get("ROOT"), root = rootDir ? new URL(`file://${rootDir}/`) : new URL("../../", import.meta.url), port = +(Deno.env.get("PORT") || 8788);
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", woff2: "font/woff2", svg: "image/svg+xml", png: "image/png", webp: "image/webp", json: "application/json" };
const open: Limits = { take: () => Promise.resolve(true), get: () => Promise.resolve(null), put: () => Promise.resolve() };
const send = saved ? playback(Object.assign({}, ...(await pages()).map(([, p]) => p.replies))) : liveSend();
const reader = makeHandler({ send, limits: saved ? open : inMemory(), origins: [`http://127.0.0.1:${port}`, `http://localhost:${port}`] });

Deno.serve({ hostname: "127.0.0.1", port }, async (req) => {
  const url = new URL(req.url);
  if (url.pathname === "/functions/v1/link-reader") { if (saved) await new Promise((r) => setTimeout(r, 700)); return reader(req); }
  const file = new URL("." + url.pathname + (url.pathname.endsWith("/") ? "index.html" : ""), root);
  if (!file.href.startsWith(root.href) || /\/\./.test(url.pathname)) return new Response("", { status: 404 });
  try { return new Response(await Deno.readFile(file), { headers: { "content-type": TYPES[file.pathname.split(".").pop()!] || "application/octet-stream" } }); } catch { return new Response("not found", { status: 404 }); }
});
