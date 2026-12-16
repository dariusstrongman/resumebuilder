import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { Document, Packer, Paragraph } from "docx";
import { parse } from "node-html-parser";
import { PDFDocument } from "pdf-lib";

// Use PDF.js's Node build and resolve the worker URL that Vite supplies in the app.
const pdfModule = import.meta.resolve("pdfjs-dist/legacy/build/pdf.mjs");
const worker = import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs");
const workerModule =
  "data:text/javascript," +
  encodeURIComponent(`export default ${JSON.stringify(worker)}`);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "pdfjs-dist") return next(pdfModule, context);
    if (specifier === "pdfjs-dist/build/pdf.worker.mjs?url")
      return next(workerModule, context);
    return next(specifier, context);
  },
});

const { extractResumeFile } = await import("../src/import/extract.ts");
const { parseResumeText } = await import("../src/import/fallback-parser.ts");
const { mapImportedResume } = await import("../src/import/map.ts");
const { reconcileImport } = await import("../src/import/reconcile.ts");
const { sortResumeText } = await import("../src/import/sort.ts");
const { emptyParsedResume } = await import("../src/import/types.ts");
const fixture = (name) =>
  readFile(new URL("./fixtures/" + name, import.meta.url), "utf8");
const source = (await fixture("import-audit.txt")).trimEnd();
const serverReply = JSON.parse(await fixture("import-audit-server.json"));
const lines = source.split(/\r?\n/);

// Supply the DOM methods the Word extractor uses for these generated documents.
function xmlNode(node) {
  return {
    nodeType: node.nodeType,
    localName: node.rawTagName?.split(":").at(-1),
    get textContent() {
      return node.textContent;
    },
    get children() {
      return node.children.map(xmlNode);
    },
    get childNodes() {
      return node.childNodes.map(xmlNode);
    },
    getElementsByTagNameNS: (_, name) => node.getElementsByTagName("w:" + name),
  };
}

async function docxSource(t) {
  globalThis.Node = { ELEMENT_NODE: 1 };
  globalThis.DOMParser = class {
    parseFromString(xml) {
      const document = parse(xml);
      return {
        documentElement: xmlNode(document.firstElementChild),
        getElementsByTagName: (name) => document.getElementsByTagName(name),
      };
    }
  };
  t.after(() => {
    delete globalThis.Node;
    delete globalThis.DOMParser;
  });
  const doc = new Document({
    sections: [{ children: lines.map((line) => new Paragraph(line)) }],
  });
  return extractResumeFile(new File([await Packer.toBuffer(doc)], "audit.docx"));
}

async function pdfSource() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  for (const [index, line] of lines.entries()) {
    const y = 740 - index * 20;
    if (line.startsWith("Excel, ")) {
      // Exercise the extractor's gap between text runs on one PDF row.
      page.drawText("Excel,", { size: 11, x: 40, y });
      page.drawText(line.slice("Excel, ".length), { size: 11, x: 90, y });
    } else {
      page.drawText(line, { size: 11, x: 40, y });
    }
  }
  return extractResumeFile(new File([await pdf.save()], "audit.pdf"));
}

function assertAuditContent({ resume, dropped, coverage }) {
  assert.deepEqual(resume.education, serverReply.parsed.education);
  assert.deepEqual(resume.skills, serverReply.parsed.skills);
  assert.equal(resume.experience.length, 2);
  for (const job of serverReply.parsed.experience) {
    assert.deepEqual(
      resume.experience.find(({ title }) => title === job.title),
      job,
    );
  }
  assert.deepEqual(resume.other, []);
  assert.deepEqual(dropped, []);
  assert.equal(coverage.placedInOther, 0);
}

