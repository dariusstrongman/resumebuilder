// link-reader/limits.ts: how often one person may ask, how often one site is asked, and the short cache of public postings.
// Counts and postings live in this instance's memory and go with it. With LINK_READER_SHARED=1 and migrations/link_reader.sql they are
// shared by all instances instead: a posting for at most 15 minutes, and a count under a one-way code that changes every day.
export type Limits = {
  take: (key: string, max: number, seconds: number) => Promise<boolean>;
  get: (key: string) => Promise<unknown | null>;
  put: (key: string, value: unknown) => Promise<void>;
};
export const KEEP = 15 * 60;

export function inMemory(now: () => number = Date.now): Limits {
  const hits = new Map<string, { n: number; until: number }>(), kept = new Map<string, { v: string; until: number }>();
  const sweep = (m: Map<string, { until: number }>, max: number) => {
    if (m.size < max) return;
    for (const [k, v] of m) if (v.until < now()) m.delete(k);
    for (const k of m.keys()) { if (m.size < max) break; m.delete(k); }
  };
  return {
    take: (key, max, seconds) => {
      const h = hits.get(key);
      if (!h || h.until < now()) { sweep(hits, 20_000); hits.set(key, { n: 1, until: now() + seconds * 1000 }); return Promise.resolve(true); }
      return Promise.resolve(++h.n <= max);
    },
    get: (key) => { const k = kept.get(key); return Promise.resolve(k && k.until > now() ? JSON.parse(k.v) : null); },
    put: (key, value) => { sweep(kept, 200); kept.set(key, { v: JSON.stringify(value), until: now() + KEEP * 1000 }); return Promise.resolve(); },
  };
}

async function code(secret: string, text: string): Promise<string> {
  const e = new TextEncoder(), k = await crypto.subtle.importKey("raw", e.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", k, e.encode(text))), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The memory limits stay on underneath, so a database that does not answer never means no limits.
export function shared(base: string, key: string, ask: typeof fetch = fetch): Limits {
  const near = inMemory();
  const call = async (fn: string, body: unknown) => {
    const r = await ask(`${base}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(1500) });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  };
  const day = () => new Date().toISOString().slice(0, 10);
  return {
    take: async (k, max, seconds) => {
      if (!await near.take(k, max, seconds)) return false;
      try { return await call("link_reader_take", { p_key: await code(key, `${day()} ${k}`), p_max: max, p_seconds: seconds }) !== false; } catch { return true; }
    },
    get: async (k) => await near.get(k) ?? await code(key, k).then((c) => call("link_reader_get", { p_key: c })).catch(() => null),
    put: async (k, v) => { await near.put(k, v); try { await call("link_reader_put", { p_key: await code(key, k), p_body: v, p_seconds: KEEP }); } catch { /* the cache is only a help */ } },
  };
}
