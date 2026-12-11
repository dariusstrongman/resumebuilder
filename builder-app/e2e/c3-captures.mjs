import "./source-loader.mjs";
import { copyFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";
const out = fileURLToPath(new URL("./out/C3-shots/", import.meta.url));
await mkdir(out, { recursive: true });
for (const look of ["atshack", "modern", "executive", "bold"]) {
  await copyFile(
    new URL(`./out/C1b-${look}-letter.png`, import.meta.url),
    out + `C3-look-${look}-100.png`,
  );
}
await copyFile(
  new URL("./out/C3-atshack-vs-engine.png", import.meta.url),
  out + "C3-atshack-vs-engine.png",
);
const server = await serveBuilder();
const browser = await launchBrowser();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.route("**/*", (route) =>
    /^https?:/.test(route.request().url()) &&
    !["localhost", "127.0.0.1"].includes(
      new URL(route.request().url()).hostname,
    )
      ? route.abort()
      : route.continue(),
  );
  await page.goto(server.base + "/builder/#/start");
  await page
    .getByRole("button", { name: "Experienced professional", exact: true })
    .click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.waitForFunction(
    () =>
      document.querySelectorAll(".thumbnail .sample-page:not(.skeleton) img")
        .length === 4,
  );
  await page.screenshot({
    path: out + "C3-look-cards-1440.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.screenshot({ path: out + "C3-phone-reading-sheet.png" });
  await page.keyboard.press("Escape");
  // An expanded document is only for reviewing the whole swipe card at native size.
  await page.addStyleTag({
    content:
      ".journey-shell{height:auto!important;overflow:visible!important}.journey-main{height:auto!important;overflow:visible!important;padding-bottom:20px!important}.journey-navigation{position:static!important;height:auto!important}.journey-preview-bar{display:none!important}",
  });
  await page.screenshot({
    path: out + "C3-look-cards-390-full.png",
    fullPage: true,
  });
  await page.goto(server.base + "/builder/#/import");
  await page
    .getByRole("heading", { name: "Upload my resume", exact: true })
    .waitFor();
  await page.screenshot({ path: out + "C3-import-390.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: out + "C3-import-1440.png", fullPage: true });
  for (const width of [390, 1440])
    await copyFile(
      new URL(
        `./out/C3-extra/${width}-landing-three-options.png`,
        import.meta.url,
      ),
      out + `C3-landing-three-options-${width}.png`,
    );
  console.log(
    "PASS C3 full-page gallery, native look pages, engine comparison, reading sheet, import and saved landing captures",
  );
} finally {
  await browser.close();
  await server.close();
}
