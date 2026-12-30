import { copyFile, mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
const app = fileURLToPath(new URL("../", import.meta.url));
const build = path.resolve(app, process.env.BUILDER_OUT_DIR || "../builder");
// The landing page shows these pictures as they are (12-30): 1102 x 1426, the size the look picker draws (its data: image, 128 colours).
// A smaller render (the check's own is 612 wide) would look blurred there, so it never replaces a bigger one.
const width = async (file) => {
  try {
    return (await readFile(file)).readUInt32BE(16);
  } catch {
    return 0;
  }
};
let kept = 0;
for (const folder of [
  path.join(app, "public/samples"),
  path.join(build, "samples"),
]) {
  await mkdir(folder, { recursive: true });
  for (const look of ["atshack", "modern", "executive", "bold"]) {
    const from = path.join(app, `e2e/out/C1b-${look}-letter.png`);
    const to = path.join(folder, `${look}.png`);
    if ((await width(from)) < (await width(to))) kept++;
    else await copyFile(from, to);
  }
}
console.log(
  kept
    ? `Kept ${kept} sample images: the new renders are smaller. If a look changed, save the look picker's own picture instead.`
    : "Refreshed four immediate sample images from the verified PDF renders.",
);
