async function selectDownloadFormat(page, format) {
  const desktop = page.getByLabel("Download format", { exact: true });
  if (await desktop.isVisible()) return desktop.selectOption(format);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByLabel("Mobile download format", { exact: true })
    .selectOption(format);
  await page.keyboard.press("Escape");
}
import { unzipSync, strFromU8 } from "fflate";
import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");
const { blankResume, createEntry } = await import("../src/model.ts");
const { parseResumeData } = await import("../src/vendor/schema/resume/data.ts");
const { normalizedDate, normalizeRenderDates } =
  await import("../src/render-dates.ts");
const out = fileURLToPath(new URL("./out/C3-extra/", import.meta.url));
await mkdir(out, { recursive: true });
const server = await serveBuilder();
const browser = await launchBrowser();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  acceptDownloads: true,
});
await context.route("**/*", (r) =>
  /^https?:/.test(r.request().url()) &&
  !["127.0.0.1", "localhost"].includes(new URL(r.request().url()).hostname)
    ? r.abort()
    : r.continue(),
);
const page = await context.newPage();
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const check = async (label, fn) => {
  await fn();
  console.log("PASS C3: " + label);
};
const box = (locator) => locator.boundingBox();
const waitSave = () =>
  page.waitForFunction(() =>
    Object.keys(localStorage).some((k) => k.startsWith("atshack.builder.")),
  );
