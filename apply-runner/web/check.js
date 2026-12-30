// The check: one job, one screen. What goes out, what is still open, what they agree to, and Send. The next job is already here when this one is sent.
// Nothing is chosen for them. An answer they gave a minute ago to the very same question stands there again, marked, and can be changed.
const checks = (() => {
  const box = el('check'), given = new Map(), drafts = new Map(), gone = new Map();
  const HERE = /\b(here|us|our|we|this (company|position|role|job|employer|location|store|facility)|company|why|salary|pay|wage|rate|start|commut|locat|relocat|travel|shift|schedule|hours)\b/i;   // may be another answer at another company
  const SAY = { true: 'Yes', false: 'No' };   // some pages have no other words for it
  let line = [], now = null, busy = '';
  const same = (each) => each.ask.replace(/\s+/g, ' ').trim().toLowerCase() + '|' + each.options.join('|');
  const draft = (job) => { if (!drafts.has(job.id + job.seen)) drafts.set(job.id + job.seen, { answers: {}, agreed: {}, before: new Set() }); return drafts.get(job.id + job.seen); };
  const left = (job) => { const d = draft(job); return [...job.asks.filter((each) => !d.answers[each.ask]?.length).map((each) => 'a' + job.asks.indexOf(each)), ...job.agrees.filter((each) => !d.agreed[each.id]).map((each) => 'v' + each.id)]; };

  function choice(name, options, value, pick) {
    return make('div', { className: options.every((each) => each.length < 14) ? 'opts' : 'opts long' }, ...options.map((option) => make('label', {}, make('input', { type: 'radio', name, value: option, checked: option === value, onchange: () => pick(option) }), make('span', { textContent: SAY[option] || option }))));
  }
  function ask1(job, each, i) {
    const d = draft(job), id = `a${i}`, many = each.kind === 'many', set = (value) => { d.answers[each.ask] = value; d.before.delete(each.ask); note.hidden = true; foot(job); };
    if (d.answers[each.ask] === undefined) {
      const old = !many && !HERE.test(each.ask) && given.get(same(each)), first = each.now && (!each.options.length || each.options.includes(each.now)) ? each.now : old || '';
      d.answers[each.ask] = first;
      if (first) d.before.add(each.ask);
    }
    const value = d.answers[each.ask], note = make('p', { className: 'small', hidden: !d.before.has(each.ask), textContent: each.now ? 'The company\'s page filled this in. Is it right?' : 'Your answer from before. Change it if it is different here.' });
    const field = many ? make('div', { className: 'opts long' }, ...each.options.map((option) => make('label', {}, make('input', { type: 'checkbox', checked: value.includes(option), onchange: (event) => { const on = [].concat(d.answers[each.ask] || []); set(event.target.checked ? [...on, option] : on.filter((one) => one !== option)); } }), make('span', { textContent: option }))))
      : each.options.length && each.options.length <= 8 ? choice(id, each.options, value, (said) => { set(said); on(job, id); })
      : each.options.length ? make('select', { onchange: (event) => set(event.target.value) }, make('option', { value: '', textContent: 'Choose' }), ...each.options.map((option) => make('option', { value: option, textContent: option, selected: option === value })))
        : make(each.kind === 'long' ? 'textarea' : 'input', { value, ...(each.max ? { maxLength: each.max } : {}), ...(each.kind === 'long' ? { rows: 4 } : { type: 'text' }), oninput: (event) => set(event.target.value.trim()) });
    if (!field.matches('.opts')) field.setAttribute('aria-label', each.ask);
    return make('fieldset', { id }, make('legend', { textContent: each.ask }), many && make('p', { className: 'small', textContent: 'Choose all that apply.' }), note, field, each.aboutUs && make('p', { className: 'small', textContent: 'A program fills in this form for you. Please answer truthfully.' }));
  }
  // their words in full. The box starts empty, every time and for every job
  function agree(job, each) {
    const d = draft(job), id = 'v' + each.id, set = (said) => { d.agreed[each.id] = said; foot(job); };
    const links = each.links.length && make('p', { className: 'small' }, 'It points to: ', ...each.links.flatMap((link, i) => [i ? ', ' : '', make('a', { href: link.url, target: '_blank', rel: 'noopener noreferrer', textContent: link.text })]));
    const field = each.kind === 'choice' ? choice(id, each.options, d.agreed[each.id], (said) => { set(said); on(job, id); })
      : each.kind === 'sign' ? make('input', { type: 'text', value: d.agreed[each.id] || '', placeholder: 'Type your full name', autocomplete: 'off', oninput: (event) => set(event.target.value.trim()) })
        : make('label', { className: 'tick' }, make('input', { type: 'checkbox', checked: d.agreed[each.id] === true, onchange: (event) => { set(event.target.checked); if (event.target.checked) on(job, id); } }), make('span', { textContent: 'I read this and I agree' }));
    if (each.kind === 'sign') field.setAttribute('aria-label', 'Your signature: ' + each.ask);
    return make('fieldset', { id, className: 'vow' }, make('legend', { textContent: each.kind === 'sign' ? `${job.company} asks you to sign` : `${job.company} asks you to agree` }), make('div', { className: 'words', tabIndex: 0, textContent: each.text }), links, field);
  }
  // to the next open one, or down to Send
  function on(job, id) { const open = left(job), all = [...box.querySelectorAll('fieldset')].map((each) => each.id), next = all.slice(all.indexOf(id) + 1).find((each) => open.includes(each)) || open[0]; if (next) el(next)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  function foot(job) { const n = left(job).length, button = el('send'); button.textContent = busy === job.id ? 'One moment' : n ? `${n} left to answer` : 'Send'; button.classList.toggle('wait', !!n); button.disabled = busy === job.id; }

  async function send(job) {
    const open = left(job), d = draft(job);
    if (open.length) return el(open[0]).scrollIntoView({ block: 'start' });
    busy = job.id; foot(job);
    const said = await ask('POST', `jobs/${job.id}/send`, { seen: job.seen, answers: Object.fromEntries(job.asks.map((each) => [each.ask, d.answers[each.ask]])), agreed: d.agreed });
    busy = '';
    if (said.ok) { for (const each of job.asks) given.set(same(each), d.answers[each.ask]); drafts.delete(job.id + job.seen); return leave(job); }
    if (said.reason === 'changed' && said.job) { line = line.map((each) => each.id === job.id ? said.job : each); now = said.job; draw('Something changed on the form. Please look again.'); return; }
    if (said.reason === 'closed') return leave(job);
    foot(job);
    el('say').textContent = said.status ? 'That did not go through. Nothing was sent. Try again.' : 'No connection. Nothing was sent. Try again.';
  }
  function leave(job) { gone.set(job.id, job.seen); line = line.filter((each) => each.id !== job.id); now = line[0] || null; draw(); shown = ''; load(); }
  async function resume(job) {
    const tab = open('', '_blank'), reply = await call('GET', `jobs/${job.id}/resume`);
    if (!reply.ok) return tab?.close();
    const link = URL.createObjectURL(await reply.blob());
    if (tab) tab.location = link; else location.href = link;
  }

  function draw(say = '') {
    box.hidden = !now;
    document.body.classList.toggle('checking', !!now);
    if (!now) return box.replaceChildren();
    const job = now, rows = job.rows.filter(([question]) => !job.asks.some((each) => each.ask === question));
    box.replaceChildren(
      make('p', { className: 'state', textContent: line.length > 1 ? `Ready to check: ${line.length}` : 'Ready to check' }),
      make('h2', { textContent: job.title }), make('p', { className: 'under', textContent: [job.company, job.place].filter(Boolean).join(', ') }),
      job.pay && make('p', { className: 'pay', textContent: job.pay }),
      make('button', { type: 'button', className: 'file', onclick: () => resume(job) }, make('span', { textContent: 'Resume that goes' }), make('strong', { textContent: job.resume })),
      ...job.asks.map((each, i) => ask1(job, each, i)), ...job.agrees.map((each) => agree(job, each)),
      rows.length && make('details', {}, make('summary', { textContent: `See the ${rows.length} answers we filled in` }), make('dl', {}, ...rows.flatMap(([question, value]) => [make('dt', { textContent: question }), make('dd', { textContent: value })]))),
      make('div', { className: 'foot' }, make('p', { id: 'say', role: 'status', textContent: say }), make('button', { id: 'send', type: 'button', onclick: () => send(job) }),
        make('div', { className: 'two' }, make('button', { type: 'button', className: 'plain', textContent: 'Later', onclick: async () => { await ask('POST', `jobs/${job.id}/later`); line = [...line.filter((each) => each.id !== job.id), job]; now = line[0]; draw(); } }),
          make('button', { type: 'button', className: 'plain', textContent: 'Don\'t apply', onclick: async () => { if (confirm(`Don't apply to ${job.title} at ${job.company}? We delete what we filled in.`)) { await ask('DELETE', `jobs/${job.id}`); leave(job); } } }))));
    foot(job);
    scrollTo(0, 0);
  }
  // what the server says now. The one on the screen stays under their fingers, unless it is not there any more
  return (jobs) => {
    line = [...line.map((each) => jobs.find((one) => one.id === each.id && one.wait === 'check')).filter(Boolean), ...jobs.filter((each) => each.wait === 'check' && !line.some((one) => one.id === each.id))].filter((each) => gone.get(each.id) !== each.seen);
    const mine = now && line.find((each) => each.id === now.id);
    if (now && mine && mine.seen === now.seen) { const state = box.querySelector('.state'); if (state) state.textContent = line.length > 1 ? `Ready to check: ${line.length}` : 'Ready to check'; return; }
    if (busy) return;
    now = mine || line[0] || null;
    draw();
  };
})();
