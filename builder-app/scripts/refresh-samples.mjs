import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
const build = path.resolve(app, process.env.BUILDER_OUT_DIR || "../builder");
for (const folder of [
  path.join(app, "public/samples"),
  path.join(build, "samples"),
]) {
  await mkdir(folder, { recursive: true });
  for (const look of ["atshack", "modern", "executive", "bold"]) {
    await copyFile(
      path.join(app, `e2e/out/C1b-${look}-letter.png`),
      path.join(folder, `${look}.png`),
    );
  }
}
console.log(
  "Refreshed four immediate sample images from the verified PDF renders.",
);
