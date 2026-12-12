import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
const source = (path: string) =>
  fileURLToPath(new URL(`./src/${path}`, import.meta.url));
const notice =
  "/*!\n" +
  readFileSync(new URL("./LICENSE-reactive-resume", import.meta.url), "utf8") +
  "\n*/\n";
export default defineConfig({
  base: "/builder/",
  plugins: [
    react(),
    {
      name: "preserve-bundle-notice",
      enforce: "post",
      generateBundle(_options, bundle) {
        // Vite's minifier may discard output.banner. Restore it after minification.
        for (const chunk of Object.values(bundle)) {
          if (
            chunk.type === "chunk" &&
            chunk.isEntry &&
            chunk.fileName.startsWith("assets/app-")
          )
            chunk.code = notice + chunk.code;
        }
      },
    },
  ],
  resolve: {
    alias: [
      {
        find: "#react-pdf-renderer",
        replacement: source("vendor/pdf/forme/primitives.tsx"),
      },
      {
        find: "@reactive-resume/pdf/browser",
        replacement: source("vendor/pdf/browser.tsx"),
      },
      {
        find: "@reactive-resume/pdf/page-map",
        replacement: source("vendor/pdf/page-map.ts"),
      },
      {
        find: "@reactive-resume/resume/stylesheet/types",
        replacement: source("vendor/resume/stylesheet/semantic-types.ts"),
      },
      ...["schema", "resume", "fonts", "utils"].map((pkg) => ({
        find: `@reactive-resume/${pkg}`,
        replacement: source(`vendor/${pkg}`),
      })),
    ],
  },
  worker: { format: "es" },
  build: {
    outDir: process.env.BUILDER_OUT_DIR || "../builder",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        banner:
          "/*!\n" +
          readFileSync(
            new URL("./LICENSE-reactive-resume", import.meta.url),
            "utf8",
          ) +
          "\n*/",
        entryFileNames: "assets/app-[hash].js",
        chunkFileNames: "assets/chunk-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
