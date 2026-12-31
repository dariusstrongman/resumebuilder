// resume_check_export.mjs: the PDF and the Word file of what the editor sent, drawn on this computer with the resume builder's own look code
// (builder-app/scripts/draw-node.mjs; the live files come from the server, which reads the same text). Then their words are read back.
//   (cd builder-app && npm ci --ignore-scripts) ; node scripts/test-resume-check.mjs --export sent.json ; node scripts/resume_check_export.mjs sent.json OUTDIR
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
const [input, out] = process.argv.slice(2), root = new URL('..', import.meta.url), require = createRequire(import.meta.url), at = (p) => new URL(p, root);
const RC = require('../assets/editor/resume-core.js').setLook(JSON.parse(readFileSync(at('assets/editor/look-spec.json'), 'utf8'))), sent = JSON.parse(readFileSync(input, 'utf8')), d = RC.cleanData(RC.textToResume(sent.resume_text)).data;
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'in.json'), JSON.stringify({ resume: { pageChoice: sent.page_pref, tailored: { name: d.name, headline: d.headline, contact: d.contact.join(' | '), summary: d.summary, experience: d.experience.map((j) => ({ role: j.title, org: j.company, location: j.location, dates: j.dates, bullets: j.bullets })), skills: d.competencies.map((t) => { const i = t.indexOf(': '); return { label: i > 0 ? t.slice(0, i) : 'Skills', items: i > 0 ? t.slice(i + 2) : t }; }), education: [] } } }));
execFileSync('node', ['scripts/draw-node.mjs', resolve(out, 'in.json'), resolve(out)], { cwd: at('builder-app'), stdio: 'inherit' });
const pdf = execFileSync('pdftotext', ['-layout', join(out, 'resume.pdf'), '-']).toString(), xml = execFileSync('unzip', ['-p', join(out, 'resume.docx'), 'word/document.xml']).toString(), word = xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '');
const flat = (t) => t.replace(/\s+/g, ' '), want = ['Trained 6 new hires on registers and store opening.', 'about 1,200 customer complaints a week']; let bad = 0;
const ok = (name, good) => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name); };
for (const w of want) { ok('PDF: ' + w, flat(pdf).includes(w)); ok('Word: ' + w, flat(word).includes(w)); }
const raw = execFileSync('python3', ['-c', 'import re,sys,zlib\nb=open(sys.argv[1],"rb").read()\nfor m in re.finditer(rb"stream\\r?\\n(.*?)endstream",b,re.S):\n  try: sys.stdout.buffer.write(zlib.decompress(m[1])+b"\\n")\n  except Exception: pass', join(out, 'resume.pdf')], { maxBuffer: 1e9 }).toString('latin1');
ok('Word: no green, no shading, no highlight', !/E4F4EA|1E7A46|w:highlight|w:shd/i.test(xml));
const colours = [...new Set([...raw.matchAll(/([\d.]+) ([\d.]+) ([\d.]+) (?:rg|RG)\b/g)].map((m) => m.slice(1, 4).map(Number).join(' ')))]; ok('PDF: only greys, no green (' + colours.join(', ') + ')', colours.length > 0 && colours.every((c) => { const v = c.split(' ').map(Number); return Math.max(...v) - Math.min(...v) < 0.02; }));
process.exit(bad ? 1 : 0);
