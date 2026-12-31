// One job of the line, on the company's page: filled in as far as we can, then the few things only the person can do, one after the other.
// It presses "Next" on a page where nothing is the person's. It never presses Submit, and never reads or fills in a password or a code.
(async () => {
  if (globalThis.applyLineup) return;
  globalThis.applyLineup = true;
  const say = async (type, more) => { try { return await chrome.runtime.sendMessage({ type, ...more }); } catch (_) { return null; } };
  let job = await say('lineup.claim');
  if (!job) return;
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  const wait = globalThis.applyWait = (ms) => document.hidden ? Promise.race([say('auto.wait', { ms }).then((good) => good || sleep(ms)), sleep(ms + 1500)]) : sleep(ms);
  const { site } = applyFill;

  // ---- the panel ----
  const host = document.createElement('tailor-line');
  host.style.cssText = 'all:initial!important';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>*{box-sizing:border-box}:host{color-scheme:light}
    section{position:fixed;z-index:2147483000;right:20px;bottom:20px;width:344px;max-width:calc(100vw - 24px);max-height:min(560px,calc(100dvh - 40px));display:flex;flex-direction:column;border:1px solid #d5dce7;border-radius:14px;background:#fff;color:#141a2c;box-shadow:0 18px 44px -18px rgba(11,31,58,.45);font:400 15px/21px 'Segoe UI',system-ui,-apple-system,Roboto,sans-serif}
    header{padding:14px 16px 0}h2{margin:0;color:#0b1f3a;font:600 20px/25px 'Segoe UI',system-ui,-apple-system,Roboto,sans-serif;text-wrap:balance}h2:focus{outline:0}
    p{margin:4px 0 0;color:#4a546b;overflow-wrap:anywhere}.at{color:#636c82;font-size:13px}
    .body{overflow:auto;padding:6px 16px 0;scrollbar-width:thin}footer{padding:12px 16px 14px}
    ul{margin:8px 0 0;padding:0;list-style:none}button{font:600 15px/20px 'Segoe UI',system-ui,-apple-system,Roboto,sans-serif;color:inherit;cursor:pointer}
    button:focus-visible,summary:focus-visible{outline:3px solid #ffb547;outline-offset:1px}
    .go{display:grid;grid-template-columns:18px 1fr;gap:8px;width:100%;padding:8px 0;border:0;border-top:1px solid #e3e7f0;background:none;text-align:left}
    .go:hover b{text-decoration:underline}.go i{width:14px;height:14px;margin-top:3px;border:2px solid #9aa6bd;border-radius:50%}.go.done i{border-color:#1f7a4a;background:#1f7a4a}.go.done b{color:#636c82;font-weight:400}
    .go b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}.go span span{display:block;color:#636c82;font-size:13px;line-height:18px;font-weight:400}
    .main{width:100%;min-height:44px;padding:8px 14px;border:2px solid #ffb547;border-radius:11px;background:#ffb547;color:#0b1f3a}.main small{font-weight:400;font-size:13px}
    .row{display:flex;justify-content:space-between;gap:12px;margin-top:10px}.row button{padding:4px 0;border:0;background:none;color:#2b4c86;font-weight:400;font-size:14px;text-decoration:underline}
    details{margin-top:12px;border-top:1px solid #e3e7f0;padding-top:8px}summary{cursor:pointer;font-weight:600}dl{margin:6px 0 0;font-size:14px;line-height:19px}dt{margin-top:6px;color:#636c82;font-size:13px}dd{margin:0;overflow-wrap:anywhere}
    </style><section role="region" aria-label="Your applications"><header><h2 tabindex="-1"></h2><p class="at"></p><p class="note" role="status"></p></header><div class="body"></div><footer aria-live="polite"></footer></section>`;
  const title = root.querySelector('h2'), under = root.querySelector('.at'), body = root.querySelector('.body'), foot = root.querySelector('footer');
  chrome.runtime.onMessage.addListener((message) => { if (message?.type === 'lineup.note') { root.querySelector('.note').textContent = message.text; if (!host.isConnected) document.body.append(host); } });
  root.querySelector('.note').textContent = job.note;
  const make = (tag, props = {}, ...inside) => { const el = Object.assign(document.createElement(tag), props); el.append(...inside); return el; };
  const button = (text, act, className = '') => { const el = make('button', { type: 'button', textContent: text, className }); el.addEventListener('click', act); return el; };
  const show = (head, parts = [], acts = []) => { if (!host.isConnected) document.body.append(host); title.textContent = head; under.textContent = `Job ${job.number} of ${job.of}: ${job.title}, ${job.company}`; body.replaceChildren(...parts); foot.replaceChildren(...acts); };
  const text = (words) => make('p', { textContent: words });
  // one press for "this went wrong": which questions, which system, what we did. Never an answer, a name or a file
  const problem = () => button('Copy what went wrong', async (event) => {
    const rowOf = (each) => `- ${each.done ? 'done' : 'open'}: ${nice(each.label)}${each.byPage ? ' (written by the page)' : ''}`, words = [`${job.title}, ${job.company}`, `System: ${site.name}, page: ${location.host}${location.pathname}`, `Step: ${site.step?.() || 'one page'}, panel said: ${title.textContent}`, `On my list (${all.length}):`, ...all.map(rowOf), `Filled in by us (${report?.filled.length || 0}):`, ...(report?.filled || []).map((each) => `- ${nice(each.label)}`), ...(host.dataset.error ? [`Error: ${host.dataset.error}`] : [])].join('\n');
    try { await navigator.clipboard.writeText(words); } catch (_) { const box = make('textarea', { value: words }); root.append(box); box.select(); document.execCommand('copy'); box.remove(); }
    event.target.textContent = 'Copied. Paste it to us';
  });
  const later = () => button('Later, next job', async () => over(await say('lineup.later')));

  // ---- the end of this job, and of the line ----
  let ended = false;
  function over(now) {
    if (!now?.ok) return show('That did not work', [text('Mark the job as Applied in your job list.')]);
    ended = true;
    if (now.next) return show(job.step === 'sent' ? 'Sent' : 'Left for later', [text(`Next: ${now.next}. It is open in the next tab.`)]);
    const sum = `${now.sent} sent${now.already ? `, ${now.already} you had sent before` : ''}${now.limit ? `, ${now.limit} left out: two applications to the same company in 30 days is the most` : ''}.`;
    show(now.left.length ? 'These are left' : 'That was the last one', [text(sum), make('ul', {}, ...now.left.map((each) => make('li', {}, (() => { const go = button('', () => { ended = false; if (each.id !== job.id) say('lineup.show', { id: each.id }); else list(); }, 'go'); go.append(make('i'), make('span', {}, make('b', { textContent: each.company }), make('span', { textContent: each.title }))); return go; })())))], [button('Back to My jobs', () => say('lineup.home'), 'main')]);
  }
  const sent = async (proof) => { job.step = 'sent'; over(await say('lineup.sent', { proof })); };
  function askSent() {
    show('Did you send it?', [text('We could not see a receipt on this page.')], [button('Yes, I sent it', () => sent(''), 'main'), make('div', { className: 'row' }, button('Not yet', async () => { pressed = false; await say('lineup.notyet'); if (report) list(); else show('Not sent yet', [text('Go back to the form, or open this job again from your job list.')], [make('div', { className: 'row' }, later())]); }))]);
    title.focus({ preventScroll: true });
  }

  // ---- what only a person does ----
  const BLOCK = { signin: ['Sign in on this page', 'Your password stays between you and the page. When the form shows, we go on.'], code: ['Enter the code on this page', 'It is in your email or on your phone. We never read it. Then we go on.'], captcha: ['Answer the check on this page', 'When the form shows, we go on.'], terms: ['Read and answer the notice on this page', 'When the form shows, we go on.'], ...Object.fromEntries(Object.entries(site.asks || {}).map(([name, words]) => [name, [words, 'When the form shows, we go on.']])) };
  const OVER = { applied: 'You already applied for this job', closed: 'This job is closed', broken: 'The site is not working right now', choice: 'Choose "Apply Manually"', posting: 'Press Apply on this page', byhand: 'Fill in this page yourself' };
  const WIDGET = 'iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"]';
  const checkBox = () => [...document.querySelectorAll(WIDGET)].find((el) => { const box = el.getBoundingClientRect(); return /anchor|checkbox|turnstile|cloudflare/i.test(el.src) && !/size=invisible/i.test(el.src) && box.width > 60 && box.height > 40 && el.checkVisibility({ visibilityProperty: true }); });
  const stops = () => { const block = site.stop?.() || null; return block === 'captcha' && applyFill.formOf() ? null : block; };   // a check that stands on the form itself is one more thing on the list
  const checked = () => site.stop?.() !== 'captcha' && [...document.querySelectorAll('[name="g-recaptcha-response"],[name="h-captcha-response"],[name="cf-turnstile-response"]')].some((el) => el.value);

  let report = null, form = null, rows = [], since = 0, seconds = 0, pressed = false, filling = false, readyShown = false;
  setInterval(() => { if (!document.hidden && !ended) seconds++; }, 1000);
  // the question with its field. Never a whole form: then the field itself is what we frame
  const area = (el) => { const box = el.matches('[data-automation-id^="formField"],button,[type="submit"],[data-automation="btn-submit"]') || el.querySelector('label,legend,[class*="uestion"]') ? el : el.closest('.application-question,.field-wrapper,fieldset,.select') || el.parentElement || el; return box.getBoundingClientRect().height > 320 ? el : box; };
  let unframe = () => {};
  // a field inside a frame of the same site: its place on the screen, not in the frame
  const onScreen = (el) => { const box = el.getBoundingClientRect(), frame = el.ownerDocument.defaultView?.frameElement; if (!frame) return box; const out = frame.getBoundingClientRect(); return { left: box.left + out.left, right: box.right + out.left, top: box.top + out.top, bottom: box.bottom + out.top }; };
  function goTo(el) {
    const around = area(el);
    const target = el.matches('input,select,textarea,button,a,iframe,[tabindex]') ? el : el.querySelector('input:not([type="hidden"]),select,textarea,button,[tabindex]') || (el.closest('a[href],[tabindex],[role="combobox"]')?.tabIndex >= 0 ? el.closest('a[href],[tabindex],[role="combobox"]') : el);
    around.scrollIntoView({ block: 'center', behavior: 'auto' });   // at once: the next key already belongs to the field
    // our panel does not stand on the field: it goes to the other side when there is room
    // Right, left, or small at the top: where it hides the least of the question and its field
    const box = root.querySelector('section'), spots = [{}, { right: 'auto', left: '20px' }, { bottom: 'auto', top: '20px', maxHeight: '300px' }];
    const hides = () => { const a = box.getBoundingClientRect(); return [around, target].reduce((sum, el) => { const b = onScreen(el); return sum + Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)); }, 0); };
    const place = (spot) => Object.assign(box.style, { left: '', right: '', top: '', bottom: '', maxHeight: '' }, spot);
    let best = [Infinity, spots[0]];
    for (const spot of spots) { place(spot); const now = hides(); if (now < best[0]) best = [now, spot]; if (!now) break; }
    place(best[1]);
    unframe();   // one frame at a time
    const before = around.style.outline, off = setTimeout(() => unframe(), 2500);
    around.style.outline = '3px solid #ffb547';
    unframe = () => { clearTimeout(off); around.style.outline = before; unframe = () => {}; };
    target.focus({ preventScroll: true });
    // a control that takes no focus: then nothing has it, so no key can land in the field before
    let at = target.ownerDocument.activeElement; while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement;
    if (at && at !== target.ownerDocument.body && at !== target && !around.contains(at) && !target.contains(at)) at.blur?.();
  }
  const send = () => site.submit?.(form) || (site.isSend ? [...document.querySelectorAll('button,input[type="submit"],input[type="button"],[role="button"]')].find((el) => site.isSend(el) && el.checkVisibility()) : null) || null, forward = () => !site.submit?.(form) && site.next?.(form);
  const why = (each) => each.byPage ? 'The page filled this in itself. Check it.' : /sign/i.test(each.why || '') ? 'Sign here yourself.' : each.item?.pledge ? 'Read it. Tick it only if you agree.' : each.item?.kind === 'file' ? 'The page asks for a file we do not have.' : 'Your answer.';

  // our own file is on the page: its name shows, or the field holds it
  const attached = () => !!job.packet && document.body.innerText.includes(job.packet.resume.name);

  // what is still the person's right now. A question can come up after an answer, so the page is read anew each time
  function openNow() {
    const items = site.run ? [] : applyFill.collect(form), at =   // Workday reads its page itself, and says where each question stands now
      (item) => rows.find((row) => row.el === item.el || row.label === item.label);
    for (const each of report.left) if ((each.required || each.byPage || each.item?.pledge) && !at(each)) rows.push({ ...each, label: each.label || each.why });
    for (const item of items) if ((item.required || item.pledge) && !applyFill.valueNow(item) && !at(item) && !report.filled.some((each) => each.el === item.el || /File$/.test(each.key) && (each.el.contains(item.el) || each.label === item.label))) rows.push({ label: item.label, el: item.el, item });
    for (const row of rows) if (site.run) { row.el = row.item?.el || row.el; row.gone = !row.el.isConnected; row.done = row.byPage ? !!row.looked : !!applyFill.valueNow(row.item); }
    else { const now = items.find((item) => item.el === row.el) || (!row.el.isConnected && items.find((item) => item.label === row.label)); if (now) Object.assign(row, { el: now.el, item: now }); row.gone = !row.el.isConnected; row.done = row.byPage ? !!row.looked : !!applyFill.valueNow(row.item) || row.item?.kind === 'file' && attached(); }
    const keep = rows.widget;
    rows = rows.filter((row) => !row.gone);
    rows.widget = keep?.isConnected ? keep : null;   // it stays on the list, ticked, after it is answered
    const order = (a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1;
    rows.sort(order);
    const unread = site.run ? Object.assign([...(site.leave?.().open || [])], { at: [] }) : applyFill.unread(form, items), strange = unread.map((label, i) => ({ label, el: unread.at[i] || [...form.querySelectorAll('label,legend')].find((el) => el.textContent.trim().startsWith(label))?.closest('[data-automation-id^="formField"]') || form, unread: !site.run, item: {}, done: false })).filter(({ label, el }) => !el.readOnly && area(el).checkVisibility({ visibilityProperty: true }) && !rows.some((row) => row.label === label) && !(/\b(file|resume|cv|attach)/i.test(label) && attached())), widget = checkBox() || (site.stop?.() === 'captcha' && (document.querySelector('.g-recaptcha,.h-captcha,.cf-turnstile,[id*="recaptcha"]') || form)) || rows.widget;
    rows.widget = widget;
    return [...rows, ...strange, ...(widget ? [{ label: 'The "I am not a robot" check', el: widget, done: checked(), check: true }] : [])];
  }
  const complaint = () => String(site.refused?.() || site.leave?.().errors?.[0] || '').slice(0, 200);   // what the page itself says is wrong
  const drawn = () => all.map((each) => each.label + each.done).join('\n') + !!forward() + complaint();
  let all = [], last = '', told = -1;
  function list() {
    all = openNow();
    const open = all.filter((each) => !each.done).length;
    if (open !== told) say('lineup.left', { left: told = open });
    last = drawn();
    const left = all.filter((each) => !each.done), can = report.left.filter((each) => each.label && !each.required && !each.byPage && !each.item?.pledge && !applyFill.valueNow(each.item)), next = forward();
    const line = (each) => { const go = button('', () => step(each), 'go' + (each.done ? ' done' : '')); go.append(make('i'), make('span', {}, make('b', { textContent: nice(each.label) }), ...(each.done ? [] : [make('span', { textContent: each.check ? 'Only you can do this.' : each.unread ? 'We can not read this one. Have a look.' : why(each) })]))); return make('li', {}, go); };
    const more = (head, inside) => make('details', {}, make('summary', { textContent: head }), inside);
    const last_ = !next && !!send(), wrong = !left.length && complaint();
    const act = left.length ? 'Go to the next one' : next ? 'Next page' : 'Go to the Submit button';
    show(left.length ? `${left.length} left for you, then ${next || !last_ ? 'the next page' : 'Submit'}` : wrong ? 'The page wants a change' : next ? 'This page is done' : last_ ? 'Ready. Press Submit.' : 'This page is done. Go on with its own button.', [
      ...(wrong ? [text('It says: ' + wrong)] : []),
      ...(all.length ? [make('ul', {}, ...all.map(line))] : [text(next ? 'Nothing here is left for you.' : 'Everything is filled in. Have a look, then press Submit on the page.')]),
      ...(can.length ? [more(`${can.length} optional, left empty`, make('ul', {}, ...can.map(line)))] : []),
      ...(report.filled.length ? [more(`See the ${report.filled.length} answers we filled in`, make('dl', {}, ...report.filled.flatMap((each) => [make('dt', { textContent: each.label }), make('dd', { textContent: each.value })])))] : [])
    ], [...(left.length || next || last_ ? [button(act, () => step(), 'main')] : []), make('div', { className: 'row' }, later(), problem()), make('p', { className: 'at', textContent: 'Alt + N does the same as the yellow button.' })]);
  }
  // "ethnicityOptions" and "<p>I agree</p>" as a person writes them
  const nice = (label) => /^[a-z]+([A-Z][a-z]+)+$/.test(label) ? label.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, (one) => one.toUpperCase()) : label.replace(/<[^<>]{1,200}>/g, ' ').replace(/\s+/g, ' ').trim() || label;
  // one step on: the next thing that is the person's, then the next page, then the Submit button. Pressing that is theirs
  async function step(which) {
    if (blank && !ended && !pressed) return void (await turnPage() && (blank = false));
    if (!report || filling || ended || pressed) return;
    all = openNow();   // as it is this moment: the person may have answered a blink ago
    const to = which || all.find((each) => !each.done);
    if (to) { if (to.byPage) to.looked = rows.find((row) => row.el === to.el).looked = true; return goTo(to.el); }
    if (forward()) return turnPage();
    const button = send();
    if (button) goTo(button);
  }
  // turned: we are past the first page. blank: this one has nothing to fill in, such as a last look at everything
  let turned = false, blank = false;
  async function turnPage() {
    const next = forward(), at = site.step?.() || '';
    if (!next || !(await say('lineup.page')) || !applySend.next(next)) return false;
    for (const end = Date.now() + 20000; Date.now() < end; await wait(250)) { if (site.refused?.()) return false; if ((site.step?.() || '') !== at) { turned = true; return true; } }
    return false;
  }

  // ---- the person's own hand ----
  const byKey = (event) => { if (event.isTrusted && event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyN' && !ended) { event.preventDefault(); event.stopImmediatePropagation(); step(); } };
  const byHand = async (event) => {
    if (!event.isTrusted || pressed || ended || !form) return;
    const button = site.submit?.(applyFill.formOf() || form);
    const hit = event.type === 'click' && site.isSend?.(event.target) || button && (!site.isSend || event.type === 'click') && (event.type === 'submit' ? button.form === event.target && (!event.submitter || event.submitter === button) : button.contains(event.target));
    if (!hit) return;
    // Chrome holds a form back when something required is empty: that was no send
    if (event.type === 'click' && button?.form && !button.form.noValidate && !button.formNoValidate && button.type === 'submit' && !button.form.checkValidity()) return;
    pressed = true;
    await say('lineup.pressed', { seconds });
    receipt();
  };
  // also in a frame of the same site, where some systems keep the whole form. A frame that loads again is a new one
  const heard = new WeakSet();
  const listen = () => { for (const view of [window, ...[...document.querySelectorAll('iframe')].map((el) => { try { return el.contentDocument && el.contentWindow; } catch (_) { return null; } })]) {
    if (!view || heard.has(view.document)) continue;
    heard.add(view.document);
    view.document.addEventListener('keydown', byKey, true);
    for (const type of ['submit', 'click']) view.document.addEventListener(type, byHand, true);
  } };
  listen(); setInterval(listen, 1000);
  async function receipt() {
    show('Waiting for the receipt', [text('This takes a moment.')]);
    for (const end = Date.now() + 9000; Date.now() < end; await wait(300)) {
      const proof = applyProof.read(site, job.form);
      if (proof) return sent(proof);
      const block = site.stop?.();
      if (block) { show(...[BLOCK[block][0], [text(BLOCK[block][1])]]); await wait(700); if (!site.stop?.()) continue; for (; site.stop?.();) await wait(500); }
      const refused = site.refused?.();
      if (refused && report) { pressed = false; await say('lineup.notyet'); show('The page did not take it', [text(refused)], [button('Show the list', list, 'main')]); return; }
    }
    askSent();
  }

  // ---- go ----
  if (job.step === 'pressed') { pressed = true; return receipt(); }
  let shown = '', failed = 0;
  const pages = async () => { for (let slow = 0; ; await wait(300)) {   // page by page, as long as nothing on it is the person's
    if (ended) return;
    if (pressed || filling) continue;
    if (!job.packet) {   // a sign-in page or the like. When the address names the job again, ask once more
      const now = site.key?.(new URL(location.href));
      if (now === job.key || job.here) job = await say('lineup.claim') || job;
    }
    const link = job.packet && !applyFill.formOf() && !site.stop?.() && site.link?.();   // this is the job's page, and its form has an address of its own
    if (link && await say('lineup.follow', { url: link })) return;
    const other = job.packet && !applyFill.formOf() && !site.stop?.() && site.handover?.();
    if (other && !other.here) { if (shown !== 'other') show('This company takes applications on another site', [text('Press Apply on this page. We can not fill in that one yet.')], [make('div', { className: 'row' }, button('I sent it', () => sent('')), later())]); shown = 'other'; continue; }
    const block = stops(), state = !block && OVER[site.ended?.() || site.where?.() || (site.closed?.() ? 'closed' : '')];
    if (block || state) { const head = block || state; if (shown !== head) show(block ? BLOCK[block][0] : state, block ? [text(BLOCK[block][1])] : [], [make('div', { className: 'row' }, later())]); shown = head; report = null; continue; }
    if (!job.packet) { if (++slow === 20) show('Go on to the form', [text('When it shows, we fill it in.')], [make('div', { className: 'row' }, later())]); await wait(500); continue; }
    const step_ = site.step?.() || '', found = applyFill.formOf();
    if (!found && turned && !report && ++slow === 12) {
      blank = true;
      show('Nothing to fill in here', [text(site.next?.() ? 'Read this page, then go on.' : 'Read this page, then go on with its own button.')], [...(site.next?.() ? [button('Next page', () => step(), 'main')] : []), make('div', { className: 'row' }, later(), problem())]);
    }
    if (!found) { if (!report && !turned && ++slow === 40) show('We could not find the form', [text('Fill it in on the page as usual, or leave it for later.')], [make('div', { className: 'row' }, later(), problem())]); if (report && applyProof.read(site, job.form)) { pressed = true; await say('lineup.pressed', { seconds }); return receipt(); } continue; }   // sent in a way we did not see
    if (report && since === step_) { form = found; const now = openNow(); all = now; if (drawn() !== last) list(); continue; }
    slow = 0; shown = ''; blank = false; since = step_; form = found; filling = true; rows = [];
    show('Filling in', [text('This takes a few seconds.')]);
    await wait(500);
    const { packet } = job, me = applyPerson.read(packet.text, packet.profile);
    const answers = applyAnswers.maker({ given: packet.given, facts: packet.facts, company: packet.company, country: packet.country, state: me.state, city: me.city, here: { ...(packet.facts?.referral ? { referral: packet.facts.referral } : {}), ...packet.about } });
    // whatever goes wrong or takes too long, the person never stands before a page that says "Filling in"
    let late = false;
    const done = await Promise.race([applyFill.run({ form, me, resume: packet.resume, letter: packet.letter, answers, saved: packet.saved || {}, halted: () => late }).catch((error) => ({ error })), wait(90000).then(() => ({ error: 'slow' }))]);
    late = true;
    if (done.error) { host.dataset.error = String(done.error?.stack || done.error).slice(0, 300); report = { filled: [], left: [] }; }
    else { report = done; late = false; await wait(600); await applyFill.look().catch(() => []); }
    filling = false;
    form = applyFill.formOf() || form;
    all = openNow();
    if (!all.some((each) => !each.done) && forward() && !site.refused?.() && (!site.done || site.done(form)) && await turnPage()) { report = null; continue; }
    list();
    if (!readyShown && !document.hidden) title.focus({ preventScroll: true });
    readyShown = true;
  } };
  // a page we did not expect must never leave the person with a panel that says "Filling in": say it, try once more, then it is theirs
  while (failed < 2) try { await pages(); break; } catch (error) {
    failed++; filling = false; report = null; rows = []; host.dataset.error = String(error?.stack || error).slice(0, 400);
    if (failed === 2) show('Please finish this one yourself', [text('Something on this page did not work with us. What we filled in stays.')], [make('div', { className: 'row' }, later(), problem())]);
  }
})();
