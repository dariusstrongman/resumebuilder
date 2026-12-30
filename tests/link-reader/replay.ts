// The saved answers of tests/link-reader/pages, played back in place of the network.
import { inMemory } from "../../supabase/functions/link-reader/limits.ts";
import { type Send, Stop } from "../../supabase/functions/link-reader/net.ts";
import { type Answer, readLink } from "../../supabase/functions/link-reader/read.ts";
import { forgetRobots } from "../../supabase/functions/link-reader/robots.ts";

export type Reply = { status?: number; type?: string; location?: string; body?: string; fails?: string };
export type Page = { link: string; saved: string; note?: string; want?: Record<string, unknown>; replies: Record<string, Reply> };
export const here = new URL("./pages/", import.meta.url);

export function playback(replies: Record<string, Reply>, asked: string[] = []): Send {
  return (url) => {
    asked.push(url.href);
    const r = replies[url.href];
    if (!r) return url.pathname === "/robots.txt" ? Promise.resolve({ status: 404, headers: new Headers(), body: new Uint8Array() }) : Promise.reject(new Error(`no saved answer for ${url.href}`));
    if (r.fails) return Promise.reject(new Stop(r.fails as "down"));
    return Promise.resolve({ status: r.status ?? 200, headers: new Headers({ "content-type": r.type ?? "text/html; charset=utf-8", ...(r.location ? { location: r.location } : {}) }), body: new TextEncoder().encode(r.body ?? "") });
  };
}
export async function pages(dir: URL = here): Promise<[string, Page][]> {
  const names: string[] = [];
  for await (const f of Deno.readDir(dir)) if (/^\d+.*\.json$/.test(f.name)) names.push(f.name);
  return await Promise.all(names.sort().map(async (n) => [n, JSON.parse(await Deno.readTextFile(new URL(n, dir)))] as [string, Page]));
}
export function again(p: Page, asked?: string[]): Promise<Answer> {
  forgetRobots();
  return readLink(p.link, { send: playback(p.replies, asked), limits: inMemory() });
}
