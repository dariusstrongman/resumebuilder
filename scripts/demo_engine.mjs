// demo_engine.mjs: the finished files of the demo (scripts/demo_all.mjs, demo_week.mjs) in the look of the live site. The numbers are measured on files the live resume and letter engines
// made from made-up words: sizes, grays, lines, gaps and the order of the saved text. When their look changes, measure again; never draw a look of our own here.
//   resumeText(d), letterText(d)      the words the way they are saved      resumePdf(text), letterPdf(text), resumeDocx(text), letterDocx(text)      the files      fileNames(name)
import { deflateRawSync, crc32 } from 'node:zlib';
import { WIDE } from './dash_people.mjs';
const INK = '202020', GRAY = '484848', RULE = 'D1D1D1';
/** d: { name, headline, contact, summary, jobs: [{ role, org, place, dates, bullets }], skills: [[label, items]], education: [{ degree, school, place, dates }] } */
export const resumeText = (d) => [d.name.toUpperCase(), d.headline.toUpperCase(), d.contact, '', '', 'PROFESSIONAL SUMMARY', d.summary, '', 'PROFESSIONAL EXPERIENCE',
  ...d.jobs.flatMap((j) => [`**${j.role}** | ${[j.org, j.place].filter(Boolean).join(' | ')}\t${j.dates}`, ...j.bullets.map((x) => '* ' + x)]), '', 'SKILLS', ...d.skills.map(([a, b]) => a + ': ' + b), '', 'EDUCATION', ...d.education.map((e) => `**${e.degree}** | ${[e.school, e.place].filter(Boolean).join(' | ')}\t${e.dates}`)].join('\n');
