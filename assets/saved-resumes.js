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

  function titleOf(r) { return nameOf(r).main; }

  /* ---- names (12-30) ----
     A tailored resume is called by its job. A resume without a posting was saved as "Resume cleanup", one whose job title was not found as
     "Tailored resume": those are the service's words, not a name. Such a row is called by the latest job title written in the resume itself,
     "Operations Manager Resume", with "General" or "Tailored" on the second line; when that title cannot be read surely it is "General Resume".
     Nothing is written back: the saved title stays as it is, and a name the person typed always wins. */
  // what the service itself has ever written as a title, and machine words that are never a name
  var LABEL = /^(?:resume (?:clean ?-?up|tailor(?:ing)?|session)|(?:clean(?:ed)? ?-?up|tailor(?:ed|ing)?|session|pro_tailor|promo_redeem|pack_redeem|tailor_inline)(?: resume| session)?|untitled resume(?: \d+)?|undefined|null|n\/?a|(?:cs_(?:live|test)|promo|pack|pro)[_:][\w:-]{8,}|[0-9a-f]{8}-[0-9a-f-]{27})$/i;
  // the title finder's answer when a posting names no job
  var NO_TITLE = /^(?:i(?:'|\u2019)m |im (?:sorry|unable|not) |i am |i cannot |i can(?:'|\u2019)t |sorry|there (?:is|was) no|no (?:job|title|posting|specific)|the (?:job |given )?(?:posting|text)|please |unable |not (?:specified|stated|provided|found|given|available|mentioned)|unknown|unspecified|job title$|title$|none$)/i;
  function clean(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function storedRole(v) { v = clean(v); return LABEL.test(v) || NO_TITLE.test(v) ? '' : v; }
  function isLabel(r) { var t = clean(r.title); return !t || LABEL.test(t) || NO_TITLE.test(t) && t === clean(r.target_role); }      // such an answer was saved as both
  function plainName(t) { return /^(?:(?:my|saved|new)\s+)*(?:resume|cv|r\u00e9sum\u00e9)(?:\s*\(?\d+\)?)?$/i.test(clean(t)); }

  // the last word of a job title. A line that does not end in one is never taken for a title.
  var ROLE_END = new RegExp('^(?:' + 'accountant|actor|actuary|adjuster|administrator|admin|advisor|adviser|aide|agent|ambassador|analyst|animator|apprentice|appraiser|arborist|architect|artist|assembler|assessor|assistant|associate|attendant|attorney|auditor|baker|banker|barber|barista|bartender|bookkeeper|bricklayer|broker|busser|butcher|buyer|captain|caregiver|caretaker|carpenter|cashier|ceo|cfo|chef|chemist|chief|cio|clerk|clinician|cmo|cna|coach|concierge|conductor|consultant|contractor|controller|cook|coo|coordinator|copywriter|cosmetologist|counselor|courier|cpa|cto|custodian|dentist|designer|detailer|detective|developer|dietitian|director|dishwasher|dispatcher|doctor|drafter|driver|economist|editor|educator|electrician|emt|engineer|esthetician|estimator|examiner|executive|fabricator|facilitator|fellow|firefighter|florist|foreman|forewoman|founder|co-founder|cofounder|framer|freelancer|gardener|generalist|geologist|glazier|groomer|grower|guard|guide|hairdresser|hairstylist|handler|handyman|helper|host|hostess|housekeeper|hygienist|illustrator|inspector|installer|instructor|interpreter|intern|investigator|ironworker|janitor|journalist|laborer|landscaper|lawyer|lead|leader|lecturer|librarian|lieutenant|lifeguard|lineman|loader|locksmith|lpn|lvn|machinist|manager|marketer|mason|mechanic|mentor|merchandiser|messenger|midwife|millwright|nanny|nurse|nutritionist|officer|operator|optician|optometrist|organizer|owner|packer|painter|paralegal|paramedic|paraprofessional|pharmacist|phlebotomist|photographer|physician|picker|pilot|pipefitter|planner|plumber|porter|practitioner|preparer|president|principal|processor|producer|professor|programmer|psychologist|radiographer|realtor|receiver|receptionist|recruiter|registrar|rep|reporter|representative|researcher|rn|roofer|sales(?:man|woman|person)|scheduler|scientist|secretary|sergeant|server|shopper|sonographer|specialist|statistician|steward|stocker|strategist|stylist|superintendent|supervisor|surgeon|surveyor|tailor|teacher|tech|technician|technologist|teller|tester|therapist|trainee|trainer|translator|treasurer|tutor|underwriter|valet|veterinarian|videographer|vp|waiter|waitress|warehouseman|welder|worker|writer|chair(?:man|woman|person)?|dean|head|dba' + ')$', 'i');
  var FIRM = /\b(?:inc|llc|llp|ltd|corp|corporation|co|company|companies|group|holdings)\.?$/i;
  var PROSE = /^(?:work(?:ed|s|ing)|serv(?:ed|ing)|led|leading|acted|acting as|promoted|hired|report(?:ed|ing)|assisted|supported|managed|helped|trained|hold|i|my|was|as) /i;
  var DEPTS = /^(?:operations|sales|marketing|finance|hr|human resources|engineering|product|it|information technology|logistics|security|accounting|communications|customer (?:service|success|support)|supply chain|quality|facilities|procurement|compliance|nursing|business development)$/i;
  var ACR = /^(?:rn|lpn|lvn|cna|cma|emt|bsn|msn|np|pa|pt|ot|icu|er|nicu|picu|pacu|rbt|bcba|cdl|otr|ltl|hvac|it|hr|qa|qc|ui|ux|ui\/ux|vp|svp|evp|avp|ceo|cfo|coo|cto|cio|cmo|cpa|cna|sql|aws|gcp|sap|erp|crm|seo|sem|pr|ar|ap|cad|cnc|gis|b2b|b2c|usps|ups|us|usa|uk|tv|av|osha|ehs|hse|ii|iii|iv|vi|api|ai|ml|bi|etl|dba|sre|pmo|plc|fp&a|r&d|l&d|dsp|bpo|sdr|bdr|k12|k-12)$/i;
  var SMALL = /^(?:an|and|at|by|for|in|of|on|or|the|to|with|de|la)$/i;
  // The resume's own words with capitals as on a business card. A word the person already wrote with capitals inside keeps them (iOS, McDonald).
  function titleCase(t) {
    var loud = t === t.toUpperCase();
    return t.split(' ').map(function (w, i) {
      if (ACR.test(w)) return w.toUpperCase();
      if (/^or$/i.test(w) && (i === 0 || w === 'OR' && !loud)) return 'OR';      // the operating room, never the word
      if (i && SMALL.test(w)) return w.toLowerCase();
      return w.split(/([\-\/&(])/).map(function (x) {
        if (!/[A-Za-z\u00C0-\u024F]/.test(x)) return x;
        if (ACR.test(x)) return x.toUpperCase();
        if (loud && x.length > 1 && x.length < 6 && !/[AEIOUY]/.test(x) && !/^(?:MGR|MGMT|SR|JR|DR|MR|MRS|MS|SVC|SVCS|MKTG|WHS)\.?$/.test(x)) return x;      // letters that spell nothing are an abbreviation
        if (!loud && /[A-Z\u00C0-\u00DE]/.test(x.slice(1))) return x;
        return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
      }).join('');
    }).join(' ');
  }
  // "WAREHOUSE LEAD, Pinecrest Goods" -> "Warehouse Lead"; '' when these words are not surely a job title
  function readRole(words, line) {      // line: a line of its own, not the head of an entry, so it may be a sentence
    if (line && /^(?:(?:direct|immediate|line) )?(?:supervisor|manager|director|report(?:s|ed|ing)? to|contact|reference|client)\s*:/i.test(clean(String(words).replace(/\*+/g, '')))) return '';      // the boss, not the person
    var parts = clean(String(words).replace(/\*+|_{2,}/g, '').replace(/\([^)]*\)/g, ' ')).split(/\s+[-\u2013\u2014:\u00B7\u2022]\s+|\s*[,;]\s*|:\s+| (?:at|@) /i), i, p, core, end;
    for (i = 0; i < parts.length; i++) {
      p = clean(parts[i]).replace(/[.:]+$/, ''); if (p.length < 2 || p.length > 100 || /@|https?:|\b(?:19|20)\d\d\b/.test(p) || FIRM.test(p) || line && PROSE.test(p)) continue;
      core = p.replace(/ (?:I{1,3}|IV|V|\d)$/i, ''); end = core.split(/ (?:of|for|to|in|on) /i)[0].split(/[\s\/]+/).pop();
      if (!ROLE_END.test(end) || /^(?:admin|lead|head|chief|assistant|associate|fellow|executive|helper|worker|chair|guide|rep)$/i.test(p) || core.split(' ').length > 12) continue;
      if (/^(?:senior |assistant |associate )?(?:manager|director|supervisor|vp|vice president|coordinator|specialist|analyst|engineer)$/i.test(p) && DEPTS.test(clean(parts[i + 1]))) p += ', ' + clean(parts[i + 1]);
      return titleCase(p);
    }
    return '';
  }
  var JOB_HEAD = /^(?:(?:professional|work|relevant|related|career|clinical|nursing|driving|teaching|industry|management|selected|recent|military|employment|job|paid) )*(?:experience|employment|work history|employment history|career history|job history|history)(?: (?:and|&) .+)?$/i;
  var ANY_HEAD = /^(?:[\w&,\/ ]+ )?(?:summary|profile|objective|skills|competenc(?:y|ies)|education|training|certifications?|certificates?|licen[sc](?:es?|ures?)|projects?|volunteer(?:ing)?|experience|languages?|achievements?|accomplishments|awards?|honors|interests|hobbies|references|publications|leadership|activities|affiliations|memberships|coursework|development|technologies|additional|history|employment|about me|contact)$/i;
  function endOf(line) {     // when the job ended, as months; Infinity = still there; 0 = no dates on this line
    var dated = /\b(?:19|20)\d\d\b/.test(line); if (dated && /\b(?:present|current(?:ly)?|now|today|ongoing)\b/i.test(line)) return Infinity;
    if (!dated) return 0;
    var last = 0, re = /(?:\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? ?|\b(\d{1,2})[\/.])?((?:19|20)\d\d)\b/gi, m;
    while ((m = re.exec(line))) last = Math.max(last, +m[3] * 12 + (m[1] ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[1].toLowerCase()) / 3 + 1 : Math.min(12, +m[2] || 0)));
    return last;
  }
  /* The latest job title in the words of a resume, or ''. Only the work experience counts, each entry's own first lines, the entry that ended last.
     When that entry's title cannot be read, an older job is never used in its place. */
  function latestTitle(text) {
    var lines = String(text || '').slice(0, 30000).split(/\r?\n/), inside = false, jobs = [], cur = null, i, raw, l, bare, head;
    for (i = 0; i < lines.length; i++) {
      raw = lines[i].trim(); if (!raw) { if (cur && cur.named && !cur.bare) cur.shut = true; continue; }
      bare = clean(raw.replace(/^#{1,6}\s+/, '').replace(/\*\*|__/g, '').replace(/:$/, ''));
      if (bare.length < 60 && !/[|@\t\d]/.test(raw) && ANY_HEAD.test(bare) && (raw !== bare || bare === bare.toUpperCase() || JOB_HEAD.test(bare) || bare.split(' ').length < 3)) { inside = JOB_HEAD.test(bare); cur = null; continue; }
      if (!inside) continue;
      if (/^[-*\u2022\u25CF\u25AA\u2013]\s/.test(raw)) { if (cur) cur.shut = true; continue; }
      l = raw.replace(/^#{1,6}\s+/, ''); head = /^\*\*.+\*\*/.test(l) || /\t| \| /.test(l) || l.length < 140 && endOf(l) > 0 && !/[.!?]$/.test(l);
      if (!head && (l.length > 100 || /[.!?;]$/.test(l))) { if (cur) cur.shut = true; continue; }      // a sentence
      var bold = /^\*\*(.+?)\*\*/.exec(l), role = bold && readRole(bold[1]) || '';
      if (!role) l.split(/\t+| \| /).some(function (x) { return (role = readRole(x, !head)); });
      if (!cur || cur.shut || cur.n > 2 || role && cur.role) { if (!head && !role && cur) continue; cur = { role: '', end: 0, n: 0, shut: false }; jobs.push(cur); }
      cur.n++; cur.role = cur.role || role; cur.end = Math.max(cur.end, endOf(l)); cur.named = !!cur.role; cur.bare = !cur.end;
    }
    if (!jobs.length) return '';
    var best = jobs[0];
    if (jobs.some(function (j) { return j.end; })) { if (!best.end) return ''; jobs.forEach(function (j) { if (j.end > best.end) best = j; }); }
    return best.role;
  }

  // What was read for the rows that need it, in this page's memory only: { resume id: { role, posting } }
  var READ = {};
  function learn(rows, ids) {      // rows: id, tailored_resume_text, job_description. ids: what was asked for; one that did not come is settled as unknown
    (rows || []).forEach(function (x) { var had = READ[x.id] || {}; READ[x.id] = { role: latestTitle(x.tailored_resume_text), posting: 'job_description' in x ? x.job_description || '' : had.posting }; });
    (ids || []).forEach(function (id) { if (!READ[id]) READ[id] = { role: '', posting: '' }; });
  }
  // does this row's name come from its own words? The Builder saves a resume under the person's name, which says nothing about the job.
  function byBuilder(r, names) { return !!names && Object.prototype.hasOwnProperty.call(names, r.id) && (plainName(r.title) || clean(r.title).toLowerCase() === clean(names[r.id]).toLowerCase()); }
  function needsWords(r, names) { return !storedRole(r.target_role) && (isLabel(r) || byBuilder(r, names)); }
  function toRead(rows, names) { return rows.filter(function (r) { return needsWords(r, names) && !READ[r.id]; }).map(function (r) { return r.id; }); }
  // the name of a resume without a known job. o: { text, tailored, company }
  function ownName(r, o) {
    var had = READ[r.id], role = had ? had.role : o.text ? latestTitle(o.text) : '', firm = o.company;
    return { main: firm ? 'Resume for ' + firm : role ? role + ' Resume' : o.tailored ? 'Tailored Resume' : 'General Resume', sub: o.tailored ? (role || firm ? 'Tailored' : '') : role || !had && !o.text ? 'General' : '', pending: !had && !o.text };
  }

  /* What a row is called on screen (12-30). The job title and company when the data holds them; a name the person typed always wins.
     builderNames: { resume id: the person's own name } for Builder resumes, whose saved title is that name and says nothing about the job.
     jobs: the saved jobs, so a row without its own job title is called by the job it belongs to. pending: its words are not here yet. */
  function nameOf(r, builderNames, jobs) {
    var role = storedRole(r.target_role), firm = storedCompany(r.target_company), job = [role, firm].filter(Boolean).join(' at '), title = clean(r.title), said = title.toLowerCase();
    var built = !!builderNames && Object.prototype.hasOwnProperty.call(builderNames, r.id), mine = byBuilder(r, builderNames);
    if (isLabel(r) || mine) {
      if (role) return { main: job, sub: built ? 'Made in the Builder' : '', renamed: false };
      var d = global.ATSSavedResumes.describe(Object.assign({}, r, mine ? { renamed: false } : {}), (typeof jobs === 'function' ? jobs() : jobs) || []);
      return { main: d.own || d.derived ? d.main : d.full, sub: built ? 'Made in the Builder' : d.second, renamed: false, derived: d.derived, pending: d.pending };
    }
    if (job && plainName(title)) return { main: job, sub: built ? 'Made in the Builder' : '', renamed: false };
    var rest = [role, firm].filter(function (x) { return x && said.indexOf(x.toLowerCase()) < 0; }).join(' at ');
    return { main: title, sub: [rest, built ? 'Made in the Builder' : ''].filter(Boolean).join('\u00a0\u00b7 '), renamed: !!rest };
  }
  function chunks(a, n) { var out = []; for (var i = 0; i < a.length; i += n) out.push(a.slice(i, i + n)); return out; }

  /* One query for the member's saved resumes (no text columns, so it stays small): rows newest first + the true count. */
  /* An empty resume never shows: until 01-01 the Builder saved one as soon as it was opened. It has no words at all, and it is left out of the rows and
     of the count. That it is empty is only asked beside the list: no answer within 4 seconds, or an error, and the list shows all there is. Nothing is deleted. */
  function fetchList(sb, userId) {
    var list = sb.from('resumes').select(META, { count: 'exact' }).eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(MAX_ROWS);
    var none = Promise.race([Promise.resolve(sb.from('resumes').select('id').eq('user_id', userId).not('builder_json', 'is', null).eq('tailored_resume_text', '').limit(MAX_ROWS)), new Promise(function (ok) { setTimeout(ok, 4000); })]).catch(function () {});
    return Promise.all([list, none]).then(function (a) {
      var r = a[0], bare = {}, left; if (!r || r.error || !r.data || !a[1] || a[1].error || !(a[1].data || []).length) return r;
      a[1].data.forEach(function (x) { bare[x.id] = true; }); left = r.data.filter(function (x) { return !bare[x.id]; });
      return Object.assign({}, r, { data: left, count: r.count == null ? r.count : Math.max(left.length, r.count - a[1].data.length) });
    });
  }

  function createStore(sb, user, first) {
    var s = { rows: [], total: 0, loaded: false }, subs = [];
    function emit() { subs.forEach(function (f) { try { f(s); } catch (e) {} }); }
    function take(r) {
      if (!r || r.error) return false;
      s.rows = (r.data || []).map(function (x) {      // a job title that is not one ("Resume cleanup") is no job title, for whatever reads the rows
        return !x.target_role || storedRole(x.target_role) ? x : Object.assign({}, x, { title: clean(x.title) === clean(x.target_role) ? null : x.title, target_role: null });
      });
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
        emit(); try { window.ATSResumesGone = (window.ATSResumesGone || []).concat(deleted); document.dispatchEvent(new Event('atshack:resumes-gone')); } catch (e) {}      // Autopilot may work with one of them. They wait in the list until assets/flow/apply.js is there and takes them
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
          if (back[links[i].resume_id]) await sb.from('applications').update({ resume_id: links[i].resume_id, updated_at: new Date().toISOString() }).eq('id', links[i].id).eq('user_id', user.id);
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

  /* ---- which company is this posting from? (12-30)
     A wrong company on a resume is worse than none, so this answers only when the posting says it plainly. Every place a name can stand
     (a "Company:" line, "About X", "X is hiring", "Title at X", an equal-opportunity line) gives that name points; the best one
     wins only with enough points and a clear lead. A posting written for an unnamed client gives nothing. No network, no lists of real firms. */
  var CAP = "(?:(?:St|Mt|Ft|Dr|Co|Inc|Ltd|Corp|Bros|[A-Z])\\.(?![A-Za-z])|[A-Z0-9\\u00C0-\\u00DE][\\w\\u00C0-\\u024F'\\u2019&\\-]*(?:\\.\\w[\\w\\-]*)*)";
  var NAME = CAP + "(?:(?: (?:&|and|of|for|the|de|la|y))* (?:& )?" + CAP + "){0,6}";
  var NAME_IN = '(' + NAME + ')';
  var ORG = /^(?:inc|llc|llp|ltd|corp|corporation|co|company|companies|group|holdings|partners|partnership|associates|advisory|agency|studio|studios|labs?|laboratories|technologies|technology|software|apps|systems|solutions|services|consulting|capital|financial|bank|union|insurance|mutual|trust|realty|properties|homes|builders|construction|contractors|excavating|roofing|electric|electrical|plumbing|heating|mechanical|manufacturing|fabricators|fabrication|industries|industrial|machine|tool|tools|die|motors|automotive|auto|freight|carriers|logistics|transport|transit|transportation|trucking|courier|couriers|delivery|towing|recovery|shipping|storage|distribution|fulfillment|warehouse|supply|supplies|goods|provisions|foods?|farms?|dairy|grocery|market|markets|bakery|bakehouse|cafe|caf\u00e9|coffee|roasters|kitchen|kitchens|grill|bistro|tavern|pizzeria|restaurant|restaurants|brewing|brewery|catering|hotel|hotels|resort|resorts|inn|hall|outfitters|apparel|footwear|jewelers|boutique|stores?|retail|brands|clinic|clinics|hospital|hospitals|health|healthcare|medical|medicine|dental|dentistry|orthopedics|pediatrics|pharmacy|diagnostics|rehabilitation|rehab|hospice|care|living|veterinary|wellness|fitness|school|schools|academy|college|university|district|institute|learning|education|elementary|preschool|montessori|foundation|museum|library|media|press|publishing|energy|solar|power|utilities|water|networks?|telecom|security|staffing|cooperative|coop|co-op|alliance|network|landscaping|cleaners|cleaning|laundry|salon|spa|pharma|biotech|therapeutics|robotics|analytics|cloud)$/i;
  // a job title ends in one of these; a name that does is not a company
  var ROLE = /\b(?:manager|supervisor|engineer|assistant|specialist|coordinator|technician|tech|analyst|developer|director|associate|representative|rep|administrator|officer|consultant|designer|teacher|nurse|driver|drivers|accountant|intern|operator|clerk|lead|leader|cook|chef|baker|barista|bartender|server|host|hostess|cashier|stocker|packer|picker|worker|handler|electrician|plumber|welder|carpenter|roofer|mechanic|receptionist|secretary|bookkeeper|teller|adjuster|processor|preparer|biller|coder|tutor|aide|paraprofessional|caregiver|nanny|therapist|pharmacist|phlebotomist|hygienist|physician|surgeon|attorney|lawyer|paralegal|recruiter|buyer|planner|scheduler|dispatcher|installer|inspector|estimator|architect|scientist|researcher|writer|editor|producer|photographer|guard|janitor|custodian|housekeeper|cleaner|laborer|foreman|superintendent|principal|president|vp|head|executive|tester|programmer|librarian|counselor|advisor|adviser|agent|salesperson|merchandiser|marketer|strategist|trainer|instructor|coach|keeper|holder|journeyman|apprentice|lpn|rn|cna|closer|setter|detailer|groomer|machinist|assembler|fabricator|controller|auditor|underwriter|owner)s?\b/i;
  var NOT_FIRST = /^(?:our|this|these|those|we|you|your|their|they|it|its|he|she|who|what|why|how|when|where|if|as|at|in|on|to|for|from|with|and|or|but|a|an|all|any|each|every|no|not|one|some|most|many|other|must|will|can|please|apply|about|job|jobs|position|role|title|company|employer|team|department|location|locations|salary|pay|compensation|benefits|perks|requirements|required|preferred|responsibilities|duties|qualifications|skills|experience|education|schedule|shift|shifts|hours|full|full-time|part|part-time|remote|hybrid|onsite|on-site|contract|temporary|permanent|seasonal|weekend|weekends|day|days|night|nights|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|bachelor|bachelor's|master|master's|associate's|ged|phd|now|new|summary|overview|description|details|nice|bonus|equal|eeo|candidate|candidates|applicant|applicants|successful|ideal|strong|good|great|excellent|reports|reporting|starting|start|work|working|join|meet|ability|knowledge|proficiency|familiarity|minimum|note|important|also|here|there|today|everyone|nobody|someone|life|care|quality|safety|customer|customers|clients|client|patients|students|communication|leadership|attendance|travel|training|send|contact|email|call|visit|click|see|learn|read|view|share|save|report|posted|sign|easy|promoted|actively|urgent|urgently|wanted|needed|help|competitive|paid|free|401k|pto|medical|dental|vision|health|insurance|certification|license|cdl|cpr|bls|acls|osha|usa|us|u\.s\.|united|american|english|spanish|bilingual|confidential|anonymous|undisclosed|unknown|n\/a|none|private|various|multiple|tbd|human|general|business|operations|sales|marketing|finance|engineering|product|design|support|success|legal|it|hr|diversity|inclusion|equity|covid|covid-19|state|federal|city|county|local|national|regional|corporate|hiring)$/i;
  // what people work with, never who they work for
  var TOOL = /^(?:excel|word|powerpoint|outlook|office|microsoft(?: .*)?|google(?: .*)?|salesforce|hubspot|slack|zoom|jira|confluence|python|java|javascript|typescript|react|angular|node(?:\.js)?|sql|mysql|postgresql|mongodb|aws|azure|gcp|docker|kubernetes|linux|windows|git|github|tableau|power bi|quickbooks|sap|oracle|netsuite|workday|adp|epic|cerner|autocad|solidworks|figma|photoshop|adobe(?: .*)?|shopify|wordpress|zendesk|servicenow|linkedin|indeed|glassdoor|ziprecruiter|facebook|instagram|youtube|twitter|servsafe|toast|xactimate)$/i;
  var PLACE = /^(?:[A-Z][\w.'\- ]+,\s*)?(?:A[KLRZ]|C[AOT]|D[CE]|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/;
  function esc4re(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function words1(s) { return s.replace(/[.,]+$/, '').split(/\s+/); }
  function companyName(raw) {
    var s = String(raw == null ? '' : raw).replace(/[*_#]+/g, '').replace(/\s+/g, ' ').trim().replace(/^[\s"\u201C(\-\u2013\u2014:]+|[\s"\u201D),;:!?\-\u2013\u2014]+$/g, '').replace(/['\u2019]s$/i, function (x, at, all) { return /\b(?:lucia|joe|mama|papa)['\u2019]s$/i.test(all) ? x : x; });
    if (!/\b(?:co|inc|ltd|corp|bros|jr|sr|st|l\.l\.c|u\.s)\.$/i.test(s)) s = s.replace(/\.+$/, '');
    var w = words1(s), first = w[0] || '', end = w[w.length - 1] || '';
    s = s.replace(/ (?:IT|HR)$/, ''); w = words1(s); end = w[w.length - 1];
    if (s.length < 2 || s.length > 60 || w.length > 8 || !/[A-Za-z\u00C0-\u024F]{2}/.test(s) || /[@<>{}[\]|\\$%=]|https?:|www\./i.test(s)) return '';
    if (/^the$/i.test(first)) { if (w.length < 2 || NOT_FIRST.test(w[1]) && w.length < 4 || ROLE.test(end)) return ''; }
    else if (NOT_FIRST.test(first)) {     // "General Freight Co." may be a name, "General Manager" and "Sales" may not
      if (w.length < 2 || !ORG.test(end) || w.every(function (x) { return NOT_FIRST.test(x) || ORG.test(x) || /^(?:&|and|of|the)$/i.test(x); })) return '';
    }
    if (/\b(?:department|dept|team|division|unit|engineering|office|committee|apartments)$/i.test(s)) return '';     // a part of a firm, or a building
    if (TOOL.test(s) || ROLE.test(end) && !(w.length > 2 && ORG.test(end))) return '';
    if (w.every(function (x) { return ORG.test(x) || /^(?:&|and|of|the)$/i.test(x); })) return '';
    return s;
  }
  /* A company the data already holds: shown when it is a name at all, not a stand-in for one. */
  function storedCompany(raw) {
    var s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!s || s.length > 80 || !/[A-Za-z\u00C0-\uFFFF]/.test(s)) return '';
    return /^(?:n\/?a|none|null|undefined|unknown|unnamed|not (?:specified|stated|provided|given|listed|named|mentioned|disclosed|available|found|sure)|unspecified|undisclosed|confidential|anonymous|various|tbd|(?:the |your |our |a )?(?:company|employer|organi[sz]ation|hiring company|target company|client|team)(?: name)?|company \(?confidential\)?|confidential (?:company|employer|client)|general)\.?$/i.test(s) ? '' : s;
  }
  function readCompany(text) {
    var t = String(text || '').slice(0, 20000).replace(/\r\n?/g, '\n').replace(/[\u00A0\t]+/g, ' ').replace(/\*\*|__/g, '').replace(/^[ ]*[-*\u2022\u25AA\u25CF][ ]+/gm, '- ');
    var lines = t.split('\n').map(function (l) { return l.trim(); }).filter(Boolean), found = [], m, re;
    if (!lines.length) return '';
    function add(raw, points, why) {
      var name = companyName(raw); if (!name) return;
      var key = name.toLowerCase().replace(/[^a-z0-9\u00C0-\u024F&]+/g, ' ').trim(), hit = null;
      found.forEach(function (f) { if (f.key === key) hit = f; });
      if (!hit) found.push(hit = { key: key, name: name, points: 0, why: {} });
      if (name !== name.toUpperCase() && hit.name === hit.name.toUpperCase()) hit.name = name;
      if ((hit.why[why] || 0) < points) { hit.points += points - (hit.why[why] || 0); hit.why[why] = points; }
    }
    function each(source, flags, run) { re = new RegExp(source, flags); while ((m = re.exec(t))) { run(m); if (m.index === re.lastIndex) re.lastIndex++; } }
    var START = '(?:^|[.!?:]\\s+|\\n\\s*|- )', unnamed = /\b(?:our|a|my|the) (?:confidential |direct |end |valued |\w+ )?client(?:,| is| has| seeks| needs| in\b|\u2019s|'s)|\bon behalf of\b|\bconfidential (?:company|employer|client|search)\b|\b(?:we|which) (?:are|is) (?:a |an )?(?:[\w-]+ ){0,3}(?:staffing|recruit(?:ing|ment)) (?:agency|firm|company)\b/i.test(t);

    // "Company: X"
    each('^(?:-\\s*)?(?:company|company name|employer|employer name|organi[sz]ation|hiring company|hiring organi[sz]ation|business name)\\s*[:\\u2013\\u2014|]\\s*([^\\n]{2,70})$', 'gim', function (x) { add(x[1].split(/\s+[|\u00B7\u2022(]|\s+[\u2013\u2014-]\s+/)[0], 5, 'label'); });
    if (!unnamed) {
      each(START + '(?:At )?' + NAME_IN + '(?:,[^,.\\n]{2,60},)? (?:is|are)(?: proud to be| committed to being)? an? (?:[Ee]qual|[Ee]EO|[Aa]ffirmative)', 'g', function (x) { add(x[1], 3, 'equal'); });
      each(START + NAME_IN + ' (?:provides equal|does not discriminate|participates in E-?Verify|celebrates diversity)', 'g', function (x) { add(x[1], 3, 'equal'); });
      each('(?:^|[.!?:,]\\s+|\\n\\s*|- )' + NAME_IN + ',?(?: [\\u2013\\u2014-][^\\n.]{3,80}[\\u2013\\u2014-])? (?:is|are) (?:now |currently |actively |urgently |also |still )*(?:hiring|seeking|searching for|looking for|looking to|recruiting|growing|expanding|adding|building|in search of|in need of)\\b', 'g', function (x) { add(x[1], 3, 'hiring'); });
      each('(?:^|[.!?:,]\\s+|\\n\\s*|- )' + NAME_IN + ', an? [^,.\\n]{4,90}, (?:is (?:hiring|seeking|looking)|seeks|needs|wants)\\b', 'g', function (x) { add(x[1], 3, 'hiring'); });
      each('(?:^|[.!?:,]\\s+|\\n\\s*|- )' + NAME_IN + '(?: in [A-Z][a-z]+)?,? (?:seeks|needs|wants|has an (?:immediate |exciting )?(?:opening|opportunity))\\b', 'g', function (x) { add(x[1], 3, 'hiring'); });
      each(START + NAME_IN + '(?: \\([^)\\n]{2,30}\\))? is (?:an? |the |one of |where |on a mission|redefining|transforming|changing|headquartered|based|located|privately|publicly|family)([^.\\n]{0,160})', 'g', function (x) {
        if (/^\s*(?:plus|must|bonus|requirement|required|preferred|big plus|nice)\b/i.test(x[2])) return;
        add(x[1], /\b(?:compan(?:y|ies)|provider|leader|firm|shop|store|chain|business|nonprofit|non-profit|hospital|clinic|practice|startup|start-up|manufacturer|maker|agency|organi[sz]ation|school|district|community|distributor|retailer|brand|platform|restaurant|bank|lender|builder|contractor|studio|network|producer|supplier|carrier|operator|team of|farm|bakery|brewery|foundation|employer|owned|headquartered|mission)\b/i.test(x[0]) ? 2 : 1, 'is');   // never enough alone: a customer or a partner is described the same way
      });
      each(START + NAME_IN + ' (?:provides|offers|helps|builds|makes|operates|serves|delivers|keeps|runs|designs|manufactures|creates|supplies|ships|sells|brings|owns|has been|was founded|was started|began|started|develops|connects|supports)\\b', 'g', function (x) { add(x[1], 2, 'does'); });
      each('\\b[Ww]e(?:\\u2019|\')?(?: a)?re ' + NAME_IN + '(?=[,.\\n!]| and we| \\u2013| \\u2014| -)', 'g', function (x) { add(x[1], 3, 'we are'); });
      each('(?:^|\\n)\\s*(?:#+\\s*)?(?:About|ABOUT|Who is|Why|Life at|Working at|Why work at|Why join|Welcome to) ' + NAME_IN + '\\s*[:?.!]?\\s*(?=\\n|$|:)', 'g', function (x) { add(x[1], 2, 'heading'); });
      each('\\b(?:[Jj]oin(?:ing)?|[Ww]elcome to|[Cc]areers? (?:at|with)|[Ww]ork(?:ing)? (?:at|for)|[Tt]eam at|[Ll]ife at|[Ww]hy)\\s+' + NAME_IN, 'g', function (x) { add(x[1].replace(/ (?:and|for|of|the)$/, ''), 1, 'join'); });
      each(START + 'At ' + NAME_IN + ',? (?:we|you|our|your|every|each|safety|people)\\b', 'g', function (x) { add(x[1], 3, 'at'); });
      each('(?:\\u00A9|\\(c\\)|[Cc]opyright)\\s*(?:\\d{4})?\\s*' + NAME_IN, 'g', function (x) { add(x[1], 2, 'legal'); });

      // the first lines: "Title at Company", "Company - Title", "Title, Company, City"
      lines.slice(0, 4).forEach(function (line, n) {
        var head = line.split(/[.!?](?:\s|$)/)[0].length > 12 && !/\b(?:Co|Inc|St|Ltd|Corp)\.$/.test(line.split(/(?:[.!?])(?:\s|$)/)[0] + '.') ? line.split(/[.!?](?:\s|$)/)[0] : line;
        if (head.length > 150 || /^- /.test(line)) return;
        var parts = head.split(/\s+[-\u2013\u2014|\u00B7\u2022]+\s+|\s*[|\u00B7\u2022:]\s*|,\s+|\s+\(/), role = parts.findIndex(function (p) { return ROLE.test(p); });
        parts.forEach(function (p, i) {
          p = p.trim(); if (i === role || !new RegExp('^(?:The )?' + NAME + '$').test(p) || PLACE.test(p) || ROLE.test(p) && !ORG.test(words1(p).pop())) return;
          var w = words1(p), org = w.length > 1 && w.some(function (x, k) { return k > 0 && ORG.test(x); });
          if (/\b(?:shift|unit|department|dept|team|remote|hybrid|time|division|branch|wing|floor|icu|grade|level|tier|center city|metro|area|county|county schools)$/i.test(p)) return;
          if (/^[A-Z]{2}\b/.test(parts[i + 1] || '') && PLACE.test((parts[i + 1] || '').trim()) && !org) return;   // "Dayton, OH"
          if (role >= 0) add(p, org ? 3 : 1, 'top'); else if (n < 3 && parts.length < 4) add(p, org ? 2 : 1, 'top');
        });
        each2(head, '\\b(?:at|for|by|with|@) ' + NAME_IN, function (x) { if (!ROLE.test(head.slice(0, x.index))) return; var w = words1(x[1]), org = w.length > 1 && ORG.test(w[w.length - 1]); add(x[1], org ? 3 : 1, 'top'); });
      });
    }
    function each2(s, source, run) { var r = new RegExp(source, 'g'), x; while ((x = r.exec(s))) run(x); }
    if (!found.length) return '';
    // the same firm written short and long ("Larkspur", "Larkspur Supply Co.") is one firm
    found.sort(function (a, b) { return b.key.length - a.key.length; });
    var firms = [];
    found.forEach(function (f) {
      var home = null;
      firms.forEach(function (g) { if (!home && (' ' + g.key + ' ').indexOf(f.key + ' ') === 1) home = g; });
      if (home) { Object.keys(f.why).forEach(function (w) { if ((home.why[w] || 0) < f.why[w]) { home.points += f.why[w] - (home.why[w] || 0); home.why[w] = f.why[w]; } }); home.short = f; }
      else firms.push(f);
    });
    firms.forEach(function (f) {
      var short = f.short ? f.short.name : f.name, times = (t.match(new RegExp('(?:^|[^\\w])' + esc4re(short) + '(?![\\w])', 'gi')) || []).length;
      if (times > 2) f.points += 1;
      var flat = f.key.replace(/[^a-z0-9]/g, ''); if (flat.length > 4 && new RegExp('(?:@|www\\.|https?://|careers\\.|jobs\\.)[a-z.\\-]*' + flat.slice(0, 14)).test(t.toLowerCase())) f.points += 1;
    });
    firms.sort(function (a, b) { return b.points - a.points; });
    var best = firms[0], next = firms[1];
    if (best.points < 3 || next && best.points - next.points < 2) return '';
    var out = best.name;
    if (out === out.toUpperCase() && /[A-Z]{5}/.test(out)) out = out.toLowerCase().replace(/(^|[\s\-&(])([a-z\u00E0-\u00FE])/g, function (x, a, b) { return a + b.toUpperCase(); });
    return out;
  }
  /* The job title, from a "Job title:" line or a first line that is one. */
  function readTitle(text) {
    var t = String(text || '').slice(0, 6000).replace(/\*\*|__/g, ''), m = /^[ \t]*(?:job title|position title|position|title|role)[ \t]*[:\u2013\u2014|][ \t]*([^\n]{3,70})$/im.exec(t), lines = t.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 3), i, k, parts;
    function clean(p) { p = p.replace(/\s*\([^)]*\)\s*$/, '').replace(/[\s:;,.\-\u2013\u2014]+$/, '').trim(); return p.length > 2 && p.length < 56 && p.split(/\s+/).length < 8 && ROLE.test(p.split(/ (?:to|for|of|at) /)[0].split(/\s+/).slice(-2).join(' ')) && !/[.!?@<>]|\b(?:we|you|our|is|are|the|needed|wanted|seeks?|hiring)\b/i.test(p) ? p : ''; }
    if (m && (k = clean(m[1]))) return k;
    for (i = 0; i < lines.length; i++) { if (lines[i].length > 110) break; parts = lines[i].split(/\s+[-\u2013\u2014|\u00B7\u2022]\s+|\s*\|\s*|,\s+|\s+at\s+/); for (k = 0; k < parts.length; k++) if (clean(parts[k])) return clean(parts[k]); }
    return '';
  }

  global.ATSSavedResumes = { fetchList: fetchList, createStore: createStore, mount: mount, titleOf: titleOf, nameOf: nameOf, latestTitle: latestTitle, isLabel: isLabel, byBuilder: byBuilder, storedRole: storedRole, learn: learn, learned: function (id) { return READ[id]; }, toRead: toRead, ownName: ownName, PREVIEW: PREVIEW,
    readCompany: readCompany, readTitle: readTitle, storedCompany: storedCompany };
})(window);

/* ==================================================================================================================================
   The dashboard's list of saved resumes and the window that opens one (12-30). It makes no request of its own: the page hands in the rows
   and the actions, this draws them.

   var list = ATSSavedResumes.mount(host, {
     resumes,  rows of `resumes`: id, title, target_role, target_company, created_at. Better with tailored_resume_text (or resume_text): the small
               picture and first lines come from it; cover_letter_text (or has_letter) puts the letter in the menu; posting_text (or job_posting,
               job_description) helps to read the company; renamed: true | false settles whether the title is the person's own.
               null = still loading, a quiet placeholder.
     jobs,     rows of `applications`: id, resume_id, company, role, status, posting_text
     plan,     'pro_monthly', 'free', ... Leave it out when it is not known: then nothing is said about files.
     open(id)             -> Promise of { resume_text, cover_letter_text, resume_pdf_base64, cover_pdf_base64 }, the get_resume answer as it is
     download(id, format) -> Promise. format: 'pdf', 'docx', 'letter-pdf', 'letter-docx'. The page saves the file; a rejection, false or { error } = failed
     rename(id, name)     -> Promise, same rule
     remove(ids)          -> Promise of nothing, or createStore().remove()'s answer ({ error, deleted })
     restore(answer, ids) -> Promise, optional. With it a delete can be undone for 10 seconds; without it the person is asked first.
     tailorAgain(id), edit(id)
     failed, retry()      optional: the list did not load
     heading              optional, 'Your resumes'; '' for none
     page(id)             optional -> Promise of the same answer as open(). A card shows the file's own first page as soon as it is drawn; asked for only when the card comes
                          near the screen, two at a time. Until then an empty page stands there, never the words: the picture changes once. Only when it can't be drawn the words come. A row with waiting: true has no words yet.
     pictures             optional, assets/resume-pictures.js: { take(id, stamp), put(id, stamp, canvas), drop(id) }. A card whose page it has shows it from the start, and nothing changes after that.
     tailorNew()          optional: the tile "Tailor a new one" at the end of the shelf.      cost   optional, what that costs this person, in one line, or a function that gives it
     second(id)           optional -> { words, run } or null: what else can be done with it ("Open the job"), in the menu and in the window
     bar                  optional, a node of the page (in its title) for the search field and Select
     told(total)          optional: how many there are, each time it is drawn. Then the count is not shown here
   A row with score: 0 to 100 shows it. The page is styled by glide-resumes.css.
   The shelf holds the newest 7 (5 on a tablet and a phone); older ones lie in a stack under it, by month once it is open.
   });
   list.update({ resumes, jobs, plan, ... }) takes any of the same, and edited: id draws that resume's picture anew; list.destroy().
   Needs: ats-tokens.css, glide.css, saved-resumes.css, glide-resumes.css, paper.css, paper.js. All stored text goes in as text, never as HTML. */
(function (root) {
  'use strict';
  var SEARCH_FROM = 8, ROOM = 240, UNDO = 10000, SLOW = 12000, LIMIT = 60000, PATIENCE = 8000, KEEP_DAYS = 30, SOON_DAYS = 7, DAY = 86400000, count = 0;
  var lib = root.ATSSavedResumes;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function button(cls, text, act) { var b = el('button', cls, text); b.type = 'button'; if (act) b.dataset.act = act; return b; }
  function str(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }
  function fold(v) { return str(v).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function same(v) { return fold(v).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
  function day(v, time) {
    var d = new Date(v); if (!v || isNaN(d)) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + (time ? ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '');
  }
  function textOf(r) { var t = r && (r.tailored_resume_text || r.resume_text); return typeof t === 'string' ? t : ''; }
  // what the picture of the first page depends on: the words and the choice of one page or two (assets/resume-pictures.js)
  function stampOf(r) { return textOf(r) + '\n\u0000' + (r && r.page_pref || ''); }
  function letterOf(r) { return r && typeof r.cover_letter_text === 'string' ? r.cover_letter_text.trim() : ''; }
  function postingOf(r) { var t = r && (r.posting_text || r.job_posting || r.job_description); return typeof t === 'string' ? t : ''; }
  function many(n) { return n + (n === 1 ? ' resume' : ' resumes'); }
  function icon(d) {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'svr-icon'); p.setAttribute('d', d); s.append(p); return s;
  }
  var CLOSE = 'M6 6l12 12M18 6L6 18';
  function offline() { return root.navigator && navigator.onLine === false; }
  // a promise from the page: false, { error } and a rejection all mean it did not work
  function settle(run) {
    return new Promise(function (ok) { ok(run()); }).then(function (v) { return { ok: v !== false && !(v && v.error), value: v }; }, function (e) { return { ok: false, value: null, error: e }; });
  }

  /* ---- what a resume is called ---- */
  var PLAIN = /^(?:(?:my|untitled|tailored|saved|new)\s+)*(?:resume|cv|r\u00e9sum\u00e9)(?:\s*\(?\d+\)?)?$/i;
  function describe(r, jobs) {
    var linked = jobs.filter(function (j) { return j && (j.resume_id === r.id || r.job_id && j.id === r.job_id); }), stored = lib.storedCompany(r.target_company), posting = postingOf(r);
    var firms = linked.map(function (j) { return same(lib.storedCompany(j.company)); }).filter(function (x, i, all) { return x && all.indexOf(x) === i; });
    // one saved job, or several at one firm, or the one the resume was made for
    var job = firms.length <= 1 ? linked[0] : linked.filter(function (j) { return stored && same(j.company) === same(stored); })[0];
    var company = job ? lib.storedCompany(job.company) : '';
    if (!posting && job) posting = postingOf(job);
    if (!company) {
      var read = posting ? lib.readCompany(posting) : '';
      company = stored && (!posting || same(posting).indexOf(same(stored)) >= 0) ? stored : read;
    }
    var read_ = lib.learned(r.id); if (!posting && read_) posting = read_.posting || '';
    if (!company && posting) company = stored && same(posting).indexOf(same(stored)) >= 0 ? stored : lib.readCompany(posting);
    var role = lib.storedRole(r.target_role) || str(job && job.role), title = str(r.title), t = same(title), label = lib.isLabel(r), auto = label || PLAIN.test(title);
    if (!auto) {     // a title the service made says only what the row already says; anything else is the person's own
      var roles = [r.target_role].concat(linked.map(function (j) { return j.role; })).map(same).filter(Boolean), names = [r.target_company].concat(linked.map(function (j) { return j.company; })).map(same).filter(Boolean);
      auto = roles.some(function (a) { return t === a || names.some(function (b) { return t === a + ' at ' + b || t === a + ' ' + b || t === b + ' ' + a; }); });
      var top = same(textOf(r).split(/\r?\n/).filter(function (l) { return l.trim(); })[0]);
      if (!auto && top && t === top) auto = true;     // a Builder resume is saved under the person's name, which says nothing about the job
    }
    if (r.renamed === true && title) auto = false; else if (r.renamed === false) auto = true;
    if (!role && posting) role = lib.readTitle(posting);
    if (auto && !label && !role && r.renamed !== false && !(top && t === top)) auto = false;      // "My resume", typed by the person, and nothing better is known
    var when = day(r.created_at), about, main, own = null;
    if (auto && !role) { own = lib.ownName(r, { text: textOf(r), tailored: !!(posting || stored || /^tailor/i.test(title)), company: company }); main = own.main; about = own.pending ? '' : own.sub; }
    else if (auto) { main = role; about = company; }
    else { main = title; about = [role, company].filter(function (x) { return x && (' ' + t + ' ').indexOf(' ' + same(x) + ' ') < 0; }).join(' at '); }
    var used = '';
    if (linked.length === 1) used = { applied: 'Applied', interview: 'Interview', offer: 'Offer', rejected: 'Not selected', ghosted: 'No reply', withdrawn: 'Withdrawn' }[linked[0].status] || '';
    else if (linked.length > 1) {
      var n = function (s, w) { var c = linked.filter(function (j) { return j.status === s; }).length; return c ? '\u00a0\u00b7 ' + c + ' ' + w + (c > 1 ? 's' : '') : ''; };
      used = 'Used for ' + linked.length + ' jobs' + n('interview', 'interview') + n('offer', 'offer');
    }
    return { main: main, about: about, when: when, used: used, role: role, company: company, own: !auto, derived: !!own, second: own ? own.sub : '', pending: !!(own && own.pending), full: main + (auto && about ? (own ? ', ' : ' at ') + about : '') };
  }
  /* ---- how long the file stays (account.html, privacy.html, pricing.html): a Pro member's files stay; without Pro a file goes 30 days after it
     was saved; the resume itself stays until the person deletes it, and can still be downloaded. Said only when a file is about to go. ---- */
  function fileLine(r, plan) {
    var made = new Date(r.created_at).getTime(); if (!plan || /^pro/i.test(plan) || isNaN(made)) return '';
    var left = made + KEEP_DAYS * DAY - Date.now(); if (left <= 0 || left > SOON_DAYS * DAY) return '';
    return 'Without Pro, its PDF and Word files are deleted after ' + day(made + KEEP_DAYS * DAY) + '. The resume stays until you delete it.';
  }

  /* ---- the words in the look of the file: name and job title centred, ruled headings, black on white, as on the approved page (12-31) ---- */
  function rich(host, text) { text.split(/\*\*/).forEach(function (part, i, all) { if (part) host.append(i % 2 && i < all.length - 1 ? el('b', '', part) : part); }); return host; }
  function sheet(text, max, letter) {
    var page = el('div', 'svr-sheet' + (letter ? ' svr-sheet--letter' : '')), lines = text.replace(/\r\n?/g, '\n').split('\n'), n = 0, body = false;
    for (var i = 0; i < lines.length && n < (max || 2000); i++) {
      var raw = lines[i].replace(/^\s*#{1,6}\s+/, ''), line = raw.trim(); if (!line) continue; n++;
      var bare = line.replace(/\*\*/g, ''), caps = bare === bare.toUpperCase() && /[A-Z\u00c0-\u00de]{3}/.test(bare), bullet = /^[-*\u2022\u25cf\u25aa]\s+(\S.*)$/.exec(line), parts = raw.split(/\t+/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (letter && !(n === 1 && caps)) { page.append(rich(el('p'), line)); continue; }
      if (n === 1) { page.append(el('p', 'svr-sheet__name', bare)); continue; }
      if (!body && n < 6 && !bullet && (caps && /[|\u00b7]/.test(bare) || /@|\||\d{3}/.test(bare) || caps && n === 2 && !/^(?:PROFESSIONAL |CAREER |WORK )?(?:SUMMARY|PROFILE|OBJECTIVE|EXPERIENCE|EDUCATION|SKILLS)\b/.test(bare))) { page.append(el('p', caps ? 'svr-sheet__role' : 'svr-sheet__contact', bare)); continue; }
      if (n === 2 && !caps && !bullet && bare.length < 60 && !/[.!?:]$/.test(bare) && !/\t/.test(raw)) { page.append(el('p', 'svr-sheet__role', bare)); continue; }      // the job title under the name
      if (caps && !bullet && bare.length < 60 && !/\t/.test(raw)) { page.append(el('h3', 'svr-sheet__head', bare)); body = true; continue; }
      body = true;
      if (bullet) { page.append(rich(el('p', 'svr-sheet__item'), bullet[1])); continue; }
      if (parts.length === 2) { var row = el('p', 'svr-sheet__job'); row.append(rich(el('span'), parts[0]), el('span', 'svr-sheet__when', parts[1])); page.append(row); continue; }
      page.append(rich(el('p', /^\*\*[^*]+\*\*$/.test(line) ? 'svr-sheet__post' : ''), line));
    }
    return page;
  }
  // The whole first page in the picture: letters of the approved size, smaller step by step while the words do not fit, never smaller than a file's own small print (SIZES, in hundredths of the
  // page's width). What still does not fit is on the next page of the file too. It runs before the page is painted, once, when the picture has its place.
  var SIZES = [2.35, 2.24, 2.13, 2.02, 1.91, 1.8, 1.7], sizer = root.ResizeObserver ? new root.ResizeObserver(function (seen) { seen.forEach(function (e) { var s = e.target; if (!s.isConnected || s.clientWidth) sizer.unobserve(s); if (s.clientWidth) fit(s); }); }) : null;
  function fit(s) { for (var i = 0; i < SIZES.length; i++) { s.style.fontSize = SIZES[i] + 'cqw'; if (s.scrollWidth <= s.clientWidth + 1) return; } }
  // the first page, drawn from the words. No words yet: grey lines. No words at all: it says so.
  function picture(text, waiting, letter) {
    var box = el('span', 'svr-pic'); box.setAttribute('aria-hidden', 'true');
    if (text.trim()) { var page = sheet(text, letter ? 16 : 90, letter); box.append(page); if (sizer) sizer.observe(page); } else box.append(waiting ? blank() : nothing());
    return box;
  }
  function blank() { var i = 0, b = el('span', 'svr-pic__blank'); for (; i < 14; i++) b.append(el('i')); return b; }
  function nothing() { return el('span', 'svr-pic__none', 'There is no preview for this one.'); }

  /* ---- the menu of a card. items: { act, words, format, href, bad } ---- */
  function menu(label, items) {
    var wrap = el('span', 'svr-menu'), b = button('svr-btn svr-btn--icon', '', 'menu'), list = el('span', 'svr-menu__list');
    b.setAttribute('aria-label', label); b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); var dots = el('span', 'svr-dots'); dots.setAttribute('aria-hidden', 'true'); b.append(dots);
    list.setAttribute('role', 'menu'); list.hidden = true;
    items.forEach(function (x) { var i = x.href ? el('a', 'svr-menu__item', x.words) : button('svr-menu__item' + (x.bad ? ' svr-menu__item--bad' : ''), x.words); if (x.href) i.href = x.href; i.dataset.act = x.act; i.setAttribute('role', 'menuitem'); i.tabIndex = -1; if (x.format) i.dataset.format = x.format; list.append(i); });
    wrap.append(b, list); return wrap;
  }

  function mount(host, given) {
    var o = {}, k, uid = 'svr' + (++count), dead = false, all = [], rows = {}, opened = false, fresh = true, query = '', picking = false, picked = {}, gone = {}, kept = {}, own = {}, win = null, toast = null, listed = [];
    for (k in given) o[k] = given[k];
    var box = el('div', 'svr'), sr = el('p', 'svr-sr'), top = el('div', 'svr-top' + (given.bar ? ' svr svr-top--page' : '')), body = el('div', 'svr-body'), tail = el('div', 'svr-tail'), bar = el('div', 'svr-bar'), float = el('div', 'svr-toast');
    sr.setAttribute('role', 'status'); bar.hidden = true; float.hidden = true; float.setAttribute('role', 'status');
    box.append(body, tail, bar, float, sr); if (given.bar) given.bar.replaceChildren(top); else box.prepend(top);
    host.append(box); var roomy = root.matchMedia('(min-width:1100px)'); function most() { return roomy.matches ? 7 : 5; }      // the tile stands at the end of the second row, on a phone of the third
    function say(line) { sr.textContent = ''; setTimeout(function () { sr.textContent = line; }, 30); }
    function can(name) { return typeof o[name] === 'function'; }

    /* the bar on top: stays the same node, so the search field keeps its place and its cursor */
    var title = el('h2', 'svr-title'), tally = el('span', 'svr-count'), find = el('label', 'svr-find'), field = el('input');
    field.type = 'search'; field.placeholder = 'Search your resumes'; field.setAttribute('aria-label', 'Search your resumes by job or company'); field.autocomplete = 'off'; field.maxLength = 80;
    find.append(field); var names = el('div', 'svr-top__name'); names.append(title, tally); top.append(names, find);
    field.addEventListener('input', function () { query = field.value; draw(); say(listed.length ? many(listed.length) + ' found' : 'Nothing found'); });

    function sorted() {
      var seen = {}, out = (Array.isArray(o.resumes) ? o.resumes : []).filter(function (r) { if (!r || r.id === undefined || r.id === null || gone[r.id] || seen[r.id]) return false; seen[r.id] = 1; return true; });
      return out.map(function (r, i) { return [r, new Date(r.created_at).getTime() || 0, i]; }).sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; }).map(function (x) { return x[0]; });
    }
    function byId(id) { for (var i = 0; i < all.length; i++) if (all[i].r.id === id) return all[i]; return null; }
    function prepare() {
      var jobs = Array.isArray(o.jobs) ? o.jobs : [], keys = {}, list = sorted().map(function (r) { if (own[r.id]) r = Object.assign({}, r, { title: own[r.id].name, renamed: true }); return { r: r, d: describe(r, jobs) }; });
      function tell(x) { return [x.d.main, x.d.about, x.d.when].join('\n').toLowerCase(); }
      function twins(change) { keys = {}; list.forEach(function (x) { (keys[tell(x)] = keys[tell(x)] || []).push(x); }); Object.keys(keys).forEach(function (key) { if (keys[key].length > 1) keys[key].forEach(change); }); }
      twins(function (x) { x.d.when = day(x.r.created_at, true); });                                       // same name, same day: the time tells them apart
      twins(function (x, i, group) { x.d.when += (x.d.when ? '\u00a0\u00b7 ' : '') + 'copy ' + (group.length - i); });   // same minute: a number does
      list.forEach(function (x, i) {
        x.d.file = fileLine(x.r, str(o.plan)); x.d.letter = !!(letterOf(x.r) || x.r.has_letter);
        x.find = fold([x.d.main, x.d.about, x.d.role, x.d.company, x.d.when].join(' '));
        x.lead = i === 0; x.line = i >= most() || !!fold(query);      // line: an older one, and one that was searched for, is a line with a small page
        x.sig = JSON.stringify([x.d, x.lead, x.line, (secondOf(x) || {}).words, list.length > 1, x.r.score, !!x.r.waiting, textOf(x.r).length, textOf(x.r).slice(0, 2500), letterOf(x.r).slice(0, 800), can('restore')]);
      });
      all = list;
      Object.keys(picked).forEach(function (id) { if (!byIdText(id)) delete picked[id]; });
    }
    function byIdText(id) { for (var i = 0; i < all.length; i++) if (String(all[i].r.id) === id) return all[i]; return null; }

    /* ---- one resume: the same parts, as a card of the shelf or as a line (svr-row--line) ---- */
    function costs() { return str(can('cost') ? o.cost() : o.cost); }
    function secondOf(x) { return can('second') && o.second(x.r.id) || null; }
    function short(x) { var y = ', ' + new Date().getFullYear(); return x.d.when.split(y).join(''); }      // "Dec 27"; another year stays
    function forAll(x) {      // everything that can be done with it, but opening it
      var l = [], more = secondOf(x), D = can('download'), L = x.d.letter;
      if (can('tailorAgain') && x.line) l.push({ act: 'tailor', words: 'Use for another job' });
      if (D) l.push({ act: 'download', words: 'Download PDF', format: 'pdf' }, { act: 'download', words: 'Download Word', format: 'docx' });
      if (can('edit')) l.push({ act: 'edit', words: 'Edit', href: '#edit/' + encodeURIComponent(x.r.id) });
      if (can('rename')) l.push({ act: 'rename', words: 'Rename' });
      if (L) l.push({ act: 'letter', words: 'Cover letter' });
      if (more) l.push({ act: 'second', words: more.words });
      if (can('remove') && all.length > 1) l.push({ act: 'pick', words: 'Select' });      // several at once: starts with this one, ends with Done
      if (can('remove')) l.push({ act: 'delete', words: 'Delete', bad: true });
      return l;
    }
    function nameLines(x) {
      var box = el('div', 'svr-who'), sub = el('p', 'svr-sub');
      box.dataset.act = 'open';      // for the mouse; the picture before it is the real button
      box.append(el('h3', 'svr-name' + (x.d.pending ? ' name-wait' : ''), x.d.main));
      if (x.d.about) { var job = el('p', 'svr-job'); if (!x.d.derived && !x.line) job.append('For '); job.append(el('span', 'svr-firm', x.d.about)); box.append(job); }
      sub.append(el('span', 'svr-day', short(x))); if (x.lead) sub.append(el('span', 'svr-new', 'Newest')); if (x.d.used) sub.append(el('span', 'svr-used', x.d.used));
      box.append(sub); return box;
    }
    function fill(row, x) {
      var n = row.node, id = uid + '-' + (++count), open = button('svr-open', null, 'open'), tick = el('label', 'svr-tick'), cb = el('input'), side = el('div', 'svr-side'), more = el('div', 'svr-more'), note = el('div', 'svr-note'), foot = el('div', 'svr-foot'), who = x.d.full + ', ' + x.d.when, words = textOf(x.r), key = (x.r.waiting ? '1' : '0') + (x.line ? 'line' : 'card') + words, score = x.r.score;
      row.sig = x.sig; row.x = x; n.classList.toggle('svr-row--line', x.line);
      cb.type = 'checkbox'; cb.checked = !!picked[x.r.id]; cb.setAttribute('aria-label', 'Select ' + who); tick.append(cb);
      var filed = !x.line && files(), late = filed && row.key === '1card' && row.pic && !x.r.waiting;      // late: the words came after the picture was asked for. It stays
      if (late) { row.key = key; if (row.pic.__none) words_(row.pic, x); }
      if (row.key !== key) { row.key = key; row.seen = false; row.pic = picture(x.line || filed ? '' : words, x.line || x.r.waiting || filed); if (filed && !x.r.waiting) remembered(row.pic, x.r); }      // the same words keep their picture. A line gets its words once it is on the screen
      open.append(row.pic); open.setAttribute('aria-label', 'Open ' + who); open.id = id;
      if (typeof score === 'number' && score >= 0 && score <= 100) {
        var ring = el('span', 'g-ring svr-score', String(Math.round(score))); ring.style.setProperty('--p', score); if (score < 60) ring.style.setProperty('--c', '#c98216');
        ring.setAttribute('role', 'img'); ring.setAttribute('aria-label', 'Score ' + Math.round(score) + ' of 100'); more.append(ring);
      }
      if (can('tailorAgain')) { var go = button('svr-btn svr-btn--go', 'Use for another job', 'tailor'); go.setAttribute('aria-label', 'Use for another job: ' + who); side.append(go); }
      var all_ = forAll(x); if (all_.length) more.append(menu('More for ' + who, all_));
      note.hidden = true; if (x.d.file) foot.append(el('p', 'svr-file', x.d.file)); foot.append(note);
      n.replaceChildren(tick, open, nameLines(x), more, side, foot); n.setAttribute('aria-labelledby', id); look(row);
    }

    /* ---- the pictures: a card asks for its file, and a line draws its words, only when it comes near the screen ---- */
    var waits = [], asking_ = 0, stuck = false, eye = root.IntersectionObserver ? new root.IntersectionObserver(function (seen) { seen.forEach(function (e) { var row = e.target.__row; if (e.isIntersecting && row && !row.seen) { eye.unobserve(e.target); near(row); } }); }, { rootMargin: ROOM + 'px 0px' }) : null;
    function look(row) { if (row.seen) return; if (eye) { eye.unobserve(row.node); eye.observe(row.node); } else near(row); }
    function near(row) {
      row.seen = true; var x = row.x, words = textOf(x.r);
      if (x.line) { if (words.trim()) row.pic.replaceChildren(sheet(words, 40)); else if (!x.r.waiting) row.pic.replaceChildren(nothing()); return; }
      if (files()) { if (stuck && !row.pic.__kept) words_(row.pic, x); waits.push(row); nextPage(); }
    }
    function files() { return can('page') && !!root.ATSPaper; }
    // there is no file to show: the words instead of the empty page
    function words_(pic, x) { var b = pic.querySelector('.svr-pic__blank'); pic.__none = true; if (b && !x.r.waiting && !pic.querySelector('.svr-pic__file.is-in')) b.replaceWith(picture(textOf(x.r), false).firstChild); }
    // the page of the last visit, from the first moment
    function remembered(pic, r) { var page = o.pictures && o.pictures.take(r.id, stampOf(r)); if (!page) return; var over = el('span', 'svr-pic__file is-in'); over.append(page); pic.append(over); pic.__kept = true; }
    // the file's own first page over the empty one, in the same place, once. No file, or one that can't be drawn: the words. It goes only into the picture it was asked for.
    // No answer after 8 seconds: the words, in this card and in all that wait behind it, and the next one is asked for. A file that still comes takes their place, once.
    // A remembered page stays as it is: the file is still asked for, so opening and downloading are as quick as before, and what is drawn now is what the next visit shows.
    function nextPage() {
      if (asking_ > 1 || dead) return; var row = waits.shift(); if (!row) return; var pic = row.pic; if (rows[row.id] !== row || pic.__asked) return nextPage();
      pic.__asked = true; asking_++; var held = true, clock = setTimeout(function () { stuck = true; no(); waits.forEach(function (w) { if (!w.pic.__kept) words_(w.pic, w.x); }); free_(); }, PATIENCE);
      function free_() { clearTimeout(clock); if (held) { held = false; asking_--; nextPage(); } }
      function no() { if (!pic.__kept) words_(pic, row.x); }
      settle(function () { return o.page(row.id); }).then(function (a) {
        var pdf = a.ok && a.value && a.value.resume_pdf_base64; if (dead || row.pic !== pic) return; if (!pdf) return no();
        var over = el('span', 'svr-pic__file'), of = row.x.r; pic.append(over);
        return root.ATSPaper.pages(over, { pdf: pdf, label: 'Your resume', first: true, small: true }).then(function (b) {
          if (!b.ok) { over.remove(); return no(); } stuck = false; var page = over.querySelector('canvas'); if (o.pictures && page && !of.waiting && !dead && row.pic === pic) o.pictures.put(of.id, stampOf(of), page);
          if (pic.__kept) over.remove(); else over.classList.add('is-in');
        });
      }).then(free_, free_);
    }
    function rowFor(x) {
      var row = rows[x.r.id];
      if (!row) { row = rows[x.r.id] = { id: x.r.id, node: el('li', 'svr-row'), hold: 0, sig: '' }; row.node.__row = row; }
      if (row.sig !== x.sig) {
        if (row.hold) row.late = true;       // someone is typing a name here, or a file is on its way: wait until that is over
        else { var had = row.node.contains(document.activeElement) && document.activeElement, act = had && had.dataset.act, form = had && had.dataset.format; fill(row, x); if (act) { var back = row.node.querySelector('[data-act="' + act + '"]' + (form ? '[data-format="' + form + '"]' : '')); if (back) back.focus({ preventScroll: true }); } }
      }
      row.x = x;
      return row;
    }
    function free(row) { row.hold = Math.max(0, row.hold - 1); if (!row.hold && row.late && !dead) { row.late = false; draw(); } }

    /* ---- the whole list ---- */
    var list = el('ul', 'svr-list'), shelf = el('div', 'svr-shelf'), older = el('section', 'svr-older'), pile = null, scroller = null, tile = null, state = ''; shelf.append(list, older); older.hidden = true; list.setAttribute('role', 'list');
    // the last tile of the shelf
    function newTile() {
      if (!can('tailorNew')) return null; if (!tile) { tile = el('li', 'svr-tile'); var b = button('svr-new-one', null, 'new'), plus = el('i', '', '+'); plus.setAttribute('aria-hidden', 'true'); b.dataset.pay = 'covered'; b.append(plus, el('b', '', 'Tailor a new one'), el('span', '', 'Paste a job. Ready in about a minute.'), el('span', 'svr-cost')); tile.append(b); }
      var c = tile.querySelector('.svr-cost'); c.textContent = costs(); c.hidden = !c.textContent; return tile;
    }
    // puts nodes in this order and nothing else, without touching the ones that stand right
    function inOrder(host_, nodes) { nodes.forEach(function (n, i) { if (host_.children[i] !== n) host_.insertBefore(n, host_.children[i] || null); }); while (host_.children.length > nodes.length) host_.lastElementChild.remove(); }
    function month(x) { var d = new Date(x.r.created_at); return isNaN(d) || !x.r.created_at ? 'No date' : d.toLocaleDateString('en-US', d.getFullYear() === new Date().getFullYear() ? { month: 'long' } : { month: 'long', year: 'numeric' }); }
    // the older ones. shut: a stack to press. open: lines by month with a scroll of their own. found: the lines a search found
    function drawOlder(items, found) {
      older.hidden = !items.length; if (!items.length) { older.replaceChildren(); pile = scroller = null; return; }
      var many_ = many(items.length).replace(' ', ' older '), show_ = found || opened; older.setAttribute('aria-label', found ? 'Resumes found' : 'Older resumes'); older.classList.toggle('is-open', show_);
      if (!show_) {
        scroller = null; if (!pile || !pile.isConnected) { pile = button('svr-pile', null, 'older'); pile.setAttribute('aria-expanded', 'false'); pile.append(el('span', 'svr-minis'), el('b'), el('span', 'svr-pile__open', 'Open')); older.replaceChildren(pile); }
        pile.children[1].textContent = many_; var key = items.slice(0, 3).map(function (x) { return x.r.id + textOf(x.r).length; }).join(); if (pile.dataset.key !== key) { pile.dataset.key = key; pile.firstChild.replaceChildren.apply(pile.firstChild, items.slice(0, 3).map(function (x) { return picture(textOf(x.r), true); })); }
        return;
      }
      pile = null; if (!scroller) { scroller = el('div', 'svr-lines'); older.replaceChildren(scroller); }
      var head = older.querySelector('.svr-older__head'); if (found && head) head.remove(); if (!found && !head) { head = el('div', 'svr-older__head'); var shut_ = button('svr-link', 'Stack them again', 'older'); shut_.setAttribute('aria-expanded', 'true'); head.append(el('h3'), shut_); older.prepend(head); }
      if (head && !found) head.firstChild.textContent = many_;
      var groups = [], last = null; items.forEach(function (x) { var m = found ? '' : month(x); if (!last || last.m !== m) groups.push(last = { m: m, items: [] }); last.items.push(x); });
      var had = {}; [].forEach.call(scroller.children, function (g) { had[g.dataset.month] = g; });
      inOrder(scroller, groups.map(function (g) {
        var part = had[g.m]; if (!part) { part = el('section', 'svr-month'); part.dataset.month = g.m; var id = uid + '-m' + (++count); if (g.m) { var h = el('h4', '', g.m); h.id = id; part.append(h); part.setAttribute('aria-labelledby', id); } var u = el('ul'); u.setAttribute('role', 'list'); part.append(u); }
        inOrder(part.querySelector('ul'), g.items.map(function (x) { return rowFor(x).node; })); return part;
      }));
    }
    function show(name, make) { if (state === name) return; state = name; body.replaceChildren(make()); }
    function firstStep() {
      var e = el('div', 'svr-empty'), words = el('div'), go = el('a', 'svr-btn svr-btn--main', 'Upload my resume'); go.href = '/tailor/';
      words.append(el('h3', '', 'Tailor your first resume'), el('p', '', 'Upload your resume and add the job posting. You get a PDF and a Word file made for that job.'), go);
      var free = el('p', 'svr-empty__note', 'No resume yet? '), make = el('a', '', 'Build one free'); make.href = '/builder/'; free.append(make); words.append(free);      // the free builder, for who has nothing to upload
      e.append(words, picture('', true)); return e;
    }
    function draw() {
      if (dead) return;
      var loading = !Array.isArray(o.resumes), broken = !!o.failed;
      if (!loading && !broken) prepare(); else all = [];
      var total = Math.max(all.length, (Number(o.total) || 0) - Object.keys(gone).length), q = fold(query).split(' ').filter(Boolean), searchable = all.length >= SEARCH_FROM;
      if (!searchable && query) { query = ''; field.value = ''; q = []; }
      title.textContent = o.heading === undefined ? 'Your resumes' : o.heading; title.hidden = !title.textContent;
      tally.textContent = all.length ? total + ' saved' : ''; tally.hidden = !all.length || can('told'); if (can('told') && !loading && !broken) o.told(total);
      find.hidden = !searchable; if (all.length < 2) picking = false;
      roomy.onchange = draw; top.hidden = (!title.textContent || title.hidden) && tally.hidden && find.hidden;
      box.classList.toggle('is-picking', picking); box.classList.toggle('is-finding', q.length > 0);
      listed = all.filter(function (x) { return q.every(function (w) { return x.find.indexOf(w) >= 0; }); });
      if (broken) show('broken', function () {
        var e = el('div', 'svr-empty svr-empty--words'), words = el('div'); e.setAttribute('role', 'alert'); words.append(el('h3', '', 'We could not load your resumes'), el('p', '', 'They are still saved. Check your connection and try again.'));
        words.append(button('svr-btn svr-btn--main', 'Try again', 'reload')); e.append(words); return e;
      });
      else if (loading) show('loading', function () { var e = el('div', 'svr-wait'); e.setAttribute('aria-busy', 'true'); for (var i = 0; i < 4; i++) { var w = el('div', 'svr-row svr-row--wait'); w.append(picture('', true), el('i'), el('i')); e.append(w); } e.append(el('span', 'svr-sr', 'Loading your resumes')); return e; });
      else if (!all.length) show('empty', firstStep);
      else if (!listed.length) { state = ''; show('none', function () { var e = el('div', 'svr-none'); e.append(el('p', '', 'No resume matches \u201c' + str(query) + '\u201d.'), button('svr-link', 'Clear search', 'clear')); return e; }); }
      else {
        show('list', function () { return shelf; });
        var cards = q.length ? [] : listed.slice(0, most()), nodes = cards.map(function (x) { return rowFor(x).node; });
        var t = !q.length && !picking && newTile(); if (t) nodes.push(t); inOrder(list, nodes); list.hidden = !nodes.length;
        drawOlder(q.length ? listed : listed.slice(most()), q.length > 0);
        listed.forEach(function (x) { var row = rows[x.r.id], n = row && row.node; if (!n || !n.isConnected) return;
          n.classList.toggle('svr-row--new', x.lead); n.classList.toggle('is-picked', picking && !!picked[x.r.id]); var cb = n.querySelector('.svr-tick input'); if (cb) cb.checked = !!picked[x.r.id];
          n.querySelectorAll('.svr-side, .svr-more, .svr-foot').forEach(function (part) { part.inert = picking; });
        });
        Object.keys(rows).forEach(function (id) { if (!byIdText(id)) { if (eye) eye.unobserve(rows[id].node); delete rows[id]; } });
      }
      tail.replaceChildren();
      drawBar();
      if (win) win.refresh();
    }
    function pickedIds() { return all.filter(function (x) { return picked[x.r.id]; }).map(function (x) { return x.r.id; }); }
    function drawBar() {
      var ids = pickedIds(), pool = listed.length, every = pool > 0 && listed.every(function (x) { return picked[x.r.id]; });
      bar.hidden = !picking; if (!picking) { bar.replaceChildren(); return; }
      if (!bar.firstChild) bar.append(el('span', 'svr-bar__n'), button('svr-link', '', 'every'), button('svr-btn', 'Done', 'unpick'), button('svr-btn svr-btn--bad', '', 'delete-picked'));
      bar.children[0].textContent = ids.length ? ids.length + ' selected' : 'Choose the resumes to delete';
      bar.children[1].textContent = every ? 'Clear' : 'Select all ' + pool;
      bar.children[3].textContent = 'Delete' + (ids.length ? ' ' + ids.length : ''); bar.children[3].disabled = !ids.length;
    }

    /* ---- things a person does ---- */
    function noteOn(note, line, again) {
      note.replaceChildren(); note.hidden = !line; if (!line) { note.removeAttribute('role'); return; }
      note.setAttribute('role', 'alert'); note.append(el('span', '', line)); if (again) { var b = button('svr-link', 'Try again'); b.onclick = function (e) { e.stopPropagation(); again(); }; note.append(b); }
    }
    var KIND = { pdf: 'PDF', docx: 'Word file', 'letter-pdf': 'letter PDF', 'letter-docx': 'letter Word file' };
    // the server answered, but without this PDF: its own words, never "the download failed"
    function noPdf(e, format) {
      if (!e || e.message !== 'no file' || !/pdf$/.test(format)) return '';
      var F = root.ATSFileNames, a = e.answer; if (format === 'pdf' && a && a.pdf_notice && F && F.lateNote) return F.lateNote(a);
      return 'The ' + KIND[format] + ' can\u2019t be made right now. You can download the Word file instead.';
    }
    function download(x, format, b, note, row) {
      if (b.getAttribute('aria-disabled') === 'true') return;
      b.style.minWidth = b.offsetWidth + 'px'; b.setAttribute('aria-disabled', 'true'); b.classList.add('is-busy'); noteOn(note, ''); if (row) row.hold++;
      say('Getting your ' + KIND[format]);
      return settle(function () { return o.download(x.r.id, format); }).then(function (a) {
        b.removeAttribute('aria-disabled'); b.classList.remove('is-busy'); b.style.minWidth = '';
        if (dead) return;
        if (a.ok) say('Your ' + KIND[format] + ' is downloaded');
        else noteOn(note, (offline() ? 'You\u2019re offline. ' : '') + (noPdf(a.error, format) || 'The ' + KIND[format] + ' did not download. Your resume is still saved.'), function () { download(x, format, b, note, row); });
        if (row) free(row);
      });
    }
    // the name turns into a field in its own place; a name that was not saved stays in the field
    function renameIn(place, x, done) {
      if (place.querySelector('.svr-rename')) { place.querySelector('input').focus(); return; }
      var f = el('form', 'svr-rename'), i = el('input'), ok = button('svr-btn svr-btn--navy', 'Save'), no = button('svr-btn', 'Cancel'), note = el('p', 'svr-note'), busy = false;
      i.type = 'text'; i.maxLength = 120; i.value = x.d.main.slice(0, 120); i.setAttribute('aria-label', 'Name of this resume'); i.autocomplete = 'off'; ok.type = 'submit'; note.hidden = true;
      f.append(i, ok, no, note); place.classList.add('is-naming'); place.append(f); i.focus(); i.select();
      function end(changed) { f.remove(); place.classList.remove('is-naming'); done(changed); }
      no.onclick = function (e) { e.stopPropagation(); if (!busy) end(false); };
      f.addEventListener('click', function (e) { e.stopPropagation(); });
      f.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!busy) end(false); } });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation(); if (busy) return;
        var name = str(i.value); if (!name || name === x.d.main) return end(false);
        busy = true; i.readOnly = true; ok.textContent = 'Saving'; ok.setAttribute('aria-disabled', 'true'); noteOn(note, '');
        settle(function () { return o.rename(x.r.id, name); }).then(function (a) {
          busy = false; i.readOnly = false; ok.textContent = 'Save'; ok.removeAttribute('aria-disabled'); if (dead) return;
          if (a.ok) { own[x.r.id] = { name: name, was: str(x.r.title) }; say('Renamed to ' + name); end(true); return; }
          noteOn(note, (offline() ? 'You\u2019re offline. ' : '') + 'The new name was not saved. Try again.'); if (f.isConnected) i.focus();
        });
      });
    }
    function focusRow(id, act) { var row = rows[id], b = row && row.node.querySelector('[data-act="' + (act || 'open') + '"]'), m = b && b.closest('.svr-menu__list'); if (m) b = m.previousElementSibling; if (b && b.isConnected) b.focus({ preventScroll: true }); }

    /* ---- delete: undo when the page can put it back, else a question first; several at once always ask ---- */
    function ask(x, ids, then) {
      var d = el('dialog', 'svr svr-ask'), h = el('h2', '', ids.length > 1 ? 'Delete ' + many(ids.length) + '?' : 'Delete this resume?'), line = el('p'), acts = el('div', 'svr-ask__acts'), no = button('svr-btn', ids.length > 1 ? 'Keep them' : 'Keep it'), yes = button('svr-btn svr-btn--bad', 'Delete' + (ids.length > 1 ? ' ' + ids.length : ''));
      if (ids.length === 1) { line.append(el('b', '', x.d.full), ', ' + x.d.when + '. '); }
      line.append(can('restore') ? 'You can undo this for 10 seconds.' : 'This can\u2019t be undone.');
      h.id = uid + '-ask'; d.setAttribute('aria-labelledby', h.id); acts.append(no, yes); d.append(h, line, acts); document.body.append(d);
      no.onclick = function () { d.close(); }; yes.onclick = function () { d.returnValue = 'yes'; d.close('yes'); };
      d.addEventListener('close', function () { var go = d.returnValue === 'yes'; d.remove(); if (go) then(); });
      d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
      asking = d; d.showModal(); no.focus();
    }
    var asking = null;
    function wantDelete(ids, x) {
      if (!ids.length) return;
      var go = function () { if (win) win.close(); remove(ids); };
      if (ids.length === 1 && can('restore')) go(); else ask(x, ids, go);
    }
    function remove(ids) {
      var first = byId(ids[0]), one = first ? first.d.main : 'Resume', after = null; for (var i = 0; i < listed.length; i++) if (ids.indexOf(listed[i].r.id) >= 0) { for (var j = i + 1; j < listed.length && ids.indexOf(listed[j].r.id) >= 0; j++); after = (listed[j] || listed[i - 1] || {}).r; break; }
      ids.forEach(function (id) { var row = rows[id]; if (row) { row.node.classList.add('is-going'); row.node.inert = true; row.hold++; } });
      hush(); say('Deleting');
      return settle(function () { return o.remove(ids.slice()); }).then(function (a) {
        if (dead) return;
        var done = a.value && Array.isArray(a.value.deleted) ? ids.filter(function (id) { return a.value.deleted.indexOf(id) >= 0; }) : a.ok ? ids : [], left = ids.filter(function (id) { return done.indexOf(id) < 0; });
        ids.forEach(function (id) { var row = rows[id]; if (row) { row.node.classList.remove('is-going'); row.node.inert = false; row.hold = Math.max(0, row.hold - 1); } });
        done.forEach(function (id) { (o.resumes || []).forEach(function (r) { if (r.id === id) kept[id] = r; }); if (byId(id)) kept[id] = kept[id] || byId(id).r; gone[id] = 1; delete picked[id]; });
        if (!left.length) picking = false;
        draw();
        if (after && !left.length) focusRow(after.id);
        if (left.length) { tell(done.length ? done.length + ' of ' + ids.length + ' were deleted. The rest are still here.' : (offline() ? 'You\u2019re offline. ' : '') + (ids.length > 1 ? 'They were not deleted.' : 'It was not deleted.') + ' Nothing was lost.', 'Try again', function () { remove(left); }); return; }
        if (can('restore')) tell(done.length > 1 ? many(done.length) + ' deleted' : [one, ' deleted'], 'Undo', function () { undo(a.value, done, one); }, UNDO);
        else tell(done.length > 1 ? many(done.length) + ' deleted' : [one, ' deleted'], '', null, 5000);
      });
    }
    function undo(answer, ids, one) {
      tell('Bringing it back', '', null);
      settle(function () { return o.restore(answer, ids); }).then(function (a) {
        if (dead) return;
        if (!a.ok) {
          var rest = a.value && Array.isArray(a.value.left) && a.value.left.length < ids.length ? a.value.left : null, again = answer;
          if (rest) { var missing = rest.map(function (r) { return r.id; }); ids.filter(function (id) { return missing.indexOf(id) < 0; }).forEach(back); ids = missing; again = Object.assign({}, answer, { backup: rest }); draw(); }
          tell((ids.length > 1 ? many(ids.length) + ' did' : 'It did') + ' not come back yet.', 'Try again', function () { undo(again, ids, one); }); return;
        }
        ids.forEach(back); draw(); tell(ids.length > 1 ? many(ids.length) + ' are back' : [one, ' is back'], '', null, 4000); focusRow(ids[0]);
      });
    }
    function back(id) { delete gone[id]; if (kept[id] && !(o.resumes || []).some(function (r) { return r.id === id; })) o.resumes = (o.resumes || []).concat(kept[id]); delete kept[id]; }
    function hush() { if (toast) { clearTimeout(toast.timer); toast = null; } float.hidden = true; float.replaceChildren(); }
    // a small note at the bottom of the screen: nothing on the page moves for it, and it waits while someone is on it
    // [name, words]: a very long name is cut on the screen only, a screen reader gets all of it
    function said(line) {
      if (typeof line === 'string') return el('span', '', line);
      var name = line[0]; if (name.length <= 60) return el('span', '', name + line[1]);
      var s = el('span'), seen = el('span', '', name.slice(0, 57).replace(/\s+\S*$/, '') + '\u2026' + line[1]); seen.setAttribute('aria-hidden', 'true'); s.append(seen, el('span', 'svr-sr', name + line[1])); return s;
    }
    function tell(line, word, act, ms) {
      hush(); var t = toast = {}; float.append(said(line));
      if (word) { var b = button('svr-toast__btn', word); b.onclick = function () { hush(); act(); }; float.append(b); }
      if (!ms || word) { var x = button('svr-toast__x', ''); x.setAttribute('aria-label', 'Close'); x.append(icon(CLOSE)); x.onclick = hush; float.append(x); }
      float.hidden = false;
      function run() { clearTimeout(t.timer); if (ms) t.timer = setTimeout(function () { if (toast === t) hush(); }, ms); }
      float.onmouseenter = float.onfocusin = function () { clearTimeout(t.timer); }; float.onmouseleave = float.onfocusout = function () { if (toast === t) run(); };
      run();
    }

    /* ---- the window ---- */
    function openOne(id, first) {
      var x = byId(id); if (!x) return; if (win) win.close();
      var d = el('dialog', 'svr svr-win'), head = el('header', 'svr-win__head'), who = el('div', 'svr-win__who'), h = el('h2', 'svr-win__name'), sub = el('p', 'svr-sub'), close = button('svr-btn svr-btn--icon svr-win__x', ''), tabs = el('div', 'svr-tabs'), papers = el('div', 'svr-win__papers'), side = el('div', 'svr-win__side'), note = el('div', 'svr-note'), file = el('p', 'svr-file');
      var now = first === 'letter' ? 'letter' : 'resume', turn = 0, details = null, failed = false, parts = {}, timers = [], me, shut = false;
      h.id = uid + '-win'; d.setAttribute('aria-labelledby', h.id); close.setAttribute('aria-label', 'Close'); close.append(icon(CLOSE)); note.hidden = true;
      who.append(h, sub); head.append(who); d.append(close);
      tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Resume and letter');
      [['resume', 'Resume'], ['letter', 'Cover letter']].forEach(function (p) {
        var t = button('svr-tab', p[1]), panel = el('div', 'svr-paper'), paper = el('div', 'svr-paper__in'), line = el('div', 'svr-paper__say');
        t.id = uid + '-t-' + p[0]; panel.id = uid + '-p-' + p[0]; t.setAttribute('role', 'tab'); t.setAttribute('aria-controls', panel.id); panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', t.id); panel.tabIndex = 0; line.hidden = true;
        t.onclick = function () { pick(p[0]); }; panel.append(line, paper); tabs.append(t); papers.append(panel); parts[p[0]] = { tab: t, panel: panel, paper: paper, line: line, drawn: '' };
      });
      tabs.addEventListener('keydown', function (e) { if (/^Arrow(?:Left|Right)$/.test(e.key) && !parts.letter.tab.hidden) { e.preventDefault(); pick(now === 'resume' ? 'letter' : 'resume'); parts[now].tab.focus(); } });
      var acts = el('div', 'svr-acts'), cost = el('p', 'svr-cost');
      if (can('tailorAgain')) { var go = button('svr-btn svr-btn--main', 'Use for another job', 'tailor'); go.setAttribute('data-pay', 'covered'); side.append(go, cost); }
      if (can('download')) [['PDF', 'pdf'], ['Word', 'docx']].forEach(function (f) { var b = button('svr-btn', f[0], 'download'); b.dataset.format = f[1]; acts.append(b); });
      if (can('edit')) { var a = el('a', 'svr-btn', 'Edit'); a.href = '#edit/' + encodeURIComponent(id); a.dataset.act = 'edit'; acts.append(a); }
      if (can('rename')) acts.append(button('svr-btn', 'Rename', 'rename'));
      side.append(acts, note, file); if (can('remove')) side.append(button('svr-link svr-win__del', 'Delete', 'delete'));
      d.append(tabs, papers, head, side, close); document.body.append(d);

      function words() {
        x = byId(id) || x; h.textContent = x.d.main; sub.replaceChildren(); if (x.d.about) { var f_ = el('span', 'svr-for', x.d.derived ? '' : 'For '); f_.append(el('span', 'svr-firm', x.d.about)); sub.append(f_); } if (x.d.when) sub.append(el('span', '', short(x))); if (x.d.used) sub.append(el('span', '', x.d.used));
        file.textContent = x.d.file; file.hidden = !x.d.file; cost.textContent = costs(); cost.hidden = !cost.textContent;
      }
      function has() { return !!(details && (str(details.cover_letter_text) || details.cover_pdf_base64) || x.d.letter); }
      function pick(name) {
        now = name; var both = has(); tabs.classList.toggle('svr-tabs--one', !both); parts.letter.tab.hidden = !both; if (!both) now = 'resume';
        Object.keys(parts).forEach(function (n) { var on = n === now; parts[n].tab.setAttribute('aria-selected', String(on)); parts[n].tab.tabIndex = on ? 0 : -1; parts[n].panel.hidden = !on; });
        acts.querySelectorAll('[data-act="download"]').forEach(function (b, i) { b.dataset.format = (now === 'letter' ? 'letter-' : '') + (i ? 'docx' : 'pdf'); b.setAttribute('aria-label', (i ? 'Word, download: ' : 'PDF, download: ') + (now === 'letter' ? 'cover letter' : 'resume')); });
        paint(now);
      }
      function said(part, line, again) { part.line.hidden = !line; part.line.replaceChildren(); if (line) { part.line.append(el('span', '', line)); if (again) { var b = button('svr-link', 'Try again'); b.onclick = load; part.line.append(b); } } }
      function paint(name) {
        var part = parts[name], letter = name === 'letter', pdf = details && details[letter ? 'cover_pdf_base64' : 'resume_pdf_base64'], text = letter ? letterOf(details) || letterOf(x.r) : textOf(details) || textOf(x.r), key = !details && !failed ? (text ? 'wait words' : 'wait') : pdf ? 'pdf' : 'text';
        if (part.drawn === key) return; part.drawn = key;
        function plain(line, again) {
          said(part, line, again); part.paper.__paperTurn = (part.paper.__paperTurn || 0) + 1;
          if (text) part.paper.replaceChildren(sheet(text, 0, letter)); else { part.paper.replaceChildren(); said(part, 'This ' + (letter ? 'letter' : 'resume') + ' did not load. It is still saved.', true); }
          part.paper.dataset.paper = 'words';
        }
        if (!details && !failed) { said(part, ''); part.paper.__paperTurn = (part.paper.__paperTurn || 0) + 1; part.paper.replaceChildren(text ? sheet(text, 0, letter) : picture('', true)); part.paper.dataset.paper = 'wait'; return; }      // the words at once, the real pages when the file is there
        if (key === 'text') return plain(failed ? 'The file did not load, so here is the text.' : '', failed);
        if (!root.ATSPaper) return plain('This is the text of your ' + (letter ? 'letter' : 'resume') + '. The file itself is complete.');
        var mine = turn; said(part, '');
        root.ATSPaper.pages(part.paper, { pdf: pdf, text: text, label: letter ? 'Your cover letter' : 'Your resume' }).then(function (a) { if (mine === turn && !shut && !a.ok && text) plain('The preview did not load, so here is the text. The PDF itself is complete.'); });
      }
      function load() {
        var mine = ++turn; details = null; failed = false; parts.resume.drawn = parts.letter.drawn = ''; timers.forEach(clearTimeout); pick(now);
        if (!can('open')) { details = {}; parts.resume.drawn = ''; pick(now); return; }
        timers = [setTimeout(function () { if (mine === turn && !details && !failed) said(parts[now], 'Still getting your file.'); }, SLOW), setTimeout(function () { if (mine === turn && !details) end({ ok: false }); }, LIMIT)];
        function end(a) { if (mine !== turn || shut) return; timers.forEach(clearTimeout); if (a.ok && a.value && typeof a.value === 'object') details = a.value; else failed = !a.ok || !textOf(x.r); if (!details && !failed) details = {}; pick(now); }
        settle(function () { return o.open(id); }).then(end);
      }
      function rename() { d.classList.add('is-naming'); renameIn(who, x, function (changed) { d.classList.remove('is-naming'); if (changed) draw(); var b = acts.querySelector('[data-act="rename"]'); if (b) b.focus(); }); }
      // Back closes it too: opening leaves one step in the browser's history, closing takes it out again. then: what happens after that (the editor, the Tailor page)
      var mark = uid + '-' + (++count), stepped = false; try { history.pushState(Object.assign({}, history.state, { svr: mark }), ''); stepped = true; } catch (e) {}
      function popped() { if (!stepped || (history.state && history.state.svr) === mark) return; stepped = false; bye(); }
      root.addEventListener('popstate', popped);
      function bye(then) {
        if (shut) return; shut = true; turn++; timers.forEach(clearTimeout); win = null; root.removeEventListener('popstate', popped); if (d.open) d.close(); d.remove();
        document.body.style.overflow = me.over; document.body.style.paddingRight = me.pad; focusRow(id, 'open');
        var go_ = typeof then === 'function' ? then : null, back_ = stepped && history.state && history.state.svr === mark; stepped = false; if (!back_) { if (go_) go_(); return; }
        var once = false, on = function () { if (once) return; once = true; root.removeEventListener('popstate', on); if (go_) go_(); }; root.addEventListener('popstate', on); setTimeout(on, 500); history.back();
      }
      d.addEventListener('close', bye);
      d.addEventListener('cancel', function (e) { if (shutMenus() || who.querySelector('.svr-rename')) e.preventDefault(); });
      d.addEventListener('mousedown', function (e) { d.__out = e.target === d; });
      d.addEventListener('click', function (e) {
        if (e.target === d && d.__out) return bye();
        var b = e.target.closest('[data-act]'); if (!b || !d.contains(b)) return;
        var name = b.dataset.act; if (name === 'edit' && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return; if (name === 'edit' || name === 'second') { e.preventDefault(); return bye(function () { act(name, b, { preventDefault: function () {} }, x, note, null, rename); }); }      // these lead away, or say something on the page
        act(name, b, e, x, note, null, rename);
      });
      close.onclick = function () { bye(); };
      me = win = { d: d, id: id, close: bye, refresh: function () { if (!byId(id)) return bye(); words(); }, over: document.body.style.overflow, pad: document.body.style.paddingRight };
      var gap = root.innerWidth - document.documentElement.clientWidth; document.body.style.overflow = 'hidden'; if (gap > 0) document.body.style.paddingRight = gap + 'px';
      words(); d.showModal(); close.focus({ preventScroll: true }); load();
    }

    /* ---- one place for every click ---- */
    function shutMenus(but) {
      var any = false; [box, win && win.d].forEach(function (area) { if (area) area.querySelectorAll('.svr-menu__list:not([hidden])').forEach(function (m) { if (m === but) return; m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); any = true; if (m.contains(document.activeElement)) m.previousElementSibling.focus({ preventScroll: true }); }); });
      return any;
    }
    function act(name, b, e, x, note, row, rename) {
      if (name === 'menu') {
        var m = b.nextElementSibling; shutMenus(m); m.hidden = !m.hidden; b.setAttribute('aria-expanded', String(!m.hidden)); m.classList.remove('is-up', 'is-left'); m.style.cssText = '';
        if (!m.hidden) { var r_ = b.getBoundingClientRect(), high = m.offsetHeight, up = r_.bottom + high + 12 > root.innerHeight && r_.top - high > 8; if (b.closest('.svr-lines')) m.style.cssText = 'position:fixed;left:auto;bottom:auto;right:' + (document.documentElement.clientWidth - r_.right) + 'px;top:' + Math.max(8, Math.min(up ? r_.top - high - 4 : r_.bottom + 4, root.innerHeight - high - 8)) + 'px'; else { if (up) m.classList.add('is-up'); if (r_.left + r_.width - m.offsetWidth < 8) m.classList.add('is-left'); }
          m.firstElementChild.focus({ preventScroll: true }); } return;
      }
      shutMenus();
      if (name === 'open' || name === 'letter') openOne(x.r.id, name);
      else if (name === 'tailor') o.tailorAgain(x.r.id);
      else if (name === 'second') { var s_ = secondOf(x); if (s_) s_.run(b); }
      else if (name === 'edit') { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); o.edit(x.r.id); }
      else if (name === 'download') {
        var by = row ? b.closest('.svr-menu') : null; download(x, b.dataset.format, by ? by.firstChild : b, note, row);
      }
      else if (name === 'rename') rename();
      else if (name === 'delete') wantDelete([x.r.id], x);
    }
    function unpick() { var first = Object.keys(picked)[0], row = rows[first] || listed[0] && rows[listed[0].r.id]; picking = false; picked = {}; draw(); if (row) focusRow(row.id, 'menu'); }
    function press(e) {
      var b = e.target.closest('[data-act]'), n = e.target.closest('.svr-row'), row = n && n.__row;
      if (picking && row) {      // in Select, the whole row is the tick box
        var cb = row.node.querySelector('.svr-tick input'); if (e.target !== cb) { e.preventDefault(); cb.checked = !cb.checked; if (e.target.closest('.svr-tick')) cb.focus({ preventScroll: true }); }
        if (cb.checked) picked[row.id] = 1; else delete picked[row.id]; row.node.classList.toggle('is-picked', cb.checked); drawBar(); return;
      }
      if (!b) return;
      var name = b.dataset.act;
      if (row && name === 'pick') { shutMenus(); picking = true; picked = {}; picked[row.id] = 1; draw(); var tick_ = row.node.querySelector('.svr-tick input'); if (tick_) tick_.focus({ preventScroll: true }); say('1 selected'); return; }
      if (row) return act(name, b, e, row.x, row.node.querySelector('.svr-foot > .svr-note'), row, function () {
        row.hold++; var n = row.node, line = n.classList.contains('svr-row--line'), high = line ? 0 : n.querySelector('.svr-side').getBoundingClientRect().bottom - n.querySelector('.svr-who').getBoundingClientRect().top;
        function sleep(on) { n.querySelectorAll('.svr-open, .svr-more, .svr-foot').forEach(function (part) { part.inert = on; }); }
        sleep(true);
        renameIn(n, row.x, function (changed) { sleep(false); free(row); if (changed) draw(); focusRow(row.id, 'rename'); });
        if (high) n.querySelector('.svr-rename').style.minHeight = high + 'px';      // the field takes the place of the name and the button, so nothing moves
      });
      if (name === 'unpick') unpick();
      else if (name === 'every') { var on = !listed.every(function (x) { return picked[x.r.id]; }); picked = {}; if (on) listed.forEach(function (x) { picked[x.r.id] = 1; }); if (on) opened = true; draw(); }
      else if (name === 'delete-picked') { var ids = pickedIds(); wantDelete(ids, byId(ids[0])); }
      else if (name === 'older') { opened = !opened; draw(); var again = older.querySelector('[data-act=older]'); if (again) again.focus({ preventScroll: true }); older.scrollIntoView({ block: 'nearest', behavior: root.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }); }
      else if (name === 'new') o.tailorNew();
      else if (name === 'clear') { query = field.value = ''; draw(); field.focus(); }
      else if (name === 'reload' && can('retry')) o.retry(); else if (name === 'reload') root.location.reload();
    }
    box.addEventListener('click', press); if (given.bar) top.addEventListener('click', press);
    box.addEventListener('scroll', function (e) { if (e.target.classList && e.target.classList.contains('svr-lines') && older.querySelector('.svr-menu__list:not([hidden])')) shutMenus(); }, true);
    function away(e) { if (!e.target.closest || !e.target.closest('.svr-menu')) shutMenus(); }
    function keys(e) {
      var m = e.target.closest && e.target.closest('.svr-menu');
      if (e.key === 'Escape') { if (shutMenus()) { e.preventDefault(); e.stopPropagation(); } else if (picking && !win && !(asking && asking.open) && (box.contains(e.target) || top.contains(e.target))) unpick(); return; }
      if (!m || !/^(?:ArrowDown|ArrowUp|Home|End|Tab)$/.test(e.key)) return;
      var items = [].slice.call(m.querySelectorAll('[role="menuitem"]')), at = items.indexOf(document.activeElement); if (at < 0) return;
      if (e.key === 'Tab') { shutMenus(); return; }
      e.preventDefault(); items[e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
    document.addEventListener('click', away); document.addEventListener('keydown', keys, true);

    draw();
    return {
      open: openOne,        // the window for one resume, for a button elsewhere on the page
      update: function (more) {
        if (dead) return; for (var n in more) o[n] = more[n];
        if (more && more.resumes) {
          o.failed = !!more.failed;
          more.resumes.forEach(function (r) { var mine = r && own[r.id]; if (mine && str(r.title) !== mine.name && str(r.title) !== mine.was) delete own[r.id]; });   // renamed again somewhere else
          Object.keys(gone).forEach(function (id) { if (!kept[id]) delete gone[id]; });
        }
        if (more && more.edited) { var was = rows[more.edited]; if (was) { was.sig = ''; was.key = null; was.seen = false; } if (o.pictures) o.pictures.drop(more.edited); delete o.edited; }
        if (state === 'empty') state = ''; draw();
      },
      destroy: function () { if (dead) return; if (win) win.close(); dead = true; if (eye) eye.disconnect(); roomy.onchange = null; if (given.bar) top.remove(); if (asking) asking.remove(); hush(); document.removeEventListener('click', away); document.removeEventListener('keydown', keys, true); box.remove(); }
    };
  }

  var older = lib.mount;     // mount({ store, listEl, ... }): the account page's list as it is today, until the new page is put together
  lib.mount = function (host, options) { return host && host.nodeType === 1 ? mount(host, options || {}) : older(host); };
  lib.stampOf = stampOf;
  lib.describe = function (r, jobs) { return describe(r, jobs || []); };
  lib.fileLine = fileLine;
})(window);
