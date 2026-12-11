import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile, copyFile, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");
const { blankResume, createEntry } = await import("../src/model.ts");
const out = fileURLToPath(new URL("./out/C5-shots/", import.meta.url));
await mkdir(out, { recursive: true });
const server = await serveBuilder();
const browser = await launchBrowser();
const results = [];
const check = async (label, fn) => {
  await fn();
  results.push(label);
  console.log("PASS C5: " + label);
};
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
      deviceScaleFactor: 1,
    });
    await context.route("**/*", (route) =>
      /^https?:/.test(route.request().url()) &&
      !["localhost", "127.0.0.1"].includes(
        new URL(route.request().url()).hostname,
      )
        ? route.abort()
        : route.continue(),
    );
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const shot = async (name, fullPage = false) => {
      await page.waitForFunction(() =>
        [...document.images].every(
          (img) => img.complete && img.naturalWidth > 0,
        ),
      );
      if (await page.locator(".artboards").count()) {
        await page.waitForFunction(() =>
          [...document.querySelectorAll(".artboards")].every(
            (e) => e.getAttribute("aria-busy") === "false",
          ),
        );
        await page
          .locator('.pdf-page [data-testid="preview-text"]')
          .first()
          .waitFor({ state: "attached" });
        await page.waitForTimeout(200);
      }
      await page.screenshot({ path: out + `${name}-${width}.png`, fullPage });
    };
    const ready = async (scope = page) => {
      await scope
        .locator('.pdf-page [data-testid="preview-text"]')
        .first()
        .waitFor({ state: "attached" });
      await page.waitForFunction(() =>
        [
          ...document.querySelectorAll(
            '.pdf-page [data-testid="preview-text"]',
          ),
        ].some((e) => e.textContent.trim()),
      );
    };
    async function seed(data, step, source = "import") {
      const id = crypto.randomUUID();
      await page.evaluate(
        ({ data, step, id, source }) =>
          localStorage.setItem(
            "atshack.builder." + id,
            JSON.stringify({
              id,
              data,
              name: "My resume",
              hasSavedChanges: true,
              updatedAt: new Date().toISOString(),
              ...(step === undefined
                ? {}
                : {
                    journey: {
                      step,
                      experience: "Experienced professional",
                      jobIndex: 0,
                      educationIndex: 0,
                      bulletIndex: 0,
                      ...(source ? { source } : {}),
                    },
                  }),
            }),
          ),
        { data, step, id, source },
      );
      await page.goto(
        server.base +
          "/builder/#/" +
          (step === undefined ? "r/" : "start/") +
          id,
      );
      await page
        .locator(step === undefined ? ".document-title" : ".journey-card")
        .waitFor();
    }
    await page.goto(server.base + "/builder/");
    await page.locator(".landing-looks").waitFor();
    await check(
      `${width} S6 landing has three equal columns and four working look starts`,
      async () => {
        const columns = await page
          .locator(".landing-steps li")
          .evaluateAll((items) =>
            items.map((e) => ({
              x: e.getBoundingClientRect().x,
              y: e.getBoundingClientRect().y,
              width: e.getBoundingClientRect().width,
            })),
          );
        assert.equal(columns.length, 3);
        assert.equal(
          await page
            .locator(".landing-steps strong")
            .first()
            .evaluate((e) => getComputedStyle(e).fontSize),
          "18px",
        );
        assert(
          await page
            .locator(".landing-steps p")
            .evaluateAll((items) =>
              items.every(
                (e) =>
                  e.getBoundingClientRect().height <=
                  parseFloat(getComputedStyle(e).fontSize) * 1.7,
              ),
            ),
        );
        assert(
          columns.every(
            (c) =>
              Math.abs(c.width - columns[0].width) < 1 && c.y === columns[0].y,
          ),
        );
        assert.equal(await page.locator(".continue-card").count(), 0);
        await page.locator(".landing-looks img").first().waitFor();
        await shot("landing-no-saved-full", true);
        for (const look of ["ATSHack", "Modern", "Executive", "Bold"]) {
          await button(`Build with ${look}`).click();
          await page.locator(".career-choices").waitFor();
          await page.waitForFunction(
            (look) =>
              Object.keys(localStorage)
                .filter((k) => k.startsWith("atshack.builder."))
                .some(
                  (k) =>
                    JSON.parse(localStorage.getItem(k)).data.metadata
                      .template === look,
                ),
            look.toLowerCase(),
          );
          await button("Experienced professional").click();
          await button("Next").click();
          assert.equal(
            await page
              .locator('.select-look[aria-pressed="true"]')
              .getAttribute("aria-label"),
            `Use ${look} look`,
          );
          if (look === "ATSHack") {
            if (width === 1440) {
              const nav = await page
                .locator(".journey-navigation")
                .boundingBox();
              assert(Math.abs(nav.y + nav.height - 900) <= 1);
              const actions = await page
                .locator(".journey-navigation button")
                .evaluateAll((items) =>
                  items.map(
                    (e) =>
                      e.getBoundingClientRect().y +
                      e.getBoundingClientRect().height / 2,
                  ),
                );
              assert.equal(actions.length, 3);
              assert(actions.every((y) => Math.abs(y - actions[0]) <= 1));
            }
            await page.waitForFunction(
              () =>
                document.querySelectorAll(
                  ".thumbnail .sample-page:not(.skeleton) img",
                ).length === 4,
            );
            await shot("look-cards-viewport");
            if (width === 390) {
              await page.addStyleTag({
                content:
                  ".journey-shell{height:auto!important;overflow:visible!important}.journey-main{height:auto!important;overflow:visible!important}.journey-navigation,.journey-preview-bar{display:none!important}",
              });
            } else {
              // The viewport capture proves the fixed footer. Hide it only in
              // the extended gallery proof so it cannot obscure a look card.
              await page.addStyleTag({
                content: ".journey-navigation{visibility:hidden!important}",
              });
            }
            await shot("look-cards-full", true);
            if (width === 390) {
              for (const look of ["ATSHack", "Modern", "Executive", "Bold"]) {
                await page
                  .getByRole("button", {
                    name: `Use ${look} look`,
                    exact: true,
                  })
                  .evaluate((e) =>
                    e
                      .closest("article")
                      .scrollIntoView({ inline: "start", block: "start" }),
                  );
                await page.waitForTimeout(150);
                await shot(`look-card-${look.toLowerCase()}-full`, true);
              }
            }
          }
          await page.goto(server.base + "/builder/");
          await page.locator(".landing-looks").waitFor();
        }
        assert(await page.locator(".continue-card").isVisible());
        await shot("landing-saved-full", true);
      },
    );
    await check(
      `${width} S14/S15 no saved claim before choice; sample caption once`,
      async () => {
        await page.evaluate(() => localStorage.clear());
        await page.goto(server.base + "/builder/#/start");
        await page.locator(".career-choices").waitFor();
        await page.waitForTimeout(350);
        assert.equal(
          (await page.locator(".journey-save").textContent()).trim(),
          "",
        );
        assert.equal(
          await page.locator(".live-preview-heading h2").textContent(),
          "Your resume",
        );
        assert.equal(
          await page.locator(".live-preview-heading p").textContent(),
          "Grey text is a sample until you fill it in.",
        );
        await button("Student").click();
        await page
          .locator(".journey-save")
          .filter({ hasText: "Saved on this device" })
          .waitFor();
        await page.reload();
        await page
          .locator(".journey-save")
          .filter({ hasText: "Saved on this device" })
          .waitFor();
      },
    );
    const empty = blankResume();
    empty.sections.experience.items = [createEntry("experience")];
    await seed(empty, 3, "");
    await check(
      `${width} S8 single empty job hides Remove and date placeholders stay empty`,
      async () => {
        assert.equal(await button("Remove this job").count(), 0);
        for (const label of ["Start date", "End date"]) {
          assert.equal(
            await page.getByLabel(label, { exact: true }).inputValue(),
            "",
          );
          assert.equal(
            await page
              .getByLabel(label, { exact: true })
              .getAttribute("placeholder"),
            label === "Start date" ? "Jan 2022" : "Jan 2022 or Present",
          );
        }
        await shot("step4-empty-dates");
        await page.getByLabel("Company", { exact: true }).fill("My company");
        assert(await button("Remove this job").isVisible());
      },
    );
    empty.sections.education.items = [createEntry("education")];
    await seed(empty, 5);
    assert.equal(await button("Remove this education").count(), 0);
    await page.getByLabel("School", { exact: true }).fill("My school");
    assert(await button("Remove this education").isVisible());
    const sparse = blankResume();
    const job = createEntry("experience");
    job.position = "Office Coordinator";
    job.description = "<ul><li>Organized the team calendar.</li></ul>";
    sparse.sections.experience.items = [job];
    await seed(sparse, 8);
    await check(
      `${width} S5 review checklist uses actual data and navigates to its step`,
      async () => {
        assert.equal(
          await page.locator(".journey-card h1").textContent(),
          "Review your resume",
        );
        assert(await button("No headline yet").isVisible());
        assert(
          await button(
            "1 bullet on Office Coordinator: add 2 more",
          ).isVisible(),
        );
        const back = await button("Back").boundingBox(),
          open = await button("Open full builder").boundingBox(),
          download = await button("Download - $1").boundingBox();
        if (width === 390) {
          assert(open.y > back.y && download.y >= open.y + open.height);
          assert.equal(open.height, 48);
          assert.equal(download.height, 48);
          assert.equal(open.x, download.x);
          assert(open.width >= 350);
          assert.equal(
            await button("Open full builder").evaluate(
              (e) => getComputedStyle(e).fontSize,
            ),
            "16px",
          );
        } else {
          assert(
            open.x > back.x && download.x > open.x && download.y === open.y,
          );
        }
        await shot("step9-sparse");
        await button("1 bullet on Office Coordinator: add 2 more").click();
        await page.getByText("Step 5 of 9", { exact: true }).waitFor();
        assert.equal(
          await page.getByLabel("Bullet 1", { exact: true }).inputValue(),
          "Organized the team calendar.",
        );
      },
    );
    await seed(sampleResume(), 8);
    await ready();
    await page
      .getByRole("heading", {
        name: "Your resume is ready to review",
        exact: true,
      })
      .waitFor();
    await shot("step9-full");
    assert.equal(await page.locator(".review-checklist li").count(), 6);
    assert(await button("Review 8 skills").isVisible());
    await button(
      "3 bullets on Administrative Assistant: review your writing",
    ).click();
    await page.getByText("Step 5 of 9", { exact: true }).waitFor();
    assert(
      (
        await page.getByLabel("Bullet 1", { exact: true }).inputValue()
      ).startsWith("Managed appointment calendars"),
    );
    await seed(sampleResume());
    await check(
      `${width} S1/S2/S12/S13 builder controls, unique active tab and true zoom`,
      async () => {
        if (width === 390) {
          const bounds = await page.locator(".editor-layout").boundingBox();
          assert(bounds.y <= 110, `chrome ${bounds.y}`);
          const input = await page
            .getByLabel("Resume name", { exact: true })
            .boundingBox();
          assert(input.width >= 365);
          const row = await Promise.all(
            ["Undo", "Redo", "Download", "More"].map((name) =>
              button(name).boundingBox(),
            ),
          );
          assert(
            row.every(
              (r) => r.height >= 44 && r.width >= 44 && r.y === row[0].y,
            ),
          );
          assert.equal(
            await page.locator(".workspace .download-note").count(),
            0,
          );
          assert(await page.locator(".account-menu summary").isVisible());
          const logo = await page.locator(".editor-bar img").boundingBox();
          const menu = await page
            .locator(".account-menu summary")
            .boundingBox();
          assert(logo.x <= 16 && logo.x + logo.width < menu.x);
          assert.equal(logo.height, 28);
          await ready();
          await shot("builder-header-tabs");
          for (const label of ["Write", "Design", "Preview"]) {
            await page.getByRole("tab", { name: label, exact: true }).click();
            const selected = page.locator(
              '.mobile-tab-bar [aria-selected="true"]',
            );
            assert.equal(await selected.count(), 1);
            assert.equal(await selected.textContent(), label);
            const colors = await page
              .locator(".mobile-tab-bar button")
              .evaluateAll((items) =>
                items.map((e) => ({
                  selected: e.getAttribute("aria-selected"),
                  fill: getComputedStyle(e).backgroundColor,
                })),
              );
            assert.equal(
              colors.filter(
                (c) =>
                  c.fill === colors.find((c) => c.selected === "true").fill,
              ).length,
              1,
            );
            if (label === "Design") {
              await page.locator(".design-look-picker img").first().waitFor();
              await shot("builder-design");
            }
          }
          await page.getByRole("tab", { name: "Write", exact: true }).hover();
          assert.equal(
            await page
              .locator('.mobile-tab-bar [aria-selected="true"]')
              .textContent(),
            "Preview",
          );
        } else {
          assert(
            await page.getByText("Switch resume", { exact: true }).isVisible(),
          );
        }
        const toolbar = page.locator(
          ".workspace > .editor-layout > .preview-panel .preview-toolbar",
        );
        await ready();
        assert.equal(
          await toolbar
            .getByRole("button", { name: "Fit page", exact: true })
            .getAttribute("aria-pressed"),
          "true",
        );
        const scale = Number(
          await page
            .locator(".workspace .artboards")
            .getAttribute("data-scale"),
        );
        assert.equal(
          await toolbar.locator(".zoom-percent").textContent(),
          `${Math.round(scale * 100)}%`,
        );
        await toolbar
          .getByRole("button", { name: "Whole page", exact: true })
          .click();
        assert.equal(
          await toolbar
            .getByRole("button", { name: "Fit page", exact: true })
            .getAttribute("aria-pressed"),
          "false",
        );
        assert.equal(await toolbar.locator('[aria-pressed="true"]').count(), 1);
        await button("More").click();
        if (width === 390) {
          const menu = await page.getByRole("menu").boundingBox();
          const format = await page
            .getByLabel("Mobile download format", { exact: true })
            .boundingBox();
          assert(
            format.x >= menu.x &&
              format.x + format.width <= menu.x + menu.width &&
              format.x + format.width <= width,
          );
        }
        assert.equal(await page.getByRole("menu").getByRole("link").count(), 0);
        await shot("more-menu-open");
        await page.keyboard.press("Escape");
        if (width === 1440) {
          await page.setViewportSize({ width: 768, height: 900 });
          await button("More").click();
          assert.equal(
            await page.getByRole("menu").getByRole("link").count(),
            0,
          );
          await page.keyboard.press("Escape");
          await page.setViewportSize({ width, height: 900 });
        }
      },
    );
    await page.goto(server.base + "/builder/#/import");
    await page.getByLabel("Choose resume file").waitFor({ state: "attached" });
    await check(
      `${width} S3/S4 compact chip, one recoverable error, empty file and privacy`,
      async () => {
        await page
          .getByLabel("Choose resume file")
          .setInputFiles(
            fileURLToPath(
              new URL("../test/fixtures/import-a.pdf", import.meta.url),
            ),
          );
        assert(await button("Choose a different file").isVisible());
        assert.equal(
          await page.locator(".file-chip svg").getAttribute("width"),
          "20",
        );
        assert.equal(
          await page
            .locator(".import-drop")
            .evaluate((e) => getComputedStyle(e).borderWidth),
          "0px",
        );
        await shot("upload-chip", true);
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "unreadable.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("not a PDF"),
        });
        await button("Read my resume").click();
        await page.getByRole("alert").waitFor();
        assert.equal(
          await page.getByRole("alert").textContent(),
          "We could not read this file. Choose another file, or paste your resume text.",
        );
        assert.equal(await page.getByRole("alert").count(), 1);
        assert.equal(
          await page
            .locator(".file-chip")
            .evaluate((e) => getComputedStyle(e).borderColor),
          "rgb(161, 46, 46)",
        );
        const chip = await page.locator(".file-chip").boundingBox(),
          error = await page.getByRole("alert").boundingBox();
        assert.equal(error.y - chip.y - chip.height, 12);
        await shot("upload-error", true);
        await button("paste your resume text").click();
        assert.equal(
          await page
            .getByRole("tab", { name: "Paste text", exact: true })
            .getAttribute("aria-selected"),
          "true",
        );
        await shot("upload-paste", true);
        assert.equal(
          await page.locator(".import-privacy").textContent(),
          "Only your text is sent, once, then discarded. Anything we cannot place goes in an Other section.",
        );
        assert.equal(await page.locator(".import-privacy svg").count(), 1);
        await page
          .getByRole("tab", { name: "Upload file", exact: true })
          .click();
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "empty.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.alloc(0),
        });
        assert.equal(
          await page.locator(".file-chip small").textContent(),
          "Empty file",
        );
        assert(await button("Read my resume").isDisabled());
        await shot("upload-empty", true);
      },
    );
    const readingData = sampleResume();
    readingData.metadata.template = "bold";
    await seed(readingData, 2);
    if (width === 390) {
      await button("Preview").click();
      await ready(page.getByRole("dialog"));
      await shot("phone-preview-page");
      await button("Reading").click();
      await check(
        "S10/S11 reading keeps skills and contact items intact and stacks entry metadata",
        async () => {
          assert.equal(
            await page
              .locator(".reading-skill")
              .first()
              .evaluate((e) => getComputedStyle(e).whiteSpace),
            "nowrap",
          );
          assert.equal(
            await page
              .locator(".reading-contact > span")
              .first()
              .evaluate((e) => getComputedStyle(e).whiteSpace),
            "nowrap",
          );
          const meta = await page
            .locator(".reading-entry-meta")
            .first()
            .locator(":scope > span")
            .allTextContents();
          assert.deepEqual(meta, [
            "Lakeview Service Group",
            "Chicago, IL",
            "Jan 2023 – Present",
          ]);
          assert.equal(
            await page
              .locator(".reading-entry-meta")
              .first()
              .evaluate((e) => getComputedStyle(e).flexDirection),
            "column",
          );
          for (const item of await page
            .locator(".reading-contact > span")
            .all())
            assert(!/^[|·]/.test((await item.textContent()).trim()));
        },
      );
      await shot("phone-preview-reading");
      await page.keyboard.press("Escape");
    }
    if (width === 1440) {
      for (const look of ["modern", "executive", "bold"]) {
        const data = sampleResume();
        data.metadata.template = look;
        data.sections.skills.items[0].keywords = [
          "Workforce planning",
          "Customer relationship management",
          "Cross-functional collaboration",
          "Process improvement",
          "Operations reporting",
        ];
        await seed(data);
        await ready();
        await button("Download").click();
        const pending = page.waitForEvent("download");
        await button("Download free while testing").click();
        const download = await pending;
        const bytes = await readFile(await download.path());
        const task = getDocument({ data: new Uint8Array(bytes) });
        const pdf = await task.promise;
        const items = (
          await (await pdf.getPage(1)).getTextContent()
        ).items.filter((i) => "str" in i);
        await check(
          `${look} S10/S16 PDF skill phrases stay on one line and contact text contains no stray glyphs`,
          async () => {
            const summaryIndex = items.findIndex((i) => /summary/i.test(i.str));
            assert(summaryIndex > 0);
            const contactText = items
              .slice(0, summaryIndex)
              .map((i) => i.str)
              .join(" ");
            assert(!/[\uE000-\uF8FF\uFFFD\u2600-\u27BF]/u.test(contactText));
            for (const phrase of data.sections.skills.items[0].keywords) {
              const normalize = (s) => s.replace(/\s+/g, " ");
              const lines = Map.groupBy(items, (i) => i.transform[5]);
              assert(
                [...lines.values()].some((line) =>
                  normalize(line.map((i) => i.str).join(" ")).includes(phrase),
                ),
                `${look}: skill split: ${phrase}`,
              );
            }
            if (look === "bold") {
              const contact = contactText.replace(/\s+/g, " ").trim();
              assert.equal(
                contact,
                "Alex Morgan Operations Coordinator alex.morgan@example.test · 312-555-0148 · Chicago, IL · alex.example.test",
              );
            }
          },
        );
        await task.destroy();
      }
    }
    assert.deepEqual(errors, []);
    await context.close();
  }
  for (const look of ["atshack", "modern", "executive", "bold"])
    await copyFile(
      new URL(`./out/C1b-${look}-letter.png`, import.meta.url),
      out + `${look}-page-100.png`,
    );
  await copyFile(
    new URL("./out/C3-atshack-vs-engine.png", import.meta.url),
    out + "atshack-vs-engine.png",
  );
  await writeFile(
    out + "acceptance.json",
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
  await server.close();
}
