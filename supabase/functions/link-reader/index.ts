// link-reader (12-30): a job link in, that posting's title, company, place, pay and text out, for the person to check.
// Reads one public page when a person asks. Nothing is logged; a public posting is kept for 15 minutes at most (limits.ts).
// Deploy with verify_jwt off, like grader-relay: people use the Tailor page without an account.
// Settings, all optional: LINK_READER_ORIGINS (more pages that may ask, comma separated), LINK_READER_AGENT (the full User-Agent; keep the
// name JobLinkReader in it, robots.txt rules are matched against that), LINK_READER_SHARED=1 (after migrations/link_reader.sql).
import { makeHandler } from "./handler.ts";
import { inMemory, shared } from "./limits.ts";
import { makeSend } from "./net.ts";

const env = (k: string) => Deno.env.get(k) || "";
const base = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");

Deno.serve(makeHandler({
  send: makeSend({ agent: env("LINK_READER_AGENT") }),
  limits: env("LINK_READER_SHARED") === "1" && base && key ? shared(base, key) : inMemory(),
  origins: ["https://www.atshack.com", "https://atshack.com", ...env("LINK_READER_ORIGINS").split(",").map((s) => s.trim()).filter(Boolean)],
}));
