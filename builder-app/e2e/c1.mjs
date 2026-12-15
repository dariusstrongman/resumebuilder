async function selectDownloadFormat(page, format) {
  const desktop = page.getByLabel("Download format", { exact: true });
  if (await desktop.isVisible()) return desktop.selectOption(format);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByLabel("Mobile download format", { exact: true })
    .selectOption(format);
  await page.keyboard.press("Escape");
}
import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { unzipSync, strFromU8 } from "fflate";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
import { mockPay } from "./pay-mock.mjs";
const { sampleResume, journeyPreview } =
  await import("../src/sample-resume.ts");
const { blankResume } = await import("../src/model.ts");
const { accents, contrastOnWhite } = await import("../src/accents.ts");
const { parseResumeData } = await import("../src/vendor/schema/resume/data.ts");
const professionalOnly = process.argv.includes("--professional");
const out = fileURLToPath(new URL("./out/", import.meta.url));
await mkdir(out, { recursive: true });
const results = [];
const check = async (name, fn) => {
  await fn();
  results.push(name);
  console.log("PASS C1: " + name);
};
const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
const plain = (html) => html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&");
function expected(data) {
  const b = data.basics;
  if (data.metadata.template === "atshack") {
    const sections = {
      summary: ["Professional Summary", plain(data.summary.content)],
      experience: [
        "Professional Experience",
        ...data.sections.experience.items.flatMap((j) => [
          j.position,
          j.company,
          j.location,
          j.period,
          plain(j.description),
        ]),
      ],
      education: [
        "Education",
        ...data.sections.education.items.flatMap((e) => [
          e.degree || e.area,
          e.school,
          e.period,
          e.degree ? e.area : "",
          e.location,
          e.grade,
          plain(e.description),
        ]),
      ],
      skills: [
        "Skills",
        ...data.sections.skills.items.flatMap((s) => [...s.keywords]),
      ],
    };
    return [
      b.name,
      b.headline,
      b.email,
      b.phone,
      b.location,
      b.website.label || b.website.url,
      ...data.metadata.layout.pages[0].main.flatMap((k) => sections[k] || []),
    ].join(" ");
  }
  const sections = {
    summary: ["Summary", plain(data.summary.content)],
    experience: [
      "Experience",
      ...data.sections.experience.items.flatMap((j) => [
        j.position,
        ...(data.metadata.template === "executive"
          ? [j.company, j.location, j.period]
          : [j.period, j.company, j.location]),
        plain(j.description),
      ]),
    ],
    education: [
      "Education",
      ...data.sections.education.items.flatMap((e) => [
        [e.degree, e.area].filter(Boolean).join(", "),
        ...[e.period, e.school, e.location],
        e.grade,
        plain(e.description),
      ]),
    ],
    skills: [
      "Skills",
      ...data.sections.skills.items.flatMap((s) => [...s.keywords]),
    ],
  };
  return [
    b.name,
    b.headline,
    b.email,
    b.phone,
    b.location,
    b.website.label || b.website.url,
    ...data.metadata.layout.pages[0].main.flatMap((k) => sections[k] || []),
  ].join(" ");
}
async function pdfCheck(bytes, data, long, savePng) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    fontExtraProperties: true,
  });
  try {
    const doc = await task.promise;
    assert.equal(doc.numPages, long ? 2 : 1);
    let text = "";
    let lastY;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const [w, h] = page.view.slice(2);
      const size =
        data.metadata.page.format === "letter" ? [612, 792] : [595.28, 841.89];
      assert(Math.abs(w - size[0]) < 1 && Math.abs(h - size[1]) < 1);
      const content = await page.getTextContent();
      text +=
        " " + content.items.map((i) => ("str" in i ? i.str : "")).join(" ");
      const operators = await page.getOperatorList();
      assert(
        !operators.fnArray.some((op) =>
          [
            OPS.paintImageXObject,
            OPS.paintInlineImageXObject,
            OPS.paintImageMaskXObject,
            OPS.paintImageXObjectRepeat,
          ].includes(op),
        ),
        "No image XObjects allowed",
      );
      lastY = Math.min(
        ...content.items
          .filter((i) => "str" in i && i.str.trim())
          .map((i) => i.transform[5]),
      );
      if (savePng && n === 1) {
        const viewport = page.getViewport({ scale: 1 });
        const target = doc.canvasFactory.create(
          viewport.width,
          viewport.height,
        );
        await page.render({
          canvasContext: target.context,
          canvas: target.canvas,
          viewport,
        }).promise;
        await writeFile(
          path.join(
            out,
            `C1b-${data.metadata.template}-${data.metadata.page.format}.png`,
          ),
          target.canvas.toBuffer("image/png"),
        );
        doc.canvasFactory.destroy(target);
      }
    }
    await writeFile(
      path.join(
        out,
        `C1-${data.metadata.template}${long ? "-long" : ""}-text.txt`,
      ),
      text,
    );
    assert.equal(
      (
        text.match(data.metadata.template === "bold" ? /\u25aa/g : /\u2022/g) ||
        []
      ).length,
      long ? 18 : 6,
      "One real bullet glyph per authored bullet",
    );
    assert.equal(
      normalize(text),
      normalize(expected(data)),
      "Exact complete text sequence, ignoring punctuation and whitespace",
    );
    assert(
      !/[\uE000-\uF8FF\uFFFD\p{Extended_Pictographic}]/u.test(
        data.metadata.template === "bold" ? text.replace(/\u25aa/g, "") : text,
      ),
      "No icon characters",
    );
    if (!long)
      assert(
        lastY > 35 && lastY < 220,
        `Balanced page fill: last baseline ${lastY}`,
      );
  } finally {
    await task.destroy();
  }
}

