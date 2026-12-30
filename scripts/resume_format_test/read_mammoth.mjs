// mammoth, raw text: node read_mammoth.mjs MAMMOTH_DIR LIST.json
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const [dir, list] = process.argv.slice(2);
const mammoth = createRequire(import.meta.url)(dir);
for (const [f, out] of JSON.parse(readFileSync(list))) writeFileSync(out, (await mammoth.extractRawText({ path: f })).value);
