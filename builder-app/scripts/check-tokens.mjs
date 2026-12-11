// check:tokens (12-11): the builder UI uses ONE design system. Every length in src/style.css must come from the
// --bx tokens declared in its first :root block; media-query breakpoints are the only other raw lengths.
// Inline React styles may not set sizes either. Resume-look CSS (src/looks.css) is exempt.
// Run: node scripts/check-tokens.mjs        Self-test: node scripts/check-tokens.mjs --selftest
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LENGTH = /(?<![\w#-])-?\d*\.?\d+(px|rem|em|pt)\b/g;
const SIZE_PROPS =
  /\b(width|height|minHeight|maxHeight|minWidth|maxWidth|padding\w*|margin\w*|fontSize|gap|top|left|right|bottom)\s*:\s*["'`]?-?\d/;

export function checkCss(css, file = "style.css") {
  const errors = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const tokens = text.match(/^:root\s*\{[\s\S]*?\n\}/m);
  if (!tokens) return [`${file}: no :root token block at the top`];
  const start = tokens.index,
    end = start + tokens[0].length;
  let offset = 0;
  for (const line of text.split("\n")) {
    const lineStart = offset;
    offset += line.length + 1;
    if (lineStart >= start && lineStart < end) continue;
    if (/^\s*@media\b/.test(line)) continue;
    const hits = line.match(LENGTH);
    if (hits) {
      const n = text.slice(0, lineStart).split("\n").length;
      errors.push(`${file}:${n} raw length ${hits.join(", ")} -> use a --bx token: ${line.trim()}`);
    }
  }
  return errors;
}

export function checkTsx(source, file) {
  const errors = [];
  source.split("\n").forEach((line, i) => {
    if (/style=\{\{/.test(line) && SIZE_PROPS.test(line))
      errors.push(`${file}:${i + 1} inline size style -> use a class on the system: ${line.trim()}`);
  });
  return errors;
}

function selftest() {
  const bad = checkCss(":root {\n  --bx-4: 16px;\n}\n.x {\n  padding: 13px;\n}\n");
  const good = checkCss(":root {\n  --bx-4: 16px;\n}\n@media (max-width: 600px) {\n  .x {\n    padding: var(--bx-4);\n  }\n}\n");
  const badTsx = checkTsx('<div style={{ height: 40 }} />', "x.tsx");
  const goodTsx = checkTsx('<div style={{ width: `${pct}%` }} />', "x.tsx");
  const ok = bad.length === 1 && good.length === 0 && badTsx.length === 1 && goodTsx.length === 0;
  console.log(ok ? "check:tokens selftest PASS" : `check:tokens selftest FAIL ${JSON.stringify({ bad, good, badTsx, goodTsx })}`);
  process.exit(ok ? 0 : 1);
}

if (process.argv.includes("--selftest")) selftest();
const errors = checkCss(readFileSync(path.join(root, "src/style.css"), "utf8"));
for (const f of readdirSync(path.join(root, "src")).filter((f) => f.endsWith(".tsx")))
  errors.push(...checkTsx(readFileSync(path.join(root, "src", f), "utf8"), `src/${f}`));
if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`check:tokens FAIL (${errors.length})`);
  process.exit(1);
}
console.log("check:tokens PASS");
