Portions derived from Reactive Resume, Copyright (c) 2026 Amruth Pillai, MIT

Upstream source: https://github.com/reactive-resume/reactive-resume (v6.1.2).
Original license preserved in LICENSE-reactive-resume.

The browser PDF worker, Forme adapter, resume primitives, resume schema, DOCX exporter, entry factory and sortable interactions are adapted from upstream. The local persistence, hash routing and trimmed English editor shell are this port.

## Bundled fonts

- Arimo Regular/Bold: SIL Open Font License 1.1; Copyright 2020 The Arimo Project Authors.
- Tinos Regular/Bold: Apache License 2.0; Digitized data copyright (c) 2010-2012 Google Corporation.
- Carlito Regular/Bold/Italic: SIL Open Font License 1.1; Copyright 2013 The Carlito Project Authors.
- Figtree Regular/Bold: SIL Open Font License 1.1.
- Newsreader Regular/Bold: SIL Open Font License 1.1.
- Gelasio Regular/Bold: SIL Open Font License 1.1.

Font files came from the versioned source URLs recorded in FONT-SOURCES.json. License texts are in public/fonts/. These font names have not been changed. UI uses same-origin Figtree and Newsreader from the site assets; PDFs embed static instances of the same families. Font source hashes and instance axes are recorded in FONT-SOURCES.json. No third-party icon artwork is bundled; the editor grip is a simple inline SVG.

## Production libraries (including transitive dependencies)

- @bramus/specificity 2.4.5: MIT
- @dnd-kit/accessibility 3.1.1: MIT
- @dnd-kit/core 6.3.1: MIT
- @dnd-kit/sortable 10.0.0: MIT
- @dnd-kit/utilities 3.2.2: MIT
- @formepdf/core 0.34.1: MIT
- @formepdf/react 0.34.1: MIT
- @formepdf/shared 0.34.1: MIT
- @pdf-lib/standard-fonts 1.0.0: MIT
- @pdf-lib/upng 1.0.1: MIT
- @react-pdf/stylesheet (vendored type definitions) 6.3.2: MIT
- @supabase/auth-js 2.120.0: MIT
- @supabase/functions-js 2.120.0: MIT
- @supabase/phoenix 0.4.5: MIT
- @supabase/postgrest-js 2.120.0: MIT
- @supabase/realtime-js 2.120.0: MIT
- @supabase/storage-js 2.120.0: MIT
- @supabase/supabase-js 2.120.0: MIT
- @types/node 26.6.12: MIT
- boolbase 1.0.0: ISC
- css-select 5.2.2: BSD-2-Clause
- css-tree 3.2.1: MIT
- css-what 6.2.2: BSD-2-Clause
- docx 9.16.2: MIT
- dom-serializer 2.0.0: MIT
- domelementtype 2.3.0: BSD-2-Clause
- domhandler 5.0.3: BSD-2-Clause
- domutils 3.2.2: BSD-2-Clause
- entities 4.5.0: BSD-2-Clause
- entities 8.1.0: BSD-2-Clause
- entities 6.0.1: BSD-2-Clause
- fast-png 8.0.0: MIT
- fflate 0.8.3: MIT
- harfbuzzjs 1.6.4: MIT
- iceberg-js 0.8.1: MIT
- iobuffer 6.0.2: MIT
- mdn-data 2.27.1: CC0-1.0
- nanoid 6.0.2: MIT
- node-html-parser 9.0.7: MIT
- nth-check 2.1.1: BSD-2-Clause
- pako 1.0.11: (MIT AND Zlib)
- parse5 7.3.0: MIT
- pdf-lib 1.17.1: MIT
- pdfjs-dist 6.5.438: Apache-2.0
- react 19.3.1: MIT
- react-dom 19.3.1: MIT
- react-reconciler 0.34.0: MIT
- scheduler 0.28.0: MIT
- source-map-js 1.3.0: BSD-3-Clause
- tslib 2.8.1: 0BSD
- tslib 2.8.1: 0BSD
- tslib 2.8.1: 0BSD
- tslib 2.8.1: 0BSD
- tslib 2.8.1: 0BSD
- tslib 1.14.1: 0BSD
- tslib 2.9.1: 0BSD
- undici-types 8.9.0: MIT
- uuid 13.0.0: MIT
- zod 4.6.7: MIT

Full license and NOTICE texts are copied from installed packages into ../builder/licenses/ by scripts/site.mjs. Dev tools are recorded in package-lock.json but are not included in this production list.
