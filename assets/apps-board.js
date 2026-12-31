/* assets/apps-board.js (12-30): the board of the tab Applications. assets/jobs-page.js says which cards there are and in which column each stands; this only draws them:
 * a column for each state that has cards (never fewer than two), the 3 newest in each (2 on a phone) and the rest as a stack that opens inside the column (what needs the person is never stacked), and on a phone one column at a time under a row of buttons with counts.
 * A card is one element for as long as it lives, so it slides when its state changes. With reduced motion it is simply there. All text is set as text, never as HTML.
 *
 * ATSAppsBoard.mount(host, tabs: where the row of buttons goes on a phone) -> { draw(items, o), show(id), count(column), reset() }
 *   item = { id, col, title, company, line, tag: '' | 'ok' | 'wait' its colour, small, step: 0..4 or -1, open: press, href, act: { words, main, press, href, out, label }, two: { words, press }, no: { words, ways: [[words, press]] } }
 *   o = { all: every card of a column at once (a search), foot: { column: node }, talk: the name of the fourth column } */
(function (root) {
  'use strict';
  var COLS = [['needs', 'Needs you', 'Nothing needs you now.'], ['run', 'Applying', ''], ['sent', 'Sent', 'Nothing sent yet.'], ['talk', 'Interview', ''], ['saved', 'Saved', '']];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function put(node, words) { if (node.textContent !== words) node.textContent = words; }
  function button(cls, f) { var b = el('button', cls); b.type = 'button'; b.addEventListener('click', f); return b; }

  // the letter tile: the same colour for the same company, always. A letter, never a made-up logo
  var INK = ['#28548F', '#2D7A57', '#A8562F', '#6A4C93', '#8A3B4A', '#1F6F78', '#5B6320', '#3F4A6B'];
  function tile(node, name) { var s = String(name || '').trim(), k = 0; for (var i = 0; i < s.length; i++) k = (k * 31 + s.charCodeAt(i)) >>> 0; var m = /[\p{L}\p{N}]/u.exec(s); put(node, m ? m[0].toUpperCase() : ''); node.style.background = INK[k % INK.length]; node.hidden = !m; }

  function card(id) {
    var z = null, c = { li: el('li', 'bc'), name: el('a', 'bc__t'), co: el('p', 'bc__co'), line: el('p', 'bc__line'), tag: el('span'), small: el('span', 'bc__small'), logo: el('span', 'bc__logo'), who: el('div', 'bc__who'), top: el('div', 'bc__top'), steps: el('span', 'bc__steps'), do_: el('div', 'bc__do'), act: null, two: null, no: null, noWas: '', col: '' }, h = el('h3');
    c.li.dataset.job = id; c.name.dataset.key = 'open-' + id; h.append(c.name); c.line.append(c.tag, c.small); c.steps.append(el('i')); c.steps.setAttribute('aria-hidden', 'true'); c.logo.setAttribute('aria-hidden', 'true'); c.who.append(h, c.co); c.top.append(c.logo, c.who); c.li.append(c.top, c.line, c.steps, c.do_);
    c.name.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey || !z.open) return; e.preventDefault(); z.open(); });
    function make(a) { var b; if (a.href) { b = el('a'); if (a.out) { b.target = '_blank'; b.rel = 'noopener noreferrer'; } b.addEventListener('click', function () { if (z.act.press) z.act.press(b); }); } else b = button('', function () { z.act.press(b); }); b.dataset.key = 'do-' + id; return b; }
    c.set = function (item) {
      z = item; c.col = z.col; put(c.name, z.title); c.name.href = z.href; put(c.co, z.company || ''); c.co.hidden = !z.company; tile(c.logo, z.plain ? '' : z.company || z.title); put(c.tag, z.line || ''); c.tag.className = 'bc__say' + (z.tag ? ' bc__say--' + z.tag : ''); c.tag.hidden = !z.line; put(c.small, (z.small || '').replace(/^\w/, function (l) { return l.toUpperCase(); })); c.small.hidden = !z.small; c.line.hidden = !z.line && !z.small;
      c.steps.hidden = !(z.step >= 0); if (z.step >= 0) c.steps.firstChild.style.width = [10, 38, 66, 90][z.step] + '%';
      var kind = z.act ? (z.act.href ? 'a' : 'b') + !!z.act.out : ''; if (c.kind !== kind) { var had = c.act && c.act === document.activeElement; if (c.act) c.act.remove(); c.act = z.act ? make(z.act) : null; if (c.act) c.do_.prepend(c.act); c.kind = kind; if (had && c.act) c.act.focus({ preventScroll: true }); }
      if (c.act) { put(c.act, z.act.words); c.act.className = 'job-btn' + (z.act.main ? ' bc__go' : ''); if (z.act.href) c.act.href = z.act.href; c.act.setAttribute('aria-label', z.act.words + ': ' + (z.act.label || [z.title, z.company].filter(Boolean).join(' at '))); if (z.act.mail) c.act.dataset.email = '1'; else delete c.act.dataset.email; }
      if (!z.two !== !c.two) { if (c.two) c.two.remove(); c.two = z.two ? button('job-btn', function () { z.two.press(c.two); }) : null; if (c.two) c.do_.append(c.two); } if (c.two) put(c.two, z.two.words); c.do_.hidden = !c.act && !c.two; c.do_.classList.toggle('bc__do--two', !!c.two);
      var no = z.no ? z.no.words : ''; if (no !== c.noWas) { c.noWas = no; if (c.no) c.no.remove(); c.no = null; if (no) { c.no = el('p', 'bc__no'); c.no.setAttribute('role', 'status'); c.no.append(el('span', '', no + ' ')); z.no.ways.forEach(function (w) { var b = button('jobs-more', w[1]); b.textContent = w[0]; c.no.append(b); }); c.li.append(c.no); } }
    };
    return c;
  }

  function mount(host, tabsAt) {
    var phone = root.matchMedia('(max-width:860px)'), calm = root.matchMedia('(prefers-reduced-motion:reduce)'), tabs = el('div', 'bd-tabs'), grid = el('div', 'bd'), cols = {}, cards = {}, more = {}, pick = '', chosen = false, drawn = false, last = null;
    tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Show');
    COLS.forEach(function (d) {
      var c = cols[d[0]] = { node: el('section', 'bd__c bd__c--' + d[0]), h: el('h2'), name: el('span', '', d[1]), n: el('span', 'bd__n'), list: el('ul', 'bd__l'), none: el('p', 'bd__none', d[2]), more: button('bd__pile', function () { more[d[0]] = !more[d[0]]; redraw(); c.list.scrollTop = 0; }), fan: el('span', 'bd__fan'), said: el('span'), foot: el('div', 'bd__f'), tab: button('bd-tab bd-tab--' + d[0], function () { pick = d[0]; chosen = true; place(); }), tn: el('b'), tl: el('span', '', d[1]), size: 0 };
      c.h.id = 'bd-' + d[0]; c.h.tabIndex = -1; c.node.setAttribute('aria-labelledby', c.h.id); c.list.id = 'bd-list-' + d[0]; c.more.setAttribute('aria-controls', c.list.id); c.fan.setAttribute('aria-hidden', 'true'); c.more.append(c.fan, c.said); c.h.append(c.name, ' ', c.n); c.tab.append(c.tn, ' ', c.tl); c.tab.dataset.col = d[0]; c.node.append(c.h, c.list, c.none, c.more, c.foot); grid.append(c.node); tabs.append(c.tab);
    });
    host.replaceChildren(grid); tabsAt.replaceChildren(tabs);
    // on a phone one column stands there: the one they chose, else what needs them, else what is going out, else what was sent
    function place() {
      var on = COLS.map(function (d) { return d[0]; }).filter(function (k) { return !cols[k].node.hidden; }), full = function (k) { return on.indexOf(k) >= 0 && cols[k].size > 0; };
      if (!chosen && !(pick && full(pick)) || on.indexOf(pick) < 0 || chosen && !full(pick) && on.some(full)) { pick = ['needs', 'run', 'sent', 'talk', 'saved'].filter(full)[0] || on[0]; chosen = false; }
      COLS.forEach(function (d) { var c = cols[d[0]]; c.node.classList.toggle('is-on', d[0] === pick); c.tab.setAttribute('aria-pressed', String(d[0] === pick)); c.tab.hidden = c.node.hidden; });
      grid.style.setProperty('--n', on.length); tabs.style.setProperty('--n', on.length); grid.dataset.n = on.length;
    }
    function redraw() { if (last) draw(last[0], last[1]); }
    function draw(items, o) {
      last = [items, o]; var move = drawn && !calm.matches && host.getClientRects().length > 0, was = {}, f = document.activeElement, held = host.contains(f) && f.closest('.bc') && f.dataset.key, from = held && f.closest('.bc'), fromCol = held && f.closest('.bd__c'), at = held ? [].indexOf.call(from.parentNode.children, from) : -1;
      if (move) Object.keys(cards).forEach(function (id) { var r = cards[id].li.isConnected && cards[id].li.getClientRects()[0]; if (r) was[id] = [r.left, r.top, cards[id].col]; });
      var by = {}, live = {}; COLS.forEach(function (d) { by[d[0]] = []; }); items.forEach(function (z) { by[z.col].push(z); live[z.id] = 1; });
      var shown = COLS.map(function (d) { return d[0]; }).filter(function (k) { return by[k].length; }); if (!o.all) ['sent', 'needs'].forEach(function (k) { if (shown.length < 2 && shown.indexOf(k) < 0) shown.push(k); });
      COLS.forEach(function (d) {
        var k = d[0], c = cols[k], list = by[k], few_ = phone.matches ? 2 : 3, deep = !o.all && k !== 'needs' && list.length > few_ + 1, open_ = deep && !!more[k], few = deep && !open_ ? list.slice(0, few_) : list; c.size = list.length; c.node.hidden = shown.indexOf(k) < 0; put(c.n, String(list.length)); put(c.tn, String(list.length)); if (k === 'talk') put(c.name, o.talk || d[1]);
        few.forEach(function (z, i) { var x = cards[z.id] = cards[z.id] || card(z.id); x.set(z); if (c.list.children[i] !== x.li) c.list.insertBefore(x.li, c.list.children[i] || null); }); while (c.list.children.length > few.length) c.list.lastElementChild.remove();
        c.none.hidden = !!list.length || !d[2]; if (!deep) more[k] = false; c.node.classList.toggle('is-open', open_); c.more.hidden = !deep; c.more.classList.toggle('is-less', open_); put(c.said, open_ ? 'Stack them again' : list.length - few_ + ' more'); c.more.setAttribute('aria-expanded', String(open_)); c.more.setAttribute('aria-label', (open_ ? 'Stack them again' : list.length - few_ + ' more') + ': ' + c.name.textContent);
        var under = deep && !open_ ? list.slice(few_, few_ + 3) : [], sign = under.map(function (z) { return z.company || z.title; }).join('|'); if (c.sign !== sign) { c.sign = sign; c.fan.replaceChildren.apply(c.fan, under.map(function (z) { var t = el('i', 'bc__logo'); tile(t, z.company || z.title); return t; })); } c.fan.hidden = !under.length;
        var foot = o.foot && o.foot[k] || null; if (c.foot.firstChild !== foot) { if (foot) c.foot.replaceChildren(foot); else c.foot.replaceChildren(); } c.foot.hidden = !foot;
      });
      Object.keys(cards).forEach(function (id) { if (!live[id]) { cards[id].li.remove(); delete cards[id]; } }); place(); drawn = true;
      if (held && (document.activeElement !== f || !f.isConnected || !f.getClientRects().length)) near(held, fromCol, at);
      if (move) Object.keys(cards).forEach(function (id) {      // from where it stood to where it stands now
        var li = cards[id].li, r = li.isConnected && li.getClientRects()[0]; if (!r || !li.animate) return; var p = was[id]; if (!p) return void li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
        var x = p[0] - r.left, y = p[1] - r.top; if (Math.abs(x) + Math.abs(y) < 2) return; if (p[2] !== cards[id].col) { li.style.zIndex = 2; setTimeout(function () { li.style.zIndex = ''; }, 340); } li.animate([{ transform: 'translate(' + x + 'px,' + y + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
      });
    }
    function near(key, col, at) {      // the card they were on, wherever it went; is it gone, then the next one there, then the name of the column
      var id = key.replace(/^(open|do)-/, ''), c = cards[id], b = c && c.li.isConnected && ((key[0] === 'd' && c.act) || c.name), l = !b && col && col.querySelectorAll('.bc__t'); if (l && l.length) b = l[Math.min(Math.max(at, 0), l.length - 1)];
      if (!b || !b.getClientRects().length) b = COLS.map(function (d) { return cols[d[0]]; }).filter(function (z) { return z.h.getClientRects().length; }).map(function (z) { return phone.matches ? z.tab : z.h; })[0]; if (phone.matches && (!b || !b.getClientRects().length)) b = cols[pick].tab; if (b) b.focus({ preventScroll: true });
    }
    if (phone.addEventListener) phone.addEventListener('change', redraw);
    return { draw: draw, focus: function (id) { near('open-' + id, null, 0); }, on: function (id) { return !!cards[id]; }, rest: function () { return !Object.keys(more).some(function (k) { return more[k]; }); }, reset: function () { more = {}; } };
  }
  root.ATSAppsBoard = { mount: mount, tile: tile };
})(window);
