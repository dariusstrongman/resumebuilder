// link-reader/robots.ts: RFC 9309. Longest rule wins, Allow wins a tie, our own name before "*".
import { AGENT, type Send, Stop } from "./net.ts";

type Rule = { allow: boolean; path: string };

export function rulesFor(text: string, agent = AGENT): Rule[] {
  const groups: { names: string[]; rules: Rule[] }[] = [];
  let open = false;
  for (const raw of text.split(/\r\n?|\n/)) {
    const line = raw.replace(/#.*$/, "").trim(), c = line.indexOf(":");
    if (c < 1) continue;
    const key = line.slice(0, c).trim().toLowerCase(), value = line.slice(c + 1).trim();
    if (key === "user-agent") {
      if (!open) { groups.push({ names: [], rules: [] }); open = true; }
      groups[groups.length - 1].names.push(value.toLowerCase());
    } else if (key === "allow" || key === "disallow") {
      open = false;
      if (groups.length && value) groups[groups.length - 1].rules.push({ allow: key === "allow", path: value });
    }
  }
  const me = agent.toLowerCase(), mine = groups.filter((g) => g.names.includes(me));
  return (mine.length ? mine : groups.filter((g) => g.names.includes("*"))).flatMap((g) => g.rules);
}

const plain = (s: string) => { try { return encodeURI(decodeURI(s)); } catch { return s; } };

// * and $ matched piece by piece, never as a regular expression built from someone else's text
function fits(path: string, rule: string): boolean {
  const end = rule.endsWith("$"), parts = (end ? rule.slice(0, -1) : rule).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (end && i === parts.length - 1) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const next = path.indexOf(parts[i], at);
    if (next < 0) return false;
    at = next + parts[i].length;
  }
  return !end || at === path.length;
}

export function allowed(rules: Rule[], url: URL): boolean {
  const path = plain(url.pathname + url.search);
  let best = -1, ok = true;
  for (const r of rules) {
    const p = plain(r.path);
    if (p.length < best || !fits(path, p)) continue;
    if (p.length > best) { best = p.length; ok = r.allow; } else ok = ok || r.allow;
  }
  return ok;
}

const kept = new Map<string, { until: number; rules: Rule[] | null }>();
export const forgetRobots = () => kept.clear();

// hop() is the guarded way to follow one address with its redirects (read.ts), without asking robots about robots.txt itself
export async function mayRead(url: URL, hop: (u: URL) => ReturnType<Send>): Promise<boolean> {
  const now = Date.now();
  let have = kept.get(url.origin);
  if (!have || have.until < now) {
    let rules: Rule[] | null = null;             // null: we could not ask, so we do not read
    try {
      const r = await hop(new URL("/robots.txt", url));
      if (r.status < 300) rules = rulesFor(new TextDecoder().decode(r.body.subarray(0, 500 * 1024)));
      else if (r.status >= 400 && r.status < 500 && r.status !== 429) rules = [];
    } catch (e) {
      if (e instanceof Stop && e.why === "badlink") throw e;
    }
    if (kept.size > 500) kept.clear();
    have = { until: now + (rules ? 3600_000 : 60_000), rules };
    kept.set(url.origin, have);
  }
  return !!have.rules && allowed(have.rules, url);
}