/** d: { name, contact, company, date, paragraphs } */
export function letterText(d) {
  const [phone, mail, rest] = pick(d.contact); return [d.name.toUpperCase(), 'Hiring Team', d.company, d.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }), 'Dear Hiring Team,', ...d.paragraphs, 'Best regards,', d.name, phone, ...rest, mail].filter(Boolean).join('\n');
}
function pick(contact) { const all = String(contact).split(' | '), mail = all.find((x) => /@/.test(x)) || '', phone = all.find((x) => x !== mail && /\d{3}.*\d{4}/.test(x)) || ''; return [phone, mail, all.filter((x) => x !== mail && x !== phone)]; }
export function fileNames(name) { const own = String(name || '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''), a = own ? own + '-Resume' : 'Resume', b = own ? own + '-Cover-Letter' : 'Cover-Letter'; return { resume: { pdf: a + '.pdf', docx: a + '.docx' }, cover_letter: { pdf: b + '.pdf', docx: b + '.docx' } }; }

// ---- what the saved words say, read back
const ours = (text) => { const [head, rest] = String(text).split('\n\n\n'); return rest !== undefined && head.split('\n').length <= 3; };
function resumeRows(text) {
  const [head, rest] = text.split('\n\n\n'), top = head.split('\n'), rows = [], name = top.shift() || '', contact = top.pop() || '', headline = top.shift() || ''; let part = '';
  for (const l of rest.split('\n')) {
    if (!l.trim()) continue; const job = /^\*\*(.+?)\*\*(?: \| ([^\t]*))?(?:\t(.*))?$/.exec(l);
    if (l === l.toUpperCase() && !/^[*\d]/.test(l) && /[A-Z]{3}/.test(l)) { part = l; rows.push({ k: 'head', t: l }); } else if (job) rows.push({ k: 'job', t: job[1], more: job[2] ? ' | ' + job[2] : '', dates: job[3] || '' });
    else if (/^[*-] /.test(l)) rows.push({ k: 'bullet', t: l.slice(2) }); else if (/SKILLS/.test(part) && /^[^:]{2,30}: /.test(l)) rows.push({ k: 'skill', label: l.slice(0, l.indexOf(':') + 1), t: l.slice(l.indexOf(':') + 2) }); else rows.push({ k: 'text', t: l });
  }
  return { name, headline, contact, rows };
}
function letterRows(text) {
  const l = text.split('\n'), end = l.lastIndexOf('Best regards,'), at = l.findIndex((x) => /^Dear /.test(x)), foot = l.slice(end + 2), [phone, mail, rest] = pick(foot.join(' | '));
  return { name: l[0], contact: [...rest, phone, mail].filter(Boolean).join(' | '), to: l[1], company: at > 3 ? l[2] : '', date: l[at - 1], dear: l[at], paragraphs: l.slice(at + 1, end), bye: l[end], sign: l[end + 1] };
}
const isLetter = (text) => /\nDear [^\n]+\n/.test(text) && /\nBest regards,\n/.test(text);

// ---- PDF, one letter page
const plain = (t) => String(t).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\x20-\x7e\x95\xa1-\xff]/g, ' ');
const wide = (t, z, b) => [...plain(t)].reduce((n, c) => n + (WIDE[b ? 1 : 0][c.charCodeAt(0) - 32] || 556), 0) * z / 1000;
const rgb = (c) => [0, 2, 4].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
function wrap(t, z, room) { const out = []; let l = ''; for (const w of plain(t).split(/\s+/)) { if (l && wide(l + ' ' + w, z) > room) { out.push(l); l = w; } else l += (l ? ' ' : '') + w; } return l ? [...out, l] : out; }
const pen = () => { const out = []; return { out, put: (t, x, y, z, b = false, c = INK) => out.push(`${rgb(c)} rg BT /${b ? 'B' : 'R'} ${z.toFixed(2)} Tf ${x.toFixed(2)} ${(792 - y).toFixed(2)} Td (${plain(t).replace(/[\\()]/g, '\\$&')}) Tj ET`), line: (x, y, x2) => out.push(`${rgb(RULE)} RG 0.5 w ${x.toFixed(2)} ${(792 - y).toFixed(2)} m ${x2.toFixed(2)} ${(792 - y).toFixed(2)} l S`) }; };
const mid = (p, t, y, z, b, c) => p.put(t, (612 - wide(t, z, b)) / 2, y, z, b, c), fit = (t, z, b, room, least) => { while (z > least && wide(t, z, b) > room) z -= .5; return z; };
function pdf(body) {
  const font = (n) => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`, parts = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /R 5 0 R /B 6 0 R >> >> >>', `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, font('Helvetica'), font('Helvetica-Bold')];
  let s = '%PDF-1.4\n'; const at = parts.map((p, i) => { const n = s.length; s += `${i + 1} 0 obj\n${p}\nendobj\n`; return n; }), x = s.length; return Buffer.from(s + `xref\n0 7\n0000000000 65535 f \n${at.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size 7 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`, 'latin1');
}
// the gap above a line, by what stood before it, at 13 points
const GAP = { first: 41.9, head: 24.8, jobBullet: 21.5, bullet: 21.55, job: 30.4, skill: 21.6, text: 18.1, section: 43.1 };
function resumePage(d, size) {
  const r = size / 13, X = size < 11 ? 46 : 68.4, R = 612 - X, p = pen(), label = Math.max(0, ...d.rows.filter((x) => x.k === 'skill').map((x) => wide(x.label, size))) + 14.4 * r; let y = 75.5, was = 'first';
  mid(p, d.name, y, fit(d.name, 28.5, true, R - X, 18), true); if (d.headline) mid(p, d.headline, y += 27.8, fit(d.headline, 11, true, R - X, 8), true); mid(p, d.contact, y += d.headline ? 18.5 : 24, fit(d.contact, 10.5, false, R - X, 7.5), false, GRAY);
  for (const x of d.rows) {
    const gap = was === 'first' ? GAP.first : x.k === 'head' ? GAP.section : was === 'head' ? GAP.head : x.k === 'bullet' ? (was === 'job' ? GAP.jobBullet : GAP.bullet) : x.k === 'job' ? (was === 'bullet' ? GAP.job : GAP.skill) : x.k === 'skill' ? GAP.skill : GAP.text; y += gap * r;
    if (x.k === 'head') { p.put(x.t, X, y, 12.5 * r, true); p.line(X, y + 4.9 * r, R); }
    else if (x.k === 'job') {
      const z = 12.5 * r, a = wide(x.t, size, true), dates = wide(x.dates, z, true); p.put(x.t, X, y, size, true); p.put(x.dates, R - dates, y, z, true, GRAY);
      if (X + a + wide(x.more, z) + dates + 8 <= R) p.put(x.more, X + a, y, z, false, GRAY); else for (const l of wrap(x.more.replace(/^ \| /, ''), z, R - X)) p.put(l, X, y += GAP.text * r, z, false, GRAY);
    } else {
      const left = X + (x.k === 'bullet' ? 12.1 * r : x.k === 'skill' ? label : 0); if (x.k === 'bullet') p.put('\x95', X, y, size); if (x.k === 'skill') p.put(x.label, X, y, size, false, GRAY);
      wrap(x.t, size, R - left).forEach((l, i) => p.put(l, left, i ? y += GAP.text * r : y, size));
    }
    was = x.k;
  }
  return { y, body: p.out.join('\n') };
}
export function resumePdf(text) { const d = resumeRows(text); let a; for (let z = 13; z >= 8; z -= .25) { a = resumePage(d, z); if (a.y <= 746) break; } return pdf(a.body); }
export function letterPdf(text) {
  const d = letterRows(text), X = 66.1, room = 612 - 2 * X; let p;
  for (const [z, L] of [[12, 17], [11.5, 15.6], [11, 14.6], [10.5, 13.4]]) {
    p = pen(); let y = 75; mid(p, d.name, y, fit(d.name, 26, true, room, 20), true); mid(p, d.contact, y += 19.8, fit(d.contact, 10, false, room, 8), false, GRAY); p.put(d.date, X, y += 42, z); p.put(d.to, X, y += 2 * L, z, true); if (d.company) p.put(d.company, X, y += L, z); p.put(d.dear, X, y += 2 * L, z);
    for (const t of d.paragraphs) { y += L + 11; wrap(t, z, room).forEach((l, i) => p.put(l, X, i ? y += L : y, z)); } p.put(d.bye, X, y += L + 11, z); p.put(d.sign, X, y += L + 16, z); if (y < 747) break;
  }
  return pdf(p.out.join('\n'));
}

