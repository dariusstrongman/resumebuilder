// deno run -A tests/link-reader/one.ts <link> [more links]: read real links now and print what comes back.
import { inMemory } from "../../supabase/functions/link-reader/limits.ts";
import { readLink } from "../../supabase/functions/link-reader/read.ts";
import { liveSend } from "./tunnel.ts";

const dep = { send: liveSend(), limits: inMemory() };
for (const link of Deno.args) {
  const t = Date.now(), a = await readLink(link, dep), j = a.job;
  console.log(`\n${link}\n  ${a.kind} ${a.read || ""} (${a.from || "-"}, ${Date.now() - t} ms) ${a.say}`);
  if (j) console.log(`  title: ${j.title}\n  company: ${j.company}\n  place: ${j.place}\n  pay: ${j.pay}\n  type: ${j.type}\n  text ${j.text.length}: ${JSON.stringify(j.text.slice(0, 160))} ... ${JSON.stringify(j.text.slice(-120))}`);
}
