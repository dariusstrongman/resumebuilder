import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createServer } from "vite";
import { zipSync, strToU8 } from "fflate";
import { PDFDocument } from "pdf-lib";
import { launchBrowser } from "../e2e/browser.mjs";
const { parseResumeText } = await import("../src/import/fallback-parser.ts");
const { reconcileImport, normalizeImport, importStrings, sourceLineCovered } =
  await import("../src/import/reconcile.ts");
const { emptyParsedResume } = await import("../src/import/types.ts");
const { sortResumeText } = await import("../src/import/sort.ts");
const { validateSource, LIMIT_MESSAGE } =
  await import("../src/import/config.ts");
const { splitImportDates, mapImportedResume } =
  await import("../src/import/map.ts");
const { parseResumeData } = await import("../src/vendor/schema/resume/data.ts");
const fixtures = new URL("./fixtures/", import.meta.url);
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  logLevel: "silent",
});
await server.listen();
const browser = await launchBrowser();
const rows = [];
const sources = {};
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/test-runner.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Import extraction tests</title>",
    }),
  );
  await page.goto(
    `http://127.0.0.1:${server.httpServer.address().port}/builder/test-runner.html`,
  );
  const extract = (bytes, kind) =>
    page.evaluate(
      async ({ bytes, kind }) => {
        const mod = await import("/builder/src/import/extract.ts");
        return kind === "pdf"
          ? mod.extractPdf(new Uint8Array(bytes))
          : mod.extractDocx(new Uint8Array(bytes));
      },
      { bytes: [...bytes], kind },
    );
  for (const [file, kind] of [
    ["import-a.pdf", "pdf"],
    ["import-b.docx", "docx"],
    ["import-c.txt", "text"],
  ]) {
    const bytes = await readFile(new URL(file, fixtures));
    const source =
      kind === "text" ? bytes.toString("utf8") : await extract(bytes, kind);
    sources[file] = source;
    assert.match(source, /Example|Synthetic|Fiction/);
    const result = reconcileImport(source, parseResumeText(source));
    const values = importStrings(result.resume);
    assert.equal(result.dropped.length, 0, "Fallback invents no content");
    for (const line of source.split(/\r?\n/).filter((l) => l.trim()))
      assert(sourceLineCovered(line, values), `Lost ${file} line: ${line}`);
    const normalSource = normalizeImport(source);
    for (const value of values)
      assert(
        value === "Other" || normalSource.includes(normalizeImport(value)),
        "No unsupported retained string: " + value,
      );
    const mapped = parseResumeData(mapImportedResume(result.resume));
    assert.equal(mapped.basics.name, result.resume.name);
    for (const [i, job] of result.resume.experience.entries())
      assert.equal(
        mapped.sections.experience.items[i].period,
        job.dates,
        "Dates print verbatim",
      );
    assert(result.resume.experience.length > 0, "Jobs recognized");
    assert(
      result.resume.experience[0].bullets.length > 0,
      "Bullets recognized",
    );
    rows.push({
      source: file,
      lines: result.coverage.lines,
      "covered by fields": result.coverage.covered,
      "placed in Other": result.coverage.placedInOther,
      "invented removed": result.dropped.length,
    });
    const sourceLines = source.split(/\r?\n/).filter((line) => line.trim());
    const perfectReply = {
      ...emptyParsedResume(),
      name: sourceLines[0],
      other: [{ heading: "", lines: sourceLines.slice(1) }],
    };
    const perfectResult = reconcileImport(source, perfectReply);
    assert.equal(
      perfectResult.coverage.placedInOther,
      0,
      `${file}: perfect reply adds nothing`,
    );
    assert.deepEqual(perfectResult.dropped, []);
    const flawedReply = structuredClone(perfectReply);
    const omitted = flawedReply.other[0].lines.pop();
    flawedReply.experience.push({
      title: "",
      company: "",
      location: "",
      dates: "",
      bullets: [
        "Invented achievement with a trillion extra sales.",
        "Rephrased all the original work as exceptional strategic leadership.",
      ],
    });
    const repairedReply = reconcileImport(source, flawedReply);
    assert.equal(repairedReply.dropped.length, 2);
    assert.deepEqual(repairedReply.resume.experience[0].bullets, []);
    assert(
      repairedReply.resume.other
        .find((section) => section.heading === "Other")
        ?.lines.includes(omitted),
      `${file}: omitted line retained verbatim`,
    );
    rows.push({
      source: `${file} mock`,
      lines: repairedReply.coverage.lines,
      "covered by fields": repairedReply.coverage.covered,
      "placed in Other": repairedReply.coverage.placedInOther,
      "invented removed": repairedReply.dropped.length,
    });
  }
  // Word paragraphs, lists, tabs, breaks, table rows, XML entities and supplemental parts.
  const xml = (inner) =>
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${inner}</w:body></w:document>`;
  const docx = zipSync({
    "word/document.xml": strToU8(
      xml(
        "<w:p><w:r><w:t>A &amp; B</w:t><w:tab/><w:t>2020</w:t><w:br/><w:t>Next &lt;line&gt;</w:t></w:r></w:p><w:p><w:pPr><w:numPr/></w:pPr><w:r><w:t>List text</w:t></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>Left</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Right</w:t></w:r></w:p></w:tc></w:tr></w:tbl>",
      ),
    ),
    "word/header1.xml": strToU8(
      xml("<w:p><w:r><w:t>Small header</w:t></w:r></w:p>"),
    ),
    "word/footer1.xml": strToU8(
      xml("<w:p><w:r><w:t>Small footer</w:t></w:r></w:p>"),
    ),
  });
  const word = await extract(docx, "docx");
  for (const line of [
    "A & B  2020",
    "Next <line>",
    "- List text",
    "Left | Right",
    "Small header",
    "Small footer",
  ])
    assert(word.includes(line), line);
  const blankPdf = await PDFDocument.create();
  blankPdf.addPage();
  const blankBytes = await blankPdf.save();
  await assert.rejects(
    () => extract(blankBytes, "pdf"),
    /no readable text layer.*scanned/,
  );
  const linePdf = await PDFDocument.create();
  const firstPage = linePdf.addPage();
  firstPage.drawText("Left", { x: 40, y: 740, size: 10 });
  firstPage.drawText("Right", { x: 200, y: 740.5, size: 10 });
  firstPage.drawText("Separated block", { x: 40, y: 700, size: 10 });
  firstPage.drawText("Small footer", { x: 40, y: 25, size: 5 });
  linePdf.addPage().drawText("Second page header", { x: 40, y: 740, size: 10 });
  const lines = await extract(await linePdf.save(), "pdf");
  assert.match(lines, /^Left\s+Right\n\nSeparated block/);
  assert.match(lines, /Small footer\n\nSecond page header$/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}

const perfectSource =
  "Robin Example\nI keep accurate records.\n- Checked the weekly log.\nVolunteer\nPacked boxes every Saturday.";
const perfect = {
  ...emptyParsedResume(),
  name: "Robin Example",
  summary: "I keep accurate records.",
  experience: [
    {
      title: "",
      company: "",
      location: "",
      dates: "",
      bullets: ["Checked the weekly log."],
    },
  ],
  other: [{ heading: "Volunteer", lines: ["Packed boxes every Saturday."] }],
};
const exact = reconcileImport(perfectSource, perfect);
assert.equal(
  exact.coverage.placedInOther,
  0,
  "Perfect parse adds no Other lines",
);
assert.deepEqual(exact.resume, perfect);
const flawed = structuredClone(perfect);
flawed.experience[0].bullets.push(
  "Increased revenue by 900%.",
  "Reviewed the weekly record.",
);
flawed.other = [];
const repaired = reconcileImport(perfectSource, flawed);
assert.deepEqual(repaired.dropped, [
  "Increased revenue by 900%.",
  "Reviewed the weekly record.",
]);
assert(!JSON.stringify(repaired.resume).includes("900%"));
assert(
  !JSON.stringify(repaired.resume).includes("Reviewed the weekly record."),
);
assert.deepEqual(repaired.resume.other[0].lines, [
  "Volunteer",
  "Packed boxes every Saturday.",
]);
rows.push({
  source: "mocked reply",
  lines: repaired.coverage.lines,
  "covered by fields": repaired.coverage.covered,
  "placed in Other": repaired.coverage.placedInOther,
  "invented removed": repaired.dropped.length,
});
assert.equal(
  normalizeImport("• Checked “words”"),
  normalizeImport('- checked "words"'),
);
for (const value of [null, undefined, {}, 12, [], "", "\n\n", "Single name"])
  assert.doesNotThrow(() => parseResumeText(value));
for (const value of [undefined, null, {}, { skills: [42] }])
  assert.equal(
    reconcileImport("Keep this line", value).resume.other[0].lines[0],
    "Keep this line",
  );
assert.throws(() => validateSource("x".repeat(15001)), {
  message: LIMIT_MESSAGE,
});
assert.doesNotThrow(() => validateSource("x".repeat(15000)));
assert.deepEqual(splitImportDates("Jan 2020 to Present"), [
  "Jan 2020",
  "Present",
]);
assert.deepEqual(splitImportDates("2020–2024"), ["2020", "2024"]);
assert.deepEqual(splitImportDates("2020-01 - 2024-02"), ["2020-01", "2024-02"]);
assert.deepEqual(splitImportDates("Summer term"), ["Summer term", ""]);
for (const [label, fetcher] of [
  ["502", async () => new Response("", { status: 502 })],
  [
    "offline",
    async () => {
      throw new TypeError("offline");
    },
  ],
  ["timeout", () => new Promise(() => {})],
  ["ok:false", async () => Response.json({ ok: false })],
  [
    "bad shape",
    async () => Response.json({ ok: true, parsed: { name: "Robin Example" } }),
  ],
  ["bad JSON", async () => new Response("{")],
]) {
  const result = await sortResumeText(perfectSource, {
    fetch: fetcher,
    timeoutMs: 10,
  });
  assert.equal(result.onDevice, true, label);
  assert.equal(
    result.coverage.lines,
    result.coverage.covered + result.coverage.placedInOther,
  );
}
let calls = 0;
const sorted = await sortResumeText(perfectSource, {
  fetch: async (url, init) => {
    calls++;
    assert.equal(init.method, "POST");
    assert.deepEqual(JSON.parse(init.body), { text: perfectSource });
    assert.equal(init.credentials, "omit");
    return Response.json({ ok: true, parsed: perfect });
  },
});
assert.equal(calls, 1);
assert.equal(sorted.onDevice, false);
assert.equal(sorted.coverage.placedInOther, 0);
await assert.rejects(
  () =>
    sortResumeText("x".repeat(15001), {
      fetch: () => {
        throw new Error("Must not call");
      },
    }),
  { message: LIMIT_MESSAGE },
);
console.table(rows);
await mkdir(new URL("../e2e/out/", import.meta.url), { recursive: true });
await writeFile(
  new URL("../e2e/out/C2-import-unit-results.json", import.meta.url),
  JSON.stringify({ rows, sources }, null, 2),
);
console.log(
  "PASS import extraction, fallback, reconciliation, limits and endpoint failure checks",
);
