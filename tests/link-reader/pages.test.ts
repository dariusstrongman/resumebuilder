// deno test -A --config supabase/functions/link-reader/deno.json tests/link-reader
// Every saved posting must still be read the way it was when its reading was compared with the page in a browser (see the report).
import { again, pages } from "./replay.ts";

const same = (a: unknown, b: unknown, what: string) => { if (a !== b) throw new Error(`${what}: ${JSON.stringify(a)} is not ${JSON.stringify(b)}`); };
const all = await pages();
const sum: Record<string, number> = {};

for (const [name, page] of all) {
  Deno.test(`saved page ${name}`, async () => {
    const asked: string[] = [], a = await again(page, asked), w = page.want!, j = a.job;
    const got = { kind: a.kind, read: j ? a.read : undefined, from: j ? a.from : undefined, title: j?.title, company: j?.company, place: j?.place, pay: j?.pay, length: j?.text.length, first: j?.text.slice(0, 80), last: j?.text.slice(-80) } as Record<string, unknown>;
    for (const k of Object.keys(got)) same(got[k], w[k], k);
    const key = a.kind === "job" ? `job, ${a.read}` : a.kind;
    sum[key] = (sum[key] || 0) + 1;
    const read = asked.filter((u) => !u.endsWith("/robots.txt"));
    same(new Set(read).size, read.length, "each address is asked once");
    if (j && /<\/?(?:p|div|li|br|script|span)\b/i.test(j.text)) throw new Error("markup left in the text");
  });
}
Deno.test("there are at least 60 saved postings", () => { if (all.length < 60) throw new Error(String(all.length)); console.log(sum); });