test("F1 keeps education, skills and jobs from audit text, PDF, DOCX and server reply", async (t) => {
  for (const [label, extract] of [
    ["plain text", () => source],
    ["PDF", pdfSource],
    ["DOCX", docxSource],
  ]) {
    await t.test(label, async (t) => {
      const text = await extract(t);
      assert.deepEqual(
        text
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => line.replace(/ {2,}/g, " ")),
        lines,
      );
      if (label === "PDF") assert.match(text, /^Excel, {2}Scheduling/m);
      const result = await sortResumeText(text, {
        fetch: async () => new Response(null, { status: 502 }),
      });
      assert.equal(result.onDevice, true);
      assertAuditContent(result);
    });
  }
  await t.test("recorded server reply", () => {
    assertAuditContent(reconcileImport(source, serverReply.parsed));
  });
});

test("F1 recognizes heading aliases, degree layouts and bullet skills", () => {
  const cases = [
    [
      "Bachelor of Arts, Business Administration, Fictional Lakes College, 2015 - 2019",
      "Bachelor of Arts",
      "Fictional Lakes College",
      "Business Administration",
      "2015 - 2019",
    ],
    [
      "Lone Star College - A.A. Business (2018)",
      "A.A.", "Lone Star College", "Business", "2018",
    ],
    [
      "A.A. Business\nLONE STAR COLLEGE\n2018",
      "A.A.", "LONE STAR COLLEGE", "Business", "2018",
    ],
    [
      "Lone Star College (2018)\nAssociate of Arts\nBusiness",
      "Associate of Arts", "Lone Star College", "Business", "2018",
    ],
    [
      "2018 A.A., Business, Lone Star College",
      "A.A.", "Lone Star College", "Business", "2018",
    ],
  ];
  for (const [entry, degree, school, field, dates] of cases) {
    const text = [
      "Jordan Avery",
      "PROFESSIONAL Summary :", "Freight analyst.",
      "Work Experience:", "Dispatch Clerk, Gulf Freight Co, Houston, TX, 2019 - 2021",
      "- Booked driver routes.", "• Tracked deliveries.",
      "EDUCATION AND TRAINING:", entry,
      "KEY Skills :", "- Excel", "SQL", "2. Scheduling, Route planning",
    ].join("\n");
    const { resume } = reconcileImport(text, parseResumeText(text));
    assert.deepEqual(
      resume.education,
      [{ degree, school, field, dates, details: [] }],
      entry,
    );
    assert.deepEqual(resume.skills, [
      "Excel", "SQL", "Scheduling", "Route planning",
    ]);
    assert.deepEqual(resume.experience[0].bullets, [
      "Booked driver routes.", "Tracked deliveries.",
    ]);
    assert.deepEqual(resume.other, []);
  }
});

test("F1 keeps job fields with column breaks and dates inside bullets", () => {
  const text = [
    "Jordan Avery",
    "Employment",
    "Operations Analyst",
    "Bayou Logistics | Houston, TX",
    "Jan 2022 – Present",
    "- Compared totals from 2019 - 2021.",
    "Dispatch Clerk | Gulf Freight Co  Mar 2019 - Dec 2021 | Houston, TX",
    "• Booked driver routes.",
  ].join("\n");
  const { resume } = reconcileImport(text, parseResumeText(text));
  assert.deepEqual(resume.experience, [
    {
      title: "Operations Analyst",
      company: "Bayou Logistics",
      location: "Houston, TX",
      dates: "Jan 2022 – Present",
      bullets: ["Compared totals from 2019 - 2021."],
    },
    {
      title: "Dispatch Clerk",
      company: "Gulf Freight Co",
      location: "Houston, TX",
      dates: "Mar 2019 - Dec 2021",
      bullets: ["Booked driver routes."],
    },
  ]);
  assert.deepEqual(resume.other, []);
});

