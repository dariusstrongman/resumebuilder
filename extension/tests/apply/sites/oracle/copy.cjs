// The rebuilt pages, no download needed.   node copy.cjs [now|patched] [first|second|page-name] [--list]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { engine } = require('./run.cjs'), people = require('../../people.cjs'), read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name)));
const shapes = read('shapes.json'), key = read('key.json'), tileKey = read('tiles.json'), lists = read('lists.json'), args = process.argv.slice(2), patched = !args.includes('now');
const only = args.filter((arg) => !/^(now|patched|plain|slow|upload|refuse|abroad|--list)$/.test(arg)), same = (a, b) => String(a).toLowerCase().trim() === String(b).toLowerCase().trim(), digits = (text) => text.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
const NASTY = { plain: {}, slow: { slow: 4 }, upload: { failUpload: true }, refuse: { refuse: true }, abroad: { country: 'Canada', prefix: '+48' } };
(async () => {
  const bundle = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'render.jsx')], bundle: true, write: false }).outputFiles[0].text;
  const browser = await chromium.launch(), code = engine(patched), work = [], sum = {}, wrongs = [];
  for (const [name, shape] of Object.entries(shapes)) if (!only.length || only.includes(name) || only.includes(shape.from)) for (const who of Object.keys(people)) for (const nasty of Object.keys(NASTY).filter((each) => (!args.some((arg) => arg in NASTY) || args.includes(each)) && (each === 'plain' || who === 'robin' && patched))) work.push([name, shape, who, nasty]);
  await Promise.all(Array.from({ length: +process.env.JOBS || 6 }, async () => { while (work.length) {
    const [name, shape, who, nasty] = work.shift(), me = people[who], page = await browser.newPage(), row = sum[`${nasty} ${shape.from}`] ||= { pages: 0, right: 0, empty: 0, wrong: 0, left: 0, tiles: 0, tilesEmpty: 0 };
    await page.route('**/*', (route) => route.request().url() === shape.url ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><body><div id="root"></div></body></html>' }) : route.abort());
    page.on('pageerror', (error) => wrongs.push(`${name} ${who} page error ${error.message}`));
    await page.goto(shape.url);
    await page.evaluate((all) => Object.assign(window, all), { __form: { shape, lists }, __hostile: NASTY[nasty] });
    for (const content of [bundle, ...code]) await page.addScriptTag({ content });
    const out = await page.evaluate(async ({ text, profile, resume, letter }) => {
      let form; for (let i = 0; i < 80 && !(form = applyFill.formOf()); i++) await new Promise((done) => setTimeout(done, 100));
      const report = await applyFill.run({ form, me: applyPerson.read(text, profile), resume, letter });
      return { filled: report.filled.map(({ label, value }) => ({ label, value })), left: report.left.map(({ label }) => label), truth: window.truth(), tiles: window.tiles, open: !!document.querySelector('.profile-item-content'), sent: window.sent };
    }, { text: me.text, profile: me.profile, resume: me.resume, letter: me.letter });
    row.pages++;
    if (args.includes('--list')) console.log(name, who, nasty, JSON.stringify(out, null, 1));
    shape.fields.forEach((field, i) => {
      const kind = key[name][i], value = out.truth[i], want = kind === 'leave' ? null : kind === 'county' ? ['Pierce', 'Sangamon'] : me.right[kind];
      if (field.kind === 'tiles' || field.kind === 'email' || field.kind === 'country' && !want) return;
      if (!value) { want && kind !== 'county' ? row.empty++ : row.left++; if (out.filled.some((each) => each.label === field.label) && shape.fields.filter((each) => each.label === field.label).length === 1) wrongs.push(`${name} ${who} ${nasty} [${field.label}] we said it is filled in and it is not`); return; }
      if (want?.some((each) => kind === 'phone' ? digits(each) === digits(value) : same(each, value))) row.right++; else { row.wrong++; wrongs.push(`${name} ${who} ${nasty} [${field.label}] (${kind}) holds ${JSON.stringify(value)}`); }
    });
    const jobs = tileKey[who].work, schools = tileKey[who].education, months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], day = (value) => { const [month, year] = String(value).toLowerCase().split(' '); return value ? `${year}-${String(months.indexOf(month) + 1).padStart(2, '0')}` : undefined; };
    for (const tile of out.tiles) {
      const want = tile.type === 129 ? jobs.find((each) => each.employerName.includes(tile.employerName)) : schools.find((each) => each.educationalEstablishment.includes(tile.educationalEstablishment));
      const good = want && (tile.type === 129 ? want.jobTitle.includes(tile.jobTitle) && day(tile.startDate) === want.startDate && day(tile.endDate) === want.endDate && (tile.currentJobFlag === 'Y') === !!want.currentJobFlag : want.contentItemId.includes(tile.contentItemId) && (!tile.major || want.major?.includes(tile.major)));
      good ? row.tiles++ : wrongs.push(`${name} ${who} ${nasty} a tile that is not right ${JSON.stringify(tile)}`);
    }
    row.tilesEmpty += shape.fields.reduce((all, field) => all + ({ 'tiles-129': jobs.length, 'tiles-106': schools.length }[field.name] || 0), 0) - out.tiles.length;
    if (out.open) wrongs.push(`${name} ${who} ${nasty} a small form was left open`);
    if (out.sent) wrongs.push(`${name} ${who} ${nasty} SENT`);
    await page.close();
  } }));
  await browser.close();
  console.table(sum); console.log('WRONG:', wrongs.join('\n ') || 'none');
  process.exitCode = wrongs.length ? 1 : 0;
})().catch((error) => { console.error(error); process.exit(1); });
