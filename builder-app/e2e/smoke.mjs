async function selectDownloadFormat(page, format) {
  const desktop = page.getByLabel("Download format", { exact: true });
  if (await desktop.isVisible()) return desktop.selectOption(format);
  await page.getByRole("button", { name: "More", exact: true }).click();
  await page
    .getByLabel("Mobile download format", { exact: true })
    .selectOption(format);
  await page.keyboard.press("Escape");
}
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
import { journeyChecks } from "./journey.mjs";
import { accountChecks } from "./account.mjs";
import { mockPay } from "./pay-mock.mjs";

const out = fileURLToPath(new URL("./out/", import.meta.url));
await mkdir(out, { recursive: true });
const results = [];
const server = await serveBuilder();
const browser = await launchBrowser();
const allExternal = [];
const allErrors = [];
const monitorContext = async (context) => {
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (
      /^https?:$/.test(url.protocol) &&
      !["127.0.0.1", "localhost"].includes(url.hostname)
    )
      allExternal.push(request.url());
  });
  context.on("page", (page) => {
    page.on("pageerror", (error) => allErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") allErrors.push(message.text());
    });
  });
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return /^https?:$/.test(url.protocol) &&
      !["127.0.0.1", "localhost"].includes(url.hostname)
      ? route.abort()
      : route.continue();
  });
};
const check = async (view, name, work) => {
  try {
    const detail = await work();
    results.push({ view, check: name, result: "PASS", detail: detail ?? "" });
    console.log(`PASS ${view}: ${name}${detail ? " — " + detail : ""}`);
    return detail;
  } catch (error) {
    results.push({ view, check: name, result: "FAIL", detail: error.message });
    throw error;
  }
};
const wait = async (page, fn, arg) =>
  page.waitForFunction(fn, arg, { timeout: 60000 });
const previewText = async (page) =>
  (await page.getByTestId("preview-text").allTextContents()).join(" ");
const waitPreview = async (page, parts) => {
  await wait(
    page,
    (parts) => {
      const text = [...document.querySelectorAll("[data-testid=preview-text]")]
        .map((e) => e.textContent)
        .join(" ");
      return (
        !document.querySelector("[data-testid=artboards][aria-busy=true]") &&
        parts.every((part) => text.toLowerCase().includes(part.toLowerCase()))
      );
    },
    parts,
  );
};
const stored = async (page) =>
  page.evaluate(() =>
    JSON.parse(
      localStorage.getItem(
        "atshack.builder." + location.hash.split("/").at(-1),
      ),
    ),
  );
const clickSection = async (page, name) =>
  page
    .locator(".section-link")
    .filter({ hasText: new RegExp("^" + name) })
    .click();
const mode = async (page, name) => {
  const tab = page.getByRole("tab", { name, exact: true });
  return (
    (await tab.isVisible())
      ? tab
      : page.getByRole("button", { name, exact: true })
  ).click();
};
async function download(page, button, file) {
  const event = page.waitForEvent("download", { timeout: 60000 });
  if (button === "Download PDF" || button === "Download DOCX") {
    await selectDownloadFormat(page, button.endsWith("PDF") ? "PDF" : "DOCX");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page.getByRole("heading", { name: "Download your resume" }).waitFor();
    assert.equal(
      await page.locator("dialog").getAttribute("data-paywall"),
      "pay",
    );
    await page
      .locator('[data-paywall="download"]')
      .click();
  } else if (button === "Export JSON") {
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.getByRole("menuitem", { name: "Save a copy to a file", exact: true }).click();
  } else await page.getByRole("button", { name: button, exact: true }).click();
  const item = await event;
  await item.saveAs(path.join(out, file));
  assert.equal(await item.failure(), null);
  return readFile(path.join(out, file));
}
async function extract(bytes) {
  const task = getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    disableFontFace: true,
    fontExtraProperties: true,
  });
  const doc = await task.promise;
  const pages = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const operators = await page.getOperatorList();
    const items = content.items.filter((item) => "str" in item);
    const fonts = Object.fromEntries(
      [...new Set(items.map((i) => i.fontName))].map((font) => {
        const resolved = page.commonObjs.get(font);
        return [
          font,
          {
            name: resolved.name,
            bold: resolved.bold,
            black: resolved.black,
            weight: resolved.fontWeight,
          },
        ];
      }),
    );
    let fill = ["#000000"];
    const stack = [];
    const colors = [];
    for (let i = 0; i < operators.fnArray.length; i++) {
      const op = operators.fnArray[i];
      if (op === OPS.save) stack.push(fill);
      else if (op === OPS.restore) fill = stack.pop() ?? fill;
      else if (op === OPS.setFillRGBColor) fill = operators.argsArray[i];
      else if (
        [
          OPS.showText,
          OPS.showSpacedText,
          OPS.nextLineShowText,
          OPS.nextLineSetSpacingShowText,
        ].includes(op)
      )
        colors.push(fill);
    }
    pages.push({
      text: items.map((i) => i.str).join(" "),
      items,
      fonts,
      size: page.view.slice(2),
      colors,
    });
  }
  await task.destroy();
  return { text: pages.map((p) => p.text).join(" "), pages };
}
const inOrder = (text, parts) => {
  let last = -1;
  for (const part of parts) {
    const at = text
      .toLowerCase()
      .replace(/\s/g, "")
      .indexOf(part.toLowerCase().replace(/\s/g, ""), last + 1);
    assert(at > last, `Missing/out-of-order "${part}": ${text.slice(0, 700)}`);
    last = at;
  }
};
const visible = async (locator) =>
  assert(await locator.isVisible(), `Expected visible: ${locator}`);
