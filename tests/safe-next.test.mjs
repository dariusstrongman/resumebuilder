import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { safeNext } = createRequire(import.meta.url)("../assets/safe-next.js");
const O = "https://www.atshack.com";
const bad = ["/\\evil.example/x", "/%5Cevil.example/x", "//evil.example", "/\t/evil.example", "/\n/evil.example", "https://evil.example", "javascript:alert(1)", "evil.example", "/%09/evil.example", "\\\\evil.example", "/\u0000/x", "", undefined, "/\u200b\\evil", "/.//evil.example/x", "/x/..//evil.example", "/%2e//evil.example"];
for (const b of bad) {
  // searchParams.get decodes once, so test both the raw and the decoded forms
  for (const v of [b, typeof b === "string" ? decodeURIComponent(b.replace(/%(?![0-9a-f]{2})/gi, "%25")) : b]) assert.equal(safeNext(v, O, "/account.html"), "/account.html", JSON.stringify(v));
}
assert.equal(safeNext("/account.html?intent=pro_monthly", O), "/account.html?intent=pro_monthly");
assert.equal(safeNext("/dashboard/edit/?id=abc#x", O), "/dashboard/edit/?id=abc#x");
console.log("safe-next OK");
