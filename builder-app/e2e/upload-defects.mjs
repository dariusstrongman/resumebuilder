import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";

const { parseResumeText } = await import("../src/import/fallback-parser.ts");
const { IMPORT_ENDPOINT } = await import("../src/import/config.ts");
const out = new URL("./out/", import.meta.url);
const fixtures = new URL("../test/fixtures/okafor/", import.meta.url);
const uploads = [
  {
    filename: "okafor-gemini.pdf",
    bulletCount: 5,
    wrapIndex: 3,
    split: [
      "Developed and maintained the shipment tracking API in Python and Django, raising automated unit",
      "and integration test coverage to 82%.",
    ],
  },
  {
    filename: "okafor-cleanup.docx",
    bulletCount: 6,
    wrapIndex: 0,
    split: [
      "Built a webhook system delivering shipment events to customers,",
      "handling ~40k events/day with Celery + RabbitMQ.",
    ],
  },
];
const cases = [
  { name: "server", failures: 0, calls: 1 },
  { name: "retry", failures: 2, calls: 3 },
  { name: "device", failures: 3, calls: 3 },
];

let failed = false;
async function check(label, fn) {
  try {
    const result = await fn();
    console.log("PASS " + label);
    return result ?? true;
  } catch (error) {
    failed = true;
    console.error("FAIL " + label + " — " + error.message.replace(/\s+/g, " "));
    return false;
  }
}

async function savedResume(page) {
  return page.evaluate(() =>
    JSON.parse(localStorage.getItem("atshack.builder." + location.hash.split("/").at(-1))),
  );
}

async function checkPageChoice(toolbar, label) {
  const one = toolbar.getByRole("button", { name: "1 page", exact: true });
  const two = toolbar.getByRole("button", { name: "2 pages", exact: true });
  const visible = await check(label + " page buttons are visible inside the toolbar and viewport", async () => {
    await toolbar.waitFor();
    assert(await toolbar.evaluate((node) => node.scrollWidth <= node.clientWidth + 1));
    for (const button of [one, two]) {
      assert(await button.isVisible());
      assert(await button.isEnabled());
      assert(await button.evaluate((node) => {
        const rect = node.getBoundingClientRect();
        const header = node.closest(".preview-toolbar").getBoundingClientRect();
        return rect.left >= Math.max(0, header.left) &&
          rect.right <= Math.min(innerWidth, header.right) &&
          rect.top >= Math.max(0, header.top) &&
          rect.bottom <= Math.min(innerHeight, header.bottom);
      }));
    }
  });
  if (visible) await check(label + " both page buttons are clickable and two pages stays pressed", async () => {
    await one.click();
    assert.equal(await one.getAttribute("aria-pressed"), "true");
    await two.click();
    assert.equal(await one.getAttribute("aria-pressed"), "false");
    assert.equal(await two.getAttribute("aria-pressed"), "true");
  });
}

