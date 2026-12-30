// dash_pictures.mjs (12-30): a picture of each tab in each state of dash_states.mjs.   node scripts/dash_pictures.mjs DIR [--browser webkit] [--width 390] [--tabs plan,settings]
import { mkdirSync } from 'node:fs';
import { engine, world } from './dashboard_world.mjs';
import { STATES } from './dash_states.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, dir = process.argv[2]; mkdirSync(dir, { recursive: true });
const e = await engine(arg('--browser', 'chromium')); let bad = 0;
for (const width of arg('--width', '390,768,1440').split(',').map(Number)) for (const [id, s] of Object.entries(STATES)) {
  const w = await world(structuredClone({ ...s, fail: null, feed: null, apply: null })); w.fail = s.fail || null; w.feed = s.feed || null; w.apply = s.apply || null; const t = await e.tab(width);
  try {
    for (const tab of arg('--tabs', 'jobs,resumes,plan,settings').split(',')) {
      await t.go('about:blank'); await t.go(w.url + '/account.html#' + tab); await t.ready(); await new Promise((r) => setTimeout(r, 250));
      const say = await t.js(`(() => { const o = [...document.querySelectorAll('.acc-panel *')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().right > innerWidth + 1 && getComputedStyle(x).position !== 'absolute').length; return [document.documentElement.scrollWidth > innerWidth + 1 || o > 0 ? 'wider than the screen (' + o + ')' : '', window.__errs.join(' | '), window.__cls > .05 ? 'jumps ' + window.__cls.toFixed(3) : ''].filter(Boolean).join('; '); })()`);
      if (say) { bad++; console.log('LOOK', width, id, tab, say); }
      const h = await t.js('document.documentElement.scrollHeight'); await t.shot(`${dir}/${id}-${tab}-${width}.png`); if (h > 1400 && width < 600) { await t.js(`scrollTo(0, ${800})`); await t.shot(`${dir}/${id}-${tab}-${width}-b.png`); await t.js('scrollTo(0, 1e6)'); await t.shot(`${dir}/${id}-${tab}-${width}-c.png`); } else if (h > 950) { await t.js('scrollTo(0, 1e6)'); await t.shot(`${dir}/${id}-${tab}-${width}-c.png`); }
    }
  } catch (x) { bad++; console.log('FAIL', width, id, x.message.slice(0, 200)); }
  await t.close(); w.close();
}
await e.close(); console.log(bad ? bad + ' to look at' : 'pictures: all fine'); process.exit(bad ? 1 : 0);
