// test-ready-line.mjs: the small "Ready to send" line where a finished resume is handed over: the Tailor window and the page after paying.
// It stands there only when all six checks hold. Invented people, nothing leaves this computer.   node scripts/test-ready-line.mjs [--shots DIR]
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, world, engine } from './dashboard_world.mjs';
const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : '', wait = (ms) => new Promise((r) => setTimeout(r, ms)), Q = JSON.stringify; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, Q(seen ?? '').slice(0, 500)); } };
const text = readFileSync(join(ROOT, 'tests/papers/one-page.txt'), 'utf8'), good = { resume_text: text, resume_pdf_base64: readFileSync(join(ROOT, 'tests/papers/one-page.pdf')).toString('base64'), resume_docx_base64: 'UEsDBA==', email: 'riley@example.com' };
const CASES = [['ready', good, true], ['no phone', { ...good, resume_text: text.replace(/\d{3}-\d{3}-\d{4}/g, '') }, false], ['something to check', { ...good, check_before_send: ['Check the dates of your first job.'] }, false], ['no PDF', { ...good, resume_pdf_base64: '' }, false]];
const e = await engine('chromium');
await Promise.all([1440, 390].map(async (width) => {
  for (const [name, result, want] of CASES) for (const place of ['window', 'after paying']) {
    const w = await world({}), t = await e.tab(width), N = `${width} ${place}, ${name}: `;
    w.inject = `<script>window.ATSPaperBase='/assets/vendor/pdfjs-3.11.174/';(()=>{const f=window.fetch;window.fetch=(u,o)=>String(u)==='/__order'&&/"fulfill"/.test(o&&o.body||'')?Promise.resolve(new Response(${Q(Q(result)).replace(/</g, '\\u003c')},{headers:{'Content-Type':'application/json'}})):f(u,o)})()</script>`;
    try {
      if (place === 'window') { await t.go(w.url + '/tailor/'); await wait(300); await t.js(`import('/assets/tailor-progress.js?v=1231check').then((m) => { window.__p = m.showWorkspaceProgress({ resume: ${Q(text)}, job_posting: 'Operations Manager', user_email: 'riley@example.com', page_pref: '1' }); __p.done(${Q(result)}); })`); }
      else await t.go(w.url + '/success.html?session_id=cs_test_a1b2c3d4e5f6g7h8');
      const at = place === 'window' ? '.tp-ready' : '#readyLine', paper = place === 'window' ? '.tp-paper' : '#resultPaper';
      await t.until(`!!document.querySelector('${paper}[data-paper=${name === 'no PDF' ? 'words' : 'pages'}]')`, 9000); const top = await t.js(`document.querySelector('${paper}').getBoundingClientRect().top`); await wait(500);
      const said = await t.text(at), title = place === 'window' ? await t.text('#tp-title') : 'x'; ok(N + (want ? 'the line is there' : 'no line'), said.trim() === (want ? 'Ready to send' : ''), said);
      ok(N + 'nothing moved', (await t.js(`document.querySelector('${paper}').getBoundingClientRect().top`)) === top);
      if (want && place === 'window') ok(N + 'beside the title, not over it', await t.js("(() => { const g = document.createRange(); g.selectNodeContents(document.getElementById('tp-title')); return g.getBoundingClientRect().right + 6 < document.querySelector('.tp-ready').getBoundingClientRect().left; })()"), title);
      if (want && SHOTS) await t.shot(`${SHOTS}/${width}-handover-${place.replace(/ /g, '-')}.png`);
    } catch (x) { ok(N, false, String(x)); }
    await t.close(); w.close();
  }
}));
await e.close(); console.log(`ready line: ${n} checks, ${bad} bad`); process.exit(bad ? 1 : 0);
