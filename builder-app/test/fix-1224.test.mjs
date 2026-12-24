// Tests per bug class for the 12-24 builder fixes. Pure checks: no browser, no network.
import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";

const { blankResume, createEntry } = await import("../src/model.ts");
const { skillRows } = await import("../src/vendor/utils/skill-rows.ts");
const { buildDocx } = await import("../src/vendor/docx/index.ts");
const { contactHint } = await import("../src/readiness.ts");
const { normalizeSourceWhitespace } = await import("../src/import/extract.ts");
const { unwrapLines } = await import("../src/import/map.ts");
const { skillsLabelOnlyCovered } = await import("../src/import/reconcile.ts");
const { parseResumeText } = await import("../src/import/fallback-parser.ts");
const { reconcileImport } = await import("../src/import/reconcile.ts");
const { fitContactText } = await import("../src/vendor/pdf/templates/shared/contact.ts");

const skill = (over) => ({ ...createEntry("skills"), ...over });

test("B-001/B-002: every typed skill box reaches the skill rows", () => {
  assert.deepEqual(skillRows([skill({ name: "Scheduling", keywords: [] })]), [{ label: "", values: ["Scheduling"] }]);
  assert.deepEqual(skillRows([skill({ name: "Excel", proficiency: "Advanced", keywords: [] })]), [
    { label: "", values: ["Excel (Advanced)"] },
  ]);
  assert.deepEqual(skillRows([skill({ name: "Tools", keywords: ["Pivot tables"] })]), [
    { label: "Tools", values: ["Pivot tables"] },
  ]);
  assert.deepEqual(skillRows([skill({ name: "Skills", keywords: ["A", "B"] })]), [{ label: "", values: ["A", "B"] }]);
  assert.deepEqual(skillRows([skill({ name: "", keywords: [] })]), []);
  assert.deepEqual(skillRows([skill({ name: "X", hidden: true, keywords: [] })]), []);
});

test("B-001/B-002: the Word file prints a name-only skill", async () => {
  const data = blankResume();
  data.basics.name = "Avery Sample";
  data.basics.email = "avery@example.test";
  data.sections.skills.items = [skill({ name: "Zebra scheduling", keywords: [] })];
  const blob = await buildDocx(data);
  const xml = strFromU8(unzipSync(new Uint8Array(await blob.arrayBuffer()))["word/document.xml"]);
  assert.match(xml, /Zebra scheduling/);
});

test("J07: Word headings keep with the next paragraph", async () => {
  const data = blankResume();
  data.basics.name = "Avery Sample";
  data.basics.email = "avery@example.test";
  data.sections.skills.items = [skill({ name: "Scheduling", keywords: [] })];
  const xml = strFromU8(unzipSync(new Uint8Array(await (await buildDocx(data, (id) => id[0].toUpperCase() + id.slice(1))).arrayBuffer()))["word/document.xml"]);
  assert.match(xml, /<w:keepNext/);
});

test("B-014: contact hints warn on obvious typos and stay quiet on real values", () => {
  assert.ok(contactHint("email", "abc"));
  assert.ok(contactHint("email", "a@b"));
  assert.equal(contactHint("email", "avery@example.test"), undefined);
  assert.ok(contactHint("phone", "abc"));
  assert.ok(contactHint("phone", "12"));
  assert.equal(contactHint("phone", "(555) 010-0100"), undefined);
  assert.equal(contactHint("email", ""), undefined);
});

test("J04: invisible joiners are removed from imported text, dates stay readable", () => {
  const text = "Mar 2021 \u2060\u2013\u2060 Present\u200b\ufeff co\u00adop";
  assert.equal(normalizeSourceWhitespace(text), "Mar 2021 \u2013 Present coop");
});

test("J06: a wrapped name, title or summary becomes one line; blank lines stay", () => {
  assert.equal(unwrapLines("FEATHERSTONEHAUGH-\nVANDERMEULEN", { name: true }), "FEATHERSTONEHAUGH-VANDERMEULEN");
  assert.equal(unwrapLines("Anne- Marie Lee", { name: true }), "Anne-Marie Lee");
  assert.equal(unwrapLines("Senior\nNurse"), "Senior Nurse");
  assert.equal(unwrapLines("One line\nwrapped.\n\nSecond paragraph."), "One line wrapped.\n\nSecond paragraph.");
});

test("J05: a bare skills label is covered only when Skills exist", () => {
  assert.equal(skillsLabelOnlyCovered("Regulatory Submissions:", ["FDA 510(k)"]), true);
  assert.equal(skillsLabelOnlyCovered("Regulatory Submissions:", []), false);
  assert.equal(skillsLabelOnlyCovered("Regulatory Submissions:", ["FDA 510(k)"], false), false);
  assert.equal(skillsLabelOnlyCovered("Led the Q3 regulatory filing for two devices:", ["x"]), false);
  assert.equal(skillsLabelOnlyCovered("Email: a@b.test", ["x"]), false);
});

test("B-007: a very long link is shortened for printing, normal ones are not", () => {
  const long = "https://www.example.test/" + "a".repeat(120);
  assert.ok(fitContactText(long).length <= 90);
  assert.equal(fitContactText("linkedin.com/in/avery-sample"), "linkedin.com/in/avery-sample");
  assert.equal(fitContactText("My portfolio with a very long label " + "x ".repeat(40)).includes("..."), false);
});

test("J06/J05: a wrapped name joins; bare skill labels are not skills or Other lines", () => {
  const source = [
    "MARGARETHE FEATHERSTONEHAUGH-",
    "VANDERMEULEN",
    "Regulatory Affairs Manager",
    "marg.v@example.test | (555) 010-0177",
    "",
    "SKILLS",
    "Regulatory Submissions:",
    "FDA 510(k), CE Marking, Technical Files",
    "Quality Systems:",
    "ISO 13485, CAPA, Audits",
  ].join("\n");
  const parsed = parseResumeText(source);
  assert.equal(parsed.name, "MARGARETHE FEATHERSTONEHAUGH-VANDERMEULEN");
  const { resume } = reconcileImport(source, parsed);
  assert.ok(!resume.skills.some((s) => s.endsWith(":")), JSON.stringify(resume.skills));
  assert.ok(resume.skills.includes("CE Marking"));
  assert.ok(!resume.other.some((o) => o.lines.some((l) => /:$/.test(l.trim()))), JSON.stringify(resume.other));
});

test("review: a summary written as bullets keeps one bullet per line", () => {
  assert.equal(unwrapLines("\u2022 First point\n\u2022 Second point"), "\u2022 First point\n\u2022 Second point");
  assert.equal(unwrapLines("- One\n- Two"), "- One\n- Two");
  assert.equal(unwrapLines("Led a team that\nshipped on time"), "Led a team that shipped on time");
});

test("review: a colon label is dropped only inside the Skills block", () => {
  const source = [
    "Pat Lee",
    "Analyst",
    "",
    "PROFESSIONAL SUMMARY",
    "Careful analyst.",
    "",
    "AWARDS",
    "Recognition:",
    "Employee of the Year",
    "",
    "SKILLS",
    "Reporting:",
    "Excel, SQL, Tableau",
  ].join("\n");
  const { resume } = reconcileImport(source, parseResumeText(source));
  const everything = JSON.stringify(resume);
  assert.ok(everything.includes("Recognition:"), "a label from another section is kept");
  assert.ok(!resume.skills.some((s) => s.endsWith(":")));
  assert.ok(resume.skills.includes("Excel"));
});
