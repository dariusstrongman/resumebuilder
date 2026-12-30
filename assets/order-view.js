/* order-view.js (12-30): "See what changed" on the private order page. Every changed line, the person's words beside the new ones, with the words
   that differ marked. Undo puts their own line back, Keep takes ours again, and one press puts all of it into the PDF, the Word file, this page
   and the saved copy. Until that press the page says, beside the lines and beside the downloads, that the files don't have it yet.
   The list comes from the server; nothing but the names of the undone lines goes back. Words are marked by jsdiff (assets/vendor/jsdiff-8.0.4). */
(function (root) {
  var ASK = 'https://n8n.stromation.com/webhook/atshack-order-changes', LIMIT = 58000;
  var $ = function (id) { return document.getElementById(id); };
  var bar, view, stage, hooks, data = null, undone = [], saved = [], busy = false, turn = 0, open = false, loading = null;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function button(cls, text, run) { var b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }
  function waiting() { return data ? data.changes.filter(function (c) { return (undone.indexOf(c.id) >= 0) !== (saved.indexOf(c.id) >= 0); }).length : 0; }

  function ask(body) {
    var stop = new AbortController(), over = setTimeout(function () { stop.abort(); }, LIMIT);
    body.token = hooks.token();
    return fetch(ASK, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', signal: stop.signal })
      .then(function (r) { return r.json(); }).then(function (a) { return a && a.ok === true ? a : { code: String((a && a.error_code) || 'unavailable') }; })
      .catch(function () { return { code: 'unavailable' }; }).then(function (a) { clearTimeout(over); return a; });
  }

  // ---- the words that differ. Without jsdiff the two lines simply stand side by side.
  // The line itself is written letter for letter as it is; jsdiff only says which of its words to mark (capitals and end marks don't count).
  function bits(text) { var out = [], find = /\S+/g, m; while ((m = find.exec(text))) { var w = m[0].toLowerCase().replace(/^[("'“‘]+|[)"'”’.,;:]+$/g, ''); out.push({ at: m.index, end: m.index + m[0].length, key: w || m[0], mark: false }); } return out; }
  function marked(host, before, after, side) {
    var mine = side === 'was' ? before : after, a = bits(before), b = bits(after), here = side === 'was' ? a : b, parts = null;
    try { parts = root.Diff && before && after ? root.Diff.diffArrays(a.map(function (x) { return x.key; }), b.map(function (x) { return x.key; })) : null; } catch (_) {}
    if (!parts) { host.textContent = mine; return; }
    var i = 0, j = 0, same = 0;
    parts.forEach(function (p) {
      p.value.forEach(function (w) { if (p.removed) a[i++].mark = true; else if (p.added) b[j++].mark = true; else { same += w.length; i++; j++; } });
    });
    if (same < Math.max(before.length, after.length) * 0.25) { host.textContent = mine; return; }   // written anew: marking every word helps nobody
    var from = 0;
    here.forEach(function (x, n) {
      if (!x.mark || !/[a-z0-9\u00c0-\uffff%$+#]/i.test(x.key) || (n && here[n - 1].mark && here[n - 1].on)) return;
      var last = n; while (here[last + 1] && here[last + 1].mark) here[++last].on = true; x.on = true;
      var end = here[last].end; while (/[.,;:]/.test(mine.charAt(end - 1))) end--;
      var m = el(side === 'was' ? 'del' : 'ins'); m.textContent = mine.slice(x.at, end); host.append(mine.slice(from, x.at), m); from = end;
    });
    host.append(mine.slice(from));
  }
  function lines(host, list, other, side) {
    if (list.length < 2) { var p = el('p', ''); if (host.dataset.plain) p.textContent = list[0] || ''; else marked(p, side === 'was' ? list[0] || '' : other, side === 'was' ? other : list[0] || '', side); host.append(p); return; }
    var ul = el('ul'); list.forEach(function (t) { var li = el('li'); if (host.dataset.plain) li.textContent = t; else marked(li, side === 'was' ? t : other, side === 'was' ? other : t, side); ul.append(li); }); host.append(ul);
  }

  function card(c, n) {
    var box = el('li', 'chg'), back = undone.indexOf(c.id) >= 0, name = 'chg' + n, was = el('div', 'chg__was'), now = el('div', 'chg__now'), top = el('div', 'chg__top'), where = el('h3', '', c.where), state = el('span', 'chg__state');
    box.dataset.id = c.id; where.id = name;
    if (c.where === 'Skills') was.dataset.plain = now.dataset.plain = '1';
    was.append(el('h4', '', 'Your words')); now.append(el('h4', '', 'New words'));
    if (c.kind === 'added') was.append(el('p', 'chg__none', c.where === 'Summary' ? 'You had no summary. This one was written from your resume.' : c.where === 'Skills' ? 'You had no skills list. This one was gathered from your resume.' : 'This line was put together from the rest of your resume.')); else lines(was, c.before, c.after.join(' '), 'was');
    if (c.kind === 'left_out') now.append(el('p', 'chg__none', 'This line is not in the new resume.')); else lines(now, c.after, c.before.join(' '), 'now');
    var act = button('chg__btn', '', function () {
      if (busy) return; var i = undone.indexOf(c.id); if (i >= 0) undone.splice(i, 1); else undone.push(c.id);
      paint(); tell();
    });
    if (c.words && c.words.length) { var from = el('p', 'chg__job'); from.append(el('b', '', 'From the job: '), c.words.join(', ')); now.append(from); }
    act.setAttribute('aria-describedby', name); top.append(where, state, act); box.append(top, el('div', 'chg__pair')); box.lastChild.append(was, now);
    function paint() {
      back = undone.indexOf(c.id) >= 0; var late = back !== (saved.indexOf(c.id) >= 0);
      box.classList.toggle('is-back', back); box.classList.toggle('is-late', late);
      act.textContent = c.kind === 'left_out' ? (back ? 'Leave it out' : 'Put it back') : back ? 'Keep the new words' : c.kind === 'added' ? 'Remove it' : 'Undo';
      state.textContent = late ? 'Not in your files yet' : back ? (c.kind === 'added' ? 'Removed' : 'Your words are in your files') : '';
      state.hidden = !state.textContent;
    }
    box.__paint = paint; paint(); return box;
  }

  // ---- what is not in the files yet: said in the bar under the lines and beside the download buttons
  function tell() {
    var n = waiting(), note = $('orderLate');
    note.hidden = !n; note.querySelector('span').textContent = n ? 'These files don’t have your ' + many(n, 'change', 'changes') + ' yet.' : '';
    bar.hidden = !n && !bar.dataset.said; bar.classList.toggle('is-busy', busy);
    if (n && !busy) { delete bar.dataset.said; bar.dataset.tone = ''; bar.querySelector('p').textContent = many(n, 'line is', 'lines are') + ' changed here, but not in your PDF and Word files yet.'; }
    bar.querySelector('.chgbar__go').hidden = !n; bar.querySelector('.chgbar__go').disabled = busy; bar.querySelector('.chgbar__drop').hidden = !n || busy;
    bar.querySelector('.chgbar__go').textContent = busy ? 'Updating your files…' : 'Update my files'; note.querySelector('button').disabled = busy;
    note.querySelector('button').textContent = busy ? 'Updating…' : 'Update my files';
    $('orderTabChanges').querySelector('b').textContent = data ? String(data.changes.length) : '';
    view.querySelectorAll('.chg').forEach(function (c) { c.__paint(); c.querySelector('.chg__btn').disabled = busy; });
  }
  function said(words, tone) { bar.dataset.said = '1'; bar.dataset.tone = tone || ''; bar.hidden = false; bar.querySelector('p').textContent = words; }
  addEventListener('beforeunload', function (e) { if (waiting() && !busy) { e.preventDefault(); e.returnValue = ''; } });

  function update() {
    if (busy || !waiting()) return; busy = true; var mine = turn, wanted = undone.slice(); tell();
    said('Putting your lines into the PDF and the Word file. This takes a few seconds.');
    ask({ mode: 'order_update', undone: wanted }).then(function (a) {
      if (mine !== turn) return; busy = false;
      if (a.ok) {
        saved = a.undone.slice(); undone = a.undone.slice(); hooks.updated(a); tell();
        said(a.saved_copy === false ? 'Your files are updated. The copy in your account could not be changed, write to contact@atshack.com and we’ll do it.' : 'Your files are updated. ' + (a.saved_copy ? 'So is the copy in your account. ' : '') + 'The files attached to your email stay as they were.', 'done');
        return;
      }
      tell();
      if (a.code === 'changed') { data = null; load(true); said('These lines were updated in another window, so we loaded them again.', 'warn'); return; }
      said(a.code === 'wont_fit' ? 'With these lines it no longer fits your page limit, so nothing was changed. Keep the new words on one or two of them and try again.'
        : a.code === 'expired' || a.code === 'not_found' ? 'This link has expired, so the files can’t be changed any more. Write to contact@atshack.com.'
        : a.code === 'rate_limited' ? 'That was a lot of updates. Your earlier files still work. Try again in a little while.'
        : 'We couldn’t update your files. The earlier ones still work and your choices are still here. Try again in a minute.', 'warn');
    });
  }

  // ---- open and close
  function draw() {
    // the server puts the biggest first; one-word fixes stand in one closed line at the end, each still with its Undo
    var list = el('ul', 'chgs'), few = el('ul', 'chgs'), fold = el('details', 'chg-small'), tiny = 0;
    data.changes.forEach(function (c, n) { if (c.small) tiny++; (c.small ? few : list).append(card(c, n)); });
    fold.append(el('summary', '', many(tiny, 'small wording fix', 'small wording fixes')), few);
    if (tiny && few.querySelector('.is-back')) fold.open = true;      // a line put back earlier is never hidden
    var head = el('h2', 'chg__told', data.told || many(data.changes.length, 'change', 'changes') + '.'); view.replaceChildren(head, el('p', 'chg__intro', 'Your words stand beside the new ones. Undo puts yours back.'), list); if (tiny) view.append(fold); if (!list.childElementCount) list.remove(); tell();
  }
  function load(again) {
    var mine = turn;
    if (!again) view.replaceChildren(el('p', 'chg__intro', 'Comparing your resume with the new one…'), el('div', 'chg__ghosts'));
    if (!root.Diff && !loading) loading = new Promise(function (go) { var s = document.createElement('script'); s.src = '/assets/vendor/jsdiff-8.0.4/diff.min.js'; s.onload = s.onerror = go; document.head.append(s); });
    Promise.all([ask({ mode: 'order_changes' }), loading]).then(function (r) {
      if (mine !== turn) return; var a = r[0];
      if (a.ok && Array.isArray(a.changes)) { data = a; saved = (a.undone || []).slice(); undone = saved.slice(); return draw(); }
      var none = a.code === 'no_changes', p = el('p', 'chg__intro', none ? 'There is no line by line list for this resume. Your files are complete.' : a.code === 'expired' || a.code === 'not_found' ? 'This link has expired.' : 'We couldn’t load the changes. Your files are not affected.');
      view.replaceChildren(p); if (!none && a.code === 'unavailable') p.append(' ', button('chg__again', 'Try again', function () { load(); }));
    });
  }
  function show(on, focus) {
    open = on; stage.classList.toggle('is-changes', on);
    $('orderTabResume').setAttribute('aria-selected', String(!on)); $('orderTabChanges').setAttribute('aria-selected', String(on)); $('orderTabResume').tabIndex = on ? -1 : 0; $('orderTabChanges').tabIndex = on ? 0 : -1;
    view.hidden = !on; $('orderSheets').hidden = on; bar.classList.toggle('is-away', !on);
    if (on && !data) load();
    if (focus) { var r = stage.getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * 0.6) scrollTo({ top: r.top + scrollY - 92, behavior: 'auto' }); $(on ? 'orderTabChanges' : 'orderTabResume').focus({ preventScroll: true }); }
  }
  // both stand there from the first frame, so nothing moves when the files arrive; they work once the files are here
  function ready(yes) { $('orderSee').disabled = $('orderTabChanges').disabled = !yes; }
  root.ATSOrderView = {
    // hooks: token(), updated(answer)
    start: function (h) {
      hooks = h; stage = $('orderStage'); view = $('orderChanges'); bar = $('orderBar');
      $('orderSee').onclick = function () { show(true, true); }; $('orderTabResume').onclick = function () { show(false); }; $('orderTabChanges').onclick = function () { show(true); };
      $('orderTabs').onkeydown = function (e) { if (/^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); show(!open, true); } };
      bar.querySelector('.chgbar__go').onclick = update; $('orderLate').querySelector('button').onclick = update;
      bar.querySelector('.chgbar__drop').onclick = function () { undone = saved.slice(); delete bar.dataset.said; tell(); $('orderTabChanges').focus({ preventScroll: true }); };
      ready(true);
      if (h.wanted) show(true);
    },
    clear: function () { turn++; data = null; undone = []; saved = []; busy = false; if (!stage) return; delete bar.dataset.said; bar.hidden = true; $('orderLate').hidden = true; ready(false); view.replaceChildren(); show(false); }
  };
})(window);
