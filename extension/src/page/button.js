// The optional button on a job site: a small tab on the right edge of the window. It floats, so the page never moves, and it steps
// aside for Apply and anything else a person can press. It runs only on sites where the person turned it on.
(() => {
  document.querySelectorAll('atshack-button').forEach((old) => old.remove());   // left by an older version of the extension
  const alive = () => { try { return !!chrome.runtime?.id; } catch (_) { return false; } };
  const reader = globalThis.atshackReader;

  const host = document.createElement('atshack-button');
  host.style.cssText = 'all:initial!important;position:fixed!important;right:0!important;top:0!important;z-index:2147483000!important;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    :host{color-scheme:light}
    *{box-sizing:border-box;font-family:inherit}
    .tab{--card:#fff;--ink:#0b1f3a;--soft:#4a546b;--line:#d5dce7;--hover:#eef1f8;display:flex;align-items:stretch;background:var(--card);color:var(--ink);border:1px solid var(--line);border-right:0;border-radius:12px 0 0 12px;box-shadow:0 6px 20px -8px rgba(11,31,58,.35);overflow:hidden}
    .tab.dark{--card:#16213a;--ink:#eef1f8;--soft:#b4bed2;--line:#34425f;--hover:#1f2d4c}
    button{display:inline-flex;align-items:center;gap:8px;margin:0;border:0;background:none;color:inherit;font-size:14px;line-height:20px;font-weight:600;cursor:pointer;min-height:44px}
    button:hover{background:var(--hover)}
    button:focus-visible{outline:3px solid #ffb547;outline-offset:-3px;border-radius:12px}
    .go{padding:0 12px 0 12px;white-space:nowrap}
    .go svg{flex:none;width:22px;height:22px}
    .x{width:28px;justify-content:center;padding:0;color:var(--soft);border-left:1px solid var(--line)}
    .x svg{width:12px;height:12px}
    .small .label,.small .x{display:none}
    .ask{padding:12px 14px;width:232px;font-size:14px;line-height:20px}
    .ask p{margin:0 0 10px}
    .ask div{display:flex;gap:8px}
    .ask button{min-height:36px;padding:0 12px;border:1px solid var(--line);border-radius:8px}
    .ask .yes{background:var(--ink);color:var(--card);border-color:var(--ink)}
    [hidden]{display:none!important}
  </style>
  <div class="tab" part="tab">
    <button class="go" type="button" aria-label="Tailor my resume to this job"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" fill="#0B1F3A"/><g transform="translate(4.17 5.23) scale(.2112)"><path d="M6 94 41 8h18l35 86H74L50 33 26 94Z" fill="#fff"/><path d="M30 64 46 79 99 23" fill="none" stroke="#0B1F3A" stroke-width="22"/><path d="M30 64 46 79 99 23" fill="none" stroke="#FFB547" stroke-width="12"/></g></svg><span class="label">Tailor my resume</span></button>
    <button class="x" type="button" aria-label="Hide this button"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2 2 8 8m0-8-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
    <div class="ask" role="group" aria-label="Hide this button" hidden><p>Hide this button on this site? You can turn it back on from the ATSHack icon.</p><div><button class="yes" type="button">Hide</button><button class="no" type="button">Cancel</button></div></div>
  </div>`;
  const part = (name) => root.querySelector('.' + name);
  const tab = part('tab'), go = part('go'), x = part('x'), ask = part('ask');

  function stop() {
    observer.disconnect();
    clearTimeout(timer);
    removeEventListener('resize', soon);
    removeEventListener('scroll', soon, true);
    host.remove();
  }
  const tell = async (type) => {
    if (!alive()) return stop();
    try { await chrome.runtime.sendMessage({ type }); } catch (_) { if (!alive()) stop(); }
  };
  go.addEventListener('click', () => tell('open'));
  const asking = (on) => {
    ask.hidden = !on;
    go.hidden = x.hidden = on;
    place();
    (on ? part('yes') : x).focus();
  };
  x.addEventListener('click', () => asking(true));
  part('no').addEventListener('click', () => asking(false));
  part('yes').addEventListener('click', async () => { await tell('hide'); stop(); });
  ask.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.stopPropagation(); asking(false); } });

  function darkPage() {
    for (const element of [document.body, document.documentElement]) {
      const [r, g, b, a = 1] = (getComputedStyle(element).backgroundColor.match(/[\d.]+/g) || []).map(Number);
      if (a > 0 && r !== undefined) return (r * 299 + g * 587 + b * 114) / 1000 < 110;
    }
    return false;
  }

  // Is something the person may want to press under this spot?
  function taken(left, top, width, height) {
    host.style.setProperty('visibility', 'hidden', 'important');
    host.style.setProperty('pointer-events', 'none', 'important');
    let hit = false;
    for (let i = 0; i <= 4 && !hit; i++) {
      for (let j = 0; j <= 2 && !hit; j++) {
        const under = document.elementFromPoint(Math.min(innerWidth - 1, left + (width * i) / 4), Math.min(innerHeight - 1, top + (height * j) / 2));
        hit = !!under?.closest('button,input,select,textarea,a,[role="button"],[role="dialog"],dialog');
      }
    }
    host.style.removeProperty('visibility');
    host.style.removeProperty('pointer-events');
    return hit;
  }

  const spots = [0.42, 0.55, 0.68, 0.8, 0.3, 0.18];
  let spot = spots[0];
  function place() {
    if (!ask.hidden) return;   // a question is open: stay put
    for (const small of [false, true]) {
      tab.classList.toggle('small', small);
      const { width, height } = tab.getBoundingClientRect();
      for (const at of [spot, ...spots]) {
        const top = Math.round((innerHeight - height) * at);
        if (taken(innerWidth - width, top, width, height)) continue;
        spot = at;
        host.style.setProperty('transform', `translateY(${top}px)`, 'important');
        host.style.removeProperty('opacity');
        return;
      }
    }
    host.style.setProperty('display', 'none', 'important');   // no free spot at all: the toolbar icon still works
  }

  function update() {
    if (!alive()) return stop();
    if (document.hidden) return;
    // a window over the page (an application form, a photo) hides the button
    const over = [...document.querySelectorAll('dialog[open],[aria-modal="true"]')].some(reader.seen);
    if (over || !reader.showing()) {
      host.style.setProperty('display', 'none', 'important');
      return;
    }
    if (!host.isConnected) document.documentElement.append(host);
    host.style.setProperty('display', 'block', 'important');
    host.style.setProperty('font-family', getComputedStyle(document.body).fontFamily, 'important');
    tab.classList.toggle('dark', darkPage());
    place();
  }

  let timer = 0;
  function soon() {
    if (!timer) timer = setTimeout(() => { timer = 0; update(); }, 350);
  }
  const observer = new MutationObserver(soon);
  observer.observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('resize', soon);
  addEventListener('scroll', soon, { capture: true, passive: true });
  document.addEventListener('visibilitychange', soon);
  update();
})();
