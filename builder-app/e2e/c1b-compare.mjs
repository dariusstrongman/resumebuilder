import "./source-loader.mjs";
import { createRequire } from "node:module";
import { writeFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
const core = createRequire(import.meta.url)(
  "../../assets/editor/resume-core.js",
);
const { sampleResume } = await import("../src/sample-resume.ts");
const sample = sampleResume();
const plain = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const bullets = (s) =>
  [...s.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1]));
const data = {
  name: sample.basics.name,
  headline: sample.basics.headline,
  contact: [
    sample.basics.email,
    sample.basics.phone,
    sample.basics.location,
    sample.basics.website.label,
  ],
  summary: plain(sample.summary.content),
  experience: sample.sections.experience.items.map((j) => ({
    title: j.position,
    company: j.company,
    location: j.location,
    dates: j.period,
    bullets: bullets(j.description),
  })),
  education: sample.sections.education.items.map((e) => ({
    degree: e.degree,
    school: e.school,
    dates: e.period,
    details: [e.area, e.location, e.grade].filter(Boolean).join(" | "),
  })),
  competencies: sample.sections.skills.items.flatMap((s) =>
    [s.name, s.proficiency, ...s.keywords].filter(Boolean),
  ),
  layout: { order: ["summary", "experience", "education", "skills"] },
};
const out = fileURLToPath(new URL("./out/", import.meta.url));
const server = await serveBuilder();
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 816, height: 1056 },
  });
  await page.goto(server.base + "/builder/");
  const probe = spawnSync(
    "python",
    [
      "-c",
      'import pymupdf as f,sys;d=f.open(sys.argv[1]);print(next(s["size"] for b in d[0].get_text("dict")["blocks"] for l in b.get("lines",[]) for s in l["spans"] if s["text"]=="Alex Morgan"))',
      path.join(out, "C1b-atshack-letter.pdf"),
    ],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PYTHONPATH: fileURLToPath(
          new URL("../local-builds/python/", import.meta.url),
        ),
      },
    },
  );
  const index = core.LAYOUTS.findIndex(
    (x) => Math.abs(x.h1 - Number(probe.stdout)) < 0.1,
  );
  const html = core.pageHtml(data, index);
  await writeFile(path.join(out, "C1b-engine.html"), html);
  await page.setContent(html);
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  const measured = await page.evaluate(() =>
    Object.fromEntries(
      [
        ["name", "h1"],
        ["heading", "h2"],
        ["body", "p"],
        ["job", ".role"],
        ["organization", ".org"],
        ["bullet", "li"],
      ].map(([key, selector]) => {
        const e = document.querySelector(selector),
          c = getComputedStyle(e);
        return [
          key,
          {
            family: c.fontFamily,
            sizePt: parseFloat(c.fontSize) * 0.75,
            lineHeightPt: parseFloat(c.lineHeight) * 0.75,
            weight: c.fontWeight,
            listStyle: c.listStyleType,
            style: c.fontStyle,
            text: e.textContent,
            indentPt:
              selector === "li"
                ? parseFloat(getComputedStyle(e.parentElement).paddingLeft) *
                  0.75
                : undefined,
          },
        ];
      }),
    ),
  );
  await page.pdf({
    path: path.join(out, "C1b-engine.pdf"),
    preferCSSPageSize: true,
    printBackground: true,
  });
  await writeFile(
    path.join(out, "C1b-engine-metrics.json"),
    JSON.stringify(
      { marginPt: core.PG.margin, preset: core.LAYOUTS[index], measured },
      null,
      2,
    ) + "\n",
  );
  const result = spawnSync(
    "python",
    [fileURLToPath(new URL("./compare.py", import.meta.url)), out],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        PYTHONPATH: fileURLToPath(
          new URL("../local-builds/python/", import.meta.url),
        ),
      },
    },
  );
  console.log(result.stdout);
  if (result.status !== 0) throw new Error(result.stderr);
  const engine = (await readFile(path.join(out, "C1b-engine.png"))).toString(
    "base64",
  );
  const builder = (
    await readFile(path.join(out, "C1b-atshack-letter.png"))
  ).toString("base64");
  await page.setViewportSize({ width: 1264, height: 860 });
  await page.setContent(
    `<html><style>body{margin:0;padding:12px;display:flex;gap:16px;background:#e9e9e9;font:14px Arial}figure{margin:0}figcaption{height:30px;font-weight:bold}img{display:block;width:612px;height:792px}</style><figure><figcaption>Tailor/editor engine (existing fonts)</figcaption><img src="data:image/png;base64,${engine}"></figure><figure><figcaption>Builder ATSHack</figcaption><img src="data:image/png;base64,${builder}"></figure></html>`,
  );
  await page.screenshot({
    path: path.join(out, "C1b-atshack-vs-engine.png"),
    fullPage: true,
  });
  if (process.argv.includes("--strict")) {
    const comparison = JSON.parse(
      await readFile(path.join(out, "C1b-engine-vs-builder.json"), "utf8"),
    );
    if (
      !comparison.exactMatch ||
      !comparison.datesRightAligned ||
      !comparison.datesOnOrganizationRow
    ) {
      console.error(
        "C1b strict gate FAILED: approved house font/geometry parity or organization-row date alignment failed. See e2e/out/C1b-engine-vs-builder.json.",
      );
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
  await server.close();
}
