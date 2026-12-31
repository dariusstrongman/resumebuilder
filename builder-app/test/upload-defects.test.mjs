import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { registerHooks } from "node:module";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { parse } from "node-html-parser";
import { PDFDocument } from "pdf-lib";
import { parseSync, transformSync } from "rolldown/utils";

const src = new URL("../src/", import.meta.url);
const pdfModule = import.meta.resolve("pdfjs-dist/legacy/build/pdf.mjs");
const assetModule = (url) =>
  "data:text/javascript," + encodeURIComponent("export default " + JSON.stringify(url));

// Supply the asset URLs and JSX transform that Vite provides in the app.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "pdfjs-dist") return next(pdfModule, context);
    if (specifier === "pdfjs-dist/build/pdf.worker.mjs?url")
      return next(assetModule(import.meta.resolve("pdfjs-dist/legacy/build/pdf.worker.mjs")), context);
    if (specifier.endsWith(".wasm?url"))
      return next(assetModule(import.meta.resolve(specifier.slice(0, -4))), context);
    let path;
    if (specifier === "#react-pdf-renderer") path = new URL("vendor/pdf/forme/primitives", src);
    else if (specifier.startsWith("@reactive-resume/"))
      path = new URL("vendor/" + specifier.slice("@reactive-resume/".length), src);
    else if (specifier.startsWith(".") && context.parentURL?.startsWith(src.href))
      path = new URL(specifier, context.parentURL);
    if (path) {
      for (const suffix of [".tsx", "/index.tsx", "/index.ts"]) {
        const url = new URL(path.href + suffix);
        if (existsSync(url)) return { url: url.href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.startsWith(src.href) && url.endsWith(".tsx")) {
      const filename = fileURLToPath(url);
      const { code, errors } = transformSync(filename, readFileSync(filename, "utf8"), {
        jsx: { runtime: "automatic" },
      });
      assert.deepEqual(errors, [], filename);
      return { format: "module", source: code, shortCircuit: true };
    }
    return next(url, context);
  },
});

const { extractResumeFile, extractPdf } = await import("../src/import/extract.ts");
const { parseResumeText } = await import("../src/import/fallback-parser.ts");
const { importedResumePatch } = await import("../src/import/map.ts");
const { reconcileImport } = await import("../src/import/reconcile.ts");
const { sortResumeText } = await import("../src/import/sort.ts");
const { emptyParsedResume } = await import("../src/import/types.ts");
const { inferCareerStage } = await import("../src/journey-rules.ts");
const { blankResume } = await import("../src/model.ts");
const { builderTemplates } = await import("../src/vendor/schema/templates.ts");

const jobHeader = "Engineer | Example Logistics | Jan 2023 - Jan 2024";
const split = [
  "Developed and maintained the shipment tracking API in Python and Django, raising automated unit",
  "and integration test coverage to 82%.",
];
const whole = split.join(" ");
const source = ["Daniel Example", "Experience", jobHeader, ...split].join("\n");

test("server sort retries only transient failures and keeps successful server results", async (t) => {
  const reply = { ok: true, parsed: { ...emptyParsedResume(), name: "Daniel" } };
  for (const [statuses, onDevice] of [
    [[503, 503, 200], false],
    [[503, 503, 503], true],
    [[429], true],
    [[400], true],
    [[413], true],
    [[0, 200], false],
    [[500, 502, 504], true],
  ]) {
    await t.test(statuses.join(", "), async () => {
      let calls = 0;
      const result = await sortResumeText(source, {
        retryDelaysMs: [0, 0],
        fetch: async () => {
          const status = statuses[calls++];
          assert(status !== undefined, "unexpected retry");
          if (status === 0) throw new TypeError("Network request failed");
          return Response.json(status === 200 ? reply : { error: "busy" }, { status });
        },
      });
      assert.equal(calls, statuses.length);
      assert.equal(result.onDevice, onDevice);
      assert.equal(result.resume.name, onDevice ? "Daniel Example" : "Daniel");
    });
  }
});

