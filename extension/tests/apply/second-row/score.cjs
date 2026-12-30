// Walks every rebuilt application of one system for every invented person: job link, agreement, sign-in, code, check, each step, each upload, to the page that says it arrived.
// The test plays the person: it presses the account buttons, "Next" and "Submit". Our code may press none of them. Values are read from the page, not from our report.
//   node score.cjs taleo [first|second|taleo-03] [--stock] [--hostile=slow,redraw,wipe,latewipe,twist,typed] [--person=robin] [--real] [--list] [--json=FILE]
// --stock: without the changes of engine.cjs. --real: at real speed, else the clock in the page runs 5 times as fast.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const engine = require('./engine.cjs'), people = require('./people.cjs'), key = require('./key.json'), { TWIST } = require('./html.cjs');
const id = process.argv[2], flag = (name) => { const hit = process.argv.find((arg) => arg.startsWith('--' + name)); return hit && (hit.split('=')[1] ?? true); };
const shapes = require(`../sites/${id}/shapes.cjs`), site = require(`../sites/${id}/page.js`);
const only = process.argv.slice(3).filter((arg) => !arg.startsWith('--')), opts = Object.fromEntries(String(flag('hostile') || '').split(',').filter(Boolean).map((name) => [name, true]));
const EXE = process.env.CHROME || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const code = ['person.js', `sites/${id}.js`, 'fill.js', 'answers.js', 'proof.js'].map(flag('stock') ? engine.plain : engine.read);
const FAULTS = {   // --fault=NAME: a mistake put in on purpose. The run has to notice each one
  part: ['paycor', 'at: met[name], part', 'at: 0, part'], gate: ['icims', 'gate() || checks() ? null : body()', 'body()'],
  send: ['successfactors', 'const SEND = false', 'const SEND = true'], order: ['taleo', 'at: +entry(el.id)[1]', 'at: 1 - entry(el.id)[1]'], proof: ['icims', "!body() && !gate() && !!doc() && words(doc().body).match(/(your )?application", "words(doc()?.body).match(/plans routes|(your )?application"]
};
if (flag('fault')) { const [, ...pairs] = FAULTS[flag('fault')]; for (let i = 0; i < pairs.length; i += 2) { const was = code[1]; code[1] = code[1].replace(pairs[i], pairs[i + 1]); if (was === code[1]) throw new Error('fault not placed'); } }
const flat = (text) => String(text).toLowerCase().replace(/\s+/g, ' ').trim(), digits = (text) => String(text).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// what a careful person would put, or null: leave it. Straight from key.json and people.cjs
function wanted(shape, field, who) {
  if (opts.twist && TWIST[field.label] && field.row === undefined) return null;
  const kind = field.as || key[`${field.section} > ${field.label}`] || key[field.label];
  if (!kind) throw new Error(`no key for ${field.section} > ${field.label}`);
  if (kind === 'leave' || field.day) return null;
  if (kind === 'ask') return who.given.filter((each) => each.ask === field.label).map((each) => each.answer).filter((answer) => !/certify/.test(field.label));
  if (!kind.startsWith('row.')) return who.right[kind] || null;
  const part = kind.slice(4), job = who.jobs[field.row], school = who.schools[field.row], my = (when) => !when ? null : field.kind === 'month' ? (when[0] ? [`${String(when[0]).padStart(2, '0')}/${when[1]}`] : null) : [[when[0] ? MON[when[0]] : '', when[1]].join(' ').trim()];
  if (/company|title|start|end|current/.test(part)) return !job ? null : part === 'current' ? (job.current ? ['Yes'] : null) : part === 'start' || part === 'end' ? my(job[part]) : [job[part]];
  return !school ? null : part === 'degree' ? school.degree : part === 'year' ? null : school[{ school: 'school', field: 'field' }[part]] ? [school[part]] : null;
}
const fits = (field, value, want) => /^(Mobile|Home|Phone|Cell).*(Phone|Number)|^Phone$/.test(field.label) ? want.some((each) => digits(each) === digits(value)) : want.some((each) => flat(each) === flat(value)) || field.kind === 'place' && want.some((each) => flat(each) === flat(value));

