// The page part in a real browser, with real copy and paste, at 390 and 1440 wide.
//   SAVED=1 deno run -A --config supabase/functions/link-reader/deno.json tests/link-reader/local.ts   (in another window)
//   node tests/link-reader/browser.mjs chromium [folder for pictures]
//   WebKitWebDriver --port=4455 (under a display), then: node tests/link-reader/browser.mjs webkit [folder for pictures]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const [engine = 'chromium', out = ''] = process.argv.slice(2), base = process.env.BASE || 'http://127.0.0.1:8788', demo = base + '/reports/link-reader-1230/demo.html';
const saved = (n) => JSON.parse(readFileSync(new URL(`./pages/${n}.json`, import.meta.url), 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function chromium(width) {
  const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
  const b = await pw.chromium.launch(), c = await b.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: width < 500 }), p = await c.newPage();
  return { open: (u) => p.goto(u), run: (code) => p.evaluate(`(()=>{${code}})()`), keys: async (...k) => { for (const x of k) await (x.length > 1 && /^(Control\+|Enter|Tab)/.test(x) ? p.keyboard.press(x) : p.keyboard.type(x)); }, shot: (f) => p.screenshot({ path: f, fullPage: true }), end: () => b.close(), width };
}
async function webkit(width) {
  const port = process.env.WEBDRIVER_PORT || 4455, call = async (m, path, body) => {
    const r = await (await fetch(`http://127.0.0.1:${port}${path}`, { method: m, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })).json();
    if (r.value && r.value.error) throw new Error(r.value.error + ' ' + r.value.message);
    return r.value;
  };
  const s = '/session/' + (await call('POST', '/session', { capabilities: { alwaysMatch: {} } })).sessionId, run = (code) => call('POST', s + '/execute/sync', { script: code, args: [] });
  await call('POST', s + '/window/rect', { x: 0, y: 0, width, height: 1000 });
  let framed = false;
  const K = { Control: '\uE009', Enter: '\uE007', Tab: '\uE004' };
  return {
    width, run,
    // the window cannot be made as narrow as a phone, so the page is then shown in a frame of exactly that width: its own viewport is that wide
    open: async (u) => {
      if (framed) { await call('POST', s + '/frame', { id: null }); framed = false; }
      await call('POST', s + '/url', { url: u });
      if (await run('return innerWidth') !== width) {
        await call('POST', s + '/url', { url: base + '/robots.txt' });
        await run(`document.body.innerHTML='';document.documentElement.style.background='#fff';var f=document.createElement('iframe');f.src=${JSON.stringify(u)};f.style.cssText='position:absolute;left:0;top:0;border:0;width:${width}px;height:900px';document.body.style.margin=0;document.body.append(f)`);
        await wait(1200); await call('POST', s + '/frame', { id: 0 }); framed = true;
      }
    },
    keys: async (...k) => { for (const x of k) { const m = /^Control\+(.)$/.exec(x), seq = m ? [['keyDown', K.Control], ['keyDown', m[1].toLowerCase()], ['keyUp', m[1].toLowerCase()], ['keyUp', K.Control]] : (K[x] ? [K[x]] : [...x]).flatMap((c) => [['keyDown', c], ['keyUp', c]]);
      await call('POST', s + '/actions', { actions: [{ type: 'key', id: 'k', actions: seq.map(([type, value]) => ({ type, value })) }] }); } },
    shot: async (f) => { if (framed) await call('POST', s + '/frame', { id: null }); writeFileSync(f, Buffer.from(await call('GET', s + '/screenshot'), 'base64')); if (framed) await call('POST', s + '/frame', { id: 0 }); },
    end: () => call('DELETE', s),
  };
}

let bad = 0, good = 0;
const check = (name, ok, more = '') => { if (ok) good++; else { bad++; console.log('  NOT RIGHT:', name, more); } };

