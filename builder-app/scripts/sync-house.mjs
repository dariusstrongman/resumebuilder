import { createRequire } from "node:module";
import { writeFile, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const corePath = new URL("../../assets/editor/resume-core.js", import.meta.url);
const core = createRequire(import.meta.url)(fileURLToPath(corePath));
const source = await readFile(corePath);
await writeFile(
  new URL("../src/house-metrics.json", import.meta.url),
  JSON.stringify(
    {
      source: "assets/editor/resume-core.js",
      sha256: createHash("sha256").update(source).digest("hex"),
      page: core.PG,
      layouts: core.LAYOUTS,
      minBody: core.MIN_BODY_PT,
      fillMin: core.FILL_MIN_1,
    },
    null,
    2,
  ) + "\n",
);
