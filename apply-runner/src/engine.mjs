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
    if (!cache.has(id)) cache.set(id, sites.engineFiles(id, 'proof', 'auto-submit', 'auto-page').map((file) => fs.readFileSync(path.join(dir, file), 'utf8') + `\n//# sourceURL=${file}`));
    return cache.get(id);
  };
  return { ...sites, ...rules, ...gate, ...packet, scripts };
}
