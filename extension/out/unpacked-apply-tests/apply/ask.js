const $ = (id) => document.getElementById(id);
const job = await chrome.runtime.sendMessage({ type: 'apply.ask' });
if (!job) window.close();
else {
  $('job').textContent = `${job.title}, ${job.company}`;
  $('host').textContent = job.site.host;
  $('file').textContent = job.letter ? `${job.file} and ${job.letter}` : job.file;
  $('chrome').textContent = `Chrome now asks if we may read and change pages on ${job.site.host}. We need that to fill in the form there. Only this site, and you can take it back any time.`;
  const answer = async (message) => { await chrome.runtime.sendMessage({ type: 'apply.answer', ...message }); window.close(); };
  $('yes').addEventListener('click', async () => {
    const allowed = await chrome.permissions.request({ origins: [job.site.origin] }).catch(() => false);
    if (allowed) answer({});
    else $('chrome').textContent = 'Not allowed yet. Press Yes again, or just open the page.';
  });
  $('plain').addEventListener('click', () => answer({ plain: true }));
  $('yes').focus();
}
