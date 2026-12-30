// One public posting on each board whose robots rules allow it. No sign-in, one page load each, nothing is sent to ATSHack (its address is blocked here).
// Run by hand: node live.cjs URL [URL...]
const { start } = require('./kit.cjs');
(async () => {
  const kit = await start({ live: true });
  for (const url of process.argv.slice(2)) {
    try {
      const page = await kit.open(url).catch(async () => kit.context.pages().at(-1));
      await new Promise((done) => setTimeout(done, 2500));
      const popup = await kit.popup(page);
      let state = await popup.until(['found', 'edit', 'framed'], 3000);
      const line = [state.view, state.title, state.company, state.count, state.why].join(' | ');
      if (state.view === 'found') { await popup.click('edit'); state = await popup.state(); }
      const onPage = await page.evaluate(() => document.body.innerText.length);
      console.log(`${url}\n  ${line}\n  read ${state.text.length} of ${onPage} characters on the page, ${state.text.split('\n').filter((l) => l.startsWith('- ')).length} bullets\n  starts: ${JSON.stringify(state.text.slice(0, 160))}\n  ends: ${JSON.stringify(state.text.slice(-160))}`);
      await page.close();
    } catch (error) { console.log(url, 'could not be checked:', error.message.slice(0, 200)); }
  }
  await kit.stop();
})();
