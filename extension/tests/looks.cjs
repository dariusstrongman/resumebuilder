// Pictures of every popup state, light and dark, normal and double size. OUT=folder
const { start } = require('./kit.cjs');
const out = process.env.OUT;
const scheme = process.argv[2] || 'light';
const states = { found: 'https://job-boards.greenhouse.io/harborpine/jobs/4000001', board: 'https://www.linkedin.com/jobs/search/?currentJobId=1', none: 'https://shop.example/teapot', framed: 'https://www.framed.example/careers/coordinator', short: 'https://tiny.example/jobs/helper', japanese: 'https://kakuu.example/recruit/haisha', edit: 'https://jobs.lever.co/harborpine/1a2b', sent: 'https://jobs.ashbyhq.com/harborpine/9f8e', checking: 'https://slow.example/jobs/late' };
(async () => {
  const kit = await start({ scheme });
  for (const [name, url] of Object.entries(states)) {
    const page = await kit.open(url);
    const popup = await kit.popup(page);
    await popup.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
    if (name === 'checking') await popup.run(`document.getElementById('main').dataset.view='checking'`);
    else if (name === 'sent') { await popup.until('found'); await popup.run(`document.getElementById('main').dataset.view='sent'`); }
    else await popup.until(['found', 'none', 'framed', 'edit'], 2500);
    if (name === 'edit') await popup.click('edit');
    if (name === 'none') await popup.run(`document.getElementById('paste').focus()`);
    await new Promise((done) => setTimeout(done, 200));
    const tall = await popup.run('document.documentElement.scrollHeight');
    console.log(`${name} ${tall}px${tall > 600 ? ' FAIL: taller than Chrome shows (600)' : ''}`);
    for (const zoom of [1, 2]) await popup.shot(`${out}/${name}-${scheme}-${zoom}x.png`, zoom);
    await page.close();
  }
  await kit.stop();
})().catch((error) => { console.error(error); process.exit(1); });
