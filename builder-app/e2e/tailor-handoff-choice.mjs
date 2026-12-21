import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";

const OUT = process.env.OUT || "out";
const WIDTHS = (process.env.WIDTHS || "1440,390").split(",").map(Number);
const draftKey = "atshack:tailor:workspace-draft";
const oldResume = "Morgan Existing\nEXPERIENCE\nCoordinated a regional volunteer program and trained new staff on donor intake and scheduling.";
const builderResume = "Casey Builder\nEXPERIENCE\nLed reporting for a five-person operations team and documented weekly inventory procedures.";
const unsavedEdit = `${builderResume}\nDraft edit about managing the handover.`;
const job = "We are hiring a program coordinator to oversee scheduling, reporting, and volunteer onboarding.";

const draft = (overrides = {}) => ({
  text: oldResume, displayText: oldResume, fileName: "", editing: false,
  editorText: oldResume, recoveringAsPaste: false, job, email: "morgan@example.test",
  mode: "tailor", cover: false, pages: "2", promo: "", promoOpen: false,
  ...overrides,
});

async function seedHandoff(page, resumeText, fileName) {
  await page.evaluate(({ resumeText, fileName }) => new Promise((resolve, reject) => {
    const request = indexedDB.open("atshack-handoff", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("h");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("h", "readwrite");
      const resume = fileName ? { file: new File(["Test file"], fileName) } : { resumeText };
      tx.objectStore("h").put({ source: "builder", mode: "tailor", ...resume, at: Date.now() }, "latest");
      tx.oncomplete = () => { db.close(); resolve(); };
      tx.onerror = () => { db.close(); reject(tx.error); };
    };
  }), { resumeText, fileName });
}

const storedDraft = (page) => page.evaluate((key) => sessionStorage.getItem(key), draftKey);
const paper = (page) => page.locator("[data-resume-paper]");
const dialog = (page) => page.getByRole("dialog", { name: "Use your Builder resume?" });
const keep = (page) => dialog(page).getByRole("button", { name: "Keep what's here" });
const useBuilder = (page) => dialog(page).getByRole("button", { name: "Use my Builder resume" });

async function showsResume(page, resume) {
  const lines = resume.split("\n");
  await paper(page).filter({ hasText: lines[0] }).waitFor({ state: "visible" });
  const rendered = await paper(page).textContent();
  for (const line of lines) assert.ok(rendered.includes(line), `Missing resume line: ${line}`);
}

async function assertTailorMode(page) {
  assert.ok(await page.locator('[name="resumeMode"][value="tailor"]').isChecked());
  assert.ok(await page.locator("#go-job").isEnabled());
  assert.ok(await page.locator("#go-job").isVisible());
  const label = page.locator('[data-main-action] [data-lab="tailor"]');
  assert.ok(await label.isVisible());
  assert.equal(await label.innerText(), "Tailor my resume");
  assert.equal(await page.locator("#btnPrice").innerText(), "$1.00");
}

async function layout(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const values = { height: document.documentElement.scrollHeight };
    for (const selector of ["#go-job", "[data-main-action]", ".resume-pane"]) {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      Object.assign(values, { [`${selector} x`]: x, [`${selector} y`]: y, [`${selector} width`]: width, [`${selector} height`]: height });
    }
    return values;
  });
}

await mkdir(OUT, { recursive: true });
process.env.CAPTURE_PORT ||= "8124";
const server = await serveBuilder();
const tailorURL = `${server.base}/tailor/`;
let browser;
let failed = false;

