// Is this page the company's "we got it" for this very application? Three things at once, or it is not proof:
// the address is the receipt of this job at this company, the site's own tested words are showing, and nothing on the page says otherwise.
globalThis.applyProof = (() => {
  const NOT = /session (has |have )?(expired|timed out|ended)|sign(ed)? (in|out) (again|to continue)|log ?in to continue|saved as (a )?draft|draft (was |has been )?saved|(finish|complete|continue) your application|application is (incomplete|not complete)|not (been |yet )?(submitted|sent|received|complete)|verify your (e-?mail|identity)|confirm your e-?mail|enter (the|your) code|already (applied|submitted|received)|previously applied|(temporarily )?unavailable|something went wrong|an error|try again|could not (be )?(submit|process|save)|couldn'?t (submit|process|save)|unable to (submit|process)|no longer (open|available|accepting)|(has been|is) (closed|filled)|please (correct|fix|review the)|required field/i;
  // the same news in other words: a step is left, there was one before, it failed, the site is down, or the sentence only says "once it has been ..."
  const NOT_EITHER = new RegExp([
    "(one|another|a) (more|last|final) step|almost (done|there|finished)|(click|follow|use|open) the link|(check|open|go to) your (e-?mail|inbox)[^.]{0,40}\\bto (confirm|verify|activate|complete|finish)|(verify|confirm|activate) your|(pending|awaiting|needs|requires) (e-?mail )?(verification|confirmation|activation)|not (yet )?(verified|confirmed)",
    "(have|had|you've|we've|we) (already |previously )?(applied|an application|got an application)[^.]{0,60}\\b(before|already|previously|on file|from you)|already (have|got|on file)|duplicate|applied (before|previously)|(second|another) application",
    "timed? ?out|(log|sign) ?in to\\b|start over|maintenance|\\berror\\b|(submission|application|upload|request)( has| was)? (failed|unsuccessful|rejected|expired|withdrawn|cancell?ed|deleted)|(was|were|is|has|have|did|could|can|do|does)(n'?t| not) (been )?(submit|sen[dt]|receiv|sav|process|complet|deliver|go through|load your)|unsuccessful|withdrawn|\\b(was|is|remains) (a )?draft",
    "(once|when|after|if|until|unless|before|as soon as|whether) (your |the |an |this )?application (has been|is|was|gets) (submitted|received)|application (submitted|received) ?(\\?|: ?no\\b)"
  ].join('|'), 'i');
  const shows = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 1;

  // letters that stand on the page, and in another color than what is behind them
  function readable(el) {
    const box = el.getBoundingClientRect(), { color, display } = getComputedStyle(el);
    if (display !== 'contents' && (box.width <= 1 || box.height <= 1 || box.right + scrollX <= 0 || box.bottom + scrollY <= 0 || box.left > Math.max(innerWidth, document.documentElement.scrollWidth))) return false;
    const clear = (value) => value === 'transparent' || /^rgba\(.*, 0(\.0\d*)?\)$/.test(value);
    if (clear(color)) return false;
    for (let at = el; at; at = at.parentElement || at.getRootNode().host) {
      const { backgroundColor, backgroundImage } = getComputedStyle(at);
      if (backgroundImage !== 'none') return true;
      if (!clear(backgroundColor)) return backgroundColor !== color;
    }
    return color !== 'rgb(255, 255, 255)';
  }

  // what a person can read, without what is hidden by any means
  function words(page = document, aside = '') {   // aside: what the system's own file knows as an offer beside the message
    let out = '';
    const walk = (node) => {
      if (node.nodeType === 3) { if (node.data.trim() && readable(node.parentElement || node.getRootNode().host)) out += ' ' + node.data; return; }
      if (node.nodeType !== 1 || aside && node.matches(aside) || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|TAILOR-AUTO|TAILOR-LINE)$/.test(node.tagName)) return;
      const style = getComputedStyle(node);
      if (style.display === 'none' || +style.opacity < 0.1 || style.visibility === 'hidden' || style.fontSize === '0px') return;
      if (/inset\((50|100)%|circle\(0|rect\(0/.test(style.clipPath + style.clip) || (parseFloat(style.textIndent) || 0) < -500) return;
      const box = node.getBoundingClientRect();
      if (/absolute|fixed/.test(style.position) && (box.right < 0 || box.bottom + scrollY < 0 || box.width <= 1)) return;
      if (style.overflow !== 'visible' && !/^(inline|contents)$/.test(style.display) && (node.clientWidth <= 1 || node.clientHeight <= 1)) return;
      if (node.tagName === 'DETAILS' && !node.open) return walk(node.querySelector('summary') || document.createComment(''));
      if (node.tagName === 'SLOT' && node.assignedNodes().length) { for (const child of node.assignedNodes()) walk(child); return; }
      for (const child of (node.shadowRoot || node).childNodes) walk(child);   // also inside web components
    };
    if (page?.body) walk(page.body);
    return out.replace(/\s+/g, ' ').trim();
  }

  function read(site, form) {
    const made = new URL(form), base = made.pathname.replace(/\/(apply|application)\/?$/, '').replace(/\/$/, '');
    // the receipt of this job: under the job's own address. A system whose job numbers are its own, over all companies, may say receiptByKey: then the number is enough
    // inside(url): the address is a page of the same application that no longer names the job. page(): the receipt stands in a frame of this page
    const url = new URL(location.href), mine = site.key?.(made), other = site.key?.(url), page = site.page?.() || document;
    if (location.origin !== made.origin || mine && other && other !== mine) return '';   // another job, whatever the rest says
    if (!((url.pathname + '/').startsWith(base + '/') || !!mine && mine === other && (site.receiptByKey || site.inside) || site.inside?.(url))) return '';
    const all = words(page), text = words(page, site.aside);
    // what is offered after the news is no step that is left: "Sign in to keep tabs on your application", "Sign in to your account to see all of them", "If you have already applied before, ..."
    const news = text.replace(/\b(sign|log) ?in to (?:your (?:[a-z]+ ){0,2}(?:account|profile|portal|dashboard) to )?(keep (tabs|track)|track|follow|view|see|check|manage|get|stay)\b[^.!?]*/gi, (each) => /finish|complet|continue|submit|confirm|verif/i.test(each) ? each : ' ').replace(/\bif you(?: have|'ve|\u2019ve| had)?(?: already| previously)? (?:applied|submitted)\b[^.!?]*/gi, ' ');
    if (!text || NOT.test(news) || NOT_EITHER.test(news.replace(/[\u2018\u2019]/g, "'"))) return '';
    const send = /^\W*(submit|send|apply|save|finish)\b/i;
    if ([...page.querySelectorAll('button,input[type="submit"],[role="button"]')].some((el) => shows(el) && send.test(el.innerText || el.value || el.getAttribute('aria-label') || ''))) return '';
    // a sign-in form beside the news is only fine where the system's file knows the receipt by its own address AND its own words (signInBeside)
    if (page.querySelector(site.signInBeside ? 'input[type="file"]' : 'input[type="file"],input[type="password"]')) return '';
    // the words the system's file found have to be words a person can read
    const said = String(site.received?.(news) || '').replace(/\s+/g, ' ').trim();
    return said && (all.includes(said) || all.includes(said.slice(0, 40))) ? text.slice(0, 600) : '';
  }
  // The application is in, but it only counts after the person enters a code. Only a system that is known to do this has site.held
  const held = (site, form) => { const here = site.key?.(new URL(location.href)); return site.held && location.hostname === new URL(form).hostname && !(here && here !== site.key(new URL(form))) ? String(site.held(words()) || '').slice(0, 300) : ''; };
  // this page was opened by the form itself, not by an address somebody typed
  const cameFrom = (form) => { try { const made = new URL(form), from = new URL(document.referrer); return from.origin === made.origin && from.pathname.startsWith(made.pathname.replace(/\/$/, '')); } catch (_) { return false; } };
  return { read, held, cameFrom, words };
})();
