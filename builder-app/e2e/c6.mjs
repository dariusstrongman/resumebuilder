import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { fileURLToPath } from "node:url";
import { serveBuilder } from "./server.mjs";
import { mockPay } from "./pay-mock.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");
const { blankResume, createEntry } = await import("../src/model.ts");
const { normalizeTypedDates } = await import("../src/edit-dates.ts");
const { omitUnfilledStarters } = await import("../src/writing-help.ts");
assert.equal(
  normalizeTypedDates("jan 2022 - december 2024"),
  "Jan 2022 - Dec 2024",
);
assert.equal(normalizeTypedDates("2022"), "2022");
const unfinished = sampleResume();
unfinished.sections.experience.items[0].description =
  "<ul><li>Handled ___ for ___</li><li>Kept actual records.</li></ul>";
assert.equal(
  omitUnfilledStarters(unfinished).sections.experience.items[0].description,
  "<ul><li>Kept actual records.</li></ul>",
);
process.env.CAPTURE_PORT = "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
const out = new URL("./out/C6-shots/", import.meta.url);
await mkdir(out, { recursive: true });
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      deviceScaleFactor: 1,
    });
    await context.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1"
        ? route.continue()
        : route.abort(),
    );
    const page = await (await mockPay(context)).newPage();
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const shot = async (name, fullPage = false) => {
      await page.waitForTimeout(800);
      await page.screenshot({
        path: fileURLToPath(new URL(`${width}-${name}.png`, out)),
        fullPage,
      });
    };
    const seed = async (data, step) => {
      const id = crypto.randomUUID();
      await page.evaluate(
        ({ data, step, id }) =>
          localStorage.setItem(
            "atshack.builder." + id,
            JSON.stringify({
              id,
              name: data.basics.name || "My resume",
              data,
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
                    },
                  }),
            }),
          ),
        { data, step, id },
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
    };
    await page.goto(server.base + "/builder/");
    await page.locator(".landing-looks").waitFor();
    await shot("landing-fresh", true);
    for (const state of ["before", "chip", "empty", "error", "paste"]) {
      await page.goto(server.base + "/builder/#/import");
      await page.locator(".import-drop").waitFor();
      if (state === "chip")
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "resume.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.alloc(12345, 65),
        });
      if (state === "empty") {
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "empty.pdf",
          mimeType: "application/pdf",
          buffer: Buffer.alloc(0),
        });
        assert(await page.getByText("Empty file", { exact: true }).isVisible());
        assert(await page.getByRole("alert").isVisible());
      }
      if (state === "error")
        await page.getByLabel("Choose resume file").setInputFiles({
          name: "old.doc",
          mimeType: "application/msword",
          buffer: Buffer.alloc(2048, 65),
        });
      if (state === "paste") {
        await page.getByRole("tab", { name: "Paste text" }).click();
        await page
          .getByLabel("Your resume text")
          .fill("Jordan Avery\nDispatcher\njordan@example.test");
      }
      await shot("upload-" + state);
    }
    const sparse = blankResume();
    const job = createEntry("experience");
    job.position = "Dispatcher";
    job.description = "<ul><li>Handled ___ for ___</li></ul>";
    sparse.sections.experience.items = [job];
    await seed(sparse, 8);
    assert(await page.getByText("Add your name", { exact: true }).isVisible());
    assert(
      await page
        .getByText("Fill the blanks in Dispatcher", { exact: true })
        .isVisible(),
    );
    assert(
      await btn("Download")
        .getAttribute("class")
        .then((c) => !c.includes("primary")),
    );
    await shot("review-sparse", true);
    await seed(sampleResume(), 8);
    assert(
      await btn("Download")
        .getAttribute("class")
        .then((c) => c.includes("primary")),
    );
    await shot("review-full", true);
    await seed(sparse, 4);
    await btn("Coordinated ___ with ___").click();
    assert(
      await page
        .getByLabel("Bullet 2", { exact: true })
        .inputValue()
        .then((v) => v.includes("___")),
    );
    await shot("bullet-starters");
    job.description =
      "<ul><li>Scheduled shifts and tested radio equipment.</li></ul>";
    await seed(sparse, 6);
    const grounded = page.getByRole("group", { name: "From your resume" });
    const role = page.getByRole("group", {
      name: "Common for this role - add only if true",
    });
    assert.deepEqual(await grounded.getByRole("button").allTextContents(), [
      "Scheduling",
      "Testing",
    ]);
    assert.equal(await role.getByRole("button").count(), 7);
    assert.equal(await page.locator(".skill-chips button").count(), 0);
    await shot("skill-suggestions");
    await role.getByRole("button", { name: "Route planning" }).click();
    assert(await btn("Remove skill Route planning").isVisible());
    assert.equal(
      await grounded.getByRole("button", { name: "Route planning" }).count(),
      0,
    );
    await seed(sampleResume(), 3);
    await page.getByLabel("Start date", { exact: true }).fill("jan 2022");
    await page.getByLabel("Company", { exact: true }).focus();
    await page.waitForFunction(
      () =>
        document.querySelector('[aria-label="Start date"]').value ===
        "Jan 2022",
    );
    await shot("job-dates");
    if (width === 390) {
      await page
        .locator(".end-date-field")
        .evaluate((element) => element.scrollIntoView({ block: "center" }));
      await shot("job-end-date-remove");
    }
    await seed(sampleResume(), 5);
    await shot("education");
    await seed(sampleResume(), 1);
    await shot("look-cards", true);
    if (width === 390) {
      await btn("Preview").click();
      await page.getByRole("dialog").waitFor();
      await shot("preview-page");
      await btn("Reading").click();
      await shot("preview-reading");
      await page.keyboard.press("Escape");
    }
    if (width === 390)
      for (let i = 0; i < 4; i++) {
        await page.locator(".template-card").nth(i).scrollIntoViewIfNeeded();
        await shot("look-card-" + i);
        await page
          .locator(".look-card-actions")
          .nth(i)
          .scrollIntoViewIfNeeded();
        await shot("look-card-actions-" + i);
      }
    await seed(sampleResume());
    await page.locator(".pdf-page").first().waitFor();
    if (width === 390) {
      // S1 system: shared menu bar (78) + a two-row toolbar (name field; undo, redo, More, Download) <= 210 px
      assert((await page.locator(".editor-layout").boundingBox()).y <= 210);
      const title = await page.locator(".document-title").boundingBox();
      assert(title.height >= 48 && title.height <= 56);
      assert(
        await page.getByText("Resume name", { exact: true }).isVisible(),
      );
      const download = await btn("Download").boundingBox(),
        more = await btn("More").boundingBox(),
        undo = await btn("Undo").boundingBox();
      assert.equal(download.height, 44);
      assert.equal(more.height, 44);
      assert.equal(download.y, more.y);
      assert.equal(undo.y, more.y);
      assert(more.y >= title.y + title.height + 8);
      await shot("builder-header");
      await page.locator(".nav2__menu > summary").click();
      assert(
        await page
          .locator(".nav2 .pm__signin")
          .isVisible(),
      );
      await shot("menu");
      await page.locator(".nav2__menu > summary").click();
      await page.getByRole("tab", { name: "Write", exact: true }).click();
      await shot("builder-write");
      await page.getByRole("tab", { name: "Design", exact: true }).click();
      await shot("builder-design");
    } else {
      await btn("Whole page").click();
      assert.equal(
        await btn("Whole page").getAttribute("aria-pressed"),
        "true",
      );
      await shot("whole-page-pressed");
      await page.setViewportSize({ width: 1440, height: 1400 });
      await page.waitForTimeout(300);
      assert.equal(await page.locator(".zoom-percent").textContent(), "100%");
      await shot("whole-page-100-percent");
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    await btn("More").click();
    assert.equal(
      await page
        .getByRole("menu")
        .getByRole("menuitem", { name: "New resume", exact: true })
        .count(),
      1,
    );
    await shot("more");
    await page.keyboard.press("Escape");
    await btn("Download").click();
    await shot("payment");
    await btn("Cancel").click();
    await page.goto(server.base + "/builder/");
    await page.locator(".continue-card").waitFor();
    await shot("landing-saved", true);
    await context.close();
    console.log(
      "PASS C6 " +
        width +
        " layout, readiness, starters, dates, actions, captures",
    );
  }
} finally {
  await browser.close();
  await server.close();
}
