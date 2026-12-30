// The "ATSHack" look has one source: assets/editor/look-spec.json, read out of the live resume renderer
// (_tools/n8n_v2/local-builds/pagebreak-1229/pages2/look_spec.py). This copies it into the builder unchanged; never edit the copy.
import { copyFile } from "node:fs/promises";
await copyFile(
  new URL("../../assets/editor/look-spec.json", import.meta.url),
  new URL("../src/house/look-spec.json", import.meta.url),
);