await mkdir(out, { recursive: true });
const server = await serveBuilder();
let browser;
try {
  browser = await launchBrowser();
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    for (const { filename, bulletCount, wrapIndex, split } of uploads) {
      const wholeBullet = split.join(" ");
      for (const scenario of cases) {
        const label = `${width}-${filename.slice(0, filename.lastIndexOf("."))}-${scenario.name}`;
        const context = await browser.newContext({ viewport: { width, height } });
        try {
          const page = await context.newPage();
          page.setDefaultTimeout(25_000);
          await context.route("**/*", (route) =>
            new URL(route.request().url()).origin === server.base ? route.continue() : route.abort(),
          );
          let calls = 0;
          let firstJobBullets;
          await page.route(IMPORT_ENDPOINT, async (route) => {
            const headers = {
              "Access-Control-Allow-Origin": "*",
              "Access-Control-Allow-Methods": "POST, OPTIONS",
              "Access-Control-Allow-Headers": "Content-Type",
            };
            if (route.request().method() === "OPTIONS")
              return route.fulfill({ status: 204, headers });
            calls++;
            const { text } = route.request().postDataJSON();
            const parsed = parseResumeText(text);
            const bullets = parsed.experience[0]?.bullets ?? [];
            firstJobBullets ??= [...bullets];
            if (calls <= scenario.failures)
              return route.fulfill({ status: 503, headers, json: { error: "busy" } });
            // Exercise reconciliation with the same split a server sort can return.
            const splitIndex = bullets.indexOf(wholeBullet);
            if (splitIndex >= 0) bullets.splice(splitIndex, 1, ...split);
            return route.fulfill({ headers, json: { ok: true, parsed } });
          });

          const uploaded = await check(
            label + " file upload opens the full editor",
            async () => {
              await page.goto(server.base + "/builder/#/import");
              await page
                .getByLabel("Choose resume file", { exact: true })
                .setInputFiles(fileURLToPath(new URL(filename, fixtures)));
              await page
                .getByRole("button", { name: "Read my resume", exact: true })
                .click();
              await page.waitForURL(/#\/r\/[A-Za-z0-9-]+$/);
              await page.getByLabel("Resume name", { exact: true }).waitFor();
            },
          );
          if (!uploaded) continue;
          await check(label + " expected number of server calls and saved sort path", async () => {
            assert.equal(calls, scenario.calls);
            assert.equal((await savedResume(page)).journey.sortedOnDevice, scenario.name === "device");
          });
          await check(
            label + " inferred career stage sets the editor section order",
            async () => {
              const { data, journey } = await savedResume(page);
              assert.equal(journey.experience, "Experienced professional");
              assert.deepEqual(
                data.metadata.layout.pages[0].main.slice(0, 3),
                ["summary", "experience", "education"],
              );
            },
          );
          await check(label + " fallback note only when the server read failed (12-21 ONE_READ)", async () => {
            const said = /did not answer in time, so we sorted your resume in\s+your browser/i.test(await page.locator("body").innerText());
            assert.equal(said, scenario.name === "device");
            assert.equal((await savedResume(page)).journey.readFellBack === true, scenario.name === "device");
          });
          await check(label + " job one stores the full bullets in order", async () => {
            const job = (await savedResume(page)).data.sections.experience.items[0];
            assert.equal(job.position, "Software Engineer II");
            const bullets = await page.evaluate((html) =>
              Array.from(new DOMParser().parseFromString(html, "text/html").querySelectorAll("li"),
                (item) => item.textContent.trim()), job.description);
            assert.equal(bullets.length, bulletCount);
            assert.equal(bullets[wrapIndex], wholeBullet);
            assert.deepEqual(bullets, firstJobBullets);
          });
          await check(label + " site bar action has a transparent background", async () => {
            const cta = page.locator(".nav2__cta");
            assert(await cta.isVisible());
            assert.equal(await cta.evaluate((node) => getComputedStyle(node).backgroundColor), "rgba(0, 0, 0, 0)");
          });

          const stepTwo = await check(
            label + " reaches the contact step",
            async () => {
              const resumeId = new URL(page.url()).hash.split("/").at(-1);
              if (width === 390)
                await page
                  .getByRole("tab", { name: "Write", exact: true })
                  .click();
              await page
                .getByRole("link", {
                  name: "Walk me through it step by step",
                  exact: true,
                })
                .click();
              await page.waitForURL(
                (url) => url.hash === `#/start/${resumeId}`,
              );
              await page
                .getByRole("heading", { name: "Where are you in your career?" })
                .waitFor();
              const career = page.getByRole("button", {
                name: "Experienced professional",
                exact: true,
              });
              assert.equal(await career.getAttribute("aria-pressed"), "true");
              assert(
                await page
                  .getByText(
                    "Picked from the dates on your resume. Change it if it is wrong.",
                  )
                  .isVisible(),
              );
              const next = page.getByRole("button", {
                name: "Next",
                exact: true,
              });
              assert(await next.isEnabled());
              await next.click();
              await page
                .getByRole("heading", { name: "Choose your resume's look" })
                .waitFor();
              await next.click();
              await page
                .getByRole("heading", { name: "How can employers reach you?" })
                .waitFor();
              if (width === 390)
                await page
                  .getByRole("button", { name: "Preview", exact: true })
                  .click();
            },
          );
          if (!stepTwo) continue;
          const preview = page.locator(width === 390 ? ".preview-sheet" : ".journey-live");
          await checkPageChoice(preview.locator(".preview-toolbar"), label);
          await check(label + " saves the contact-step screenshot", async () => {
            await preview.getByTestId("preview-text").filter({ hasText: "Software Engineer II" })
              .first().waitFor({ state: "attached", timeout: 45_000 });
            await page.screenshot({ path: fileURLToPath(new URL(`upload-defects-${label}.png`, out)) });
          });
        } finally {
          await context.close();
        }
      }
    }
  }
} catch (error) {
  failed = true;
  console.error("FAIL browser setup or execution — " + error.message.replace(/\s+/g, " "));
} finally {
  await browser?.close();
  await server.close();
}
if (failed) process.exitCode = 1;
