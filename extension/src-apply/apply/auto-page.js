// Autopilot on the application page: fill in, read back, ask, send once, look for proof. It never presses a second time.
(async () => {
  if (globalThis.applyAuto) return;
  globalThis.applyAuto = true;
  const say = async (type, more) => { try { return await chrome.runtime.sendMessage({ type, ...more }); } catch (_) { return null; } };
  const job = await say('auto.claim');
  if (!job) return;
  const { nonce } = job;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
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
  document.body.append(host);
  const title = root.querySelector('h2'), under = root.querySelector('p'), stopButton = root.querySelector('button'), steps = [...root.querySelectorAll('li')];
  const show = (head, text, at) => { title.textContent = head; under.textContent = text; steps.forEach((each, i) => { each.className = i < at ? 'done' : i === at ? 'now' : ''; }); };
  let stopped = false;
  stopButton.addEventListener('click', async () => { stopped = true; stopButton.remove(); show('Autopilot stopped', 'Nothing more is sent.', -1); await say('auto.stop'); });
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
      const block = blocked();
      if (block) { show('This one needs you', BLOCK[block], -1); return tell('auto.end', { end: 'refused', why: BLOCK[block] }); }
      const refused = site.refused?.();
      if (refused) { show('This one needs you', refused, -1); return tell('auto.end', { end: 'refused', why: 'The page did not take it: ' + refused }); }
      await wait(400);
    }
    show('Not confirmed', 'Check your email or this page. We will not send it again.', -1);
    return tell('auto.end', { end: 'unconfirmed', why: 'The page showed no confirmation. Check your email or the page. We will not send it again.' });
  }

  // ---- things only a person does ----
  const BLOCK = { signin: 'The page asks you to sign in.', code: 'The page asks for a code. It is in your email.', captcha: 'The page asks if you are a person.' };
  const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().height > 60 && el.getBoundingClientRect().width > 60 && el.getBoundingClientRect().top > -500;
  const blocked = () => site.stop?.() || ([...document.querySelectorAll('iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="arkoselabs"]')].some((frame) => /challenge|bframe|turnstile|cloudflare|arkose/i.test(frame.src + frame.title) && seen(frame)) ? 'captcha' : null);
  const needs = async (why, asks) => { show('This one needs you', why, -1); await tell('auto.end', { end: 'needs', why, asks }); };

  if (job.mode === 'confirm') return confirm(Math.max(job.until, Date.now() + 1500));
  if (job.mode === 'lost') return needs('The page went somewhere else.');

  const { packet } = job;
  const alive = setInterval(() => tell('auto.alive'), 15000);
  // the person's own hand on the page always wins
  let taken = false, sending = false;
  for (const type of ['keydown', 'mousedown']) document.addEventListener(type, (event) => { if (event.isTrusted && !sending && !taken && event.target !== host) { taken = true; clearInterval(alive); show('You took over', 'Autopilot is paused. Nothing was sent.', -1); tell('auto.takeover'); } }, true);

  show(`Autopilot, job ${job.number} of ${job.of}`, name, 0);
  let form = null;
  for (let i = 0; i < 60 && !(form = applyFill.formOf()); i++) {
    const block = blocked();
    if (block) return needs(BLOCK[block]);
    if (site.closed?.()) { clearInterval(alive); show('This job is closed', name, -1); return tell('auto.end', { end: 'failed', why: 'The job is closed.' }); }
    await wait(250);
  }
  if (!form) { clearInterval(alive); return needs('We could not find the form on this page.'); }
  await wait(500);
  const report = await applyFill.run({ form, me: applyPerson.read(packet.text, packet.profile), resume: packet.resume, letter: packet.letter, answers: applyAnswers.maker({ given: packet.given, facts: packet.facts }) });
  clearInterval(alive);
  if (taken || stopped) return;

  // ---- read everything back. One doubt is enough to leave it to the person ----
  show(`Autopilot, job ${job.number} of ${job.of}`, name, 1);
  await wait(900);
  const read = () => applyFill.collect(applyFill.formOf() || form).map((item) => [item.label, applyFill.valueNow(item)]).filter(([, value]) => value);
  const plan = read();
  const open = report.left.filter((each) => each.required || each.byPage || each.item && applyAnswers.stops(each.item) && each.required);
  const later = applyFill.collect(applyFill.formOf() || form).filter((item) => item.required && item.kind !== 'file' && !applyFill.valueNow(item) && !open.some((each) => each.el === item.el));   // questions that came up after an answer
  const asks = [...open.map((each) => each.label || each.why), ...later.map((item) => item.label)];
  const ours = new Set(report.filled.map((each) => each.value));
  if (asks.length) return needs(asks.length === 1 ? 'One question is yours to answer.' : `${asks.length} questions are yours to answer.`, asks);
  if (!report.filled.some((each) => each.key === 'resumeFile')) return needs('The resume did not attach.');
  if (plan.some(([, value]) => !ours.has(value))) return needs('The page holds an answer that is not ours.', plan.filter(([, value]) => !ours.has(value)).map(([label]) => label));
  const block = blocked();
  if (block) return needs(BLOCK[block]);
  const button = site.submit?.(form);
  if (!button) return needs('We could not find the send button.');

  show(`Autopilot, job ${job.number} of ${job.of}`, name, 2);
  const yes = await tell('auto.ready', { plan, files: { resume: packet.resume.name, letter: packet.letter?.name || '' } });
  if (!yes?.press) return show('This one was not sent', yes?.why || 'Autopilot stopped.', -1);
  sending = true;
  const same = JSON.stringify(read()) === JSON.stringify(plan);
  if (taken || stopped || !same || !applySend(button, yes.token, yes.expiresAt)) { show('This one was not sent', name, -1); return tell('auto.end', { end: 'notpressed', why: 'Something changed on the page at the last moment, so we did not send it.' }); }
  return confirm(yes.until);
})();