test("a timed-out request is retried with a fresh signal", async () => {
  const signals = [];
  const result = await sortResumeText(source, {
    timeoutMs: 20,
    retryDelaysMs: [0, 0],
    fetch: async (_, { signal }) => {
      signals.push(signal);
      if (signals.length === 1) return new Promise(() => {});
      assert(!signal.aborted);
      return Response.json({ ok: true, parsed: parseResumeText(source) });
    },
  });
  assert.equal(result.onDevice, false);
  assert.equal(signals.length, 2);
  assert(signals[0].aborted);
  assert.notEqual(signals[0], signals[1]);
});

test("cancelling aborts an active request or the retry delay", async () => {
  for (const duringDelay of [false, true]) {
    const controller = new AbortController();
    let calls = 0;
    const sorted = sortResumeText(source, {
      signal: controller.signal,
      retryDelaysMs: [1000, 0],
      fetch: async () => {
        calls++;
        setTimeout(() => controller.abort(), 10);
        if (!duringDelay) return new Promise(() => {});
        return new Response(null, { status: 503 });
      },
    });
    await assert.rejects(sorted, { name: "AbortError" });
    assert.equal(calls, 1);
  }
});

// Supply the DOM methods the Word extractor uses, as in the import audit.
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

async function wordSource(bytes) {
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
  try {
    return await extractResumeFile(new File([bytes], "resume.docx"));
  } finally {
    delete globalThis.Node;
    delete globalThis.DOMParser;
  }
}

function assertWholeBullets(resume, expected) {
  assert.deepEqual(resume.experience.map(({ title }) => title), Object.keys(expected));
  for (const { title, bullets } of resume.experience) {
    assert.deepEqual(bullets, expected[title], title);
    for (const bullet of bullets) {
      assert.doesNotMatch(bullet, /^\p{Ll}/u);
      assert.doesNotMatch(bullet, /^(?:(?:and|or|to|with|for|of|in|by|while|including|across|from)\b|&)/i);
      assert(!resume.other.some(({ lines }) => lines.some((line) => bullet.includes(line.trim()))));
    }
  }
}

const okaforFile = (name) => readFile(new URL("./fixtures/okafor/" + name, import.meta.url));

test("the uploaded Okafor PDF keeps each job and ranks as experienced", async () => {
  const text = await extractPdf(new Uint8Array(await okaforFile("okafor-gemini.pdf")));
  const { resume } = await sortResumeText(text, { local: true });
  assertWholeBullets(resume, {
    "Software Engineer II": [
      "Built a customer-facing shipment webhook system using Celery and RabbitMQ, processing ~40k events/day.",
      "Migrated 6 services from legacy infrastructure to AWS ECS, cutting deploy times by 68% (25 min to 8 min).",
      "Optimized database queries for the dashboard, reducing p95 latency by 71% (2.1s to 600ms).",
      whole,
      "Mentored junior engineers through code reviews and maintained production reliability via on-call rotation.",
    ],
    "Software Engineer": [
      "Executed a zero-downtime database migration from MySQL to PostgreSQL.",
      "Integrated Stripe to handle subscription billing and payment workflows.",
      "Built full-stack student portal features using Django and React.",
      "Implemented CI pipelines using GitHub Actions.",
    ],
  });
  assert.match(resume.summary, /event-driven/);
  assert.equal(inferCareerStage(resume), "Experienced professional");
});

