// pdf.js, plain text in the order it gives: node read_pdfjs.mjs PDFJS_DIR LIST.json   (LIST = [[file, out], ...])
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const [dir, list] = process.argv.slice(2);
const pdfjs = await import(pathToFileURL(join(dir, 'legacy/build/pdf.mjs')));
for (const [f, out] of JSON.parse(readFileSync(list))) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(f)), verbosity: 0, standardFontDataUrl: join(dir, 'standard_fonts/') }).promise;
  let t = '';
  for (let i = 1; i <= doc.numPages; i++) t += (await (await doc.getPage(i)).getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n';
  writeFileSync(out, t);
}
