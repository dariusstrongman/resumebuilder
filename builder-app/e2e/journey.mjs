import assert from "node:assert/strict";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";

export async function journeyChecks({
  browser,
  base,
  out,
  check,
  monitorContext,
  waitPreview,
  download,
  extract,
  inOrder,
}) {
  for (const width of [1440, 390]) {
    const label = `Journey ${width}`;
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      hasTouch: width === 390,
      acceptDownloads: true,
    });
    await monitorContext(context);
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const next = () =>
      page.getByRole("button", { name: "Next", exact: true }).click();
    const step = async (n) => {
      await page.waitForFunction(
        (n) =>
          document
            .querySelector("[role=progressbar]")
            ?.getAttribute("aria-valuenow") === String(n),
        n,
      );
      assert.equal(
        await page
          .locator("h1")
          .evaluate((el) => el === document.activeElement),
        true,
      );
    };
    try {
      await check(
        label,
        "Landing, progress, career order and real template thumbnails",
        async () => {
          await page.goto(base + "/builder/");
          await page
            .getByRole("link", { name: "Build my resume", exact: true }).first()
            .waitFor();
          assert.match(
            await page.locator("body").innerText(),
            /Free to build\. \$1 to download\. No subscription\./,
          );
          await page.screenshot({
            path: path.join(out, `B-${width}-landing.png`),
          });
          await page
            .getByRole("link", { name: "Build my resume", exact: true }).first()
            .click();
          await step(1);
          assert(
            await page
              .getByRole("button", { name: "Next", exact: true })
              .isDisabled(),
          );
          await page
            .getByRole("button", {
              name: "Experienced professional",
              exact: true,
            })
            .click();
          await next();
          await step(2);
          await page.waitForFunction(
            () =>
              document.querySelectorAll(".thumbnail img").length === 4 &&
              [...document.querySelectorAll(".thumbnail img")].every((e) =>
                e.alt.includes("Alex Morgan"),
              ),
            {},
            { timeout: 60000 },
          );
          assert.equal(await page.locator(".template-card").count(), 4);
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
          await page
            .getByRole("button", { name: "Use Modern look", exact: true })
            .click();
          await page.screenshot({
            path: path.join(out, `B-${width}-templates.png`),
          });
          await next();
          await step(3);
        },
      );
      await check(
        label,
        "Contact keyboard tab order and Enter advances",
        async () => {
          await page.keyboard.press("Tab");
          assert.equal(
            await page
              .getByLabel("Full name", { exact: true })
              .evaluate((el) => el === document.activeElement),
            true,
          );
          const fields = [
            ["Full name", "Jordan Avery"],
            ["Job title you want (optional)", "Operations Analyst"],
            ["Email", "jordan@example.test"],
            ["Phone", "312-555-0100"],
            ["City, state", "Chicago, IL"],
            ["LinkedIn or website (optional)", "https://example.test"],
          ];
          for (let i = 0; i < fields.length; i++) {
            const [name, value] = fields[i];
            assert.equal(
              await page
                .getByLabel(name, { exact: true })
                .evaluate((el) => el === document.activeElement),
              true,
            );
            await page.keyboard.type(value);
            if (i < fields.length - 1) await page.keyboard.press("Tab");
          }
          await page.screenshot({
            path: path.join(out, `B-${width}-contact.png`),
          });
          await page.keyboard.press("Enter");
          await step(4);
        },
      );
      await check(
        label,
        "Jobs, two original bullets and reload keeps step/data",
        async () => {
          await page.getByRole("button", { name: /^Add (a|another) job$/ }).click();
          for (const [name, value] of [
            ["Job title", "Operations Analyst"],
            ["Company", "Example Company"],
            ["Job location", "Chicago, IL"],
            ["Start date", "Jan 2022"],
          ])
            await page.getByLabel(name, { exact: true }).fill(value);
          await page.getByLabel("I work here now").check();
          await page
            .getByRole("button", { name: "I'm done with jobs" })
            .click();
          await step(5);
          await page
            .getByLabel("Bullet 1", { exact: true })
            .fill("Tracked service requests.");
          await page.getByRole("button", { name: "Add a bullet" }).click();
          await page
            .getByLabel("Bullet 2", { exact: true })
            .fill("Prepared weekly reports.");
          await page.reload();
          await step(5);
          assert.equal(
            await page.getByLabel("Bullet 1", { exact: true }).inputValue(),
            "Tracked service requests.",
          );
          assert.equal(
            await page.getByLabel("Bullet 2", { exact: true }).inputValue(),
            "Prepared weekly reports.",
          );
          await page.getByRole("button", { name: "Back", exact: true }).click();
          await step(4);
          assert.equal(
            await page.getByLabel("Company", { exact: true }).inputValue(),
            "Example Company",
          );
          assert(await page.getByLabel("I work here now").isChecked());
          await page
            .getByRole("button", { name: "I'm done with jobs" })
            .click();
          await step(5);
          await next();
          await step(6);
        },
      );
      await check(
        label,
        "Education, skill chips, summary, finish and live preview",
        async () => {
          await page
            .getByRole("button", { name: "Add education", exact: true })
            .click();
          for (const [name, value] of [
            ["Degree or qualification", "BA"],
            ["School", "Example University"],
            ["Field of study", "Operations"],
            ["Education dates", "2015 - 2019"],
          ])
            await page.getByLabel(name, { exact: true }).fill(value);
          await next();
          await step(7);
          await page
            .getByLabel("Add a skill", { exact: true })
            .fill("Planning");
          await page.getByLabel("Add a skill", { exact: true }).press("Enter");
          await page.getByLabel("Add a skill", { exact: true }).fill("SQL");
          await page.getByLabel("Add a skill", { exact: true }).press(",");
          await page
            .getByLabel("Add a skill", { exact: true })
            .fill("Temporary");
          await page.getByLabel("Add a skill", { exact: true }).press("Enter");
          await page
            .getByRole("button", {
              name: "Remove skill Temporary",
              exact: true,
            })
            .click();
          await next();
          await step(8);
          await page
            .getByLabel("Professional summary", { exact: true })
            .fill("Operations specialist focused on clear reporting.");
          await next();
          await step(9);
          await page.screenshot({
            path: path.join(out, `B-${width}-finish.png`),
          });
          await page
            .getByRole("button", { name: "Open full builder", exact: true })
            .click();
          await waitPreview(page, [
            "Jordan Avery",
            "Operations Analyst",
            "Tracked service requests.",
            "Prepared weekly reports.",
            "Example University",
            "Planning",
            "SQL",
            "Operations specialist focused on clear reporting.",
          ]);
          await page.screenshot({
            path: path.join(out, `B-${width}-builder.png`),
          });
          const saved = await page.evaluate(() =>
            JSON.parse(
              localStorage.getItem(
                "atshack.builder." + location.hash.split("/").at(-1),
              ),
            ),
          );
          assert(saved.journey.complete);
          assert.equal(
            await page.locator(".journey-resume-link").count(),
            0,
          );
          assert.equal(saved.data.metadata.template, "modern");
          assert.equal(saved.data.metadata.page.format, "letter");
          assert(
            saved.data.metadata.layout.pages[0].main.indexOf("experience") <
              saved.data.metadata.layout.pages[0].main.indexOf("education"),
          );
          await page.reload();
          await waitPreview(page, [
            "Jordan Avery",
            "Tracked service requests.",
          ]);
        },
      );
      await check(
        label,
        "Stub gates selectable PDF and valid DOCX; text order and filenames",
        async () => {
          // Cancel leaves the export closed and the document unchanged.
          await page
            .getByRole("button", { name: "Download", exact: true })
            .click();
          await page
            .getByRole("button", { name: "Cancel", exact: true })
            .click();
          assert.equal(await page.locator("dialog[open]").count(), 0);
          const pdf = await download(page, "Download PDF", `B-${width}.pdf`);
          assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
          const extracted = await extract(pdf);
          inOrder(extracted.text, [
            "Jordan Avery",
            "Operations specialist focused on clear reporting.",
            "Operations Analyst",
            "Tracked service requests.",
            "Prepared weekly reports.",
            "BA",
          ]);
          assert.deepEqual(extracted.pages[0].size.map(Math.round), [612, 792]);
          const docx = await download(page, "Download DOCX", `B-${width}.docx`);
          const xml = strFromU8(
            unzipSync(new Uint8Array(docx))["word/document.xml"],
          );
          for (const text of [
            "Jordan Avery",
            "Operations Analyst",
            "Tracked service requests.",
            "Prepared weekly reports.",
            "Example University",
            "Planning",
            "SQL",
          ])
            assert(xml.includes(text), text);
          assert.equal(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            true,
          );
        },
      );
      await check(
        label,
        "Landing saved list and start new; student order and optional skips",
        async () => {
          await page.goto(base + "/builder/");
          await page
            .getByRole("heading", { name: "Continue where you left off" })
            .waitFor();
          await page.getByRole("button", { name: "Start a new one" }).click();
          await step(1);
          await page
            .getByRole("button", { name: "Student", exact: true })
            .click();
          await next();
          await step(2);
          for (let n = 2; n <= 8; n++) {
            await page
              .getByRole("button", { name: "Skip this step", exact: true })
              .click();
            await step(n + 1);
          }
          await page.getByRole("button", { name: "Open full builder" }).click();
          await waitPreview(page, []);
          const saved = await page.evaluate(() =>
            JSON.parse(
              localStorage.getItem(
                "atshack.builder." + location.hash.split("/").at(-1),
              ),
            ),
          );
          assert(
            saved.data.metadata.layout.pages[0].main.indexOf("education") <
              saved.data.metadata.layout.pages[0].main.indexOf("experience"),
          );
          assert.equal(saved.data.sections.experience.items.length, 0);
        },
      );
    } catch (error) {
      console.error((await page.locator("body").innerText()).slice(-1800));
      await page.screenshot({ path: path.join(out, `B-${width}-FAIL.png`) });
      throw error;
    } finally {
      await context.close();
    }
  }
}
