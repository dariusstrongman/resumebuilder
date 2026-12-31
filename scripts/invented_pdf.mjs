// invented_pdf.mjs (12-30): a plain PDF made from the words of an invented resume, so the test server's file shows the same person as the page. Letter size, Helvetica, as many pages as it takes. No outside part.
const W = 612, H = 792, X = 50, WIDE = { b: 0.56, r: 0.5 };
const code = (t) => t.replace(/\u2022/g, '\x95').replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[^\x20-\xff]/g, '?').replace(/[\\()]/g, '\\$&');
export function pdfOf(words) {
  const pages = []; let out = [], y = H - 54, n = 0; const turn = () => { pages.push(out); out = []; y = H - 54; };
  const put = (t, size, bold, x, gap = 1.36) => { if (y < 54) turn(); out.push(`BT /${bold ? 'B' : 'R'} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${code(t)}) Tj ET`); y -= size * gap; }, wide = (t, size, bold) => t.length * size * (bold ? WIDE.b : WIDE.r);
  const wrap = (t, size, bold, x) => { let line = ''; for (const w of t.split(' ')) { if (line && wide(line + ' ' + w, size, bold) > W - X - x) { put(line, size, bold, x); line = w; } else line += (line ? ' ' : '') + w; } if (line) put(line, size, bold, x); };
  for (const raw of String(words || '').split(/\r?\n/)) {
    const t = raw.replace(/\*\*/g, '').trim(); if (!t) { y -= 4; continue; } n++; const mid = (size, bold) => Math.max(X, (W - wide(t, size, bold)) / 2), caps = t === t.toUpperCase() && /[A-Z]{3}/.test(t), bullet = /^[-*\u2022]\s+(.*)$/.exec(t), two = raw.replace(/\*\*/g, '').split(/\t+/).map((x) => x.trim()).filter(Boolean);
    if (n === 1) { put(t, 21, true, mid(21, true), 1.3); continue; } if (n < 5 && (/@|\||\d{3}/.test(t) || n === 2 && t.length < 60 && !/^(EXPERIENCE|EDUCATION|SKILLS|SUMMARY|PROFESSIONAL)/.test(t))) { put(t, 9.5, caps, mid(9.5, caps)); continue; }
    if (caps && t.length < 60) { y -= 7; put(t, 10.5, true, X); out.push(`0.6 w ${X} ${(y + 10).toFixed(1)} m ${W - X} ${(y + 10).toFixed(1)} l S`); y -= 4; continue; }
    if (bullet) { put('\u2022', 9.5, false, X + 6); y += 9.5 * 1.36; wrap(bullet[1], 9.5, false, X + 17); continue; } if (two.length === 2) { const at = y; wrap(two[0], 9.8, true, X); const low = y; y = at; put(two[1], 9.5, true, W - X - wide(two[1], 9.5, true)); y = low; continue; } wrap(t, 9.5, false, X);
  }
  turn(); const obj = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => 5 + i * 2 + ' 0 R').join(' ')}] >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  pages.forEach((p, i) => { const s = p.join('\n'); obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`, `<< /Length ${Buffer.byteLength(s, 'latin1')} >>\nstream\n${s}\nendstream`); });
  let pdf = '%PDF-1.4\n'; const at = []; obj.forEach((o, i) => { at.push(Buffer.byteLength(pdf, 'latin1')); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = Buffer.byteLength(pdf, 'latin1'); pdf += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map((a) => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}
