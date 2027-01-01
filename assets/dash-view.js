/* assets/dash-view.js (12-30): the resume editor inside the dashboard. #edit/<resume id> puts it under the dashboard's bar, in its own frame; the job or the list
   behind it stays as it was, scroll and all, and Back returns there. Unsaved words are never dropped: leaving asks, right in the bar.
     ATSDashView.mount({ host, back() -> the words after "Back to", changed(id) a resume was saved })
   The frame is /dashboard/edit/?id=...&in=dash (assets/editor/editor.js): it hides its own logo and back link there and answers ATSEditor.dirty() and .save(). */
(function (root) {
  'use strict';
  var RE = /^#edit\/([\w-]{1,80})$/, html = document.documentElement;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function button(cls, words, f) { var b = el('button', cls, words); b.type = 'button'; b.addEventListener('click', f); return b; }
  function mount(o) {
    var open = '', y = 0, came = false, sure = false, frame = null, focus = null;
    var bar = el('div', 'view__bar'), back = button('view__back', '', function () { leave(); }), words = el('span'), ask = el('div', 'view__ask'), stage = el('div', 'view__stage'), wait = el('p', 'view__wait', 'Opening the editor');
    back.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'; back.append(words);
    ask.hidden = true; ask.setAttribute('role', 'alert'); wait.setAttribute('role', 'status'); bar.append(back, ask); o.host.replaceChildren(bar, stage);
    function inside() { try { return frame && frame.contentWindow && frame.contentWindow.ATSEditor || null; } catch (e) { return null; } }
    function dirty() { var e = inside(); return !!(e && e.dirty()); }
    function show(id) {
      var first = !open; if (first) y = root.scrollY; open = id; sure = false; words.textContent = 'Back to ' + o.back(); ask.hidden = true; back.hidden = false;
      [].forEach.call(document.querySelectorAll('dialog[open]'), function (d) { d.close(); }); if (first) focus = document.activeElement;      /* after closing: the row that opened the window, not the button inside it */
      document.body.style.overflow = ''; document.body.style.paddingRight = '';
      frame = el('iframe', 'view__frame'); frame.title = 'Edit resume'; frame.addEventListener('load', function () { wait.remove(); }); frame.src = '/dashboard/edit/?id=' + encodeURIComponent(id) + '&in=dash';
      stage.replaceChildren(wait, frame); o.host.hidden = false; html.setAttribute('data-view', 'edit'); root.scrollTo(0, 0); back.focus({ preventScroll: true });
    }
    function hide() {
      open = ''; sure = false; html.removeAttribute('data-view'); o.host.hidden = true; stage.replaceChildren(); frame = null;
      root.scrollTo({ top: y, left: 0, behavior: 'instant' }); if (focus && focus.isConnected && focus !== document.body) focus.focus({ preventScroll: true }); focus = null;
    }
    // the way out: back to where the person came from, or to the resumes when the address was opened directly
    function out() { sure = true; if (came) history.back(); else location.hash = '#resumes'; }
    function leave() { if (dirty()) return question(); out(); }
    function question(go) {
      go = go || out; var put = Date.now(); ask.replaceChildren(el('strong', '', 'Not saved yet.'),
        button('job-btn job-btn--main', 'Save and go back', async function () { var b = this; b.disabled = true; b.textContent = 'Saving'; var e = inside(), good = false; try { good = e ? await e.save(put) : true; } catch (x) {} if (good) return go(); b.disabled = false; b.textContent = 'Try again'; }),
        button('job-btn', 'Leave without saving', function () { var e = inside(); if (e) e.forget(); go(); }), button('jobs-more', 'Keep editing', function () { ask.hidden = true; back.hidden = false; if (frame) frame.focus(); }));
      ask.hidden = false; back.hidden = true; ask.querySelector('button').focus();
    }
    function route(e) {
      var m = RE.exec(location.hash), id = m ? m[1] : '';
      if (id === open) return;
      if (open && !sure && dirty()) { history.pushState(null, '', '#edit/' + open); return question(function () { sure = true; history.back(); }); }      // the browser's Back, or an address typed in
      if (id) { if (e) came = true; return show(id); }
      hide(); came = false;
    }
    // a tab or another link of the dashboard, with unsaved words: asked before the address changes, so the tab, the job behind it and the way back stay as they are
    document.addEventListener('click', function (e) {
      var a = open && !e.defaultPrevented && !e.button && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.origin !== location.origin) return; var away = a.pathname !== location.pathname || a.search !== location.search; if (!away && a.hash === location.hash || !dirty()) return;      // away: the logo and the links in the foot
      e.preventDefault(); e.stopPropagation(); var to = a.hash, page = a.href; question(function () { sure = true; if (away) location.href = page; else location.hash = to; });
    }, true);
    root.addEventListener('hashchange', route);
    root.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.ats === 'resume-saved' && typeof e.data.id === 'string') o.changed(e.data.id); });
    root.addEventListener('beforeunload', function (e) { if (open && !sure && dirty()) { e.preventDefault(); e.returnValue = ''; } });
    route();
    // signing out: true when there are unsaved words, and then it asks and goes on by itself (assets/account-menu.js)
    root.ATSDashView.hold = function (go) { if (!open || !dirty()) return false; question(go); return true; };
    // the resume that is open here with unsaved words (its id), and letting go of them: for the one question of signing out
    root.ATSDashView.editing = function () { return open && dirty() ? open : ''; };
    root.ATSDashView.forget = function () { var e = inside(); if (e) e.forget(); };
    return { isOpen: function () { return !!open; } };
  }
  root.ATSDashView = { mount: mount, isView: function () { return RE.test(location.hash); } };
})(window);
