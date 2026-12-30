const $ = (id) => document.getElementById(id);
const today = await chrome.runtime.sendMessage({ type: 'auto.today' });
const boxes = [];
const count = () => {
  const n = boxes.filter((box) => box.checked).length;
  $('go').textContent = n ? `Send ${n === 1 ? 'this application' : `these ${n} applications`}` : 'Nothing picked';
  $('go').disabled = !n;
};
if (!today?.list?.length) {
  $('head').textContent = 'No jobs are waiting';
  $('why').textContent = 'We make a new list the next time Autopilot starts.';
  $('go').hidden = true;
} else {
  $('head').textContent = today.list.length === 1 ? 'One job is ready to send' : `${today.list.length} jobs are ready to send`;
  for (const job of today.list) {
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', checked: true, value: job.id });
    const words = document.createElement('span'), title = document.createElement('b'), rest = document.createElement('span');
    title.textContent = job.title;
    rest.textContent = [job.company, job.place, Number.isFinite(job.match) ? job.match + '% match' : '', 'with ' + job.files.join(' and ')].filter(Boolean).join(', ');
    words.append(title, rest);
    const label = document.createElement('label'), row = document.createElement('li');
    label.append(box, words);
    row.append(label);
    $('jobs').append(row);
    box.addEventListener('change', count);
    boxes.push(box);
  }
  count();
}
$('go').addEventListener('click', async () => {
  $('go').disabled = true;
  const answer = await chrome.runtime.sendMessage({ type: 'auto.today', go: boxes.filter((box) => box.checked).map((box) => box.value) });
  if (answer?.ok) { $('head').textContent = 'Starting'; return; }
  $('fail').textContent = answer?.reason === 'busy' ? 'Autopilot is still working on other jobs. Try again in a few minutes.' : 'This list is too old. We make a new one the next time Chrome opens.';
  $('fail').hidden = false;
});
