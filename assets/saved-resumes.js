/* assets/saved-resumes.js (12-17): the ONE saved-resumes list, shared by the account page and the editor picker.
 *
 * Why: the account list used to hold its own copy of the first 5 rows (never refilled after a delete, so deleting what you
 * could see showed "No saved resumes yet" while more existed), deleted one resume at a time, and "Browse all" opened an old
 * one-at-a-time viewer instead of the list. Now there is one data source (the server's own rows for the signed-in member),
 * one row component, and every delete goes through remove() below.
 *
 * Server side: the `resumes` table has the row-level rule "auth.uid() = user_id" for every command, checked by the database
 * against the member's sign-in token. remove() also filters on the member's own id, and restore() (Undo) puts back only rows
 * that were read back under that same rule, so neither can touch anyone else's resume.
 */
(function (global) {
  'use strict';
  var META = 'id, title, target_role, target_company, created_at';
  var MAX_ROWS = 500, CHUNK = 40, PREVIEW = 5, UNDO_MS = 10000;

  function titleOf(r) {
    return r.title || [r.target_role, r.target_company].filter(Boolean).join(' at ') || 'Untitled resume';
  }
  /* What a row is called on screen (12-30). The job title and company when the data holds them; a name the person typed always wins.
     builderNames: { resume id: the person's own name } for Builder resumes, whose saved title is that name and says nothing about the job. */
  function nameOf(r, builderNames) {
    var job = [r.target_role, r.target_company].filter(Boolean).join(' at '), title = (r.title || '').trim();
    var built = builderNames && Object.prototype.hasOwnProperty.call(builderNames, r.id), said = title.toLowerCase();
    var plain = !title || /^(my |untitled |tailored |saved )*(resume|cv)$/i.test(title) || (built && said === String(builderNames[r.id] || '').trim().toLowerCase());
    if (plain && job) return { main: job, sub: built ? 'Made in the Builder' : '', renamed: false };
    if (!title) return { main: 'Untitled resume', sub: '', renamed: false };
    var rest = [r.target_role, r.target_company].filter(function (x) { return x && said.indexOf(String(x).trim().toLowerCase()) < 0; }).join(' at ');
    return { main: title, sub: [rest, built ? 'Made in the Builder' : ''].filter(Boolean).join(' \u00b7 '), renamed: !!rest };
  }
  function chunks(a, n) { var out = []; for (var i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

  /* One query for the member's saved resumes (no text columns, so it stays small): rows newest first + the true count. */
  function fetchList(sb, userId) {
    return sb.from('resumes').select(META, { count: 'exact' }).eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(MAX_ROWS);
  }

  function createStore(sb, user, first) {
    var s = { rows: [], total: 0, loaded: false }, subs = [];
    function emit() { subs.forEach(function (f) { try { f(s); } catch (e) {} }); }
    function take(r) {
      if (!r || r.error) return false;
      s.rows = r.data || [];
      s.total = r.count != null ? r.count : s.rows.length;
      s.loaded = true;
      return true;
    }
    s.onChange = function (f) { subs.push(f); };
    s.find = function (id) { for (var i = 0; i < s.rows.length; i++) if (s.rows[i].id === id) return s.rows[i]; return null; };
    s.refresh = async function () {
      var r = await fetchList(sb, user.id);
      if (!take(r)) throw (r && r.error) || new Error('list failed');
      emit();
      return s;
    };
    s.setTitle = function (id, title) { var r = s.find(id); if (r) r.title = title; };
    /* Delete by id. Reads the full rows first (kept in memory for Undo), deletes with the member's own id as a second
       filter, and returns what the server says it deleted. The list shown is then the server's list: rows are dropped
       at once from the answer, and a fresh read follows to refill and recount. */
    s.remove = async function (ids) {
      ids = ids.filter(function (x, i) { return x && ids.indexOf(x) === i; });
      var backup = [], links = [], deleted = [], error = null, stale = false, i, c;
      var parts = chunks(ids, CHUNK);
      for (i = 0; i < parts.length; i++) {
        c = await sb.from('resumes').select('*').in('id', parts[i]).eq('user_id', user.id);
        if (c.error) return { error: c.error, deleted: [], backup: [], links: [] };
        backup = backup.concat(c.data || []);
      }
      // Deleting a resume unlinks its tracked applications (applications.resume_id is ON DELETE SET NULL): read the links first so Undo can reconnect them.
      try {
        for (i = 0; i < parts.length; i++) {
          c = await sb.from('applications').select('id, resume_id').in('resume_id', parts[i]).eq('user_id', user.id);
          if (c && !c.error) links = links.concat(c.data || []);
        }
      } catch (e) {}
      for (i = 0; i < parts.length; i++) {
        c = await sb.from('resumes').delete().in('id', parts[i]).eq('user_id', user.id).select('id');
        if (c.error) { error = c.error; break; }
        deleted = deleted.concat((c.data || []).map(function (x) { return x.id; }));
      }
      if (deleted.length) {
        s.rows = s.rows.filter(function (r) { return deleted.indexOf(r.id) < 0; });
        s.total = Math.max(0, s.total - deleted.length);
        emit();
        try { await s.refresh(); } catch (e) { stale = true; }
      }
      return { error: error, stale: stale, deleted: deleted,
        backup: backup.filter(function (r) { return deleted.indexOf(r.id) >= 0; }),
        links: links.filter(function (l) { return deleted.indexOf(l.resume_id) >= 0; }) };
    };
    /* Undo: put the rows back exactly as they were (same ids, same dates) and reconnect their applications.
       Returns the part that did NOT go back (so the Undo button can stay) and whether the reload after it failed. */
    s.restore = async function (backup, links) {
      var parts = chunks(backup, CHUNK), error = null, left = [], stale = false, i, c;
      for (i = 0; i < parts.length; i++) {
        c = await sb.from('resumes').insert(parts[i]);
        if (c.error) { error = c.error; left = backup.slice(i * CHUNK); break; }
      }
      var back = {};
      backup.forEach(function (r) { back[r.id] = true; });
      left.forEach(function (r) { delete back[r.id]; });
      try {
        for (i = 0; i < (links || []).length; i++) {
          if (back[links[i].resume_id]) await sb.from('applications').update({ resume_id: links[i].resume_id }).eq('id', links[i].id).eq('user_id', user.id);
        }
      } catch (e) {}
      try { await s.refresh(); } catch (e) { stale = true; }
      return { error: error, left: left, stale: stale };
    };
    if (first) { take(first); }
    return s;
  }

  /* esc() on the page only escapes & < >; a value inside a quoted attribute must also lose its quotes. */
  function attrOf(esc, v) { return esc(v).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

  function rowHtml(r, esc, fmtDate, checked, o, twin) {
    var name = o.nameOf ? o.nameOf(r) : { main: titleOf(r), sub: '' }, title = name.main, date = r.created_at && fmtDate ? fmtDate(r.created_at) + (twin ? ', ' + new Date(r.created_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '') : '', A = function (v) { return attrOf(esc, v); };
    return '<div class="resume-row' + (checked ? ' resume-row--picked' : '') + '" data-resume-id="' + A(r.id) + '">'
      + '<label class="resume-row__check" title="Select"><input type="checkbox" data-action="select" aria-label="Select ' + A(title) + '"' + (checked ? ' checked' : '') + '></label>'
      + '<button type="button" class="resume-row__open" data-action="open">'
      +   '<span class="resume-row__icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/></svg></span>'
      +   '<span class="resume-row__title">' + esc(title) + '</span>'
      +   '<span class="resume-row__date">' + (name.sub ? '<span class="resume-row__sub">' + esc(name.sub) + '</span>' : '') + date + (o.tagOf ? o.tagOf(r) : '') + '</span>'
      +   '<span class="resume-row__perf" data-perf-for="' + A(r.id) + '" hidden></span>'
      + '</button>'
      + '<div class="resume-row__actions">'
      +   '<button type="button" class="resume-row__btn resume-row__btn--dl" data-action="download"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/></svg>Download</button>'
      +   (o.rowExtra ? o.rowExtra(r) : '')
      +   '<a class="resume-row__btn resume-row__btn--main" data-action="edit" href="/dashboard/edit/?id=' + encodeURIComponent(r.id) + '">Edit</a>'
      +   '<span class="row-menu">'
      +     '<button type="button" class="resume-row__btn resume-row__btn--more" data-action="more" aria-haspopup="true" aria-expanded="false" aria-label="More actions">'
      +       '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></button>'
      +     '<span class="row-menu__list" role="menu" hidden>'
      +       '<button type="button" role="menuitem" class="row-menu__item" data-action="rename">Rename</button>'
      +       '<button type="button" role="menuitem" class="row-menu__item row-menu__item--danger" data-action="delete">Delete</button>'
      +     '</span>'
      +   '</span>'
      + '</div>'
      + '</div>';
  }

  /* The list on screen: rows, "N saved" pill, Browse all / Show fewer, select + delete bar, Undo.
     o = { store, listEl, pillEl, retentionEl, moreBtn, esc, fmtDate, emptyHtml, onRender } */
  function mount(o) {
    var store = o.store, picked = {}, expanded = false, confirming = false, undo = null, undoTimer = null, busy = false, note = '';
    var bar = document.createElement('div');
    bar.className = 'resume-bulk'; bar.id = 'resumeBulk'; bar.hidden = true;
    o.listEl.parentNode.insertBefore(bar, o.listEl);
    var status = document.createElement('div');
    status.className = 'resume-undo'; status.id = 'resumeUndo'; status.setAttribute('role', 'status'); status.hidden = true;
    o.listEl.parentNode.insertBefore(status, o.listEl);

    function pickedIds() { return store.rows.map(function (r) { return r.id; }).filter(function (id) { return picked[id]; }); }
    function plural(n) { return n + ' resume' + (n === 1 ? '' : 's'); }

    function render() {
      if (!store.loaded) return;   // the first read has not answered: leave the page as it is, never draw a blank list
      var shown = expanded ? store.rows : store.rows.slice(0, PREVIEW);
      var ids = pickedIds();
      Object.keys(picked).forEach(function (id) { if (!store.find(id)) delete picked[id]; });
      o.pillEl.textContent = store.total + ' saved';
      // The empty state comes from the server's own count, never from how many rows happen to be drawn.
      if (store.total === 0 && store.loaded) {
        o.listEl.innerHTML = o.emptyHtml;
        o.retentionEl.hidden = true;
      } else {
        // two resumes with the same name and day also show the time, so they can be told apart
        var seen = {}, keyOf = function (r) { var n = o.nameOf ? o.nameOf(r) : { main: titleOf(r), sub: '' }; return [n.main, n.sub, o.fmtDate(r.created_at)].join('\n'); };
        shown.forEach(function (r) { var k = keyOf(r); seen[k] = (seen[k] || 0) + 1; });
        o.listEl.innerHTML = shown.map(function (r) { return rowHtml(r, o.esc, o.fmtDate, !!picked[r.id], o, seen[keyOf(r)] > 1); }).join('');
        o.retentionEl.hidden = false;
      }
      // Browse all / Show fewer: the same list, longer, never another screen.
      if (store.total > PREVIEW) {
        o.moreBtn.hidden = false;
        o.moreBtn.textContent = expanded ? 'Show fewer' : 'Browse all ' + store.total + ' resumes';
      } else { o.moreBtn.hidden = true; expanded = false; }
      renderBar(ids);
      if (o.onRender) o.onRender(store);
    }

    function renderBar(ids) {
      if (store.total < 1) { bar.hidden = true; bar.innerHTML = ''; return; }
      bar.hidden = false;
      var all = store.rows.length > 0 && ids.length === store.rows.length;
      if (confirming && ids.length) {
        bar.innerHTML = '<span class="resume-bulk__ask" id="resumeBulkAsk">Delete ' + (all ? 'all ' : '') + plural(ids.length) + '? You can undo for 10 seconds.</span>'
          + '<span class="resume-bulk__btns"><button type="button" class="resume-row__btn" id="resumeBulkCancel">Cancel</button>'
          + '<button type="button" class="resume-row__btn resume-row__btn--danger resume-row__btn--solid" id="resumeBulkConfirmYes"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Deleting…' : 'Yes, delete ' + (all ? 'all ' : '') + ids.length) + '</button></span>';
        return;
      }
      bar.innerHTML = '<label class="resume-bulk__all"><input type="checkbox" id="resumeSelectAll"' + (all ? ' checked' : '') + '> <span>Select all ' + store.rows.length + (store.total > store.rows.length ? ' (of ' + store.total + ')' : '') + '</span></label>'
        + (ids.length ? '<span class="resume-bulk__btns"><button type="button" class="resume-row__btn" id="resumeBulkClear">Clear</button>'
          + '<button type="button" class="resume-row__btn resume-row__btn--danger resume-row__btn--solid" id="resumeBulkDelete">Delete ' + (all ? 'all ' : '') + ids.length + (all ? '' : ' selected') + '</button></span>'
          : '<span class="resume-bulk__hint">Tick the boxes to delete several at once.</span>');
    }

    function renderStatus() {
      if (undo) {
        status.hidden = false;
        status.className = 'resume-undo';
        status.innerHTML = '<span>' + o.esc(undo.text) + '</span><button type="button" class="resume-undo__btn" id="resumeUndoBtn">Undo</button>';
      } else if (note) {
        status.hidden = false;
        status.className = 'resume-undo resume-undo--err';
        status.innerHTML = '<span>' + o.esc(note) + '</span>';
      } else { status.hidden = true; status.innerHTML = ''; }
    }
    function setNote(t) { note = t || ''; renderStatus(); }
    function clearUndo() { if (undoTimer) clearTimeout(undoTimer); undoTimer = null; undo = null; renderStatus(); }

    async function deleteIds(ids) {
      if (!ids.length || busy) return;
      busy = true; setNote(''); renderBar(pickedIds());
      var r = await store.remove(ids);
      busy = false; confirming = false;
      r.deleted.forEach(function (id) { delete picked[id]; });
      render();
      if (r.deleted.length) {
        clearUndo();
        undo = { backup: r.backup, links: r.links, text: plural(r.deleted.length) + ' deleted.' };
        renderStatus();
        undoTimer = setTimeout(clearUndo, UNDO_MS);
      }
      if (r.stale && !r.error) setNote('List may be out of date. Reload the page.');
      if (r.error) setNote(r.deleted.length ? 'Only ' + r.deleted.length + ' of ' + ids.length + ' were deleted. Try the rest again.' : 'Could not delete. Check your connection and try again.');
      return r;
    }

    async function doUndo() {
      if (!undo) return;
      var u = undo; clearUndo(); busy = true;
      var r = await store.restore(u.backup, u.links);
      busy = false; render();
      if (r.error && r.left.length) {   // part did not go back: keep the Undo button for the rest
        undo = { backup: r.left, links: u.links, text: 'Could not bring back ' + plural(r.left.length) + '.' };
        renderStatus();
        return;
      }
      setNote(r.stale ? 'List may be out of date. Reload the page.' : '');
    }

    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'resumeBulkDelete') { confirming = true; renderBar(pickedIds()); var y = document.getElementById('resumeBulkCancel'); if (y) y.focus(); }
      else if (b.id === 'resumeBulkCancel') { confirming = false; renderBar(pickedIds()); }
      else if (b.id === 'resumeBulkClear') { picked = {}; render(); }
      else if (b.id === 'resumeBulkConfirmYes') { deleteIds(pickedIds()); }
    });
    bar.addEventListener('change', function (e) {
      if (e.target.id !== 'resumeSelectAll') return;
      picked = {};
      if (e.target.checked) store.rows.forEach(function (r) { picked[r.id] = true; });
      confirming = false; render();
    });
    status.addEventListener('click', function (e) { if (e.target.id === 'resumeUndoBtn') doUndo(); });
    o.listEl.addEventListener('change', function (e) {
      var cb = e.target.closest('input[data-action="select"]'); if (!cb) return;
      var row = cb.closest('[data-resume-id]'); if (!row) return;
      if (cb.checked) picked[row.dataset.resumeId] = true; else delete picked[row.dataset.resumeId];
      confirming = false;
      row.classList.toggle('resume-row--picked', cb.checked);
      renderBar(pickedIds());
    });
    o.moreBtn.addEventListener('click', function () { expanded = !expanded; render(); });
    store.onChange(function () { if (!busy) render(); });

    /* The row's own Delete (three-dot menu): same inline confirm in the row, same remove(), same Undo. */
    function askRow(row, id) {
      if (row.dataset.confirming === '1') return;
      row.dataset.confirming = '1';
      var actions = row.querySelector('.resume-row__actions'), orig = actions.innerHTML;
      actions.innerHTML = '<span class="resume-row__confirm">Delete?</span>'
        + '<button type="button" class="resume-row__btn" data-action="row-delete-cancel">Cancel</button>'
        + '<button type="button" class="resume-row__btn resume-row__btn--danger" data-action="row-delete-yes">Yes, delete</button>';
      actions.addEventListener('click', function handler(e) {
        var b = e.target.closest('[data-action]'); if (!b) return;
        e.stopPropagation();
        actions.removeEventListener('click', handler);
        if (b.dataset.action === 'row-delete-cancel') { row.dataset.confirming = ''; actions.innerHTML = orig; }
        else if (b.dataset.action === 'row-delete-yes') { b.disabled = true; b.textContent = 'Deleting…'; deleteIds([id]); }
      });
    }

    render();
    return { render: render, deleteIds: deleteIds, askRow: askRow, undoOpen: function () { return !!undo; }, expanded: function () { return expanded; } };
  }

  global.ATSSavedResumes = { fetchList: fetchList, createStore: createStore, mount: mount, titleOf: titleOf, nameOf: nameOf, PREVIEW: PREVIEW };
})(window);
