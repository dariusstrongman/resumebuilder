// The one place in the extension that can send a form. It presses the site's own button, once, and only with a fresh yes from the gate.
globalThis.applySend = (() => {
  let used = false;
  return (button, token, expiresAt) => {
    if (used || !token || Date.now() >= expiresAt || !button?.isConnected || button.disabled || button.getAttribute('aria-disabled') === 'true') return false;
    used = true;
    button.click();
    return true;
  };
})();
