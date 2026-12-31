// The one place in the extension that can press a button on a form, and only Autopilot and the line-up load it. The line-up uses next() and never send().
globalThis.applySend = globalThis.applySend || (() => {
  const ready = (button) => !!button?.isConnected && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
  const words = (button) => (button.innerText?.trim() || button.value || button.getRootNode().host?.innerText || button.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  let used = false;
  // what the button says decides. A draft, a sign-in with another site or a promise by click is never the send button
  const final = (button) => { const text = words(button); return ready(button) && /^(submit|send|apply|finish|complete)\b|\bsubmit\b/i.test(text) && !/draft|later|\bwith\b|linkedin|indeed|google|facebook|upload|attach|search|sign|log ?in|register|create|agree|accept|cancel/i.test(text); };
  return {
    // the button the system's file points at, or the only other one in the form that says it sends
    pick(form, button) {
      if (!button || final(button)) return button || null;
      const all = [...form.querySelectorAll('button,input[type="submit"]')].filter((each) => final(each) && each.checkVisibility());
      return all.length === 1 ? all[0] : null;
    },
    // the final button: once in the life of a page, and only with a fresh yes from the gate
    send(button, token, expiresAt) {
      if (used || !token || Date.now() >= expiresAt || !final(button)) return false;
      used = true;
      button.click();
      return true;
    },
    // "Next" on a form of several pages. A button that says submit, send, apply or finish is never a "Next"
    next(button) {
      if (used || !ready(button) || /submit|\bsend\b|\bapply\b|finish|complete application|sign|draft|later|exit|close|cancel|\bback\b/i.test(words(button)) || !/next|continue|save|review|proceed/i.test(words(button))) return false;
      button.click();
      return true;
    }
  };
})();
