// The one place in the extension that can press a button on a form, and only Autopilot loads it.
globalThis.applySend = globalThis.applySend || (() => {
  const ready = (button) => !!button?.isConnected && !button.disabled && button.getAttribute('aria-disabled') !== 'true';
  const words = (button) => (button.innerText || button.value || button.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  let used = false;
  return {
    // the final button: once in the life of a page, and only with a fresh yes from the gate
    send(button, token, expiresAt) {
      if (used || !token || Date.now() >= expiresAt || !ready(button)) return false;
      used = true;
      button.click();
      return true;
    },
    // "Next" on a form of several pages. A button that says submit, send, apply or finish is never a "Next"
    next(button) {
      if (used || !ready(button) || /submit|\bsend\b|\bapply\b|finish|complete application|sign/i.test(words(button)) || !/next|continue|save|review|proceed/i.test(words(button))) return false;
      button.click();
      return true;
    }
  };
})();
