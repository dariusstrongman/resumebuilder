// Real public job pages, by hand only: node live.cjs sites.json [name ...]
// sites.json: [{"name":"lever","list":"https://jobs.lever.co/acme","link":"/acme/[0-9a-f-]{36}$","max":2,"here":false}]   or "urls": [...]
// Never signed in, slow on purpose, and the first block or check page ends that site: nothing here tries to get past one.
// The ATSHack address is blocked, so nothing is sent. Writes live-out/NAME-N.txt (what was read) and prints one summary per page.
const fs = require('fs');
const { start, sleep } = require('./kit.cjs');
const BLOCK = /just a moment|verify (that )?you('| a)re (a )?human|are you a robot|access denied|security check|unusual traffic|additional verification|request blocked|pardon our interruption|performing security|enable javascript and cookies|captcha|help us protect glassdoor|403 forbidden|429 too many/i;
(async () => {
  const [file, ...names] = process.argv.slice(2);
  const sites = JSON.parse(fs.readFileSync(file, 'utf8')).filter((site) => !names.length || names.includes(site.name));
  fs.mkdirSync('live-out', { recursive: true });
  const kit = await start({ live: true });
  for (const site of sites) {
    const say = (line) => console.log(`[${site.name}] ${line}`);
    const visit = async (url) => {
      const page = await kit.context.newPage();
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }).catch((error) => ({ status: () => 0, error }));
      await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
      await sleep(4000);
      const status = response?.status?.() || 0;
      const look = await page.evaluate(() => ({ title: document.title, size: document.body?.innerText.length || 0, start: (document.body?.innerText || '').slice(0, 600) })).catch(() => ({ title: '', size: 0, start: '' }));
      const blocked = [401, 403, 429, 503, 999].includes(status) || (look.size < 3000 && BLOCK.test(look.title + ' ' + look.start)) || /\/(authwall|login|signin|checkpoint)/.test(new URL(page.url()).pathname);
      if (blocked || !status) { say(`STOP at ${url} -> ${page.url()} status ${status} "${look.title}" ${JSON.stringify(look.start.slice(0, 140))} ${response?.error?.message?.split('\n')[0] || ''}`); await page.close(); return null; }
      return page;
    };
    try {
      let urls = site.urls || [];
      let n = 0;
      const read = async (page) => {
        n++;
        const popup = await kit.popup(page);
        const state = await popup.until(['found', 'edit', 'framed'], 9000);
        const raw = await kit.worker().evaluate(async (address) => {
          const tab = (await chrome.tabs.query({})).find((each) => each.active);
          return tab ? (await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['page/reader.js', 'page/read-now.js'] }).catch((error) => [{ result: { error: String(error) } }]))[0].result : null;
        }, page.url()).catch(() => null);
        const truth = await page.evaluate(() => {
          const ld = [...document.querySelectorAll('script[type*="ld+json" i]')].map((s) => { try { return JSON.parse(s.textContent); } catch (_) { return null; } }).flat(3).flatMap((x) => [x, ...(x?.['@graph'] || [])]).find((x) => /JobPosting/.test(JSON.stringify(x?.['@type'] || '')));
          return { h1: [...document.querySelectorAll('h1')].map((h) => h.innerText.trim()).filter(Boolean).slice(0, 3), docTitle: document.title, ld: ld ? [ld.title, ld.hiringOrganization?.name, (ld.description || '').length] : null, body: document.body.innerText };
        });
        const text = raw?.text || state?.text || '';
        const norm = (t) => t.replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();
        const onPage = norm(truth.body), lines = text.split('\n').map((l) => l.replace(/^- /, '')).filter((l) => l.trim().length > 12);
        const offPage = lines.filter((line) => !onPage.includes(norm(line)));
        fs.writeFileSync(`live-out/${site.name}-${n}.txt`, [page.url(), JSON.stringify({ state: raw?.state, why: raw?.why, from: raw?.from, title: raw?.title, company: raw?.company, place: raw?.place }), JSON.stringify(truth.h1) + JSON.stringify(truth.ld) + truth.docTitle, '=== READ', text, '=== NOT VISIBLE ON PAGE', ...offPage, '=== PAGE', truth.body.slice(0, 40000)].join('\n'));
        if (site.html) fs.writeFileSync(`live-out/${site.name}-${n}.html`, await page.content());
        say(`${n} ${page.url().slice(0, 150)}\n   popup ${state?.view} | from ${raw?.from} ${raw?.why || ''} | TITLE ${raw?.title || state?.title} | COMPANY ${raw?.company || ''} | PLACE ${raw?.place || ''}\n   page h1 ${JSON.stringify(truth.h1).slice(0, 160)} | data ${JSON.stringify(truth.ld)} | tab "${truth.docTitle.slice(0, 110)}"\n   read ${text.length} of ${truth.body.length} on page, ${offPage.length}/${lines.length} lines not visible\n   starts ${JSON.stringify(text.slice(0, 130))}\n   ends ${JSON.stringify(text.slice(-170))}`);
        await popup.close();
      };
      if (site.list) {
        const page = await visit(site.list);
        if (!page) continue;
        if (site.scroll) { await page.mouse.wheel(0, 1500); await sleep(1500); }
        urls = await page.evaluate((link) => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => new RegExp(link).test(h)).map((h) => h.split('#')[0]))], site.link);
        say(`list ok, ${urls.length} job links`);
        if (site.here) await read(page);   // the list page shows a job beside the list
        else if (process.env.LISTS) { const popup = await kit.popup(page); const state = await popup.until(['found', 'edit', 'none', 'framed'], 9000); say(`on the list page the popup says: ${state?.view} ${state?.title || ''}`); await popup.close(); }
        const step = Math.max(1, Math.floor(urls.length / (site.max || 2)));
        urls = urls.filter((_, i) => i % step === 0).slice(0, site.max || 2);
        await page.close();
      }
      for (const url of urls) {
        await sleep(9000);
        const page = await visit(url);
        if (!page) break;
        await read(page);
        await page.close();
      }
    } catch (error) { say('could not be checked: ' + error.message.slice(0, 220)); }
  }
  await kit.stop();
})();
