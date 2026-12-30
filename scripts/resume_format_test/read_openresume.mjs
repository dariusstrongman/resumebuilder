// OpenResume's own parser, bundled from an unchanged clone of its repository (AGPL-3.0; none of its code is copied here).
//   node read_openresume.mjs CLONE NODE_MODULES LIST.json      NODE_MODULES must hold esbuild, pdfjs-dist 3.7.107, @reduxjs/toolkit, react and react-redux
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [clone, mods, list] = process.argv.slice(2);
const require = createRequire(join(mods, 'x.js'));
const tmp = mkdtempSync(join(tmpdir(), 'or-')), out = join(tmp, 'bundle.cjs'), worker = join(tmp, 'worker.cjs');
// In a browser this import gives the worker's address. In Node, pdf.js wants the worker's file path instead.
writeFileSync(worker, 'module.exports = ' + JSON.stringify(join(mods, 'pdfjs-dist/legacy/build/pdf.worker.js')));
await require('esbuild').build({
  entryPoints: [join(clone, 'src/app/lib/parse-resume-from-pdf/index.ts')], bundle: true, platform: 'node', format: 'cjs', outfile: out, logLevel: 'error',
  external: ['canvas'],
  nodePaths: [mods],
  alias: { lib: join(clone, 'src/app/lib'), 'pdfjs-dist/build/pdf.worker.entry': worker, 'pdfjs-dist': join(mods, 'pdfjs-dist/legacy/build/pdf.js') },
});
// pdf.js 3 asks for these drawing classes at load time in Node. Reading text never uses them.
globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {};
const { parseResumeFromPdf } = require(out);
console.log = console.warn = () => {};
for (const [f, o] of JSON.parse(readFileSync(list))) {
  writeFileSync(o, JSON.stringify(await parseResumeFromPdf(pathToFileURL(f).href), null, 1));
}
process.exit(0);
