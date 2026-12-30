// NO_LOST_SECTION + NO_ADDED_LENGTH + PAGE_CHOICE (12-21). A real upload ("EDUCATION & CERTIFICATIONS" under the skills)
// lost its Education on "Sort on this device only", and "Read my resume" came out longer than the upload (a skills line
// repeated in Other, the heading kept as a line) and was spread to 2 pages on a 1-page pick.
// For every resume here, through BOTH sort paths (on-device parser, and server replies incl. planted bad ones):
//   every summary / experience / education / skills section of the source comes out as that section,
//   no word comes out more often than the source has it, and no section heading is kept as a content line.
// Real files outside the repo: ATSHACK_REAL_DIR=<folder of .txt/.docx/.pdf> node --test test/import-sections.test.mjs
import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import path from "node:path";
import { test } from "node:test";
import { parse } from "node-html-parser";

const pdfModule = import.meta.resolve("pdfjs-dist/legacy/build/pdf.mjs");
const worker = import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "pdfjs-dist") return next(pdfModule, context);
    if (specifier === "pdfjs-dist/build/pdf.worker.mjs?url")
      return next("data:text/javascript," + encodeURIComponent(`export default ${JSON.stringify(worker)}`), context);
    return next(specifier, context);
  },
});
const { extractResumeFile } = await import("../src/import/extract.ts");
const { getHeadingKind, parseResumeText, sourceSections } = await import("../src/import/fallback-parser.ts");
const { importStrings, lostSections, normalizeImport, reconcileImport } = await import("../src/import/reconcile.ts");
const { housePageTarget } = await import("../src/page-choice.ts");
const { isVisibleSummary } = await import("../src/vendor/pdf/templates/shared/filtering.ts");

function xmlNode(node) {
  return {
    nodeType: node.nodeType,
    localName: node.rawTagName?.split(":").at(-1),
    get textContent() { return node.textContent; },
    get children() { return node.children.map(xmlNode); },
    get childNodes() { return node.childNodes.map(xmlNode); },
    getElementsByTagNameNS: (_, name) => node.getElementsByTagName("w:" + name),
  };
}
globalThis.Node = { ELEMENT_NODE: 1 };
globalThis.DOMParser = class {
  parseFromString(xml) {
    const document = parse(xml);
    return { documentElement: xmlNode(document.firstElementChild), getElementsByTagName: (name) => document.getElementsByTagName(name) };
  }
};

const here = (p) => new URL(p, import.meta.url);
async function sourceOf(file) {
  if (file.endsWith(".txt")) return (await readFile(file, "utf8")).trimEnd();
  return extractResumeFile(new File([await readFile(file)], path.basename(file)));
}
async function resumes() {
  const files = [];
  const fixtures = path.dirname(new URL(here("./fixtures/x")).pathname.replace(/^\/(\w:)/, "$1"));
  for (const f of ["joined-headings.txt", "import-audit.txt", "import-c.txt", "import-a.pdf", "import-b.docx"])
    files.push(path.join(fixtures, f));
  for (const f of await readdir(path.join(fixtures, "okafor"))) files.push(path.join(fixtures, "okafor", f));
  // Finished resumes of made-up people, as our own engine writes them: customers upload those too. (Until 12-30 this read the
  // site's sample files; the site only keeps pictures of them now.)
  const finished = path.join(fixtures, "finished");
  for (const f of await readdir(finished)) files.push(path.join(finished, f));
  const real = process.env.ATSHACK_REAL_DIR;
  if (real) for (const f of await readdir(real)) if (/\.(txt|docx|pdf)$/i.test(f)) files.push(path.join(real, f));
  return files;
}

const words = (s) => normalizeImport(s).match(/[\p{L}\p{N}]+/gu) ?? [];
function assertSorted(label, source, result) {
  const { resume } = result;
  const lost = lostSections(source, resume).map((s) => s.heading);
  assert.ok(!lost.length, label + ": a source section came out empty: " + lost.join(" | "));
  // NO_ADDED_LENGTH: every word comes out at most as often as the source has it (section labels such as "Other" excluded).
  const have = new Map();
  for (const w of words(source)) have.set(w, (have.get(w) ?? 0) + 1);
  const out = new Map();
  const body = { ...resume, other: resume.other.map((o) => o.lines) };
  for (const w of words(importStrings(body).join("\n"))) out.set(w, (out.get(w) ?? 0) + 1);
  const extra = [...out].filter(([w, n]) => n > (have.get(w) ?? 0)).map(([w, n]) => `${w} x${n - (have.get(w) ?? 0)}`);
  assert.ok(!extra.length, label + ": the sorted resume repeats or adds words: " + extra.join(", "));
  const headingLines = resume.other.flatMap((o) => o.lines).filter((l) => getHeadingKind(l));
  assert.ok(!headingLines.length, label + ": a section heading was kept as a content line: " + headingLines.join(" | "));
}

test("joined section headings name their section; skill lines never become headings", () => {
  assert.equal(getHeadingKind("EDUCATION & CERTIFICATIONS"), "education");
  assert.equal(getHeadingKind("Education and Certifications"), "education");
  assert.equal(getHeadingKind("Skills & Tools"), "skills");
  assert.equal(getHeadingKind("Licenses / Certifications"), "other");
  assert.equal(getHeadingKind("Python & SQL"), undefined);
  assert.equal(getHeadingKind("Cloud & DevOps: AWS"), undefined);
});

