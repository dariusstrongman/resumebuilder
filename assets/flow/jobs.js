/* assets/jobs.js (12-30): the person's jobs. One row per job in the table `applications` (migrations/applications.sql). This file is the only place
 * that reads or writes them; every block of the dashboard (today, the list, the job's page, the match, the emails) draws from the one store below.
 *
 * WHO CAN USE THE LIST is one switch, right below: 'everyone' with an account (the owner, 12-31). Without Pro it is kept by hand: nothing moves by itself and
 * nothing reminds (assets/jobs-page.js, noPro). Applying for them, updates by themselves and reminders are Pro. 'pro' closes the list again for everybody else.
 *
 * Stages: Saved, Applied, Interview, Offer, Closed. The table knows six older statuses and nothing else, so:
 *   applied, interview, offer      the same stage
 *   rejected, ghosted, withdrawn   Closed, with the reason kept (Not selected, No reply, I withdrew)
 * What the table has no column for (Saved, Closed with another reason, the posting's text, the interview's day and time, a thank-you note that was
 * sent, "Tracking: Off", and "Resume:" the one they chose for a saved job) is kept in a short, readable block at the end of the row's own notes. Nobody sees the block on the page, and no older record is changed
 * until its owner edits it. reports/dash-final-1230/proposed.sql adds the columns; when a row has them they are used, and the block moves over
 * with the next edit of that job.
 *
 * Every read and write names the signed-in person's own id, on top of the table's row rule. All stored text is untrusted: draw it as text.
 */
