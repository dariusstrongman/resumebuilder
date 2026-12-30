// Runs on the company's page after the extension's own scripts, only on our servers. Two things the extension leaves to the person in front of the page:
//   1. it reads the full text of an agreement or a signature line, so the person can read it on their phone and tick it there themselves
//   2. it puts exactly that tick where they saw it: same words, letter for letter. One changed word, and it is the person's again
// It decides nothing. globalThis.applyAgreed is what the person ticked or signed for this one job.
(() => {
  if (!globalThis.applyFill || applyFill.more) return;
  applyFill.more = true;
  const { run, survey, collect, decide, valueNow, write, formOf } = applyFill, MOST = 30000;
  const CONTROL = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]),select,textarea,canvas,[contenteditable="true"],[role="checkbox"],[role="textbox"],[role="combobox"]';
  const clean = (text) => String(text || '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
  const boxes = (item) => item.all || [item.el];
  const options = (item) => item.all.map((el) => clean(el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.value));
  const kindOf = (item) => {
    if (!item.el || item.trap || item.given || !item.el.isConnected || !(item.pledge || /signature|consent/i.test(decide(item).never || ''))) return '';
    if (item.kind === 'choice') return item.all.length === 1 && item.all[0].type === 'checkbox' ? 'tick' : item.all.every((el) => el.type === 'radio') && options(item).every(Boolean) ? 'pick' : '';
    return item.kind === 'text' && /signature|\bsign\b/i.test(item.ask) ? 'sign' : '';
  };
  // everything the page says around this one box, up to the next question. '' when we can't be sure that it is all of it
  function whole(item) {
    const own = new Set(boxes(item)), strange = (el) => el.matches(CONTROL) && !own.has(el) || [...el.querySelectorAll(CONTROL)].some((each) => !own.has(each));
    let at = item.el;
    while (at.parentElement && !/^(FORM|BODY|MAIN)$/.test(at.parentElement.tagName) && !strange(at.parentElement)) at = at.parentElement;
    const parts = [at];
    if (at !== item.el && at.labels) parts.push(...at.labels);
    for (const label of item.el.labels || []) if (!at.contains(label)) parts.push(label);
    for (let up = at.previousElementSibling; up && !strange(up) && !/^(SCRIPT|STYLE)$/.test(up.tagName); up = up.previousElementSibling) if (!parts.some((each) => up.contains(each))) parts.unshift(up);
    if (parts.some((part) => part.matches('iframe,object,embed') || part.querySelector('iframe,object,embed'))) return null;   // words we can't read
    const text = clean(parts.map((part) => part.innerText).join('\n')), all = clean(parts.map((part) => { const copy = part.cloneNode(true); copy.querySelectorAll('script,style,noscript,option').forEach((each) => each.remove()); return copy.textContent; }).join('\n'));
    const plain = (words) => words.replace(/\s+/g, '').toLowerCase();
    if (!text || text.length > MOST || plain(all).length > plain(text).length + 20) return null;   // a part is folded away. They have to see it on the page itself
    const links = parts.flatMap((part) => [...(part.matches('a[href]') ? [part] : []), ...part.querySelectorAll('a[href]')]).filter((a) => /^https?:$/.test(a.protocol)).map((a) => ({ text: clean(a.innerText).slice(0, 200) || a.host, href: a.href.slice(0, 1000) }));
    return { text, links: links.slice(0, 10) };
  }
  const read = (item) => { const kind = kindOf(item), said = kind && whole(item); return said ? { ask: item.label, kind, ...said, options: kind === 'pick' ? options(item) : [] } : null; };
  const where = (each) => each.links.map(({ href }) => href.replace(/[?#].*/, '')).join();   // a link may carry a new session number every time
  const same = (a, b) => a.ask === b.ask && a.kind === b.kind && a.text === b.text && where(a) === where(b) && JSON.stringify(a.options) === JSON.stringify(b.options);

  applyFill.survey = async (input) => {
    const out = await survey(input), items = collect(input.form), stops = [...out.stops, ...(out.agrees || []).map((each) => each.ask)], agreements = [];   // the filler has its own, looser way to read a promise. Here only the strict one counts: no folded text, the same links
    for (const item of items) {
      const said = !valueNow(item) && read(item), at = said ? stops.indexOf(item.label) : -1;
      if (at >= 0) { stops.splice(at, 1); agreements.push(said); }
    }
    return { ...out, stops, agreements, plan: items.map((item) => [item.label, valueNow(item)]).filter(([, value]) => value) };
  };
  applyFill.run = async (input) => {
    await applyBridge.say({ type: 'auto.form' });   // there is a form to fill in, so the "Next" before it did not send the application
    const report = applyFill.report = await run(input), agreed = globalThis.applyAgreed || [];
    await applyBridge.say({ type: 'auto.files', files: (report.filled || []).filter(({ key }) => /File$/.test(key)).map(({ value }) => value) });
    const traps = applyFill.trapsOf(formOf() || input.form);   // fields nobody can see stay as they were. Only how many, and why
    if (traps.length) await applyBridge.say({ type: 'auto.hidden', traps });
    if (!agreed.length) return report;
    for (const item of collect(formOf() || input.form)) {
      if (input.halted?.() || valueNow(item)) continue;
      const said = read(item), hit = said && agreed.find((each) => same(each, said));
      if (!hit) continue;
      if (hit.kind === 'tick') item.el.click(); else if (hit.kind === 'pick') item.all[said.options.indexOf(hit.answer)]?.click(); else write(item.el, hit.answer);
      await new Promise((done) => setTimeout(done, 150));
      const value = valueNow(item);
      if (!value) continue;
      report.left = report.left.filter((each) => !(each.item?.el === item.el || each.el === item.el));
      report.filled.push({ key: 'agreed', label: item.label, value, el: item.el, item });
    }
    return report;
  };

  // ---- "Apply" as the go-ahead (apply-sends.mjs): what is on this page right now, all of it, also what nobody has to fill in. It decides nothing ----
  const AGREE = /\b(agree|consent|acknowledg|certif|accept|understand|confirm|authori[sz]e|attest|swear|declare)/i;
  const BYCLICK = /\bby (clicking|submitting|pressing|applying|selecting|sending|continuing|completing)\b[^.]{0,160}\b(agree|certif|consent|acknowledg|accept|confirm|authori[sz]e|attest)/i;
  const seen = (el) => el.checkVisibility?.() ?? true;
  function scan() {
    const form = formOf();
    if (!form) return null;
    const items = collect(form), filled = applyFill.report?.filled || [], near = (el) => clean(el.closest('label')?.innerText || el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.parentElement?.innerText);
    const sourceOf = (item, value) => filled.find((each) => /File$/.test(each.key) ? each.value === value && each.el.contains(item.el) : each.value === value && each.label === item.label)?.key || '';
    const promises = items.filter((item) => item.pledge || /signature|consent/i.test(item.el && !item.trap ? decide(item).never || '' : '')).map((item) => item.label);
    for (const box of document.querySelectorAll('input[type="checkbox"],[role="checkbox"],[role="switch"]')) if ((seen(box) || box.labels?.length && seen(box.labels[0])) && AGREE.test(near(box))) promises.push(near(box).slice(0, 200));
    const fields = items.filter((item) => !item.trap).map((item) => { const value = valueNow(item) || ''; return { ask: item.label, words: [item.ask, item.label, item.group, item.section, ...(item.all && item.kind === 'choice' ? options(item) : item.el?.options ? [...item.el.options].map((each) => each.textContent) : item.options || []).slice(0, 40)].join(' ').slice(0, 3000), value, required: !!item.required, source: value ? sourceOf(item, value) : '' }; });
    return { fields, unread: applyFill.unread(form, items), promises, sign: [...document.querySelectorAll('canvas')].some(seen) || items.some((item) => /signature|\bsign\b/i.test(item.ask || '')), byClick: BYCLICK.test(clean(document.body.innerText)), page: `${document.title}\n${document.body.innerText}`.slice(0, 40000) };
  }
  const print = () => { const now = scan(); return now && JSON.stringify({ ...now, page: '' }); };
  applyFill.look2 = () => { applyFill.sure = print(); return scan(); };
  applyFill.still = async (link) => { try { const reply = await fetch(link, { cache: 'no-store', credentials: 'same-origin' }), page = new DOMParser().parseFromString(await reply.text(), 'text/html'); page.querySelectorAll('script,style,noscript').forEach((each) => each.remove()); return { status: reply.status, url: reply.url, text: `${page.title}\n${page.body?.textContent || ''}`.slice(0, 40000) }; } catch (_) { return null; } };
  // Between that look and the click: one field, one word, one box more, and the button is not pressed
  const { send } = globalThis.applySend || {};
  if (send) applySend.send = (...all) => (!applyFill.sure || print() === applyFill.sure) && send(...all);
})();
