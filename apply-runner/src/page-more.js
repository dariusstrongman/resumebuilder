// Runs on the company's page after the extension's own scripts, only on our servers. Two things the extension leaves to the person in front of the page:
//   1. it reads the full text of an agreement or a signature line, so the person can read it on their phone and tick it there themselves
//   2. it puts exactly that tick where they saw it: same words, letter for letter. One changed word, and it is the person's again
// It decides nothing. globalThis.applyAgreed is what the person ticked or signed for this one job.
(() => {
  if (!globalThis.applyFill || applyFill.more) return;
  applyFill.more = true;
  const { run, survey, collect, decide, valueNow, write, formOf, choicesOf, fillOne, norm } = applyFill, MOST = 30000;
  const CONTROL = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]),select,textarea,canvas,[contenteditable="true"],[role="checkbox"],[role="radiogroup"],[role="textbox"],[role="combobox"]';
  // some systems draw everything inside web components. These see through the open ones, the way the person does
  const above = (el) => el.parentElement || el.getRootNode().host || null;
  const holds = (box, el) => { for (let at = el; at; at = above(at)) if (at === box) return true; return false; };
  const within = (box, css) => { const out = []; const walk = (root) => { for (const el of root.querySelectorAll('*')) { if (el.matches(css)) out.push(el); if (el.shadowRoot) walk(el.shadowRoot); } }; walk(box); if (box.shadowRoot) walk(box.shadowRoot); return out; };
  const drawn = (box) => !!box.shadowRoot || box.getRootNode() !== document || [...box.querySelectorAll('*')].some((el) => el.shadowRoot);
  const BLOCK = /^(block|flex|grid|list-item|table|table-row)$/;
  // the words of a box with web components inside: only what can be seen, or all there is, also what is not placed anywhere
  const through = (node, all) => {
    if (node.nodeType === 3) return node.data;
    if (node.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|OPTION|TEMPLATE)$/.test(node.tagName)) return '';
    if (!all && node.tagName !== 'SLOT' && !(node.checkVisibility?.({ visibilityProperty: true }) ?? true)) return '';
    const slotted = node.tagName === 'SLOT' && node.getRootNode() !== document ? node.assignedNodes() : [];
    const words = [...(node.shadowRoot ? node.shadowRoot.childNodes : slotted.length ? slotted : node.childNodes)].map((each) => through(each, all)).join('') + (all && node.shadowRoot ? [...node.childNodes].filter((each) => !each.assignedSlot && each.nodeType !== 8).map((each) => through(each, all)).join('') : '');
    return node.tagName === 'BR' ? '\n' : BLOCK.test(getComputedStyle(node).display) ? `\n${words}\n` : words;
  };
  const clean = (text) => String(text || '').replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').trim();
  const boxes = (item) => [...(item.all || [item.el]), ...(item.covers || [])];
  const options = (item) => item.all.map((el) => clean(el.labels?.[0]?.innerText || el.getAttribute('aria-label') || el.value));
  const LIST = '.select-shell,[role="listbox"],select';   // an answer drawn as a list: its rows and what it shows now are no part of the agreement
  const kindOf = (item) => {
    if (!item.el || item.trap || item.kind === 'file' || !item.el.isConnected || !(item.pledge || /signature|consent/i.test(decide(item).never || ''))) return '';
    if (item.kind === 'choice') return item.all.length === 1 && item.all[0].type === 'checkbox' ? 'tick' : item.all.every((el) => el.type === 'radio') && options(item).every(Boolean) ? 'pick' : '';
    if (item.kind === 'text' || item.kind === 'pick' && applyFill.isDay(item)) return applyFill.isDay(item) || /\bdate\b/i.test(item.ask) ? 'day' : /signature|\bsign\b|\b(full |your |legal |print(ed)? )*name\b/i.test(item.ask) ? 'sign' : '';   // a signature line, and the name and the day that go with it
    if (item.type === 'tick') return 'tick';
    const single = item.many && item.options?.length === 1 && item.kind === 'own';   // "tick all that apply" with one box: that box is the promise. Some have no words of their own
    if (single && ![].concat(item.options[0])[0]) return 'tick';
    if (single) return 'pick';
    return /^(pick|select|own)$/.test(item.kind) && !item.many && !/history|list-many/.test(item.type || '') ? 'pick' : '';
  };
  // The form's own send button often stands in the same part as the last box. Its words are no part of the box, as long as they only say "send this". "Agree and submit" stays, and so does any other button
  const SEND = /^(?:submit|send|apply|next|continue)(?: (?:my|your|this|the|now|job|application|form))*$/i;
  const sends = (el) => el.matches('button,input[type="submit"],[role="button"]') && [el.textContent, el.value, el.getAttribute('aria-label'), el.title].map((each) => clean(each)).filter(Boolean).every((each) => SEND.test(each)) && !el.querySelector('img,a');
  // What the words of a box do not show by themselves: something that opens more, a picture, words that are folded away or drawn by the style sheet, and what is said right after it.
  // Nobody but the person may tick a box with any of that (standing.mjs, plainTruth). '' = nothing of the kind
  const HARMLESS = /^(?:\W*|(?:this (?:field|question) is |\* ?)?(?:required|optional)(?: fields?)?\W*|please (?:tick|check) this box(?: to continue)?\W*)$/i;
  const SAYS = /\b(?:i|my|you|your|agree\w*|consent\w*|acknowledg\w*|accept\w*|certif\w*|authori[sz]\w*|terms?|polic\w+|notice)\b|arbitrat|waive|release|background|at[- ]will/i;
  function beyond(parts, text, mine) {
    const all = parts.flatMap((part) => [part, ...within(part, '*')]).filter((el) => !/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(el.tagName)), flat = (words) => String(words || '').replace(/[\s*]+/g, ' ').trim().toLowerCase(), had = flat(text), news = (words) => !HARMLESS.test(flat(words)) && !had.includes(flat(words));
    const inSend = (el) => { for (let at = el; at; at = above(at)) if (sends(at)) return true; return false; };
    for (const el of all) {
      if (inSend(el)) continue;
      if (el.matches('a,button,summary,details,dialog,[role="button"],[role="link"],[popover],[popovertarget]') && !mine(el)) return 'something to open';
      if (el.matches('img,picture,video,audio,canvas') && !mine(el)) return 'a picture';
      if ([...el.childNodes].some((each) => each.nodeType === 3 && !HARMLESS.test(clean(each.data))) && !el.checkVisibility({ visibilityProperty: true }) && !(el.closest('option'))) { const words = [...el.childNodes].filter((each) => each.nodeType === 3).map((each) => each.data).join(' '); if (!HARMLESS.test(clean(words))) return 'folded away'; }
      for (const side of ['::before', '::after']) { const { content } = getComputedStyle(el, side); if (/attr\(/.test(content) || (content.match(/"[^"]*"/g) || []).some((each) => /[\p{L}]{2}/u.test(each) && !HARMLESS.test(each.slice(1, -1)))) return 'words of the style sheet'; }
      if (news(el.title) || news(el.getAttribute('aria-label')) || news(el.getAttribute('aria-description'))) return 'words nobody sees';
      for (const id of `${el.getAttribute('aria-describedby') || ''} ${el.getAttribute('aria-details') || ''} ${el.getAttribute('aria-labelledby') || ''}`.split(/\s+/).filter(Boolean)) { const other = el.getRootNode().getElementById?.(id); if (other && news(other.textContent)) return 'words somewhere else'; }
    }
    // up to the next question. Right behind the box any word counts; farther down, before the button, what speaks of an agreement or has a link
    const at = parts.find((part) => all.some((el) => mine(el) && holds(part, el))) || parts.at(-1);
    for (let from = at, near = true; from && !/^(FORM|BODY|MAIN)$/.test(from.tagName); from = above(from), near = false)
      for (let next = from.nextElementSibling; next; next = next.nextElementSibling) {
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(next.tagName) || parts.includes(next)) continue;
        if (next.matches(CONTROL) || within(next, CONTROL).length || next.tagName === 'LABEL' && next.control && !mine(next.control)) return '';
        if (sends(next)) continue;
        let words = through(next, true); for (const each of within(next, 'button,[role="button"]')) if (sends(each)) words = words.replace(through(each, true), ' ');
        if (within(next, 'a[href],iframe').length || next.matches('a[href],iframe') || (near ? !HARMLESS.test(clean(words)) : SAYS.test(words))) return 'words behind it';
      }
    return '';
  }
  // everything the page says around this one box, up to the next question. '' when we can't be sure that it is all of it
  function whole(item) {
    const deep = drawn(item.el) || item.el.getRootNode() !== document;
    const around = item.kind === 'own' && clean(item.el.innerText).includes(clean(item.label).slice(0, 40));   // the whole question, and not only its list
    const list = item.kind !== 'choice' && item.kind !== 'text' && item.type !== 'tick' && (item.el.closest('.select-shell') || (around ? item.el.querySelector('[role="combobox"],[aria-haspopup],button') : item.el)), own = new Set(boxes(item));
    const mine = (el) => own.has(el) || !!list && holds(list, el) || (item.kind === 'own' || item.type === 'tick') && holds(item.el, el), strange = (el) => el.matches(CONTROL) && !mine(el) || within(el, CONTROL).some((each) => !mine(each));
    const edge = applyFill.site?.edge?.(item), closed = !!edge && holds(edge, item.el) && !strange(edge);   // the system's own file knows the part of the page that holds the words and the box, and nothing else
    let at = closed ? edge : item.el;
    for (let up = above(at); !closed && up && !/^(FORM|BODY|MAIN)$/.test(up.tagName) && !strange(up); up = above(up)) at = up;
    const parts = [at];
    if (at !== item.el && at.labels) parts.push(...at.labels);
    for (const label of item.el.labels || []) if (!holds(at, label)) parts.push(label);
    for (let up = closed ? null : at.previousElementSibling; up && !strange(up) && !/^(SCRIPT|STYLE)$/.test(up.tagName); up = up.previousElementSibling) if (!parts.some((each) => up.contains(each))) parts.unshift(up);
    if (parts.some((part) => part.matches('iframe,object,embed') || within(part, 'iframe,object,embed').length)) return { no: 'words in a frame' };   // words we can't read
    const shown = (part) => { let words = deep || drawn(part) ? through(part, false) : part.innerText; for (const each of list ? [list, ...part.querySelectorAll(LIST)] : []) if (each.innerText?.trim()) words = words.replace(each.innerText.trim(), ''); for (const each of [part, ...within(part, 'button,[role="button"]')]) if (sends(each)) { const its = (each.innerText || '').trim(), i = its ? words.lastIndexOf(its) : -1; if (i >= 0) words = words.slice(0, i) + ' ' + words.slice(i + its.length); } return words; };
    const every = (part) => { if (sends(part)) return ''; if (deep || drawn(part)) return through(part, true); let words = ''; const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT); for (let at = walk.nextNode(); at; at = walk.nextNode()) if (!at.parentElement.closest('script,style,noscript,option') && !(list && (list.contains(at) || at.parentElement.closest(LIST)))) words += at.data; return words; };
    let text = clean(parts.map(shown).join('\n')); const all = clean(parts.map(every).join('\n'));
    if (!text && !all && item.kind === 'text') text = clean(item.label);   // a line with no words around it, only its own name
    const plain = (words) => words.replace(/\s+/g, '').toLowerCase();
    if (!text || text.length > MOST || plain(all).length > plain(text).length + 20) return { no: text.length > MOST ? 'too long' : text ? 'a part is folded away' : 'no words' };   // a part is folded away. They have to see it on the page itself
    const links = parts.flatMap((part) => [...(part.matches('a[href]') ? [part] : []), ...within(part, 'a[href]')]).filter((a) => /^https?:$/.test(a.protocol)).map((a) => ({ text: clean(a.innerText).slice(0, 200) || a.host, href: a.href.slice(0, 1000) }));
    const more = beyond(parts, text, mine);
    return { text, links: links.slice(0, 10), ...(more ? { more } : {}) };
  }
  const read = async (item) => {
    const kind = kindOf(item), said = kind && whole(item);
    if (!said || said.no) { applyFill.unshown = said ? said.no : 'kind ' + item.kind + ' ' + (item.type || ''); return null; }
    const list = kind !== 'pick' ? [] : item.kind === 'choice' ? options(item) : await choicesOf(item);
    return kind === 'pick' && !(list.length > 0 && list.length <= 60) ? null : { ask: item.label, kind, ...said, options: list };
  };
  const where = (each) => each.links.map(({ href }) => href.replace(/[?#].*/, '')).join();   // a link may carry a new session number every time
  const same = (a, b) => a.ask === b.ask && a.kind === b.kind && !a.more === !b.more && a.text === b.text && where(a) === where(b) && JSON.stringify(a.options) === JSON.stringify(b.options);

  applyFill.survey = async (input) => {
    const out = await survey(input), items = collect(input.form), stops = [...out.stops, ...(out.agrees || []).map((each) => each.ask)], agreements = [];   // the filler has its own, looser way to read a promise. Here only the strict one counts: no folded text, the same links
    for (const item of items) {
      const said = !valueNow(item) && stops.includes(item.label) && await read(item), at = said ? stops.indexOf(item.label) : -1;
      if (stops.includes(item.label) && !valueNow(item) && !said) { const old = (out.why ||= {})[item.label]; if (!old || /^agreement/.test(old)) out.why[item.label] = 'agreement not shown, ' + applyFill.unshown; }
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
      if (!agreed.some((each) => each.ask === item.label)) continue;
      const said = await read(item), hit = said && agreed.find((each) => same(each, said));
      if (!hit) continue;
      if (hit.kind === 'day') await fillOne(item, applyFill.ownDay(item, hit.answer), 'agreed', {}).catch(() => false);
      else if (item.kind !== 'choice' && hit.kind !== 'sign') await fillOne(item, hit.kind === 'tick' ? { text: 'Yes', tick: undefined, test: () => true } : { text: hit.answer, own: true, test: (option) => norm(option) === norm(hit.answer) }, 'agreed', {}).catch(() => false);
      else if (hit.kind === 'tick') item.el.click(); else if (hit.kind === 'pick') item.all[said.options.indexOf(hit.answer)]?.click(); else write(item.el, hit.answer);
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
    for (const box of document.querySelectorAll('input[type="checkbox"],[role="checkbox"],[role="switch"]')) if ((seen(box) || box.labels?.length && seen(box.labels[0])) && AGREE.test(near(box))) promises.push(near(box).slice(0, 4000));
    // and all that stands around each such box, read once more: words that came after the tick, or a box the page ticked itself, count like the ones we read before
    const pledged = items.filter((item) => item.el && !item.trap && kindOf(item) === 'tick' && promises.includes(item.label)), beside = [...pledged, ...[...document.querySelectorAll('input[type="checkbox"]')].filter((box) => (seen(box) || box.labels?.length && seen(box.labels[0])) && AGREE.test(near(box)) && !pledged.some((item) => boxes(item).includes(box))).map((box) => ({ el: box, all: [box], kind: 'choice', label: near(box) }))]
      .map((item) => { const said = whole(item); return { kind: 'tick', ask: item.label, text: said.text || '', links: said.links || [], ...(said.no || said.more ? { more: said.no || said.more } : {}) }; });
    // A form that marks none of its fields as required says nothing about any of them: then each counts as required. So does one whose own words say so
    const marks = items.some((item) => item.required), must = (item) => !!item.required || !marks || /\b(required|mandatory|must be (answered|completed|filled))\b/i.test([item.ask, item.label].join(' '));
    const fields = items.filter((item) => !item.trap).map((item) => { const value = valueNow(item) || ''; return { ask: item.label, words: [item.ask, item.label, item.group, item.section, ...(item.all && item.kind === 'choice' ? options(item) : item.el?.options ? [...item.el.options].map((each) => each.textContent) : item.options || []).slice(0, 40)].join(' ').slice(0, 3000), value, required: must(item), source: value ? sourceOf(item, value) : '' }; });
    return { fields, unread: applyFill.unread(form, items), promises, beside, sign: [...document.querySelectorAll('canvas')].some(seen) || items.some((item) => /signature|\bsign\b/i.test(item.ask || '')), byClick: BYCLICK.test(clean(document.body.innerText)), page: `${document.title}\n${document.body.innerText}`.slice(0, 40000) };
  }
  const print = () => { const now = scan(); return now && JSON.stringify({ ...now, page: '' }); };
  // what may stay empty and did: for "See what we sent"
  applyFill.empty = () => scan().fields.filter(({ value, required, ask }) => !value && !required && ask).map(({ ask }) => ask).slice(0, 60);
  applyFill.look2 = () => { applyFill.sure = print(); return scan(); };
  applyFill.still = async (link) => { try { const reply = await fetch(link, { cache: 'no-store', credentials: 'same-origin' }), page = new DOMParser().parseFromString(await reply.text(), 'text/html'); page.querySelectorAll('script,style,noscript').forEach((each) => each.remove()); return { status: reply.status, url: reply.url, text: `${page.title}\n${page.body?.textContent || ''}`.slice(0, 40000) }; } catch (_) { return null; } };
  // Between that look and the click: one field, one word, one box more, and the button is not pressed
  const { send } = globalThis.applySend || {};
  if (send) applySend.send = (...all) => (!applyFill.sure || print() === applyFill.sure) && send(...all);
})();
