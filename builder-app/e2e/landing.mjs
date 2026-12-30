// The builder's first page for people and search engines: readable without JavaScript, the same words with it, and only one page to
// list: the editor's # addresses never change its title, address or facts. 390 and 1440.
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";

const server = await serveBuilder(),
  browser = await launchBrowser();
let bad = 0;
const head = () => ({
  title: document.title,
  description: document.querySelector('meta[name="description"]')?.content,
  canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((l) => l.href).join(),
  robots: document.querySelector('meta[name="robots"]')?.content ?? "",
  facts: document.querySelector('script[type="application/ld+json"]')?.textContent ?? "",
});
for (const width of [1440, 390]) {
  const seen = {};
  for (const javaScriptEnabled of [false, true]) {
    const context = await browser.newContext({ javaScriptEnabled, viewport: { width, height: width === 390 ? 844 : 900 } });
    await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
    const page = await context.newPage(), mode = javaScriptEnabled ? "with JavaScript" : "without JavaScript";
    const say = (step, ok, note = "") => (ok || bad++, console.log(JSON.stringify({ step: `${step}, ${mode} @${width}`, ok: Boolean(ok), note })));
    await page.goto(server.base + "/builder/");
    if (javaScriptEnabled) await page.waitForTimeout(1500);
    const main = page.locator(".landing-main:visible");
    say("one page is shown", (await main.count()) === 1 && (await page.locator("h1:visible").count()) === 1, await page.locator("h1:visible").allInnerTexts().then(String));
    const heads = await main.locator("h1, h2, h3").allInnerTexts();
    seen[mode] = heads.join(" | ");
    say("looks, price and questions can be read", ["Four looks, one column", "What you get for $1", "Is the resume builder free?", "Do I need an account?", "Are these resumes ATS-friendly?"].every((t) => heads.includes(t)), seen[mode]);
    const images = await main.locator("figure img").evaluateAll(async (all) => { for (const i of all) i.scrollIntoView(); return all.length; }).catch(() => 0);
    await page.waitForTimeout(400);
    say("the four looks have pictures with words for them", (await main.locator(".landing-looks img[alt*='resume']").count()) === 4, String(images));
    const links = await main.locator("a[href]").evaluateAll((all) => all.map((a) => a.getAttribute("href"))).catch(async () => Promise.all((await main.locator("a[href]").all()).map((a) => a.getAttribute("href"))));
    say("it links to the rest of the site", ["/tailor/", "/resume-grader.html", "/sample-resume.html", "/ats.html"].every((l) => links.includes(l)), links.join(" "));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/start-${javaScriptEnabled ? "js" : "nojs"}-${width}.png`, fullPage: true });
    if (javaScriptEnabled) {
      say("nothing runs off the side", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const first = await page.evaluate(head), facts = JSON.parse(first.facts)["@graph"];
      say("it may be listed, under one address", first.canonical === "https://www.atshack.com/builder/" && !/noindex/.test(first.robots) && first.title.length <= 60 && first.description.length <= 160, first.title);
      say("the facts name the true price", facts[0]["@type"] === "WebApplication" && facts[0].offers.price === "1.00" && !/free download/i.test(await page.content()));
      await page.locator(".landing-hero .landing-actions a.primary").click();
      await page.getByText("Step 1 of").first().waitFor();
      say("an editor address adds no page of its own", JSON.stringify(await page.evaluate(head)) === JSON.stringify(first) && new URL(page.url()).pathname + new URL(page.url()).search === "/builder/", page.url());
    }
    await context.close();
  }
  if (seen["without JavaScript"] !== seen["with JavaScript"]) bad++, console.log(JSON.stringify({ step: `the same headings either way @${width}`, ok: false, note: JSON.stringify(seen) }));
}
await browser.close();
await server.close?.();
console.log(bad ? `START PAGE CHECK FAIL ${bad}` : "START PAGE CHECK PASS");
process.exit(bad ? 1 : 0);
