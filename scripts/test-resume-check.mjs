// test-resume-check.mjs: the resume check in the resume editor, in a real browser: every control, the counts after an edit, undo and a reload, odd and
// missing data, and what the PDF and Word button sends. The invented person of the approved design; nothing leaves this computer.
//   node scripts/test-resume-check.mjs [--shots DIR] [--width 1440|390] [--export FILE]       exit 1 on any failure
//   --export writes the text that the PDF and Word button sent, for scripts/resume_check_export.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { world, engine } from './dashboard_world.mjs';
import { row, TEXT, CHECK } from './resume_check_person.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, Q = JSON.stringify, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, Q(seen ?? '').slice(0, 500)); } };
const SHOTS = arg('--shots'); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const e = await engine('chromium');
const SEE = `(() => { const v = (i) => document.getElementById(i), on = (i) => !!v(i).getClientRects().length, d = window.__editor.doc; return { title: v('ckTitle').textContent, sub: on('ckSub') ? v('ckSub').textContent : '', fix: on('ckFix') ? v('ckFix').textContent : '', count: v('ckCount').textContent, lines: v('ckLines').textContent, track: [...v('ckTrack').children].map((x) => x.className || '-').join(''), added: on('ckAdded') ? v('ckAddedT').textContent + ' / ' + v('ckAddedB').textContent + ' / ' + v('ckFrom').textContent : '', ask: on('ckAsk') ? [...document.querySelectorAll('.ck-in')].map((x) => x.innerText.replace(/\\s+/g, ' ').trim()).join(' | ') : '', green: [...d.querySelectorAll('[data-added]')].map((x) => x.textContent.replace(/\\u00a0/g, ' ')).join(' | '), h: v('ckTop').offsetHeight }; })()`;
const text = 'window.__editor.RC.resumeToText(window.__editor.S.d)', six = 'Trained 6 new hires on registers and store opening.';
async function open(t, w) { await t.go(w.url + '/account.html'); await t.js("localStorage.setItem('x', '1')"); await t.go(w.url + '/dashboard/edit/?id=r-9'); await t.until("!!document.querySelector('.ed-side[data-on]')"); await wait(120); }
const lines = (t) => t.js(text), item = (i) => `#ckItems .ck-it:nth-child(${i + 1})`;
await Promise.all((arg('--width') ? [+arg('--width')] : [1440, 390]).map(async (width) => {
  const N = width + ' ', phone = width < 500, t = await e.tab(width), shot = (name) => SHOTS && t.shot(`${SHOTS}/${width}-${name}.png`, true);
  let w = await world({ t: { resumes: [row()] } }), s, H = 0;
  const part = async (name, f) => { try { await f(N + name + ': '); } catch (x) { ok(N + name, false, String(x)); } };
  await part('as it opens', async (M) => {
    await open(t, w); s = await t.js(SEE); await shot('ready');
    H = s.h; ok(M + 'the same as the design', s.title === 'Ready to send' && s.sub === 'Nothing here needs you.' && s.count === '6 of 6' && s.lines === '4 of 8 lines' && s.track === 'hhhn----' && s.added === 'We added 1 number for you / Take it out / Taken from the resume you saved in May.' && s.ask === 'About a year Add | About a week Add' && s.green === six, s);
    ok(M + 'no score left, nobody is asked', !(await t.js("/ATS score|Check now/i.test(document.body.innerText)")) && !w.log.some((q) => q.path === '/__order'));
    ok(M + 'nothing unsaved', !(await t.js('window.ATSEditor.dirty()'))); ok(M + 'no sideways scroll', await t.js('document.documentElement.scrollWidth <= innerWidth'));
    const top = await t.js("[document.getElementById('ckTop').getBoundingClientRect().top < document.getElementById('edPaper').getBoundingClientRect().top, document.getElementById('ckResults').getBoundingClientRect().top > document.getElementById('edPaper').getBoundingClientRect().bottom]"); if (phone) ok(M + 'the answer above the page, the rest below', top[0] && top[1], top);
    await t.click('#cardCheck summary'); await wait(100); ok(M + 'what we checked', (await t.js("[...document.querySelectorAll('#ckList li')].map((x) => x.textContent).join('|')")) === 'Every word can be read by hiring software|Usual headings, one column|Your phone and email are easy to find|7 years adds up with your job dates|Dates all look the same|Fits on one page'); await shot('what-we-checked'); await t.click('#cardCheck summary');
  });
  await part('take it out', async (M) => {
    await t.click('#ckAddedB'); await wait(150); s = await t.js(SEE); ok(M + 'out', s.lines === '3 of 8 lines' && s.green === '' && s.added.startsWith('1 number left out / Put it back') && (await lines(t)).includes('* Trained new hires on registers'), s);
    await t.click('#btnUndo'); await wait(150); s = await t.js(SEE); ok(M + 'Undo', s.lines === '4 of 8 lines' && s.green === six && /Take it out/.test(s.added), s);
    await t.click('#btnRedo'); await wait(150); s = await t.js(SEE); ok(M + 'Redo', s.lines === '3 of 8 lines' && /Put it back/.test(s.added), s);
    await t.click('#ckAddedB'); await wait(150); s = await t.js(SEE); ok(M + 'back', s.lines === '4 of 8 lines' && s.green === six && (await lines(t)) === TEXT, s);
  });
  await part('a number of their own', async (M) => {
    const box = item(1) + ' input', add = item(1) + ' button';
    for (const v of ['2.5', '10-12', 'many']) { await t.type(box, v); await t.click(add); await wait(80); s = await t.js(SEE); ok(M + v + ' is refused, not changed', (await lines(t)) === TEXT && /Whole number/.test(s.ask) && (await t.js(`document.querySelector(${Q(box)}).value`)) === v, s); }
    await shot('refused'); await t.type(box, ''); await t.click(add); await wait(80); s = await t.js(SEE); ok(M + 'an empty box does nothing', (await lines(t)) === TEXT && !/Whole/.test(s.ask), s);
    await t.js(`document.querySelector(${Q(box)}).focus()`); ok(M + 'its line is shown', /^Resolved customer/.test(await t.js("(window.__editor.doc.querySelector('[data-look]') || {}).textContent || ''")));
    const h = await t.js("document.getElementById('ckAsk').offsetHeight"); await t.type(item(0) + ' input', '12'); await t.type(box, '40'); await t.js(`document.querySelector(${Q(box)}).focus()`); await t.key('Enter'); await wait(200); s = await t.js(SEE); await shot('added');
    ok(M + 'added', s.lines === '5 of 8 lines' && s.track === 'hhhnn---' && /Added: about 40 a week Undo/.test(s.ask) && (await lines(t)).includes('* Resolved about 40 customer complaints a week and handled returns and exchanges.'), s);
    ok(M + 'what stood in the other box stays, nothing moves, the cursor is on Undo', (await t.js(`document.querySelector(${Q(item(0) + ' input')}).value`)) === '12' && (await t.js("document.getElementById('ckAsk').offsetHeight")) === h && (await t.js('document.activeElement.textContent')) === 'Undo' && !(await t.js("!!window.__editor.doc.querySelector('[data-look]')")));
    await t.click(add); await wait(150); s = await t.js(SEE); ok(M + 'its own Undo', s.lines === '4 of 8 lines' && (await lines(t)) === TEXT && /About a week Add/.test(s.ask), s);
    await t.type(box, '1200'); await t.click(add); await wait(150); await t.click('#btnUndo'); await wait(150); ok(M + 'the Undo above', (await lines(t)) === TEXT); await t.click('#btnRedo'); await wait(150); s = await t.js(SEE); ok(M + 'and Redo', /about 1,200 a week/.test(s.ask), s);
  });
  await part('saved and opened again', async (M) => {
    await t.click('#btnSave'); await t.until('!window.ATSEditor.dirty()'); await wait(150); ok(M + 'saved as plain words', w.t.resumes[0].tailored_resume_text === TEXT.replace('Resolved customer complaints and', 'Resolved about 1,200 customer complaints a week and') && Q(w.t.resumes[0].check) === Q(CHECK) && !w.log.some((q) => q.act === 'update' && 'check' in q.v));
    await t.reload(); await t.until("!!document.querySelector('.ed-side[data-on]')"); await wait(150); s = await t.js(SEE); ok(M + 'the counts after a reload', s.lines === '5 of 8 lines' && s.track === 'hhhnn---' && /about 1,200 a week/.test(s.ask) && s.green.split(' | ').length === 2, s);
  });
  await part('what the files are made from', async (M) => {
    await t.js(`{ const real = fetch; window.__sent = []; window.fetch = (u, o) => { if (String(u).includes('resume-editor-export')) { window.__sent.push(JSON.parse(o.body)); return Promise.resolve(new Response(JSON.stringify({ ok: true, pages: 1, resume_pdf_base64: btoa('%PDF'), resume_docx_base64: btoa('PK') }))); } return real(u, o); }; } 1`);
    await t.click('#btnPdf'); await t.until('window.__sent.length === 1'); await wait(200); const sent = await t.js('window.__sent[0]'), all = Q(sent); ok(M + 'both numbers, no mark', sent.resume_text.includes('about 1,200 customer complaints a week') && sent.resume_text.includes(six) && sent.resume_json.experience[1].bullets[0].includes('about 1,200') && !/data-added|"check"|added"|E4F4EA|\bask\b/i.test(all), all); if (arg('--export') && !phone) writeFileSync(arg('--export'), Q(sent));
    await t.click('#btnWord'); await wait(400); ok(M + 'Word is the same file set', (await t.js('window.__sent.length')) === 1 && /Word file ready/.test(await t.text('#edToast')));
  });
  await part('typing', async (M) => {
    const edit = async (ref, words) => { if (phone) { await t.js(`window.__editor.doc.querySelector('[data-ref="${ref}"]').click()`); await wait(80); await t.type('#sheetText', words); await wait(400); } else { await t.js(`(() => { const d = window.__editor.doc, x = d.querySelector('[data-ref="${ref}"]'); x.focus(); d.getSelection().selectAllChildren(x); d.execCommand('insertText', false, ${Q(words)}); })()`); await wait(500); } }, done = async () => { if (phone) await t.click('#sheetDone'); else await t.js("window.__editor.doc.activeElement.blur()"); await wait(250); };
    await edit('job:1:b:2', 'Set up 12 window displays for each season.'); s = await t.js(SEE); ok(M + 'counted while typing', s.lines === '6 of 8 lines' && s.track === 'hhhhnn--', s); await done();
    await edit('job:1:b:1', 'Trained 6 people on registers.'); await done(); s = await t.js(SEE); ok(M + 'a line in their own words is theirs', s.added === '' && s.lines === '6 of 8 lines' && s.track === 'hhhhhn--' && !s.green.includes('Trained'), s);
    await t.click('#btnUndo'); await wait(150); s = await t.js(SEE); ok(M + 'Undo brings the green line back', s.green.includes(six) && /Take it out/.test(s.added), s);
    ok(M + 'no script errors', !(await t.js('window.__errs')).length, await t.js('window.__errs'));
  });
  w.close();
  // ---- each thing that can be wrong: named, one at a time, the block keeps its height, and its fix works
  const wrong = async (name, change, title, fix, then) => part(name, async (M) => {
    w = await world({ t: { resumes: [row({ tailored_resume_text: change(TEXT) })] } }); await open(t, w); s = await t.js(SEE); if (/phone|years/.test(name)) await shot(name.replace(/ /g, '-'));
    ok(M + 'named, with its fix', s.title === title && s.fix === fix && s.count === '5 of 6' && s.sub === '', s); ok(M + 'same height, whole title', s.h === H && (await t.js("document.getElementById('ckTitle').scrollWidth <= document.getElementById('ckTitle').clientWidth")), s);
    await t.click('#ckFix'); await wait(350); await then(M); await t.js('window.ATSEditor.forget()'); w.close();
  });
  const isReady = async (M, has) => { s = await t.js(SEE); const now = await lines(t); ok(M + 'ready after the fix', s.title === 'Ready to send' && s.count === '6 of 6' && now.includes(has), { s, now }); await t.click('#btnUndo'); await wait(200); ok(M + 'Undo takes it back', (await t.js(SEE)).title !== 'Ready to send'); };
  const type = async (words) => { if (phone) { await t.js(`(() => { const x = document.getElementById('sheetText'); x.setRangeText(${Q(words)}, x.selectionStart, x.selectionEnd, 'end'); x.dispatchEvent(new Event('input')); })()`); await t.click('#sheetDone'); } else { await t.js(`window.__editor.doc.execCommand('insertText', false, ${Q(words)})`); await wait(80); await t.js("window.__editor.doc.activeElement.blur()"); } await wait(400); };
  await wrong('years', (x) => x.replace('with 7 years', 'with 12 years'), 'It says 12 years, dates show ' + Math.floor(((new Date().getFullYear() - 2019) * 12 + new Date().getMonth() + 1) / 12), 'Change it to ' + Math.floor(((new Date().getFullYear() - 2019) * 12 + new Date().getMonth() + 1) / 12) + ' years', (M) => isReady(M, 'years in retail'));
  await wrong('dates', (x) => x.replace('Jan 2019 - Feb 2021', 'January 2019 \u2013 02/2021'), 'Dates do not look the same', 'Make them match', (M) => isReady(M, 'Jan 2019 - Feb 2021'));
  await wrong('no phone', (x) => x.replace('214-555-0136 | ', ''), 'Your phone number is missing', 'Add it', async (M) => {
    if (phone) await t.click('#sheetDone'); else await t.js("window.__editor.doc.activeElement.blur()"); await wait(300); ok(M + 'left alone: nothing stays behind', !(await lines(t)).includes('Your phone') && (await t.js(SEE)).fix === 'Add it' && (await t.js("document.getElementById('btnUndo').disabled")), await lines(t));
    await t.click('#ckFix'); await wait(300); await type('214-555-0136'); await isReady(M, 'marisol.vega@example.com | 214-555-0136');
  });
  await wrong('no dates', (x) => x.replace('Irving, TX\tJan 2019 - Feb 2021', 'Irving, TX').replace('with 7 years in', 'in'), 'One job has no dates', 'Add them', async (M) => { await type('Jan 2019 - Feb 2021'); await isReady(M, 'Irving, TX\tJan 2019 - Feb 2021'); });
  await wrong('symbol', (x) => x.replace('* Set up', '* \u2605 Set up'), 'A symbol may not be read', 'Take it out', (M) => isReady(M, '* Set up window'));
  await wrong('heading', (x) => x.replace('\nSKILLS\n', '\nMY STORY\n* I like shops.\n\nSKILLS\n'), 'Unusual heading \u201cMy story\u201d', 'Change it', async (M) => { await type('ADDITIONAL INFORMATION'); await isReady(M, 'ADDITIONAL INFORMATION'); });
  const long = (x) => x.replace('* Set up window and floor displays for each season.', Array.from({ length: 56 }, (_, i) => `* Set up window and floor displays for season ${i + 1}, from the first drawing to the last evening of the sale, with the whole team.`).join('\n'));
  await part('too long', async (M) => { w = await world({ t: { resumes: [row({ tailored_resume_text: long(TEXT) })] } }); await open(t, w); s = await t.js(SEE); await shot('too-long'); ok(M + 'named', /^About \d+ lines? over one page$/.test(s.title) && s.fix === 'Use 2 pages' && s.count === '5 of 6' && s.h === H, s); ok(M + 'whole title', await t.js("document.getElementById('ckTitle').scrollWidth <= document.getElementById('ckTitle').clientWidth"), s.title); await t.click('#ckFix'); await wait(400); s = await t.js(SEE); ok(M + 'two pages', s.title === 'Ready to send' && (await t.js("document.getElementById('ckList').lastChild.textContent")) === 'Fits on two pages' && (await lines(t)) === long(TEXT), s); await t.js('window.ATSEditor.forget()'); w.close(); });
  // ---- the field: not there, refused, slow, cut, odd
  for (const [name, more, set] of [['no column', { check: undefined }], ['refused', {}, (x) => { x.refuse = (q) => (q.cols === 'check' ? 'column resumes.check does not exist' : ''); }], ['the line drops', {}, (x) => { x.fail = (q) => q.cols === 'check'; }], ['odd', { check: { v: 1, added: 'x', ask: [{ line: 4 }] } }], ['another kind', { check: { v: 9, added: CHECK.added } }]])
    await part(name, async (M) => { w = await world({ t: { resumes: [row(more)] } }); if (set) set(w); await open(t, w); s = await t.js(SEE); ok(M + 'opens, both parts hidden', s.title === 'Ready to send' && s.added === '' && s.ask === '' && s.green === '' && s.lines === '4 of 8 lines' && s.track === 'hhhh----', s); ok(M + 'no script errors', !(await t.js('window.__errs')).length, await t.js('window.__errs')); if (name === 'no column') await shot('without-the-field'); w.close(); });
  await part('slow', async (M) => { w = await world({ t: { resumes: [row()] } }); w.delay = (q) => (q.cols === 'check' ? 2500 : 0); await open(t, w); s = await t.js(SEE); ok(M + 'it opens without waiting for it', s.title === 'Ready to send' && s.added === '', s); await wait(2300); s = await t.js(SEE); ok(M + 'and it comes later', s.green === six && /Take it out/.test(s.added), s); w.close(); });
  await t.close();
}));
await e.close(); console.log(`resume check: ${n} checks, ${bad} bad`); process.exit(bad ? 1 : 0);