(function (root) {
  'use strict';
  var WHO_CAN_USE_JOBS = 'pro';   // 'pro' or 'everyone'

  // ---------------------------------------------------------------- the data, no page needed (tested by scripts/test-dashboard.mjs)
  var STAGES = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']];
  var REASONS = [['', 'Not said'], ['accepted', 'I took the job'], ['rejected', 'Not selected'], ['ghosted', 'No reply'], ['withdrawn', 'I withdrew']];
  var MARK = '[Job details kept by ATSHack]', SOFT = '(Job details kept by ATSHack)';
  var COLUMNS = { posting: 'posting_text', interview_at: 'interview_at', reason: 'closed_reason', thanked: 'thanked_on' };   // proposed.sql
  var MAX_POSTING = 20000, DAY = 86400000, THANK_DAYS = 7;
  function labelOf(list, key) { for (var i = 0; i < list.length; i++) if (list[i][0] === key) return list[i][1]; return ''; }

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
  function hasColumns(row) { return !!row && COLUMNS.posting in row; }

  // a table row -> what the page shows. The names are the ones the job's page uses.
  function toJob(row) {
    var n = splitNotes(row.notes), st = row.status, stage = st, reason = '', meet = n.meta.Date === 'Interview';   // the first version kept an interview day in follow_up_at
    if (st === 'applied' && n.meta.Stage === 'Saved') stage = 'saved';
    else if (st === 'offer' && n.meta.Stage === 'Closed') { stage = 'closed'; reason = 'accepted'; }
    else if (st === 'withdrawn' && n.meta.Stage === 'Closed') stage = 'closed';
    else if (st === 'rejected' || st === 'ghosted' || st === 'withdrawn') { stage = 'closed'; reason = st; }
    else if (st === 'closed') reason = labelOf(REASONS, row.closed_reason) ? row.closed_reason || '' : '';
    else if (!labelOf(STAGES, st)) stage = 'applied';   // a status this page does not know: shown, and never rewritten unless the person moves it
    return { id: row.id, title: row.role || '', company: row.company || '', stage: stage, reason: reason,
      applied: day(row.applied_at), was: day(n.meta.Applied), follow_up: meet ? '' : day(row.follow_up_at), interview_at: row.interview_at || n.meta.Interview || (meet ? day(row.follow_up_at) : ''),
      thanked: day(row.thanked_on || n.meta.Thanked), heard: /^\d+$/.test(n.meta.Heard || '') ? n.meta.Heard : '', tracking: n.meta.Tracking === 'Off' ? 'off' : '', pick: n.meta.Resume || '', url: row.source_url || '', posting: row.posting_text || n.posting, notes: n.notes, resumeId: row.resume_id || '', created_at: row.created_at || row.applied_at || '', touched: row.updated_at || row.created_at || '' };
  }
  // the columns that must change for these edits, and only those
  function toPatch(row, changes, today, columns) {
    if (columns === undefined) columns = hasColumns(row);
    var old = toJob(row), j = Object.assign({}, old), n = splitNotes(row.notes), meta = Object.assign({}, n.meta), p = {}, posting = n.posting;
    Object.keys(changes).forEach(function (k) { j[k] = changes[k] == null ? '' : changes[k]; });
    if (!Object.keys(j).some(function (k) { return j[k] !== old[k]; })) return {};
    if (changes.follow_up && !('tracking' in changes)) j.tracking = '';      // who sets a day to follow up wants to hear of it
    var known = {}; if (columns) Object.keys(COLUMNS).forEach(function (k) { known[k] = true; });
    function column(k, v) { v = v || null; if ((row[COLUMNS[k]] || null) !== v) p[COLUMNS[k]] = v; }
    if (j.stage !== old.stage || j.reason !== old.reason) {
      delete meta.Stage; delete meta.Applied;
      if (j.stage === 'saved') { p.status = columns ? 'saved' : 'applied'; if (!columns) meta.Stage = 'Saved'; if (!('was' in changes)) j.was = old.stage === 'saved' ? old.was : old.applied; }
      else if (j.stage !== 'closed') p.status = j.stage;
      else if (j.reason && j.reason !== 'accepted') p.status = j.reason;
      else if (columns) p.status = 'closed';
      else { p.status = j.reason ? 'offer' : 'withdrawn'; meta.Stage = 'Closed'; }
      if (columns) column('reason', j.stage === 'closed' ? j.reason : '');
      // the day it was sent: today, unless it was already known before the job went back to Saved
      if (old.stage === 'saved' && j.stage !== 'saved' && !('applied' in changes)) j.applied = old.was || today;
    }
    if (j.stage === 'saved' && j.was) meta.Applied = j.was;
    if (p.status === row.status) delete p.status;
    if (j.applied && j.applied !== old.applied) p.applied_at = j.applied;
    if (j.follow_up !== old.follow_up || (meta.Date && j.interview_at !== old.interview_at)) p.follow_up_at = j.follow_up || null;
    if (p.follow_up_at !== undefined || !meta.Date || columns) {   // an interview day in the old place moves to its own
      if (meta.Date && p.follow_up_at === undefined) p.follow_up_at = null;
      delete meta.Date;
      if (columns) { delete meta.Interview; if (!sameMoment(row.interview_at, j.interview_at)) p.interview_at = j.interview_at ? /^.{10}$/.test(j.interview_at) ? new Date(j.interview_at + 'T12:00').toISOString() : j.interview_at : null; } else if (j.interview_at) meta.Interview = j.interview_at; else delete meta.Interview;
    }
    if (columns) { delete meta.Thanked; if (day(row.thanked_on) !== (j.thanked || '')) p.thanked_on = j.thanked || null; } else if (j.thanked) meta.Thanked = j.thanked; else delete meta.Thanked;
    if (j.heard) meta.Heard = String(j.heard); else delete meta.Heard;      // when the company's email came that moved this job (assets/reply-mail.js): it moves it once, in every browser
    if (j.tracking === 'off') meta.Tracking = 'Off'; else delete meta.Tracking;      // nothing there: we remind (assets/jobs-page.js, track)
    if (j.pick) meta.Resume = String(j.pick).replace(/\s+/g, ' ').slice(0, 80); else delete meta.Resume;      // 'tailored', or the id of a resume that goes as it is (assets/apply-plan.js)
    if (j.title !== old.title) p.role = j.title || null;
    if (j.company !== old.company) p.company = j.company || null;
    if (j.url !== old.url) p.source_url = j.url || null;
    if (j.resumeId !== old.resumeId) p.resume_id = j.resumeId || null;
    if (columns) { posting = ''; column('posting', j.posting); } else posting = j.posting;
    if (columns && p.status === undefined && meta.Stage) { p.status = j.stage === 'closed' && j.reason && j.reason !== 'accepted' ? j.reason : j.stage; delete meta.Stage; if (j.stage === 'closed') column('reason', j.reason); if (p.status === row.status) delete p.status; }
    if (j.notes !== old.notes || posting !== n.posting || JSON.stringify(meta) !== JSON.stringify(n.meta)) { var t = joinNotes(j.notes, meta, posting); if (t !== (row.notes == null ? null : row.notes)) p.notes = t; }
    return p;
  }
  function sameMoment(a, b) { return (a || '') === (b || '') || (!!a && !!b && +new Date(a) === +new Date(b)); }
  function toRow(fields, today, columns) {
    var blank = { status: 'applied', applied_at: today, notes: null };
    return Object.assign({ company: null, role: null, follow_up_at: null, source_url: null, resume_id: null }, blank, toPatch(blank, Object.assign({ was: '' }, fields), today, !!columns));
  }

  function moment(v) { return !v ? null : /^\d{4}-\d\d-\d\d$/.test(v) ? root.ATSDate.parse(v) : new Date(v); }
  function daysTo(v, today) {
    var a = moment(v), b = root.ATSDate.parse(today);
    return a && !isNaN(a) && b ? Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / DAY) : null;
  }
  // what needs doing today, the most pressing thing of a job: an interview today or tomorrow, a thank-you note, a follow-up day that has come
  function dueOf(j, today, now) {
    if (j.stage === 'closed') return null;
    var i = j.interview_at ? daysTo(j.interview_at, today) : null, f = j.follow_up ? daysTo(j.follow_up, today) : null;
    var over = i !== null && (i < 0 || (i === 0 && j.interview_at.length > 10 && moment(j.interview_at) < (now || new Date())));
    if (i !== null && !over && i <= 1) return { kind: 'interview', days: i };
    if (over && i >= -THANK_DAYS && j.stage === 'interview' && !(j.thanked && daysTo(j.interview_at, j.thanked) <= 0)) return { kind: 'thank', days: i };
    return f !== null && f <= 0 ? { kind: 'follow', days: f } : null;
  }
  var ORDER = { interview: 0, thank: 1, follow: 2 };
  function dueList(jobs, today, now) {
    return jobs.map(function (j) { return { job: j, due: dueOf(j, today, now) }; }).filter(function (x) { return x.due; }).sort(function (a, b) { return ORDER[a.due.kind] - ORDER[b.due.kind] || a.due.days - b.due.days; });
  }
  // the next day on which something will need doing, so the page can keep room for it before the jobs are read
  function nextDue(jobs, today) {
    var out = '';
    jobs.forEach(function (j) {
      if (j.stage === 'closed') return;
      [j.follow_up, j.interview_at && root.ATSDate.format(new Date(+moment(j.interview_at) - DAY))].forEach(function (d) { if (d && d > today && (!out || d < out)) out = d; });
    });
    return out;
  }
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function plain(s) { return fold(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  function matches(j, q) {
    var hay = fold([j.title, j.company, j.notes, j.url].join('\n'));
    return fold(q).split(/\s+/).every(function (w) { return !w || hay.indexOf(w) >= 0; });
  }
  function newest(a, b) { return String(b.created_at).localeCompare(String(a.created_at)) || String(b.id).localeCompare(String(a.id)); }
  function nameOf(j) { return j.title && j.company ? j.title + ' at ' + j.company : j.title || (j.company ? 'Job at ' + j.company : 'Untitled job'); }
  // a link a person typed: https is added when left out; anything that is not a web address is refused
  function webLink(v) {
    v = String(v || '').trim();
    if (!v) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(v) || /^[\w.-]+:\d/.test(v)) v = 'https://' + v;
    try { var u = new URL(v); return /^https?:$/.test(u.protocol) && /\.[^.]/.test(u.hostname) && !u.username ? u.href : null; } catch (e) { return null; }
  }

  // ---- what a pasted posting or link says. Nothing is fetched: a link is read by its own words only.
  function title(slug) {
    var small = { of: 1, and: 1, the: 1, 'for': 1, 'in': 1, at: 1, to: 1 }, caps = { hr: 1, it: 1, rn: 1, lpn: 1, cna: 1, qa: 1, ui: 1, ux: 1, cdl: 1, hvac: 1, ii: 1, iii: 1 };
    var s = slug; try { s = decodeURIComponent(slug); } catch (e) {}
    return s.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').map(function (w, i) { var l = w.toLowerCase(); return caps[l] ? l.toUpperCase() : i && small[l] ? l : w.charAt(0).toUpperCase() + w.slice(1); }).join(' ').slice(0, 120);
  }
  function fromLink(url) {
    var u; try { u = new URL(url); } catch (e) { return { title: '', company: '' }; }
    var host = u.hostname.toLowerCase().replace(/^www\./, ''), path = u.pathname.split('/').filter(Boolean), out = { title: '', company: '' }, m, slug = '';
    if (/(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com)$/.test(host) || host === 'apply.workable.com') out.company = path[0] && !/^(embed|jobs?|j)$/i.test(path[0]) ? title(path[0].replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\d+$/, '')) : '';
    else if ((m = /^([\w-]+)\.(?:wd\d+\.myworkdayjobs|bamboohr|recruitee|teamtailor|breezy|applytojob)\.(?:com|hr)$/.exec(host))) out.company = title(m[1]);
    if (host === 'linkedin.com' || /\.linkedin\.com$/.test(host)) {
      m = path[0] === 'jobs' && path[1] === 'view' && /^(.+?)-at-(.+?)-\d{6,}$/.exec(path[2] || '');
      return m ? { title: title(m[1]), company: title(m[2]) } : out;
    }
    path.forEach(function (p) { p = p.replace(/^\d{4,}-/, '').replace(/[-_](?:R|JR|REQ)?[-_]?\d{3,}(?:-\d+)?$/i, '').replace(/\.html?$/i, ''); if (/^[a-z][a-z&]*(?:[-_]+[a-z0-9&()]+)+$/i.test(p) && !/[0-9a-f]{8}-[0-9a-f]{4}/i.test(p) && !/^(?:job|open|en|us|all|current|view)[-_](?:jobs?|positions?|details?|us|openings?)$/i.test(p)) slug = p; });
    if (slug && slug !== path[0]) out.title = title(slug);
    return out;
  }
  function readPaste(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n').trim(), out = { url: '', posting: '', title: '', company: '', kind: '' }, lines = t.split('\n').map(function (l) { return l.trim(); });
    if (!t) return out;
    var links = lines.filter(function (l) { return /^(?:https?:\/\/|www\.)\S+$/i.test(l) || (lines.length === 1 && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+\/\S*$/i.test(l)); });
    if (links.length) out.url = webLink(links[0]) || '';
    var rest = out.url && links.length === 1 ? lines.filter(function (l) { return l !== links[0]; }).join('\n').trim() : t;
    if (!rest) { out.kind = 'link'; Object.assign(out, fromLink(out.url)); return out; }
    if (rest.length <= 120 && rest.indexOf('\n') < 0) {      // "Shift Lead at Juniper Freight", typed by hand
      var m = /^(.{2,}?)\s+(?:at|@)\s+(.{2,})$/i.exec(rest);
      out.kind = 'title'; out.title = m ? m[1] : rest; out.company = m ? m[2] : ''; return out;
    }
    out.kind = 'posting'; out.posting = rest.slice(0, MAX_POSTING); out.cut = rest.length > MAX_POSTING;
    var lib = root.ATSSavedResumes, link = out.url ? fromLink(out.url) : {};
    out.title = (lib && lib.readTitle(rest)) || link.title || ''; out.company = (lib && lib.readCompany(rest)) || link.company || '';
    return out;
  }

  // ---- a tailored resume finds its way back to the job it was made for. order: { job, at, had }
  // Only a resume that is new since the order and belongs to no job counts. A company that disagrees rules it out.
  function resumeFor(order, job, resumes, jobs) {
    var used = {}, name = function (v) { return plain(v).replace(/ (?:inc|llc|ltd|co|corp|corporation|company)$/, ''); };
    jobs.forEach(function (j) { if (j.resumeId) used[j.resumeId] = true; });
    var close = function (a, b) { return !!a && !!b && (a === b || (' ' + a + ' ').indexOf(' ' + b + ' ') >= 0 || (' ' + b + ' ').indexOf(' ' + a + ' ') >= 0); };
    var fit = resumes.filter(function (r) { return !used[r.id] && !r.built && r.id !== order.had && Date.parse(r.created_at) > order.at - 60000; }).map(function (r) {
      var firm = close(name(r.target_company), name(job.company)), role = close(plain(r.target_role), plain(job.title));
      return { resume: r, no: !!r.target_company && !!job.company && !firm, points: (firm ? 2 : 0) + (role ? 1 : 0) };
    }).filter(function (x) { return !x.no; }).sort(function (a, b) { return b.points - a.points || Date.parse(a.resume.created_at) - Date.parse(b.resume.created_at); });
    if (!fit.length) return null;
    var sure = fit[0].points >= 2 && (!fit[1] || fit[1].points < fit[0].points || Date.parse(fit[0].resume.created_at) !== Date.parse(fit[1].resume.created_at));
    return { resume: fit[0].resume, sure: sure };
  }

  /** Now, and never the same moment as the version it replaces. */
  function stampAfter(old) { var t = Date.now(), was = Date.parse(old || ''); return new Date(t === was ? t + 1 : t).toISOString(); }
  function canUse(isPro) { return WHO_CAN_USE_JOBS === 'everyone' || !!isPro; }

  var model = { STAGES: STAGES, REASONS: REASONS, MARK: MARK, MAX_POSTING: MAX_POSTING, labelOf: labelOf, toJob: toJob, toPatch: toPatch, toRow: toRow, dueOf: dueOf, dueList: dueList, nextDue: nextDue,
    matches: matches, newest: newest, nameOf: nameOf, webLink: webLink, readPaste: readPaste, resumeFor: resumeFor, plain: plain, moment: moment, GOOD: 70, fits: fits };
  /** Is this resume right for the job as it is? m: its count from our server { pct, have, total }. 70 is where the Jobs page begins to say \u201cStrong match\u201d (assets/job-feed.js); one that shows everything they ask for is right too, also where the posting names little. */
  function fits(m) { var have = m && (Array.isArray(m.have) ? m.have.length : m.shown); return !!m && typeof m.pct === 'number' && (m.pct >= model.GOOD || m.total > 0 && have >= m.total); }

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

  /* The one list of jobs. o = { sb, user, rows, error }
     save() shows the change at once and writes it, one write at a time per job. keep: true (typed words) holds on to a change that did not go
     through; without it the old value comes back. Both reject, with message 'gone' or 'changed' when another tab was first. */
  function createStore(o) {
    var sb = o.sb, uid = o.user.id, rows = o.rows || [], over = {}, line = {}, view = [], hear = [], tick = 0, columns = rows.length ? hasColumns(rows[0]) : null;
    var STASH = 'atsJobsUnsaved', stuck = {}, LEAVING = 'atsJobsLeaving', hidden = {}, gone = {}, notGone = {}, coming = {}, notBack = {}, closed = false;
    var s = { failed: !!o.error };
    function today() { return root.ATSDate.today(); }
    function rowOf(id) { return rows.filter(function (r) { return r.id === id; })[0]; }
    function put(row) { var i = rows.findIndex(function (r) { return r.id === row.id; }); if (i < 0) rows.push(row); else rows[i] = row; columns = hasColumns(row); }
    function look() { view = rows.filter(function (r) { return !hidden[r.id]; }).map(function (r) { var j = toJob(r), x = over[r.id]; for (var k in x || {}) j[k] = x[k].v == null ? '' : x[k].v; return j; }).sort(newest); }
    function emit() { look(); hear.forEach(function (f) { f(view); }); }
    // what is not on the server yet survives a refresh of this tab, and only for this person
    function stash() {
      if (closed) return;
      try {
        var out = {}, any = false; for (var id in over) { out[id] = {}; for (var k in over[id]) { out[id][k] = over[id][k].v; any = true; } }
        if (any) sessionStorage.setItem(STASH, JSON.stringify({ user: uid, jobs: out })); else sessionStorage.removeItem(STASH);
      } catch (e) {}
    }
    function lay(id, changes) { var mine = ++tick; over[id] = over[id] || {}; Object.keys(changes).forEach(function (k) { over[id][k] = { v: changes[k], n: mine }; }); stash(); return mine; }
    function lift(id, n) { var x = over[id]; if (!x) return; Object.keys(x).forEach(function (k) { if (x[k].n === n) delete x[k]; }); if (!Object.keys(x).length) delete over[id]; stash(); }
    function inTurn(id, f) { var p = (line[id] || Promise.resolve()).then(f, f); line[id] = p.catch(function () {}); return p; }

    async function write(id, changes) {
      for (var tries = 0; tries < 3; tries++) {
        var row = rowOf(id);
        if (!row) throw new Error('gone');
        if (gone[id] && coming[id]) { row = await insert(gone[id]); delete gone[id]; delete coming[id]; delete notBack[id]; }      // undone while the line was down: it is not "deleted in another tab", it goes back first
        var patch = toPatch(row, changes, today());
        if (!Object.keys(patch).length) return row;
        // The live table has no clock of its own (checked 12-30), so every write brings a new stamp: without it an older tab would write over this one.
        var q = sb.from('applications').update(Object.assign({}, patch, { updated_at: stampAfter(row.updated_at) })).eq('id', id).eq('user_id', uid);
        if (row.updated_at) q = q.eq('updated_at', row.updated_at);   // only over the version we know: another tab's edit is never lost
        var r = await slow(q.select('*').maybeSingle());
        if (r.error) throw r.error;
        if (r.data) { put(r.data); return r.data; }
        var now = await slow(sb.from('applications').select('*').eq('id', id).eq('user_id', uid).maybeSingle());
        if (now.error) throw now.error;
        if (!now.data) { rows = rows.filter(function (x) { return x.id !== id; }); throw new Error('gone'); }
        var was = toJob(row), is = toJob(now.data);
        put(now.data);
        if (changes.heard && (is.heard !== was.heard || is.stage !== was.stage)) throw new Error('changed');      // another browser moved it, or the person did: that stands
        if (Object.keys(changes).some(function (k) { return typeof changes[k] === 'string' && /^(?:notes|posting|title|company|url)$/.test(k) && is[k] !== was[k] && is[k] !== changes[k]; })) throw new Error('changed');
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

    s.jobs = function () { return view; };
    s.get = function (id) { return view.filter(function (j) { return j.id === id; })[0] || null; };
    s.onChange = function (f) { hear.push(f); };
    s.newId = function () { return root.crypto.randomUUID ? root.crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, function (c) { return (c ^ root.crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16); }); };
    s.save = function (id, changes, keep) {
      if (closed) return new Promise(function () {});          // signed out: nothing is written any more, here or on the server
      var n = lay(id, changes); emit();
      return inTurn(id, function () { return write(id, changes); }).then(function () { lift(id, n); if (!over[id]) delete stuck[id]; emit(); }, function (e) {
        if (!keep || e.message === 'gone') lift(id, n); else stuck[id] = e.message === 'changed' ? 'changed' : true;
        emit(); throw e;
      });
    };
    // forget a kept change on purpose (the person chose to leave without it)
    s.forget = function (id) { delete stuck[id]; if (over[id]) { delete over[id]; stash(); emit(); } };
    /* Signing out (assets/account-menu.js). unsaved(): the jobs with something that is not on the server, also one that was removed and brought back.
       settle(): one more try for each; true when all is safe. A change another tab was faster with is not sent again: only the person may decide that.
       conflict(id): it is such a change. quit(): the person let go of it. */
    s.unsaved = function () { return Object.keys(over).filter(function (id) { return !hidden[id]; }).concat(Object.keys(coming).filter(function (id) { return !over[id]; })); };
    s.conflict = function (id) { return !!over[id] && stuck[id] === 'changed'; };
    s.settle = async function () {
      await Promise.all(s.unsaved().map(async function (id) {
        await line[id]; await new Promise(function (ok) { setTimeout(ok, 0); });
        try {
          if (coming[id] && notBack[id]) await s.undrop(id);
          if (!over[id] || !stuck[id] || s.conflict(id)) return;
          var again = {}; for (var k in over[id]) again[k] = over[id][k].v; await s.save(id, again, true);
        } catch (e) {}
      }));
      return !s.unsaved().length;
    };
    s.quit = function () { closed = true; over = {}; stuck = {}; coming = {}; try { sessionStorage.removeItem(STASH); } catch (e) {} };
    s.add = async function (id, fields) {
      return (async function () {
        if (columns === null) { var c = await slow(sb.from('applications').select(COLUMNS.posting).eq('user_id', uid).limit(1)).catch(function (e) { return { error: e }; }); columns = !c.error; }   // an empty list cannot tell which columns there are
        await insert(Object.assign({ id: id, user_id: uid }, toRow(fields, today(), columns)));
        emit(); return s.get(id);
      })();
    };
    /* Removing. The job leaves the list at the press; the delete follows behind it and is tried again when the line is bad. What is on its way is noted in
       this browser, so a reload in between cannot bring the job back. Only when the server really has not done it does the job return, with the reason on
       its row (s.notRemoved). undrop() works at any moment of it. Answers when the server is done: the row, or null when it was already gone. */
    function noteLeaving(id, on) {
      try { var x = JSON.parse(localStorage.getItem(LEAVING) || 'null'); if (!x || x.user !== uid) x = { user: uid, ids: {} }; if (on) x.ids[id] = Date.now(); else delete x.ids[id]; if (Object.keys(x.ids).length) localStorage.setItem(LEAVING, JSON.stringify(x)); else localStorage.removeItem(LEAVING); } catch (e) {}
    }
    async function erase(id) {
      for (var go = 0; ; go++) {
        try {
          var r = await slow(sb.from('applications').delete().eq('id', id).eq('user_id', uid).select('*')); if (r.error) throw r.error;
          if (r.data && r.data[0]) return r.data[0];
          var still = await slow(sb.from('applications').select('*').eq('id', id).eq('user_id', uid).maybeSingle()); if (still.error) throw still.error;      // "nothing deleted" is no yes: look
          if (!still.data) return null;
          throw new Error('not deleted');
        } catch (e) { if (go >= 2 || !hidden[id] || !/fetch|network|load failed|time|abort/i.test((e.name || '') + ' ' + (e.message || ''))) throw e; await new Promise(function (ok) { setTimeout(ok, go ? 5000 : 1500); }); }
      }
    }
    s.notRemoved = function (id) { return notGone[id] || null; };
    s.notBack = function (id) { return notBack[id] || null; };         // undone, but not safe on the server yet
    s.isLeaving = function (id) { return !!hidden[id]; };
    s.drop = function (id) {
      if (!rowOf(id)) return Promise.resolve(null);
      var mine = hidden[id] = ++tick; delete notGone[id]; delete notBack[id]; delete coming[id]; delete stuck[id]; noteLeaving(id, true); emit();
      return inTurn(id, async function () {
        if (hidden[id] !== mine) return null;                    // Undo was faster
        var was = rowOf(id), row = null;
        try { row = await erase(id); } catch (e) {
          if (hidden[id] === mine) { delete hidden[id]; notGone[id] = e; noteLeaving(id, false); emit(); throw e; }
          row = null;      // undone meanwhile, and nobody knows whether the delete went through: keep our copy, undrop() puts it back if it did
        }
        gone[id] = row || was; delete over[id]; stash(); if (hidden[id] !== mine) return row;      // undone meanwhile: undrop() puts it back, the list keeps showing it
        rows = rows.filter(function (x) { return x.id !== id; }); delete hidden[id]; noteLeaving(id, false); emit();
        return row;
      });
    };
    // Undo: back in the list at once, and on the server as soon as the delete is through
    s.undrop = function (id) {
      delete hidden[id]; delete notGone[id]; delete notBack[id]; noteLeaving(id, false); var back = gone[id]; if (back && !rowOf(id)) rows.push(back); emit();
      var mine = coming[id] = ++tick;      // until it is safe on the server again, closing the tab asks first
      return inTurn(id, async function () { var row = gone[id]; try { if (row) { await insert(row); delete gone[id]; } } catch (e) { notBack[id] = e; emit(); throw e; }      // it stays in the list with the reason, and closing the tab still asks
        if (coming[id] === mine) delete coming[id]; if (row) emit(); });
    };
    s.reload = async function () { var had = !s.failed, got = await readAll(sb, uid); rows = got.filter(function (r) { return !gone[r.id]; }).concat(rows.filter(function (r) { return gone[r.id] && coming[r.id]; }));      // a reading that started before a delete still has the job; one that is not back on the server yet stays in the list
      if (rows.length) columns = hasColumns(rows[0]); s.failed = false; if (!had) pickUp(); emit(); };

    look();
    // what this tab still held: another member's goes at once, also when the list did not load; one's own is sent as soon as the list is there
    function pickUp() {
      try {
        var left = JSON.parse(sessionStorage.getItem(STASH) || 'null');
        if (left && left.user !== uid) sessionStorage.removeItem(STASH);
        else if (left && !s.failed) Object.keys(left.jobs).forEach(function (id) { if (rowOf(id)) s.save(id, left.jobs[id], true).catch(function () {}); });
      } catch (e) {}
    }
    pickUp();
    // Another tab may still be at it, and may still be asked to undo it: wait a moment, and look at the note again right before the delete goes out.
    function takeOver(id) {
      var mine = hidden[id] = ++tick; look(); setTimeout(function () {
        if (hidden[id] !== mine) return; delete hidden[id]; var still = null; try { still = JSON.parse(localStorage.getItem(LEAVING) || 'null'); } catch (e) {}
        if (still && still.user === uid && still.ids[id]) s.drop(id).catch(function () {}); else s.reload().catch(emit);
      }, 2500);
    }
    if (!s.failed) try {      // a delete that a reload cut short is finished now
      var going = JSON.parse(localStorage.getItem(LEAVING) || 'null');
      if (going && going.user === uid) Object.keys(going.ids).forEach(function (id) { if (Date.now() - going.ids[id] > 86400000 || !rowOf(id)) return noteLeaving(id, false); takeOver(id); });
    } catch (e) {}
    root.addEventListener('beforeunload', function (e) { if (Object.keys(stuck).some(function (id) { return over[id] && !hidden[id]; }) || Object.keys(coming).length) { e.preventDefault(); e.returnValue = ''; } });
    return s;
  }

  root.ATSJobs = { model: model, canUse: canUse, readAll: readAll, createStore: createStore };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.ATSJobs;
})(typeof window !== 'undefined' ? window : globalThis);
