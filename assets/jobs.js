/* assets/jobs.js (12-30): the Jobs list on the dashboard. One row per job in the table `applications` (migrations/applications.sql).
 *
 * WHO CAN USE IT is one switch, right below. 'pro' is how it has always been; 'everyone' opens it to every signed-in person.
 *
 * Stages: Saved, Applied, Interview, Offer, Closed. The table knows six older statuses and nothing else, so:
 *   applied, interview, offer      the same stage
 *   rejected, ghosted, withdrawn   Closed, with the reason kept (Not selected, No reply, I withdrew)
 * What the table has no column for (Saved, Closed with another reason, the posting's text, "this date is an interview") is kept in a short,
 * readable block at the end of the row's own notes. Nobody sees the block on the page, and no older record is changed until its owner edits it.
 * reports/dashboard-1230/proposed.sql has the columns that would replace it.
 *
 * Every read and write names the signed-in person's own id, on top of the table's row rule. All stored text is escaped or set as text.
 */
(function (root) {
  'use strict';
  var WHO_CAN_USE_JOBS = 'pro';   // 'pro' or 'everyone'

  // ---------------------------------------------------------------- the data, no page needed (tested by scripts/test-dashboard.mjs)
  var STAGES = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']];
  var REASONS = [['', 'Not said'], ['accepted', 'I took the job'], ['rejected', 'Not selected'], ['ghosted', 'No reply'], ['withdrawn', 'I withdrew']];
  var MARK = '[Job details kept by ATSHack]', SOFT = '(Job details kept by ATSHack)';
  var DAY = 86400000;
  function labelOf(list, key) { for (var i = 0; i < list.length; i++) if (list[i][0] === key) return list[i][1]; return ''; }
  function nextStage(s) { for (var i = 0; i < STAGES.length - 1; i++) if (STAGES[i][0] === s) return STAGES[i + 1][0]; return ''; }

  function splitNotes(raw) {
    var out = { notes: raw == null ? '' : String(raw), meta: {}, posting: '' };
    var at = out.notes.indexOf(MARK + '\n');
    if (at < 0 || (at > 0 && out.notes[at - 1] !== '\n')) return out;
    var lines = out.notes.slice(at + MARK.length + 1).split('\n');
    out.notes = out.notes.slice(0, at).replace(/\n\n$/, '');
    for (var i = 0; i < lines.length; i++) {
      if (lines[i] === 'Posting:') { out.posting = lines.slice(i + 1).join('\n'); break; }
      var m = /^([A-Z][a-z]+): (.*)$/.exec(lines[i]);
      if (m) out.meta[m[1]] = m[2];
    }
    return out;
  }
  function joinNotes(notes, meta, posting) {
    var safe = function (s) { return String(s || '').split(MARK).join(SOFT); };
    var lines = Object.keys(meta).filter(function (k) { return meta[k]; }).map(function (k) { return k + ': ' + meta[k]; });
    if (posting) lines.push('Posting:', safe(posting));
    if (!lines.length) return safe(notes) || null;
    return (notes ? safe(notes) + '\n\n' : '') + MARK + '\n' + lines.join('\n');
  }
  function day(v) { var m = /^\d{4}-\d{2}-\d{2}/.exec(String(v || '')); return m ? m[0] : ''; }

  // a table row -> what the page shows
  function toJob(row) {
    var n = splitNotes(row.notes), st = row.status, stage = st, reason = '';
    if (st === 'applied' && n.meta.Stage === 'Saved') stage = 'saved';
    else if (st === 'offer' && n.meta.Stage === 'Closed') { stage = 'closed'; reason = 'accepted'; }
    else if (st === 'withdrawn' && n.meta.Stage === 'Closed') stage = 'closed';
    else if (st === 'rejected' || st === 'ghosted' || st === 'withdrawn') { stage = 'closed'; reason = st; }
    else if (!labelOf(STAGES, st)) stage = 'applied';   // a status this page does not know: shown, and never rewritten unless the person moves it
    return { id: row.id, role: row.role || '', company: row.company || '', stage: stage, reason: reason,
      applied: day(row.applied_at), was: day(n.meta.Applied), date: day(row.follow_up_at), dateIs: n.meta.Date === 'Interview' ? 'interview' : 'follow',
      link: row.source_url || '', posting: n.posting, notes: n.notes, resumeId: row.resume_id || '', created: row.created_at || row.applied_at || '' };
  }
  // the columns that must change for these edits, and only those
  function toPatch(row, changes, today) {
    var old = toJob(row), j = Object.assign({}, old, changes), n = splitNotes(row.notes), meta = Object.assign({}, n.meta), p = {};
    var moved = j.stage !== old.stage || j.reason !== old.reason;
    if (moved) {
      delete meta.Stage; delete meta.Applied;
      if (j.stage === 'saved') { p.status = 'applied'; meta.Stage = 'Saved'; if (!('was' in changes)) j.was = old.stage === 'saved' ? old.was : old.applied; }
      else if (j.stage !== 'closed') p.status = j.stage;
      else if (j.reason === 'accepted') { p.status = 'offer'; meta.Stage = 'Closed'; }
      else if (j.reason) p.status = j.reason;
      else { p.status = 'withdrawn'; meta.Stage = 'Closed'; }
      // the day it was sent: today, unless it was already known before the job went back to Saved
      if (old.stage === 'saved' && j.stage !== 'saved' && !('applied' in changes)) j.applied = old.was || today;
    }
    if (j.stage === 'saved' && j.was) meta.Applied = j.was;
    if (p.status === row.status) delete p.status;
    if (j.applied && j.applied !== old.applied) p.applied_at = j.applied;
    if (j.date !== old.date) p.follow_up_at = j.date || null;
    if (j.date && j.dateIs === 'interview') meta.Date = 'Interview'; else delete meta.Date;
    if (j.role !== old.role) p.role = j.role || null;
    if (j.company !== old.company) p.company = j.company || null;
    if (j.link !== old.link) p.source_url = j.link || null;
    if (j.resumeId !== old.resumeId) p.resume_id = j.resumeId || null;
    var same = j.notes === old.notes && j.posting === old.posting && JSON.stringify(meta) === JSON.stringify(n.meta);
    if (!same) { var t = joinNotes(j.notes, meta, j.posting); if (t !== (row.notes == null ? null : row.notes)) p.notes = t; }
    return p;
  }
  function toRow(fields, today) {
    var blank = { status: 'applied', applied_at: today, notes: null };
    return Object.assign({ company: null, role: null, follow_up_at: null, source_url: null, resume_id: null }, blank, toPatch(blank, Object.assign({ was: '' }, fields), today));
  }
  function daysTo(date, today) {
    var a = root.ATSDate.parse(date), b = root.ATSDate.parse(today);
    return a && b ? Math.round((a - b) / DAY) : null;
  }
  // what needs doing: a follow-up day that has come, an interview today or tomorrow, an interview day that has passed
  function dueOf(j, today) {
    if (!j.date || j.stage === 'closed') return null;
    var d = daysTo(j.date, today);
    if (j.dateIs === 'interview') {
      if (d > 1 || (d < 0 && j.stage === 'offer')) return null;
      return { kind: d < 0 ? 'past' : 'interview', days: d };
    }
    return d > 0 ? null : { kind: 'follow', days: d };
  }
  function dueList(jobs, today) {
    return jobs.map(function (j) { return { job: j, due: dueOf(j, today) }; }).filter(function (x) { return x.due; }).sort(function (a, b) {
      var ai = a.due.kind === 'interview' ? 0 : 1, bi = b.due.kind === 'interview' ? 0 : 1;
      return ai - bi || a.due.days - b.due.days;
    });
  }
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function matches(j, q) {
    var hay = fold([j.role, j.company, j.notes, j.link, j.posting].join('\n'));
    return fold(q).split(/\s+/).every(function (w) { return !w || hay.indexOf(w) >= 0; });
  }
  function newest(a, b) { return String(b.created).localeCompare(String(a.created)) || String(b.id).localeCompare(String(a.id)); }
  // a link a person typed: https is added when left out; anything that is not a web address is refused
  function webLink(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v) || /^[\w.-]+:\d/.test(v)) v = 'https://' + v;
    try { var u = new URL(v); return /^https?:$/.test(u.protocol) && /\.[^.]/.test(u.hostname) ? u.href : null; } catch (e) { return null; }
  }
  function canUse(isPro) { return WHO_CAN_USE_JOBS === 'everyone' || !!isPro; }

  var model = { STAGES: STAGES, REASONS: REASONS, MARK: MARK, toJob: toJob, toPatch: toPatch, toRow: toRow, dueOf: dueOf, dueList: dueList, matches: matches, newest: newest, webLink: webLink, nextStage: nextStage, canUse: canUse };

  // ---------------------------------------------------------------- the server
  var PAGE = 500;
  function slow(p) {   // a line that never answers becomes a failure the person can act on
    return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { var e = new Error('timeout'); e.name = 'TimeoutError'; no(e); }, root.ATSJobsWait || 15000); })]);
  }
  async function readAll(sb, uid) {
    var rows = [];
    for (;;) {
      var r = await slow(sb.from('applications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).order('id', { ascending: false }).range(rows.length, rows.length + PAGE - 1));
      if (r.error) throw r.error;
      rows = rows.concat(r.data || []);
      if ((r.data || []).length < PAGE) return rows;
    }
  }

  // ---------------------------------------------------------------- the page
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function svg(d) { return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    plus: svg('<path d="M12 5v14M5 12h14"/>'), go: svg('<path d="M5 12h13M13 6l6 6-6 6"/>'), day: svg('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>'),
    link: svg('<path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'), page: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
    note: svg('<path d="M5 6h14M5 12h14M5 18h8"/>'), check: svg('<path d="m5 12 5 5 9-10"/>'), find: svg('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>')
  };
  var SEARCH_FROM = 6, DUE_FEW = 3, UNDO_MS = 10000;

  /* o = { sb, user, host, state: 'open' | 'locked' | 'unknown', rows, error, resumes(), nameOf(r), hasLetter(id), openResume(id), fmtDate, say(text, actions), onChange(jobs) } */
  function mount(o) {
    var sb = o.sb, uid = o.user.id, host = o.host, rows = o.rows || [], failed = !!o.error, over = {}, line = {};
    var filter = 'all', query = '', all = false, allDue = false, view = [], dlg = null;
    var today = function () { return root.ATSDate.today(); };
    var tell = function (e) { return root.ATSFriendlyError(e, 'save'); };
    function rowOf(id) { return rows.filter(function (r) { return r.id === id; })[0]; }
    function put(row) { var i = rows.findIndex(function (r) { return r.id === row.id; }); if (i < 0) rows.push(row); else rows[i] = row; }
    function jobs() { return view; }
    function jobOf(id) { return view.filter(function (j) { return j.id === id; })[0]; }
    function look() { view = rows.map(function (r) { var j = toJob(r); return over[r.id] ? Object.assign(j, over[r.id].changes) : j; }).sort(newest); }
    function nameOf(j) { return j.role && j.company ? j.role + ' at ' + j.company : j.role || j.company || 'Untitled job'; }

    // ---- writes: one at a time per job, so two quick taps land in order
    function inTurn(id, f) { var p = (line[id] || Promise.resolve()).then(f, f); line[id] = p.catch(function () {}); return p; }
    async function write(id, changes, careful) {
      for (var tries = 0; tries < 3; tries++) {
        var row = rowOf(id);
        if (!row) throw new Error('gone');
        var patch = toPatch(row, changes, today());
        if (!Object.keys(patch).length) return row;
        var q = sb.from('applications').update(patch).eq('id', id).eq('user_id', uid);
        if (row.updated_at) q = q.eq('updated_at', row.updated_at);   // only over the version we know: another tab's edit is never lost
        var r = await slow(q.select('*').maybeSingle());
        if (r.error) throw r.error;
        if (r.data) { put(r.data); return r.data; }
        var now = await slow(sb.from('applications').select('*').eq('id', id).eq('user_id', uid).maybeSingle());
        if (now.error) throw now.error;
        if (!now.data) { rows = rows.filter(function (x) { return x.id !== id; }); throw new Error('gone'); }
        var was = toJob(row), is = toJob(now.data);
        put(now.data);
        if (careful && Object.keys(changes).some(function (k) { return is[k] !== was[k] && is[k] !== changes[k]; })) throw new Error('changed');
      }
      throw new Error('busy');
    }
    async function insert(row) {
      var r = await slow(sb.from('applications').insert(row).select('*').maybeSingle());
      if (r.error && r.error.code === '23505') r = await slow(sb.from('applications').select('*').eq('id', row.id).eq('user_id', uid).maybeSingle());   // it did arrive the first time
      if (r.error || !r.data) throw r.error || new Error('not saved');
      put(r.data);
      return r.data;
    }
    function newId() { return root.crypto.randomUUID ? root.crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ root.crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); }

    // ---- moving, dates, adding, deleting
    function change(id, changes, done, again) {
      var mine = over[id] = { changes: Object.assign({}, over[id] && over[id].changes, changes) };
      draw();
      return inTurn(id, function () { return write(id, changes); }).then(function () {
        if (over[id] === mine) delete over[id];
        draw(); if (done) done();
      }, function (e) {
        if (over[id] === mine) delete over[id];
        var j = rowOf(id) && toJob(rowOf(id));
        draw();
        if (e && e.message === 'gone') return o.say('That job was deleted in another tab.');
        o.say((j ? nameOf(j) + ' was not changed. ' : '') + tell(e), [['Try again', again]]);
      });
    }
    function move(id, stage) {
      var j = jobOf(id); if (!j || j.stage === stage) return;
      var back = { stage: j.stage, reason: j.reason, applied: j.applied, was: j.was };
      var acts = [['Undo', function () { change(id, back, function () { o.say('Moved back to ' + labelOf(STAGES, back.stage) + '.'); }, function () { change(id, back); }); }]];
      if (stage === 'applied' && !j.date) acts.unshift(['Follow up in a week', function () {
        var d = root.ATSDate.parse(today()); d.setDate(d.getDate() + 7);
        setDate(id, { date: root.ATSDate.format(d), dateIs: 'follow' });
      }]);
      if (stage === 'interview' && j.dateIs !== 'interview') acts.unshift(['Add the interview date', function () { open(id, 'interview'); }]);
      if (stage === 'closed') acts.unshift(['Say why', function () { open(id, 'reason'); }]);
      return change(id, { stage: stage, reason: '' }, function () { o.say('Moved to ' + labelOf(STAGES, stage) + '.', acts); }, function () { move(id, stage); });
    }
    function setDate(id, d) {
      var j = jobOf(id); if (!j) return;
      var back = { date: j.date, dateIs: j.dateIs };
      change(id, d, function () {
        o.say(d.date ? 'Follow-up set for ' + o.fmtDate(root.ATSDate.parse(d.date)) + '.' : 'Done. The date is cleared.', [['Undo', function () { change(id, back, null, function () { change(id, back); }); }]]);
      }, function () { setDate(id, d); });
    }
    var adding = {};
    async function fromResume(r) {
      var have = usedFor(r.id);
      if (have) return open(have.id);
      if (adding[r.id] || o.state !== 'open' || failed) return;
      var n = o.nameOf(r), id = adding[r.id] = newId();
      var fields = { role: (r.target_role || n.main || '').slice(0, 200), company: r.target_company || '', stage: 'saved', resumeId: r.id };
      if (n.renamed && !r.target_company) fields.role = n.main.slice(0, 200);
      await (async function go() {
        try {
          await insert(Object.assign({ id: id, user_id: uid }, toRow(fields, today())));
          draw();
          o.say('Saved to your jobs.', [['Mark as applied', function () { move(id, 'applied'); }], ['Undo', function () { drop(id, true); }]]);
        } catch (e) { o.say('The job was not saved. ' + tell(e), [['Try again', function () { adding[r.id] = id; go().then(function () { delete adding[r.id]; }); }]]); }
      })();
      delete adding[r.id];
    }
    function usedFor(resumeId) { return view.filter(function (j) { return j.resumeId === resumeId; })[0]; }
    async function drop(id, quiet) {
      return inTurn(id, async function () {
        var row = rowOf(id); if (!row) return true;
        var r = await slow(sb.from('applications').delete().eq('id', id).eq('user_id', uid).select('*'));
        if (r.error) throw r.error;
        row = (r.data && r.data[0]) || row;
        rows = rows.filter(function (x) { return x.id !== id; }); delete over[id];
        draw();
        if (!quiet) (function offer(words) {
          o.say(words, [['Undo', async function () {
            try { await insert(row); draw(); o.say('It is back in your jobs.'); } catch (e) { offer('It did not come back yet. ' + tell(e)); }
          }]], true);
        })('Job deleted.');
        else o.say('Removed from your jobs.');
        return true;
      }).catch(function (e) { o.say(root.ATSFriendlyError(e, 'delete'), [['Try again', function () { drop(id, quiet); }]]); return false; });
    }

    // ---- drawing
    function dueWords(j, d) {
      if (d.kind === 'interview') return d.days ? 'Interview tomorrow' : 'Interview today';
      var date = o.fmtDate(root.ATSDate.parse(j.date));
      if (d.kind === 'past') return 'Interview was ' + (d.days === -1 ? 'yesterday' : date);
      return d.days ? 'Follow-up was due ' + (d.days === -1 ? 'yesterday' : date) : 'Follow up today';
    }
    function dueHtml(x) {
      var j = x.job, id = esc(j.id);
      return '<li class="due due--' + x.due.kind + '"><span class="due__icon">' + ICON.day + '</span><span class="due__text"><strong>' + esc(dueWords(j, x.due)) + '</strong>'
        + '<button type="button" class="due__job" data-do="open" data-id="' + id + '" data-key="due-open-' + id + '">' + esc(nameOf(j)) + '</button></span>'
        + (x.due.kind === 'interview' ? '' : '<button type="button" class="job-btn" data-do="done" data-id="' + id + '" data-key="due-done-' + id + '" aria-label="Done: ' + esc(nameOf(j)) + '">' + ICON.check + 'Done</button>') + '</li>';
    }
    function jobHtml(j, t) {
      var id = esc(j.id), name = esc(nameOf(j)), due = dueOf(j, t), bits = [], next = nextStage(j.stage);
      if (j.stage === 'saved') bits.push('<span>Saved ' + esc(o.fmtDate(j.created)) + '</span>');
      else if (j.applied) bits.push('<span>Applied ' + esc(o.fmtDate(root.ATSDate.parse(j.applied))) + '</span>');
      if (j.stage === 'closed' && j.reason) bits.push('<span>' + esc(labelOf(REASONS, j.reason)) + '</span>');
      if (due) bits.push('<strong class="job__due job__due--' + due.kind + '">' + ICON.day + esc(dueWords(j, due)) + '</strong>');
      else if (j.date && j.stage !== 'closed') bits.push('<span class="job__date">' + ICON.day + (j.dateIs === 'interview' ? 'Interview ' : 'Follow up ') + esc(o.fmtDate(root.ATSDate.parse(j.date))) + '</span>');
      var link = webLink(j.link);
      if (link) bits.push('<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer" data-key="link-' + id + '" aria-label="Posting for ' + name + ', opens in a new tab">' + ICON.link + 'Posting</a>');
      if (j.resumeId && o.resumes().some(function (r) { return r.id === j.resumeId; })) bits.push('<button type="button" class="job__file" data-do="resume" data-id="' + id + '" data-key="file-' + id + '" aria-label="' + (o.hasLetter(j.resumeId) ? 'Resume and letter' : 'Resume') + ' used for ' + name + '">' + ICON.page + (o.hasLetter(j.resumeId) ? 'Resume and letter' : 'Resume') + '</button>');
      var note = j.notes.trim().split('\n')[0];
      return '<li class="job job--' + j.stage + '" data-job="' + id + '"><div class="job__main">'
        + '<button type="button" class="job__open" data-do="open" data-id="' + id + '" data-key="open-' + id + '"><span class="job__role">' + esc(j.role || j.company || 'Untitled job') + '</span>' + (j.role && j.company ? '<span class="job__co">' + esc(j.company) + '</span>' : '') + '</button>'
        + '<div class="job__meta">' + bits.join('') + '</div>' + (note ? '<p class="job__note">' + ICON.note + '<span>' + esc(note) + '</span></p>' : '') + '</div>'
        + '<div class="job__do"><span class="job__pick"><select data-do="stage" data-id="' + id + '" data-key="stage-' + id + '" aria-label="Stage of ' + name + '">'
        + STAGES.map(function (s) { return '<option value="' + s[0] + '"' + (s[0] === j.stage ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></span>'
        + (next ? '<button type="button" class="job-btn job__next" data-do="next" data-id="' + id + '" data-key="next-' + id + '" aria-label="Move ' + name + ' to ' + labelOf(STAGES, next) + '">Move to ' + labelOf(STAGES, next) + ICON.go + '</button>' : '') + '</div></li>';
    }
    function head(count) {
      return '<header class="account-section-head"><h2 id="jobsTitle">Jobs</h2>' + (o.state === 'open' && !failed ? '<button type="button" class="job-btn job-btn--add" data-do="add" data-key="add">' + ICON.plus + 'Add a job</button>' : '') + '</header>';
    }
    function draw() {
      look();
      var had = document.activeElement, key = had && host.contains(had) && had.dataset ? had.dataset.key : '', where = had && had.closest ? had.closest('[data-job],.due') : null;
      var spot = where ? [].indexOf.call(where.parentNode.children, where) : -1, inDue = !!(where && where.classList.contains('due')), caret = key === 'find' ? had.selectionStart : null;
      if (o.state === 'locked') host.innerHTML = head() + '<div class="jobs-locked"><span class="jobs-locked__icon">' + svg('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 12h18"/>') + '</span><p>Keep every job in one list, from saved to offer, with the resume you sent and a date to follow up. This is part of Pro. <a href="#plan">See Pro</a></p></div>';
      else if (o.state === 'unknown') host.innerHTML = head() + '<div class="jobs-locked" role="alert"><p>We could not check your plan, so your jobs are not shown. Nothing was changed.</p><button type="button" class="job-btn" onclick="location.reload()">Try again</button></div>';
      else if (failed) host.innerHTML = head() + '<div class="jobs-locked" role="alert"><p>We could not load your jobs. They are still saved.</p><button type="button" class="job-btn" data-do="reload" data-key="reload">Try again</button></div>';
      else if (!view.length) host.innerHTML = head() + '<div class="jobs-empty"><p><strong>No jobs yet.</strong> ' + (o.resumes().length ? 'Press “Save as a job” beside a resume below, or add one yourself.' : 'Add one you like or already applied to. You will see what to do next here.') + '</p></div>';
      else drawList();
      if (key) {
        var to = [].filter.call(host.querySelectorAll('[data-key]'), function (e) { return e.dataset.key === key; })[0];
        if (!to && spot >= 0) { var left = host.querySelectorAll(inDue ? '.due' : '.job'); to = left.length ? left[Math.min(spot, left.length - 1)].querySelector('[data-key]') : host.querySelector('.stage-chip[aria-pressed=true]') || host.querySelector('[data-key]'); }
        if (to && to !== document.activeElement) { to.focus({ preventScroll: true }); if (caret != null) to.setSelectionRange(caret, caret); }
      }
      if (o.onChange) o.onChange(view);
    }
    var FEW = root.innerWidth < 640 ? 6 : 10;   // how many are open before “Show all”
    function shownJobs() { return view.filter(function (j) { return (filter === 'all' || j.stage === filter) && matches(j, query); }); }
    function drawList() {
      var t = today(), due = dueList(view, t), count = {}, list;
      view.forEach(function (j) { count[j.stage] = (count[j.stage] || 0) + 1; });
      if (view.length < SEARCH_FROM && !query && filter !== 'all' && !count[filter]) filter = 'all';
      list = shownJobs();
      var few = all ? list : list.slice(0, FEW), dueFew = allDue ? due : due.slice(0, DUE_FEW);
      var next = due.length ? '<h3 class="jobs-next__h">Do next</h3><ul>' + dueFew.map(dueHtml).join('') + '</ul>' + (due.length > DUE_FEW ? '<button type="button" class="jobs-more" data-do="due" data-key="due-more" aria-expanded="' + allDue + '">' + (allDue ? 'Show fewer' : 'Show ' + (due.length - DUE_FEW) + ' more') + '</button>' : '')
        : '<p class="jobs-next__none">' + ICON.check + 'Nothing to do today.</p>';
      var chips = [['all', 'All']].concat(STAGES).map(function (s) {
        var n = s[0] === 'all' ? view.length : count[s[0]] || 0;
        return '<button type="button" class="stage-chip" data-do="filter" data-stage="' + s[0] + '" data-key="chip-' + s[0] + '" aria-pressed="' + (filter === s[0]) + '">' + s[1] + ' <b>' + n + '</b></button>';
      }).join('');
      var none = query ? 'No job matches “' + esc(query) + '”' + (filter === 'all' ? '' : ' in ' + labelOf(STAGES, filter)) + '. <button type="button" class="jobs-more jobs-more--in" data-do="clear" data-key="clear">Show all jobs</button>' : 'No jobs in ' + labelOf(STAGES, filter) + ' right now.';
      var html = head() + '<div class="jobs-next">' + next + '</div><div class="stage-chips" role="group" aria-label="Show one stage">' + chips + '</div>'
        + (view.length >= SEARCH_FROM || query ? '<label class="jobs-find">' + ICON.find + '<span class="visually-hidden">Search your jobs</span><input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Search title, company or notes" data-do="find" data-key="find" value="' + esc(query) + '"></label>' : '')
        + '<ul class="jobs-list">' + few.map(function (j) { return jobHtml(j, t); }).join('') + '</ul>' + (list.length ? '' : '<p class="jobs-none">' + none + '</p>')
        + (list.length > FEW ? '<button type="button" class="jobs-more" data-do="all" data-key="all" aria-expanded="' + all + '">' + (all ? 'Show fewer' : 'Show all ' + list.length + ' jobs') + '</button>' : '');
      host.innerHTML = html;
    }
    async function reload(btn) {
      btn.disabled = true; btn.textContent = 'Loading…';
      try { rows = await readAll(sb, uid); failed = false; } catch (e) { failed = true; }
      draw();
    }
    host.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-do]'); if (!b || b.disabled) return;
      var id = b.dataset.id, d = b.dataset.do, j = id && jobOf(id);
      if (d === 'add') open('');
      else if (d === 'open') open(id);
      else if (d === 'next' && j) move(id, nextStage(j.stage));
      else if (d === 'done') setDate(id, { date: '', dateIs: 'follow' });
      else if (d === 'resume' && j) o.openResume(j.resumeId, b);
      else if (d === 'filter') { filter = b.dataset.stage; all = false; draw(); }
      else if (d === 'clear') { filter = 'all'; query = ''; draw(); }
      else if (d === 'all') { all = !all; draw(); }
      else if (d === 'due') { allDue = !allDue; draw(); }
      else if (d === 'reload') reload(b);
    });
    host.addEventListener('change', function (e) { if (e.target.dataset.do === 'stage') move(e.target.dataset.id, e.target.value); });
    host.addEventListener('input', function (e) { if (e.target.dataset.do === 'find' && !e.isComposing) { query = e.target.value; all = false; draw(); } });
    host.addEventListener('compositionend', function (e) { if (e.target.dataset.do === 'find') { query = e.target.value; all = false; draw(); } });

    // ---- one job, open: every field, and nothing typed is ever thrown away without asking
    function field(label, inner, hint, name) { return '<div class="field" data-field="' + name + '"><label class="field-label" for="job_' + name + '">' + label + (hint ? ' <span class="field-hint">' + hint + '</span>' : '') + '</label>' + inner + '</div>'; }
    function options(list, v) { return list.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === v ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join(''); }
    function open(id, focus) {
      if (dlg || (id && !jobOf(id))) return;
      var j = id ? jobOf(id) : { id: newId(), role: '', company: '', stage: 'applied', reason: '', applied: today(), was: '', date: '', dateIs: 'follow', link: '', posting: '', notes: '', resumeId: '' };
      var from = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : '', src = document.activeElement;
      var picks = o.resumes().map(function (r) { var n = o.nameOf(r); return [r.id, n.main + (n.sub ? ', ' + n.sub : '') + (r.created_at ? ' (' + o.fmtDate(r.created_at) + ')' : '')]; });
      if (j.resumeId && !picks.some(function (p) { return p[0] === j.resumeId; })) picks.unshift([j.resumeId, 'The resume saved with this job']);
      dlg = document.createElement('dialog'); dlg.className = 'job-dlg'; dlg.setAttribute('aria-labelledby', 'jobDlgTitle');
      dlg.innerHTML = '<form novalidate><header class="modal__head"><h2 class="modal__title" id="jobDlgTitle">' + (id ? 'Job details' : 'Add a job') + '</h2><button type="button" class="modal__close" data-x="close" aria-label="Close">&times;</button></header><div class="job-dlg__body">'
        + '<div class="job-dlg__two">' + field('Job title', '<input type="text" id="job_role" maxlength="200" autocomplete="off">', '', 'role') + field('Company', '<input type="text" id="job_company" maxlength="200" autocomplete="off">', 'optional', 'company') + '</div>'
        + '<div class="job-dlg__two">' + field('Stage', '<select id="job_stage">' + options(STAGES, j.stage) + '</select>', '', 'stage') + field('Applied on', '<input type="date" id="job_applied">', '', 'applied') + '</div>'
        + field('Why it closed', '<select id="job_reason">' + options(REASONS, j.reason) + '</select>', 'optional', 'reason')
        + '<div class="job-dlg__two">' + field('Next date', '<select id="job_dateIs">' + options([['follow', 'Follow up'], ['interview', 'Interview']], j.dateIs) + '</select>', '', 'dateIs') + field('Follow-up date', '<input type="date" id="job_date">', 'optional', 'date') + '</div>'
        + field('Link to the posting', '<input type="text" inputmode="url" id="job_link" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://">', 'optional', 'link')
        + field('Text of the posting', '<textarea id="job_posting" rows="3" maxlength="20000"></textarea>', 'optional, for when the link is gone', 'posting')
        + field('Resume used', '<select id="job_resumeId">' + options([['', 'None']].concat(picks), j.resumeId) + '</select><p class="job-dlg__letter" id="jobLetter" hidden>Its cover letter is kept with it.</p>', 'optional', 'resumeId')
        + field('Notes', '<textarea id="job_notes" rows="3" placeholder="Who you spoke to, times, what to ask"></textarea>', 'optional', 'notes')
        + '</div><div class="job-dlg__foot"><p class="job-dlg__msg" role="alert"></p><div class="job-dlg__acts">' + (id ? '<button type="button" class="job-btn job-btn--bad" data-x="delete">Delete</button>' : '')
        + '<span class="job-dlg__end"><button type="button" class="job-btn" data-x="close">Cancel</button><button type="submit" class="job-btn job-btn--main">Save</button></span></div><div class="job-dlg__acts" hidden><strong>Leave without saving?</strong><span class="job-dlg__end"><button type="button" class="job-btn" data-x="leave">Leave</button><button type="button" class="job-btn job-btn--main" data-x="stay">Keep editing</button></span></div></div></form>';
      var f = {}, form = dlg.querySelector('form'), msg = dlg.querySelector('.job-dlg__msg'), bars = dlg.querySelectorAll('.job-dlg__acts'), save = form.querySelector('[type=submit]'), busy = false, me = dlg;
      ['role', 'company', 'stage', 'applied', 'reason', 'dateIs', 'date', 'link', 'posting', 'resumeId', 'notes'].forEach(function (k) { f[k] = dlg.querySelector('#job_' + k); if (f[k].tagName !== 'SELECT') f[k].value = j[k]; });
      if (focus === 'interview') { f.dateIs.value = 'interview'; if (j.dateIs !== 'interview') f.date.value = ''; }
      var start = snap();
      if (focus === 'interview') start = Object.assign(start, { dateIs: j.dateIs, date: j.date });
      function snap() { var s = {}; Object.keys(f).forEach(function (k) { s[k] = f[k].value; }); return s; }
      function changed() { var s = snap(), c = {}; Object.keys(s).forEach(function (k) { if (s[k] !== start[k]) c[k] = s[k]; }); return c; }
      function dirty() { var c = changed(); if (focus === 'interview' && !f.date.value) { delete c.date; delete c.dateIs; } return Object.keys(c).length > 0; }
      function show() {
        var st = f.stage.value, int = st === 'interview' || f.dateIs.value === 'interview';
        dlg.querySelector('[data-field=applied]').hidden = st === 'saved';
        dlg.querySelector('[data-field=reason]').hidden = st !== 'closed';
        dlg.querySelector('[data-field=dateIs]').hidden = !int;
        dlg.querySelector('[data-field=date] label').firstChild.data = f.dateIs.value === 'interview' ? 'Interview date ' : 'Follow-up date ';
        dlg.querySelector('#jobLetter').hidden = !(f.resumeId.value && o.hasLetter(f.resumeId.value));
      }
      function bar(ask) { bars[0].hidden = ask; bars[1].hidden = !ask; (ask ? bars[1].querySelector('[data-x=stay]') : save).focus({ preventScroll: true }); }
      function close() {
        me.close(); me.remove(); dlg = null; document.body.style.overflow = ''; root.removeEventListener('beforeunload', hold);
        var to = [].filter.call(host.querySelectorAll('[data-key]'), function (e) { return e.dataset.key === from; })[0] || (src && src.isConnected ? src : host.querySelector('[data-key]'));
        if (to && to.focus) to.focus({ preventScroll: true });
      }
      function leave() { if (busy) return; if (dirty()) bar(true); else close(); }
      function hold(e) { if (busy || dirty()) { e.preventDefault(); e.returnValue = ''; } }
      function bad(k, words) { msg.textContent = words; f[k].setAttribute('aria-invalid', 'true'); f[k].focus(); }
      root.addEventListener('beforeunload', hold);
      dlg.addEventListener('cancel', function (e) { e.preventDefault(); leave(); });
      form.addEventListener('change', show);
      form.addEventListener('input', function (e) { e.target.removeAttribute('aria-invalid'); msg.textContent = ''; });
      dlg.addEventListener('click', async function (e) {
        var x = e.target.closest('[data-x]'), d = x && x.dataset.x;
        if (d === 'close') leave(); else if (d === 'leave') close(); else if (d === 'stay') bar(false);
        else if (d === 'delete' && !busy) { busy = true; x.disabled = true; x.textContent = 'Deleting…'; var gone = await drop(id); busy = false; if (gone) close(); else { x.disabled = false; x.textContent = 'Delete'; msg.textContent = 'It was not deleted. Try again.'; } }
      });
      form.addEventListener('submit', async function (e) {
        e.preventDefault(); if (busy) return;
        var c = changed();
        ['role', 'company', 'link'].forEach(function (k) { if (k in c) c[k] = c[k].trim(); });
        if (!f.role.value.trim() && !f.company.value.trim()) return bad('role', 'Add the job title first.');
        if ('link' in c) { var u = webLink(c.link); if (u === null) return bad('link', 'That link does not look right. Copy it from the address bar, or leave it empty.'); c.link = u; }
        ['applied', 'date'].forEach(function (k) { if (f[k].validity && f[k].validity.badInput) c = null; });
        if (!c) return bad(f.date.validity.badInput ? 'date' : 'applied', 'Finish the date, or clear it.');
        if ('applied' in c && !c.applied) delete c.applied;   // the table needs a day, so an emptied one keeps the day it had
        if ('stage' in c && c.stage !== 'closed') c.reason = '';
        if (c.stage && j.stage === 'saved' && c.applied === undefined && f.applied.value === j.applied) delete c.applied;
        if (!f.date.value && f.dateIs.value === 'interview' && ('date' in c || 'dateIs' in c)) c.dateIs = 'follow';
        busy = true; save.disabled = true; save.textContent = 'Saving…'; msg.textContent = '';
        try {
          if (id) await inTurn(id, function () { return write(id, c, true); });
          else await insert(Object.assign({ id: j.id, user_id: uid }, toRow(Object.assign({ applied: f.applied.value || today() }, c), today())));
          busy = false; draw(); close(); o.say(id ? 'Saved.' : 'Job added.', id ? null : [['Add another', function () { open(''); }]]);
        } catch (er) {
          busy = false; save.disabled = false; save.textContent = 'Save'; draw();
          var what = er && er.message;
          if (what === 'changed') { var is = toJob(rowOf(id)); Object.keys(f).forEach(function (k) { if (k in c) start[k] = is[k]; else { start[k] = is[k]; f[k].value = is[k]; } }); show(); }
          msg.textContent = what === 'changed' ? 'This job was also changed in another tab. Your words are still here. Press Save to keep yours.' : what === 'gone' ? 'This job was deleted in another tab. Copy anything you need before you close this.' : tell(er) + ' Nothing you typed is lost.';
        }
      });
      show();
      document.body.append(dlg); document.body.style.overflow = 'hidden'; dlg.showModal();
      var first = focus === 'interview' ? f.date : focus === 'reason' ? f.reason : id ? dlg.querySelector('.modal__close') : f.role;
      first.focus({ preventScroll: focus !== 'interview' && focus !== 'reason' });
    }

    draw();
    return { draw: draw, jobs: jobs, fromResume: fromResume, usedFor: usedFor, plain: function () { return !all && !allDue && !query && filter === 'all'; }, ready: function () { return o.state === 'open' && !failed; } };
  }

  root.ATSJobs = { model: model, canUse: canUse, readAll: readAll, mount: mount, esc: esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ATSJobs;
})(typeof window !== 'undefined' ? window : globalThis);
