import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir, copyFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");
const { blankResume } = await import("../src/model.ts");
const out = fileURLToPath(new URL("./out/C4-shots/", import.meta.url));
await mkdir(out, { recursive: true });
const server = await serveBuilder();
const browser = await launchBrowser();
const results = [];
const check = async (label, fn) => {
  await fn();
  results.push(label);
  console.log("PASS C4: " + label);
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
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const shot = (name, fullPage = false) =>
      page.screenshot({ path: out + name, fullPage });
    async function seed(data, step) {
      const id = crypto.randomUUID();
      await page.evaluate(
        ({ id, data, step }) =>
          localStorage.setItem(
            "atshack.builder." + id,
            JSON.stringify({
              id,
              name: "C4 resume",
              data,
              updatedAt: new Date().toISOString(),
              ...(step !== undefined
                ? {
                    journey: {
                      step,
                      experience: "Experienced professional",
                      jobIndex: 0,
                      educationIndex: 0,
                      bulletIndex: 0,
                      source: "import",
                    },
                  }
                : {}),
            }),
          ),
        { id, data, step },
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
    async function pdfReady(scope = page) {
      await scope
        .locator('.pdf-page [data-testid="preview-text"]')
        .first()
        .waitFor();
      await scope.waitForFunction?.(() => true);
    }
    await page.goto(server.base + "/builder/");
    await page
      .getByRole("link", { name: "Build my resume", exact: true }).first()
      .waitFor();
    await check(
      `${width} R12 landing thumbnails preselect all four looks`,
      async () => {
        await page
          .getByRole("heading", { name: "Four looks, one column", exact: true })
          .waitFor();
        assert.deepEqual(
          await page.locator(".landing-steps strong").allTextContents(),
          ["Choose a look", "Add your details", "Download your resume"],
        );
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
          await page.waitForFunction(
            (look) =>
              document
                .querySelector(`.select-look[aria-pressed="true"]`)
                ?.getAttribute("aria-label") === `Use ${look} look`,
            look,
          );
          await page.goto(server.base + "/builder/");
          await page.locator(".landing-looks").waitFor();
        }
        assert.equal(
          await page
            .getByText("Continue where you left off", { exact: true })
            .count(),
          1,
        );
        assert.equal(await page.locator(".continue-start").count(), 0);
      },
    );
    if (width === 390) {
      await page.evaluate(() => localStorage.clear());
      await page.goto(server.base + "/builder/#/start");
      await check(
        "R1/R14 selected phone choice and short content above 120px controls",
        async () => {
          assert(await button("Next").isDisabled());
          await button("Experienced professional").click();
          assert(await button("Next").isEnabled());
          const selected = page.locator(
            '.career-choices [aria-pressed="true"]',
          );
          assert(await selected.locator(".choice-tick").isVisible());
          assert.equal(
            await selected.evaluate((e) => getComputedStyle(e).borderWidth),
            "2px",
          );
          assert.equal(
            await page.evaluate(() => matchMedia("(hover: hover)").matches),
            false,
          );
          await button("Student").hover();
          assert.equal(
            await button("Student").evaluate(
              (e) => getComputedStyle(e).backgroundColor,
            ),
            "rgb(255, 255, 255)",
          );
          const main = await page.locator(".journey-main").boundingBox();
          const choices = await page.locator(".career-choices").boundingBox();
          assert(
            choices.y >= main.y &&
              choices.y + choices.height <= main.y + main.height,
            JSON.stringify({ main, choices }),
          );
          await pdfReady(page.locator(".page-peek"));
          await shot("step1-selected-390.png");
        },
      );
      for (let step = 0; step < 9; step++) {
        await seed(sampleResume(), step);
        await check(
          `R1 step ${step + 1}: bars fit, field reachable, navigation uncovered`,
          async () => {
            const nav = await page.locator(".journey-navigation").boundingBox(),
              bar = await page.locator(".journey-preview-bar").boundingBox();
            assert(
              nav.height + bar.height <= (step === 8 ? 242.5 : 120.5),
              JSON.stringify({ nav, bar }),
            );
            assert(bar.y + bar.height <= nav.y && nav.y + nav.height <= 844);
            const action = page.locator(".journey-navigation .primary");
            const rect = await action.boundingBox();
            assert(
              await action.evaluate((e) => {
                const r = e.getBoundingClientRect();
                return e.contains(
                  document.elementFromPoint(
                    r.x + r.width / 2,
                    r.y + r.height / 2,
                  ),
                );
              }),
            );
            assert(rect.y >= nav.y && rect.y + rect.height <= 844);
            const field = page
              .locator(
                '.journey-card input:not([type="checkbox"]), .journey-card textarea',
              )
              .first();
            if (await field.count()) {
              await field.evaluate((element) => element.scrollIntoView({block: "center"}));
              const f = await field.boundingBox();
              assert(
                f.y + f.height <= bar.y,
                `first field covered on step ${step + 1}: ${JSON.stringify(f)}`,
              );
            }
            if (step === 8) {
              const back = await button("Back").boundingBox(),
                open = await button("Open full builder").boundingBox(),
                download = await button("Download").boundingBox();
              assert(
                back.y + back.height <= open.y &&
                  open.y + open.height <= download.y,
              );
              assert.equal(
                await button("Download").evaluate(
                  (e) => getComputedStyle(e).borderColor,
                ),
                "rgb(255, 181, 71)",
              );
            }
          },
        );
      }
      const modern = sampleResume();
      modern.metadata.template = "modern";
      modern.metadata.design.colors.primary = "#0F766E";
      await seed(modern, 2);
      await button("Preview").click();
      const sheet = page.getByRole("dialog");
      await check(
        "R2 true page opens first, supports zoom and Reading uses bundled look fonts",
        async () => {
          await pdfReady(sheet);
          assert(await sheet.locator(".sheet-pdf").isVisible());
          assert.equal(await sheet.locator(".reading-page").count(), 0);
          const pdf = await sheet.locator(".pdf-page").boundingBox(),
            bounds = await sheet.boundingBox();
          assert(pdf.width <= bounds.width && pdf.width >= 300);
          await shot("phone-preview-page-390.png");
          const before = pdf.width;
          await sheet
            .getByRole("button", { name: "Zoom in", exact: true })
            .click();
          assert(
            (await sheet.locator(".pdf-page").boundingBox()).width > before,
          );
          const artboards = sheet.locator(".artboards");
          const beforePinch = Number(
            await artboards.getAttribute("data-scale"),
          );
          await artboards.evaluate((element) => {
            const dispatch = (type, coordinates) =>
              element.dispatchEvent(
                new TouchEvent(type, {
                  bubbles: true,
                  touches: coordinates.map(
                    (clientX, identifier) =>
                      new Touch({
                        identifier,
                        target: element,
                        clientX,
                        clientY: 400,
                      }),
                  ),
                }),
              );
            dispatch("touchstart", [60, 160]);
            dispatch("touchmove", [40, 180]);
            dispatch("touchend", []);
          });
          assert(
            Number(await artboards.getAttribute("data-scale")) > beforePinch,
          );
          await sheet
            .getByRole("button", { name: "Reading", exact: true })
            .click();
          const reading = sheet.locator(".reading-page");
          assert(
            (
              await reading.evaluate((e) => getComputedStyle(e).fontFamily)
            ).includes("Figtree"),
          );
          assert(
            (
              await reading
                .locator("h2")
                .first()
                .evaluate((e) => getComputedStyle(e).fontFamily)
            ).includes("Figtree"),
          );
          assert.equal(
            await reading
              .locator("header")
              .evaluate((e) => getComputedStyle(e).backgroundColor),
            "rgb(15, 118, 110)",
          );
          await shot("phone-preview-reading-390.png");
          await page.keyboard.press("Escape");
        },
      );
    }
    const education = sampleResume();
    await seed(education, 5);
    await check(
      `${width} R8 shared education repeater chips, title and outlined removal`,
      async () => {
        assert.equal(await page.locator(".item-tabs").count(), 0);
        await page
          .getByRole("heading", {
            name: "Education 1: Great Lakes College",
            exact: true,
          })
          .waitFor();
        assert.equal(
          await button("Remove this education").evaluate(
            (e) => getComputedStyle(e).borderStyle,
          ),
          width === 390 ? "none" : "solid",
        );
        await button("Add education").click();
        assert.equal(await page.locator(".item-tabs button").count(), 2);
        await page.getByLabel("School", { exact: true }).fill("Second School");
        await page
          .getByRole("heading", {
            name: "Education 2: Second School",
            exact: true,
          })
          .waitFor();
        await button("Remove this education").click();
        assert.equal(await page.locator(".item-tabs").count(), 0);
      },
    );
    await seed(sampleResume(), 1);
    await page.waitForFunction(
      () =>
        document.querySelectorAll(".thumbnail .sample-page:not(.skeleton) img")
          .length === 4,
    );
    await page.screenshot({
      path: out + `look-cards-${width}-full.png`,
      fullPage: true,
    });
    if (width === 390) {
      // Capture the whole horizontally swiped card by scrolling the owning panel,
      // while retaining the real fixed controls in the separate viewport proof.
      await page.waitForFunction(() =>
        document
          .querySelector('.page-peek [data-testid="preview-text"]')
          ?.textContent.includes("Alex Morgan"),
      );
      await page
        .locator(".journey-main")
        .evaluate((e) => e.scrollTo(0, e.scrollHeight));
      await shot("look-card-bottom-390.png");
      await page.addStyleTag({
        content:
          ".journey-shell:has(.journey-main){height:auto!important;overflow:visible!important}.journey-main{height:auto!important;overflow:visible!important}.journey-preview-bar,.journey-navigation{display:none!important}",
      });
      await page.screenshot({
        path: out + "look-cards-390-full.png",
        fullPage: true,
      });
    }
    await seed(sampleResume());
    await check(
      `${width} R3/R4 white name toolbar, clear history, bounded Fit and whole page`,
      async () => {
        assert.equal(
          await page.locator(".editor-bar .document-title").count(),
          0,
        );
        assert(
          await page.locator(".document-actions .document-title").isVisible(),
        );
        for (const name of ["Undo", "Redo"]) {
          const control = button(name);
          assert(await control.isDisabled());
          assert.equal(
            await control.evaluate((e) => getComputedStyle(e).opacity),
            "0.4",
          );
          assert.equal(
            await control.evaluate((e) => getComputedStyle(e).backgroundColor),
            "rgb(255, 255, 255)",
          );
        }
        if (width === 390)
          assert((await page.locator(".editor-layout").boundingBox()).y <= 190);
        else {
          await pdfReady();
          assert(
            Number(
              await page.locator(".artboards").getAttribute("data-scale"),
            ) <= 1,
          );
          await button("Whole page").click();
          const pdf = await page.locator(".pdf-page").boundingBox(),
            panel = await page.locator(".artboards").boundingBox();
          assert(pdf.height <= panel.height && pdf.width <= panel.width);
          await button("Fit page").click();
        }
        if (width === 390)
          await page.getByRole("tab", { name: "Write", exact: true }).click();
        await page.locator(".outline-basics").click();
        await page
          .getByLabel("Full name", { exact: true })
          .fill("C4 Edited Name");
        assert(await button("Undo").isEnabled());
        assert.equal(
          await button("Undo").evaluate((e) => getComputedStyle(e).opacity),
          "1",
        );
        await button("Undo").click();
        assert(await button("Redo").isEnabled());
        assert.equal(
          await button("Redo").evaluate((e) => getComputedStyle(e).opacity),
          "1",
        );
        await button("Redo").click();
        if (width === 390) {
          for (const selector of [
            ".document-title input",
            ".document-title > span",
            ".exports > .primary",
          ]) {
            assert(
              await page
                .locator(selector)
                .evaluate(
                  (e) => parseFloat(getComputedStyle(e).fontSize) >= 12,
                ),
            );
          }
        } else {
          await page.waitForFunction(() =>
            document
              .querySelector('[data-testid="preview-text"]')
              ?.textContent.includes("C4 Edited Name"),
          );
        }
        await button("More").click();
        await shot(`more-menu-open-${width}.png`);
        await page.keyboard.press("Escape");
      },
    );
    await page.goto(server.base + "/builder/#/import");
    await check(
      `${width} R11 upload tabs, privacy line, file chip and error`,
      async () => {
        await page
          .getByRole("tab", { name: "Upload file", exact: true })
          .waitFor();
        assert.equal(await page.locator("#import-count").count(), 0);
        assert.equal(await page.locator(".import-privacy").count(), 1);
        assert.equal(await page.locator(".import-privacy svg").count(), 1);
        await page
          .getByLabel("Choose resume file")
          .setInputFiles(
            fileURLToPath(
              new URL("../test/fixtures/import-a.pdf", import.meta.url),
            ),
          );
        await shot(`upload-file-chip-${width}.png`, true);
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "invalid.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.from("not a PDF"),
        });
        await button("Read my resume").click();
        await page.getByRole("alert").waitFor();
        await shot(`upload-error-${width}.png`, true);
        await page
          .getByRole("tab", { name: "Paste text", exact: true })
          .click();
        assert(await page.locator("#import-count").isVisible());
        assert.equal(await page.locator(".import-privacy").count(), 1);
      },
    );
    if (width === 1440) {
      const personal = blankResume();
      personal.metadata.template = "modern";
      await seed(personal, 2);
      await page.getByLabel("Full name", { exact: true }).fill("Jordan Avery");
      await page
        .getByLabel("Job title you want (optional)", { exact: true })
        .fill("Operations Analyst");
      await page.waitForFunction(() =>
        document
          .querySelector('.journey-live [data-testid="preview-text"]')
          ?.textContent.includes("Operations Analyst"),
      );
      await shot("step3-headline-typed-preview-1440.png");
      const full = sampleResume();
      await seed(full, 2);
      assert.equal(
        await page.locator(".live-preview-heading p").innerText(),
        "Looks like this when downloaded",
      );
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