test("F1 keeps unmatched content and skips standalone headings in either sorter's Other", () => {
  const headings = [
    "Summary", "Professional Summary", "Professional Profile", "Profile", "Objective",
    "Experience", "Work Experience", "Professional Experience", "Employment",
    "Employment History", "Work History", "Education", "Education and Training",
    "Skills", "Technical Skills", "Key Skills", "Core Competencies",
    "Certifications", "Projects", "Volunteer", "Awards", "Languages",
  ].map((heading) => heading.toUpperCase() + ":");
  const unmatched = "Available after 6 p.m.";
  const text = ["Jordan Avery", ...headings, unmatched].join("\n");
  const parsed = {
    ...emptyParsedResume(),
    name: "Jordan Avery",
    other: [{ heading: "", lines: headings }, { heading: "Summary", lines: [] }],
  };
  assert.deepEqual(reconcileImport(text, parsed).resume.other, [
    { heading: "Other", lines: [unmatched] },
  ]);
  const deviceText = text + "\nVolunteer:\nPacked boxes.";
  const device = reconcileImport(
    deviceText,
    parseResumeText(deviceText),
  );
  assert.deepEqual(device.resume.other, [
    { heading: "LANGUAGES:", lines: [unmatched] },
    { heading: "Volunteer:", lines: ["Packed boxes."] },
  ]);
});

test("F4 imports the audit jobs newest first on both sorter paths", async () => {
  const device = await sortResumeText(source, { local: true });
  const server = await sortResumeText(source, {
    fetch: async () => Response.json(serverReply),
  });
  assert.equal(device.onDevice, true);
  assert.equal(server.onDevice, false);
  for (const { resume } of [device, server]) {
    const expected = ["Operations Analyst", "Dispatch Clerk"];
    assert.deepEqual(resume.experience.map(({ title }) => title), expected);
    assert.deepEqual(
      mapImportedResume(resume).sections.experience.items.map(({ position }) => position),
      expected,
    );
  }
});

test("F4 sorts ongoing jobs and month dates, keeping ties and undated jobs in file order", () => {
  const jobs = [
    ["Undated first", ""],
    ["Older end", "Jul 2021 - Feb 2023"],
    ["Earlier start", "Jan 2019 - Nov 2023"],
    ["Current role", "Mar 2020 - Current"],
    ["First tie", "Feb 2020 - Nov 2023"],
    ["Second tie", "Feb 2020 - Nov 2023"],
    ["Now role", "Jun 2023 - Now"],
    ["Unclear dates", "A while ago"],
    ["Present role", "Sep 2022 - Present"],
  ];
  const text = jobs.map((job) => job.join(" | ")).join("\n");
  const { resume } = reconcileImport(text, {
    ...emptyParsedResume(),
    experience: jobs.map(([title, dates]) => ({
      title, dates, company: "", location: "", bullets: [],
    })),
  });
  assert.deepEqual(resume.experience.map(({ title }) => title), [
    "Now role", "Present role", "Current role", "First tie", "Second tie",
    "Earlier start", "Older end", "Undated first", "Unclear dates",
  ]);
});

// Rule (12-15): a skills label line never comes back as a duplicate line in Other (every label, every separator).
test("S1 skills label lines already in Skills are not put back in Other", () => {
  const labels = [
    "Languages", "Frameworks", "Tools", "Technologies", "Databases", "Cloud", "Libraries", "Platforms",
    "Methodologies", "Soft Skills", "Technical Skills", "Core Skills", "Software", "Programming Languages",
  ];
  const separators = [": ", "  ", "\t", " | "];
  const items = ["Python", "JavaScript", "Figma"];
  for (const label of labels) {
    for (const sep of separators) {
      const joiner = sep === "\t" || sep === "  " ? sep : ", ";
      const line = label + sep + items.join(joiner);
      const text = ["Jordan Avery", "Skills", line].join("\n");
      const { resume } = reconcileImport(text, { ...emptyParsedResume(), name: "Jordan Avery", skills: items });
      assert.deepEqual(resume.other, [], JSON.stringify(line));
    }
  }
  // A label line with an item that is NOT in Skills must still be kept (nothing silently lost).
  const text = ["Jordan Avery", "Skills", "Languages  Python, Rust"].join("\n");
  const { resume } = reconcileImport(text, { ...emptyParsedResume(), name: "Jordan Avery", skills: ["Python"] });
  assert.ok(resume.other.some((s) => s.lines.some((l) => l.includes("Rust"))));
});
