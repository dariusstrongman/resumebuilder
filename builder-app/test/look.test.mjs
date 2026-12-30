// The ATSHack look is the live tailored resume (look-spec.json comes out of the live renderer). fixtures/live-look.json holds where the live
// renderer puts every line; a change on either side that moves a line fails here. Also: jobs stay whole, every skills row reads across, Word = PDF.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, test } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { lookTools } from "../scripts/draw-node.mjs";
import { fromTailored } from "./from-text.mjs";
const tools = await lookTools();
after(() => tools.close());
const model = await tools.load("/src/model.ts"),
  { houseLayouts } = await tools.load("/src/house/spec.ts"),
  { enforceResumeStyle } = await tools.load("/src/vendor/schema/resume/policy.ts"),
  { parseResumeData } = await tools.load("/src/vendor/schema/resume/data.ts"),
  { renderResume } = await tools.load("/src/vendor/pdf/forme/render.ts");
const forme = await import("@formepdf/core");
const live = JSON.parse(await readFile(new URL("fixtures/live-look.json", import.meta.url), "utf8"));

async function linesOf(pdf) {
  const doc = await getDocument({ data: new Uint8Array(pdf), disableFontFace: true, verbosity: 0 }).promise,
    out = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n),
      rows = new Map();
    for (const item of (await page.getTextContent()).items) {
      if (!item.str?.trim()) continue;
      const y = page.view[3] - item.transform[5],
        key = [...rows.keys()].find((k) => Math.abs(k - y) < 3) ?? y;
      rows.set(key, [...(rows.get(key) ?? []), [item.transform[4], item.str]]);
    }
    for (const [y, parts] of [...rows].sort((a, b) => a[0] - b[0]))
      out.push([n - 1, y, Math.min(...parts.map((p) => p[0])), parts.sort((a, b) => a[0] - b[0]).map((p) => p[1]).join(" ").replace(/\s+/g, " ").trim()]);
  }
  return out;
}
const plain = (text) => text.replace(/[\s\u00a0|•]+/g, "");

for (const [name, item] of Object.entries(live))
  test(`every line stands where the live resume has it: ${name}`, async () => {
    const data = enforceResumeStyle(parseResumeData(fromTailored(item, model))),
      index = houseLayouts.findIndex((layout) => layout.name === item.layout);
    assert.ok(index >= 0);
    const drawn = await renderResume({ renderSerializedDocWithLayout: (d) => forme.renderSerializedDocWithLayout(d) }, { data, renderOptions: { house: { index } } });
    const mine = await linesOf(drawn.pdf),
      a = houseLayouts[index];
    // page 1 only: page 2 starts where each file's own page break falls
    const theirs = item.lines.filter((line) => line[0] === 0),
      ours = mine.filter((line) => line[0] === 0);
    const count = Math.min(theirs.length, ours.length);
    assert.ok(count > 25 && Math.abs(theirs.length - ours.length) <= 8, `${theirs.length} and ${ours.length} lines`);
    for (let n = 0; n < count; n++) {
      assert.equal(plain(ours[n][3]), plain(theirs[n][3]), `line ${n + 1}`);
      assert.ok(Math.abs(ours[n][2] - theirs[n][2]) < 2, `line ${n + 1} starts at ${ours[n][2]}, live ${theirs[n][2]}`);
      if (n) {
        const step = (rows) => rows[n][1] - rows[n - 1][1];
        assert.ok(Math.abs(step(ours) - step(theirs)) < 3, `gap above "${ours[n][3].slice(0, 40)}": ${step(ours).toFixed(1)}, live ${step(theirs).toFixed(1)} (${a.name})`);
      }
    }
  });

const person = (jobs, bullets, long = true) => {
  const data = model.blankResume(),
    line = (n) => (long ? `Planned the weekly stock count for area ${n} with the shift lead and wrote down every difference above two cartons for the site manager.` : `Counted area ${n}.`);
  data.basics.name = "Avery Sample";
  data.basics.email = "avery@example.test";
  data.basics.location = "Dayton, OH";
  data.summary.content = model.textToHtml("Warehouse lead with nine years in regional distribution. Runs an evening team of fourteen and trains new drivers.");
  data.sections.experience.items = Array.from({ length: jobs }, (_, j) => ({ ...model.createEntry("experience"), position: `Shift Lead ${j + 1}`, company: "Made Up Freight", location: "Dayton, OH", period: `Jan ${2020 - j} - Dec ${2020 - j}`, dates: undefined, roles: [], description: model.textToHtml(Array.from({ length: bullets }, (_, b) => `- ${line(`${j + 1}${b + 1}`)}`).join("\n")) }));
  data.sections.skills.items = [
    { ...model.createEntry("skills"), name: "Operations", keywords: ["Cycle Counting", "Dock Scheduling"] },
    { ...model.createEntry("skills"), name: "Training", keywords: ["Forklift Safety, Made Up Institute (2023)", "Lockout Rules, Made Up College (2021)"] },
  ];
  data.sections.education.items = [{ ...model.createEntry("education"), degree: "A.A.S.", area: "Logistics", school: "Made Up College", location: "Dayton, OH", period: "2014", dates: undefined }];
  return data;
};
const looks = ["atshack", "modern", "executive", "bold"];

