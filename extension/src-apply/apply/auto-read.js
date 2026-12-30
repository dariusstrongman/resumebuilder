// Reads one application form for "Today's questions": what would still be open after everything we know. It writes nothing and sends nothing.
(async () => {
  if (globalThis.applyRead) return;
  globalThis.applyRead = true;
  const say = async (type, more) => { try { return await chrome.runtime.sendMessage({ type, ...more }); } catch (_) { return null; } };
  const job = await say('auto.read');
  if (!job) return;
  const { nonce, packet } = job, { site } = applyFill;
  const wait = globalThis.applyWait = (ms) => new Promise((done) => setTimeout(done, ms));
  const end = (more) => say('auto.asks', { nonce, ...more });
  const seen = (frame) => { const box = frame.getBoundingClientRect(); return frame.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && box.height > 60 && box.width > 60 && box.top > -500; };
  const check = () => [...document.querySelectorAll('iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="arkoselabs"]')].some((frame) => /challenge|bframe|turnstile|cloudflare|arkose/i.test(frame.src + frame.title) && seen(frame));
  let form = null;
  for (const until = Date.now() + 20000; Date.now() < until && !form; await wait(300)) {
    const block = site.stop?.() || (check() ? 'captcha' : ''), over = site.ended?.() || (site.closed?.() ? 'closed' : '');
    if (block) return end({ code: block });
    if (over) return end({ code: over === 'applied' ? 'duplicate' : 'closed-job' });
    form = applyFill.formOf();
  }
  if (!form) return end({ code: 'no-form' });
  await wait(700);
  const me = applyPerson.read(packet.text, packet.profile);
  const answers = applyAnswers.maker({ given: packet.given, facts: packet.facts, company: packet.company, country: packet.country, state: me.state, city: me.city, here: { ...(packet.facts?.referral ? { referral: packet.facts.referral } : {}), ...(packet.here || {}) } });
  const { asks, stops } = await applyFill.survey({ form, me, answers, letter: packet.letter });
  if (stops.length) return end({ code: 'sign', says: stops[0], asks });
  return end({ asks, more: !site.submit?.(form) && !!site.next?.(form) });
})();
