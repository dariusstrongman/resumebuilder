// node tests/file-names.test.mjs : download names follow the engine's rule and never carry unsafe characters.
import fs from 'node:fs';
import vm from 'node:vm';
const ctx = vm.createContext({ URL });
vm.runInContext(fs.readFileSync(new URL('../assets/file-names.js', import.meta.url), 'utf8'), ctx);
const F = ctx.ATSFileNames, bad = [];
const eq = (what, got, want) => { if (got !== want) bad.push(`${what}: got ${got}, want ${want}`); };
const NAMES = { 'Marisol Tennant': 'Marisol-Tennant', 'DANIELLE R. PRUITT': 'Danielle-Pruitt', 'José Ángel Núñez': 'Jose-Nunez', 'Łukasz Żółć': 'Lukasz-Zolc', 'Søren Weiß': 'Soren-Weiss',
  'Ana de la Cruz': 'Ana-de-la-Cruz', 'Grace Lin, RN': 'Grace-Lin', 'Pruitt, Danielle': 'Danielle-Pruitt', 'William T. Hargrove III': 'William-Hargrove', 'Mary Smith-Jones': 'Mary-Smith-Jones',
  "Sean O'Brien": 'Sean-OBrien', 'Prince': 'Prince', '王小明': '', 'Иван Петров': '', 'محمد علي': '', '': '', 'Resume': '', 'a@b.com': '', '"><img src=x onerror=alert(1)>': null };
for (const [name, want] of Object.entries(NAMES)) {
  const got = F.fromName(name).resume.pdf;
  if (want !== null) eq(name, got, (want ? want + '-' : '') + 'Resume.pdf');
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*\.pdf$/.test(got)) bad.push('unsafe: ' + got);
}
const LINES = { 'Marisol Tennant\nWarehouse Supervisor\nOhio | m@example.com': 'Marisol-Tennant-', '\n\n**JOSÉ NÚÑEZ**\nCook': 'Jose-Nunez-', '王小明\n工程师': '', 'Warehouse Supervisor\nOhio | m@example.com': '',
  'PROFESSIONAL SUMMARY\nLed teams': '', 'Ohio | (614) 555-0100': '', 'Line Cook\n555-0100\nEXPERIENCE\nLine Cook, Diner': '', '': '', 'EXPERIENCE\nCook': '' };
for (const [text, want] of Object.entries(LINES)) eq(JSON.stringify(text.slice(0, 30)), F.forOrder({ resume_text: text }).cover_letter.docx, want + 'Cover-Letter.docx');
const given = { resume_text: 'Ann Other', file_names: { resume: { pdf: 'Jo-Lee-Resume.pdf', docx: 'x" onclick="1.docx' }, cover_letter: null } };
const g = F.forOrder(given);
eq('server name', g.resume.pdf, 'Jo-Lee-Resume.pdf'); eq('unsafe server name', g.resume.docx, 'Ann-Other-Resume.docx'); eq('missing server name', g.cover_letter.pdf, 'Ann-Other-Cover-Letter.pdf');
eq('nothing at all', F.forOrder(null).resume.pdf, 'Resume.pdf');
eq('stored link', F.storedLink('https://x.supabase.co/storage/v1/object/sign/saved-resumes/u/r/resume.pdf?token=abc.d', 'Jo-Lee-Resume.pdf'), 'https://x.supabase.co/storage/v1/object/sign/saved-resumes/u/r/resume.pdf?token=abc.d&download=Jo-Lee-Resume.pdf');
eq('other link', F.storedLink('https://example.com/a.pdf', 'A.pdf'), 'https://example.com/a.pdf');
for (const f of ['app.js', 'success.html', 'account.html', 'assets/tailor-progress.js', 'assets/editor/editor.js']) {
  if (/(?:download="|save\('|', ')(?:resume|cover_letter)\.(?:pdf|docx)/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'))) bad.push(f + ' still offers a fixed file name');
}
console.log(bad.join('\n') || 'file names ok'); process.exit(bad.length ? 1 : 0);
