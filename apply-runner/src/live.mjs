// The person's own hands on the page of their own session, from a phone. Pictures go out, taps and letters go in.
// Nothing here is written down: no picture, no letter, not even how many. What is typed is in this machine's memory for the moment it takes to pass it on.
const KEYS = { Enter: ['Enter', 13, '\r'], Backspace: ['Backspace', 8], Tab: ['Tab', 9] };
export class Live {
  constructor(page, cdp) { Object.assign(this, { page, cdp, eyes: new Set(), on: false, last: null, used: Date.now() }); }
  async start(width = 390, height = 700) {
    this.used = Date.now();
    const size = { width: Math.max(340, Math.min(1000, Math.round(width) || 390)), height: Math.max(400, Math.min(1000, Math.round(height) || 700)) };
    await this.page.setViewportSize(size);   // the real size of the window, so the page lays itself out for it
    this.size = size;
    // what they came for is in the middle of the picture
    await this.page.evaluate(() => [...document.querySelectorAll('iframe[src*="captcha"],iframe[src*="challenges.cloudflare"],input[type="password"],input[autocomplete="one-time-code"]')].find((each) => each.checkVisibility() && each.getBoundingClientRect().height > 20)?.scrollIntoView({ block: 'center' })).catch(() => {});
    if (this.on) return;
    this.on = true;
    this.cdp.on('Page.screencastFrame', this.frame = ({ data, sessionId }) => { this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {}); this.last = data; for (const eye of this.eyes) eye({ frame: data, ...this.size }); });
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 55, maxWidth: size.width * 2, maxHeight: size.height * 2 });
  }
  async where() {   // which page this is, and if letters go into a password box. Never what is in it
    const secret = await this.page.evaluate(() => { let at = document.activeElement; while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement; return at?.type === 'password'; }).catch(() => false);
    return { host: new URL(this.page.url()).host, secret };
  }
  async see(eye) {
    this.eyes.add(eye);
    if (this.last) eye({ frame: this.last, ...this.size });
    return () => this.eyes.delete(eye);
  }
  async input({ kind, x, y, dy, text, key }) {
    if (!this.on) return false;
    this.used = Date.now();
    if (kind === 'tap' || kind === 'key' && key === 'Enter') this.hand = Date.now();   // the only two that can press a button (runner.mjs, auto.byhand)
    const at = { x: Math.max(0, Math.min(this.size.width, +x || 0)), y: Math.max(0, Math.min(this.size.height, +y || 0)) }, mouse = (type, more) => this.cdp.send('Input.dispatchMouseEvent', { type, ...at, ...more });
    if (kind === 'tap') { await mouse('mouseMoved'); await mouse('mousePressed', { button: 'left', clickCount: 1 }); await mouse('mouseReleased', { button: 'left', clickCount: 1 }); }
    else if (kind === 'scroll') await mouse('mouseWheel', { deltaX: 0, deltaY: Math.max(-2000, Math.min(2000, +dy || 0)) });
    else if (kind === 'text') await this.cdp.send('Input.insertText', { text: String(text).slice(0, 2000) });
    else if (kind === 'key' && Object.hasOwn(KEYS, key)) { const [name, code, letter] = KEYS[key], what = { key: name, code: name, windowsVirtualKeyCode: code, ...(letter ? { text: letter } : {}) }; await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...what }); await this.cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...what }); }
    else return false;
    return true;
  }
  async stop(say) {
    if (!this.on) return;
    this.on = false;
    for (const eye of this.eyes) eye({ end: true, say });
    this.eyes.clear(); this.last = null;
    this.cdp.off('Page.screencastFrame', this.frame);
    await this.cdp.send('Page.stopScreencast').catch(() => {});
  }
}
