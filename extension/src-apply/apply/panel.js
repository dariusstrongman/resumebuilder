// The small panel on the application page: what we filled in, what the person still answers, and "Did you send it?".
// Runs only in a tab that holds an application the person started on our site. It never sends the form.
(async () => {
  const say = async (type, more) => { try { return await chrome.runtime.sendMessage({ type, ...more }); } catch (_) { return null; } };
  if (globalThis.applyPanel) return;
  globalThis.applyPanel = true;
  const job = await say('apply.claim');
  if (!job) return;

  document.querySelectorAll('tailor-apply').forEach((old) => old.remove());
  const host = document.createElement('tailor-apply');
  host.style.cssText = 'all:initial!important';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    *{box-sizing:border-box}
    :host{color-scheme:light}
    section{position:fixed;z-index:2147483000;right:20px;bottom:20px;width:344px;max-width:calc(100vw - 24px);max-height:min(620px,calc(100dvh - 40px));display:flex;flex-direction:column;border:1px solid #d5dce7;border-radius:14px;background:#fff;color:#141a2c;box-shadow:0 18px 44px -18px rgba(11,31,58,.45);font:400 15px/21px Figtree,system-ui,sans-serif}
    header{display:flex;align-items:flex-start;gap:8px;padding:14px 8px 0 16px}
    h2{flex:1;margin:0;color:#0b1f3a;font:600 21px/25px Newsreader,Georgia,serif;text-wrap:balance}
    .body{overflow:auto;padding:4px 16px 16px;scrollbar-width:thin}
    p{margin:4px 0 0;color:#4a546b}
    h3{margin:16px 0 4px;font:600 14px/20px Figtree,system-ui,sans-serif}
    ul{margin:0;padding:0;list-style:none}
    button{font:600 15px/20px Figtree,system-ui,sans-serif;color:inherit;cursor:pointer}
    button:focus-visible,summary:focus-visible{outline:3px solid #ffb547;outline-offset:1px}
    .go{display:grid;grid-template-columns:18px 1fr;gap:8px;width:100%;padding:8px 0;border:0;border-top:1px solid #e3e7f0;background:none;text-align:left;font-weight:400}
    .go:hover b{text-decoration:underline}
    .go i{width:14px;height:14px;margin-top:3px;border:2px solid #9aa6bd;border-radius:50%}
    .go.done i{border-color:#1f7a4a;background:#1f7a4a}
    .go b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:600;overflow-wrap:anywhere}
    .go span span{display:block;color:#636c82;font-size:13px;line-height:18px}
    .must{color:#9a3b2e!important}
    details{margin-top:14px;border-top:1px solid #e3e7f0;padding-top:10px}
    summary{cursor:pointer;font-weight:600}
    dl{margin:6px 0 0;font-size:14px;line-height:19px}
    dt{margin-top:6px;color:#636c82;font-size:13px}
    dd{margin:0;overflow-wrap:anywhere}
    .row{display:flex;gap:10px;margin-top:14px}
    .row button,.sent{flex:1;min-height:44px;padding:0 14px;border:2px solid #d5dce7;border-radius:11px;background:#fff}
    .row .main{border-color:#ffb547;background:#ffb547;color:#0b1f3a}
    .sent{width:100%;margin-top:14px}
    .small{flex:none;display:grid;place-items:center;width:36px;height:36px;margin-top:-6px;border:0;border-radius:8px;background:none;color:#4a546b}
    .small:hover{background:#eef1f8}
    .draft{margin:0 0 8px 26px;padding:10px 12px;border-radius:10px;background:#f6f7fb;font-size:14px;line-height:20px;white-space:pre-line}
    .draft button{display:block;margin-top:8px;padding:0;border:0;background:none;color:#2b4c86;font-size:14px;text-decoration:underline}
    .shut .body{display:none}.shut header{padding-bottom:10px}
  </style><section role="region" aria-label="Your application"><header><h2 tabindex="-1"></h2><button class="small" aria-label="Make smaller" aria-expanded="true"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 7h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></header><div class="body" aria-live="polite"></div></section>`;
  const add = () => { if (!host.isConnected) document.body.append(host); };
  add();
  const box = root.querySelector('section'), title = root.querySelector('h2'), body = root.querySelector('.body'), small = root.querySelector('.small');
  small.addEventListener('click', () => { const shut = box.classList.toggle('shut'); small.setAttribute('aria-expanded', String(!shut)); small.setAttribute('aria-label', shut ? 'Open' : 'Make smaller'); });
  const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
  const show = (head, ...parts) => { add(); box.classList.remove('shut'); title.textContent = head; body.replaceChildren(...parts); };
  const name = [job.title, job.company].filter(Boolean).join(', ');

  function askSent() {
    const yes = make('button', { className: 'main', type: 'button', textContent: 'Yes, I sent it' });
    const no = make('button', { type: 'button', textContent: 'Not yet' });
    yes.addEventListener('click', async () => {
      const saved = await say('apply.sent');
      show(saved?.ok ? 'Marked as sent' : 'That did not work', make('p', { textContent: saved?.ok ? 'The job moves to Applied when you open your job list.' : 'Mark the job as Applied in your job list.' }));
      if (saved?.ok) setTimeout(() => host.remove(), 6000);
    });
    no.addEventListener('click', async () => { await say('apply.notyet'); if (report) list(); else show('Not sent yet', make('p', { textContent: 'Go back to the form when you are ready. We ask again after you send it.' })); });
    show('Did you send it?', make('p', { textContent: name }), make('div', { className: 'row' }, no, yes));
  }

  let report = null;
  const rows = [];
  function goTo(el) {
    const area = el.closest('.application-question,.field-wrapper,fieldset,.select') || el.parentElement;
    area.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    const before = area.style.outline;
    area.style.outline = '3px solid #ffb547';
    setTimeout(() => { area.style.outline = before; }, 2500);
    el.focus({ preventScroll: true });
  }
  function list() {
    rows.length = 0;
    const left = report.left.filter((each) => each.label || each.why);
    const must = left.filter((each) => each.required), can = left.filter((each) => !each.required);
    const lines = (all) => make('ul', {}, ...all.map((each) => {
      const why = each.byPage ? 'The page filled this in itself. Check it.' : each.why ? 'Only you can answer this: ' + each.why.toLowerCase().replace(/^your /, '') + '.' : each.open ? 'In your own words.' : 'Your resume does not say.';
      const button = make('button', { className: 'go', type: 'button' }, make('i'), make('span', {}, make('b', { textContent: each.label || each.why }), make('span', { textContent: why })));
      button.addEventListener('click', () => goTo(each.el));
      rows.push([each, button]);
      const row = make('li', {}, button);
      if (each.open && job.draft) {
        const use = make('button', { type: 'button', textContent: 'Put this draft in, then change it' });
        use.addEventListener('click', () => { applyFill.write(each.el, job.draft); goTo(each.el); });
        row.append(make('div', { className: 'draft' }, 'Draft, check it: ' + job.draft, use));
      }
      return row;
    }));
    const done = make('details', {}, make('summary', { textContent: `We filled in ${report.filled.length} ${report.filled.length === 1 ? 'field' : 'fields'}` }),
      make('dl', {}, ...report.filled.flatMap((each) => [make('dt', { textContent: each.label }), make('dd', { textContent: each.value })])));
    const sent = make('button', { className: 'sent', type: 'button', textContent: 'I sent it' });
    sent.addEventListener('click', askSent);
    const middle = !!site.next?.(form);   // a page of several: the person goes on, nothing is sent yet
    show(middle ? 'Filled in. Check it, then go on.' : 'Filled in. Check it, then submit.', make('p', { textContent: name }),
      ...(must.length ? [make('h3', { textContent: `You answer ${must.length} required ${must.length === 1 ? 'question' : 'questions'}` }), lines(must)] : [make('p', { textContent: 'Every required question has an answer.' })]),
      ...(can.length ? [make('details', {}, make('summary', { textContent: `${can.length} optional, left for you` }), lines(can))] : []), done, sent);
    aside(site.next?.(form) || site.submit?.(form));
    tick();
  }
  // the page's own button is never under our panel: then the panel stands on the left
  function aside(button) {
    box.style.left = box.style.right = '';
    const a = box.getBoundingClientRect(), b = button?.getBoundingClientRect();
    if (b?.width && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top) { box.style.right = 'auto'; box.style.left = '20px'; }
  }
  function tick() { for (const [each, button] of rows) button.classList.toggle('done', !each.byPage && !!applyFill.valueNow(each.item)); }

  if (job.state === 'pressed') return askSent();
  if (!job.here) return host.remove();
  show('Filling in your application', make('p', { textContent: 'This takes a few seconds. Please wait before you type.' }));
  const { site } = applyFill;
  const BLOCK = { signin: 'Sign in on this page first', code: 'Enter the code on this page first', captcha: 'Answer the check on this page first', terms: 'Read and answer the notice on this page first', ...site.asks };
  const OVER = { applied: 'You already applied for this job', closed: 'This job is closed', broken: 'The site is not working right now', choice: 'Choose "Apply Manually"', posting: 'Press Apply on this page', byhand: 'Fill in this page yourself' };
  let form = null, shown = '';
  for (let i = 0; !(form = applyFill.formOf()); i++) {
    const block = site.stop?.();   // the person's own account and checks are theirs. We wait and go on after
    const over = !block && OVER[site.ended?.() || site.where?.() || (site.closed?.() ? 'closed' : '')];
    if (block) { if (shown !== block) show(BLOCK[block], make('p', { textContent: 'We never see or fill in passwords or codes. When the form shows, we go on.' })); }
    else if (over) { if (shown !== over) show(over, make('p', { textContent: name })); if (site.ended?.()) return; }
    else if (i > 40 && (!site.step || site.onePage)) break;
    else if (i > 40) i = 0;
    const next = !block && site.link?.();   // this is the job's page, and its form has an address of its own
    if (next && await say('apply.follow', { url: next })) return;
    const other = !block && site.handover?.();
    if (other && !other.here) return show('This company takes applications on another site', make('p', { textContent: `${name}. Press Apply on this page. Then mark the job as Applied in your job list.` }));
    shown = block || over || '';
    await new Promise((done) => setTimeout(done, 250));
  }
  if (!form) return show('We could not find the form', make('p', { textContent: 'Apply on the page as usual. Then mark the job as Applied in your job list.' }));
  await new Promise((done) => setTimeout(done, 500));   // let the page finish building its own fields
  const me = applyPerson.read(job.text, job.profile);
  const answers = applyAnswers.maker({ given: job.answers, facts: job.facts, here: job.about, company: job.company, country: job.country, state: me.state, city: me.city });
  const fill = async () => {
    report = await applyFill.run({ form, me, resume: job.resume, letter: job.letter, answers, saved: job.saved || {} });
    if (site.isSend && !site.next?.(form) && !report.filled.length && !report.left.length) return show('Check everything, then submit', make('p', { textContent: 'Read the whole page. Only you send it.' }));   // the last page of a form in steps
    list();
  };
  await fill();
  title.focus({ preventScroll: true });
  // a form of several pages: each new page is filled in once, when the person gets there
  let at = site.step?.() || '', busy = false, asked = false, away = false;
  setInterval(async () => {
    if (busy || asked) return;
    tick();
    if (site.isSend && site.received?.(document.body.innerText)) { asked = true; await say('apply.pressed'); return askSent(); }
    const block = site.stop?.();   // signed out half way: the person signs in again, and the step is gone through again
    if (block) { if (!away) show(BLOCK[block], make('p', { textContent: 'We never see or fill in passwords or codes. When the form shows, we go on.' })); away = true; return; }
    const now = site.step?.() || '';
    if (!now || (now === at && !away && site.now?.().do !== 'fill') || !(form = applyFill.formOf())) return;
    at = now; away = false; busy = true;
    show('Filling in this step', make('p', { textContent: 'This takes a few seconds. Please wait before you type.' }));
    try { await new Promise((done) => setTimeout(done, 700)); await fill(); } finally { busy = false; }
  }, 1000);

  // the person sent it, or tried to: ask, never guess
  if (site.isSend) { document.addEventListener('click', (event) => { if (event.isTrusted && site.isSend(event.target)) say('apply.pressed'); }, true); return; }   // steps: the same button also saves, so the system says which press sends
  const pressed = (event) => { if (event.isTrusted) { say('apply.pressed'); setTimeout(askSent, 2500); } };
  form.addEventListener('submit', pressed, true);
  form.addEventListener('click', (event) => { if (event.target.closest?.('button[type="submit"],input[type="submit"],#btn-submit')) pressed(event); }, true);
  // a send button outside the form, and a last look at our answers when the person leaves a page
  document.addEventListener('click', (event) => {
    if (!event.isTrusted) return;
    const send = site.submit?.(form), next = site.next?.(form);
    if (next?.contains(event.target) || send?.contains(event.target)) applyFill.look().then((lost) => { if (lost.length && !busy) list(); });
    if (send?.contains(event.target) && !(form.contains(send) && send.matches('button[type="submit"],input[type="submit"],#btn-submit'))) pressed(event);   // also a link (JazzHR) or an element of the page's own (UKG)
  }, true);
})();