async function docxText() {
  await selectDownloadFormat(page, "DOCX");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download free while testing", exact: true })
    .click();
  const download = await pending;
  const bytes = await readFile(await download.path());
  return strFromU8(unzipSync(new Uint8Array(bytes))["word/document.xml"])
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
}
async function pdfText() {
  await selectDownloadFormat(page, "PDF");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download free while testing", exact: true })
    .click();
  const download = await pending;
  const path = await download.path();
  const bytes = await readFile(path);
  const task = getDocument({ data: new Uint8Array(bytes) });
  const doc = await task.promise;
  let text = "";
  for (let i = 1; i <= doc.numPages; i++)
    text +=
      " " +
      (await (await doc.getPage(i)).getTextContent()).items
        .map((i) => i.str || "")
        .join(" ");
  await task.destroy();
  return text;
}
async function seed(data, journey) {
  const id = crypto.randomUUID();
  await page.evaluate(
    ({ id, data, journey }) => {
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({
          id,
          name: "C3 fixture",
          data,
          journey,
          updatedAt: new Date().toISOString(),
        }),
      );
    },
    { id, data, journey },
  );
  await page.goto(
    server.base + "/builder/#/" + (journey ? "start/" : "r/") + id,
  );
  return id;
}
try {
  await page.goto(server.base + "/builder/");
  await page
    .getByRole("link", { name: "Build my resume", exact: true })
    .waitFor();
  await check(
    "P13: honest landing with sample and no empty continue card",
    async () => {
      assert.equal(await page.locator(".continue-card").count(), 0);
      assert.equal(await page.locator(".landing-looks img").count(), 4);
      assert((await page.locator(".hero-resume img").count()) === 1);
      assert(
        (await page.locator("body").innerText()).includes(
          "Single-column, text-based PDF. Free to build. $1 to download. No subscription.",
        ),
      );
    },
  );
  await page
    .getByRole("link", { name: "Build my resume", exact: true })
    .click();
  await check(
    "P4: immediate sample, explicit selection and back label",
    async () => {
      await page
        .getByRole("heading", { name: "Where are you in your career?" })
        .waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Next", exact: true })
          .isDisabled(),
        true,
      );
      await page.getByText("Choose one to continue", { exact: true }).waitFor();
      await page
        .getByRole("button", { name: "Back to start", exact: true })
        .waitFor();
      assert(
        (await page
          .locator(".page-peek img.initial-sample, .page-peek canvas")
          .count()) > 0,
      );
      assert(
        !(await page.locator("body").innerText()).includes(
          "Preparing your resume...",
        ),
      );
      await page
        .getByRole("button", { name: "Experienced professional", exact: true })
        .click();
      assert.equal(
        await page.getByText("Step 1 of 9", { exact: true }).count(),
        1,
      );
    },
  );
  let enabledStyle;
  for (let step = 1; step <= 9; step++) {
    await page.getByText(`Step ${step} of 9`, { exact: true }).waitFor();
    if (step === 3) {
      await page
        .getByLabel("Job title you want (optional)", { exact: true })
        .fill("Operations Lead");
    }
    if (step === 4) {
      await page
        .getByRole("button", { name: "Add another job", exact: true })
        .click();
      await page.getByLabel("Job title", { exact: true }).fill("Coordinator");
      await page.getByLabel("Start date", { exact: true }).fill("Jan 2023");
      await page.getByLabel("I work here now", { exact: true }).check();
      assert.equal(
        await page.getByLabel("End date", { exact: true }).count(),
        0,
      );
      assert.equal(await page.locator(".item-tabs button").count(), 0);
      await page
        .getByRole("heading", { name: "Job 1: Coordinator", exact: true })
        .waitFor();
      assert.equal(
        await page
          .getByRole("button", { name: "Remove this job", exact: true })
          .evaluate((e) => getComputedStyle(e).borderStyle),
        "solid",
      );
    }
    if (step === 6) {
      await page
        .getByLabel("Degree or qualification", { exact: true })
        .waitFor();
      assert(
        await page
          .getByRole("button", { name: "Skip this step", exact: true })
          .isVisible(),
      );
    }
    if (step === 2) {
      assert.equal(await page.locator(".look-position").innerText(), "1 of 4");
      const c = await box(page.locator(".template-card").first());
      assert(c.width < 330);
      await page
        .locator(".journey-templates")
        .evaluate((e) => e.scrollTo(e.scrollWidth, 0));
      await page.waitForFunction(() =>
        document
          .querySelector(".look-position")
          .textContent.startsWith("4 of 4"),
      );
      await page
        .locator(".journey-templates")
        .evaluate((e) => e.scrollTo(0, 0));
    }
    const next =
      step === 9
        ? page.getByRole("button", { name: "Open full builder", exact: true })
        : step === 4
          ? page.getByRole("button", {
              name: "I'm done with jobs",
              exact: true,
            })
          : page.getByRole("button", { name: "Next", exact: true });
    await check(
      `P1/P23: step ${step} navigation stays above the fixed peek`,
      async () => {
        for (const edge of ["top", "bottom"]) {
          await page.evaluate(
            (edge) =>
              window.scrollTo(
                0,
                edge === "top" ? 0 : document.documentElement.scrollHeight,
              ),
            edge,
          );
          const immediate = await box(next);
          const fixedBar = await box(page.locator(".journey-preview-bar"));
          assert(immediate.y >= fixedBar.y + fixedBar.height);
          await page
            .locator(".journey-main")
            .evaluate(
              (e, edge) => e.scrollTo(0, edge === "top" ? 0 : e.scrollHeight),
              edge,
            );
          await next.scrollIntoViewIfNeeded();
          await page.evaluate(() => window.scrollBy(0, 200));
          const n = await box(next),
            bar = await box(page.locator(".journey-preview-bar"));
          assert(
            n.y >= bar.y + bar.height && n.y + n.height <= 844,
            `step ${step}, ${edge}: ${JSON.stringify({ n, bar })}`,
          );
          assert(n.y >= 0);
        }
        const style = await next.evaluate((e) => ({
          background: getComputedStyle(e).backgroundColor,
          opacity: getComputedStyle(e).opacity,
        }));
        enabledStyle ??= style;
        assert.deepEqual(style, enabledStyle);
      },
    );
    if (step === 3)
      await check(
        "P2/P5 updated by C4: compact thumbnail, page-first sheet and readable toggle",
        async () => {
          const peek = await box(page.locator(".page-peek"));
          assert.equal(peek.height, 40);
          assert(peek.width >= 30 && peek.width <= 32);
          await page
            .getByRole("button", { name: "Preview", exact: true })
            .click();
          const sheet = page.getByRole("dialog");
          assert(await sheet.locator(".sheet-pdf").isVisible());
          await sheet
            .getByRole("button", { name: "Reading", exact: true })
            .click();
          const reading = sheet.locator(".reading-page");
          assert(await reading.isVisible());
          const metrics = await reading.evaluate((e) => ({
            font: parseFloat(getComputedStyle(e).fontSize),
            width: e.getBoundingClientRect().width,
          }));
          assert(metrics.font >= 11);
          assert(metrics.width <= 366.5 && metrics.width >= 360);
          await sheet
            .getByText("Grey text is a sample until you fill it in.", {
              exact: true,
            })
            .waitFor();
          await sheet.evaluate((e) => e.scrollTo(0, e.scrollHeight));
          const close = await box(
            page.getByRole("button", {
              name: "Close Resume preview",
              exact: true,
            }),
          );
          assert(close.y >= 0 && close.y + close.height <= 844);
          await page.screenshot({ path: out + "phone-sheet.png" });
          await page.keyboard.press("Escape");
        },
      );
    if (step === 9) {
      await page
        .getByRole("button", { name: "Download - $1", exact: true })
        .click();
      const dialog = page.getByRole("dialog");
      assert.equal(await dialog.getAttribute("data-paywall"), "stub");
      await dialog
        .getByRole("heading", { name: "Download your resume", exact: true })
        .waitFor();
      assert(
        await dialog
          .getByText("$1, one time. No subscription.", { exact: true })
          .isVisible(),
      );
      await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    }
    await next.click();
  }
  await page.getByRole("button", { name: "More", exact: true }).waitFor();
  await check(
    "P17: compact chrome, labelled name, JSON only under More and keyboard menu",
    async () => {
      assert((await box(page.locator(".editor-bar"))).height <= 64);
      const chrome = await page
        .locator(".editor-layout")
        .evaluate((e) => e.getBoundingClientRect().top);
      assert(chrome <= 180, `chrome ${chrome}`);
      assert.equal(
        await page.getByRole("button", { name: "Export JSON" }).count(),
        0,
      );
      assert.equal(
        await page.getByRole("menuitem", { name: "Back up" }).count(),
        0,
      );
      const more = page.getByRole("button", { name: "More", exact: true });
      await more.focus();
      await page.keyboard.press("ArrowDown");
      assert.equal(
        await page.evaluate(() => document.activeElement.textContent),
        "Back up",
      );
      await page.keyboard.press("ArrowDown");
      assert.equal(
        await page.evaluate(() => document.activeElement.textContent),
        "Restore",
      );
      await page.keyboard.press("Escape");
      assert.equal(await more.getAttribute("aria-expanded"), "false");
      assert.equal(
        await page.getByLabel("Resume name", { exact: true }).count(),
        1,
      );
    },
  );
  await check(
    "P25: upload disabled states, one paste control and file chip",
    async () => {
      await page.goto(server.base + "/builder/#/import");
      const read = page.getByRole("button", {
        name: "Read my resume",
        exact: true,
      });
      assert(await read.isDisabled());
      assert.equal(
        await page.getByRole("button", { name: "Paste text instead" }).count(),
        0,
      );
      await page.getByRole("tab", { name: "Paste text", exact: true }).click();
      assert(await read.isDisabled());
      await page.getByLabel("Your resume text").fill("  ");
      assert(await read.isDisabled());
      await page.getByLabel("Your resume text").fill("Original resume words");
      assert(await read.isEnabled());
      await page.getByLabel("Your resume text").fill("a".repeat(15001));
      assert(await read.isDisabled());
      await page.getByRole("tab", { name: "Upload file", exact: true }).click();
      await page.getByLabel("Choose resume file").setInputFiles({
        name: "invalid.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("not a PDF"),
      });
      assert(await read.isEnabled());
      assert(await page.locator(".file-chip").isVisible());
      await read.click();
      await page.getByRole("alert").waitFor();
      assert(await read.isDisabled());
      await page
        .getByRole("button", { name: "Remove file", exact: true })
        .click();
      assert(await read.isDisabled());
      assert.equal(await page.locator(".file-chip").count(), 0);
    },
  );
  await check(
    "P8: dates normalize only during rendering and preserve precision",
    async () => {
      assert.equal(
        normalizedDate("January 2023 - current"),
        "Jan 2023 – Present",
      );
      assert.equal(normalizedDate("09/2016 — 2020-05"), "Sep 2016 – May 2020");
      assert.equal(normalizedDate("2016 - 2020"), "2016 – 2020");
      const sample = sampleResume();
      sample.metadata.template = "modern";
      sample.sections.experience.items[0].period = "January 2023 - current";
      const before = JSON.stringify(sample);
      const parsed = parseResumeData(sample);
      assert.equal(
        parsed.sections.experience.items[0].period,
        "January 2023 - current",
      );
      assert.equal(
        normalizeRenderDates(sample).sections.experience.items[0].period,
        "Jan 2023 – Present",
      );
      assert.equal(JSON.stringify(sample), before);
    },
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await check(
    "P6/P7/P8: every look renders real skill values, education order and dates",
    async () => {
      for (const look of ["atshack", "modern", "executive", "bold"]) {
        const data = sampleResume();
        data.metadata.template = look;
        const skill = data.sections.skills.items[0];
        skill.name = "Skills";
        skill.keywords = ["SQL", "Python"];
        const id = await seed(data);
        await page.locator(".workspace").waitFor();
        let text = await pdfText();
        const skills = text.slice(
          text.lastIndexOf("SKILLS") >= 0
            ? text.lastIndexOf("SKILLS")
            : text.lastIndexOf("Skills"),
        );
        assert(!/Skills\s+Skills/i.test(skills));
        assert(
          skills.includes(look === "atshack" ? "SQL | Python" : "SQL, Python"),
        );
        assert(!text.includes("Core skills"));
        const word = await docxText();
        assert(
          word.includes(look === "atshack" ? "SQL | Python" : "SQL, Python"),
        );
        assert(!word.includes("Skills: SQL"));
        if (look !== "atshack") {
          assert(word.includes("Bachelor of Arts, Business Administration"));
          assert(word.includes("Jan 2023 – Present"));
        }
        if (look !== "atshack") {
          assert(
            (look === "bold"
              ? /Bachelor of Arts, Business Administration\s+Great Lakes College\s+·\s+Chicago, IL\s+·\s+2016 – 2020/
              : /Bachelor of Arts, Business Administration\s+2016 – 2020\s+Great Lakes College/
            ).test(text),
          );
          assert(/Jan 2023 – Present/i.test(text));
        } else
          assert(
            text.includes(
              "Lakeview Service Group | Chicago, IL | Jan 2023 - Present",
            ),
          );
        skill.name = "Technical";
        const second = {
          ...createEntry("skills"),
          name: "Office",
          keywords: ["Excel", "Scheduling"],
        };
        data.sections.skills.items.push(second);
        await page
          .getByLabel("Import resume JSON", { exact: true })
          .setInputFiles({
            name: "groups.json",
            mimeType: "application/json",
            buffer: Buffer.from(JSON.stringify({ data })),
          });
        await page.waitForURL((url) => url.hash !== `#/r/${id}`);
        text = await pdfText();
        if (look === "atshack") {
          assert(text.includes("SQL | Python | Excel | Scheduling"));
          assert(!text.includes("Technical"));
        } else {
          assert(text.includes("Technical: SQL, Python"));
          assert(text.includes("Office: Excel, Scheduling"));
        }
      }
    },
  );
  await check(
    "P3/P16/P18/P26: desktop fit, count nouns, complete design cards and short-step previews",
    async () => {
      const sample = sampleResume();
      sample.metadata.template = "modern";
      await seed(sample);
      await page
        .locator(".workspace [data-testid=preview-text]")
        .filter({ hasText: "Alex Morgan" })
        .waitFor({ state: "attached" });
      assert.equal(
        await page
          .getByRole("button", { name: "Fit page", exact: true })
          .textContent(),
        "Fit",
      );
      const width = await page
        .locator(".workspace .pdf-page")
        .first()
        .evaluate((e) => e.getBoundingClientRect().width);
      assert((width * 10.5) / 612 >= 10);
      await page.getByText("2 jobs", { exact: true }).waitFor();
      await page.getByText("1 school", { exact: true }).waitFor();
      await page.getByText("8 skills", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Design", exact: true }).click();
      const cards = await page
        .locator(".design-look-picker .template-card")
        .evaluateAll((cards) =>
          cards.map((c) => ({
            x: c.getBoundingClientRect().x,
            w: c.getBoundingClientRect().width,
          })),
        );
      assert.equal(cards.length, 4);
      assert(cards.every((c) => c.x >= 0 && c.x + c.w <= 440));
      for (const step of [5, 6, 7, 8]) {
        await seed(sample, {
          step,
          experience: "Experienced professional",
          jobIndex: 0,
          educationIndex: 0,
          bulletIndex: 0,
        });
        await page
          .getByText(`Step ${step + 1} of 9`, { exact: true })
          .waitFor();
        const panel = await box(page.locator(".journey-live"));
        assert(
          panel.y >= 0 && panel.y + panel.height <= 901,
          `step ${step + 1}: ${JSON.stringify(panel)}`,
        );
      }
    },
  );
  await page.goto(server.base + "/builder/");
  await page
    .getByRole("link", { name: "Build my resume", exact: true })
    .waitFor();
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith("atshack.builder.")) localStorage.removeItem(key);
  });
  await seed(sampleResume());
  await page.goto(server.base + "/builder/");
  await page
    .getByRole("heading", { name: "Continue where you left off", exact: true })
    .waitFor();
  await page.screenshot({
    path: out + "1440-landing-three-options.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: out + "390-landing-three-options.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  await writeFile(
    out + "result.json",
    JSON.stringify({ passed: true }, null, 2),
  );
} catch (e) {
  await page.screenshot({ path: out + "FAIL.png", fullPage: true });
  throw e;
} finally {
  await context.close();
  await browser.close();
  await server.close();
}