test("the cleanup PDF and DOCX keep both jobs and all bullets", async () => {
  const pdfText = await extractPdf(new Uint8Array(await okaforFile("okafor-cleanup.pdf")));
  const docxText = await wordSource(await okaforFile("okafor-cleanup.docx"));
  const pdf = (await sortResumeText(pdfText, { local: true })).resume;
  const docx = (await sortResumeText(docxText, { local: true })).resume;
  const expected = {
    "Software Engineer II": [
      "Built a webhook system delivering shipment events to customers, handling ~40k events/day with Celery + RabbitMQ.",
      "Optimized dashboard database queries, reducing p95 latency from 2.1s to 600ms (71%).",
      "Contributed to the shipment tracking API written in Python/Django.",
      "Moved services from old servers to AWS (ECS).",
      "Wrote unit tests and integration tests; coverage reached up to 82%.",
      "Participated in on-call rotation and helped junior developers through code reviews.",
    ],
    "Software Engineer": [
      "Migrated MySQL database to PostgreSQL with no downtime.",
      "Integrated Stripe for subscription payments.",
      "Built features for the student portal using Django and React.",
      "Set up CI with GitHub Actions.",
      "Fixed bugs.",
    ],
  };
  assertWholeBullets(pdf, expected);
  assertWholeBullets(docx, expected);
  assert.deepEqual(docx.experience, pdf.experience);
});

test("PDF glyph bullets and numbered DOCX paragraphs retain full soft-wrapped sentences", async () => {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage();
  const lines = ["Daniel Example", "Experience", jobHeader, "• " + split[0], split[1],
    "• Designed and documented several event-", "driven systems for dispatch.", "• Reviewed release plans."];
  lines.forEach((line, i) => page.drawText(line, { size: 9, x: 40, y: 740 - i * 11 }));
  const docx = new Document({
    sections: [{
      children: [
        ...lines.slice(0, 3).map((line) => new Paragraph(line)),
        new Paragraph({ bullet: { level: 0 }, children: [
          new TextRun(split[0]),
          new TextRun({ break: 1, text: split[1] }),
        ] }),
        new Paragraph({ bullet: { level: 0 }, children: [
          new TextRun("Designed and documented several event-"),
          new TextRun({ break: 1, text: "driven systems for dispatch." }),
        ] }),
        new Paragraph({ bullet: { level: 0 }, text: "Reviewed release plans." }),
      ],
    }],
  });
  const expected = { Engineer: [whole, "Designed and documented several event-driven systems for dispatch.", "Reviewed release plans."] };
  for (const text of [
    await extractPdf(await pdf.save()),
    await wordSource(await Packer.toBuffer(docx)),
  ]) {
    const { resume } = await sortResumeText(text, { local: true });
    assertWholeBullets(resume, expected);
  }
});

test("reconciliation joins adjacent server fragments across sections and leaves distant fragments alone", () => {
  const parsed = parseResumeText(source);
  parsed.experience[0].bullets = [...split];
  parsed.education = [{
    school: "Example University", degree: "", field: "", dates: "",
    details: ["Built a prototype", "With two teammates."],
  }];
  parsed.other = [{
    heading: "Projects",
    lines: ["Wrote a guide", "for new readers.", "Resources for the club", "and for visitors."],
  }];
  const additional = "\nEducation\nExample University\nBuilt a prototype\nWith two teammates.\nProjects\nWrote a guide\nfor new readers.\nResources for the club\nAn unrelated source line.\nand for visitors.";
  const { resume } = reconcileImport(source + additional, parsed);
  assert.deepEqual(resume.experience[0].bullets, [whole]);
  assert.deepEqual(resume.education[0].details, ["Built a prototype With two teammates."]);
  assert.deepEqual(resume.other[0].lines, ["Wrote a guide for new readers.", "Resources for the club", "and for visitors."]);
});

test("short pending experience lines stay with the job at headings and at the end", () => {
  const text = ["Daniel Example", "Experience", jobHeader,
    "Maintained API availability across three data centers", "Night shifts",
    "QA Lead | Example Workshop | Jan 2020 - Dec 2022", "Release owner",
    "Projects", "Built a demo.",
  ].join("\n");
  const { resume } = reconcileImport(text, parseResumeText(text));
  assertWholeBullets(resume, {
    Engineer: ["Maintained API availability across three data centers", "Night shifts"],
    "QA Lead": ["Release owner"],
  });
  const final = text.slice(0, text.indexOf("\nProjects"));
  assert.deepEqual(parseResumeText(final).experience[1].bullets, ["Release owner"]);
});

