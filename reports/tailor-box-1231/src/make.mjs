// make.mjs: one file out of what take.mjs kept, box.css and box.js.   node make.mjs taken.json
import { readFileSync, writeFileSync } from 'node:fs';
const here = (f) => new URL(f, import.meta.url), text = (f) => readFileSync(here(f), 'utf8'), d = JSON.parse(readFileSync(process.argv[2], 'utf8')), font = readFileSync(here('../../../assets/fonts/figtree.woff2')).toString('base64');
const css = [], seen = new Set();      // every sheet once, in the page's own order
for (const k of ['proDone1440', 'pro1440', 'free1440']) for (const s of d.pages[k].sheets) { const id = s.startsWith('inline:') ? s : s.replace(/^http:..[^/]+/, ''); if (seen.has(id)) continue; seen.add(id); css.push(id.startsWith('inline:') ? id.slice(7) : d.css[id]); }
const sheet = css.join('\n').replace(/@font-face\s*{[^}]*newsreader[^}]*}/gi, '').replace(/url\(\/assets\/fonts\/figtree\.woff2\)/g, `url(data:font/woff2;base64,${font})`);
const calm = (h) => h && h.replace(/ href="[^"]*"/g, ' href="#"').replace(/ target="_blank"/g, '').replace(/ data-now="[^"]*"/g, '').replace(/00000000-0000-4000-8000-\d+/g, (x) => x.slice(-4)).replace(/<!--.*?-->/gs, '');
const pages = {}; for (const [k, p] of Object.entries(d.pages)) pages[k] = { html: p.html, body: p.body, inner: calm(p.inner), other: calm(p.other) };
const until = /until ([A-Z][a-z]{2} \d+)/.exec(d.pages.out1440.inner)[1], js = (x) => JSON.stringify(x).replace(/</g, '\\u003c');
const frame = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jobs</title><style>${sheet}</style><style>${text('box.css')}</style></head><body><script>window.LIVE=${js({ pages, until, text: d.text, made: d.made, file: 'Marisol-Vega-Resume.pdf' })}</script><script>${text('box.js')}</script></body></html>`;
writeFileSync(here('../index.html'), text('bar.html').replace('/*FONT*/', () => font).replace('/*FRAME*/', () => js(frame))); console.log('index.html', Math.round(readFileSync(here('../index.html')).length / 1024) + ' KB');
