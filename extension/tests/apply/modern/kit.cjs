// What the tests in this folder share. The engine is fill.js with engine.patch on top, made in memory: fill.js itself is not changed.
//   Needs: npm i playwright esbuild react@18 react-dom@18 react-select@5 (in extension/tests or above)
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const APPLY = path.join(__dirname, '../../../src-apply/apply');
const read = (file, or) => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : or;
const site = (id, file) => path.join(__dirname, '../sites', id, file);
function engine() {
  const own = fs.readFileSync(APPLY + '/fill.js', 'utf8');
  if (process.env.ENGINE === 'today' || /async function look\(/.test(own)) return own;   // the patch is in
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'engine-')), file = path.join(dir, 'fill.js');
  fs.writeFileSync(file, own);
  execFileSync('patch', ['-s', file, path.join(__dirname, 'engine.patch')]);
  const text = fs.readFileSync(file, 'utf8');
  fs.rmSync(dir, { recursive: true });
  return text;
}
const code = (id) => [fs.readFileSync(APPLY + '/person.js', 'utf8'), fs.readFileSync(`${APPLY}/sites/${id}.js`, 'utf8'), engine(), ...['answers', 'proof', 'auto-submit'].map((file) => fs.readFileSync(`${APPLY}/${file}.js`, 'utf8'))];
const bundle = (id) => require('esbuild').buildSync({ entryPoints: [site(id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const lists = (id) => ({ ...read(path.join(__dirname, '../lists.json')), ...read(site(id, 'lists.json'), {}) });
// a rebuilt form under its real-looking address. Nothing leaves the browser
async function open(browser, { id, shape, js, all, hostile = {}, scripts, outcome, late }) {
  const context = await browser.newContext(), page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (error) => page.errors.push(error.message));
  await page.route('**/*', (route) => route.request().isNavigationRequest() && route.request().frame() === page.mainFrame() ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
  await page.goto(shape.url);
  await page.evaluate(([form, how]) => { window.__form = form; window.__outcome = how; }, [{ shape, lists: all, hostile }, outcome]);
  await page.addScriptTag({ content: js });
  if (!late) await page.waitForSelector('html[data-ready]', { state: 'attached', timeout: 8000 }).catch(() => { throw new Error(`the copy did not draw: ${shape.url} ${page.errors[0] || ''}`); });
  for (const each of scripts) await page.addScriptTag({ content: each });
  page.done = () => context.close();
  return page;
}
module.exports = { read, site, engine, code, bundle, lists, open, IDS: ['ashby', 'smartrecruiters', 'workable', 'bamboohr'] };