test("career stage uses elapsed experience and merges overlapping ranges", () => {
  const now = new Date("2026-12-15");
  const withJobs = (...dates) => ({
    ...emptyParsedResume(),
    experience: dates.map((value) => ({ dates: value })),
  });
  assert.equal(inferCareerStage({ ...emptyParsedResume(), education: [{ dates: "2024 – Expected May 2027" }] }, now), "Student");
  assert.equal(inferCareerStage(withJobs("Jan 2025 – Dec 2025"), now), "Starting my career");
  assert.equal(inferCareerStage(withJobs("2024 – 2025"), now), "Starting my career");
  assert.equal(inferCareerStage(withJobs("Jan 2024 – Dec 2025"), now), "Some experience");
  assert.equal(inferCareerStage(withJobs("Jan 2024 – Present"), now), "Some experience");
  assert.equal(inferCareerStage(withJobs("Jan 2023 – Dec 2025", "Jan 2024 – Dec 2026"), now), "Some experience");
  assert.equal(inferCareerStage(withJobs("Jan 2022 – Present", "Jan 2018 – Dec 2018"), now), "Experienced professional");
  assert.equal(inferCareerStage(withJobs("Jan 2022 – Dec 2026"), now), "Experienced professional");
  assert.equal(inferCareerStage(withJobs("", "Unknown", "2022", "Mar 2026 – Jan 2025"), now), "");
});

test("the import save payload selects the inferred career stage and applies its section order", () => {
  const parsed = parseResumeText(source);
  const patch = importedResumePatch(parsed, true);
  assert.equal(patch.journey.experience, "Starting my career");
  assert.equal(patch.journey.inferredExperience, true);
  assert.equal(patch.journey.sortedOnDevice, true);
  assert.deepEqual(patch.data.metadata.layout.pages[0].main, ["summary", "education", "experience", "skills"]);
  assert.equal(importedResumePatch(emptyParsedResume(), false).journey.experience, "");
  const student = parseResumeText([
    "Daniel Example", "Education", "B.S. | Example University",
    `Expected May ${new Date().getUTCFullYear() + 1}`,
  ].join("\n"));
  assert.equal(importedResumePatch(student, true).journey.experience, "Student");
});

test("builder TSX literals and JSX text do not expose internal import wording", async () => {
  const banned = /\b(?:sorted on this device|on-device|fallback|n8n|broker)\b/i;
  const hits = [];
  function scan(node, filename) {
    if (!node || typeof node !== "object") return;
    const value = node.type === "TemplateElement" ? node.value.cooked : node.value;
    if (["Literal", "JSXText", "TemplateElement"].includes(node.type) &&
        typeof value === "string" && banned.test(value.replace(/\s+/g, " "))) {
      hits.push(`${filename}: ${value.trim()}`);
    }
    for (const child of Object.values(node)) {
      if (Array.isArray(child)) child.forEach((item) => scan(item, filename));
      else scan(child, filename);
    }
  }
  for (const entry of await readdir(src, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".tsx")) continue;
    const path = join(entry.parentPath, entry.name);
    const { program, errors } = parseSync(path, await readFile(path, "utf8"));
    assert.deepEqual(errors, [], path);
    scan(program, entry.name);
  }
  assert.deepEqual(hits, []);
});

test("the builder stylesheet makes the main site-bar action a quiet outline", async () => {
  const css = await readFile(new URL("looks.css", src), "utf8");
  const rule = css.match(/\.nav2\s+\.nav2__cta\.btn--main\s*\{([^}]+)\}/)?.[1];
  assert(rule);
  assert.match(rule, /background:\s*transparent\s*;/);
  assert.match(rule, /color:\s*var\(--ink\)\s*;/);
  assert.match(rule, /border:\s*1px solid var\(--line\)\s*;/);
  assert.match(rule, /box-shadow:\s*none\s*;/);
});

