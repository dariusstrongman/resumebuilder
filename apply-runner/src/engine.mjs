import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// The extension's own files, as extension/build.py writes them. The runner has no form reader, matcher, filler or gate of its own.
export async function loadEngine(dir) {
  const at = (name) => pathToFileURL(path.join(dir, 'apply', name)).href;
  const [sites, rules, gate, packet] = await Promise.all(['sites.js', 'rules.js', 'gate.js', 'packet.js'].map((name) => import(at(name))));
  const cache = new Map();
  // the scripts for one page, in the order the extension puts them there
  const scripts = (id) => {
    if (!cache.has(id)) {
      const all = sites.engineFiles(id, 'proof', 'auto-submit', 'auto-page').map((file) => fs.readFileSync(path.join(dir, file), 'utf8') + `\n//# sourceURL=${file}`);
      all.splice(-1, 0, fs.readFileSync(path.join(import.meta.dirname, 'page-more.js'), 'utf8') + '\n//# sourceURL=page-more.js');   // between the filler and the script that runs the page
      cache.set(id, all);
    }
    return cache.get(id);
  };
  // only what reads a form: nothing in it fills in or sends by itself (form-look.mjs)
  const reader = (id) => sites.engineFiles(id).map((file) => fs.readFileSync(path.join(dir, file), 'utf8') + `\n//# sourceURL=${file}`);
  return { ...sites, ...rules, ...gate, ...packet, scripts, reader };
}
