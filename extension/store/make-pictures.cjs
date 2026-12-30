// Makes the store pictures from the real extension with invented jobs. Run:
// xvfb-run -a -s "-screen 0 1280x900x24" node extension/store/make-pictures.cjs
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { start, sleep } = require('../tests/kit.cjs');
const { JOB, OTHER } = require('../tests/fixtures.cjs');
const root = path.join(__dirname, '../..');
const brand = require('../brand.json');
const font = (name) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'extension/src/fonts', name)).toString('base64')})`;
const fonts = `@font-face{font-family:Newsreader;src:${font('newsreader.woff2')};font-weight:300 800}@font-face{font-family:Figtree;src:${font('figtree.woff2')};font-weight:300 900}`;

const look = `<style>${fonts}*{box-sizing:border-box}body{margin:0;font:16px/1.6 Figtree;color:#25302b;background:#fff}a{color:inherit;text-decoration:none}
.bar{display:flex;align-items:center;gap:36px;height:72px;padding:0 48px;border-bottom:1px solid #e6e9e4;font-size:15px}.bar b{font:700 21px Figtree;color:#24513f;margin-right:auto}
.job{max-width:760px;padding:44px 48px}.job h1{margin:0 0 6px;font:700 36px/1.15 Figtree;letter-spacing:-.02em}.job .at{margin:0 0 22px;color:#5d6a64}.job h3{margin:28px 0 8px;font-size:19px}.job ul{padding-left:20px}.job li{margin:6px 0}
.apply{display:inline-flex;align-items:center;height:44px;padding:0 22px;border:0;border-radius:8px;background:#24513f;color:#fff;font:600 15px Figtree}
.cols{display:grid;grid-template-columns:400px 1fr;height:728px}.list{border-right:1px solid #e6e9e4;overflow:hidden}.list a{display:block;padding:18px 28px;border-bottom:1px solid #eef0ec;font-size:14px;color:#5d6a64;line-height:1.5}.list a b{display:block;color:#25302b;font-size:16px}.list a:first-child{background:#f1f5f1;box-shadow:inset 3px 0 #24513f}.panel{overflow:hidden}</style>`;
const company = `<!doctype html><title>${OTHER.title} | ${OTHER.company}</title><meta property="og:site_name" content="${OTHER.company}">${look}<div class="bar"><b>Juniper Street Bakery</b><a>Menu</a><a>Our shops</a><a>Work with us</a></div><main class="job"><h1>${OTHER.title}</h1><p class="at">${OTHER.place}</p><a class="apply">Apply now</a>${OTHER.html}</main>`;
const jobs = [[JOB.title, JOB.company, JOB.place], ['Route Planner', 'Bright Yard Co.', 'Olympia, WA'], ['Front Desk Lead', 'Fern Hill Dental', 'Tacoma, WA'], ['Fleet Clerk', 'Moss & Rail', 'Kent, WA'], ['Shop Manager', 'Tidewater Bikes', 'Seattle, WA'], ['Buyer', 'Oak Lane Foods', 'Renton, WA'], ['Night Dispatcher', 'Lantern Freight', 'Tacoma, WA'], ['Yard Lead', 'Pebble & Co.', 'Lacey, WA']];
const board = `<!doctype html><title>Jobs</title>${look}<div class="bar"><b>Jobs near Tacoma</b><a>Saved</a><a>Profile</a></div><div class="cols"><div class="list">${jobs.map((job) => `<a><b>${job[0]}</b>${job[1]}<br>${job[2]}</a>`).join('')}</div><div class="panel"><div class="job"><div class="job-details-jobs-unified-top-card__job-title"><h1>${JOB.title}</h1></div><p class="at job-details-jobs-unified-top-card__company-name">${JOB.company.replace('&', '&amp;')}</p><button class="apply">Apply</button><div id="job-details">${JOB.html}</div></div></div></div>`;
const COMPANY = 'https://www.juniperstreet.example/careers/pastry-lead';
const BOARD = 'https://www.linkedin.com/jobs/search/?currentJobId=1';

(async () => {
  const kit = await start({ headless: false, size: [1280, 900] });
  kit.pages = { [COMPANY]: company, [BOARD]: board };
  const picture = async (page) => {
    const session = await kit.context.newCDPSession(page);
    await session.send('Emulation.setScrollbarsHidden', { hidden: true });
    const { data } = await session.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 1280, height: 800, scale: 2 } });
    return 'data:image/png;base64,' + data;
  };
  const popupPicture = async (popup) => { await sleep(250); const file = path.join(require('os').tmpdir(), 'popup.png'); await popup.shot(file); return 'data:image/png;base64,' + fs.readFileSync(file).toString('base64'); };

  const page = await kit.open(COMPANY);
  await page.setViewportSize({ width: 1280, height: 800 });
  await sleep(300);
  const companyShot = await picture(page);
  let popup = await kit.popup(page);
  await popup.until('found');
  const foundShot = await popupPicture(popup);
  await popup.click('edit');
  await popup.run('document.activeElement.blur()');
  const editShot = await popupPicture(popup);
  await popup.close();
  popup = await kit.popup(page);
  await popup.until('found');
  await popup.click('go');
  const [tailor] = await kit.waitTailor();
  await tailor.setViewportSize({ width: 1280, height: 800 });
  await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
  await sleep(700);
  const tailorShot = await picture(tailor);

  const list = await kit.open(BOARD);
  await list.setViewportSize({ width: 1280, height: 800 });
  popup = await kit.popup(list);
  await popup.until('found');
  await popup.click('site-switch');
  await sleep(900);
  execFileSync('python3', [path.join(__dirname, '../tests/xkey.py'), 'Tab', 'Return']);
  await list.waitForFunction(() => document.querySelector('tailor-button')?.getBoundingClientRect().width > 100);
  await popup.close();
  await sleep(500);
  const buttonShot = await picture(list);
  popup = await kit.popup(list);
  await popup.until('found');
  await popup.click('go');
  await tailor.locator('tailor-note[data-asking]').waitFor({ state: 'attached' });
  await sleep(500);
  const askShot = await picture(tailor);
  await kit.stop();

  const browser = await chromium.launch();
  const canvas = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const style = `<style>${fonts}*{box-sizing:border-box}body{margin:0;width:1280px;height:800px;overflow:hidden;background:#0b1f3a;color:#fff;position:relative;font-family:Figtree}
    h1{margin:0;padding:44px 64px 0;font:600 52px/1.08 Newsreader;letter-spacing:-.018em}h1+p{margin:12px 0 0;padding:0 64px;font-size:24px;line-height:1.35;color:#c9d3e6}
    .page{position:absolute;left:64px;top:206px;width:1152px;height:720px;border-radius:14px 14px 0 0;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.45)}.page img{display:block;width:100%}
    .pop{position:absolute;right:96px;top:236px;width:410px;border-radius:14px;overflow:hidden;box-shadow:0 0 0 1px rgba(11,31,58,.1),0 30px 70px -10px rgba(11,31,58,.55)}.pop img{display:block;width:100%}</style>`;
  const make = async (file, title, text, shot, pop, spot = '') => {
    await canvas.setContent(`${style}<h1>${title}</h1><p>${text}</p><div class="page"><img src="${shot}"></div>${pop ? `<div class="pop" style="${spot}"><img src="${pop}"></div>` : ''}`);
    await canvas.evaluate(() => document.fonts.ready);
    await canvas.screenshot({ path: path.join(__dirname, file) });
  };
  await make('1-found.png', 'Looking at a job? Click the icon.', 'See the job title, company and first lines before you go on.', companyShot, foundShot);
  await make('2-filled-in.png', 'The posting is filled in for you', `Add your resume and get one tailored to that job. ${brand.price}, no account needed.`, tailorShot);
  await make('3-edit.png', 'You check it first', 'Read the whole posting, fix it, or paste your own.', companyShot, editShot, 'top:180px;width:400px');
  await make('4-button.png', 'A small button, if you want one', 'Turn it on for the job sites you use. Hide it any time.', buttonShot);
  await make('5-asks-first.png', 'Your draft is safe', 'It asks before it replaces a posting, and never touches your resume.', askShot);

  await canvas.setViewportSize({ width: 440, height: 280 });
  await canvas.setContent(`<style>body{margin:0;width:440px;height:280px;overflow:hidden;background:#0b1f3a;position:relative}.mark{position:absolute;left:36px;top:76px;width:128px;height:128px}.pop{position:absolute;left:204px;top:36px;width:300px;border-radius:12px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,.5)}.pop img{display:block;width:100%}</style>
    <svg class="mark" viewBox="0 0 106 106"><mask id="m" maskUnits="userSpaceOnUse" x="-10" y="-10" width="130" height="130"><rect x="-10" y="-10" width="130" height="130" fill="#fff"/><path d="${brand.mark.check}" fill="none" stroke="#000" stroke-width="22"/></mask><path d="${brand.mark.letter}" fill="#fff" mask="url(#m)"/><path d="${brand.mark.check}" fill="none" stroke="${brand.mark.accent}" stroke-width="12"/></svg><div class="pop"><img src="${foundShot}"></div>`);
  await canvas.screenshot({ path: path.join(__dirname, 'tile-440x280.png') });
  await browser.close();
})().catch((error) => { console.error(error); process.exit(1); });
