// Runs on the company's page after the extension's own scripts, only on our servers. Two things the extension leaves to the person in front of the page:
//   1. it reads the full text of an agreement or a signature line, so the person can read it on their phone and tick it there themselves
//   2. it puts exactly that tick where they saw it: same words, letter for letter. One changed word, and it is the person's again
// It decides nothing. globalThis.applyAgreed is what the person ticked or signed for this one job.
(() => {
  if (!globalThis.applyFill || applyFill.more) return;
  applyFill.more = true;
  const { run, survey, collect, decide, valueNow, write, formOf, choicesOf, fillOne, norm } = applyFill, MOST = 30000;
  const CONTROL = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]),select,textarea,canvas,[contenteditable="true"],[role="checkbox"],[role="textbox"],[role="combobox"]';
  const clean = (text) => String(text || '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
  const boxes = (item) => [...(item.all || [item.el]), ...(item.covers || [])];
  const options = (item) => item.all.map((el) => clean(el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.value));
  const LIST = '.select-shell,[role="listbox"],select';   // an answer drawn as a list: its rows and what it shows now are no part of the agreement
  const kindOf = (item) => {
    if (!item.el || item.trap || item.kind === 'file' || !item.el.isConnected || !(item.pledge || /signature|consent/i.test(decide(item).never || ''))) return '';
    if (item.kind === 'choice') return item.all.length === 1 && item.all[0].type === 'checkbox' ? 'tick' : item.all.every((el) => el.type === 'radio') && options(item).every(Boolean) ? 'pick' : '';
    if (item.kind === 'text') return /signature|\bsign\b/i.test(item.ask) && !/\bdate\b/i.test(item.ask) ? 'sign' : '';
    if (item.type === 'tick') return 'tick';
    return /^(pick|select|own)$/.test(item.kind) && !item.many && !/history|list-many/.test(item.type || '') ? 'pick' : '';
  };
  // everything the page says around this one box, up to the next question. '' when we can't be sure that it is all of it
  function whole(item) {
    const list = item.kind !== 'choice' && item.kind !== 'text' && item.type !== 'tick' && (item.el.closest('.select-shell') || item.el), own = new Set(boxes(item));
    const mine = (el) => own.has(el) || !!list && list.contains(el) || item.kind === 'own' && item.el.contains(el), strange = (el) => el.matches(CONTROL) && !mine(el) || [...el.querySelectorAll(CONTROL)].some((each) => !mine(each));
    let at = item.el;
    while (at.parentElement && !/^(FORM|BODY|MAIN)$/.test(at.parentElement.tagName) && !strange(at.parentElement)) at = at.parentElement;
    const parts = [at];
    if (at !== item.el && at.labels) parts.push(...at.labels);
    for (const label of item.el.labels || []) if (!at.contains(label)) parts.push(label);
    for (let up = at.previousElementSibling; up && !strange(up) && !/^(SCRIPT|STYLE)$/.test(up.tagName); up = up.previousElementSibling) if (!parts.some((each) => up.contains(each))) parts.unshift(up);
    if (parts.some((part) => part.matches('iframe,object,embed') || part.querySelector('iframe,object,embed'))) return null;   // words we can't read
    const shown = (part) => { let words = part.innerText; for (const each of list ? [list, ...part.querySelectorAll(LIST)] : []) if (each.innerText?.trim()) words = words.replace(each.innerText.trim(), ''); return words; };
    const every = (part) => { let words = ''; const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT); for (let at = walk.nextNode(); at; at = walk.nextNode()) if (!at.parentElement.closest('script,style,noscript,option') && !(list && (list.contains(at) || at.parentElement.closest(LIST)))) words += at.data; return words; };
    const text = clean(parts.map(shown).join('\n')), all = clean(parts.map(every).join('\n'));
    const plain = (words) => words.replace(/\s+/g, '').toLowerCase();
    if (!text || text.length > MOST || plain(all).length > plain(text).length + 20) return null;   // a part is folded away. They have to see it on the page itself
    const links = parts.flatMap((part) => [...(part.matches('a[href]') ? [part] : []), ...part.querySelectorAll('a[href]')]).filter((a) => /^https?:$/.test(a.protocol)).map((a) => ({ text: clean(a.innerText).slice(0, 200) || a.host, href: a.href.slice(0, 1000) }));
    return { text, links: links.slice(0, 10) };
  }
  const read = async (item) => {
    const kind = kindOf(item), said = kind && whole(item);
    if (!said) return null;
    const list = kind !== 'pick' ? [] : item.kind === 'choice' ? options(item) : await choicesOf(item);
    return kind === 'pick' && !(list.length > 0 && list.length <= 12) ? null : { ask: item.label, kind, ...said, options: list };
  };
  const where = (each) => each.links.map(({ href }) => href.replace(/[?#].*/, '')).join();   // a link may carry a new session number every time
  const same = (a, b) => a.ask === b.ask && a.kind === b.kind && a.text === b.text && where(a) === where(b) && JSON.stringify(a.options) === JSON.stringify(b.options);

  applyFill.survey = async (input) => {
    const out = await survey(input), items = collect(input.form), stops = [...out.stops, ...(out.agrees || []).map((each) => each.ask)], agreements = [];   // the filler has its own, looser way to read a promise. Here only the strict one counts: no folded text, the same links
    for (const item of items) {
      const said = !valueNow(item) && stops.includes(item.label) && await read(item), at = said ? stops.indexOf(item.label) : -1;
      if (at >= 0) { stops.splice(at, 1); agreements.push(said); }
    }
    return { ...out, stops, agreements, plan: items.map((item) => [item.label, valueNow(item)]).filter(([, value]) => value) };
  };
  applyFill.run = async (input) => {
    await applyBridge.say({ type: 'auto.form' });   // there is a form to fill in, so the "Next" before it did not send the application
    const report = await run(input), agreed = globalThis.applyAgreed || [];
    if (!agreed.length) return report;
    for (const item of collect(formOf() || input.form)) {
      if (input.halted?.() || valueNow(item)) continue;
      if (!agreed.some((each) => each.ask === item.label)) continue;
      const said = await read(item), hit = said && agreed.find((each) => same(each, said));
      if (!hit) continue;
      if (item.kind !== 'choice' && hit.kind !== 'sign') await fillOne(item, hit.kind === 'tick' ? { text: 'Yes', tick: undefined, test: () => true } : { text: hit.answer, own: true, test: (option) => norm(option) === norm(hit.answer) }, 'agreed', {}).catch(() => false);
      else if (hit.kind === 'tick') item.el.click(); else if (hit.kind === 'pick') item.all[said.options.indexOf(hit.answer)]?.click(); else write(item.el, hit.answer);
      await new Promise((done) => setTimeout(done, 150));
      const value = valueNow(item);
      if (!value) continue;
      report.left = report.left.filter((each) => !(each.item?.el === item.el || each.el === item.el));
      report.filled.push({ key: 'agreed', label: item.label, value, el: item.el, item });
    }
    return report;
  };
})();
