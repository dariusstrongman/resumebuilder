# Browser resume builder

Static React + TypeScript + Vite port of Reactive Resume v6.1.2 (MIT), with ATSHack branding and a guided writing journey.

```sh
cd builder-app
npm ci
node test/editor-text.test.mjs
npm run build:site
npm run smoke
npm run format:check
```

Serve the repository root and open `/builder/`. The landing lists saved work. `#/start` resumes the latest unfinished journey or starts a new one; `#/start/<id>` resumes a particular draft. `#/` opens the most recent full editor and `#/r/<id>` opens a specific resume. Static-host reloads preserve every route. Development with the shared site assets: serve the repository root alongside Vite, or use the production build for acceptance.

The nine-step journey covers experience level, four real-engine template thumbnails, contact, individual jobs, user-written bullets per job, education, removable skill chips, a user-written summary, and review. All fields save locally after a short debounce; the step and career choice survive reload. Student and entry-level choices put Education before Experience. Letter is the default; Design offers A4 and Letter. The full editor retains all section forms, custom sections, pointer/touch/keyboard sorting, undo/redo and portable JSON backups.

`src/store.ts` defines `ResumeStore` and localStorage records (`atshack.builder.<id>`). `src/supabase-store.ts` wraps that adapter. Guests create no Supabase client and make no third-party requests. A stored dashboard session enables the bundled Supabase client, with its default auth storage key. `/auth-config.js` supplies the site's URL and publishable key; neither is copied into source. Account reads and updates always filter `user_id`. Only `resumes` rows are accessed, and no rows are deleted.

Account saves debounce 1.5 seconds, flush on page hide/hidden visibility, and retain local edits if the account request fails. Each first insert has a durable UUID before sending; retries use that same id and handle an already-completed insert without duplication. `remoteId`, account binding and a durable dirty flag keep subsequent updates and reload recovery consistent. `builder_json` contains the complete builder data, including template/page format, plus journey state. Existing rows without builder JSON offer the dashboard editor instead of a text import. `resumeToEditorText` is a pure function for the dashboard's text format, tested against its actual parser. The shared parser now accepts pipe-separated education dates and bold skill labels; other editor behavior is retained. The parser generation script is not present in this checkout, so preserve these two compatibility changes if regenerating that asset elsewhere.

The Download control shows the honest $1 price. `src/paywall.ts` is the single payment-mode configuration. The current stub dialog explicitly says payment is not connected and permits a free testing download. No payment SDK or endpoint is used. PDF and DOCX exports both require that dialog. JSON remains a free backup. Phase 2 must verify a paid order on a server before releasing an export.

PDF rendering, selectable text and DOCX export retain the upstream browser engines. Main-only layout, one-column sections, black text and title-only bold are enforced at import/render boundaries. Photos, icons, emojis, columns, arbitrary CSS and visual rich-text overrides are excluded. Resume fonts (Arimo, Tinos and Carlito), WebAssembly and libraries are bundled; UI fonts and branding come from the site's same-origin assets. Licenses remain at `/builder/licenses/`.

`e2e/smoke.mjs` runs sequentially at 390x844 and 1440x900. It walks all nine steps, checks keyboard contact entry, reloads, previews, stub-gated PDF/DOCX, student ordering and optional skips. It also keeps Phase A's section forms, sorting, import/export, font/style and multipage PDF checks. Account tests intercept every request on localhost and simulate adoption, updates, restoration, legacy rows and an outage. They do not access a live Supabase account. The deliberately simulated 503 is separately recognized; unexpected browser errors still fail. Artifacts are in ignored `e2e/out/`; install Playwright Chromium if needed (`npx playwright install chromium --only-shell`). Run builds and browser checks separately.

Still excluded: AI text generation, server rendering, public sharing, payment processing, server version history, cover letters and ATS analysis inside the builder. No text is invented for the user's resume. Original attribution and full dependency notices remain in `LICENSE-reactive-resume`, `NOTICE.md` and the built licenses directory.

Upstream diagnostic: PDF.js reports TrueType subset repair warnings (`loca` and font functions) from Forme. Canvas rendering, selectable extraction, fonts, title weights, reading order and page sizes are checked despite those warnings.
