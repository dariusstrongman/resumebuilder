import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { serveBuilder } from "../e2e/server.mjs";
import { launchBrowser } from "../e2e/browser.mjs";
import { importA, importB } from "./fixtures/import-records.mjs";
import { mockPay } from "../e2e/pay-mock.mjs";
const { mapImportedResume } = await import("../src/import/map.ts");
const root = new URL("./fixtures/", import.meta.url);
const server = await serveBuilder();
const browser = await launchBrowser();
try {
  const page = await (await mockPay(await browser.newContext({ acceptDownloads: true }))).newPage();
  await page.goto(server.base + "/builder/#/r/fixture-export");
  for (const [person, format, file] of [
    [importA, "PDF", "import-a.pdf"],
    [importB, "DOCX", "import-b.docx"],
  ]) {
    const data = mapImportedResume(person);
    data.metadata.template = format === "PDF" ? "modern" : "executive";
    await page.getByLabel("Import resume JSON", { exact: true }).setInputFiles({
      name: "synthetic.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ name: person.name, data })),
    });
    await page.waitForFunction(
      (name) =>
        document.querySelector('[aria-label="Resume name"]')?.value === name,
      person.name,
    );
    await page
      .getByLabel("Download format", { exact: true })
      .selectOption(format);
    await page
      .getByRole("button", { name: "Download", exact: true })
      .click();
    const downloading = page.waitForEvent("download", { timeout: 60000 });
    await page
      .getByRole("button", { name: /^Download (PDF|DOCX)$/ })
      .click();
    const download = await downloading;
    assert.equal(await download.failure(), null);
    await download.saveAs(
      new URL(file, root).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
    );
    console.log("Generated via builder export: " + file);
  }
  await writeFile(
    new URL("README.md", root),
    "Synthetic import fixtures only. All names and organizations are fictional, emails use example.test, and phones use 555. Regenerate the committed PDF and DOCX with node test/generate-import-fixtures.mjs after building. PDF: Modern look; DOCX: Executive look. The text fixture includes mixed bullets, tab-aligned dates, and unmatched sections.\n",
  );
} finally {
  await browser.close();
  await server.close();
}
