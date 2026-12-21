// CSP_INLINE_HASH (12-21): every inline <script> on a page with a CSP meta tag must be allowed by its sha256 hash.
import { createHash } from "node:crypto";
const INLINE = /<script(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g;
const CSP = /(<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*?script-src )([^;"]*)/i;
const hash = (body) => "'sha256-" + createHash("sha256").update(body).digest("base64") + "'";
export const inlineScriptHashes = (html) => [...html.matchAll(INLINE)].map((m) => hash(m[1]));
/** Replaces the CSP's sha256 sources with the hashes of the page's inline scripts (other sources stay as they are). */
export function withInlineScriptHashes(html) {
  const hashes = [...new Set(inlineScriptHashes(html))];
  return html.replace(CSP, (_, head, sources) =>
    head + [...sources.split(/\s+/).filter((s) => s && !/^'sha256-/.test(s)), ...hashes].join(" "));
}
/** The hashes of inline scripts the page's CSP would block (empty when there is no CSP or it allows 'unsafe-inline'). */
export function inlineScriptsBlockedByCsp(html) {
  const m = html.match(CSP);
  if (!m || /'unsafe-inline'/.test(m[2])) return [];
  return inlineScriptHashes(html).filter((h) => !m[2].split(/\s+/).includes(h));
}
