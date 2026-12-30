// node redraw_samples.mjs BUNDLE FOLDER [ids]   draws every resume in FOLDER/in.json and role.json again with the engine's own "open a saved
// resume" path. No AI call: the words are the saved text, only the drawing is new. Called by redraw_samples.py.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const [bundle, dir, ...only] = process.argv.slice(2);
const noAi = () => { throw new Error('a redraw makes no AI calls'); };
const mod = new Function('require', 'Buffer', 'anthropicPost', 'anthropicText', 'cover4Fonts', fs.readFileSync(bundle, 'utf8'))(require, Buffer, noAi, () => '', {});
for (const e of ['in.json', 'role.json'].flatMap((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')))) {
  if (only.length && !only.includes(e.id)) continue;
  const r = await mod.resumeEngineV2.renderCachedResume(e.text, e.resume, 1, (q) => mod.renderResumeV2(q, 90000));
  if (!r) throw new Error(`${e.id}: the engine could not read the saved text`);
  fs.writeFileSync(`${dir}/${e.id}.pdf`, Buffer.from(r.resume_pdf_base64, 'base64'));
  fs.writeFileSync(`${dir}/${e.id}.docx`, Buffer.from(r.resume_docx_base64, 'base64'));
  console.log(e.id, r.file_names.resume.pdf);
}
