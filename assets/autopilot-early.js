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
    var home = /^#autopilot(\/about)?$/.test(location.hash), box = el('div', 'au-home'), band = el('section', 'au-band ' + (bad ? 'is-bad' : 'is-wait')), w = el('div', 'au-band__w'), sub = el('p', 'au-sub', '\u00A0'), top = el('header', 'page-h g-head'), b;
    w.append(el('p', 'au-word', bad ? 'Our server did not answer.' : 'One moment'), sub); top.append(el('h1', '', bad ? 'This did not load' : 'Autopilot'), el('p', '', '\u00A0')); band.append(el('div', 'au-band__n'), w, b = el('div', 'au-band__b'));
    if (bad) { var again = el('button', 'au-switch au-switch--off', 'Try again'); again.type = 'button'; again.onclick = function () { location.reload(); }; b.append(again); }
    if (home || bad) { box.append(top, band); if (!bad) box.append(el('div', 'au-part g-card is-wait')); } else box.append(el('div', 'au-part g-card is-wait is-step'));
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
