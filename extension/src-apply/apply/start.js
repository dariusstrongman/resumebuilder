// Start from job links, without the dashboard. For the first real tries: everything stays on this computer until the person presses Submit on a page.
const $ = (id) => document.getElementById(id);
const DETAILS = [['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email'], ['phone', 'Phone'], ['street', 'Street and number'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP code'], ['linkedin', 'LinkedIn link'], ['website', 'Website']];
const { startMe = {}, resume: saved } = await chrome.storage.local.get(['startMe', 'resume']);
const field = (id, label, value = '') => { const box = document.createElement('label'), input = Object.assign(document.createElement('input'), { id, value, spellcheck: false, autocomplete: 'off' }); box.append(label, input); return box; };
for (const n of [1, 2, 3]) { const row = document.createElement('div'); row.append(field('link' + n, `Job link ${n}`)); const two = Object.assign(document.createElement('div'), { className: 'two' }); two.append(field('company' + n, 'Company'), field('title' + n, 'Job title')); row.append(two); $('jobs').append(row); }
for (const [name, label] of DETAILS) $('me').append(field('me-' + name, label, startMe[name]));
if (saved?.text) $('text').value = saved.text;
const read = (file) => new Promise((done, fail) => { const reader = new FileReader(); reader.onload = () => done(reader.result.split(',')[1]); reader.onerror = fail; reader.readAsDataURL(file); });
const say = (text, good = false) => { $('problem').textContent = text; $('problem').className = good ? 'good' : ''; };
const WHY = { site: 'We can not fill in this link yet. Open it and apply by hand.', link: 'This is no job link we can read.', resume: 'Choose a PDF or Word file of 5 MB at most, and paste the resume text.', busy: 'Another line of jobs is still open. Finish it, or close its window.', already: 'You already sent these.', 'company-limit': 'Two applications to one company in 30 days is the most.', size: 'The file is too big for this.', fields: 'Fill in the link, the company and the job title.' };
$('go').addEventListener('click', async () => {
  say('');
  const rows = [1, 2, 3].map((n) => ({ url: $('link' + n).value.trim(), company: $('company' + n).value.trim(), title: $('title' + n).value.trim() })).filter((row) => row.url);
  if (!rows.length || rows.some((row) => !row.company || !row.title)) return say(WHY.fields);
  const [file] = $('file').files, text = $('text').value.trim();
  if (!file || text.length < 50) return say(WHY.resume);
  const profile = Object.fromEntries(DETAILS.map(([name]) => [name, $('me-' + name).value.trim()]).filter(([, value]) => value));
  await chrome.storage.local.set({ startMe: profile });
  const type = /\.pdf$/i.test(file.name) ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', resume = { name: file.name, type, base64: await read(file) };
  const applications = rows.map((row) => ({ id: crypto.randomUUID(), ...row, resume, resumeText: text, profile: { country: 'United States', ...profile }, country: 'US' }));
  const said = await chrome.runtime.sendMessage({ type: 'lineup.self', applications });
  if (said?.ok) return say(said.step === 'ask' ? 'Answer the small window that opened.' : 'They are open in the new window.', true);
  const which = applications.find((each) => each.id === said?.id);
  say((which ? which.company + ': ' : '') + (WHY[said?.reason] || 'That did not work. Try again.'));
});
