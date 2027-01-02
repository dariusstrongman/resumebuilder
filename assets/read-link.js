/* read-link.js (12-31): a pasted job link becomes the posting, for "Add a job" and every tailor form. The page asks our server (server/job-feed/link_door.mjs);
   what comes back is put into the person's own box as plain text, for them to check and change. Nothing is saved or tailored from here.
   For everybody who is signed in (01-01). Signed out, nothing is asked: the box stays as it is, and a link alone gets a kind line at once (SAY.guest).
   ON is the one switch. Off, every page is exactly as it was: mount() gives back null. The server has its own: READ_LINKS, and since 01-01 every account may ask.
     ATSReadLink.mount(box, { say, fill, asks })      box: the textarea
       say(words, state, again)   where the page has its own line; else a line inside the box, at its bottom edge, so nothing on the page moves
       fill(link, job, text)      what the box should hold; else the text
       asks                       the box's grey words while the reader is on
     -> { words(), reads }        '' or what to tell a person who goes on while the box holds only a link; reads: links are opened for this person */
(function (root) {
  'use strict';
  var ON = true;
  var AT = 'https://api.atshack.com/job-feed', SESSION = 'sb-jjiizicwjldusuteffnb-auth-token', MAX = 20000, WAIT = 15000, count = 0;
  var PASTE = 'Paste the text of the posting instead.', COPY = 'Open the job, copy all of its text and paste it here.', NO = 'This site does not let us read its jobs. ' + COPY, SAY = {
    reading: 'Reading the posting',
    guest: 'We need the text here, not the link. ' + COPY,
    never: NO, refused: NO, robots: NO,
    closed: 'This job is no longer there. It is probably closed. If you still see it, paste its text here.',
    off: 'We cannot open links right now. ' + PASTE,
    link: 'We could not open this link. Check it, or paste the text of the posting.',
    'no-job': 'We could not find the posting behind this link. ' + PASTE,
    slow: 'The site did not answer. You can paste the text instead.',
    away: 'We could not read this link just now. You can paste the text instead.',
    'sign-in': 'Sign in again and we can open links. Or paste the text here.',
    often: 'That was a lot of links. Wait a minute, or paste the text instead.'
  }, AGAIN = { slow: 1, away: 1, often: 1 };

  /** The box holds one link and nothing else: that link, else ''. */
  function lone(v) {
    var t = String(v || '').trim(); if (!t || t.length > 2000 || /\s/.test(t)) return '';
    if (!/^https?:\/\//i.test(t)) { if (!/^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)+\/\S+$/i.test(t)) return ''; t = 'https://' + t; }
    return /^https?:\/\/[^\s\/]+\.[^\s\/]+/i.test(t) ? t : '';
  }
  function token() {
    try { var s = JSON.parse(localStorage.getItem(SESSION)); s = s.currentSession || s; return s.access_token && s.expires_at * 1000 > Date.now() + 30000 ? s.access_token : ''; } catch (e) { return ''; }
  }
  async function send(link, pass, stop) {
    var h = { 'Content-Type': 'application/json' }; if (pass) h.Authorization = 'Bearer ' + pass;
    return fetch(AT, { method: 'POST', headers: h, body: JSON.stringify({ action: 'read_link', link: link }), signal: stop });
  }
  /** { job } or { why }. Never throws. */
  async function ask(link, stop) {
    var clock = setTimeout(function () { stop.abort(); }, WAIT);
    try {
      for (var i = 0; i < 6 && !token(); i++) await new Promise(function (r) { setTimeout(r, 500); });      // the page renews an old sign-in by itself while it loads
      var r = await send(link, token(), stop.signal); if (r.status === 401) return { why: 'sign-in' };
      if (r.status === 429) return { why: 'often' };
      var a = await r.json(), j = a && a.job;
      if (a && a.ok && j && typeof j.title === 'string' && typeof j.text === 'string' && j.text) return { job: j };
      return { why: a && SAY[a.why] && a.why !== 'reading' && a.why !== 'guest' ? a.why : 'away' };
    } catch (e) { return { why: 'away' }; } finally { clearTimeout(clock); }
  }
  /** The posting as a person would have pasted it: title, company, place and pay on their own lines, only those it has. */
  function text(j) {
    var one = function (v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }, body = j.text.trim(), head = [one(j.title), one(j.company), one(j.place), j.pay ? 'Pay: ' + one(j.pay) : ''].filter(Boolean);
    if (body.split('\n')[0].trim().toLowerCase() === head[0].toLowerCase()) body = body.split('\n').slice(1).join('\n').trim();
    return (head.join('\n') + '\n\n' + body).slice(0, MAX - 2100).trim();      // room for the link itself, which "Add a job" keeps above it
  }
  /** Does this text still begin with that title? A link may stand above it. */
  function starts(v, title) {
    var flat = function (s) { return s.replace(/\s+/g, ' ').trim().toLowerCase(); }, l = String(v || '').split('\n').map(flat).filter(Boolean); if (l.length > 1 && lone(l[0])) l.shift(); return !!l.length && l[0] === flat(title);
  }
  /** Somebody is signed in in this browser, also when the pass has to be renewed first. */
  function member() { try { var s = JSON.parse(localStorage.getItem(SESSION)); s = s && (s.currentSession || s); return !!(s && s.access_token); } catch (e) { return false; } }
  function says(why, link) { var w = SAY[why], who = /(^|\.)linkedin\.com$/.test(host(link)) ? 'LinkedIn' : /(^|\.)indeed\.[a-z.]+$/.test(host(link)) ? 'Indeed' : ''; return who && w === NO ? w.replace('This site', who) : w; }
  function host(link) { try { return new URL(link).hostname.replace(/^www\./, ''); } catch (e) { return 'the link'; } }
  function good(link, j) {
    return (j.closed ? 'This job is closed: the company does not take applications any more.' : 'Filled in from ' + host(link) + '. Check it before you go on.') + (j.cut ? ' It is very long, so its end is left out.' : '');
  }

  function style() {
    if (document.getElementById('readLinkCss')) return; var s = document.createElement('style'); s.id = 'readLinkCss';
    s.textContent = '.rl-note{position:absolute;z-index:2;box-sizing:border-box;margin:0;padding:9px 12px;border-top:1px solid var(--line-2,#d5dbe6);background:var(--card,#fff);color:var(--ink-2,#46526a);font:500 14px/1.4 var(--f-text,inherit);text-align:left}'
      + '.rl-note[hidden],textarea:disabled~.rl-note{display:none}.rl-note:not([data-state=reading]):not([data-state=read]),.rl-say[data-state=failed]{color:var(--ink,#17233c)}'
      + '.rl-again{min-height:44px;margin:-12px 0;padding:0 4px;border:0;background:none;color:inherit;font:600 14px/1.4 var(--f-text,inherit);text-decoration:underline;text-underline-offset:3px;cursor:pointer}.rl-again:focus-visible{outline:3px solid var(--focus,#f0b429);outline-offset:1px}'
      + '.rl-say{min-height:2.9em}@media(max-width:600px){.rl-say{min-height:4.4em}}';
    document.head.appendChild(s);
  }
  function write(node, words, state, again) {
    node.textContent = words; node.setAttribute('data-state', state);
    if (again) { var b = document.createElement('button'); b.type = 'button'; b.className = 'rl-again'; b.textContent = 'Try again'; b.addEventListener('click', again); node.append(' ', b); }
  }
  /** The line inside the box: it lies over the box's own bottom edge, and the box keeps its size. */
  function inside(box) {
    var p = document.createElement('p'), pinned = false; p.className = 'rl-note'; p.id = 'rl-note-' + (++count); p.hidden = true; p.setAttribute('role', 'status'); box.after(p); box.setAttribute('aria-describedby', ((box.getAttribute('aria-describedby') || '') + ' ' + p.id).trim());
    if (getComputedStyle(box.parentElement).position === 'static') box.parentElement.style.position = 'relative';
    function lay() {
      if (p.hidden) return; var c = getComputedStyle(box), l = parseFloat(c.borderLeftWidth) || 0, b = parseFloat(c.borderBottomWidth) || 0;
      var r = box.getBoundingClientRect(), up = box.parentElement, q = up.getBoundingClientRect();
      p.style.left = r.left - q.left - up.clientLeft + l + 'px'; p.style.width = r.width - 2 * l + 'px'; p.style.borderRadius = '0 0 ' + c.borderBottomRightRadius + ' ' + c.borderBottomLeftRadius; p.style.top = r.bottom - q.top - up.clientTop - b - p.getBoundingClientRect().height + 'px'; box.style.paddingBottom = Math.min(p.offsetHeight + 10, Math.max(0, box.offsetHeight - 50)) + 'px';
    }
    if (root.ResizeObserver) new ResizeObserver(lay).observe(box); root.addEventListener('resize', lay);
    return function (words, state, again) {
      if (words && !pinned && getComputedStyle(box).position !== 'absolute') { box.style.height = box.offsetHeight + 'px'; pinned = true; }
      write(p, words, state, again); p.hidden = !words; if (words) return lay();
      box.style.paddingBottom = ''; if (pinned) { box.style.height = ''; pinned = false; }
    };
  }

  function mount(box, o) {
    if (!ON || !box || !root.fetch || !root.AbortController) return null; o = o || {}; style(); var reads = member();
    var say = o.say || inside(box), tried = '', state = '', words = '', stop = null, soon = 0, filled = null, mine = false;
    if (o.asks && reads) box.placeholder = o.asks;
    function tell(w, s, again) { words = w; state = s; say(w, s, again); }
    function quiet() { clearTimeout(soon); if (stop) { stop.abort(); stop = null; } box.removeAttribute('aria-busy'); tried = ''; filled = null; if (state) tell('', ''); }
    function failed(why, link) {      // the link stays; the next line is ready for the text
      if (document.activeElement === box && !/\n$/.test(box.value)) { mine = true; box.value = box.value.trim() + '\n'; box.setSelectionRange(box.value.length, box.value.length); box.dispatchEvent(new Event('input', { bubbles: true })); mine = false; }
      tell(says(why, link), 'failed', AGAIN[why] ? function () { box.focus(); start(link); } : null);
    }
    async function start(link) {
      if (!member()) { clearTimeout(soon); tried = link; filled = null; return failed('guest', link); }
      clearTimeout(soon); if (stop) stop.abort(); var me = stop = new AbortController(); tried = link; filled = null; box.setAttribute('aria-busy', 'true'); tell(SAY.reading, 'reading');
      var a = await ask(link, me); if (me !== stop) return; stop = null; box.removeAttribute('aria-busy'); if (lone(box.value) !== link) return quiet();
      if (!a.job) return failed(a.why, link);
      var t = text(a.job); mine = true; box.value = o.fill ? o.fill(link, a.job, t) : t; box.dispatchEvent(new Event('input', { bubbles: true })); mine = false; box.scrollTop = 0; if (document.activeElement === box) box.setSelectionRange(0, 0);
      filled = a.job.title; tell(good(link, a.job), 'read');
    }
    function look(now) {
      if (mine) return; var link = lone(box.value); clearTimeout(soon);
      if (!link) { if (state && !(state === 'read' && filled && starts(box.value, filled))) quiet(); return; }      // changes to a filled box: the line about where it came from stays until another text stands there
      if (link === tried && state !== 'read') return; if (stop) { stop.abort(); stop = null; } if (state) tell('', '');
      if (now) start(link); else soon = setTimeout(function () { if (lone(box.value) === link) start(link); }, 900);      // typed by hand: not before they stop
    }
    var pasted = false; box.addEventListener('paste', function () { pasted = true; setTimeout(function () { pasted = false; look(true); }); });
    box.addEventListener('input', function (e) { look(pasted || e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop'); });
    box.addEventListener('focus', function () { if (!state) look(false); });      // a link that was there before: from a draft
    return { reads: reads, words: function () { var link = lone(box.value); if (!link) return ''; if (link !== tried) start(link); return state === 'reading' ? 'We are reading the posting. One moment.' : words; }, quiet: quiet };
  }
  root.ATSReadLink = { on: ON, mount: mount, write: write, lone: lone, text: text, starts: starts };
})(window);
