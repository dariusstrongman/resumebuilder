/* assets/apps-board.js (12-30): the board of the tab Applications. assets/jobs-page.js says which cards there are and in which column each stands; this only draws them:
 * the four columns Needs you, Applying, Sent and Interview, always there, and Saved as a closed row under them when there is something saved. Each column shows its 3 newest (2 on a phone), the rest is a stack that opens inside the column. Of what needs the person the first 2 stand there, the one with a code before all others. On a phone the columns stand under each other.
 * Without Pro (o.mine) it is the person's own list: Did you apply?, Applied, Interview, and no column Applying.
 * Which stacks are open stays for this tab (sessionStorage), so a reload shows the same board.
 * A card is one element for as long as it lives, so it slides when its state changes. Its column grows and shrinks along, a stack fans open from where it lay, a number changes softly. With reduced motion everything is simply there. All text is set as text, never as HTML.
 *
 * ATSAppsBoard.mount(host, null, kept: { get(), set(open) } what is open) -> { draw(items, o), focus(id), on(id): is there a card of it, in a stack or not, rest(): is every stack closed, win(id): a short ring around a card, for good news }
 *   item = { id, col, title, company, line, tag: '' | 'ok' | 'wait' its colour, small, chip: [words, 'due' | 'day'] a small word under the line, step: 0..4 or -1, busy: we work on it right now (the tile gets a turning ring), since: when the writing of the resume began, open: press, href, act: { words, main, press, href, out, label }, two: { words, press }, off: { words, press } takes it off the list, no: { words, ways: [[words, press]] } }
 *     trail: [[key, words, 'done' | 'now' | 'next']] what really happens with it right now, at most four lines, so a card keeps its height; track: [words, on] a small label, and start: { words, press } beside it
 *   Each card carries the colour of its column (bc--needs amber, bc--run blue, bc--sent green, bc--talk purple). The colour never stands alone: the words say it too
 *   o = { all: every card at once, the long columns scroll (a search), foot: { column: node }, talk: the name of the fourth column, mine: their own list, note: a node between the columns and Saved } */
