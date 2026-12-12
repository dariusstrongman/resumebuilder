// Bakes the first-paint markup into builder/index.html so the page already has its final layout before any JavaScript runs.
// Two blocks: the landing page (no hash) and the editor grid (#/r/, #/start, #/import). public/route-shell.js tags <html data-route>
// before first paint (inline scripts are blocked by the CSP) and CSS shows the right block. React replaces both once it loads.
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
  // The site nav is baked in too (assets/menubar.html, the same text menubar.js would fetch), so the bar is in the first paint.
  const nav = await readFile(
    path.resolve(app, "../assets/menubar.html"),
    "utf8",
  );
  if (!html.includes('<div id="atsMenubarMount"></div>'))
    throw new Error("prerender: nav mount not found in builder/index.html");
  html = html.replace('<div id="atsMenubarMount"></div>', () => nav);
  html = html.replace(
    "</head>",
    () => `<script src="/builder/route-shell.js"></script></head>`,
  );
  await writeFile(file, html);
  console.log(
    `prerender: landing ${landing.length} bytes, editor shell ${shell.length} bytes`,
  );
} finally {
  await server.close();
}
