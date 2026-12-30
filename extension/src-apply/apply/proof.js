// Is this page the company's "we got it" for this very application? Three things at once, or it is not proof:
// the address is the receipt of this job at this company, the site's own tested words are showing, and nothing on the page says otherwise.
globalThis.applyProof = (() => {
  const NOT = /session (has |have )?(expired|timed out|ended)|sign(ed)? (in|out) (again|to continue)|log ?in to continue|saved as (a )?draft|draft (was |has been )?saved|(finish|complete|continue) your application|application is (incomplete|not complete)|not (been |yet )?(submitted|sent|received|complete)|verify your (e-?mail|identity)|confirm your e-?mail|enter (the|your) code|already (applied|submitted|received)|previously applied|(temporarily )?unavailable|something went wrong|an error|try again|could not (be )?(submit|process|save)|couldn'?t (submit|process|save)|unable to (submit|process)|no longer (open|available|accepting)|(has been|is) (closed|filled)|please (correct|fix|review the)|required field/i;
  const shows = (el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.getBoundingClientRect().width > 1;

  // what a person can read, without what is hidden by any means
  function words() {
    let out = '';
    const walk = (node) => {
      if (node.nodeType === 3) { out += ' ' + node.data; return; }
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|TAILOR-AUTO)$/.test(node.tagName)) return;
      const style = getComputedStyle(node);
      if (style.display === 'none' || +style.opacity === 0 || style.visibility === 'hidden' || style.fontSize === '0px') return;
      if (/inset\((50|100)%|rect\(0/.test(style.clipPath + style.clip) || (parseFloat(style.textIndent) || 0) < -500) return;
      const box = node.getBoundingClientRect();
      if (/absolute|fixed/.test(style.position) && (box.right < 0 || box.bottom + scrollY < 0 || box.width <= 1)) return;
      for (const child of node.childNodes) walk(child);
    };
    if (document.body) walk(document.body);
    return out.replace(/\s+/g, ' ').trim();
  }

  function read(site, form) {
    const made = new URL(form), base = made.pathname.replace(/\/(apply|application)\/?$/, '').replace(/\/$/, '');
    // the receipt of this job: under the job's own address. A system whose job numbers are its own, over all companies, may say receiptByKey: then the number is enough
    const key = site.receiptByKey && site.key?.(made), here = key && site.key(new URL(location.href));
    if (location.origin !== made.origin || !((location.pathname + '/').startsWith(base + '/') || (!!key && key === here))) return '';
    const text = words();
    if (!text || NOT.test(text)) return '';
    const send = /^\W*(submit|send|apply|save|finish)\b/i;
    if ([...document.querySelectorAll('button,input[type="submit"],[role="button"]')].some((el) => shows(el) && send.test(el.innerText || el.value || el.getAttribute('aria-label') || ''))) return '';
    if (document.querySelector('input[type="file"],input[type="password"]')) return '';
    // the words the system's file found have to be words a person can read
    const said = String(site.received?.(text) || '').replace(/\s+/g, ' ').trim();
    return said && (text.includes(said) || text.includes(said.slice(0, 40))) ? text.slice(0, 600) : '';
  }
  // The application is in, but it only counts after the person enters a code. Only a system that is known to do this has site.held
  const held = (site, form) => site.held && location.hostname === new URL(form).hostname ? String(site.held(words()) || '').slice(0, 300) : '';
  return { read, held, words };
})();