for (const width of [390, 1440]) {
  const b = await ({ chromium, webkit })[engine](width), pic = (n) => out ? b.shot(`${out}/${engine}-${width}-${n}.png`) : 0;
  const value = (id) => b.run(`return document.querySelector('${id}').value`), note = (n) => b.run(`return document.querySelectorAll('.lr')[${n}].innerText`);
  const until = async (code, ms = 6000) => { for (const t = Date.now(); Date.now() - t < ms; await wait(60)) if (await b.run('return ' + code)) return true; return false; };
  const fresh = async () => { await b.open(demo); await until("document.querySelectorAll('.lr').length===2"); await b.run("window.bad=0;window.errs=[];addEventListener('error',function(e){errs.push(e.message)})"); };
  // a real paste: the text is cut from a helper box and pasted with the keyboard
  const paste = async (id, text) => {
    await b.run(`var h=document.createElement('textarea');h.id='helper';h.style.cssText='position:fixed;top:0;left:0;width:40px;height:20px';document.body.append(h);h.value=${JSON.stringify(text)};h.focus();h.select()`);
    await b.keys('Control+x'); await wait(80); await b.run(`document.getElementById('helper').remove();document.querySelector('${id}').focus()`); await b.keys('Control+v'); await wait(60);
  };
  const flat = async (name) => { const w = await b.run('return [document.documentElement.scrollWidth, innerWidth]'); check(`${name}: nothing sticks out`, w[0] <= w[1], w.join('>')); check('width is what it says', w[1] === width, w[1]); };
  const press = (words) => b.run(`Array.from(document.querySelectorAll('.lr button')).find(function(x){return x.textContent===${JSON.stringify(words)}}).click()`);

  const one = saved('41'), mark = saved('70').link, over = saved('58'), long = saved('33');
  await fresh();
  await paste('#go-job', one.link);
  check('says it is reading', /Reading the posting/.test(await note(0)), await note(0)); check('the link stays while reading', await value('#go-job') === one.link); await pic('reading'); await flat('reading');
  check('fills the box', await until(`document.querySelector('#go-job').value.length>1000`)); const text = await value('#go-job');
  check('title first', text.startsWith(`Job title: ${one.want.title}\nCompany: ${one.want.company}\nLocation: ${one.want.place}\nPay: ${one.want.pay}\n\n`), text.slice(0, 200)); check('ends as the posting ends', text.endsWith(one.want.last.trim()));
  check('shown to check', new RegExp(`Check what we read[\\s\\S]*${one.want.company}[\\s\\S]*The full text is in the box`).test(await note(0)), await note(0)); await pic('read'); await flat('read');
  const small = await b.run("return Array.from(document.querySelectorAll('.lr button')).filter(function(x){return x.getBoundingClientRect().height<44}).length"); check('buttons are big enough to touch', small === 0);
  await press('Put the link back'); check('the link comes back', await value('#go-job') === one.link); check('and the note goes', (await note(0)).trim() === '');

  await fresh();
  await paste('#addText', long.link); check('dashboard box fills', await until(`document.querySelector('#addText').value.length>1000`)); check('the link is the first line', (await value('#addText')).split('\n')[0] === long.link);
  check('title and company are filled', await value('#addTitle_') === long.want.title && await value('#addCompany') === long.want.company); await pic('add-a-job');

  await fresh();
  await b.run("document.querySelector('#addTitle_').focus()"); await b.keys('My own title'); await paste('#addText', long.link); await until(`document.querySelector('#addText').value.length>1000`);
  check('a typed title is kept', await value('#addTitle_') === 'My own title' && await value('#addCompany') === long.want.company);

  await fresh();
  await paste('#go-job', 'https://www.linkedin.com/jobs/view/123'); check('a site that refuses', await until("/does not let us read/.test(document.querySelector('.lr').innerText)")); check('what was pasted stays', await value('#go-job') === 'https://www.linkedin.com/jobs/view/123'); await pic('refused'); await flat('refused');
  await b.run("var x=document.querySelector('#go-job');x.focus();x.select()"); await paste('#go-job', mark); check('another try after a refusal', await until("document.querySelector('.lr').innerText.length>10"));

  await fresh();
  await paste('#go-job', one.link); await b.run("var x=document.querySelector('#go-job');x.selectionStart=x.value.length"); await b.keys(' my notes'); await wait(1600);
  check('typing while it reads wins', await value('#go-job') === one.link + ' my notes', await value('#go-job')); check('and the reading stops', (await note(0)).trim() === '');

  await fresh();
  await paste('#go-job', one.link); await press('Stop'); await wait(1400); check('Stop leaves the link', await value('#go-job') === one.link && (await note(0)).trim() === '');

  await fresh();
  await paste('#go-job', over.link); check('a closed posting is not filled in', await until("/end date on this posting has passed/.test(document.querySelector('.lr').innerText)") && await value('#go-job') === over.link); await pic('closed');
  await press('Use its text anyway'); check('unless asked', (await value('#go-job')).length > 1000);

  await fresh();
  const plain = 'We are looking for a cook. See https://example.com/jobs/1 for more.\nFull-time.'; await paste('#go-job', plain); await wait(300);
  check('pasted text is left alone', await value('#go-job') === plain && (await note(0)).trim() === '');

  await fresh();
  await b.run("document.querySelector('#go-job').focus()"); await b.keys(one.link.replace('https://', '')); await wait(200); check('a link typed by hand waits', (await note(0)).trim() === ''); await b.keys('Enter'); check('until Enter', await until(`document.querySelector('#go-job').value.length>1000`));

  await fresh();
  await b.run("window.fetch=function(){return Promise.reject(new Error('off'))}"); await paste('#go-job', one.link); check('no connection', await until("/could not reach our reader/.test(document.querySelector('.lr').innerText)") && await value('#go-job') === one.link);
  await b.run("var x='<img src=x onerror=window.bad=1>';window.fetch=function(){return Promise.resolve(new Response(JSON.stringify({ok:true,kind:'job',read:'full',job:{title:x,company:x,place:{a:1},pay:null,text:x+' and more'}})))}"); await press('Try again');
  check('answers are shown as text', await until("/onerror/.test(document.querySelector('.lr').innerText)")); await wait(200); check('and nothing in them runs', await b.run("return !window.bad&&!document.querySelector('.lr img')"));
  await b.run("window.fetch=function(){return Promise.resolve(new Response('<html>502'))}"); await b.run("var x=document.querySelector('#go-job');x.focus();x.select()"); await paste('#go-job', one.link); check('a broken answer', await until("/could not reach our reader/.test(document.querySelector('.lr').innerText)") && await value('#go-job') === one.link);
  check('no script errors', (await b.run('return errs')).length === 0, String(await b.run('return errs')));
  await b.end();
}
console.log(`${engine}: ${good} right, ${bad} not right`);
process.exit(bad ? 1 : 0);
