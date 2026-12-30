// test-late-pdf.mjs (12-30): a finished order with both files, Word only, PDF only and neither, on every page that shows it: the page after paying
// (success.html), the sheet on /tailor/ and the older box of app.js. No button may promise a PDF that is not there, and no page makes one itself.
// The server is answered here, all other addresses are refused, and nothing is bought. Invented people only.
// Run: node scripts/test-late-pdf.mjs [--shots DIR]      Chromium and WebKit, 390 and 1440, side by side; exit 1 on any failure
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright'), ROOT = fileURLToPath(new URL('..', import.meta.url)), at = process.argv.indexOf('--shots'), SHOTS = at > 0 ? process.argv[at + 1] : ''; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0; const ok = (name, good, seen) => { count++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } };
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain' };
const site = createServer((q, s) => { let f = join(ROOT, normalize(decodeURIComponent(q.url.split('?')[0]))); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); if (!existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream' }); s.end(readFileSync(f)); });
await new Promise((y) => site.listen(0, '127.0.0.1', y)); const URL0 = 'http://127.0.0.1:' + site.address().port;
const PDF = readFileSync(join(ROOT, 'tests/papers/one-page.pdf')).toString('base64'), WORD = 'UEsDBA==', TEXT = readFileSync(join(ROOT, 'tests/papers/one-page.txt'), 'utf8');
const COMING = 'Your PDF is taking a little longer. Your Word file is ready now. You don\u2019t need to do anything: we email the PDF to you as soon as it\u2019s done.', LATER = 'The PDF can\u2019t be made right now. Your Word file is ready. Try again in a few minutes for the PDF.';
const base = { resume_text: TEXT, email: 'riley@example.com' };
const CASES = {
  both: { ...base, resume_pdf_base64: PDF, resume_docx_base64: WORD }, 'both and a letter': { ...base, resume_pdf_base64: PDF, resume_docx_base64: WORD, cover_letter_text: 'Dear team, thank you.', cover_pdf_base64: PDF, cover_docx_base64: WORD },
  'word only, the server of today': { ...base, resume_docx_base64: WORD }, 'word only, empty field': { ...base, resume_pdf_base64: '', resume_docx_base64: WORD },
  'word only, by email': { ...base, resume_docx_base64: WORD, pdf_delayed: true, pdf_email: true, pdf_notice: COMING }, 'word only, not by email': { ...base, resume_docx_base64: WORD, pdf_delayed: true, pdf_email: false, pdf_notice: LATER },
  'word only, by email, two names': { ...base, resume_docx_base64: WORD, pdf_delayed: true, pdf_notice: COMING },
  'word only and a letter': { ...base, resume_docx_base64: WORD, cover_letter_text: 'Dear team, thank you.', cover_pdf_base64: PDF, cover_docx_base64: WORD }, 'pdf only': { ...base, resume_pdf_base64: PDF }, neither: { ...base }
};
const NOTE = { 'word only, by email': COMING, 'word only, by email, two names': COMING, neither: 'Your files aren\u2019t ready yet. All the words of your resume are on this page. Need the files? Write to contact@atshack.com.' };
async function run(type, width) {
  const b = await type.launch(), me = `${type.name()} ${width} `;
  for (const [name, answer] of Object.entries(structuredClone(CASES))) for (const page of ['success', 'sheet', 'box']) {
    const n = me + page + ', ' + name + ': ', c = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, deviceScaleFactor: 2, timezoneId: 'America/Chicago' });
    let asked = 0; const outside = [], errs = [];
    await c.route('**/*', (r) => {
      const u = r.request().url(); if (u.startsWith(URL0) || /^(data|blob|about):/.test(u)) return r.continue();
      if (/\/webhook\/resume-tailor$/.test(u)) { const m = JSON.parse(r.request().postData() || '{}').mode; if (m === 'fulfill') asked++; else if (m !== 'pack_status' && m !== 'grade') outside.push('order: ' + m); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: JSON.stringify(m === 'fulfill' ? answer : {}) }); }
      if (/stripe\.com/.test(u)) outside.push(u); return r.abort();
    });
    const p = await c.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('popup', () => outside.push('a new window')); p.on('dialog', (d) => { outside.push('a dialog'); d.dismiss(); });
    await p.addInitScript(() => { window.print = () => { window.__printed = 1; }; });
    try {
      let host, press;
      if (page === 'success') { await p.goto(URL0 + '/success.html?session_id=cs_test_invented0000'); await p.waitForSelector('#downloadBtns #copyBtn', { timeout: 15000 }); host = '#downloadBtns'; press = '#success'; }
      else if (page === 'sheet') {
        await p.goto(URL0 + '/tailor/'); await p.evaluate(async (a) => { const v = [...performance.getEntriesByType('resource')].map((e) => e.name).find((u) => /tailor-progress\.js/.test(u)), m = await import(v); m.showWorkspaceProgress({ resume: a.resume_text, job_posting: 'A job at Maple & Main, invented words only.' }, false).done(a); }, answer);
        await p.waitForSelector('.tailor-progress[data-done]', { timeout: 15000 }); host = '.tp-downloads'; press = '.tailor-progress';
      } else { await p.goto(URL0 + '/tailor/'); await p.evaluate((a) => { document.body.insertAdjacentHTML('beforeend', '<button id="submitBtn_"></button><div id="resultArea"><div id="resultContent"></div></div>'); window.resetBtn = () => {}; window.showResult(a); }, answer); host = press = '#resultContent'; }
      await p.waitForTimeout(700);
      const got = await p.evaluate(([h, w]) => { const seen = (e) => !!e.getClientRects().length; return { links: [...document.querySelectorAll(h + ' a[download]')].filter(seen).map((a) => [a.textContent.trim().toLowerCase(), a.download]), pdfWords: [...document.querySelectorAll(h + ' button, ' + h + ' a:not([download])')].filter((e) => seen(e) && /pdf/i.test(e.textContent)).map((e) => e.textContent), text: document.querySelector(w).innerText.replace(/\s+/g, ' '), wide: document.documentElement.scrollWidth - innerWidth, first: (document.querySelector(h + ' a[download]') || {}).className || '' }; }, [host, press]);
      const want = [answer.resume_pdf_base64 && 'download resume pdf', answer.resume_docx_base64 && 'download resume word', ...(page === 'box' ? [answer.cover_pdf_base64 && 'download cover letter pdf'] : [answer.cover_pdf_base64 && 'download letter pdf', answer.cover_docx_base64 && 'download letter word'])].filter(Boolean);
      ok(n + 'only the files that are there', JSON.stringify(got.links.map((x) => x[0])) === JSON.stringify(want) && got.links.every(([w, f]) => f.endsWith(/pdf/.test(w) ? '.pdf' : '.docx')), got.links); ok(n + 'no other button says PDF', !got.pdfWords.filter((x) => !(x === 'Open PDF' && (answer.resume_pdf_base64 || answer.cover_pdf_base64))).length, got.pdfWords);
      const note = answer.resume_pdf_base64 ? '' : NOTE[name] || LATER; ok(n + 'says so in plain words', note ? got.text.includes(note) : !/PDF can|PDF is taking|aren\u2019t ready/.test(got.text), got.text.slice(0, 400));
      ok(n + 'an email is promised only when the server does', /email the PDF/.test(got.text) === (answer.pdf_notice === COMING)); if (name === 'neither') ok(n + 'nothing to download, nothing sent', !/Download (?:below|your files)|sent to/i.test(page === 'box' ? '' : got.text), got.text.slice(0, 300));
      if (!answer.resume_pdf_base64) { const last = TEXT.replace(/\*\*|\t/g, ' ').trim().split('\n').pop().replace(/^[-*]\s*/, '').replace(/\s+/g, ' ').trim().slice(0, 40); ok(n + 'the whole resume can be read', got.text.includes(last) && !/no preview/.test(got.text), [last, got.text.slice(-200)]); }
      ok(n + 'nothing wider than the screen', got.wide <= 1, got.wide); if (page === 'success' && answer.resume_docx_base64) ok(n + 'the first file is the main button', !/--light/.test(got.first), got.first);
      if (page === 'success' && answer.resume_docx_base64 && !answer.resume_pdf_base64) { const r = await p.locator('#pdfRetry').count(); ok(n + 'Try again only when it does not come by email', r === (answer.pdf_notice === COMING ? 0 : 1), r); }
      if (SHOTS && type.name() === 'chromium' && (/^word only, (by email$|the)/.test(name) || name === 'neither')) await p.screenshot({ path: join(SHOTS, `${width}-${page}-${name.replace(/[ ,]+/g, '-')}.png`) });
      if (page === 'success' && name === 'word only, not by email') { const before = asked; answer.resume_pdf_base64 = PDF; await p.click('#pdfRetry'); await p.waitForSelector('#downloadBtns a[download$=".pdf"]', { timeout: 15000 }); delete answer.resume_pdf_base64; ok(n + 'Try again brings the PDF', asked === before + 1 && await p.locator('#pdfNote').isHidden(), asked); }
      ok(n + 'no print, no window, no order, no Stripe', !outside.length && !(await p.evaluate(() => window.__printed)), outside); ok(n + 'no script errors', !errs.filter((e) => !/supabase/i.test(e)).length, errs);
    } catch (e) { ok(n + 'finished', false, String(e.message)); }
    await c.close();
  }
  await b.close();
}
await Promise.all([pw.chromium, pw.webkit].flatMap((t) => [390, 1440].map((w) => run(t, w).catch((e) => ok(t.name() + ' ' + w + ' can run here', false, e.message)))));
site.close(); console.log(`test-late-pdf: ${count - bad} of ${count}` + (bad ? '' : ', ALL PASS')); process.exit(bad ? 1 : 0);