let baseFixture = process.argv.includes("--templates")
  ? JSON.parse(await readFile(path.join(out, "1440x900.json"), "utf8"))
  : undefined;
const accountOnly = process.argv.includes("--account");
let failed = false;
try {
  if (!baseFixture && !accountOnly)
    await journeyChecks({
      browser,
      base: server.base,
      out,
      check,
      monitorContext,
      waitPreview,
      download,
      extract,
      inOrder,
    });
  if (!baseFixture)
    await accountChecks({
      browser,
      base: server.base,
      out,
      check,
      monitorContext,
      waitPreview,
    });
  for (const viewport of baseFixture || accountOnly
    ? []
    : [
        { width: 1440, height: 900 },
        { width: 390, height: 844 },
      ]) {
    const label = viewport.width === 390 ? "390x844" : "1440x900";
    const mobile = viewport.width === 390;
    const context = await browser.newContext({
      viewport,
      hasTouch: mobile,
      acceptDownloads: true,
    });
    await monitorContext(context);
    const external = [];
    const errors = [];
    const badResponses = [];
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (
        /^https?:$/.test(url.protocol) &&
        url.hostname !== "127.0.0.1" &&
        url.hostname !== "localhost"
      )
        external.push(request.url());
    });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return /^https?:$/.test(url.protocol) &&
        !["127.0.0.1", "localhost"].includes(url.hostname)
        ? route.abort()
        : route.continue();
    });
    const page = await (await mockPay(context)).newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400)
        badResponses.push(`${response.status()} ${response.url()}`);
    });
    page.setDefaultTimeout(20000);
    try {
      await check(label, "Blank resume and visible PDF canvas", async () => {
        await page.goto(server.base + "/builder/#/r/" + crypto.randomUUID());
        await page.waitForSelector("canvas", { timeout: 60000 });
        await waitPreview(page, []);
        await visible(page.locator("canvas").first());
        const saved = await stored(page);
        assert.equal(saved.data.basics.name, "");
        assert.match(page.url(), /\/builder\/#\/r\/[a-f0-9-]+$/);
        await page.screenshot({ path: path.join(out, `${label}-blank.png`) });
      });
      await check(
        label,
        "Name, job and two bullets appear in actual preview",
        async () => {
          await mode(page, "Write");
          await page
            .getByLabel("Full name", { exact: true })
            .fill("Taylor Example");
          await page
            .getByLabel("Email", { exact: true })
            .fill("taylor@example.test");
          await clickSection(page, "Experience");
          await page
            .getByRole("button", { name: "+ Add item", exact: true })
            .click();
          await page
            .getByLabel("Company", { exact: true })
            .fill("Sample Company");
          await page
            .getByLabel("Job title", { exact: true })
            .fill("Operations Analyst");
          await page.getByLabel("Location", { exact: true }).fill("Austin, TX");
          await page.getByLabel("Dates", { exact: true }).fill("2022 - 2024");
          await page
            .getByLabel("Description and bullets", { exact: true })
            .fill(
              "- Reduced processing time by 20 percent\n- Delivered weekly reports to 12 teams",
            );
          if (mobile) await mode(page, "Preview");
          await waitPreview(page, [
            "Taylor Example",
            "Operations Analyst",
            "Reduced processing time by 20 percent",
            "Delivered weekly reports to 12 teams",
          ]);
          inOrder(await previewText(page), [
            "Taylor Example",
            "Operations Analyst",
            "Reduced processing time",
            "Delivered weekly reports",
          ]);
        },
      );
      await check(
        label,
        "Custom section, extra item and section removal",
        async () => {
          if (mobile) await mode(page, "Write");
          await page
            .getByRole("button", { name: "+ Add item", exact: true })
            .click();
          await page
            .getByLabel("Company", { exact: true })
            .fill("Research Company");
          await page
            .getByLabel("Job title", { exact: true })
            .fill("Research Lead");
          await page
            .getByLabel("Description and bullets", { exact: true })
            .fill("- Coordinated an independent research project");
          await page
            .getByRole("button", { name: "+ Add section", exact: true })
            .click();
          await page
            .getByLabel("Section type", { exact: true })
            .selectOption("custom");
          await page
            .getByLabel("Custom section title", { exact: true })
            .fill("Community work");
          await page
            .getByRole("button", { name: "Create section", exact: true })
            .click();
          await page
            .getByRole("button", { name: "+ Add item", exact: true })
            .click();
          await page
            .getByLabel("Project name", { exact: true })
            .fill("Neighborhood archive");
          await clickSection(page, "Education");
          await page
            .getByRole("button", {
              name: "Remove Education section",
              exact: true,
            })
            .click();
          assert.equal(
            await page
              .locator(".section-link")
              .filter({ hasText: /^Education/ })
              .count(),
            0,
          );
          await clickSection(page, "Experience");
          const saved = await stored(page);
          assert.equal(saved.data.sections.experience.items.length, 2);
          assert.equal(saved.data.customSections[0].title, "Community work");
          assert(
            !saved.data.metadata.layout.pages[0].main.includes("education"),
          );
        },
      );
      await check(
        label,
        mobile ? "dnd-kit keyboard item reorder" : "Mouse item drag reorder",
        async () => {
          const handle = page.getByRole("button", {
            name: "Reorder Research Lead item 2",
            exact: true,
          });
          await handle.scrollIntoViewIfNeeded();
          if (mobile) {
            await handle.focus();
            await page.keyboard.press("Space");
            await page.locator(".sort-row.dragging").waitFor();
            await page.waitForTimeout(100);
            await page.keyboard.press("ArrowUp");
            await page.waitForTimeout(220);
            await page.keyboard.press("Space");
          } else {
            const target = page.getByRole("button", {
              name: "Reorder Operations Analyst item 1",
              exact: true,
            });
            const from = await handle.boundingBox();
            const to = await target.boundingBox();
            assert(from && to);
            await page.mouse.move(
              from.x + from.width / 2,
              from.y + from.height / 2,
            );
            await page.mouse.down();
            await page.mouse.move(
              from.x + from.width / 2,
              from.y + from.height / 2 - 8,
              { steps: 3 },
            );
            await page.mouse.move(
              to.x + to.width / 2,
              to.y + to.height / 2 - 2,
              { steps: 12 },
            );
            await page.waitForTimeout(220);
            await page.mouse.up();
          }
          await wait(
            page,
            () =>
              JSON.parse(
                localStorage.getItem(
                  "atshack.builder." + location.hash.split("/").at(-1),
                ),
              ).data.sections.experience.items[0].position === "Research Lead",
          );
          if (mobile) await mode(page, "Preview");
          await waitPreview(page, [
            "Research Lead",
            "Operations Analyst",
            "Neighborhood archive",
          ]);
          inOrder(await previewText(page), [
            "Research Lead",
            "Operations Analyst",
            "Reduced processing time",
            "Delivered weekly reports",
            "Community work",
            "Neighborhood archive",
          ]);
        },
      );
      await check(
        label,
        "Hash reload and local autosave persistence",
        async () => {
          const before = await stored(page);
          await page.reload();
          await page.waitForSelector("canvas", { timeout: 60000 });
          await waitPreview(page, [
            "Taylor Example",
            "Research Lead",
            "Operations Analyst",
            "Neighborhood archive",
          ]);
          assert.deepEqual((await stored(page)).data, before.data);
          assert.equal(
            await page.getByTestId("save-status").textContent(),
            "Saved on this device",
          );
        },
      );
      await check(
        label,
        "Real selectable PDF, order and page dimensions",
        async () => {
          if (mobile) await mode(page, "Design");
          else await mode(page, "Design");
          await page
            .getByLabel("Page size", { exact: true })
            .selectOption(mobile ? "letter" : "a4");
          if (mobile) await mode(page, "Preview");
          await waitPreview(page, [
            "Taylor Example",
            "Research Lead",
            "Operations Analyst",
          ]);
          const bytes = await download(page, "Download PDF", `${label}.pdf`);
          assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
          assert(bytes.length > 10_000, `PDF only ${bytes.length} bytes`);
          const pdf = await extract(bytes);
          inOrder(
            pdf.text
              .replace(/SUMMARY/g, "Summary")
              .replace(/EXPERIENCE/g, "Experience")
              .replace(/EDUCATION/g, "Education")
              .replace(/SKILLS/g, "Skills")
              .replace(/COMMUNITY WORK/g, "Community work"),
            [
              "Taylor Example",
              "Research Lead",
              "Operations Analyst",
              "Reduced processing time",
              "Delivered weekly reports",
            ],
          );
          const size = mobile ? [612, 792] : [595.28, 841.89];
          pdf.pages.forEach((p) =>
            p.size.forEach((n, i) => assert(Math.abs(n - size[i]) < 1)),
          );
          await writeFile(
            path.join(out, `${label}-text.json`),
            JSON.stringify(pdf, null, 2),
          );
          return `${bytes.length} bytes, ${pdf.pages.length} page(s), ${mobile ? "Letter" : "A4"}`;
        },
      );
      await check(
        label,
        "DOCX ZIP contains name and job in document.xml",
        async () => {
          const bytes = await download(page, "Download DOCX", `${label}.docx`);
          assert.equal(bytes.subarray(0, 2).toString(), "PK");
          const files = unzipSync(bytes);
          assert(files["word/document.xml"]);
          const xml = strFromU8(files["word/document.xml"]);
          inOrder(xml, [
            "Taylor Example",
            "Research Lead",
            "Operations Analyst",
            "Reduced processing time",
            "Delivered weekly reports",
          ]);
        },
      );
      await check(
        label,
        "Section reorder and item removal with undo/redo",
        async () => {
          await mode(page, "Write");
          await clickSection(page, "Experience");
          await page
            .getByRole("button", { name: "Remove item 2", exact: true })
            .click();
          assert.equal(
            (await stored(page)).data.sections.experience.items.length,
            1,
          );
          await page.getByRole("button", { name: "Undo", exact: true }).click();
          assert.equal(
            (await stored(page)).data.sections.experience.items.length,
            2,
          );
          await page.getByRole("button", { name: "Redo", exact: true }).click();
          assert.equal(
            (await stored(page)).data.sections.experience.items.length,
            1,
          );
          await page.getByRole("button", { name: "Undo", exact: true }).click();
          const handle = page.getByRole("button", {
            name: "Reorder Community work section",
            exact: true,
          });
          await handle.scrollIntoViewIfNeeded();
          await handle.focus();
          await page.keyboard.press("Space");
          await page.locator(".sort-row.dragging").waitFor();
          await page.waitForTimeout(100);
          await page.keyboard.press("ArrowUp");
          await page.waitForTimeout(220);
          await page.keyboard.press("Space");
          await wait(page, () => {
            const data = JSON.parse(
              localStorage.getItem(
                "atshack.builder." + location.hash.split("/").at(-1),
              ),
            ).data;
            return data.metadata.layout.pages[0].main.at(-1) === "skills";
          });
          await page.getByRole("button", { name: "Undo", exact: true }).click();
          assert.equal(
            (await stored(page)).data.metadata.layout.pages[0].main.at(-2),
            "skills",
          );
          if (mobile) await mode(page, "Preview");
          await waitPreview(page, [
            "Taylor Example",
            "Research Lead",
            "Operations Analyst",
          ]);
        },
      );
      if (mobile)
        await check(
          label,
          "Touch item drag works without scrolling the document",
          async () => {
            await mode(page, "Write");
            await clickSection(page, "Experience");
            const start = page.getByRole("button", {
              name: "Reorder Research Lead item 1",
              exact: true,
            });
            const end = page.getByRole("button", {
              name: "Reorder Operations Analyst item 2",
              exact: true,
            });
            await end.scrollIntoViewIfNeeded();
            const from = await start.boundingBox();
            const to = await end.boundingBox();
            assert(from && to);
            const session = await context.newCDPSession(page);
            const x = from.x + from.width / 2;
            const y = from.y + from.height / 2;
            await session.send("Input.dispatchTouchEvent", {
              type: "touchStart",
              touchPoints: [{ x, y }],
            });
            for (let step = 1; step <= 10; step++)
              await session.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: [
                  { x, y: y + ((to.y + to.height / 2 + 2 - y) * step) / 10 },
                ],
              });
            await page.waitForTimeout(220);
            await session.send("Input.dispatchTouchEvent", {
              type: "touchEnd",
              touchPoints: [],
            });
            await session.detach();
            await wait(
              page,
              () =>
                JSON.parse(
                  localStorage.getItem(
                    "atshack.builder." + location.hash.split("/").at(-1),
                  ),
                ).data.sections.experience.items[0].position ===
                "Operations Analyst",
            );
            await mode(page, "Preview");
            await waitPreview(page, ["Operations Analyst", "Research Lead"]);
            inOrder(await previewText(page), [
              "Operations Analyst",
              "Research Lead",
            ]);
            await page
              .getByRole("button", { name: "Undo", exact: true })
              .click();
            await waitPreview(page, ["Operations Analyst", "Research Lead"]);
            inOrder(await previewText(page), [
              "Research Lead",
              "Operations Analyst",
            ]);
          },
        );
      await check(
        label,
        "JSON download/upload keeps data in a new local resume",
        async () => {
          const bytes = await download(page, "Export JSON", `${label}.json`);
          const json = JSON.parse(bytes.toString());
          const original = await stored(page);
          const oldUrl = page.url();
          await page
            .getByLabel("Import resume JSON", { exact: true })
            .setInputFiles({
              name: "backup.json",
              mimeType: "application/json",
              buffer: bytes,
            });
          await wait(page, (old) => location.href !== old, oldUrl);
          await waitPreview(page, [
            "Taylor Example",
            "Research Lead",
            "Neighborhood archive",
          ]);
          assert.deepEqual((await stored(page)).data, original.data);
          if (!baseFixture) baseFixture = json;
        },
      );
      if (!mobile)
        await check(
          label,
          "Saved document selector and most-recent entry route",
          async () => {
            const imported = await stored(page);
            const prior = await page
              .getByLabel("Open saved resume")
              .locator("option")
              .first()
              .getAttribute("value");
            assert(prior && prior !== imported.id);
            await page.getByLabel("Open saved resume").selectOption(prior);
            await wait(page, (id) => location.hash.endsWith(id), prior);
            await waitPreview(page, ["Taylor Example"]);
            await page.goto(server.base + "/builder/#/");
            await wait(page, (id) => location.hash.endsWith(id), prior);
            await waitPreview(page, ["Taylor Example"]);
          },
        );
      await page.screenshot({ path: path.join(out, `${label}-preview.png`) });
      if (mobile) {
        await mode(page, "Write");
        await page.screenshot({ path: path.join(out, `${label}-editor.png`) });
        await mode(page, "Design");
        await page.screenshot({ path: path.join(out, `${label}-design.png`) });
      }
      await check(
        label,
        "Zero third-party requests and runtime errors",
        async () => {
          assert.deepEqual(external, []);
          assert.deepEqual(badResponses, []);
          assert.deepEqual(errors, []);
          return "0 external hosts; 0 failed responses; 0 errors";
        },
      );
    } catch (error) {
      await page
        .screenshot({ path: path.join(out, `${label}-FAIL.png`) })
        .catch(() => undefined);
      await writeFile(
        path.join(out, `${label}-FAIL.txt`),
        (await page.locator("body").innerText()) +
          "\n\nErrors: " +
          JSON.stringify(errors),
      );
      throw error;
    } finally {
      await context.close();
    }
  }
  // Template selection and style/order checks use one synthetic fixture across all retained semantic manifests.
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  await monitorContext(context);
  const page = await (await mockPay(context)).newPage();
  await page.goto(server.base + "/builder/#/r/" + crypto.randomUUID());
  await page.waitForSelector("canvas", { timeout: 60000 });
  const fixture = structuredClone(baseFixture);
  fixture.name = "Template acceptance fixture";
  fixture.data.basics.headline = "Resume fixture";
  fixture.data.basics.location = "Chicago";
  fixture.data.basics.phone = "555-0100";
  fixture.data.basics.website = {
    url: "https://example.test",
    label: "Portfolio",
  };
  fixture.data.summary.content =
    '<p>Plain summary with <strong>body text</strong> and <span style="color:red">black text</span>.</p>';
  fixture.data.metadata.design.colors.primary = "rgba(180, 0, 0, 1)";
  fixture.data.sections.education.items = [
    {
      id: "education-fixture",
      hidden: false,
      school: "Example University",
      degree: "Bachelor of Science",
      area: "Statistics",
      grade: "3.8",
      location: "Chicago",
      period: "2018 - 2022",
      description: "<p>Completed a capstone study</p>",
      website: { url: "", label: "" },
    },
  ];
  fixture.data.sections.education.hidden = false;
  fixture.data.sections.skills.items = [
    {
      id: "skills-fixture",
      hidden: false,
      name: "Analysis",
      proficiency: "Advanced",
      level: 4,
      icon: "star",
      iconColor: "rgba(255, 0, 0, 1)",
      keywords: ["SQL", "Python"],
    },
  ];
  fixture.data.metadata.layout.pages[0].main = [
    "summary",
    "experience",
    "education",
    "skills",
    fixture.data.customSections[0].id,
  ];
  await page.getByLabel("Import resume JSON", { exact: true }).setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await waitPreview(page, [
    "Taylor Example",
    "Plain summary",
    "Bachelor of Science",
    "SQL",
  ]);
  await mode(page, "Design");
  for (const [name, templateId] of [
    ["ATSHack", "atshack"],
    ["Modern", "modern"],
    ["Executive", "executive"],
    ["Bold", "bold"],
  ]) {
    await check(
      "Templates",
      `${name} (${templateId}): linear PDF text, black body and title weights`,
      async () => {
        await page.getByRole("button", { name, exact: true }).click();
        await waitPreview(page, [
          "Taylor Example",
          "Plain summary",
          "Bachelor of Science",
          "SQL",
        ]);
        await wait(
          page,
          (id) =>
            JSON.parse(
              localStorage.getItem(
                "atshack.builder." + location.hash.split("/").at(-1),
              ),
            ).data.metadata.template === id,
          templateId,
        );
        const bytes = await download(
          page,
          "Download PDF",
          `template-${templateId}.pdf`,
        );
        const pdf = await extract(bytes);
        inOrder(
          pdf.text
            .replace(/SUMMARY/g, "Summary")
            .replace(/EXPERIENCE/g, "Experience")
            .replace(/EDUCATION/g, "Education")
            .replace(/SKILLS/g, "Skills")
            .replace(/COMMUNITY WORK/g, "Community work"),
          [
            "Taylor Example",
            "Plain summary",
            "Research Lead",
            "Operations Analyst",
            "Reduced processing time",
            "Delivered weekly reports",
            "Education",
            "Bachelor of Science",
            "Skills",
            "SQL",
            "Community work",
            "Neighborhood archive",
          ],
        );
        await writeFile(
          path.join(out, `template-${templateId}-text.json`),
          JSON.stringify(pdf, null, 2),
        );
        for (const p of pdf.pages) {
          for (const item of p.items.filter((i) => i.str.trim())) {
            const title =
              /^(TaylorExample|(?:Professional)?Summary|(?:Professional)?Experience|Education|Skills|Communitywork|ResearchLead|OperationsAnalyst|BachelorofScience(?:,Statistics)?)$/i.test(
                item.str.replace(/^[·\s]+/, "").replace(/\s/g, ""),
              );
            const font = p.fonts[item.fontName];
            const bold = font.bold || /bold|700/i.test(font.name);
            assert.equal(
              Boolean(bold),
              title &&
                !(
                  ["atshack", "executive"].includes(templateId) &&
                  /^(?:Jan\.?\s*)?20\d{2}/i.test(item.str.trim())
                ),
              `Unexpected weight on "${item.str}" (${font.name})`,
            );
          }
        }
        await page.screenshot({
          path: path.join(out, `template-${templateId}.png`),
        });
        return `${bytes.length} bytes`;
      },
    );
  }
  await check(
    "Templates",
    "Multi-page PDF keeps every bullet in linear order",
    async () => {
      await mode(page, "Write");
      await clickSection(page, "Experience");
      await page
        .locator(".entry-link")
        .filter({ hasText: "Operations Analyst" })
        .click();
      const lines = Array.from(
        { length: 60 },
        (_, i) =>
          `- Detailed project milestone ${String(i + 1).padStart(2, "0")} completed with the team and documented for the next review`,
      );
      await page
        .getByLabel("Description and bullets", { exact: true })
        .fill(lines.join("\n"));
      await waitPreview(page, ["Detailed project milestone 60"]);
      const pdf = await extract(
        await download(page, "Download PDF", "multipage.pdf"),
      );
      assert(pdf.pages.length >= 2);
      inOrder(
        pdf.text
          .replace(/SUMMARY/g, "Summary")
          .replace(/EXPERIENCE/g, "Experience")
          .replace(/EDUCATION/g, "Education")
          .replace(/SKILLS/g, "Skills")
          .replace(/COMMUNITY WORK/g, "Community work"),
        [
          "Research Lead",
          "Operations Analyst",
          ...Array.from(
            { length: 60 },
            (_, i) =>
              `Detailed project milestone ${String(i + 1).padStart(2, "0")}`,
          ),
          "Education",
          "Bachelor of Science",
        ],
      );
      return `${pdf.pages.length} pages, 60 ordered bullets`;
    },
  );
  await check(
    "Templates",
    "All font choices render offline with selectable text",
    async () => {
      await mode(page, "Design");
      for (const [look, families] of [
        ["ATSHack", ["Arimo"]],
        ["Modern", ["Figtree", "Carlito"]],
        ["Executive", ["Carlito", "Newsreader"]],
        ["Bold", ["Figtree", "Arimo"]],
      ]) {
        await page.getByRole("button", { name: look, exact: true }).click();
        await waitPreview(page, [
          "Taylor Example",
          "Detailed project milestone 60",
        ]);
        const pdf = await extract(
          await download(page, "Download PDF", `fonts-${look}.pdf`),
        );
        assert(pdf.text.includes("Taylor Example"));
        assert(
          pdf.pages[0].items
            .filter((i) => i.str.trim())
            .every((i) =>
              families.some((f) =>
                pdf.pages[0].fonts[i.fontName].name.includes(f),
              ),
            ),
        );
      }
    },
  );
  await check(
    "Templates",
    "DOCX keeps near-black body, approved accent and title-only bold",
    async () => {
      const zip = unzipSync(
        await download(page, "Download DOCX", "template-policy.docx"),
      );
      const xml = strFromU8(zip["word/document.xml"]);
      for (const match of xml.matchAll(/<w:r>([\s\S]*?)<\/w:r>/g)) {
        const content = match[1];
        if (!content.includes("<w:t")) continue;
        for (const color of content.matchAll(/<w:color w:val="([^"]+)"/g))
          assert(
            ["000000", "111111", "0b1f3a"].includes(color[1].toLowerCase()),
            `Unexpected DOCX run color: ${content}`,
          );
        const text = [...content.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)]
          .map((m) => m[1])
          .join("");
        const expected =
          /^(Taylor Example|(?:Professional )?Summary|(?:Professional )?Experience|Education|Skills|Community work|Research Lead|Operations Analyst|Bachelor of Science(?:, Statistics)?)$/.test(
            text.trim(),
          );
        const bold = /<w:b(?:\s+w:val="true")?\s*\/>/.test(content);
        assert.equal(bold, expected, `Unexpected DOCX weight: ${text}`);
      }
    },
  );
  await check(
    "Forms",
    "All standard sections retain editable fields and PDF output",
    async () => {
      const old = await stored(page);
      await page
        .getByRole("button", { name: "New resume", exact: true })
        .click();
      await wait(page, (id) => location.hash.split("/").at(-1) !== id, old.id);
      await waitPreview(page, []);
      await mode(page, "Write");
      await page
        .getByLabel("Full name", { exact: true })
        .fill("Section Fixture");
      const cases = [
        ["Projects", "Project name", "Project Fixture"],
        ["Languages", "Language", "French"],
        ["Interests", "Interest", "Gardening"],
        ["Awards", "Award", "Award Fixture"],
        ["Certifications", "Certification", "Credential Fixture"],
        ["Publications", "Title", "Publication Fixture"],
        ["Volunteer", "Organization", "Volunteer Fixture"],
        ["References", "Name", "Reference Fixture"],
        ["Profiles", "Network", "Profile Fixture"],
      ];
      for (const [section, label, value] of cases) {
        await page
          .getByRole("button", { name: "+ Add section", exact: true })
          .click();
        await page
          .getByLabel("Section type", { exact: true })
          .selectOption(section.toLowerCase());
        await page
          .getByRole("button", { name: "Create section", exact: true })
          .click();
        await page
          .getByRole("button", { name: "+ Add item", exact: true })
          .click();
        await page.getByLabel(label, { exact: true }).fill(value);
      }
      await waitPreview(page, ["Section Fixture", ...cases.map((c) => c[2])]);
      const pdf = await extract(
        await download(page, "Download PDF", "standard-sections.pdf"),
      );
      inOrder(
        pdf.text
          .replace(/SUMMARY/g, "Summary")
          .replace(/EXPERIENCE/g, "Experience")
          .replace(/EDUCATION/g, "Education")
          .replace(/SKILLS/g, "Skills")
          .replace(/COMMUNITY WORK/g, "Community work"),
        ["Section Fixture", ...cases.map((c) => c[2])],
      );
      const saved = await stored(page);
      assert(
        cases.every(
          (c) => saved.data.sections[c[0].toLowerCase()].items.length === 1,
        ),
      );
      return `${cases.length} additional standard section forms`;
    },
  );
  await check(
    "Persistence",
    "Invalid JSON leaves the current document intact",
    async () => {
      const before = await stored(page);
      const beforeUrl = page.url();
      await page
        .getByLabel("Import resume JSON", { exact: true })
        .setInputFiles({
          name: "bad.json",
          mimeType: "application/json",
          buffer: Buffer.from("{bad json"),
        });
      await page
        .getByRole("status")
        .filter({ hasText: "Import failed:" })
        .waitFor();
      assert.equal(page.url(), beforeUrl);
      assert.deepEqual((await stored(page)).data, before.data);
    },
  );
  await check(
    "Persistence",
    "Storage failure is visible and JSON backup still works",
    async () => {
      await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        window.restoreStorage = () => {
          Storage.prototype.setItem = original;
        };
        Storage.prototype.setItem = function () {
          throw new DOMException("Fixture quota failure", "QuotaExceededError");
        };
      });
      await page.locator(".outline-basics").click();
      await page
        .getByLabel("Full name", { exact: true })
        .fill("Unsaved Fixture");
      await page
        .getByRole("alert")
        .filter({ hasText: "Could not save on this device" })
        .waitFor();
      assert.equal(
        await page.getByTestId("save-status").textContent(),
        "Changes not saved",
      );
      const backup = JSON.parse(
        (await download(page, "Export JSON", "unsaved-backup.json")).toString(),
      );
      assert.equal(backup.data.basics.name, "Unsaved Fixture");
      await page.evaluate(() => window.restoreStorage());
      await page
        .getByRole("button", { name: "Retry save", exact: true })
        .click();
      await wait(
        page,
        () =>
          document.querySelector("[data-testid=save-status]").textContent ===
          "Saved on this device",
      );
    },
  );
  await check(
    "All runs",
    "No third-party requests or browser runtime errors",
    async () => {
      assert.deepEqual(allExternal, []);
      assert.deepEqual(allErrors, []);
      return "0 external hosts; 0 errors";
    },
  );
  await context.close();
} catch (error) {
  failed = true;
  console.error(error.stack);
} finally {
  await browser.close();
  await server.close();
  console.table(
    [...new Set(results.map((r) => r.view))].map((group) => ({
      group,
      PASS: results.filter((r) => r.view === group && r.result === "PASS")
        .length,
      FAIL: results.filter((r) => r.view === group && r.result === "FAIL")
        .length,
    })),
  );
  await writeFile(
    path.join(out, "results.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
}
if (failed) process.exitCode = 1;