const server = await serveBuilder();
const browser = await launchBrowser();
const errors = [],
  external = [];
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
});
context.on("request", (req) => {
  const u = new URL(req.url());
  if (
    /^https?:$/.test(u.protocol) &&
    !["127.0.0.1", "localhost"].includes(u.hostname)
  )
    external.push(req.url());
});
context.on("page", (page) => {
  page.on("response", (r) => {
    if (r.status() >= 400) console.log("HTTP", r.status(), r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
});
await context.route("**/*", (route) => {
  const u = new URL(route.request().url());
  return /^https?:$/.test(u.protocol) &&
    !["127.0.0.1", "localhost"].includes(u.hostname)
    ? route.abort()
    : route.continue();
});
const page = await (await mockPay(context)).newPage();
page.setDefaultTimeout(30000);
async function importResume(data) {
  await page.getByLabel("Import resume JSON", { exact: true }).setInputFiles({
    name: "sample.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ name: "Acceptance sample", data })),
  });
  await page.waitForFunction(
    (name) =>
      [...document.querySelectorAll("[data-testid=preview-text]")].some((e) =>
        e.textContent.includes(name),
      ),
    data.basics.name,
  );
}
async function download(format, filename) {
  await selectDownloadFormat(page, format);
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const event = page.waitForEvent("download", { timeout: 60000 });
  await page
    .getByRole("button", { name: /^Download (PDF|DOCX)$/ })
    .click();
  const file = await event;
  await file.saveAs(path.join(out, filename));
  assert.equal(await file.failure(), null);
  return readFile(path.join(out, filename));
}
const noCredits = async () =>
  assert.doesNotMatch(
    await page.evaluate(() =>
      [
        document.body.innerText,
        document.title,
        ...[...document.querySelectorAll("a")].map((a) =>
          a.getAttribute("href"),
        ),
      ].join(" "),
    ),
    /licen[cs]e|credit|reactive|open.?source/i,
  );

try {
  await check(
    "All 18 look/accent contrast combinations exceed 4.5 in both directions",
    async () => {
      for (const look of ["modern", "executive", "bold"])
        for (const a of accents)
          assert(contrastOnWhite(a.hex) >= 4.5, `${look}/${a.name}`);
      const sample = sampleResume();
      const copy = structuredClone(sample);
      const blank = blankResume();
      const source = structuredClone(blank);
      const preview = journeyPreview(blank);
      assert.deepEqual(preview.sampleSections, [
        "basics",
        "summary",
        "experience",
        "education",
      ]);
      assert.deepEqual(blank, source);
      assert.deepEqual(sample, copy);
      blank.basics.name = "Actual person";
      assert(
        !JSON.stringify(journeyPreview(blank).data.basics).includes(
          "Alex Morgan",
        ),
      );
      sample.metadata.template = "onyx";
      assert.equal(parseResumeData(sample).metadata.template, "atshack");
      sample.metadata.template = "classic";
      assert.equal(parseResumeData(sample).metadata.template, "atshack");
    },
  );
  for (const width of process.argv.includes("--pdfs") || professionalOnly
    ? []
    : [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(server.base + "/builder/");
    await noCredits();
    await page.evaluate(() => localStorage.clear());
    await page.goto(server.base + "/builder/#/start");
    await page
      .getByRole("heading", { name: "Where are you in your career?" })
      .waitFor();
    await page
      .getByRole("button", { name: "Experienced professional", exact: true })
      .click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await check(
      `${width}: four complete Sample cards and responsive gallery`,
      async () => {
        await page.waitForFunction(
          () =>
            document.querySelectorAll(
              ".thumbnail .sample-page:not(.skeleton) img",
            ).length === 4,
          null,
          { timeout: 60000 },
        );
        assert.equal(await page.locator(".template-card").count(), 4);
        for (const image of await page.locator(".thumbnail img").all())
          assert.match(
            await image.getAttribute("alt"),
            /Sample.*Alex Morgan.*S\s*K\s*I\s*L\s*L\s*S/i,
          );
        const cards = await page
          .locator(".template-card")
          .evaluateAll((cards) =>
            cards.map((c) => ({
              x: c.offsetLeft,
              y: c.offsetTop,
              w: c.clientWidth,
            })),
          );
        if (width === 1440) {
          assert.equal(cards[0].y, cards[1].y);
          assert(cards[2].y > cards[0].y);
          assert(cards[0].w >= 530);
        } else {
          assert.equal(cards[0].y, cards[3].y);
          assert.equal(
            await page
              .locator(".journey-templates")
              .evaluate((e) => getComputedStyle(e).scrollSnapType),
            "x mandatory",
          );
          assert(cards[0].w < 330);
          assert.equal(
            await page
              .locator(".journey-preview-bar")
              .evaluate((e) => getComputedStyle(e).position),
            "fixed",
          );
        }
        const names = await page.locator(".look-card-top h2").allTextContents();
        assert.deepEqual(names, ["ATSHack", "Modern", "Executive", "Bold"]);
        assert.equal(
          await page
            .locator(".template-card")
            .first()
            .getByText("Default", { exact: true })
            .count(),
          1,
        );
        assert.equal(
          await page.getByRole("button", { name: /ATSHack accent/ }).count(),
          0,
        );
        for (const [index, id] of [
          "atshack",
          "modern",
          "executive",
          "bold",
        ].entries()) {
          await page
            .locator(".template-card")
            .nth(index)
            .screenshot({
              path: path.join(out, `C1b-card-${id}-${width}.png`),
            });
        }
        await page.locator(".template-card").first().scrollIntoViewIfNeeded();
        await noCredits();
        await page.screenshot({
          path: path.join(out, `C1b-cards-${width}.png`),
          fullPage: true,
        });
      },
    );
    if (width === 1440)
      for (const name of ["ATSHack", "Modern", "Executive", "Bold"])
        await check(
          `${name}: accessible large Sample dialog, Escape and focus return`,
          async () => {
            const trigger = page.getByRole("button", {
              name: `See ${name} bigger`,
              exact: true,
            });
            await trigger.click();
            const dialog = page.getByRole("dialog", {
              name: `${name} - Sample`,
            });
            await dialog.locator("img").waitFor();
            await page.keyboard.press("Shift+Tab");
            assert(
              await dialog.evaluate((e) => e.contains(document.activeElement)),
            );
            await page.screenshot({
              path: path.join(out, `C1-bigger-${name.toLowerCase()}-1440.png`),
            });
            await page.keyboard.press("Escape");
            assert.equal(await page.locator("dialog").count(), 0);
            assert(await trigger.evaluate((e) => e === document.activeElement));
          },
        );
    await check(`${width}: accent redraw and reload persistence`, async () => {
      const before = await page
        .locator('[data-sample-look="modern"]')
        .getAttribute("src");
      await page
        .getByRole("button", { name: "Modern accent: Teal", exact: true })
        .click();
      await page.waitForFunction((src) => {
        const img = document.querySelector('[data-sample-look="modern"]');
        return img && img.getAttribute("src") !== src;
      }, before);
      await page.reload();
      await page
        .getByRole("button", { name: "Modern accent: Teal", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Modern accent: Teal", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
    });
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const live =
      width === 1440
        ? page.locator(".journey-live")
        : page.locator(".page-peek");
    await check(
      `${width}: initial grey Sample, own name replaces sample, every journey step previews`,
      async () => {
        await live
          .getByTestId("preview-text")
          .filter({ hasText: "Alex Morgan" })
          .first()
          .waitFor({ state: "attached", timeout: 60000 });
        if (width === 1440) {
          assert(await page.locator(".journey-live").isVisible());
          await page.screenshot({
            path: path.join(out, "C1-step3-empty-1440.png"),
          });
        }
        await page
          .getByLabel("Full name", { exact: true })
          .fill(`Casey Test ${width}`);
        await page.waitForFunction(
          ({ selector, name }) => {
            const text = document.querySelector(selector)?.textContent;
            return text?.includes(name) && !text.includes("Alex Morgan");
          },
          {
            selector:
              width === 1440
                ? ".journey-live [data-testid=preview-text]"
                : ".page-peek [data-testid=preview-text]",
            name: `Casey Test ${width}`,
          },
        );
        if (width === 390) {
          await page
            .getByRole("button", { name: "Preview", exact: true })
            .click();
          await page
            .getByRole("dialog")
            .getByTestId("preview-text")
            .filter({ hasText: "Casey Test" })
            .waitFor({ state: "attached", timeout: 60000 });
          await page.screenshot({
            path: path.join(out, "C1-phone-sheet-390.png"),
          });
          await page.keyboard.press("Escape");
          assert(
            await page
              .getByRole("button", { name: "Preview", exact: true })
              .evaluate((e) => e === document.activeElement),
          );
          await page
            .getByRole("button", { name: "Preview", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Close Resume preview", exact: true })
            .click();
        }
        for (let step = 4; step <= 9; step++) {
          await page
            .getByRole("button", { name: "Skip this step", exact: true })
            .click();
          if (width === 1440)
            assert(await page.locator(".journey-live").isVisible());
        }
        if (width === 1440)
          await page.screenshot({ path: path.join(out, "C1-step9-1440.png") });
        await noCredits();
        await page
          .getByRole("button", { name: "Open full builder", exact: true })
          .click();
        await page.waitForFunction(
          () =>
            !document.querySelector(".journey-shell") &&
            [...document.querySelectorAll("[data-testid=preview-text]")].some(
              (e) =>
                e.textContent.includes("Casey Test") &&
                !e.textContent.includes("Lakeview"),
            ),
        );
        const bytes = await download("PDF", `C1-no-sample-${width}.pdf`);
        const task = getDocument({ data: new Uint8Array(bytes) });
        const doc = await task.promise;
        const text = (
          await doc.getPage(1).then((p) => p.getTextContent())
        ).items
          .map((i) => i.str || "")
          .join(" ");
        assert(
          !/Alex Morgan|Lakeview|Prairie|Great Lakes|Scheduling/.test(text),
        );
        await task.destroy();
        await noCredits();
      },
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(server.base + "/builder/#/r/" + crypto.randomUUID());
  await page
    .getByLabel("Import resume JSON", { exact: true })
    .waitFor({ state: "attached" });
  await check(
    "Design panel shares full Sample cards, large dialog and persistent accent controls",
    async () => {
      await importResume(sampleResume());
      await page.getByRole("button", { name: "Design", exact: true }).click();
      await page.waitForFunction(
        () =>
          document.querySelectorAll(".design-look-picker .thumbnail img")
            .length === 4,
      );
      assert.equal(
        await page.getByRole("group", { name: "Resume looks" }).count(),
        1,
      );
      assert.equal(
        await page
          .getByRole("button", { name: "Accent color: Teal", exact: true })
          .count(),
        0,
      );
      await page.getByRole("button", { name: "Modern", exact: true }).click();
      await page
        .getByRole("button", { name: "Accent color: Copper", exact: true })
        .click();
      await page
        .getByRole("button", { name: "See Modern bigger", exact: true })
        .click();
      await page
        .getByRole("dialog", { name: "Modern - Sample" })
        .locator("img")
        .waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(
        () =>
          JSON.parse(
            localStorage.getItem(
              "atshack.builder." + location.hash.split("/").at(-1),
            ),
          ).data.metadata.design.colors.primary === "#B4561E",
      );
      await page.reload();
      await page.getByRole("button", { name: "Design", exact: true }).click();
      assert.equal(
        await page
          .getByRole("button", { name: "Accent color: Copper", exact: true })
          .getAttribute("aria-pressed"),
        "true",
      );
      await noCredits();
    },
  );
  for (const look of ["atshack", "modern", "executive", "bold"]) {
    for (const a of look === "atshack" || professionalOnly
      ? [accents[0]]
      : accents) {
      await check(
        `${look}/${a.name}: sample and two-page PDF exact ATS sequence, sizes, vectors; DOCX accent`,
        async () => {
          for (const long of [false, true]) {
            for (const format of a.name === "Navy"
              ? ["letter", "a4"]
              : [long ? "a4" : "letter"]) {
              const data = sampleResume();
              data.metadata.template = look;
              data.metadata.design.colors.primary = a.hex;
              data.metadata.page.format = format;
              if (long)
                for (const [
                  jobIndex,
                  job,
                ] of data.sections.experience.items.entries())
                  job.description =
                    "<ul>" +
                    Array.from(
                      { length: 9 },
                      (_, i) =>
                        `<li><p>Milestone ${jobIndex + 1}.${i + 1}: Coordinated customer requests with the operations team, checked supporting records for accuracy, and documented clear next steps for colleagues before the weekly planning meeting.</p></li>`,
                    ).join("") +
                    "</ul>";
              const parsed = parseResumeData(data);
              await importResume(parsed);
              const file = `C1b-${look}-${format}${a.name === "Navy" ? "" : "-" + a.name.toLowerCase()}${long ? "-long" : ""}.pdf`;
              const bytes = await download("PDF", file);
              await pdfCheck(bytes, parsed, long, !long && a.name === "Navy");
              if (a.name === "Navy") {
                const result = spawnSync(
                  "python",
                  [
                    fileURLToPath(
                      new URL("./professional.py", import.meta.url),
                    ),
                    path.join(out, file),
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
                console.log(result.stdout);
                assert.equal(result.status, 0, result.stderr || result.stdout);
              }
              if (!long && format === "letter" && !professionalOnly) {
                const docx = await download(
                  "DOCX",
                  file.replace(".pdf", ".docx"),
                );
                const xml = strFromU8(unzipSync(docx)["word/document.xml"]);
                assert(!xml.includes("<w:tbl>"));
                assert(
                  xml.includes(
                    `w:color w:val="${look === "atshack" ? "000000" : a.hex.slice(1).toLowerCase()}"`,
                  ) ||
                    xml
                      .toLowerCase()
                      .includes(
                        `w:color w:val="${a.hex.slice(1).toLowerCase()}"`,
                      ),
                );
              }
            }
          }
        },
      );
    }
  }
  await check(
    "Unlinked notices and full MIT banner ship; guests request no third party and produce no browser errors",
    async () => {
      assert.deepEqual(external, []);
      assert.deepEqual(errors, []);
      const build = process.env.BUILDER_OUT_DIR
        ? path.resolve(
            fileURLToPath(new URL("../", import.meta.url)),
            process.env.BUILDER_OUT_DIR,
          )
        : fileURLToPath(new URL("../../builder/", import.meta.url));
      const main = (await readdir(path.join(build, "assets"))).find((f) =>
        /^app-.*\.js$/.test(f),
      );
      const notice = (
        await readFile(
          new URL("../LICENSE-reactive-resume", import.meta.url),
          "utf8",
        )
      ).trim();
      assert(
        (await readFile(path.join(build, "assets", main), "utf8")).startsWith(
          "/*!\n" + notice,
        ),
      );
      await assert.rejects(readFile(path.join(build, "licenses/index.html")));
    },
  );
} catch (error) {
  await page
    .screenshot({ path: path.join(out, "C1-FAIL.png"), fullPage: true })
    .catch(() => {});
  await writeFile(
    path.join(out, "C1-FAIL.txt"),
    error.stack +
      "\n" +
      (await page.locator("body").innerText()) +
      "\n" +
      errors.join("\n"),
  );
  throw error;
} finally {
  await writeFile(
    path.join(out, "C1-results.json"),
    JSON.stringify(results, null, 2),
  );
  await context.close();
  await browser.close();
  await server.close();
}
