import assert from "node:assert/strict";
import path from "node:path";

/** Every account request is fulfilled locally. This never contacts a real account or Supabase host. */
export async function accountChecks({
  browser,
  base,
  out,
  check,
  monitorContext,
  waitPreview,
}) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const requests = [];
  const rows = new Map();
  const user = "11111111-1111-4111-8111-111111111111";
  let failWrites = false;
  const errors = [],
    external = [];
  context.on("request", (req) => {
    const url = new URL(req.url());
    if (
      /^https?:$/.test(url.protocol) &&
      !["127.0.0.1", "localhost"].includes(url.hostname)
    )
      external.push(req.url());
  });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return /^https?:$/.test(url.protocol) &&
      !["127.0.0.1", "localhost"].includes(url.hostname)
      ? route.abort()
      : route.continue();
  });
  context.on("page", (page) => {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        !(
          failWrites &&
          message.text().includes("503") &&
          message.location().url.startsWith(base + "/rest/v1/resumes")
        )
      )
        errors.push(message.text() + " " + (message.location()?.url ?? ""));
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  try {
    // Create a genuine local builder document while still a guest.
    await page.goto(base + "/builder/#/r/22222222-2222-4222-8222-222222222222");
    await page.getByLabel("Full name", { exact: true }).fill("Account Fixture");
    await page
      .getByLabel("Email", { exact: true })
      .fill("fixture@example.test");
    await page.waitForFunction(
      () =>
        JSON.parse(
          localStorage.getItem(
            "atshack.builder.22222222-2222-4222-8222-222222222222",
          ),
        ).data.basics.name === "Account Fixture",
    );
    const fixture = await page.evaluate(() =>
      JSON.parse(
        localStorage.getItem(
          "atshack.builder.22222222-2222-4222-8222-222222222222",
        ),
      ),
    );
    rows.set("33333333-3333-4333-8333-333333333333", {
      id: "33333333-3333-4333-8333-333333333333",
      user_id: user,
      title: "Tailored resume",
      builder_json: null,
      created_at: "2026-12-01T00:00:00Z",
    });
    const restored = structuredClone(fixture.data);
    restored.basics.name = "Restored Account Resume";
    rows.set("44444444-4444-4444-8444-444444444444", {
      id: "44444444-4444-4444-8444-444444444444",
      user_id: user,
      title: "Restored Account Resume",
      builder_json: { data: restored },
      created_at: "2026-12-02T00:00:00Z",
    });
    await context.route("**/auth-config.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.SUPABASE_URL=${JSON.stringify(base)};window.SUPABASE_PUBLISHABLE_KEY='local-test-placeholder';`,
      }),
    );
    const matches = (url, row) => {
      const id = url.searchParams.get("id"),
        at = url.searchParams.get("builder_json->>savedAt"),
        saved = row.builder_json?.savedAt ?? null;
      return (!id || id === "eq." + row.id) && (!at || (at === "is.null" ? saved === null : at === "eq." + saved));
    };
    await context.route("**/rest/v1/resumes**", async (route) => {
      const req = route.request(),
        url = new URL(req.url()),
        method = req.method();
      requests.push({ method, query: url.search, body: req.postDataJSON() });
      if (method !== "POST")
        assert.equal(url.searchParams.get("user_id"), "eq." + user);
      if (method === "GET")
        return route.fulfill({
          json: [...rows.values()].filter((row) => row.user_id === user && matches(url, row)),
        });
      const payload = req.postDataJSON();
      if (failWrites)
        return route.fulfill({
          status: 503,
          json: { message: "simulated offline" },
        });
      if (method === "POST") {
        assert.equal(payload.user_id, user);
        if (rows.has(payload.id))
          return route.fulfill({
            status: 409,
            json: { code: "23505", message: "duplicate test insert" },
          });
        const row = { ...payload, created_at: "2026-12-11T00:00:00Z" };
        rows.set(row.id, row);
        return route.fulfill({ status: 201, json: [{ id: row.id }] });
      }
      assert.equal(method, "PATCH");
      const hit = [...rows.values()].find((row) => row.user_id === user && matches(url, row));
      if (hit) Object.assign(hit, payload);
      return route.fulfill({ json: hit ? [{ id: hit.id }] : [] });
    });
    await page.evaluate((user) => {
      localStorage.setItem(
        "sb-127-auth-token",
        JSON.stringify({
          access_token: "test-token",
          refresh_token: "test-refresh",
          token_type: "bearer",
          expires_at: Math.floor(Date.now() / 1000) + 86400,
          expires_in: 86400,
          user: {
            id: user,
            aud: "authenticated",
            role: "authenticated",
            email: "fixture@example.test",
          },
        }),
      );
    }, user);
    await check(
      "Account mock",
      "Adopts once, sets title/text, filters ownership; no live service",
      async () => {
        await page.reload();
        await page.waitForFunction(
          () =>
            document.querySelector("[data-testid=save-status]")?.textContent ===
            "Saved to your account",
          {},
          { timeout: 20000 },
        );
        const saved = await page.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              "atshack.builder.22222222-2222-4222-8222-222222222222",
            ),
          ),
        );
        assert(saved.remoteId);
        assert.equal(saved.remoteUserId, user);
        assert.equal(saved.syncPending, false);
        assert.equal(requests.filter((r) => r.method === "POST").length, 1);
        const row = rows.get(saved.remoteId);
        assert.equal(row.title, "Account Fixture");
        assert(row.tailored_resume_text.startsWith("Account Fixture\n"));
        assert.equal(
          row.builder_json.data.basics.email,
          "fixture@example.test",
        );
        await page.reload();
        await page
          .getByLabel("Full name", { exact: true })
          .fill("Updated Account Fixture");
        await page.waitForFunction(
          () =>
            document.querySelector("[data-testid=save-status]")?.textContent ===
            "Saved to your account",
          {},
          { timeout: 20000 },
        );
        assert.equal(requests.filter((r) => r.method === "POST").length, 1);
        assert.equal(rows.get(saved.remoteId).title, "Updated Account Fixture");
      },
    );
    await check(
      "Account mock",
      "Restores builder JSON and offers legacy editor link",
      async () => {
        await page.goto(base + "/builder/");
        const legacy = page.getByRole("link", {
          name: "Tailored resume, open in the editor",
          exact: true,
        });
        await legacy.waitFor();
        assert.equal(
          await legacy.getAttribute("href"),
          "/dashboard/edit/?id=33333333-3333-4333-8333-333333333333",
        );
        await page
          .getByRole("link", { name: "Restored Account Resume", exact: true })
          .click();
        await waitPreview(page, ["Restored Account Resume"]);
        await page.screenshot({ path: path.join(out, "B-account-mock.png") });
      },
    );
    await check(
      "Account mock",
      "Failed account save survives reload and retries without duplicate",
      async () => {
        failWrites = true;
        await page
          .getByLabel("Full name", { exact: true })
          .fill("Offline Edit Preserved");
        await page.waitForFunction(
          () =>
            document
              .querySelector("[data-testid=save-status]")
              ?.textContent.includes("not in your account yet"),
          {},
          { timeout: 20000 },
        );
        failWrites = false;
        await page.reload();
        await page.getByLabel("Full name", { exact: true }).waitFor();
        assert.equal(
          await page.getByLabel("Full name", { exact: true }).inputValue(),
          "Offline Edit Preserved",
        );
        await page.waitForFunction(
          () =>
            document.querySelector("[data-testid=save-status]")?.textContent ===
            "Saved to your account",
          {},
          { timeout: 20000 },
        );
        assert.equal(
          rows.get("44444444-4444-4444-8444-444444444444").title,
          "Offline Edit Preserved",
        );
        assert.equal(requests.filter((r) => r.method === "POST").length, 1);
      },
    );
    const savedToAccount = () =>
      page.waitForFunction(
        () => document.querySelector("[data-testid=save-status]")?.textContent === "Saved to your account",
        {},
        { timeout: 20000 },
      );
    await check("Account mock", "A newer copy from another device is never overwritten: a choice is shown", async () => {
      const id = "44444444-4444-4444-8444-444444444444", there = rows.get(id);
      there.builder_json = { ...there.builder_json, savedAt: "2099-01-01T00:00:00.000Z" };
      const kept = JSON.stringify(there);
      await page.getByLabel("Full name", { exact: true }).fill("Edited On This Computer");
      await page.getByRole("button", { name: "Use the one from my account" }).waitFor();
      assert.equal(JSON.stringify(rows.get(id)), kept);
      await page.screenshot({ path: path.join(out, "B-account-choice.png") });
      await page.getByRole("button", { name: "Keep this one" }).click();
      await savedToAccount();
      assert.equal(rows.get(id).title, "Edited On This Computer");
      assert.equal(await page.getByRole("button", { name: "Keep this one" }).count(), 0);
    });
    await check("Account mock", "A resume deleted from the account is saved as new, once", async () => {
      const before = requests.filter((r) => r.method === "POST").length;
      rows.delete("44444444-4444-4444-8444-444444444444");
      await page.getByLabel("Full name", { exact: true }).fill("Saved Again As New");
      await page.waitForFunction(() => /^Sav(ing|ed)/.test(document.querySelector("[data-testid=save-status]")?.textContent || ""));
      await page.waitForTimeout(4000);
      await savedToAccount();
      assert.equal([...rows.values()].filter((r) => r.title === "Saved Again As New").length, 1);
      await page.getByLabel("Full name", { exact: true }).fill("Saved Again Twice");
      await page.waitForTimeout(4000);
      await savedToAccount();
      assert.equal([...rows.values()].filter((r) => r.title === "Saved Again Twice").length, 1);
      assert.equal(requests.filter((r) => r.method === "POST").length, before + 1);
      assert.deepEqual(external.filter((u) => !/googletagmanager|jsdelivr|google-analytics|clarity\.ms|^n8n\.stromation/.test(new URL(u).hostname)), []);
      assert.deepEqual(errors.filter((e) => !/ERR_FAILED|ERR_BLOCKED/.test(e)), []);
    });
  } finally {
    await context.close();
  }
}
