# Browser resume builder

Static React 19 + TypeScript + Vite port of the builder in Reactive Resume v6.1.2 (MIT).

```sh
cd builder-app
npm ci
npm run build:site
npm run smoke
```

`build:site` typechecks the port, builds to `../builder/`, copies the upstream license, generates third-party credits and checks for underscore-prefixed paths. Commit both source and generated output. No server, account, environment variable, API key, telemetry or runtime CDN is used. Production fonts and WebAssembly are local assets. Serve the repository root; open `/builder/`. Routing uses `#/r/<id>` and survives a static-host reload. Development: `npm run dev`.

`src/store.ts` defines the `ResumeStore` interface and localStorage implementation, using keys `atshack.builder.<id>`. The adapter is injected once in `src/main.tsx`; UI code uses only the interface. Autosave reports storage errors without discarding the editing state. JSON export/import provides a portable backup. Import creates a new resume. Multiple saved documents can be opened from the desktop selector; `/builder/` opens the most recently saved one.

Four template ids and plain display names are mapped only in `src/vendor/schema/templates.ts`. Main-only layout, one-column sections, black text, the allowed bold title fields, local fonts, no icons/photos and no emoji are enforced at import/render boundaries and in the shared template text primitives. Accent controls are omitted; thin rules default to black. Design retains A4/Letter, margins, spacing, font and sizes. Arimo, Tinos and Carlito provide sans-serif, serif and humanist font choices.

The forms cover all standard section types, custom sections with any supported standard format, contact fields, descriptions/bullets, links, keywords, dates, grouped experience roles, hide/show, add/edit/remove, item and section ordering. Descriptions use paragraphs and hyphen-led bullet lines. Rendered bold/color formatting is constrained by the required resume style. Drag handles retain upstream dnd-kit pointer and keyboard sensors, sortable keyboard coordinates, transform and accessible announcements; handles use `touch-action: none` for touch. Press Space, arrows, Space to reorder with a keyboard. Phone Write, Design and Preview panels adapt upstream `MobileTabBar`.

PDF rendering and selectable-text download use the upstream in-browser Forme WebAssembly worker. PDF.js renders the actual PDF as canvases with a selectable text layer. DOCX uses the upstream `docx` exporter. PDF and preview share the same rendering function and current data. No print-to-browser or server printer is involved.

`e2e/smoke.mjs` serves the committed static bundle at `/builder/`, runs sequentially at 390x844 and 1440x900, intercepts every request to reject third-party hosts, verifies edits/reorder/persistence/exports, extracts PDF text with PDF.js and inspects DOCX XML. It also renders all four templates, checks reading order and text style, and exercises multi-page output and JSON round-trip. Artifacts are in ignored `e2e/out/`. Chromium must be installed for Playwright (`npx playwright install chromium --only-shell` if needed). Run a build and a browser test separately.

Removed: authentication, accounts, settings, RPC/server/database, public links/custom domains, server versions, AI tools, ATS checking, cover letters, applications, archive/trash, marketing/gallery/docs pages, command palette, telemetry, non-English UI and ODT/Markdown export. Server-backed drafts became `ResumeStore`; versions became local undo/redo plus JSON backups; server printer became the retained browser PDF worker. Advanced custom CSS, columns, icons/photos and visual rich-text marks are omitted to enforce the required resume style. There is no account sync, shared/public resume or server history in this phase. Upstream schema fields for legacy dates and style compatibility remain internal and are normalized at the boundary.

See `NOTICE.md`, `LICENSE-reactive-resume` and the static `/builder/licenses/` page for attribution and dependency licenses.

Validation note: PDF.js emits repair warnings about TrueType tables in the upstream Forme engine's embedded font subsets. All three fonts pass canvas rendering and selectable-text extraction, and all four templates pass text color, weight and reading-order checks. These upstream font diagnostics remain in this phase.
