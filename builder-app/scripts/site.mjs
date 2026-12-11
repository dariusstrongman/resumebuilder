import {
  readFile,
  writeFile,
  mkdir,
  readdir,
  copyFile,
} from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const app = fileURLToPath(new URL("../", import.meta.url));
const site = path.resolve(app, "../builder");
const licenses = path.join(site, "licenses");
await mkdir(licenses, { recursive: true });
await copyFile(
  path.join(app, "LICENSE-reactive-resume"),
  path.join(site, "LICENSE-reactive-resume.txt"),
);
const lock = JSON.parse(
  await readFile(path.join(app, "package-lock.json"), "utf8"),
);
const escaped = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const libraries = [];
for (const [relative, entry] of Object.entries(lock.packages)) {
  if (!relative || entry.dev || entry.optional) continue;
  const folder = path.join(app, relative);
  const pkg = JSON.parse(
    await readFile(path.join(folder, "package.json"), "utf8"),
  );
  const name = pkg.name;
  const license = typeof pkg.license === "string" ? pkg.license : entry.license;
  if (!license) throw new Error(`Missing license metadata: ${name}`);
  const texts = [];
  for (const child of await readdir(folder, { withFileTypes: true })) {
    if (
      child.isFile() &&
      /^(licen[sc]e|copying|notice)(\.|$|-)/i.test(child.name)
    )
      texts.push(
        `${child.name}\n\n${await readFile(path.join(folder, child.name), "utf8")}`,
      );
  }
  if (!texts.length && name === "@formepdf/core")
    texts.push(await readFile(path.join(folder, "pkg-web/LICENSE"), "utf8"));
  if (!texts.length && name.startsWith("@formepdf/"))
    texts.push(
      await readFile(
        path.join(app, "node_modules/@formepdf/core/pkg-web/LICENSE"),
        "utf8",
      ),
    );
  if (!texts.length && name === "boolbase")
    texts.push(
      await readFile(path.join(app, "license-overrides/boolbase.txt"), "utf8"),
    );
  if (!texts.length) throw new Error(`Missing bundled license text: ${name}`);
  const filename =
    name.replace(/[^a-z0-9.-]/gi, "-") + "-" + pkg.version + ".txt";
  await writeFile(path.join(licenses, filename), texts.join("\n\n---\n\n"));
  libraries.push({ name, version: pkg.version, license, text: filename });
}
await copyFile(
  path.join(app, "license-overrides/react-pdf-stylesheet.txt"),
  path.join(licenses, "react-pdf-stylesheet-6.3.2.txt"),
);
libraries.push({
  name: "@react-pdf/stylesheet (vendored type definitions)",
  version: "6.3.2",
  license: "MIT",
  text: "react-pdf-stylesheet-6.3.2.txt",
});
libraries.sort((a, b) => a.name.localeCompare(b.name));
await writeFile(
  path.join(licenses, "libraries.json"),
  JSON.stringify(libraries, null, 2) + "\n",
);
const fontLines = [
  ["Arimo", "SIL Open Font License 1.1", "Arimo-LICENSE.txt"],
  ["Tinos", "Apache License 2.0", "Tinos-LICENSE.txt"],
  ["Carlito", "SIL Open Font License 1.1", "Carlito-LICENSE.txt"],
];
const thirdParty = libraries
  .map((p) => `- ${p.name} ${p.version}: ${p.license}`)
  .join("\n");
await writeFile(
  path.join(app, "NOTICE.md"),
  `Portions derived from Reactive Resume, Copyright (c) 2026 Amruth Pillai, MIT\n\nUpstream source: https://github.com/reactive-resume/reactive-resume (v6.1.2).\nOriginal license preserved in LICENSE-reactive-resume.\n\nThe browser PDF worker, Forme adapter, four templates, resume schema, DOCX exporter, entry factory and sortable interactions are adapted from upstream. The local persistence, hash routing and trimmed English editor shell are this port.\n\n## Bundled fonts\n\n- Arimo Regular/Bold: SIL Open Font License 1.1; Copyright 2020 The Arimo Project Authors.\n- Tinos Regular/Bold: Apache License 2.0; Digitized data copyright (c) 2010-2012 Google Corporation.\n- Carlito Regular/Bold: SIL Open Font License 1.1; Copyright 2013 The Carlito Project Authors.\n\nFont files came from the versioned source URLs recorded in FONT-SOURCES.json. License texts are in public/fonts/. These font names have not been changed. UI uses same-origin Figtree and Newsreader from the site assets. No third-party icon artwork is bundled; the editor grip is a simple inline SVG.\n\n## Production libraries (including transitive dependencies)\n\n${thirdParty}\n\nFull license and NOTICE texts are copied from installed packages into ../builder/licenses/ by scripts/site.mjs. Dev tools are recorded in package-lock.json but are not included in this production list.\n`,
);
await writeFile(
  path.join(licenses, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Resume builder credits and licenses</title><style>body{max-width:850px;margin:40px auto;padding:0 20px;font:16px/1.6 system-ui;color:#000}a{color:#000}li{margin:8px 0}code{font-size:14px}</style></head><body><h1>Credits and licenses</h1><p>Resume builder based on Reactive Resume by Amruth Pillai, MIT license</p><p><a href="../LICENSE-reactive-resume.txt">Reactive Resume MIT license text</a></p><h2>Fonts</h2><ul>${fontLines.map(([name, license, file]) => `<li>${name} Regular and Bold: ${license}. <a href="../fonts/${file}">License text</a></li>`).join("")}</ul><p>UI fonts: same-origin Figtree and Newsreader. No third-party icon artwork is bundled.</p><h2>Libraries</h2><ul>${libraries.map((p) => `<li><code>${escaped(p.name)} ${escaped(p.version)}</code>: ${escaped(p.license)}. <a href="${escaped(p.text)}">License and notices</a></li>`).join("")}</ul><p><a href="../">Return to the builder</a></p></body></html>`,
);
async function checkNames(folder) {
  for (const item of await readdir(folder, { withFileTypes: true })) {
    if (item.name.startsWith("_"))
      throw new Error(
        `GitHub Pages cannot serve underscore path: ${item.name}`,
      );
    if (item.isDirectory()) await checkNames(path.join(folder, item.name));
  }
}
await checkNames(site);
console.log(
  `Static bundle and ${libraries.length} library licenses ready in ../builder/.`,
);
