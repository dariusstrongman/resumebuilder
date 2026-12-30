// Bakes the first-paint markup into builder/index.html so the page already has its final layout before any JavaScript runs.
// Two blocks: the landing page (no hash) and the editor grid (#/r/, #/start, #/import). public/route-shell.js tags <html data-route>
// before first paint (inline scripts are blocked by the CSP) and CSS shows the right block. React replaces both once it loads.
import { inlineScriptsBlockedByCsp, withInlineScriptHashes } from "./csp-inline.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { createServer } from "vite";
import { renderToString } from "react-dom/server";
import { createElement } from "react";

const app = fileURLToPath(new URL("../", import.meta.url));
const site = path.resolve(app, process.env.BUILDER_OUT_DIR || "../builder");
const server = await createServer({
  root: app,
  logLevel: "error",
  server: { middlewareMode: true },
  appType: "custom",
});
try {
  const { Landing } = await server.ssrLoadModule("/src/landing.tsx");
  const { EditorShell } = await server.ssrLoadModule("/src/editor-shell.tsx");
  const landing = renderToString(
    createElement(Landing, {
      list: [],
      looks: {},
      store: {},
      startLook: () => {},
    }),
  );
  const shell = renderToString(createElement(EditorShell));
  const file = path.join(site, "index.html");
  let html = await readFile(file, "utf8");
  if (!html.includes('<div id="root"></div>'))
    throw new Error("prerender: empty #root not found in builder/index.html");
  html = html.replace(
    '<div id="root"></div>',
    () =>
      `<div id="root"><div class="prerender" data-pre="landing">${landing}</div><div class="prerender" data-pre="editor">${shell}</div></div>`,
  );
  html = html.replace(
    "</head>",
    // the site's own width and type for the first page, after the app's styles (12-29; it was added to the built page by hand)
    () => `<link rel="stylesheet" href="/assets/builder-shell.css?v=20261229a"><script src="/builder/route-shell.js"></script></head>`,
  );
  // The page's facts for search engines, from the same file the page shows (src/landing-copy.ts).
  const { landingMarkup } = await server.ssrLoadModule("/src/landing-copy.ts");
  html = html.replace(
    "</title>",
    () => `</title>\n    <script type="application/ld+json">${JSON.stringify(landingMarkup).replaceAll("<", "\\u003c")}</script>`,
  );
  // Vite strips comments inside the stamped menubar's <style>, so the built bar drifted from /assets/menubar.html after every
  // bundle (12-15, atshack_state check D). Re-stamp it verbatim from the shared file, then refuse to finish if it still differs.
  const START = "<!-- ats-menubar:start";
  const END = "<!-- ats-menubar:end -->";
  const bar = (
    await readFile(path.resolve(app, "../assets/menubar.html"), "utf8")
  )
    .replace(/\r\n?/g, "\n") // a Windows checkout has CRLF; the published bar must match the LF source byte for byte
    .trim();
  const a = html.indexOf(START);
  const lineEnd = html.indexOf("\n", a);
  const b = html.indexOf(END);
  if (a < 0 || b < 0 || lineEnd < 0 || lineEnd > b)
    throw new Error("prerender: menubar stamp markers not found in builder/index.html");
  html = html.slice(0, lineEnd + 1) + bar + "\n" + html.slice(b);
  const stamped = html.slice(html.indexOf("\n", html.indexOf(START)) + 1, html.indexOf(END)).trim();
  if (stamped !== bar)
    throw new Error("prerender: built menubar differs from assets/menubar.html");
  // CSP_INLINE_HASH (12-21): the stamped bar's pre-paint script changed ("credit" -> "use") but the page's CSP kept the old hash,
  // so browsers blocked it on the live builder (signed-in visitors saw "Sign in" first). Every inline script's hash is now
  // written into the CSP after stamping, and the build refuses to finish if any inline script is not allowed.
  html = withInlineScriptHashes(html);
  const blocked = inlineScriptsBlockedByCsp(html);
  if (blocked.length)
    throw new Error("prerender: inline script not allowed by the CSP: " + blocked.join(", "));
  await writeFile(file, html);
  console.log(
    `prerender: landing ${landing.length} bytes, editor shell ${shell.length} bytes`,
  );
} finally {
  await server.close();
}
