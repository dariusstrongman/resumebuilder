// check:entry-upload (12-15): every builder entry step must offer the upload path (#/import).
// Entry steps = the landing page and journey step 0 (#/start). Add new entry screens to ENTRIES.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENTRIES = { "src/landing.tsx": /href="#\/import"/, "src/journey.tsx": /journey\.step === 0[\s\S]{0,200}href="#\/import"/ };
let bad = 0;
for (const [f, re] of Object.entries(ENTRIES)) {
  if (!re.test(readFileSync(path.join(root, f), "utf8"))) { console.error(`FAIL ${f}: entry step has no upload link to #/import`); bad++; }
}
const importScreen = readFileSync(
  path.join(root, "src/import-screen.tsx"),
  "utf8",
);
if (
  !/location\.hash = `\/r\/\$\{newId\}`/.test(importScreen) ||
  /location\.hash[^\n]*\/start/.test(importScreen)
) {
  console.error(
    "FAIL src/import-screen.tsx: a successful import must open the full editor at #/r/<id>",
  );
  bad++;
}
if (bad) process.exit(1);
console.log(
  "entry-upload OK: landing and the blank journey offer upload, and imports open the full editor",
);