async function run(width, step, check) {
  const context = await browser.newContext({
    viewport: { width, height: width <= 600 ? 844 : 900 },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  const blockedHosts = {};
  const forbidden = [];
  const nativeDialogs = [];
  await context.route("**/*", (route) => {
    const request = route.request();
    const { hostname, pathname } = new URL(request.url());
    const external = hostname !== "127.0.0.1";
    const payment = /^n8n\./i.test(hostname) || /\/(?:webhook(?:-test)?|pay|checkout)(?:\/|$)/i.test(pathname);
    const post = request.method() === "POST";
    if (external) blockedHosts[hostname] = (blockedHosts[hostname] || 0) + 1;
    if (payment || post) forbidden.push(`${request.method()} ${hostname}${pathname}`);
    if (external || payment || post) return route.abort();
    return route.continue();
  });
  let error;
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("dialog", (modal) => {
      nativeDialogs.push(modal.type());
      void modal.dismiss();
    });
    await page.goto(`${server.base}/robots.txt`);
    await page.evaluate(() => {
      // Use the site's fresh-health cache to avoid its startup webhook ping.
      localStorage.setItem("atshack:health:ts", String(Date.now()));
    });
    const setDraft = (saved) => page.evaluate(({ key, saved }) => {
      sessionStorage.setItem(key, JSON.stringify(saved));
    }, { key: draftKey, saved });
    await check(page, setDraft);
  } catch (cause) {
    error = cause;
  } finally {
    await context.close();
  }
  const ok = !error && !forbidden.length && !nativeDialogs.length;
  failed ||= !ok;
  console.log(JSON.stringify({ step, width, ok, blockedHosts, forbidden, nativeDialogs, error: error?.message }));
}

try {
  browser = await launchBrowser();
  for (const width of WIDTHS) {
    await run(width, "empty workspace applies handoff directly", async (page) => {
      await seedHandoff(page, builderResume);
      await page.goto(tailorURL);
      await showsResume(page, builderResume);
      assert.equal(await dialog(page).count(), 0);
      await assertTailorMode(page);
    });

    await run(width, "Keep preserves the draft and opening the choice preserves layout", async (page, setDraft) => {
      const saved = draft();
      await setDraft(saved);
      await page.goto(tailorURL);
      await showsResume(page, oldResume);
      const before = await layout(page);

      await seedHandoff(page, builderResume);
      await page.reload();
      await dialog(page).waitFor();
      assert.ok(await keep(page).evaluate((button) => button === document.activeElement));
      assert.equal(await storedDraft(page), JSON.stringify(saved));
      await showsResume(page, oldResume);
      assert.equal(await page.locator("#go-job").inputValue(), job);
      const during = await layout(page);
      for (const [key, value] of Object.entries(before)) {
        assert.ok(Math.abs(value - during[key]) <= 1, `${key} moved from ${value} to ${during[key]}`);
      }
      for (const button of [keep(page), useBuilder(page)]) {
        const box = await button.boundingBox();
        assert.ok(box.width >= 44 && box.height >= 44);
      }
      await page.screenshot({ path: join(OUT, `choice-${width}.png`) });

      await keep(page).click();
      await dialog(page).waitFor({ state: "detached" });
      await showsResume(page, oldResume);
      assert.equal(await storedDraft(page), JSON.stringify(saved));
      await page.waitForFunction(() => document.activeElement.matches("[data-edit-text]"));
      await page.reload();
      await showsResume(page, oldResume);
      assert.equal(await dialog(page).count(), 0);
    });

    await run(width, "Use replaces the resume and saves it", async (page, setDraft) => {
      await setDraft(draft());
      await seedHandoff(page, builderResume);
      await page.goto(tailorURL);
      await useBuilder(page).click();
      await showsResume(page, builderResume);
      assert.deepEqual(JSON.parse(await storedDraft(page)), draft({
        text: builderResume, displayText: builderResume, editorText: builderResume,
      }));
    });

    await run(width, "accepting a handoff switches Clean up to Tailor", async (page, setDraft) => {
      await setDraft(draft({ mode: "cleanup" }));
      await seedHandoff(page, builderResume);
      await page.goto(tailorURL);
      await dialog(page).waitFor();
      assert.ok(await page.locator('[name="resumeMode"][value="cleanup"]').isChecked());
      assert.ok(await page.locator("#go-job").isDisabled());
      await useBuilder(page).click();
      await showsResume(page, builderResume);
      await assertTailorMode(page);
      assert.equal(JSON.parse(await storedDraft(page)).mode, "tailor");
      assert.equal(await page.locator("#go-job").inputValue(), job);
    });

    await run(width, "Keep preserves an unsaved edit", async (page, setDraft) => {
      const saved = draft({ text: builderResume, displayText: builderResume, editing: true, editorText: unsavedEdit });
      await setDraft(saved);
      await seedHandoff(page, builderResume);
      await page.goto(tailorURL);
      await dialog(page).waitFor();
      assert.equal(await page.locator("#go-cv").inputValue(), unsavedEdit);
      await keep(page).click();
      await dialog(page).waitFor({ state: "detached" });
      assert.ok(await page.locator("#go-cv").isVisible());
      assert.equal(await page.locator("#go-cv").inputValue(), unsavedEdit);
      assert.equal(await storedDraft(page), JSON.stringify(saved));
    });

    await run(width, "oversized handoff shows an error and preserves the workspace", async (page, setDraft) => {
      const saved = draft({ mode: "cleanup" });
      await setDraft(saved);
      await seedHandoff(page, "x".repeat(50_001));
      await page.goto(tailorURL);
      const alert = page.locator('[data-tailor-error] [role="alert"]');
      await alert.waitFor();
      assert.match(await alert.innerText(), /over 50,000 characters/);
      assert.equal(await dialog(page).count(), 0);
      await showsResume(page, oldResume);
      assert.equal(await storedDraft(page), JSON.stringify(saved));
      assert.ok(await page.locator('[name="resumeMode"][value="cleanup"]').isChecked());
      assert.equal(await page.locator("#go-cv").inputValue(), oldResume);
      assert.equal(await page.locator("#go-job").inputValue(), job);
    });

    await run(width, "Escape keeps the resume and Clean up mode", async (page, setDraft) => {
      const saved = draft({ mode: "cleanup" });
      await setDraft(saved);
      await seedHandoff(page, builderResume);
      await page.goto(tailorURL);
      await dialog(page).waitFor();
      await page.keyboard.press("Escape");
      await dialog(page).waitFor({ state: "detached" });
      await showsResume(page, oldResume);
      assert.equal(await storedDraft(page), JSON.stringify(saved));
      assert.ok(await page.locator('[name="resumeMode"][value="cleanup"]').isChecked());
      assert.ok(await page.locator("#go-job").isDisabled());
    });

    await run(width, "matching text with different whitespace applies directly", async (page, setDraft) => {
      await setDraft(draft({ mode: "cleanup" }));
      const spaced = oldResume.replaceAll(" ", "  ").replaceAll("\n", "\n\n");
      await seedHandoff(page, `  ${spaced}  `);
      await page.goto(tailorURL);
      await page.waitForFunction(() => document.querySelector('#go-job').disabled === false);
      assert.equal(await dialog(page).count(), 0);
      await assertTailorMode(page);
      assert.equal(JSON.parse(await storedDraft(page)).text, spaced);
    });

    await run(width, "file-only handoff waits for approval before file validation", async (page, setDraft) => {
      const saved = draft({ mode: "cleanup" });
      const alert = page.locator('[data-tailor-error] [role="alert"]');
      await setDraft(saved);
      await seedHandoff(page, undefined, "resume.txt");
      await page.goto(tailorURL);
      await dialog(page).waitFor();
      assert.ok(await alert.isHidden());
      await keep(page).click();
      await dialog(page).waitFor({ state: "detached" });
      assert.ok(await page.locator("#go-job").isDisabled());
      assert.equal(await storedDraft(page), JSON.stringify(saved));

      await seedHandoff(page, undefined, "resume.txt");
      await page.reload();
      await useBuilder(page).click();
      await alert.waitFor();
      assert.equal(await alert.innerText(), "Choose a PDF or Word file for your resume.");
      await assertTailorMode(page);
      await showsResume(page, oldResume);
    });
  }
} catch (error) {
  failed = true;
  console.log(JSON.stringify({ step: "setup", ok: false, error: error.message }));
} finally {
  await browser?.close();
  await server.close();
}
console.log(JSON.stringify({ step: "done", ok: !failed }));
process.exitCode = failed ? 1 : 0;