test("the E2B browser script parses without launching a browser", async () => {
  const path = fileURLToPath(new URL("../e2e/upload-defects.mjs", import.meta.url));
  const { errors } = parseSync(path, await readFile(path, "utf8"));
  assert.deepEqual(errors, []);
});

test("each exported look keeps long contact values whole on Letter and A4", async (t) => {
  const location = globalThis.location;
  globalThis.location = new URL("https://builder.test/");
  t.after(() => {
    if (location === undefined) delete globalThis.location;
    else globalThis.location = location;
  });
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input);
    if (url.protocol === "file:")
      return new Response(await readFile(url), { headers: { "Content-Type": "application/wasm" } });
    assert.equal(url.origin, globalThis.location.origin);
    assert.match(url.pathname, /^\/builder\/fonts\//);
    return new Response(await readFile(new URL("../public/" + url.pathname.slice("/builder/".length), import.meta.url)));
  });
  const { pageMapOf, resumePdf } = await import("../src/pdf.ts");
  const data = blankResume();
  const email = "daniel.okafor.engineering.and.platform.delivery@example-consulting.example";
  const linkedin = "linkedin.com/in/daniel-okafor-senior-platform-and-distributed-systems-engineer";
  const github = "github.com/daniel-okafor-example-portfolio";
  const city = "Houston, TX";
  Object.assign(data.basics, {
    name: "Daniel Example",
    email,
    location: city,
    website: { url: "https://" + linkedin, label: linkedin },
    customFields: [{ id: crypto.randomUUID(), icon: "", text: github, link: "https://" + github }],
  });
  for (const { id } of builderTemplates) {
    for (const format of ["letter", "a4"]) {
      await t.test(id + " " + format, async () => {
        data.metadata.template = id;
        data.metadata.page.format = format;
        const pending = resumePdf(data);
        const blob = await pending;
        const pageMap = pageMapOf(blob);
        assert(pageMap?.nodes.some((node) => node.kind === "header"));
        assert.equal(resumePdf(data), pending);
        assert.equal(pageMapOf(await resumePdf(data)), pageMap);
        const text = await extractPdf(new Uint8Array(await blob.arrayBuffer()));
        const lines = text.split("\n");
        for (const token of [email, linkedin, github])
          assert(lines.some((line) => line.includes(token)), `Split token ${token} in:\n${text}`);
        assert(lines.filter((line) => [email, linkedin, github].some((token) => line.includes(token))).length > 1);
        if (id === "atshack")
          // place first, as on a tailored resume; a separator never hangs at the end of a line
          assert(text.includes(`${city} | ${email}`) && !/\|\s*(\n|$)/.test(text) && text.indexOf(linkedin) < text.indexOf(github), text);
      });
    }
  }
});

test("a headline lifted from under SUMMARY goes back to the summary; a real header title stays", () => {
  const source = "DANIEL OKAFOR\nBackend Engineer\nAustin, TX | d@example.com\n\nSUMMARY\n\nBuilt scalable Python systems for 8 years. Proven track\nrecord of cutting latency.\n";
  const base = { name: "DANIEL OKAFOR", email: "d@example.com", phone: "", location: "Austin, TX", links: [], experience: [], education: [], skills: [], other: [] };
  const lifted = reconcileImport(source, { ...base, headline: "Built scalable Python systems for 8 years.", summary: "Proven track record of cutting latency." }).resume;
  assert.equal(lifted.headline, "");
  assert.equal(lifted.summary, "Built scalable Python systems for 8 years. Proven track record of cutting latency.");
  const kept = reconcileImport(source, { ...base, headline: "Backend Engineer", summary: "Built scalable Python systems for 8 years. Proven track record of cutting latency." }).resume;
  assert.equal(kept.headline, "Backend Engineer");
});