// ---- Word, a small real file: three parts in a zip
function word(rows, side, top = 50) {
  const x = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), run = ([t, z, b, c]) => `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${b ? '<w:b/>' : ''}<w:color w:val="${c || INK}"/><w:sz w:val="${Math.round(z * 2)}"/></w:rPr>${t === '\t' ? '<w:tab/>' : `<w:t xml:space="preserve">${x(t)}</w:t>`}</w:r>`;
  const body = rows.map((r) => `<w:p><w:pPr>${r.rule ? `<w:pBdr><w:bottom w:val="single" w:sz="4" w:space="2" w:color="${RULE}"/></w:pBdr>` : ''}${r.tab ? `<w:tabs><w:tab w:val="${r.right ? 'right' : 'left'}" w:pos="${Math.round(r.tab * 20)}"/></w:tabs>` : ''}<w:spacing w:before="${Math.round((r.before || 0) * 20)}" w:after="${Math.round((r.after || 0) * 20)}" w:line="${Math.round(r.line * 20)}" w:lineRule="exact"/>${r.hang ? `<w:ind w:left="${Math.round(r.hang * 20)}" w:hanging="${Math.round(r.hang * 20)}"/>` : ''}${r.mid ? '<w:jc w:val="center"/>' : ''}</w:pPr>${r.runs.map(run).join('')}</w:p>`).join('');
  const parts = [['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="${top * 20}" w:right="${Math.round(side * 20)}" w:bottom="800" w:left="${Math.round(side * 20)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`]];
  const files = [], list = []; let off = 0;
  for (const [n, text] of parts) { const name = Buffer.from(n), raw = Buffer.from(text), z = deflateRawSync(raw), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc32(raw);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(sum, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); h.copy(c, 10, 8, 30); c.writeUInt32LE(off, 42); files.push(h, name, z); list.push(c, name); off += 30 + name.length + z.length; }
  const dir = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(3, 8); end.writeUInt16LE(3, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(off, 16); return Buffer.concat([...files, dir, end]);
}
export function resumeDocx(text) {
  const d = resumeRows(text); let z = 13; while (z > 8 && resumePage(d, z).y > 740) z -= .25; const r = z / 13, X = z < 11 ? 46 : 68.4, W = 612 - 2 * X, L = 18.1 * r, label = Math.max(0, ...d.rows.filter((x) => x.k === 'skill').map((x) => wide(x.label, z))) + 14.4 * r;
  const rows = [{ mid: true, line: 34, runs: [[d.name, fit(d.name, 28.5, true, W, 18), true]] }, ...(d.headline ? [{ mid: true, before: 5, line: 14, runs: [[d.headline, fit(d.headline, 11, true, W, 8), true]] }] : []), { mid: true, before: 4, line: 14, runs: [[d.contact, fit(d.contact, 10.5, false, W, 7.5), false, GRAY]] }]; let was = '';
  for (const x of d.rows) {
    if (x.k === 'head') rows.push({ rule: true, before: 24 * r, after: 5 * r, line: L, runs: [[x.t, 12.5 * r, true]] });
    else if (x.k === 'job') rows.push({ tab: W, right: true, before: was === 'bullet' ? 12.3 * r : was === 'job' ? 3.5 * r : 0, line: L, runs: [[x.t, z, true], [x.more, 12.5 * r, false, GRAY], ['\t', z], [x.dates, 12.5 * r, true, GRAY]] });
    else if (x.k === 'bullet') rows.push({ tab: 12.1 * r, hang: 12.1 * r, before: 3.45 * r, line: L, runs: [['\u2022', z], ['\t', z], [x.t, z]] });
    else if (x.k === 'skill') rows.push({ tab: label, hang: label, before: was === 'skill' ? 3.5 * r : 0, line: L, runs: [[x.label, z, false, GRAY], ['\t', z], [x.t, z]] }); else rows.push({ line: L, runs: [[x.t, z]] });
    was = x.k;
  }
  return word(rows, X, 46);
}
export function letterDocx(text) {
  const d = letterRows(text), row = (t, before = 0, more = {}) => ({ before, line: 17, runs: [[t, more.z || 12, more.b, more.c]], ...more });
  return word([row(d.name, 0, { mid: true, z: 26, b: true, line: 31.2 }), row(d.contact, 4, { mid: true, z: 10, c: GRAY, line: 12 }), row(d.date, 28), row(d.to, 17, { b: true }), ...(d.company ? [row(d.company)] : []), row(d.dear, 17), ...d.paragraphs.map((t) => row(t, 11)), row(d.bye, 11), row(d.sign, 16)], 66);
}
/** the file of any saved words: a letter, one of our resumes, or null for words that came from somewhere else */
export const pdfFor = (text) => isLetter(text) ? letterPdf(text) : ours(text) ? resumePdf(text) : null;
export const docxFor = (text) => isLetter(text) ? letterDocx(text) : ours(text) ? resumeDocx(text) : word(String(text || '').split('\n').map((l) => { const t = l.replace(/\*\*/g, '').replace(/^[-*] /, '\u2022 '), head = /^[A-Z][A-Z &]{4,}$/.test(l); return { before: head ? 8 : 0, line: 14, runs: [[t, 10.5, head || /^\*\*/.test(l)]] }; }), 50);