(function (root) {
  'use strict';
  var COLS = [['needs', 'Needs you', 'Nothing needs you now.'], ['run', 'Applying', 'Nothing on its way right now.'], ['sent', 'Sent', 'Nothing sent yet.'], ['talk', 'Interview', 'No interview yet.'], ['saved', 'Saved', '']], MINE_ = { needs: ['Did you apply?', 'Nothing to tell us right now.'], sent: ['Applied', 'Nothing applied to yet.'] };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  var TIME = 420, EASE = 'cubic-bezier(.22,.9,.3,1)', calm = root.matchMedia('(prefers-reduced-motion:reduce)');      // the one timing of the dashboard (assets/glide.css)
  function soft(node, words) { if (node.textContent === words) return; var had = node.textContent; node.textContent = words; if (had && words && !calm.matches && node.animate && node.getClientRects().length) node.animate([{ opacity: .1, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE }); }
  function put(node, words) { if (node.textContent !== words) node.textContent = words; }
  function button(cls, f) { var b = el('button', cls); b.type = 'button'; b.addEventListener('click', f); return b; }

  // the letter tile of a company (assets/tile.js). Calm and white like every tile of the dashboard, its look is .bc__logo
  function tile(node, name) { var c = root.ATSTile.letter(name); put(node, c); node.hidden = !c; }

  // One bar from the press to the end. Writing the resume fills the first half by the time it usually takes (about 50 seconds) and waits there until it is really done; after that it stands at the real step our server is at
  function bar(steps, z) {
    var i = steps.firstChild, writes = z.busy && z.since > 0, on = steps.classList.contains('bc__steps--write'); if (writes && !on) i.style.animationDelay = -Math.max(0, Math.min(90, (Date.now() - z.since) / 1000)).toFixed(1) + 's';
    steps.classList.toggle('bc__steps--write', !!writes); i.style.width = writes ? '48%' : z.step >= 0 ? [60, 72, 84, 94][z.step] + '%' : z.busy ? '52%' : ''; if (!writes) i.style.animationDelay = '';
  }

  function card(id) {
    var z = null, c = { li: el('li', 'bc'), name: el('a', 'bc__t'), co: el('p', 'bc__co'), line: el('p', 'bc__line'), tag: el('span'), small: el('span', 'bc__small'), chip: el('span', 'bc__chip'), logo: el('span', 'bc__logo'), who: el('div', 'bc__who'), top: el('div', 'bc__top'), steps: el('span', 'bc__steps'), do_: el('div', 'bc__do'), trail: el('ol', 'bc__trail'), foot: el('div', 'bc__foot'), track: el('span', 'bc__track'), start: null, rows: {}, act: null, two: null, no: null, noWas: '', col: '' }, h = el('h3');
    c.li.dataset.job = id; c.name.dataset.key = 'open-' + id; h.append(c.name); c.line.append(c.tag, c.small); c.steps.append(el('i')); c.steps.setAttribute('aria-hidden', 'true'); c.logo.setAttribute('aria-hidden', 'true'); c.who.append(h, c.co); c.top.append(c.logo, c.who); c.foot.append(c.track, c.chip); c.li.append(c.top, c.line, c.trail, c.steps, c.foot, c.do_);
    c.name.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey || !z.open) return; e.preventDefault(); z.open(); });
    function make(a) { var b; if (a.href) { b = el('a'); if (a.out) { b.target = '_blank'; b.rel = 'noopener noreferrer'; } b.addEventListener('click', function () { if (z.act.press) z.act.press(b); }); } else b = button('', function () { z.act.press(b); }); b.dataset.key = 'do-' + id; return b; }
    // the lines of what we do: each line is one element, so it glides up and its dot becomes a tick
    function trail(list) {
      c.trail.hidden = !list; if (!list) { c.trail.replaceChildren(); c.rows = {}; return; } var was = {}, keep = {}, glide = !calm.matches && c.trail.animate && c.trail.getClientRects().length;
      if (glide) Object.keys(c.rows).forEach(function (k) { was[k] = c.rows[k].offsetTop; });
      var nodes = list.map(function (r) { var n = c.rows[r[0]] || el('li'), said = (r[2] === 'done' ? 'Done: ' : r[2] === 'next' ? 'Next: ' : ''); if (!n.firstChild) n.append(el('span', 'bc__hid'), el('span', 'bc__st')); put(n.firstChild, said); put(n.lastChild, r[1]); n.className = 'is-' + r[2]; if (r[2] === 'now') n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current'); return keep[r[0]] = n; });
      nodes.forEach(function (n, i) { if (c.trail.children[i] !== n) c.trail.insertBefore(n, c.trail.children[i] || null); }); while (c.trail.children.length > nodes.length) c.trail.lastElementChild.remove(); var first = !Object.keys(c.rows).length; c.rows = keep;
      if (glide && !first) Object.keys(keep).forEach(function (k) { var d = was[k] === undefined ? 12 : was[k] - keep[k].offsetTop; if (d) keep[k].animate([{ transform: 'translateY(' + d + 'px)', opacity: was[k] === undefined ? 0 : 1 }, { transform: 'none', opacity: 1 }], { duration: TIME, easing: EASE }); });
    }
    c.set = function (item) {
      z = item; c.col = z.col; c.li.classList.remove('bc--needs', 'bc--run', 'bc--sent', 'bc--talk', 'bc--saved'); c.li.classList.add('bc--' + z.col); trail(z.trail); put(c.track, z.track ? z.track[0] : ''); c.track.hidden = !z.track; c.track.classList.toggle('is-off', !!z.track && !z.track[1]); c.track.classList.toggle('is-live', !!z.live);
      if (!z.start !== !c.start) { var had_ = c.start && c.start === document.activeElement; if (c.start) c.start.remove(); c.start = z.start ? button('bc__start', function () { z.start.press(c.start); }) : null; if (c.start) { c.start.dataset.key = 'track-' + id; c.foot.append(c.start); } if (had_) c.name.focus({ preventScroll: true }); } if (c.start) { put(c.start, z.start.words); c.start.setAttribute('aria-label', z.start.words + ': ' + [z.title, z.company].filter(Boolean).join(' at ')); } c.foot.hidden = !z.track && !z.chip;
      put(c.name, z.title); c.name.href = z.href; put(c.co, z.company || ''); c.co.hidden = !z.company; tile(c.logo, z.plain ? '' : z.company || z.title); put(c.tag, z.line || ''); c.tag.className = 'bc__say' + (z.tag ? ' bc__say--' + z.tag : ''); c.tag.hidden = !z.line; put(c.small, (z.small || '').replace(/^\w/, function (l) { return l.toUpperCase(); })); c.small.hidden = !z.small; c.line.hidden = !z.line && !z.small; put(c.chip, z.chip ? z.chip[0] : ''); c.chip.className = 'bc__chip' + (z.chip ? ' bc__chip--' + z.chip[1] : ''); c.chip.hidden = !z.chip;
      c.li.classList.toggle('is-busy', !!z.busy); c.steps.hidden = !(z.step >= 0) && !z.busy; bar(c.steps, z);
      var kind = z.act ? (z.act.href ? 'a' : 'b') + !!z.act.out : ''; if (c.kind !== kind) { var had = c.act && c.act === document.activeElement; if (c.act) c.act.remove(); c.act = z.act ? make(z.act) : null; if (c.act) c.do_.prepend(c.act); c.kind = kind; if (had && c.act) c.act.focus({ preventScroll: true }); }
      if (c.act) { put(c.act, z.act.words); c.act.className = 'job-btn' + (z.act.main ? ' bc__go' : ''); if (z.act.href) c.act.href = z.act.href; c.act.setAttribute('aria-label', z.act.words + ': ' + (z.act.label || [z.title, z.company].filter(Boolean).join(' at '))); if (z.act.mail) c.act.dataset.email = '1'; else delete c.act.dataset.email; }
      if (!z.two !== !c.two) { if (c.two) c.two.remove(); c.two = z.two ? button('job-btn', function () { z.two.press(c.two); }) : null; if (c.two) c.do_.append(c.two); } if (c.two) put(c.two, z.two.words);
      if (!z.off !== !c.off) { if (c.off) c.off.remove(); c.off = z.off ? button('job-btn bc__off', function () { z.off.press(c.off); }) : null; if (c.off) c.off.dataset.key = 'off-' + id; } if (c.off) { put(c.off, z.off.words); c.off.setAttribute('aria-label', z.off.words + ': ' + [z.title, z.company].filter(Boolean).join(' at ')); if (c.do_.lastChild !== c.off) c.do_.append(c.off); }
      c.do_.hidden = !c.act && !c.two && !c.off; c.do_.classList.toggle('bc__do--two', !!c.two);
      var no = z.no ? z.no.words : ''; if (no !== c.noWas) { c.noWas = no; if (c.no) c.no.remove(); c.no = null; if (no) { c.no = el('p', 'bc__no'); c.no.setAttribute('role', 'status'); c.no.append(el('span', '', no + ' ')); z.no.ways.forEach(function (w) { var b = button('jobs-more', w[1]); b.textContent = w[0]; c.no.append(b); }); c.li.append(c.no); } }
    };
    return c;
  }

  function mount(host, tabsAt, kept) {
    var phone = root.matchMedia('(max-width:860px)'), grid = el('div', 'bd'), cols = {}, cards = {}, more = kept && kept.get() || {}, drawn = false, last = null, note = el('div', 'bd__note');
    COLS.forEach(function (d) {
      var c = cols[d[0]] = { node: el('section', 'bd__c bd__c--' + d[0]), h: el('h2'), name: el('span', '', d[1]), n: el('span', 'bd__n'), list: el('ul', 'bd__l'), none: el('p', 'bd__none', d[2]), more: button('bd__pile', function (e) { fold(d[0], !more[d[0]], e.detail === 0); }), fan: el('span', 'bd__fan'), said: el('span'), due: el('span', 'bc__chip bc__chip--due'), foot: el('div', 'bd__f'), size: 0 };
      c.h.id = 'bd-' + d[0]; c.h.tabIndex = -1; c.node.setAttribute('aria-labelledby', c.h.id); c.list.id = 'bd-list-' + d[0]; c.more.setAttribute('aria-controls', c.list.id); c.fan.setAttribute('aria-hidden', 'true'); c.due.id = 'bd-due-' + d[0]; c.more.append(c.fan, c.said, c.due); if (d[0] === 'saved') return saved(c); c.h.append(c.name, ' ', c.n); c.node.append(c.h, c.list, c.none, c.more, c.foot); grid.append(c.node);
      c.node.addEventListener('keydown', function (e) { if (e.key === 'Escape' && more[d[0]] && !c.more.hidden) { e.stopPropagation(); fold(d[0], false, true); } });
    });
    // Saved: one closed row under the columns, and in it a line for each job. Which way it stands is kept with the stacks
    function saved(c) {
      c.h.removeAttribute('tabindex'); c.go = button('bd-sv__go', function () { more.saved = !more.saved; if (kept) kept.set(more); redraw('saved'); }); c.go.setAttribute('aria-controls', c.list.id); c.go.dataset.key = 'saved'; c.name.className = 'bd-sv__b'; c.go.append(c.name, ' ', c.n, ' ', el('span', 'bd-sv__say', 'Jobs you kept for later')); c.h.append(c.go);
      var fold_ = el('div', 'bd-sv__f'), in_ = el('div'); in_.append(c.list); fold_.append(in_); c.none.hidden = c.more.hidden = true; note.hidden = true; c.node.append(c.h, fold_); grid.append(note, c.node); c.node.addEventListener('keydown', function (e) { if (e.key === 'Escape' && more.saved && last && !last[1].all) { e.stopPropagation(); c.go.click(); c.go.focus({ preventScroll: true }); } });
    }
    // open or close the stack of a column. By keyboard the focus goes to the first card that was under it, and back to the stack when it closes; a mouse stays where it is
    function fold(k, on, keys) {
      var c = cols[k]; more[k] = on; if (kept) kept.set(more); redraw(k); c.list.scrollTop = 0; if (!calm.matches && c.more.animate) c.more.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: on ? 160 : 60, easing: 'ease-out', fill: 'backwards' });
      if (on && keys) { var a = c.list.children[few(k)]; a = a && a.querySelector('.bc__t'); if (a) { a.focus({ preventScroll: true }); a.closest('.bc').scrollIntoView({ block: 'nearest' }); } }
      if (!on) { if (keys) c.more.focus({ preventScroll: true }); c.more.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' }); }
    }
    function few(k) { return phone.matches || k === 'needs' ? 2 : 3; }
    host.replaceChildren(grid);
    function redraw(fan) { if (last) draw(last[0], last[1], typeof fan === 'string' ? fan : ''); }
    // where the parts of a card stand in it: an open stack has narrower edges, and the words glide there too
    function inside(c, r) { return [c.top, c.line, c.trail, c.foot, c.do_].map(function (n) { var x = n.getClientRects()[0]; return x ? [n, x.left - r.left, x.top - r.top] : null; }); }
    function ghost(li, r, to) {      // a picture of a card that goes: into the stack (to), or away
      var g = li.cloneNode(true); g.removeAttribute('data-job'); g.querySelectorAll('[data-key]').forEach(function (x) { x.removeAttribute('data-key'); }); g.className = 'bc bc--gone bc--' + (cards[li.dataset.job] || {}).col; g.inert = true; g.setAttribute('aria-hidden', 'true'); g.style.cssText = 'left:' + r[0] + 'px;top:' + r[1] + 'px;width:' + r[3] + 'px;height:' + r[4] + 'px'; var in_ = g, c_ = cards[li.dataset.job]; if (c_ && c_.col === 'saved') { in_ = el('div', 'bd__c--saved'); in_.style.display = 'contents'; in_.append(g); } host.parentNode.append(in_);      // a saved one is a row: outside the list it keeps that shape      // beside the board, so nothing counts it as a card
      var a = g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: to ? 'translateY(' + (to.top - r[1]) + 'px) scale(.96)' : 'scale(.98)' }], { duration: to ? 280 : 180, easing: to ? EASE : 'ease-out', fill: 'forwards' }), end = function () { in_.remove(); }; a.onfinish = end; setTimeout(end, 500);
    }
    function k_(k, by) { return k === 'needs' && by.needs.some(function (z) { return z.due || z.reply; }); }      // more in it than "Did you apply?": then it keeps its own name
    function draw(items, o, fan) {      // fan: the column whose stack was just opened
      last = [items, o]; var tops = {}, talls = {}, piles = {}, move = drawn && !calm.matches && host.getClientRects().length > 0, was = {}, f = document.activeElement, held = host.contains(f) && f.closest('.bc') && f.dataset.key, from = held && f.closest('.bc'), fromCol = held && f.closest('.bd__c'), at = held ? [].indexOf.call(from.parentNode.children, from) : -1;
      if (move) Object.keys(cards).forEach(function (id) { var r = cards[id].li.isConnected && cards[id].li.getClientRects()[0]; if (r) was[id] = [r.left, r.top, cards[id].col, r.width, r.height, inside(cards[id], r)]; }); if (move) COLS.forEach(function (d) { var c = cols[d[0]], r = c.node.getClientRects()[0]; if (r) { tops[d[0]] = r.top; talls[d[0]] = r.height; piles[d[0]] = c.more.getClientRects()[0]; } });
      var by = {}, live = {}; COLS.forEach(function (d) { by[d[0]] = []; }); grid.classList.toggle('bd--mine', !!o.mine); if (o.note !== undefined && note.firstChild !== o.note) note.replaceChildren.apply(note, o.note ? [o.note] : []); note.hidden = !o.note; items.forEach(function (z) { by[z.col].push(z); live[z.id] = 1; });
      COLS.forEach(function (d) {
        var MINE = k_(d[0], by) ? {} : MINE_, k = d[0], c = cols[k], list = by[k], few_ = few(k), row = k === 'saved', deep = !row && list.length > few_ + (k === 'needs' ? 0 : 1), open_ = deep && (!!o.all || !!more[k]), stand = deep && !open_ ? list.slice(0, few_) : list; c.size = list.length; c.node.hidden = row && !list.length || k === 'run' && !!o.mine; soft(c.n, String(list.length)); put(c.name, k === 'talk' ? o.talk || d[1] : o.mine && MINE[k] ? MINE[k][0] : d[1]); if (o.mine && MINE[k]) put(c.none, MINE[k][1]); else put(c.none, d[2]);
        stand.forEach(function (z, i) { var x = cards[z.id] = cards[z.id] || card(z.id); x.set(z); if (c.list.children[i] !== x.li) c.list.insertBefore(x.li, c.list.children[i] || null); }); while (c.list.children.length > stand.length) c.list.lastElementChild.remove();
        if (row) { var out_ = !!o.all || !!more.saved; c.node.classList.toggle('is-out', out_); c.go.setAttribute('aria-expanded', String(out_)); return; }
        c.none.hidden = !!list.length || !d[2]; if (!deep && !o.all && more[k]) { more[k] = false; if (kept) kept.set(more); } c.node.classList.toggle('is-open', open_); c.node.classList.toggle('is-deep', deep && !open_); c.more.hidden = !deep || !!o.all; c.more.classList.toggle('is-less', open_); put(c.said, open_ ? 'Stack them again' : list.length - few_ + ' more'); c.more.setAttribute('aria-expanded', String(open_)); c.more.setAttribute('aria-label', (open_ ? 'Stack them again' : list.length - few_ + ' more') + ': ' + c.name.textContent);
        var under = deep && !open_ ? list.slice(few_, few_ + 3) : [], sign = under.map(function (z) { return z.company || z.title; }).join('|'); if (c.sign !== sign) { c.sign = sign; c.fan.replaceChildren.apply(c.fan, under.map(function (z) { var t = el('i', 'bc__logo'); tile(t, z.company || z.title); return t; })); } c.fan.hidden = !under.length;
        var due = deep && !open_ ? list.slice(few_).filter(function (z) { return z.chip && z.chip[1] === 'due'; }).length : 0; put(c.due, due ? due + ' to follow up' : ''); c.due.hidden = !due; if (due) c.more.setAttribute('aria-describedby', c.due.id); else c.more.removeAttribute('aria-describedby');
        var foot = o.foot && o.foot[k] || null; if (c.foot.firstChild !== foot) { if (foot) c.foot.replaceChildren(foot); else c.foot.replaceChildren(); } c.foot.hidden = !foot;
      });
      var tall = root.innerHeight; if (move && !o.all) Object.keys(was).forEach(function (id) { var c = cards[id], w = was[id]; if (c.li.isConnected && c.li.getClientRects().length && live[id] || w[1] > tall || w[1] + w[4] < 0) return; ghost(c.li, w, live[id] && !c.li.isConnected ? cols[c.col].more.getClientRects()[0] : null); });
      Object.keys(cards).forEach(function (id) { if (!live[id]) { cards[id].li.remove(); delete cards[id]; } }); drawn = true;
      if (held && (document.activeElement !== f || !f.isConnected || !f.getClientRects().length)) near(held, fromCol, at);
      if (!move || !grid.animate) return;
      // the columns grow or shrink along, and what stands under them moves with that
      COLS.forEach(function (d) { var n = cols[d[0]].node, r = n.getClientRects()[0], from = talls[d[0]]; if (r && from && Math.abs(from - r.height) > 2) n.animate([{ height: from + 'px' }, { height: r.height + 'px' }], { duration: TIME, easing: EASE }); });
      // the cards, only those on the screen: from where they stood to where they stand. Inside its own column a card is measured from the top of the column
      var fresh = {}; Object.keys(cards).map(function (id) { var li = cards[id].li; return [id, li, li.isConnected && li.getClientRects()[0], cards[id].col]; }).filter(function (m) { var r = m[2], p = was[m[0]]; return r && (r.top < tall && r.bottom > 0 || p && p[1] < tall && p[1] > -200); }).map(function (m) { m[4] = cols[m[3]].node.getClientRects()[0].top; return m; }).forEach(function (m) {
        var id = m[0], li = m[1], r = m[2], k = m[3], p = was[id], n; if (!li.animate) return;
        if (!p) { n = fresh[k] = (fresh[k] || 0) + 1; var pile = fan === k && piles[k], y0 = pile ? pile.top - r.top : 8; return void li.animate([{ opacity: 0, transform: 'translateY(' + y0 + 'px)' + (pile ? ' scale(.96)' : '') }, { opacity: 1, transform: 'none' }], { duration: TIME, delay: pile ? Math.min(n - 1, 6) * 35 : 0, easing: EASE, fill: 'backwards' }); }
        inside(cards[id], r).forEach(function (q, i) { var f = p[5][i]; if (f && q && Math.abs(f[1] - q[1]) + Math.abs(f[2] - q[2]) > 1) { li.style.overflow = 'clip'; setTimeout(function () { li.style.overflow = ''; }, TIME + 20); q[0].animate([{ transform: 'translate(' + (f[1] - q[1]) + 'px,' + (f[2] - q[2]) + 'px)' }, { transform: 'none' }], { duration: TIME, easing: EASE }); } });      // inside its card: a phone would make the page wider for what sticks out
        var same = p[2] === k, x = p[0] - r.left, y = same ? (p[1] - tops[k]) - (r.top - m[4]) : p[1] - r.top; if (Math.abs(x) + Math.abs(y) < 2) return; if (!same) { li.style.zIndex = 3; setTimeout(function () { li.style.zIndex = ''; }, TIME + 20); }
        li.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], { duration: same ? TIME : 520, easing: EASE });
      });
    }
    function near(key, col, at) {      // the card they were on, wherever it went; is it in a stack, then the stack; is it gone, then the next one there, then the name of the column
      var id = key.replace(/^(open|do)-/, ''), c = cards[id], b = c && c.li.isConnected && ((key[0] === 'd' && c.act) || c.name), l = !b && col && col.querySelectorAll('.bc__t'); var z = !b && last && last[0].filter(function (z) { return z.id === id; })[0]; if (c && c.col === 'saved' && !cols.saved.node.classList.contains('is-out')) return cols.saved.go.focus({ preventScroll: true }); if (z && !cols[z.col].more.hidden) { b = cols[z.col].more; l = null; } if (l && l.length) b = l[Math.min(Math.max(at, 0), l.length - 1)];
      if (!b || !b.getClientRects().length) b = COLS.map(function (d) { return cols[d[0]]; }).filter(function (z) { return z.h.getClientRects().length; }).map(function (z) { return z.go || z.h; })[0]; if (b) b.focus({ preventScroll: true });
    }
    if (phone.addEventListener) phone.addEventListener('change', redraw);
    return { draw: draw, focus: function (id) { near('open-' + id, null, 0); }, on: function (id) { return !!last && last[0].some(function (z) { return z.id === id; }); }, rest: function () { return !Object.keys(more).some(function (k) { return more[k]; }); }, win: function (id) { var c = cards[id]; if (!c || !c.li.isConnected) return null; if (!calm.matches) { c.li.classList.add('is-win'); setTimeout(function () { c.li.classList.remove('is-win'); }, 1500); } return c.li; } };
  }
  root.ATSAppsBoard = { mount: mount, tile: tile, soft: soft };
})(window);
