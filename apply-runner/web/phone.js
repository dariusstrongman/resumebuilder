// The link carries its key behind the #, which a browser never sends to a server or writes into a log. Words from a company's page are only ever shown as text.
const key = location.hash.slice(1), el = (id) => document.getElementById(id);
const make = (tag, more = {}, ...inside) => { const one = Object.assign(document.createElement(tag), more); one.append(...inside.filter(Boolean)); return one; };
const call = (method, path, body) => fetch('/api/' + path, { method, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
const ask = async (method, path, body) => { try { const reply = await call(method, path, body); return { status: reply.status, ...await reply.json() }; } catch (_) { return { status: 0 }; } };
const STATE = { sent: 'Sent', 'confirm with employer': 'Confirm with employer', 'not confirmed': 'Not confirmed', 'needs you': 'Needs you', failed: 'Failed', waiting: 'In line', working: 'Working on it' };
const DO = { signin: 'Open the page and sign in', code: 'Open the page and enter the code', captcha: 'Open the page and answer the check', sign: 'Open the page and finish it', question: 'Open the page and finish it', employer: 'Open the page and enter the code', look: 'Open the page' };
const MODES = { review: ['Review', 'You press Send on every application.'], hybrid: ['Hybrid', 'Strong matches with nothing open go by themselves. You review the rest.'], auto: ['Auto', 'Everything with nothing open goes by itself.'] };
let shown = '', watching = null, all = [], drawn = '', later = [];
const gone = new Set();   // sent or put away on this phone a moment ago. The next card comes at once, not after the server's answer

// ---- one job at a time: read, answer, tick, Send ----
// An answer they gave a minute ago to the very same question stands there again, marked, and can be changed. Not where it may be another one at another company
const HERE = /\b(here|us|our|we|this (company|position|role|job|employer|location|store|facility)|company|why|salary|pay|wage|rate|start|commut|locat|relocat|travel|shift|schedule|hours)\b/i, given = new Map();
const same = (each) => each.ask.replace(/\s+/g, ' ').trim().toLowerCase() + '|' + each.options.join('|');
const before = (each) => each.kind === 'many' || each.aboutUs ? '' : each.paper && (!each.options.length || each.options.includes(each.paper)) ? each.paper : each.now && (!each.options.length || each.options.includes(each.now)) ? each.now : !HERE.test(each.ask) && given.get(same(each)) || '';
const bigChoice = (legend, options, done, className = '', first = '') => {
  const box = make('fieldset', { className }, legend), buttons = options.map((option) => { const one = make('button', { type: 'button', className: 'choice', textContent: option, onclick: () => { for (const each of buttons) each.setAttribute('aria-pressed', String(each === one)); done(option); } }); one.setAttribute('aria-pressed', String(option === first)); return one; });
  box.append(make('div', { className: buttons.length <= 2 ? 'two' : 'many' }, ...buttons));
  return box;
};
const noteOf = (each) => each.note && make('p', { className: 'hint', textContent: each.note });   // the company's own words under the question: they can turn it round
const hintOf = (each) => each.aboutUs && make('p', { className: 'hint', textContent: 'A program fills in this form for you. Please answer truthfully.' });
function question(each, id, done, first = '') {
  const note = first && make('p', { className: 'hint', textContent: each.paper ? 'From your resume. Is it right?' : each.now ? 'The company\'s page filled this in. Is it right?' : 'Your answer from before. Change it if it is different here.' });
  if (each.kind === 'many') { const on = new Set(); return make('fieldset', {}, make('legend', { textContent: each.ask }), noteOf(each), make('p', { className: 'hint', textContent: 'Tick all that apply.' }), ...each.options.map((option) => { const tick = make('input', { type: 'checkbox' }); tick.addEventListener('change', () => { if (tick.checked) on.add(option); else on.delete(option); done(on.size ? [...on] : ''); }); return make('label', { className: 'pick' }, tick, make('span', { textContent: option })); }), hintOf(each)); }
  if (each.options.length && each.options.length <= 8) { const box = bigChoice(make('legend', { textContent: each.ask }), each.options, done, '', first); if (each.note) box.firstElementChild.after(noteOf(each)); if (note) box.append(note); if (each.aboutUs) box.append(hintOf(each)); return box; }
  const box = each.options.length ? make('select', { id }, make('option', { value: '', textContent: 'Choose' }), ...each.options.map((option) => make('option', { value: option, textContent: option, selected: option === first })))
    : make(each.kind === 'long' ? 'textarea' : 'input', { id, value: first, ...(each.max ? { maxLength: each.max } : {}), ...(each.kind === 'long' ? { rows: 5 } : { type: each.kind === 'date' ? 'date' : 'text' }) });
  box.addEventListener('input', () => done(box.value.trim()));
  return make('div', {}, make('label', { htmlFor: id, textContent: each.ask }), noteOf(each), box, note, hintOf(each));
}
// the company's own words, all of them, and a tick that nobody sets but the person
function agreement(each, id, done) {
  const box = make('section', { className: 'agree' }, make('h3', { textContent: /^(sign|day)$/.test(each.kind) ? 'Your signature' : 'Only you can agree to this' }), make('div', { className: 'words', tabIndex: 0, textContent: each.text }));
  for (const link of each.links) box.append(make('a', { href: link.href, target: '_blank', rel: 'noopener noreferrer', textContent: `Read: ${link.text} (${new URL(link.href).host})` }));
  if (each.kind === 'tick') { const tick = make('input', { type: 'checkbox', id }); tick.addEventListener('change', () => done(tick.checked)); box.append(make('label', { className: 'pick' }, tick, make('span', { textContent: 'I have read this and I agree' }))); }
  else if (each.kind === 'pick' && each.options.length > 8) { const list = make('select', { id }, make('option', { value: '', textContent: 'Choose' }), ...each.options.map((option) => make('option', { value: option, textContent: option }))); list.addEventListener('input', () => done(list.value)); box.append(make('label', { htmlFor: id, textContent: 'Your choice' }), list); }
  else if (each.kind === 'pick') box.append(bigChoice(make('legend', { textContent: 'Your choice' }), each.options, done));
  else if (each.kind === 'day') { const line = make('input', { type: 'date', id }); line.addEventListener('input', () => done(line.value)); box.append(make('label', { htmlFor: id, textContent: `${each.ask}: pick the day` }), line); }
  else { const line = make('input', { type: 'text', id, autocomplete: 'off' }); line.addEventListener('input', () => done(line.value.trim())); box.append(make('label', { htmlFor: id, textContent: 'Type your full name to sign' }), line); }
  return box;
}
async function openResume(job, box) {
  box.textContent = 'Opening';
  const said = await ask('GET', `jobs/${job.id}/resume`);
  if (!said.base64) { box.textContent = 'That did not work. Try again'; return; }
  const bytes = Uint8Array.from(atob(said.base64), (letter) => letter.charCodeAt(0)), link = make('a', { href: URL.createObjectURL(new Blob([bytes], { type: said.type })), download: said.name, textContent: `Save the file (${said.name})` });
  box.replaceWith(make('div', { className: 'words', tabIndex: 0, textContent: said.text }), link);
}
function review(job, at, of) {
  const { card } = job, answers = Object.fromEntries(card.asks.map((each) => [each.ask, before(each)])), agreed = card.agreements.map(() => ''), send = make('button', { className: 'send', type: 'button' }), open = () => card.asks.filter((each) => !answers[each.ask]).length + agreed.filter((each) => !each).length;
  const look = () => { const left = open(); send.disabled = left > 0; send.textContent = left ? `${left} left for you` : card.more ? 'Go on to the next page' : 'Send'; };
  const file = make('button', { type: 'button', className: 'file', textContent: card.resume, onclick: () => openResume(job, file) });
  const one = make('article', { className: 'yours big' }, make('p', { className: 'state', textContent: of > 1 ? `${at} of ${of} ready for you` : 'Ready for you' }), make('h2', { textContent: job.title }),
    make('p', { className: 'under', textContent: [job.company, job.place, `on ${job.site}`].filter(Boolean).join(', ') }), make('p', { className: 'pay', textContent: job.pay || 'Pay is not in the ad' }), make('p', { className: 'goes', textContent: card.letter ? `This resume goes, with the letter ${card.letter}:` : 'This resume goes:' }), file,
    ...card.asks.map((each, i) => question(each, `${job.id}-q${i}`, (value) => { answers[each.ask] = value; look(); }, answers[each.ask])), ...card.agreements.map((each, i) => agreement(each, `${job.id}-a${i}`, (value) => { agreed[i] = value; look(); })));
  if (card.plan.length) one.append(make('details', {}, make('summary', { textContent: `What we filled in (${card.plan.length})` }), make('dl', {}, ...card.plan.flatMap(([name, value]) => [make('dt', { textContent: name }), make('dd', { textContent: value })]))));
  send.addEventListener('click', async () => {
    if (open()) return;
    gone.add(job.id); draw();   // the next one is there before this one has left
    const said = await ask('POST', `jobs/${job.id}/send`, { seal: card.seal, answers, agreed });
    if (said.ok) for (const each of card.asks) given.set(same(each), answers[each.ask]);
    if (!said.ok) { gone.delete(job.id); news(said.reason === 'changed' ? `The form of ${job.company} has changed. Please look at it once more.` : `${job.company}: this was not sent. Please try again.`); }
    shown = ''; load();
  });
  const wait = make('button', { type: 'button', className: 'plain', textContent: 'Later', onclick: () => { later = [...later.filter((id) => id !== job.id), job.id]; draw(); } });
  const no = make('button', { type: 'button', className: 'plain', textContent: "Don't send", onclick: async () => { if (!confirm(`Take ${job.title} at ${job.company} off your list?`)) return; gone.add(job.id); draw(); const said = await ask('DELETE', `jobs/${job.id}`); if (!said.ok) gone.delete(job.id); shown = ''; load(); } });
  look();
  one.append(make('div', { className: 'foot' }, send, make('div', { className: 'two' }, wait, no)));
  return one;
}
function news(text) { el('news').textContent = text; el('news').hidden = !text; }
function draw() {
  const mine = all.filter((job) => job.card && !gone.has(job.id)).sort((a, b) => later.indexOf(a.id) - later.indexOf(b.id) || a.at - b.at), [first] = mine, name = first ? [first.id, first.card.seal, mine.length].join() : '';
  if (name === drawn) return;
  // never under their fingers: the same job with the same questions stays as it is, only the count above it moves on
  if (first && drawn.startsWith([first.id, first.card.seal].join())) { drawn = name; el('deck').querySelector('.state').textContent = mine.length > 1 ? `1 of ${mine.length} ready for you` : 'Ready for you'; return; }
  drawn = name;
  el('deck').hidden = !first;
  el('deck').replaceChildren(...(first ? [review(first, 1, mine.length)] : []));
  if (first) scrollTo(0, 0);
}

// ---- the others ----
function card(job) {
  const yours = job.wait === 'live' || job.state === 'confirm with employer' && job.live, one = make('article', { className: yours ? 'yours' : '' }, make('p', { className: 'state', textContent: job.sending && !/^(sent|not confirmed|confirm with employer)$/.test(job.state) ? 'Sending' : STATE[job.state] || job.state }), make('h2', { textContent: job.title }), make('p', { className: 'under', textContent: `${job.company}, on ${job.site}` }));
  if (job.why) one.append(make('p', { className: 'why', textContent: job.why }));
  if (yours) one.append(make('button', { textContent: DO[job.code] || 'Open the page', onclick: () => watch(job) }));
  if (job.copy) one.append(copyButton(job));   // copy.js
  return one;
}
function modes(said) {
  el('modes').replaceChildren(make('legend', { textContent: 'Who presses Send' }), ...said.modes.map(({ id, open }) => make('label', { className: 'pick' }, make('input', { type: 'radio', name: 'mode', value: id, checked: id === said.mode, disabled: !open, onchange: async () => { const now = await ask('POST', 'mode', { mode: id }); if (!now.ok) news('That did not work.'); shown = ''; load(); } }), make('span', {}, make('strong', { textContent: MODES[id][0] }), ` ${MODES[id][1]}${open ? '' : ' Not open yet.'}`))));
}
async function load() {
  const said = await ask('GET', 'jobs');
  if (said.status === 401) { el('deck').hidden = true; return el('list').replaceChildren(make('p', { textContent: 'This link has ended. Open a new one from your account.' })); }
  if (!said.jobs) return;
  const now = JSON.stringify([said.jobs, said.mode, said.modes, said.mail, said.halted]);
  if (now === shown) return said.jobs;
  shown = now; all = said.jobs;
  for (const id of gone) if (!all.some((each) => each.id === id && each.card)) gone.delete(id);
  if (said.halted) news('Sending is stopped for everybody right now. Nothing is lost.');
  else if (said.mail.length) news(`A mail from ${[...new Set(said.mail.map((each) => each.sender))].slice(0, 3).join(', ')} could not reach you: your mail provider did not take it. Look into the application, and check the mail address on your account.`);
  else if (/^(Sending is|A mail)/.test(el('news').textContent)) news('');
  draw(); modes(said);
  const rest = all.filter((each) => !each.card).sort((a, b) => (b.wait === 'live') - (a.wait === 'live'));
  el('list').replaceChildren(...rest.map(card), ...(all.length ? [] : [make('p', { textContent: 'Nothing here yet.' })]));
  return said.jobs;
}

// ---- the live view ----
async function watch(job) {
  const me = watching = { job };
  el('live').hidden = false; el('picture').hidden = true; el('wait').hidden = false; el('wait').textContent = 'Opening the page. This takes a few seconds.';
  el('where').textContent = job.company; el('note').textContent = '';
  for (let i = 0; i < 60 && watching === me; i++) {
    const said = await ask('POST', `jobs/${job.id}/live/open`, { width: innerWidth, height: Math.max(420, el('screen').clientHeight) });
    if (said.ok && !said.opening) return stream(me);
    const now = (await load())?.find((each) => each.id === job.id);
    if (now && !now.wait && !/^(working|waiting)$/.test(now.state)) break;
    await new Promise((done) => setTimeout(done, 1500));
  }
  if (watching === me) el('wait').textContent = 'The page is not open any more. Close this and look at the list.';
}
async function stream(me) {
  me.stop = new AbortController();
  try {
    const reply = await fetch(`/api/jobs/${me.job.id}/live`, { headers: { Authorization: 'Bearer ' + key }, signal: me.stop.signal }), reader = reply.body.getReader(), text = new TextDecoder();
    for (let rest = ''; ;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + text.decode(value, { stream: true })).split('\n');
      rest = lines.pop();
      for (const line of lines) show(me, JSON.parse(line));
    }
  } catch (_) { /* closed */ }
  if (watching !== me) return;
  // one more step on the same page, such as a second sign-in screen: it opens again by itself
  el('wait').hidden = false; el('picture').hidden = true; el('wait').textContent = me.said || 'We go on from here.';
  for (let i = 0; i < 5 && watching === me; i++) { await new Promise((done) => setTimeout(done, 1500)); const now = (await load())?.find((each) => each.id === me.job.id); if (now?.live && now.wait) return watch(now); if (now && !/^(working|waiting)$/.test(now.state)) break; }
  if (watching === me) close();
}
function show(me, said) {
  if (watching !== me) return;
  if (said.frame) { me.size = said; el('picture').src = 'data:image/jpeg;base64,' + said.frame; el('picture').hidden = false; el('wait').hidden = true; }
  if (said.host) where(said);
  if (said.end) me.said = said.say;
}
function where({ host, secret }) {
  el('where').textContent = host;   // the real address of the page, not a name the page gave itself
  el('note').textContent = secret ? 'A password box. We pass it on to this page and keep no copy.' : 'This is the company\'s own page.';
  el('text').type = secret ? 'password' : 'text';
}
const input = async (what) => { if (!watching?.size) return; const said = await ask('POST', `jobs/${watching.job.id}/live/input`, what); if (said.host) where(said); };
let from = null;
el('screen').addEventListener('pointerdown', (event) => { from = { y: event.clientY, last: event.clientY }; });
el('screen').addEventListener('pointermove', (event) => { if (from && Math.abs(event.clientY - from.last) > 40) { input({ kind: 'scroll', ...spot(event), dy: (from.last - event.clientY) * 1.5 }); from.last = event.clientY; from.moved = true; } });
addEventListener('pointerup', (event) => { if (from && !from.moved && event.target === el('picture')) input({ kind: 'tap', ...spot(event) }); from = null; });
el('screen').addEventListener('wheel', (event) => input({ kind: 'scroll', ...spot(event), dy: event.deltaY }), { passive: true });
const spot = (event) => { const box = el('picture').getBoundingClientRect(); return { x: (event.clientX - box.left) / box.width * watching.size.width, y: (event.clientY - box.top) / box.height * watching.size.height }; };
el('picture').draggable = false;
el('type').addEventListener('submit', (event) => { event.preventDefault(); const { value } = el('text'); el('text').value = ''; if (value) input({ kind: 'text', text: value }); });
for (const button of document.querySelectorAll('[data-key]')) button.addEventListener('click', () => input({ kind: 'key', key: button.dataset.key }));
function close() { watching?.stop?.abort(); watching = null; el('live').hidden = true; el('picture').removeAttribute('src'); el('text').value = ''; shown = ''; load(); }
el('close').addEventListener('click', close);
el('done').addEventListener('click', async () => { if (watching) { const said = await ask('POST', `jobs/${watching.job.id}/live/done`); if (said.ok) close(); else el('note').textContent = 'The page still waits for something. Look at it once more.'; } });
el('stop').addEventListener('click', async () => { if (confirm('Stop everything that is not sent yet?')) { await ask('POST', 'stop'); shown = ''; load(); } });
el('forget').addEventListener('click', async () => { if (confirm('Delete your applications, answers and files here? We then also forget what was sent, so the same job could be sent again.')) { await ask('DELETE', 'me'); shown = ''; load(); } });
load();
setInterval(() => { if (!document.hidden) load(); }, 3000);
