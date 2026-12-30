// The four sample pictures are the real output: the shared sample resume drawn with the code that makes the downloads.
// node scripts/refresh-samples.mjs   (needs Python with pymupdf to turn the PDF page into a picture)
import { copyFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { lookTools } from "./draw-node.mjs";
const app = fileURLToPath(new URL("../", import.meta.url));
const build = path.resolve(app, process.env.BUILDER_OUT_DIR || "../builder");
const work = await mkdtemp(path.join(tmpdir(), "atshack-samples-"));
const tools = await lookTools();
const { sampleResume } = await tools.load("/src/sample-resume.ts");
await mkdir(path.join(app, "public/samples"), { recursive: true });
await mkdir(path.join(build, "samples"), { recursive: true });
for (const look of ["atshack", "modern", "executive", "bold"]) {
  const data = sampleResume();
  data.metadata.template = look;
  data.metadata.page.format = "letter";
  const { pdf, fills } = await tools.draw(data);
  if (fills.length !== 1) throw new Error(`The ${look} sample needs ${fills.length} pages`);
  const file = path.join(work, `${look}.pdf`),
    picture = path.join(app, `public/samples/${look}.png`);
  await writeFile(file, pdf);
  const run = spawnSync(process.platform === "win32" ? "python" : "python3", ["-I", "-c", "import sys, pymupdf; pymupdf.open(sys.argv[1])[0].get_pixmap(dpi=144).save(sys.argv[2])", file, picture], { encoding: "utf8" });
  if (run.status) throw new Error(run.stderr);
  await copyFile(picture, path.join(build, `samples/${look}.png`));
}
await tools.close();
await rm(work, { recursive: true });
console.log("Refreshed the four sample pictures from the real PDF.");
process.exit(0);