test("the planted 12-21 upload keeps Education on the device sort", async () => {
  const source = await sourceOf(path.join(path.dirname(new URL(here("./fixtures/x")).pathname.replace(/^\/(\w:)/, "$1")), "joined-headings.txt"));
  const { resume } = reconcileImport(source, parseResumeText(source));
  assert.equal(resume.education.length, 2);
  assert.ok(resume.skills.includes("AWS (EC2, S3, IAM, VPC, CloudWatch)"));
  assert.ok(!resume.skills.some((s) => /education|western|example state/i.test(s)), "education lines leaked into Skills");
  assert.match(resume.summary, /^Currently administers server hardware/, "the summary was lost");
  // CERTS_OWN_SECTION: the certification line leaves the B.S. entry for its own section, word for word
  assert.deepEqual(resume.education.flatMap((e) => e.details), []);
  assert.deepEqual(resume.other.find((o) => o.heading === "Certifications")?.lines,
    ["AWS Certified Solutions Architect, AWS Certified Cloud Practitioner, CompTIA Data+, ITIL 4"]);
  // the same through the server path when the AI hangs the certs under the degree and drops the summary
  const ai = parseResumeText(source);
  ai.summary = "";
  ai.education[1].details = ["AWS Certified Solutions Architect", "AWS Certified Cloud Practitioner", "CompTIA Data+", "ITIL 4"];
  const fromAi = reconcileImport(source, ai).resume;
  assert.match(fromAi.summary, /^Currently administers/, "server path lost the summary");
  assert.equal(fromAi.other.find((o) => o.heading === "Certifications")?.lines.length, 4);
});

test("the one-line list of earlier jobs on our own finished resume comes back as jobs, once", () => {
  const source = ["AVERY SAMPLE", "Dayton, OH | 312-555-0142 | avery@example.test", "", "PROFESSIONAL EXPERIENCE", "Shift Lead | Made Up Freight | Dayton, OH\tJan 2020 - Present", "• Ran an evening team of 14.",
    "Earlier experience: Statistics Tutor, Learning Center, Made Up University (Aug 2013 - Dec 2014): Tutored 8-12 students weekly; Cashier, Oakline Grocers (2010 - 2012)", "", "EDUCATION", "B.S. in Statistics, minor in Computer Science | Made Up University | GPA 3.6\tDec 2012"].join("\n");
  const ai = parseResumeText(source);
  for (const { resume } of [reconcileImport(source, ai), reconcileImport(source, { ...ai, experience: ai.experience.map((job) => ({ ...job })) })]) {
    assert.deepEqual(resume.experience.map((j) => [j.title, j.company, j.dates, j.bullets]), [
      ["Shift Lead", "Made Up Freight", "Jan 2020 - Present", ["Ran an evening team of 14."]],
      ["Statistics Tutor", "Learning Center, Made Up University", "Aug 2013 - Dec 2014", ["Tutored 8-12 students weekly"]],
      ["Cashier", "Oakline Grocers", "2010 - 2012", []],
    ]);
    assert.deepEqual(resume.education[0].details, ["minor in Computer Science", "GPA 3.6"]);
    assert.deepEqual(resume.other, []);
  }
});

test("every source section survives both sort paths, nothing is added", async (t) => {
  const files = await resumes();
  assert.ok(files.length >= 10, "too few resumes to check");
  for (const file of files) {
    const label = path.basename(file);
    const source = await sourceOf(file);
    if (!source.trim()) continue;
    await t.test(label, () => {
      // Path 1: Sort on this device only.
      assertSorted(label + " (device)", source, reconcileImport(source, parseResumeText(source)));
      // Path 2: Read my resume. A faithful server reply, plus the two real failure shapes planted:
      // (a) the section dumped into Skills / dropped, (b) a line repeated in Other with its heading.
      const good = parseResumeText(source);
      assertSorted(label + " (server)", source, reconcileImport(source, good));
      // The same resume pasted as ONE line (a real 12-21 upload): sorted right, it must not come back twice as long.
      const flat = source.split(/\r?\n/).filter((l) => l.trim()).join("  ");
      assertSorted(label + " (one-line paste, server)", flat, reconcileImport(flat, good));
      const dropped = { ...structuredClone(good), education: [], summary: "" };
      dropped.skills.push(...good.education.flatMap((e) => [e.degree, e.school].filter(Boolean)));
      assertSorted(label + " (server dropped a section)", source, reconcileImport(source, dropped));
      const repeated = structuredClone(good);
      const line = source.split(/\r?\n/).find((l) => l.trim().length > 30 && !getHeadingKind(l));
      const heading = sourceSections(source)[0]?.heading;
      if (line) repeated.other.push({ heading: "Other", lines: [line.trim(), line.trim(), heading].filter(Boolean) });
      assertSorted(label + " (server repeated a line)", source, reconcileImport(source, repeated));
    });
  }
});

test("an empty summary draws no heading; 1 page unless 2 pages was picked", () => {
  assert.equal(isVisibleSummary({ hidden: false, content: "<p></p>" }), false);
  assert.equal(isVisibleSummary({ hidden: false, content: "<p>&nbsp;</p>" }), false);
  assert.equal(isVisibleSummary({ hidden: false, content: "<p>Builds things.</p>" }), true);
  assert.equal(housePageTarget({}), 1);
  assert.equal(housePageTarget({ pageChoice: 1 }), 1);
  assert.equal(housePageTarget({ pageChoice: 2 }), 2);
});

test("the house fit aims at the picked page count, never at the first render's", async () => {
  const src = await readFile(here("../src/vendor/pdf/browser.tsx"), "utf8");
  assert.match(src, /fitHouse\([^;]*housePageTarget\(input\.data\)/);
  assert.doesNotMatch(src, /wanted = extent\(result\)\.pages/);
});
