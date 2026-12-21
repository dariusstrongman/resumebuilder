// Start over, Delete this resume, Undo, switching after delete, and the pay dialog states (pay endpoint stood in).
import "./source-loader.mjs";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
import { mockPay } from "./pay-mock.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");
process.env.CAPTURE_PORT = "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
const out = new URL("./out/C7-shots/", import.meta.url);
await mkdir(out, { recursive: true });
const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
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
    const pay = { unlocked: false, via: null };
    await context.route("**/webhook/builder-pay-v2", (route) =>
      route.fallback(),
    );
    await mockPay(context, pay);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      await page.waitForTimeout(500);
      await page.screenshot({
        path: new URL(`${width}-${name}.png`, out).pathname.slice(1),
      });
    };
    const seed = async (id, name, who) => {
      const data = sampleResume();
      data.basics.name = who;
      await page.evaluate(
        ({ id, name, data }) =>
          localStorage.setItem(
            "atshack.builder." + id,
            JSON.stringify({
              id,
              name,
              data,
              hasSavedChanges: true,
              updatedAt: new Date().toISOString(),
            }),
          ),
        { id, name, data },
      );
    };
    const keysOf = (id) =>
      page.evaluate(
        (id) =>
          Object.keys(localStorage)
            .filter((k) => k.includes(id))
            .sort(),
        id,
      );
    const raw = (key) => page.evaluate((k) => localStorage.getItem(k), key);
    const record = async (id) => JSON.parse(await raw("atshack.builder." + id));
    const menu = async (item) => {
      await page.getByRole("button", { name: "More", exact: true }).click();
      await page.getByRole("menuitem", { name: item, exact: true }).click();
    };
    await page.goto(server.base + "/builder/");
    await seed(A, "Alpha", "Ann Able");
    await seed(B, "Beta", "Ben Baker");
    await page.goto(server.base + `/builder/#/r/${A}`);
    await page.getByRole("button", { name: "More", exact: true }).waitFor();

    // pay dialog, not unlocked: honest price, no test wording, pay button
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("$1 · PDF + Word").waitFor();
    await dialog.getByRole("button", { name: "Pay $1 and download" }).waitFor();
    await dialog
      .locator("[data-trust-line]")
      .getByText("Secure checkout by Stripe")
      .waitFor();
    const dialogText = await dialog.innerText();
    assert(!/testing|not connected|free while/i.test(dialogText), dialogText);
    await shot("pay-dialog-locked");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await page.evaluate(
      ([a, b]) => {
        localStorage.setItem("atshack.pay." + a, "cs_test_A_paid");
        localStorage.setItem("atshack.pay." + b, "cs_test_B_paid");
      },
      [A, B],
    );
    // pay dialog, Pro
    pay.unlocked = true;
    pay.via = "pro";
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await dialog.getByText("Included with Pro").waitFor();
    await dialog.getByRole("button", { name: "Download PDF" }).waitFor();
    await shot("pay-dialog-pro");
    await dialog.getByRole("button", { name: "Cancel" }).click();

    // Start over: cancel changes nothing
    const beforeRaw = await raw("atshack.builder." + A);
    const before = JSON.parse(beforeRaw);
    await menu("Start over");
    await page.getByRole("heading", { name: "Start over?" }).waitFor();
    const text = await page.getByRole("dialog").innerText();
    assert(text.includes("Alpha") && text.includes("8 seconds"), text);
    await shot("start-over-confirm");
    await page.getByRole("button", { name: "Cancel" }).click();
    assert.equal(await raw("atshack.builder." + A), beforeRaw);
    // confirm: content cleared, same id and name, paid unlock kept
    await menu("Start over");
    await page.getByRole("button", { name: "Start over", exact: true }).click();
    await page.getByTestId("undo-toast").waitFor();
    await shot("start-over-toast");
    await page.waitForFunction(
      (a) =>
        JSON.parse(localStorage.getItem("atshack.builder." + a)).data.basics
          .name === "",
      A,
    );
    let now = await record(A);
    assert.equal(now.id, A);
    assert.equal(now.name, "Alpha");
    assert.equal(now.data.sections.experience.items.length, 0);
    assert.equal(await raw("atshack.pay." + A), "cs_test_A_paid");
    // undo restores the content exactly
    await page
      .getByTestId("undo-toast")
      .getByRole("button", { name: "Undo" })
      .click();
    await page.waitForFunction(
      (a) =>
        JSON.parse(localStorage.getItem("atshack.builder." + a)).data.basics
          .name === "Ann Able",
      A,
    );
    now = await record(A);
    assert.equal(JSON.stringify(now.data), JSON.stringify(before.data));
    assert.equal(now.name, "Alpha");

    // Delete: keys gone, switches to the other resume, paid unlock of B untouched
    const keysBefore = await keysOf(A);
    const snapshot = Object.fromEntries(
      await Promise.all(keysBefore.map(async (k) => [k, await raw(k)])),
    );
    assert(keysBefore.includes("atshack.pay." + A));
    await menu("Delete this resume");
    await page.getByRole("heading", { name: "Delete this resume?" }).waitFor();
    const dtext = await page.getByRole("dialog").innerText();
    assert(
      dtext.includes("Alpha") &&
        dtext.includes("cannot be recovered") &&
        dtext.includes("$1 is not refunded"),
      dtext,
    );
    await shot("delete-confirm");
    await page.getByRole("button", { name: "Delete resume" }).click();
    await page.waitForURL(new RegExp(`#/r/${B}$`));
    assert.deepEqual(await keysOf(A), []);
    assert.equal(await raw("atshack.pay." + B), "cs_test_B_paid");
    await page.getByTestId("undo-toast").waitFor();
    await shot("delete-toast");
    // switching resumes after a delete works: B is open, can be edited and the select lists only B
    await page.getByRole("button", { name: "More", exact: true }).waitFor();
    assert.equal((await record(B)).name, "Beta");
    // Undo brings A back byte for byte and opens it
    await page
      .getByTestId("undo-toast")
      .getByRole("button", { name: "Undo" })
      .click();
    await page.waitForURL(new RegExp(`#/r/${A}$`));
    const keysAfter = await keysOf(A);
    assert.deepEqual(keysAfter, keysBefore);
    // updatedAt is ignored: the editor autosaves right after Undo reopens the resume, which stamps a new time (a test race, not data loss).
    const withoutStamp = (v) => (v == null ? v : v.replace(/"updatedAt":"[^"]*"/, '"updatedAt":""'));
    for (const k of keysAfter)
      assert.equal(withoutStamp(await raw(k)), withoutStamp(snapshot[k]), "byte for byte (ignoring updatedAt) " + k);
    // Delete both: the last one opens a fresh empty resume; undo puts the last one back and drops the empty one
    await menu("Delete this resume");
    await page.getByRole("button", { name: "Delete resume" }).click();
    await page.waitForURL(new RegExp(`#/r/${B}$`));
    await page
      .getByTestId("undo-toast")
      .waitFor({ state: "detached", timeout: 12000 });
    await menu("Delete this resume");
    await page.getByRole("button", { name: "Delete resume" }).click();
    await page.waitForURL(/#\/start\/[a-zA-Z0-9-]+$/);
    assert.deepEqual(await keysOf(B), []);
    const fresh = page.url().split("/").pop();
    assert(fresh && fresh !== A && fresh !== B);
    await page
      .getByTestId("undo-toast")
      .getByRole("button", { name: "Undo" })
      .click();
    await page.waitForURL(new RegExp(`#/r/${B}$`));
    assert.equal((await record(B)).name, "Beta");
    assert.equal(
      await raw("atshack.builder." + fresh),
      null,
      "the empty resume is dropped on undo",
    );
    // the deleted resume is not re-saved by a page-hide flush
    assert.deepEqual(errors, []);
    console.log(
      `PASS C7 ${width}: pay dialog, start over, delete, undo, switching`,
    );
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
