// "Build my resume" starts a new resume with the ATSHack look; saved drafts stay as they are and are offered by name (Darius 12-29:
// a draft with Executive came back as if Executive were our default). Guest and signed in, 390 and 1440.
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";

const server = await serveBuilder(),
  browser = await launchBrowser();
let bad = 0;
const user = "11111111-1111-4111-8111-111111111111";
for (const width of [1440, 390])
  for (const signedIn of [false, true]) {
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } }),
      rows = new Map();
    const say = (step, ok, note = "") => (ok || bad++, console.log(JSON.stringify({ step: `${step} (${signedIn ? "signed in" : "guest"}) @${width}`, ok: Boolean(ok), note })));
    await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    if (signedIn) {
      await context.route("**/auth-config.js", (r) => r.fulfill({ contentType: "text/javascript", body: `window.SUPABASE_URL=${JSON.stringify(server.base)};window.SUPABASE_PUBLISHABLE_KEY='local-test-placeholder';` }));
      await context.route("**/rest/v1/resumes**", (r) => {
        const method = r.request().method(), url = new URL(r.request().url()), body = r.request().postDataJSON();
        if (method === "GET") return r.fulfill({ json: [...rows.values()].filter((row) => !url.searchParams.get("id") || url.searchParams.get("id") === "eq." + row.id) });
        if (method === "POST") return rows.set(body.id, { ...body, created_at: new Date().toISOString() }), r.fulfill({ status: 201, json: [{ id: body.id }] });
        const row = rows.get((url.searchParams.get("id") || "").slice(3));
        return row ? (Object.assign(row, body), r.fulfill({ json: [{ id: row.id }] })) : r.fulfill({ json: [] });
      });
      await context.addInitScript((id) => localStorage.setItem("sb-127-auth-token", JSON.stringify({ access_token: "test-token", refresh_token: "r", token_type: "bearer", expires_at: Math.floor(Date.now() / 1000) + 86400, expires_in: 86400, user: { id, aud: "authenticated", role: "authenticated", email: "fixture@example.test" } })), user);
    }
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const drafts = () => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith("atshack.builder.")).map((k) => [k.slice(16), JSON.parse(localStorage.getItem(k))]))),
      words = (d) => JSON.stringify([d?.data, d?.journey]),
      home = async () => (await page.goto("about:blank"), await page.goto(server.base + "/builder/"), await page.waitForFunction(() => document.documentElement.hasAttribute("data-app-ready") || document.querySelector(".landing-main")), page.waitForTimeout(500)),
      big = () => page.locator(".landing-hero .landing-actions a.primary").click(),
      step = (n) => page.getByText(`Step ${n} of`).first().waitFor();
    try {
      // the draft from the report: Executive picked on the first page, then left
      await home();
      await page.getByRole("button", { name: "Build with Executive" }).click();
      await page.waitForURL(/#\/start\/./);
      await step(1);
      await page.waitForTimeout(400);
      // 01-01: nothing is saved before something is written, a look alone is not. A reload still has it.
      say("a look alone saves nothing, here or in the account", Object.keys(await drafts()).length === 0 && rows.size === 0 && !/Saved/.test(await page.locator("body").innerText()), String(rows.size));
      await page.getByRole("button", { name: "Experienced professional", exact: true }).click();
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.locator(".template-card").first().waitFor();
      await page.reload();
      await page.locator(".template-card").first().waitFor();
      say("after a reload the look is still picked", (await page.locator('.template-card[data-selected="true"] h2').innerText()) === "Executive");
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.getByLabel("Email", { exact: true }).fill("first@example.test");
      await page.waitForTimeout(500);
      say("the first words save it", Object.keys(await drafts()).length === 1);
      const first = Object.keys(await drafts())[0],
        before = words((await drafts())[first]);
      await home();
      const line = page.locator(".continue-now a");
      say("the saved resume is offered by name and date", (await line.count()) === 1 && /^Continue:\s+Untitled resume 1\s*, edited \w{3} \d{1,2}$/.test((await line.innerText()).replace(/\n/g, " ").trim()), (await line.count()) ? await line.innerText() : "no line");
      await big();
      await step(1);
      await page.waitForTimeout(400);
      let now = await drafts();
      say("the big button starts a new resume and saves nothing yet", !page.url().includes(first) && Object.keys(now).length === 1);
      say("the old draft is not touched", words(now[first]) === before);
      await home();
      await big();
      await step(1);
      await page.waitForTimeout(400);
      say("opening it again piles up nothing", Object.keys(await drafts()).length === 1, String(Object.keys(await drafts()).length));
      const fresh = page.url().split("/").at(-1);
      // the second draft gets a name, then both are there and each opens itself
      await page.getByRole("button", { name: "Experienced professional", exact: true }).click();
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.locator(".template-card").first().waitFor();
      const badge = await page.locator(".template-card:has(.recommended) h2").allInnerTexts();
      say("the new resume has ATSHack selected, and only ATSHack is recommended", (await page.locator('.template-card[data-selected="true"] h2').innerText()) === "ATSHack" && badge.join() === "ATSHack", badge.join());
      await page.reload();
      say("a reload comes back to the same new resume", (await page.locator(".template-card").first().waitFor(), page.url().endsWith(fresh)));
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.getByLabel("Full name", { exact: true }).fill("Avery Sample With A Rather Long Family Name Indeed");
      await page.waitForTimeout(500);
      await home();
      say("with two drafts the newest is offered beside the button", (await line.innerText()).includes("Avery Sample"), await line.innerText());
      const box = await line.boundingBox();
      say("the line fits the page", box.x >= 0 && box.x + box.width <= width && (await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)));
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/continue-${signedIn ? "in" : "guest"}-${width}.png` });
      say("both drafts are in the list", (await page.locator(".continue-row").count()) === 2);
      await line.click();
      await page.waitForURL(new RegExp(fresh));
      await home();
      await page.locator(`.continue-row[href$="${first}"]`).click();
      await page.getByLabel("Email", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Back", exact: true }).click();
      await page.locator(".template-card").first().waitFor();
      say("the Executive draft opens with Executive, and only ATSHack is recommended", (await page.locator('.template-card[data-selected="true"] h2').innerText()) === "Executive" && (await page.locator(".template-card:has(.recommended) h2").allInnerTexts()).join() === "ATSHack");
    } catch (error) {
      say("ran to the end", false, String(error).split("\n")[0].slice(0, 200));
    }
    await context.close();
  }
await browser.close();
await server.close?.();
console.log(bad ? `CONTINUE CHECK FAIL ${bad}` : "CONTINUE CHECK PASS");
process.exit(bad ? 1 : 0);
