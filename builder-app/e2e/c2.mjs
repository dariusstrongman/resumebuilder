import "./source-loader.mjs";
import assert from "node:assert/strict";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
import { importA } from "../test/fixtures/import-records.mjs";
const { sourceLineCovered } = await import("../src/import/reconcile.ts");
const { inferCareerStage } = await import("../src/journey-rules.ts");
const out = fileURLToPath(new URL("./out/", import.meta.url));
const fixtures = fileURLToPath(new URL("../test/fixtures/", import.meta.url));
const { sources } = JSON.parse(
  await readFile(path.join(out, "C2-import-unit-results.json"), "utf8"),
);
await mkdir(out, { recursive: true });
const server = await serveBuilder();
const browser = await launchBrowser();
const results = [];
const endpoint = "https://n8n.stromation.com/webhook/resume-builder-import-v2";
const payEndpoint = "https://n8n.stromation.com/webhook/builder-pay-v2";
const blank = await PDFDocument.create();
blank.addPage();
const scanned = Buffer.from(await blank.save());
try {
  for (const width of [1440, 390]) {
    for (const [filename, expectedName, title] of [
      ["import-a.pdf", "Jordan Example", "Operations Specialist"],
      ["import-b.docx", "Casey Synthetic", "Laboratory Technician"],
      ["import-c.txt", "Taylor Fiction", "Program Assistant"],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 1000 },
        acceptDownloads: true,
        hasTouch: width === 390,
      });
      const errors = [],
        external = [],
        payRequests = [],
        requests = [];
      let releaseSort;
      const sortingGate = new Promise((resolve) => {
        releaseSort = resolve;
      });
      context.on("request", (request) => {
        const url = new URL(request.url());
        if (
          /^https?:$/.test(url.protocol) &&
          !["127.0.0.1", "localhost"].includes(url.hostname)
        )
          external.push(request.url());
      });
      await context.route("**/*", async (route) => {
        const url = route.request().url();
        if (url === endpoint) {
          requests.push(route.request().postDataJSON());
          if (filename === "import-a.pdf") {
            // Hold sorting long enough to inspect and capture its visible state.
            await sortingGate;
            return route.fulfill({ json: { ok: true, parsed: importA } });
          }
          return route.fulfill({ json: { ok: false } });
        }
        if (url === payEndpoint) {
          payRequests.push(route.request().postDataJSON());
          return route.fulfill({ json: { ok: true, unlocked: false } });
        }
        if (/^https?:/.test(url) && new URL(url).hostname !== "127.0.0.1")
          return route.abort();
        return route.continue();
      });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.addInitScript(() => {
        const original = File.prototype.arrayBuffer;
        File.prototype.arrayBuffer = async function () {
          if (this.name === "import-a.pdf")
            await new Promise((resolve) => {
              window.__releaseImportRead = resolve;
            });
          return original.call(this);
        };
      });
      const capture = async (name) => {
        await page.evaluate(() => document.fonts.ready);
        if (name.startsWith("step"))
          await page.waitForFunction(() => {
            const boards = [
              ...document.querySelectorAll('[data-testid="artboards"]'),
            ];
            return (
              boards.length > 0 &&
              boards.every(
                (e) =>
                  e.getAttribute("aria-busy") === "false" &&
                  e
                    .querySelector('[data-testid="preview-text"]')
                    ?.textContent.includes("Jordan Example"),
              )
            );
          });
        await page.screenshot({
          path: path.join(out, `C2-${width}-${name}.png`),
          fullPage: true,
        });
        assert(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          "No horizontal overflow",
        );
        assert.doesNotMatch(
          await page.locator("body").innerText(),
          /licen[cs]e|credits|reactive.resume/i,
        );
      };
      const step = (n) =>
        page.waitForFunction(
          (n) =>
            document
              .querySelector('[role="progressbar"]')
              ?.getAttribute("aria-valuenow") === String(n),
          n,
        );
      const next = () =>
        page.getByRole("button", { name: "Next", exact: true }).click();
      try {
        await page.goto(server.base + "/builder/");
        await page
          .getByRole("link", { name: "Build my resume", exact: true }).first()
          .waitFor();
        await page
          .getByRole("link", { name: "Upload my resume", exact: true }).first()
          .waitFor();
        assert.equal(await page.locator(".continue-card").count(), 0);
        if (filename === "import-a.pdf") await capture("landing");
        await page
          .getByRole("link", { name: "Upload my resume", exact: true }).first()
          .click();
        await page.getByRole("tab", { name: "Upload file" }).waitFor();
        if (filename === "import-a.pdf") {
          await capture("import-upload");
          // Keyboard-only tab navigation, paste editor and real file-picker activation.
          await page.keyboard.press("Tab"); // starts from clicked landing link, browser may place focus on body
          await page.getByRole("tab", { name: "Upload file" }).focus();
          await page.keyboard.press("ArrowRight");
          assert.equal(
            await page
              .getByRole("tab", { name: "Paste text" })
              .getAttribute("aria-selected"),
            "true",
          );
          await page.keyboard.press("Tab");
          assert.equal(
            await page
              .getByLabel("Your resume text")
              .evaluate((e) => e === document.activeElement),
            true,
          );
          await page.getByLabel("Your resume text").fill("x".repeat(15001));
          await page
            .getByRole("alert")
            .filter({ hasText: "longer than 15,000" })
            .waitFor();
          assert(
            await page
              .getByRole("button", { name: "Read my resume", exact: true })
              .isDisabled(),
          );
          await page.getByLabel("Your resume text").fill("");
          await capture("import-paste");
          await page.getByRole("tab", { name: "Paste text" }).focus();
          await page.keyboard.press("ArrowLeft");
          await page.keyboard.press("Tab");
          assert.equal(
            await page
              .getByRole("button", { name: "Choose file", exact: true })
              .evaluate((e) => e === document.activeElement),
            true,
          );
          const selecting = page.waitForEvent("filechooser");
          await page
            .getByRole("button", { name: "Choose file", exact: true })
            .press("Space");
          await (
            await selecting
          ).setFiles({
            name: "legacy.doc",
            mimeType: "application/msword",
            buffer: Buffer.from("fake"),
          });
          await page
            .getByRole("alert")
            .filter({ hasText: "We could not read this file." })
            .waitFor();
          await capture("error");
          await page.getByLabel("Choose resume file").setInputFiles({
            name: "scanned.pdf",
            mimeType: "application/pdf",
            buffer: scanned,
          });
          await page
            .getByRole("button", { name: "Read my resume", exact: true })
            .click();
          await page
            .getByRole("alert")
            .filter({ hasText: "We could not read this file." })
            .waitFor();
          assert.equal(
            requests.length,
            0,
            "No request for invalid, oversized or scanned input",
          );
          await page
            .getByLabel("Choose resume file")
            .setInputFiles(path.join(fixtures, filename));
        } else if (filename.endsWith(".docx")) {
          // Exercise the drag-and-drop path for Word.
          const bytes = await readFile(path.join(fixtures, filename));
          await page.locator(".import-drop").evaluate(
            (element, bytes) => {
              const transfer = new DataTransfer();
              transfer.items.add(
                new File([new Uint8Array(bytes)], "import-b.docx"),
              );
              element.dispatchEvent(
                new DragEvent("drop", {
                  dataTransfer: transfer,
                  bubbles: true,
                }),
              );
            },
            [...bytes],
          );
          await page.getByText("import-b.docx", { exact: true }).waitFor();
        } else {
          await page.getByRole("tab", { name: "Paste text" }).click();
          await page.getByLabel("Your resume text").fill(sources[filename]);
        }
        assert.equal(
          requests.length,
          0,
          "Selection/paste never sends the text",
        );
        await page
          .getByRole("button", { name: "Read my resume", exact: true })
          .click();
        if (filename === "import-a.pdf") {
          await page
            .getByRole("status")
            .filter({ hasText: "Reading file" })
            .waitFor();
          await capture("reading");
          await page.evaluate(() => window.__releaseImportRead());
          await page
            .getByRole("status")
            .filter({ hasText: "Sorting into sections" })
            .waitFor();
          await capture("uploading");
          releaseSort();
        }
        await page.waitForURL(/#\/r\/[A-Za-z0-9-]+$/);
        const editorHash = new URL(page.url()).hash;
        const resumeId = editorHash.split("/").at(-1);
        await page.getByLabel("Resume name", { exact: true }).waitFor();
        assert.equal(
          await page.getByLabel("Resume name", { exact: true }).inputValue(),
          expectedName,
        );
        assert.equal(await page.locator('[role="progressbar"]').count(), 0);
        const imported = await page.evaluate(
          (id) => JSON.parse(localStorage.getItem("atshack.builder." + id)),
          resumeId,
        );
        const importedDates = (section) =>
          imported.data.sections[section].items.map(({ period }) => ({
            dates: period,
          }));
        const expectedStage = inferCareerStage({
          experience: importedDates("experience"),
          education: importedDates("education"),
        });
        assert.equal(imported.journey.experience, expectedStage);
        assert.equal(
          imported.journey.inferredExperience,
          Boolean(expectedStage),
        );
        assert.equal(requests.length, 1);
        assert.deepEqual(Object.keys(requests[0]), ["text"]);
        assert.equal(requests[0].text.replace(/\r\n/g, "\n"), sources[filename].replace(/\r\n/g, "\n"));
        await page.waitForFunction(
          (name) =>
            [...document.querySelectorAll('[data-testid="preview-text"]')].some(
              (e) => e.textContent.includes(name),
            ),
          expectedName,
        );
        const link = page.getByRole("link", {
          name: "Walk me through it step by step",
          exact: true,
        });
        const jobBlock = page
          .getByRole("button", { name: new RegExp(`^Edit .*: ${title}$`) })
          .first();
        if (width === 390) {
          await jobBlock.tap();
          assert.equal(
            await page
              .getByRole("tab", { name: "Write", exact: true })
              .getAttribute("aria-selected"),
            "true",
          );
        } else {
          await page
            .getByRole("button", { name: "Design", exact: true })
            .click();
          await jobBlock.press("Enter");
          assert.equal(
            await page
              .getByRole("button", { name: "Write", exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );
        }
        await page.waitForFunction(
          () =>
            document.activeElement?.getAttribute("aria-label") === "Company",
        );
        assert.equal(
          await page.getByLabel("Job title", { exact: true }).inputValue(),
          title,
        );
        if (width !== 390) {
          const highlight = page.locator(".pdf-block-highlight").first();
          await highlight.waitFor();
          await page.getByLabel("Job title", { exact: true }).focus();
          await page.waitForFunction(
            () =>
              !!document.querySelector(
                ".pdf-block-highlight:not(.pdf-block-flash)",
              ),
          );
          await page.getByLabel("Resume name", { exact: true }).focus();
          await highlight.waitFor({ state: "detached" });
        }
        if (filename !== "import-a.pdf")
          await page.getByText(/did not answer in time/).waitFor();
        const journeyHash = editorHash.replace("#/r/", "#/start/");
        assert.equal(await link.getAttribute("href"), journeyHash);
        await link.click();
        await page.waitForURL((url) => url.hash === journeyHash);
        await step(1);
        assert.equal(
          await page
            .getByRole("button", { name: "Next", exact: true })
            .isDisabled(),
          !expectedStage,
        );
        if (expectedStage)
          assert.equal(
            await page
              .getByRole("button", { name: expectedStage, exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );
        if (filename !== "import-a.pdf")
          await page
            .getByText(/did not answer in time/)
            .waitFor();
        await page
          .getByRole("button", { name: "Some experience", exact: true })
          .click();
        await next();
        await step(2);
        await page
          .getByRole("button", { name: "Use Modern look", exact: true })
          .click();
        await next();
        await step(3);
        assert.equal(
          await page.getByLabel("Full name", { exact: true }).inputValue(),
          expectedName,
        );
        assert.match(
          await page.getByLabel("Email", { exact: true }).inputValue(),
          /@example.test$/,
        );
        await page
          .getByText(
            "Check this against your resume. We only moved your own words, nothing is added.",
            { exact: true },
          )
          .waitFor();
        if (filename === "import-a.pdf") await capture("step3");
        await page.reload();
        await step(3);
        assert.equal(
          await page.getByLabel("Full name", { exact: true }).inputValue(),
          expectedName,
        );
        await next();
        await step(4);
        assert.equal(
          await page.getByLabel("Job title", { exact: true }).inputValue(),
          title,
        );
        assert(
          (await page.getByLabel("Company", { exact: true }).inputValue())
            .length > 0,
        );
        await page
          .getByRole("button", { name: "I'm done with jobs", exact: true })
          .click();
        await step(5);
        assert(
          (await page.getByLabel("Bullet 1", { exact: true }).inputValue())
            .length > 15,
        );
        if (filename === "import-a.pdf") await capture("step5");
        while (
          await page
            .getByRole("button", { name: "Next job", exact: true })
            .count()
        ) {
          await page
            .getByRole("button", { name: "Next job", exact: true })
            .click();
          assert(
            (await page.getByLabel("Bullet 1", { exact: true }).inputValue())
              .length > 15,
          );
        }
        await next();
        await step(6);
        assert(
          (
            await page
              .getByLabel("Degree or qualification", { exact: true })
              .inputValue()
          ).length > 0,
        );
        await next();
        await step(7);
        assert((await page.locator(".skill-chips button").count()) > 0);
        await next();
        await step(8);
        await page
          .getByRole("heading", { name: "Anything else we found" })
          .waitFor();
        assert(
          (
            await page
              .getByLabel("Professional summary", { exact: true })
              .inputValue()
          ).length > 0,
        );
        if (filename === "import-a.pdf") await capture("step8-other");
        if (filename === "import-c.txt") {
          assert.match(
            await page
              .getByLabel("Volunteer text", { exact: true })
              .inputValue(),
            /References available on request/,
          );
          const heading = page
            .getByLabel("Section heading", { exact: true })
            .first();
          await heading.fill("Community work");
          await page
            .getByLabel("Community work text", { exact: true })
            .fill("Kept by the person after review.");
          await page
            .getByRole("button", {
              name: "Remove Community work section",
              exact: true,
            })
            .click();
          assert.equal(
            await page
              .getByLabel("Community work text", { exact: true })
              .count(),
            0,
          );
          // Reload a source copy for the complete retention check below, rather than testing deleted words.
        }
        await next();
        await step(9);
        await page
          .getByRole("button", { name: "Open full builder", exact: true })
          .click();
        await page.waitForURL((url) => url.hash === editorHash);
        await page.getByLabel("Resume name", { exact: true }).waitFor();
        assert.equal(await page.locator(".journey-resume-link").count(), 0);
        assert.equal(
          await page.getByLabel("Resume name", { exact: true }).inputValue(),
          expectedName,
        );
        await page.reload();
        await page.getByLabel("Resume name", { exact: true }).waitFor();
        const record = await page.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              "atshack.builder." + location.hash.split("/").at(-1),
            ),
          ),
        );
        assert.equal(record.journey.source, "import");
        assert.equal(record.journey.complete, true);
        if (filename !== "import-c.txt") {
          const values = await page.evaluate((record) => {
            const plain = (html) =>
              new DOMParser().parseFromString(html, "text/html").body
                .textContent || "";
            const d = record.data;
            return [
              d.basics.name,
              d.basics.headline,
              d.basics.email,
              d.basics.phone,
              d.basics.location,
              d.basics.website.url,
              ...d.basics.customFields.map((f) => f.text),
              plain(d.summary.content),
              ...d.sections.experience.items.flatMap((j) => [
                j.position,
                j.company,
                j.location,
                j.period,
                plain(j.description),
              ]),
              ...d.sections.education.items.flatMap((s) => [
                s.degree,
                s.school,
                s.area,
                s.period,
                plain(s.description),
              ]),
              ...d.sections.skills.items.flatMap((s) => s.keywords),
              ...d.customSections.flatMap((s) => [
                s.title,
                ...s.items.map((i) => plain(i.content)),
              ]),
            ];
          }, record);
          for (const line of sources[filename]
            .split(/\r?\n/)
            .filter((l) => l.trim()))
            assert(
              sourceLineCovered(line, values),
              `Persisted line missing: ${line}`,
            );
        }
        assert.doesNotMatch(
          await page.locator("body").innerText(),
          /licen[cs]e|credits/i,
        );
        assert.deepEqual(errors, []);
        assert.deepEqual(
          external.filter((url) => url !== payEndpoint),
          [endpoint],
        );
        assert(payRequests.length > 0);
        for (const request of payRequests)
          assert.deepEqual(request, {
            action: "verify_session",
            resume_id: resumeId,
          });
        results.push({
          width,
          source: filename,
          result: "PASS",
          requests: requests.length,
        });
        console.log(
          `PASS C2 ${width}: ${filename}, direct editor, preview selection, optional journey, reload, single text request`,
        );
      } catch (error) {
        console.error({
          filename,
          width,
          body: await page.locator("body").innerText(),
          errors,
          requests,
        });
        await page.screenshot({
          path: path.join(out, `C2-${width}-failure.png`),
          fullPage: true,
        });
        throw error;
      } finally {
        releaseSort();
        await context.close();
      }
    }
  }
  // Sparse imports must keep missing fields and preview sections empty.
  const sparseContext = await browser.newContext();
  await sparseContext.route(payEndpoint, (route) =>
    route.fulfill({ json: { ok: true, unlocked: false } }),
  );
  await sparseContext.route(endpoint, (route) =>
    route.fulfill({ json: { ok: false } }),
  );
  const sparsePage = await sparseContext.newPage();
  try {
    await sparsePage.goto(server.base + "/builder/#/import");
    await sparsePage.getByRole("tab", { name: "Paste text" }).click();
    await sparsePage
      .getByLabel("Your resume text")
      .fill(
        "Morgan Placeholder\nmorgan.placeholder@example.test\nUnsorted original line",
      );
    await sparsePage
      .getByRole("button", { name: "Read my resume", exact: true })
      .click();
    await sparsePage.waitForURL(/#\/r\/[A-Za-z0-9-]+$/);
    await sparsePage.waitForFunction(() =>
      [...document.querySelectorAll('[data-testid="preview-text"]')].some((e) =>
        e.textContent.includes("Morgan Placeholder"),
      ),
    );
    const preview = (
      await sparsePage.locator('[data-testid="preview-text"]').allTextContents()
    ).join(" ");
    assert.doesNotMatch(
      preview,
      /Alex Morgan|Lakeview|Operations Coordinator|Sample/,
    );
    const saved = await sparsePage.evaluate(() =>
      JSON.parse(
        localStorage.getItem(
          "atshack.builder." + location.hash.split("/").at(-1),
        ),
      ),
    );
    assert.equal(saved.data.summary.content.replace(/<[^>]*>/g, ""), "");
    assert.equal(saved.data.sections.experience.items.length, 0);
    assert.equal(saved.data.sections.education.items.length, 0);
    assert.equal(saved.journey.experience, "");
    assert.equal(saved.journey.source, "import");
    results.push({
      source: "sparse pasted resume",
      result: "PASS",
      detail: "Empty fields and preview stay empty",
    });
    console.log(
      "PASS C2 sparse import: empty fields and preview contain no sample writing",
    );
  } finally {
    await sparseContext.close();
  }
  await writeFile(
    path.join(out, "C2-browser-results.json"),
    JSON.stringify(results, null, 2),
  );
} finally {
  await browser.close();
  await server.close();
}