for (const look of looks)
  test(`${look}: no job stands on two pages, skills rows read across, dates are at the right`, async () => {
    const data = person(look === "atshack" ? 6 : 4, 4);
    data.metadata.template = look;
    data.pageChoice = 2;
    const { pageMap, pdf, fills, docx } = await tools.draw(data);
    assert.equal(pageMap.pages.length, 2);
    for (const job of data.sections.experience.items)
      assert.equal(new Set(pageMap.nodes.filter((node) => node.itemId === job.id).map((node) => node.page)).size, 1, job.position);
    assert.ok(fills[0] > 0.7, `page 1 ends at ${fills[0]}`);
    const lines = await linesOf(pdf),
      xml = strFromU8(unzipSync(docx)["word/document.xml"]);
    // Darius 12-29: "i dont want training courses 1 per line". Like every skills row, they read across with commas.
    const courses = "Forklift Safety, Made Up Institute (2023), Lockout Rules, Made Up College (2021)";
    assert.ok(plain(lines.map((line) => line[3]).join(" ")).includes(`Training:${plain(courses)}`), "the courses follow each other in the PDF");
    assert.ok(xml.includes(courses), "and in the Word file");
    // The Word file opens page 2 at the same job as the PDF, so no job is cut in two there either.
    const broken = xml.split("<w:p>").filter((p) => /<w:pageBreakBefore(?: w:val="true")?\/>/.test(p));
    assert.equal(broken.length, 1);
    const top = pageMap.nodes.filter((node) => node.page === 1 && node.kind === "item").sort((x, y) => x.y - y.y)[0];
    assert.ok(broken[0].includes(data.sections.experience.items.find((item) => item.id === top.itemId).position));
    // Executive keeps its design: the dates stand at the right of the employer's line.
    const beside = look === "executive" ? /^Made Up Freight . Dayton, OH Jan 2020 . Dec 2020$/ : /^Shift Lead 1\b.*Jan 2020 . Dec 2020$/;
    assert.ok(lines.some((line) => beside.test(line[3])), "dates at the right of the heading");
  });

test("atshack: a very long job may stand on two pages, with two bullets on each side", async () => {
  const data = person(1, 26);
  data.pageChoice = 2;
  const { pdf, pageMap } = await tools.draw(data);
  assert.equal(pageMap.pages.length, 2);
  const at = (page) => pdf && pageMap.nodes.some((node) => node.page === page && node.itemId === data.sections.experience.items[0].id);
  assert.ok(at(0) && at(1));
  const lines = await linesOf(pdf);
  assert.ok(lines.filter((line) => line[0] === 1 && line[3].startsWith("•")).length >= 2);
});

test("atshack: too little text for two pages leaves the page exactly as it is", async () => {
  const data = person(2, 2, false);
  data.pageChoice = 1;
  const one = await linesOf((await tools.draw(data)).pdf);
  data.pageChoice = 2;
  assert.deepEqual(await linesOf((await tools.draw(data)).pdf), one);
});

test("atshack: the Word file has the PDF's size, font and page break", async () => {
  const data = person(6, 4);
  data.pageChoice = 2;
  const { docx, choice, pageMap } = await tools.draw(data);
  const xml = strFromU8(unzipSync(docx)["word/document.xml"]),
    a = houseLayouts[choice.index];
  assert.ok(xml.includes('w:ascii="Arial"') && !/Calibri|Carlito|Georgia|Gelasio/.test(xml));
  assert.ok(xml.includes(`<w:sz w:val="${a.body * 2}"/>`));
  const broken = xml.split("<w:p>").filter((p) => p.includes("<w:pageBreakBefore/>"));
  assert.equal(broken.length, 1);
  const opening = pageMap.nodes.filter((node) => node.page === 1 && node.kind === "item").sort((x, y) => x.y - y.y)[0];
  const job = data.sections.experience.items.find((item) => item.id === opening.itemId);
  if (job) assert.ok(broken[0].includes(job.position), "the Word file opens page 2 at the same job");
});

test("a job heading that is too long for one line keeps its date beside the title", async () => {
  const data = person(1, 2);
  Object.assign(data.sections.experience.items[0], { position: "Senior Regional Warehouse Operations Manager", company: "Made Up International Freight and Logistics Company", location: "Dayton, OH" });
  const lines = await linesOf((await tools.draw(data)).pdf);
  assert.ok(lines.some((line) => line[3] === "Senior Regional Warehouse Operations Manager Jan 2020 - Dec 2020"));
  assert.ok(lines.some((line) => line[3] === "Made Up International Freight and Logistics Company | Dayton, OH"));
});
