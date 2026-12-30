// lines.mjs (12-30): a big file line by line, one piece of it in memory at a time. Keep numbers from a line, not cut-out strings: a cut-out keeps its whole line in memory.
import { createReadStream } from 'node:fs';
export async function* lines(file) {
  let rest = ''; for await (const piece of createReadStream(file, { encoding: 'utf8', highWaterMark: 1 << 20 })) { const all = (rest + piece).split('\n'); rest = all.pop(); for (const l of all) if (l) yield l; }
  if (rest) yield rest;
}
