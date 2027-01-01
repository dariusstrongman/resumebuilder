/* assets/from-dash.js (12-30): someone who came from the dashboard keeps the dashboard's bar.
   Asked for only when the dashboard's note is in this tab (one line in the page looks), so a visitor of the website never loads it. It stands right before the website's menu on the few pages the dashboard still sends people to (Tailor, its result page, the grader, the Builder, Help, Plans, the
   small print, the API page). The dashboard notes on leaving where the person was (account.html, 'atshack:from-dash', only in this tab, gone after sign-out).
   With that note the website's menu is replaced, before the first paint, by the dashboard's tabs and one button back to that very place.
   Without it nothing happens. */
(function () {
  'use strict';
  var from = null, here = document.currentScript;
  try {
    from = JSON.parse(sessionStorage.getItem('atshack:from-dash') || 'null');
    var s = JSON.parse(localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token') || 'null');
    if (!from || typeof from.back !== 'string' || !/^#[\w/%.~-]*$|^$/.test(from.back) || Date.now() - from.at > 6 * 3600000 || !(s && (s.access_token || s.currentSession))) from = null;
    var me = s && (s.user || s.currentSession && s.currentSession.user);
    if (from && !(me && me.id === from.user)) { from = null; sessionStorage.removeItem('atshack:from-dash'); }      // another member's note: a job's name is private
  } catch (e) { from = null; }
  if (!from || !here) return;
  var page = '/account.html', name = String(from.name || 'your dashboard').slice(0, 60), TABS = [['jobs', 'Applications'], ['resumes', 'Resumes'], ['plan', 'Plan'], ['settings', 'Settings']];
  if (from.feed) TABS.unshift(['feed', 'Jobs']);
  var css = document.createElement('style');
  css.textContent = 'html[data-from-dash] header.nav.nav2,html[data-from-dash] [data-once]{display:none!important}'
    + '.fdash{position:sticky;top:0;z-index:60;background:#fff;border-bottom:1px solid #DDE2EC;font-family:var(--f-text,Figtree,system-ui,sans-serif)}'
    + '.fdash__in{display:flex;align-items:center;gap:28px;width:min(1240px,100% - 48px);height:67px;margin:0 auto}.fdash img{display:block;width:183px;height:36px}.fdash a{text-decoration:none}'
    + '.fdash nav{display:flex;align-self:stretch;gap:4px}.fdash nav a{display:inline-flex;align-items:center;padding:0 14px;color:#4A5468;font-weight:600;font-size:16px;white-space:nowrap}.fdash nav a:hover{color:#0B1F3A}'
    + '.fdash__back{display:inline-flex;align-items:center;gap:8px;max-width:46%;min-height:44px;margin-left:auto;padding:0 16px;border:1.5px solid #C9D0DE;border-radius:10px;color:#0B1F3A;font-weight:600;font-size:15px}.fdash__back:hover{border-color:#0B1F3A}.fdash__back span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.fdash__back svg{flex:none}'
    + '.fdash a:focus-visible{outline:3px solid #4C7DF0;outline-offset:2px;border-radius:6px}'
    + '@media (max-width:1000px){.fdash__in{flex-wrap:wrap;gap:0 12px;width:calc(100% - 32px);height:103px;align-content:flex-start}.fdash__logo{display:flex;align-items:center;height:56px}.fdash img{width:138px;height:27px}.fdash__back{max-width:calc(100% - 156px);min-height:40px;padding:0 12px}.fdash nav{order:3;flex:1 0 100%;height:47px;align-self:auto;justify-content:space-between;gap:0;overflow-x:auto;scrollbar-width:none}.fdash nav a{padding:0 6px;font-size:15.5px}}@media (min-width:641px) and (max-width:1000px){.fdash nav{justify-content:flex-start;gap:20px}}';
  document.head.appendChild(css); document.documentElement.setAttribute('data-from-dash', '');
  function link(to, words, cls) { var a = document.createElement('a'); a.href = page + to; if (cls) a.className = cls; if (words) a.textContent = words; return a; }
  var bar = document.createElement('header'), box = document.createElement('div'), logo = link('', '', 'fdash__logo'), img = document.createElement('img'), nav = document.createElement('nav'), back = link(from.back, '', 'fdash__back'), words = document.createElement('span');
  bar.className = 'fdash'; box.className = 'fdash__in'; logo.href = '/'; logo.setAttribute('aria-label', 'ATSHack home'); img.src = '/assets/brand/logo-light.svg'; img.alt = 'ATSHack'; img.width = 183; img.height = 36; logo.appendChild(img);
  nav.setAttribute('aria-label', 'Your account'); TABS.forEach(function (t) { nav.appendChild(link('#' + t[0], t[1])); });
  back.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  words.textContent = 'Back to ' + name; back.appendChild(words); back.title = 'Back to ' + name;
  box.appendChild(logo); box.appendChild(nav); box.appendChild(back); bar.appendChild(box); 
  if (here.parentNode === document.head) document.write(bar.outerHTML);      // a page without a <body> tag of its own: written out, the bar opens the body
  else here.parentNode.insertBefore(bar, here.nextSibling);
  // the page's own "Go to dashboard" links lead to the same place
  document.addEventListener('DOMContentLoaded', function () { [].forEach.call(document.querySelectorAll('main a[href="/account.html"]'), function (a) { a.href = page + from.back; }); });
})();
