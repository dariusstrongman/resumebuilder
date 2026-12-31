// lines.mjs (12-30): a big file line by line, one piece of it in memory at a time. Keep numbers from a line, not cut-out strings: a cut-out keeps its whole line in memory.
// A name that ends in .gz is packed: the whole country is 5.6 GB open and about a fifth of that packed, and GitHub's machine has 14 GB for everything.
import { createReadStream, createWriteStream } from 'node:fs';
import { createGunzip, createGzip } from 'node:zlib';
export async function* lines(file) {
  const raw = createReadStream(file, { highWaterMark: 1 << 20 }), from = file.endsWith('.gz') ? raw.pipe(createGunzip({ chunkSize: 1 << 20 })) : raw; raw.on('error', (e) => from.destroy(e)); from.setEncoding('utf8');
  let rest = ''; for await (const piece of from) { const all = (rest + piece).split('\n'); rest = all.pop(); for (const l of all) if (l) yield l; }
  if (rest) yield rest;
}
/** put(line) waits when the disk is behind; end() is done when the file is whole. */
export function writer(file, packed) {
  const disk = createWriteStream(file), to = packed ? createGzip({ level: 4 }) : disk; if (packed) to.pipe(disk);
  return { put: async (l) => { if (!to.write(l + '\n')) await new Promise((r) => to.once('drain', r)); }, end: () => new Promise((yes, no) => { disk.on('close', yes); disk.on('error', no); to.end(); }) };
}
