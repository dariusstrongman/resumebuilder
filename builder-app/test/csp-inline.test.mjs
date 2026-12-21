// CSP_INLINE_HASH (12-21): the live builder's CSP blocked its own stamped menubar script (stale hash). Planted case + the built page.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { inlineScriptsBlockedByCsp, withInlineScriptHashes } from "../scripts/csp-inline.mjs";

const page = (hash, body) =>
  `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' https://x.test ${hash}; style-src 'self'"><script>${body}</script><script src="/a.js"></script>`;

test("a stale inline-script hash is caught, and rewriting the hashes fixes it", () => {
  const stale = page("'sha256-AAAA'", "console.log('use')");
  assert.equal(inlineScriptsBlockedByCsp(stale).length, 1);
  const fixed = withInlineScriptHashes(stale);
  assert.deepEqual(inlineScriptsBlockedByCsp(fixed), []);
  assert.match(fixed, /script-src 'self' https:\/\/x\.test 'sha256-/);
  assert.doesNotMatch(fixed, /AAAA/);
});

test("the built builder page allows every inline script it carries", async () => {
  const html = await readFile(new URL("../../builder/index.html", import.meta.url), "utf8");
  assert.deepEqual(inlineScriptsBlockedByCsp(html), []);
});
