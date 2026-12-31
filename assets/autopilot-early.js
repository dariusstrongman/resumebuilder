/* assets/autopilot-early.js (12-30): before the first paint, only for a member who had Autopilot at the last visit (localStorage atsAutopilot = <member>|<state>).
 * It puts the tab in its place and, on #autopilot, the empty shape of the page: no state, no number. Then nothing moves when our server has answered.
 * assets/autopilot-page.js takes both over (claim). When the server says Autopilot is not open here, everything is taken away again (off). */
(function (root) {
  'use strict';
  var html = document.documentElement, list = document.getElementById('accountTabs'), after = document.getElementById('tabJobs'), tab = null, taken = false, bad = false, slow = 0;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  if (list && !list.querySelector('[data-tab-name=auto],[data-tab-name=autopilot]')) {
    tab = el('a', 'acc-tab', 'Autopilot'); tab.id = 'tabAutopilot'; tab.href = '#autopilot'; tab.dataset.tabName = 'autopilot'; tab.dataset.early = ''; tab.tabIndex = -1;
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.setAttribute('aria-controls', 'autopilotHost'); if (after) after.after(tab); else list.append(tab);
  }
  var host = el('section', 'view view--check au'); host.id = 'autopilotHost'; host.hidden = true; host.setAttribute('aria-label', 'Autopilot'); document.getElementById('applyHost').after(host);
  function shape() {
    var home = !/^#autopilot\/do\//.test(location.hash), box = el('div', home || bad ? 'au-home' : 'ck'), top = el('header', 'page-h g-head au-top'), w = el('div'), card = el('section', 'au-live g-card is-wait'), sub = el('p', 'au-sub', bad ? 'Our server did not answer.' : 'One moment'), t = 0, b;
    try { t = (localStorage.getItem('atsAutopilotTall') || '').split('|'); t = t[0] === (localStorage.getItem('atsAutopilot') || '').split('|')[0] && +t[1] === innerWidth ? +t[2] : 0; } catch (e) {}      // how high the first card stood here at the last visit (assets/autopilot-page.js, tall)
    w.append(el('h1', '', bad ? 'This did not load' : 'Autopilot'), el('p', '', '\u00A0')); top.append(w); card.append(sub); if (t && !bad) card.style.minHeight = t + 'px';
    if (bad) { b = el('button', 'g-btn g-btn--main', 'Try again'); b.type = 'button'; b.onclick = function () { location.reload(); }; card.append(b); }
    if (home || bad) { box.append(top, card); if (!bad) box.append(el('section', 'au-c-ans g-card is-wait')); } else box.append(el('div', 'ck__card'));
    host.replaceChildren(box); clearTimeout(slow); if (!bad) slow = setTimeout(function () { sub.textContent = 'This takes longer than usual. We are still trying.'; }, 6000);
  }
  function route() {
    if (taken) return; var on = /^#autopilot(\/|$)/.test(location.hash); host.hidden = !on; if (on) { html.setAttribute('data-view', 'autopilot'); shape(); } else if (html.getAttribute('data-view') === 'autopilot') html.removeAttribute('data-view');
    if (tab) [].forEach.call(list.querySelectorAll('[role=tab]'), function (t) { var me = on ? t === tab : t.dataset.tabName === html.getAttribute('data-tab'); t.setAttribute('aria-selected', me); t.tabIndex = me ? 0 : -1; });
    if (tab && on && list.scrollWidth > list.clientWidth) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }
  function done() { taken = true; clearTimeout(slow); root.removeEventListener('hashchange', route); }
  root.addEventListener('hashchange', route); route();
  root.ATSAutopilotEarly = {
    claim: done,
    failed: function () { if (!taken) { bad = true; route(); } },      // no answer is not a no: the tab stays, and says so
    off: function () { if (taken) return; if (/^#autopilot/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); host.hidden = true; if (tab) tab.remove(); var had = tab; tab = null; html.getAttribute('data-view') === 'autopilot' && html.removeAttribute('data-view'); done(); host.remove(); try { localStorage.removeItem('atsAutopilot'); } catch (e) {} if (root.ATSDashTabs) root.ATSDashTabs.again(); if (had) [].forEach.call(list ? list.querySelectorAll('[role=tab]') : [], function (t) { var me = t.dataset.tabName === html.getAttribute('data-tab'); t.setAttribute('aria-selected', me); t.tabIndex = me ? 0 : -1; }); }
  };
})(window);