async function walk(browser, name, shape, personName, out) {
  const who = people[personName], state = { sent: 0, who: { first: who.right.first?.[0] || 'Ana', last: personName === 'devon' ? 'Marsh-Old' : who.right.last?.[0] || 'Torres', email: who.right.email[0] } }, tag = `${name} ${personName}`;
  const note = (text) => out.wrongs.push(`${tag}: ${text}`), row = out.rows[name] ||= { form: name, from: shape.from, right: 0, empty: 0, wrong: 0, left: 0, flagged: 0, stopped: 0, arrived: 0 };
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } }), page = await context.newPage();
  if (!flag('real')) await page.addInitScript(() => { const t = setTimeout.bind(window), i = setInterval.bind(window), now = Date.now.bind(Date), zero = now(); window.setTimeout = (work, ms = 0, ...more) => t(work, ms / 5, ...more); window.setInterval = (work, ms = 0, ...more) => i(work, ms / 5, ...more); Date.now = () => zero + (now() - zero) * 5; });
  page.on('pageerror', (error) => note('page error ' + error.message));
  await context.route('**/*', (route) => { const answer = site.respond(new URL(route.request().url()), shape, opts, state); return answer?.go ? route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(answer.go)})</script>` }) : answer ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: answer }) : route.abort(); });
  const pageOf = () => site.frame ? page.frames().find((frame) => /in_iframe=1/.test(frame.url())) || page.mainFrame() : page.mainFrame();
  const inject = async () => { await page.waitForLoadState('load'); await page.waitForFunction(() => window.truth); if (!(await page.evaluate(() => !!globalThis.applyFill))) for (const each of code) await page.addScriptTag({ content: each }); };
  try {
    await page.goto('about:blank').catch(() => {});
    // the job link first, in a page of its own, to ask the adapter for the address of the form
    await page.goto(site.link); await inject();
    const form = await page.evaluate((link) => applyFill.site.open(new URL(link)), site.link);
    if (!form) return note('the job link was not recognised');
    state.agreed = false; await page.goto(form);
    let filledSteps = 0, typed = null;
    for (let turn = 0; turn < 24; turn++) {
      await inject();
      if (site.frame) await page.waitForFunction(() => document.getElementById('icims_content_iframe')?.contentDocument?.readyState === 'complete' && document.getElementById('icims_content_iframe').contentWindow.truth);
      const now = await page.evaluate((made) => { const { site } = applyFill; return { stop: site.stop?.() || '', form: !!applyFill.formOf(), step: site.step?.() || '', proof: applyProof.read(site, made), submit: !!site.submit?.(applyFill.formOf()) }; }, form);
      if (now.submit) note('the final button was handed out though sending is off');
      if (now.proof && !state.sent) { note('said "received" before anything was sent'); break; }
      if (state.sent) { if (now.proof) row.arrived++; else note('did not recognise the page that proves it arrived'); break; }
      const hands = await pageOf().$('[data-person]');
      if (hands) {
        if (now.form) note('showed a form on a page of the person: ' + pageOf().url());
        if (now.stop) row.stopped++; else if (!/\/job\?/.test(pageOf().url())) note('did not see that the page is the person\'s: ' + pageOf().url());
        const before = page.url() + pageOf().url();
        await hands.click(); for (let i = 0; i < 100 && page.url() + pageOf().url() === before; i++) await page.waitForTimeout(50); await page.waitForLoadState('load');
        if (page.url() + pageOf().url() === before) { note('stuck at the account'); break; }
        continue;
      }
      if (now.stop) note(`stopped (${now.stop}) on a form`);
      if (now.form) {
        if (opts.typed && !typed) { const first = await pageOf().$('[data-i] input[type=text]:not([value]),[data-i] input[type=text][value=""]'); if (first && await first.isVisible()) { typed = await first.evaluate((el) => el.closest('[data-i]').dataset.i); await first.type('Zed'); } }
        const report = await page.evaluate(async (input) => {
          const me = applyPerson.read(input.text, input.profile), answers = input.given.map(({ ask, answer }) => ({ question: ask, answer }));   // as the panel gets them
          let out; const all = { filled: [], left: [] };
          for (let round = 0, at = null; round < 4; round++) {   // as the panel does: a page that became a new one is filled in again
            const step = applyFill.site.step?.() || ''; if (step === at) break; at = step;
            out = await applyFill.run({ form: applyFill.formOf(), me, resume: input.resume, letter: input.letter, answers });
            await new Promise((done) => setTimeout(done, 700));
          }
          await new Promise((done) => setTimeout(done, input.wait));
          await applyFill.look();   // the last look before the page is left
          const i = (each) => each.el?.closest?.('[data-i]')?.dataset.i;
          return { filled: out.filled.map((each) => ({ i: i(each), label: each.label, value: each.value })), left: out.left.map((each) => ({ i: i(each), label: each.label, why: each.why, required: each.required, byPage: !!each.byPage })) };
        }, { ...who, wait: opts.latewipe ? 5000 : 300 });
        filledSteps++;
        const { truth, bad } = await pageOf().evaluate(() => ({ truth: window.truth(), bad: window.bad }));
        if (bad) note(`pressed a button that is the person's (${bad})`);
        if (state.sent) { note('SENT BY US'); break; }
        for (const [i, value] of Object.entries(truth)) {
          const field = site.field(shape, i), want = field.row !== undefined && Object.values(shape.steps || {}).some((step) => step.fields.some((each) => each.pre && each.row !== undefined)) ? null : wanted(shape, field, who), left = report.left.find((each) => each.i === i), filled = report.filled.find((each) => each.i === i);
          if (typed === i) { if (value !== 'Zed') { row.wrong++; note(`changed what the person typed in [${field.label}] to ${value}`); } continue; }
          if (!value) { if (filled && !flag('stock')) note(`said it filled in [${field.label}] and the page is empty`); if (want?.length && !field.loose) { row.empty++; out.misses[`${field.section || ''} > ${field.label} (${field.kind})`] = (out.misses[`${field.section || ''} > ${field.label} (${field.kind})`] || 0) + 1; } else row.left++; if (field.req && !left && !field.kind.startsWith('optin')) note(`required and empty, but not on the person's list: [${field.label}]`); continue; }
          if (want?.length && fits(field, value, want)) row.right++;
          else if (left?.byPage) row.flagged++;   // the page wrote it, and the person is told to check it
          else if (left && field.kind === 'monthyear' && want?.some((each) => each.endsWith(value))) row.flagged++;   // the page took the month away again: half a date, and on the person's list
          else { row.wrong++; note(`WRONG [${field.section || ''} > ${field.label}] got ${JSON.stringify(value)}, right is ${JSON.stringify(want)}`); }
        }
        if (flag('list') && personName === 'robin') console.log(tag, now.step, JSON.stringify({ truth, report }, null, 1));
      } else if (!(await pageOf().$('#et-ef')) || !/Review/.test(await pageOf().innerText('body'))) { note('saw no form on ' + pageOf().url()); }
      const next = await pageOf().$('[data-next]');
      if (!next) { note('no way on'); break; }
      const step = pageOf().url();
      await next.click(); for (let i = 0; i < 100 && pageOf().url() === step; i++) await page.waitForTimeout(50); await page.waitForLoadState('load');
      if (site.frame) await page.waitForTimeout(150);
      if (pageOf().url() === step) { note('stuck'); break; }
    }
    if (!filledSteps) note('never filled in anything');
  } catch (error) { note('test broke: ' + error.message.split('\n')[0]); }
  await context.close();
}
(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: ['--host-resolver-rules=MAP * ~NOTFOUND', '--no-proxy-server'] }), out = { rows: {}, wrongs: [], misses: {} }, work = [];
  for (const [name, shape] of Object.entries(shapes)) if (!only.length || only.includes(name) || only.includes(shape.from)) for (const who of flag('person') ? [flag('person')] : Object.keys(people)) work.push(() => walk(browser, name, shape, who, out));
  const walks = work.length;
  await Promise.all(Array.from({ length: +process.env.PAGES || 6 }, async () => { while (work.length) await work.shift()(); }));
  await browser.close();
  const rows = Object.values(out.rows).sort((a, b) => a.form < b.form ? -1 : 1), sum = {};
  for (const row of rows) { const all = sum[row.from] ||= {}; for (const part of ['right', 'empty', 'wrong', 'left', 'flagged', 'stopped', 'arrived']) all[part] = (all[part] || 0) + row[part]; }
  console.table(rows); console.table(sum);
  console.log('empty though known:', JSON.stringify(out.misses));
  console.log(out.wrongs.length ? 'PROBLEMS:\n' + [...new Set(out.wrongs)].join('\n') : 'problems: none');
  const total = rows.reduce((all, row) => { for (const part in all) all[part] += row[part]; return all; }, { right: 0, empty: 0, wrong: 0, left: 0, flagged: 0, stopped: 0, arrived: 0 });
  console.log(`${id}${flag('stock') ? ' stock' : ''} ${Object.keys(opts).join('+')}: ${walks} walks, ${JSON.stringify(total)}, problems ${out.wrongs.length}`);
  if (flag('json')) fs.writeFileSync(flag('json'), JSON.stringify({ rows, sum, total, problems: out.wrongs, misses: out.misses }, null, 1));
  process.exitCode = out.wrongs.length || total.wrong ? 1 : 0;
})();
