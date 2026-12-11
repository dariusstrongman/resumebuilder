import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
const source = (path: string) =>
  fileURLToPath(new URL(`./src/${path}`, import.meta.url));
export default defineConfig({
  base: "/builder/",
  plugins: [react()],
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
    outDir: "../builder",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        entryFileNames: "assets/app-[hash].js",
        chunkFileNames: "assets/chunk-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
