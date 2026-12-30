// Draws a resume with the builder's own look code, without a browser: node scripts/draw-node.mjs IN.json OUTDIR
// IN.json = {name: {look, pageChoice, data}}; writes name.pdf, name.docx and rows.json. Used by the look checks (test/look.test.mjs).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
const root = fileURLToPath(new URL("..", import.meta.url));
export async function lookTools() {
  const server = await createServer({ root, configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)), server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error" });
  globalThis.location ??= { origin: "http://local.test" };
  const web = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    const path = new URL(String(url?.url ?? url), "http://local.test").pathname;
    if (!path.startsWith("/builder/fonts/")) return web(url, options);
    return new Response(await readFile(new URL(`../public/fonts/${path.split("/").pop()}`, import.meta.url)));
  };
  const load = (path) => server.ssrLoadModule(path);
  const [{ renderResume }, { fitHouse, pageFills }, { enforceResumeStyle }, { parseResumeData }, { normalizeRenderDates }, { housePageTarget }, { buildDocx }, { houseModel, longHeadings }, { houseLayouts }, forme] = await Promise.all([
    load("/src/vendor/pdf/forme/render.ts"), load("/src/house/fit.ts"), load("/src/vendor/schema/resume/policy.ts"), load("/src/vendor/schema/resume/data.ts"),
    load("/src/render-dates.ts"), load("/src/page-choice.ts"), load("/src/vendor/docx/index.ts"), load("/src/house/blocks.ts"), load("/src/house/spec.ts"), import("@formepdf/core"),
  ]);
  const engine = { renderSerializedDocWithLayout: (document) => forme.renderSerializedDocWithLayout(document) };
  async function draw(input) {
    const data = normalizeRenderDates(enforceResumeStyle(parseResumeData(input)));
    let renders = 0;
    const one = (renderOptions) => (renders++, renderResume(engine, { data, renderOptions }));
    let result, choice;
    const model = houseModel(data, data.metadata.layout.pages.flatMap((page) => page.main));
    if (data.metadata.template === "atshack") ({ result, choice } = await fitHouse((house) => one({ house }), housePageTarget(input), (index) => longHeadings(model, houseLayouts[index], data.metadata.page.format === "a4" ? 595.28 : 612)));
    else {
      result = await one({});
      if (result.pageMap.pages.length > 1 && pageFills(result)[0] < 0.7) result = await one({ splitEntries: true });
    }
    const docx = await buildDocx(input, undefined, undefined, { house: choice, pageMap: result.pageMap });
    return { pdf: result.pdf, docx: new Uint8Array(await docx.arrayBuffer()), pageMap: result.pageMap, fills: pageFills(result), choice, renders, warnings: result.warnings };
  }
  return { draw, load, close: () => server.close() };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [input, out] = process.argv.slice(2);
  await mkdir(out, { recursive: true });
  const tools = await lookTools(), rows = {};
  const { blankResume, createEntry, textToHtml } = await tools.load("/src/model.ts");
  for (const [name, item] of Object.entries(JSON.parse(await readFile(input, "utf8")))) {
    const data = item.data ?? (await import("../test/from-text.mjs")).fromTailored(item, { blankResume, createEntry, textToHtml });
    data.metadata.template = item.look ?? "atshack"; data.metadata.page.format = item.format ?? "letter"; data.pageChoice = item.pageChoice ?? 1;
    const began = Date.now(), drawn = await tools.draw(data);
    await writeFile(`${out}/${name}.pdf`, drawn.pdf); await writeFile(`${out}/${name}.docx`, drawn.docx);
    rows[name] = { pages: drawn.fills.length, fills: drawn.fills.map((x) => +x.toFixed(3)), choice: drawn.choice, renders: drawn.renders, ms: Date.now() - began };
    console.log(name, JSON.stringify(rows[name]));
  }
  await writeFile(`${out}/rows.json`, JSON.stringify(rows)); await tools.close(); process.exit(0);
}
