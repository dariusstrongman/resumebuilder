// Runs on the Tailor page only. If a posting is waiting for this tab, it goes in the posting box, the same way as a paste.
// A posting that is already there is never replaced without asking, and a resume that is there is never touched. A saved resume goes in
// only when the page has none.
(async () => {
  const run = globalThis.tailorRun = {};
  const say = async (message) => { try { return await chrome.runtime.sendMessage(message); } catch (_) { return null; } };
  const job = await say({ type: 'claim' });
  if (!job?.text) return;

  // the page puts its own draft back while it loads, so wait for that first
  if (document.readyState === 'loading') await new Promise((done) => document.addEventListener('DOMContentLoaded', done, { once: true }));
  await new Promise((done) => setTimeout(done, 60));
  // ...and one question at a time
  while (document.querySelector('dialog[open]')) await new Promise((done) => setTimeout(done, 300));

  document.querySelectorAll('tailor-note').forEach((old) => old.remove());
  const host = document.createElement('tailor-note');
  host.style.cssText = 'all:initial!important';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    *{box-sizing:border-box}
    :host{color-scheme:light}
    .note,dialog{font-family:Figtree,system-ui,sans-serif;color:#141a2c;background:#fff;border:1px solid #d5dce7;box-shadow:0 18px 44px -18px rgba(11,31,58,.45)}
    .note{position:fixed;z-index:2147483000;left:50%;bottom:24px;transform:translateX(-50%);display:flex;align-items:center;gap:12px;width:max-content;max-width:min(620px,calc(100vw - 24px));padding:10px 8px 10px 16px;border-radius:12px;font-size:15px;line-height:21px;animation:in .22s ease-out}
    @keyframes in{from{opacity:0;transform:translate(-50%,8px)}}
    .note svg{flex:none;color:#1f7a4a}
    .note p{margin:0;min-width:0}
    b{font-weight:700;overflow-wrap:anywhere}
    button{font:700 16px/1 Figtree,system-ui,sans-serif;cursor:pointer}
    button:focus-visible{outline:3px solid #ffb547;outline-offset:2px}
    .close{flex:none;display:grid;place-items:center;width:40px;height:40px;margin:-4px 0;border:0;border-radius:8px;background:none;color:#4a546b}
    .close:hover{background:#eef1f8}
    .copy{flex:none;min-height:40px;padding:0 14px;border:2px solid #0b1f3a;border-radius:10px;background:#0b1f3a;color:#fff;font-size:15px}
    .copy.no{border-color:#d5dce7;background:#fff;color:#141a2c}
    .copy+.copy{margin:0 4px 0 -4px}
    dialog{position:fixed;inset:0;margin:auto;width:min(520px,calc(100vw - 32px));height:max-content;max-height:calc(100dvh - 32px);overflow:auto;padding:clamp(20px,4vw,28px);border-radius:16px;font-size:16px;line-height:1.45}
    dialog::backdrop{background:rgba(11,31,58,.5)}
    h2{margin:0;color:#0b1f3a;font:600 28px/1.12 Newsreader,Georgia,serif;letter-spacing:-.01em;text-wrap:balance}
    dialog p{margin:8px 0 22px;color:#4a546b;text-wrap:pretty}
    dialog p b{color:#141a2c}
    .actions{display:flex;flex-wrap:wrap;gap:12px}
    .actions button{flex:1 1 auto;min-height:48px;padding:0 18px;border-radius:12px;border:2px solid #d5dce7;background:#fff;color:#141a2c}
    .actions .main{border-color:#ffb547;background:#ffb547;color:#0b1f3a}
    .actions button:hover{filter:brightness(.97)}
    @media (prefers-reduced-motion:reduce){.note{animation:none}}
  </style>`;
  document.body.append(host);
  const name = [job.title, job.company].filter(Boolean).join(' at ') || 'The posting';

  function note(lead, message, actions = [], closes = !actions.length) {
    root.querySelector('.note')?.remove();
    if (!host.isConnected) document.body.append(host);
    const box = document.createElement('div');
    box.className = 'note';
    box.setAttribute('role', 'status');
    box.innerHTML = `<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="m4 10.500 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.200"/></svg><p><b></b> <span></span></p>`;
    if (lead.endsWith('?')) box.querySelector('svg').remove();   // a tick only for what is done
    box.append(...actions);
    const close = document.createElement('button');
    close.className = 'close';
    close.setAttribute('aria-label', 'Close');
    close.innerHTML = '<svg width="14" height="14" viewBox="0 0 14 14" style="color:inherit" aria-hidden="true"><path d="m2 2 10 10M12 2 2 12" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>';
    close.addEventListener('click', () => host.remove());
    if (closes || actions.length === 1) box.append(close);
    root.append(box);
    box.querySelector('b').textContent = lead;   // filled in after it is on the page, so a screen reader says it
    box.querySelector('span').textContent = message;
    if (!closes) return;
    let timer = setTimeout(() => box.isConnected && host.remove(), 9000);
    box.addEventListener('pointerenter', () => clearTimeout(timer));
    box.addEventListener('pointerleave', () => { timer = setTimeout(() => box.isConnected && host.remove(), 3000); });
  }

  const box = document.querySelector('#go-job');
  if (!box) {   // the page changed: the posting is not lost
    const copy = document.createElement('button');
    copy.className = 'copy';
    copy.textContent = 'Copy posting';
    copy.addEventListener('click', async () => {
      await navigator.clipboard.writeText(job.text);
      copy.textContent = 'Copied';
      say({ type: 'done', id: job.id });
    });
    note(name, 'is ready. Copy it, then paste it on this page.', [copy], false);
    return;
  }

  const norm = (text) => text.trim().replace(/\s+/g, ' ');
  const there = norm(box.value);
  if (there && there !== norm(job.text)) {
    const before = document.activeElement;
    host.dataset.asking = '';
    const ask = document.createElement('dialog');
    ask.setAttribute('aria-labelledby', 'title');
    ask.setAttribute('aria-describedby', 'text');
    ask.innerHTML = `<h2 id="title">Replace the posting on this page?</h2><p id="text">The new one is <b></b>. Your resume stays as it is.</p>
      <div class="actions"><button value="another" autofocus>Open in a new tab</button><button class="main" value="replace">Replace it</button></div>`;
    ask.querySelector('b').textContent = name;
    for (const button of ask.querySelectorAll('button')) button.addEventListener('click', () => ask.close(button.value));
    root.append(ask);
    const answer = await new Promise((done) => {
      ask.addEventListener('close', () => done(ask.returnValue), { once: true });
      ask.showModal();
    });
    ask.remove();
    delete host.dataset.asking;
    if (answer !== 'replace') {
      host.remove();
      before?.focus?.({ preventScroll: true });
      await say(answer === 'another' ? { type: 'another', id: job.id, job } : { type: 'done', id: job.id });
      return;
    }
  }

  if (box.disabled) document.querySelector('[name="resumeMode"][value="tailor"]')?.click();   // "Clean up" has no posting box
  if (there !== norm(job.text)) {
    box.value = job.text;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.scrollTop = 0;
  }
  await say({ type: 'done', id: job.id });

  const shown = (selector) => { const el = document.querySelector(selector); return el && el.checkVisibility() ? el : null; };
  const mine = await say({ type: 'resume' });   // null in a private window
  const cv = document.querySelector('#go-cv');
  let used = false;
  if (mine?.resume && cv && !cv.value.trim() && shown('[data-cv-swap]') && !document.querySelector('[data-resume-status]')?.textContent.trim()) {
    // the same steps a person takes: Paste text, then Preview resume
    document.querySelector('[data-cv-swap]').click();
    cv.value = mine.resume.text;
    cv.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('[data-save-text]')?.click();
    used = true;
  }
  const hasResume = shown('[data-resume-preview]');
  const next = hasResume ? shown('#userEmail') : shown('#go-cv') || shown('[data-file-label]');
  next?.focus({ preventScroll: true });
  note(name, used && hasResume ? 'is in, with your saved resume.' : hasResume ? 'is in, next to your resume.' : 'is in. Now add your resume.');
  if (!mine || mine.error || mine.remember === false) return;

  // ---- once a resume is on the page: keep it for the next job? Never without a yes, and one question at most ----
  const onPage = () => {
    if (!shown('[data-resume-preview]')) return null;
    let draft = null;
    try { draft = JSON.parse(sessionStorage.getItem('atshack:tailor:workspace-draft')); } catch (_) {}
    const text = String(draft?.displayText || cv?.value || '').trim();
    return text.length >= 100 ? { text, name: draft?.fileName || '' } : null;
  };
  const button = (label, extra, act) => {
    const el = document.createElement('button');
    el.className = 'copy' + extra;
    el.textContent = label;
    el.addEventListener('click', act);
    return el;
  };
  const busy = () => document.querySelector('.tailor-progress, dialog[open]');
  const live = () => globalThis.tailorRun === run && !!chrome.runtime?.id;
  const undo = () => button('Undo', ' no', async () => { await say({ type: 'forget' }); note('Removed.', 'Your resume is not saved.'); });
  const keep = async (resume) => {
    const saved = await say({ type: 'keep', ...resume });
    if (saved?.ok) note('Saved on this device.', 'To remove it, click the {{NAME}} icon.', [undo()], true);
    else note('Not saved.', 'Your resume is still on this page.');
  };
  function offer() {
    const resume = onPage();
    if (!live() || !resume || busy() || resume.text === mine.resume?.text) return;
    watcher.disconnect();
    if (mine.remember && !mine.resume) return keep(resume);   // turned on in the popup: that was the yes
    const old = !!mine.resume;
    note(old ? 'Save this resume instead of your old one?' : 'Save this resume for your next job?',
      old ? 'It stays on this device only.' : 'It stays on this device only. Skip this on a shared computer.', [
        button(old ? 'Keep the old one' : 'No thanks', ' no', () => { host.remove(); if (!old) say({ type: 'never' }); }),
        button('Save it', '', () => keep(resume))]);
    const leave = setInterval(() => {   // an order or a question of the page itself comes first
      if (busy()) host.remove();
      if (!host.isConnected) clearInterval(leave);
    }, 400);
  }
  let soon = 0;
  const watcher = new MutationObserver(() => { clearTimeout(soon); soon = setTimeout(offer, 700); });
  const pane = document.querySelector('[data-cv]');
  if (pane) watcher.observe(pane, { attributes: true, attributeFilter: ['data-cv'] });
  if (hasResume && !used) setTimeout(offer, 4000);   // it was there before the posting
})();
