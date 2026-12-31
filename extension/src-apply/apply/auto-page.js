// Autopilot on the application page: fill in, read back, ask, send once, look for proof. It never presses a second time.
(async () => {
  if (globalThis.applyAuto) return;
  globalThis.applyAuto = true;
  const say = async (type, more) => { try { return await applyBridge.say({ type, ...more }); } catch (_) { return null; } };
  const job = await say('auto.claim');
  if (!job) return;
  const { nonce } = job;
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
  const wait = globalThis.applyWait = (ms) => document.hidden ? Promise.race([say('auto.wait', { ms }).then((good) => good || sleep(ms)), sleep(ms + 1500)]) : sleep(ms);
  const { site } = applyFill;
  const tell = (type, more) => say(type, { nonce, ...more });

  // ---- a small sign that says what is going on, with Stop ----
  const host = document.createElement('tailor-auto');
  host.style.cssText = 'all:initial!important';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>*{box-sizing:border-box}section{position:fixed;z-index:2147483000;right:20px;bottom:20px;width:330px;max-width:calc(100vw - 24px);padding:16px;border-radius:14px;background:#0b1f3a;color:#fff;box-shadow:0 18px 44px -14px rgba(11,31,58,.6);font:400 15px/21px Figtree,system-ui,sans-serif}
    h2{margin:0 0 2px;font:600 21px/26px Newsreader,Georgia,serif}p{margin:0;color:#cdd6e6;overflow-wrap:anywhere}button{margin-top:12px;width:100%;min-height:44px;border:0;border-radius:11px;background:#ffb547;color:#0b1f3a;font:700 16px/1 Figtree,system-ui,sans-serif;cursor:pointer}button:focus-visible{outline:3px solid #fff;outline-offset:2px}
    ol{margin:10px 0 0;padding:0;list-style:none}li{color:#9fb0cb}li.now{color:#fff;font-weight:600}li.done::before{content:"\\2713  ";color:#7fd6a4}</style>
    <section role="status"><h2></h2><p></p><ol><li>Fill in</li><li>Read everything back</li><li>Send once</li><li>Wait for the company's confirmation</li></ol><button type="button">Stop Autopilot</button></section>`;
  if (!job.quiet) document.body.append(host);   // quiet: nobody sits in front of this window
  const title = root.querySelector('h2'), under = root.querySelector('p'), stopButton = root.querySelector('button'), steps = [...root.querySelectorAll('li')];
  const show = (head, text, at) => { title.textContent = head; under.textContent = text; steps.forEach((each, i) => { each.className = i < at ? 'done' : i === at ? 'now' : ''; }); };
  let stopped = false;
  stopButton.addEventListener('click', async () => { stopped = true; stopButton.remove(); show('Autopilot stopped', 'Nothing more is sent.', -1); await say('auto.stop'); });
  // Stop from the dashboard or from our own page
  applyBridge.hear((message) => { if (message?.type === 'auto.halt' && stopButton.isConnected) { stopped = true; stopButton.remove(); show('Autopilot stopped', 'Nothing more is sent.', -1); } });
  const name = `${job.title}, ${job.company}`;

  // ---- proof ----
  async function confirm(until) {
    stopButton.remove();   // too late to call it back
    show('Sent. Waiting for proof', name, 3);
    while (Date.now() < until) {
      const proof = applyProof.read(site, job.form);
      if (proof) {
        show('Sent and confirmed', name, 4);
        return tell('auto.end', { end: 'sent', proof, url: location.origin + location.pathname });
      }
      // in, but the employer waits for a code the person gets by email or text
      const held = applyProof.held(site, job.form);
      if (held) { show('Confirm with the employer', held, -1); return tell('auto.end', { end: 'held', proof: held, why: held, sameForm: true, url: location.origin + location.pathname }); }
      const block = blocked();
      if (block && await personDoes(block)) { until = Date.now() + 60000; continue; }
      if (block) { show('This one needs you', BLOCK[block], -1); return tell('auto.end', { end: 'refused', code: block, why: BLOCK[block] }); }
      const refused = site.refused?.();
      if (refused) { show('This one needs you', refused, -1); return tell('auto.end', { end: 'refused', code: 'refused', why: 'The page did not take it: ' + refused }); }
      await wait(400);
    }
    show('Not confirmed', 'Check your email or this page. We will not send it again.', -1);
    return tell('auto.end', { end: 'unconfirmed' });
  }

  // ---- things only a person does ----
  const BLOCK = { signin: 'The page asks you to sign in.', code: 'The page asks for a code. It is in your email.', captcha: 'The page asks if you are a person.' };
  const WIDGET = 'iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="arkoselabs"]';
  const seen = (el) => { const box = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.height > 60 && box.width > 60 && box.top > -500; };
  const blocked = () => site.stop?.() || ([...document.querySelectorAll(WIDGET)].some((frame) => (/challenge|bframe|turnstile|cloudflare|arkose/i.test(frame.src + frame.title) || /anchor|checkbox/i.test(frame.src) && !/size=invisible/i.test(frame.src)) && seen(frame)) ? 'captcha' : null);

  // Only the person signs in, enters a code or answers a check. The extension says no here, and we stop as always. The server runner shows them
  // this very page on their phone and says "wait". We touch nothing while they are at it, and go on when it is gone.
  let holding = false;
  async function personDoes(block) {
    if (!(await tell('auto.block', { code: block }))?.wait) return false;
    holding = true;
    for (let calm = 0; calm < 3 && !stopped; await wait(500)) calm = blocked() ? 0 : calm + 1;
    holding = false;
    await tell('auto.freed');
    return !stopped;
  }

  // the address names another job: a page can turn into one without loading again
  const elsewhere = () => { const now = site.key?.(new URL(location.href)); return !!(job.key && now && now !== job.key); };

  if (job.mode === 'confirm') return confirm(Math.max(job.until, Date.now() + 1500));

  let over = false, sending = false, moves = false;   // over: this page's work is done, whoever ended it
  const alive = setInterval(() => tell('auto.alive'), 15000);
  const stopHere = (head, text) => { over = true; clearInterval(alive); show(head, text, -1); };
  globalThis.applyAutoBroke = () => over || stopped || sending ? null : needs('stuck', 'Autopilot could not go on with this page.');
  const needs = (code, why, asks) => { stopHere('This one needs you', why); return tell('auto.end', { end: 'needs', code, why, asks }); };
  if (job.mode === 'lost') return needs('lost', 'The page went somewhere else.');
  const { packet } = job;
  // the person's own hand on the page always wins
  for (const type of ['keydown', 'mousedown']) document.addEventListener(type, (event) => {
    if (!event.isTrusted || sending || over || holding || event.target === host) return;
    stopHere('You took over', 'Autopilot is paused. Nothing was sent.');
    tell('auto.takeover');
  }, true);
  // After we stopped, the person may send it themselves. The next run has to know
  const byHand = (event) => {
    if (!event.isTrusted || sending || !(over || stopped || holding)) return;
    const button = site.submit?.(applyFill.formOf() || document.createElement('form'));
    if (button && (event.type === 'submit' ? button.form === event.target && (!event.submitter || event.submitter === button) : button.contains(event.target))) say('auto.byhand', { how: event.type });
  };
  for (const type of ['submit', 'click']) window.addEventListener(type, byHand, true);
  const limit = (work, ms) => Promise.race([work, wait(ms).then(() => 'slow')]);
  const head = `Autopilot, job ${job.number} of ${job.of}`;
  const me = applyPerson.read(packet.text, packet.profile), known = () => applyAnswers.maker({ given: packet.given, facts: packet.facts, company: packet.company, country: packet.country, state: me.state, city: me.city, here: { ...(packet.facts?.referral ? { referral: packet.facts.referral } : {}), ...(packet.here || {}) } });
  if (Array.isArray(packet.facts?.leaving)) me.leaving = packet.facts.leaving;
  if (job.check) applyFill.told = true;   // questions with the same words get a name of their own
  let answers = known(), resumeIn = !!job.resumeIn, fileAsked = !!job.fileAsked;

  for (let turn = 0; turn < 30 && !over && !stopped; turn++) {
    // ---- find the form, or what is in its place ----
    show(head, name, 0);
    let form = null;
    for (let end = Date.now() + 20000; Date.now() < end && !over && !stopped; await wait(250)) {
      const block = blocked();
      if (block && await personDoes(block)) { end = Date.now() + 20000; continue; }
      if (block) return needs(block, site.stops?.[block] || BLOCK[block]);
      const over = site.ended?.() || '';
      if (over === 'applied') return needs('duplicate', 'You already applied for this job.');
      if (over === 'closed' || site.closed?.()) { stopHere('This job is closed', name); return tell('auto.end', { end: 'failed', code: 'closed-job', why: 'The job is closed.' }); }
      // a "Next" that was the send button after all. The receipt says so, and the person hears it
      const proof = (job.pages || turn) && applyProof.read(site, job.form);
      if (proof) { stopHere('Sent and confirmed', name); return tell('auto.end', { end: 'sent', proof, url: location.origin + location.pathname }); }
      if ((form = applyFill.formOf())) break;
    }
    if (over || stopped) return;
    if (elsewhere()) return needs('lost', 'The page went to another job.');
    if (!form && site.endsHere && (job.pages || turn)) return needs('stuck', 'The page did not go on. Nothing was sent. Please finish this one yourself.');
    if (!form && (job.pages || turn)) return needs('gone', 'We pressed "Next" and the form was gone. It may be sent. Check your email or the page.');
    if (!form) return needs('no-form', 'We could not find the form on this page.');
    await wait(500);

    // ---- fill in ----
    let late = false;
    const report = await limit(applyFill.run({ form, me, facts: packet.facts, resume: packet.resume, letter: packet.letter, answers, agreed: packet.agreed, saved: packet.saved || {}, halted: () => over || stopped || late }), 100000);
    late = true;
    if (over || stopped) return;
    if (report === 'slow') return needs('slow', 'This page was too slow to fill in.');
    if (report.filled.some((each) => each.key === 'resumeFile')) resumeIn = true;
    if (document.querySelector('input[type="file"]') || applyFill.collect(applyFill.formOf() || form).some((item) => item.kind === 'file')) fileAsked = true;

    // ---- read everything back. One doubt is enough to leave it to the person ----
    show(head, name, 1);
    await wait(900);
    const items = () => applyFill.collect(applyFill.formOf() || form);
    const read = () => items().map((item) => [item.label, applyFill.valueNow(item)]).filter(([, value]) => value);
    const lost = await applyFill.look();
    if (over || stopped) return;
    if (lost.length) return needs('page-answer', 'The page did not keep an answer.', lost);
    const plan = read();
    // per field: our own value under our own question. The same words in another box are somebody else's doing
    const ours = (item, value) => report.filled.some((each) => /File$/.test(each.key) ? each.value === value && each.el.contains(item.el) : each.value === value && each.label === item.label && (each.el === item.el || !each.el.isConnected));
    // Everything that is still the person's: left by us, come up after an answer, a promise or a signature, or a control we can't read
    const file = report.filled.find((each) => each.key === 'resumeFile');
    const shown = (item) => applyFill.valueNow(item) || item.kind === 'file' && report.filled.some((each) => /File$/.test(each.key) && each.el.contains(item.el) && each.el.textContent.includes(each.value));
    const openNow = () => {
      const now = items(), left = now.filter((item) => (item.required || item.pledge) && !shown(item)).map((item) => item.label);
      if (file && !(file.el.isConnected && file.el.textContent.includes(file.value)) && !now.some((item) => item.kind === 'file' && applyFill.valueNow(item) === file.value) && !(!file.el.isConnected && (applyFill.formOf() || form).textContent.includes(file.value))) left.push(file.label || 'Resume');
      return [...left, ...applyFill.unread(applyFill.formOf() || form, now)];
    };
    const open = report.left.filter((each) => each.required || each.byPage || each.item.pledge && !applyFill.valueNow(each.item));
    const asks = [...new Set([...open.map((each) => each.label || each.why), ...openNow()])];
    // some systems' own files leave the button to the person. Here the person has pressed Send already, on the check screen
    const sendButton = () => site.endsHere ? null : site.submit?.(form) || (job.check && site.isSend ? [...document.querySelectorAll('button,input[type="submit"],input[type="button"],[role="button"]')].find((el) => site.isSend(el) && el.checkVisibility()) : null) || null;
    // detail: the kind and the choices of every open question, for a page where the person answers them away from the form
    const detail = asks.length && job.detail && await applyFill.survey({ form: applyFill.formOf() || form, me, answers, letter: packet.letter, promises: !!job.check, agreed: packet.agreed, left: new Set(open.map((each) => each.el)), kept: new Set(open.filter((each) => each.byPage).map((each) => each.el)) }).catch((error) => ({ asks: [], stops: asks, why: Object.fromEntries(asks.map((each) => [each, 'could not be read: ' + error.message])) }));
    // a job or a school that did not go in: what its small form still has to know, or, if nobody can say it from here, that it is theirs
    if (detail) for (const each of open.filter(({ item }) => item?.kind === 'tile')) if (each.needs) detail.asks.push(...each.needs); else if (!detail.stops.includes(each.label)) detail.stops.push(each.label);
    if (detail) await tell('auto.detail', { rows: plan, more: !sendButton() && !!site.next?.(form), ...detail });
    // the person answers away from the form while this very page stays open. Then the same page is filled in once more, with their answers
    const told = asks.length && job.check && await tell('auto.answers');
    if (over || stopped) return;
    if (told?.packet) { Object.assign(packet, told.packet); globalThis.applyAgreed = told.agreed; answers = known(); continue; }
    if (asks.length) return needs('question', asks.length === 1 ? 'One question is yours to answer.' : `${asks.length} questions are yours to answer.`, asks);
    const strange = items().filter((item) => applyFill.valueNow(item) && !ours(item, applyFill.valueNow(item))).map((item) => item.label);
    if (strange.length) return needs('page-answer', 'The page holds an answer that is not ours.', strange);
    // check: the person looks at every answer before it is sent. The first time round it ends here, and only a page they have seen in full goes on
    if (job.check && sendButton() && !(await tell('auto.seen', { plan }))?.ok) return stopHere('Ready to check', name);
    const block = blocked();
    if (block && !(await personDoes(block))) return needs(block, site.stops?.[block] || BLOCK[block]);
    if (block && JSON.stringify(read()) !== JSON.stringify(plan)) return needs('page-answer', 'Something changed on the page. Please look at it.');
    if (elsewhere()) return needs('lost', 'The page went to another job.');
    const wrong = site.refused?.();
    if (wrong || site.done && !site.done(form)) { const { changed = [], open = [], errors = [] } = site.leave && typeof site.leave() === 'object' ? site.leave() : {}; return needs('page-error', wrong ? 'The page shows an error: ' + wrong : 'The page is not happy with an answer.', [...open, ...changed, ...errors]); }

    // a system we only fill in: on its last page everything is in and was read back, and nobody presses its button
    if (site.endsHere?.()) return !resumeIn && fileAsked ? needs('resume', 'The resume did not attach.') : needs('at-review', '');

    // ---- a page of several: keep its answers, then "Next" ----
    const pointed = sendButton(), final = applySend.pick(form, pointed), forward = !pointed && site.next?.(form);
    if (forward) {
      const step = site.step?.() || '';
      if (!(await tell('auto.page', { plan, resumeIn, fileAsked }))?.go) return needs('stuck', 'Autopilot could not go on.');
      const last = openNow(), moved = read().filter(([ask, value]) => !plan.some((each) => each[0] === ask && each[1] === value)).map(([ask]) => ask);
      if (JSON.stringify(read()) !== JSON.stringify(plan) || last.length || !applySend.next(forward)) return needs('no-button', 'We could not press "Next".', [...last, ...moved]);
      for (const end = Date.now() + 20000; Date.now() < end && (moves = (site.step?.() || '') === step); await wait(250)) {
        const refused = site.refused?.();
        if (refused) return needs('refused', 'The page did not take it: ' + refused);
      }
      if (moves) return needs('stuck', 'The page did not go on to the next step.');
      await tell('auto.here');   // the same page object went on, no new load
      await wait(700);
      continue;
    }
    // Chrome would hold this form back without a word, and we would think it was sent
    if (final && form.matches?.('form') && !form.noValidate && !final.formNoValidate && form.matches(':invalid')) return needs('page-error', 'The page does not take an answer.', [...form.querySelectorAll('input:invalid,select:invalid,textarea:invalid')].map((el) => items().find((item) => item.el === el)?.label || el.getAttribute('aria-label') || el.name).filter(Boolean));
    if (!final) return needs('no-button', 'We could not find the send button.');
    // a few forms never ask for a file on any page. Where the person sees every answer before it goes, that is fine
    if (!resumeIn && (!job.check || fileAsked || /\b(resume|cv|curriculum vitae)\b/i.test((applyFill.formOf() || form).textContent || ''))) return needs('resume', 'The resume did not attach.');

    // ---- send, once ----
    show(head, name, 2);
    const yes = await tell('auto.ready', { plan, files: { resume: packet.resume.name, letter: packet.letter?.name || '' } });
    if (over) return yes?.press && tell('auto.end', { end: 'notpressed', code: 'takeover', why: 'You took over on this page. We did not send it.' });
    if (!yes?.press) return stopHere('This one was not sent', yes?.why || 'Autopilot stopped.');
    sending = true;
    clearInterval(alive);
    if (stopped || JSON.stringify(read()) !== JSON.stringify(plan) || openNow().length || elsewhere() || blocked() || !applySend.send(final, yes.token, yes.expiresAt)) {
      stopHere('This one was not sent', name);
      return tell('auto.end', { end: 'notpressed', code: 'changed', why: 'Something changed on the page at the last moment, so we did not send it.' });
    }
    return confirm(yes.until);
  }
  if (!over && !stopped) return needs('stuck', 'This form has more pages than we expect.');
})().catch(() => globalThis.applyAutoBroke?.());   // a page we did not expect. It is the person's, and not left hanging
