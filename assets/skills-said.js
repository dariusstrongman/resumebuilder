/* skills-said.js (01-01): "Have you done this?", answered once on a job (assets/job-feed.js) and used everywhere: for the match number, for every other job that asks the same, and for the resume we make.
 * var said = ATSSkills.make({ me, calls(), soon(), mine() })   me: the user id. calls(): the apply server's calls (assets/flow/apply-calls.js) or null, soon(): that is not known yet
 *   said.get(label) -> { label, yes, at, off } or null      at: where, in words ("Brightwell, 2018 to 2020"), or ''      said.yes() -> the labels with a yes, for the job server
 *   said.set(label, { yes, at })   said.leave(label, job, true)   said.forget(label)   said.left(label, job): left out of the resume for this job      said.onChange(f)      said.where() -> 'account' | 'device'
 *   said.facts(posting, resume, job) -> Promise of what goes on the resume for this job      said.put(resume, facts) -> the resume text that is handed to the writer
 * ATSSkills.jobsIn(resume) -> [{ company, years, at, from, to }]: their own jobs, as the resume names them
 * Kept in the account, in the apply server's private answers (one record, so it never pushes out the answers for forms), and a copy on this device. Somebody without that server: on this device only.
 * Only what the person pressed or typed is here. Nothing is ever a yes by itself. */
(function (root) {
  'use strict';
  var ASK = 'What I have done, from the Jobs page', KEY = 'atsSkills:', OLD = 'atsJobOwn:', MOST = 120, LONG = 4800;
  var YEARS = /\b(?:\d+\+? ?(?:years?|yrs?)|degree|diploma|ged|bachelor\w*|master['\u2019]?s|associate['\u2019]?s|doctorate|ph\.?d)\b/i, PAPER = /\b(?:licen[sc]\w*|certif\w*|certs?|clearance|registration|card)\b/i;
  function low(t) { return String(t || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim(); }
  function clean(t, n) { return String(t || '').replace(/[|\s]+/g, ' ').trim().slice(0, n); }
  /** The address of a job, short: which job a skill was left out for. */
  function short(t) { var h = 5381, s = String(t || ''); for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return s ? h.toString(36) : ''; }

  // ---- the record: one line for each thing, so it also reads well for a person
  function write(all) { var out = '', full = false; all.forEach(function (x) { var l = [x.label, x.yes ? 'yes' : 'no', x.at || ''].concat(x.off.length ? 'left out ' + x.off.slice(-12).join(' ') : []).join(' | ').replace(/[ |]+$/, '') + '\n'; if (full || out.length + l.length > LONG) full = true; else out += l; }); return out.trim() || 'Nothing yet'; }
  function parse(t) { return String(t || '').split('\n').map(function (l) { var p = l.split('|').map(function (x) { return x.trim(); }); return p.length > 1 && p[0] && /^(yes|no)$/.test(p[1]) ? { label: p[0], yes: p[1] === 'yes', at: p[2] || '', off: /^left out /.test(p[3] || '') ? p[3].slice(9).split(' ') : [] } : null; }).filter(Boolean).slice(0, MOST); }
  function isOurs(k) { return !!k && k.ask === ASK; }

  function make(o) {
    var at = KEY + (o.me || ''), all = [], fresh = {}, was = false, told = [], line = Promise.resolve(), read = false, timer = 0, ok_ = true;      // fresh: changed here and not in the account yet. was: this device's copy came from the account
    function tell() { told.forEach(function (f) { f(); }); }
    function store() { try { if (all.length) root.localStorage.setItem(at, JSON.stringify({ all: all, fresh: Object.keys(fresh), was: was })); else root.localStorage.removeItem(at); } catch (e) {} }
    function load() {
      try {
        Object.keys(root.localStorage).forEach(function (k) { if ((k.indexOf(KEY) === 0 && k !== at) || (k.indexOf(OLD) === 0 && k !== OLD + o.me)) root.localStorage.removeItem(k); });      // somebody else used this browser
        var v = JSON.parse(root.localStorage.getItem(at) || 'null'); if (v && Array.isArray(v.all)) { all = v.all.filter(function (x) { return x && x.label; }).map(function (x) { return { label: String(x.label), yes: x.yes === true, at: String(x.at || ''), off: Array.isArray(x.off) ? x.off : [] }; }); (v.fresh || []).forEach(function (k) { fresh[k] = 1; }); was = !!v.was; }
        var old = JSON.parse(root.localStorage.getItem(OLD + o.me) || 'null'); if (old) { Object.keys(old).forEach(function (k) { if (!old[k] || !old[k].text || YEARS.test(k) || find(k)) return; all.unshift({ label: clean(k.charAt(0).toUpperCase() + k.slice(1), 120), yes: true, at: clean(old[k].text, 160), off: [] }); fresh[low(k)] = 1; }); store(); root.localStorage.removeItem(OLD + o.me); }      // the answers an earlier version kept in this browser only
      } catch (e) {}
    }
    function find(t) { var k = low(t); return all.filter(function (x) { return low(x.label) === k; })[0] || null; }
    /** The account's record and what changed here. The account is right, except for what is new on this device. */
    async function sync() {
      var c = o.calls && o.calls(); if (!c) return; var before = JSON.stringify(all), a = await c.answers(), list = (a && a.answers) || [], rec = list.filter(isOurs)[0], theirs = rec ? parse(rec.answer) : [], mine = Object.keys(fresh);
      if (!rec && was && !list.length) { all = all.filter(function (x) { return fresh[low(x.label)]; }); }      // they deleted everything in My answers
      else if (rec) { var kept = all; all = theirs.filter(function (x) { return !fresh[low(x.label)]; }); all = kept.filter(function (x) { return fresh[low(x.label)]; }).concat(all); }
      all = all.slice(0, MOST); if (mine.length || (!rec && all.length)) { var text = write(all), r = await c.keep([{ ask: ASK, answer: text, options: [], kind: 'text' }]); if (r && r.ok === false) throw new Error('not kept'); mine.forEach(function (k) { if (sent[k] === fresh[k]) delete fresh[k]; }); }
      was = true; read = true; ok_ = true; store(); if (JSON.stringify(all) !== before) tell();
    }
    var sent = {};
    function soon(ms) { clearTimeout(timer); timer = setTimeout(function go() { if (o.soon && o.soon()) return soon(700); sent = Object.assign({}, fresh); line = line.then(sync).catch(function () { ok_ = false; if (Object.keys(fresh).length) soon(20000); }); }, ms); }
    function changed(k) { fresh[k] = Date.now() + Math.random(); store(); tell(); soon(250); }
    function set(label, v) { label = clean(label, 120); if (!label) return; var x = find(label), y = x || { label: label, off: [] }; y.yes = v.yes === true; y.at = clean(v.at, 160); if (!x) all.unshift(y); all = all.slice(0, MOST); changed(low(label)); }
    load();
    root.addEventListener('pagehide', function () { try { if (!root.localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')) root.localStorage.removeItem(at); } catch (e) {} });      // signed out: it does not stay behind
    return {
      get: find, set: set, all: function () { return all.slice(); }, start: function () { if (!read) soon(0); }, onChange: function (f) { told.push(f); },
      yes: function () { var n = 0; return all.filter(function (x) { return x.yes && (n += x.label.length + 4) < 1800; }).map(function (x) { return x.label; }); },
      forget: function (label) { all = all.filter(function (x) { return low(x.label) !== low(label); }); changed(low(label)); },
      leave: function (label, job, out) { var x = find(label), k = short(job); if (!x || !k) return; x.off = x.off.filter(function (y) { return y !== k; }); if (out) x.off.push(k); changed(low(label)); },
      left: function (label, job) { var x = find(label); return !!x && x.off.indexOf(short(job)) >= 0; },
      where: function () { return o.calls && o.calls() || o.soon && o.soon() ? ok_ ? 'account' : 'later' : 'device'; },
      facts: function (check, posting, resume, job) { var self = this, yes = all.filter(function (x) { return x.yes && !self.left(x.label, job); }); return asked(check, posting, yes, resume); }
    };
  }

  // ---- which of them this posting asks for and the resume does not show. check: ATSPosting.check (assets/posting-match.js), so other common names count
  function asked(check, posting, yes, resume) {
    posting = String(posting || ''); if (!yes.length || posting.trim().length < 20) return []; var shown = {}, got = {}, words = ' ' + low(posting) + ' ', cv = ' ' + low(resume) + ' ';
    function fits(x) { return check(posting, x.label).skills.concat(check(posting, x.label).conds.filter(function (c) { return !c.form; })).filter(function (s) { return !/^(?:school|years)$/.test(s.kind) && (s.status === 'have' || low(s.label) === low(x.label)); }).map(function (s) { return s.label; }); }
    var r = check(posting, resume || ''); r.skills.concat(r.conds).forEach(function (s) { if (s.status === 'have') shown[s.label] = 1; });
    return yes.filter(function (x) {
      if (cv.indexOf(' ' + low(x.label) + ' ') >= 0) return false; var l = fits(x);
      if (!l.length) { var k = low(PAPER.test(x.label) ? x.label.replace(/^an? /i, '').replace(/\b(?:licen[sc]e|certificate|\(|\))\s*/gi, '') : x.label).split(' (')[0]; return !!k && words.indexOf(' ' + k + ' ') >= 0; }
      if (l.every(function (t) { return shown[t] || got[t]; })) return false; l.forEach(function (t) { got[t] = 1; }); return true;
    });
  }

  // ---- their own jobs, as the resume names them: "**Title**" with "Company | Place | Dates" (ours), or a line of their own that ends in the dates
  var WHEN = /(?:\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? |\b\d{1,2}\/)?((?:19|20)\d\d)\b(?: ?(?:-|\u2013|\u2014|to|until) ?(?:(?:[a-z]{3,9}\.? |\d{1,2}\/)?((?:19|20)\d\d)|(present|now|current|today))\b)?/i;
  var HEAD = /^(?:[\w&]+ ){0,3}(?:experience|employment|work history|career|internships?|military)(?: history)?$/i, NEXT = /^(?:[\w&,]+ ){0,3}(?:education|skills?|summary|profile|certifications?|licenses?|projects?|awards|languages|references|interests|volunteer\w*|training|publications|competencies|expertise)(?: .{0,24})?$/i;
  function bare(l) { return l.replace(/\*\*|__/g, '').replace(/^#+\s*/, '').trim(); }
  function bullet(l) { return /^\s*(?:[-*\u2022\u25AA\u25CF\u2013]\s+)\S/.test(l) && !/^\s*\*\*/.test(l); }
  function jobsIn(text) {
    var l = String(text || '').split('\n'), out = [], work = !l.some(function (x) { return HEAD.test(bare(x).replace(/:$/, '')); });
    for (var i = 0; i < l.length; i++) {
      var t = bare(l[i]), h = t.replace(/:$/, ''); if (!t) continue; if (HEAD.test(h)) { work = true; continue; } if (NEXT.test(h) && h.length < 50 && !/\d{4}/.test(h)) { work = false; continue; } if (!work || bullet(l[i])) continue;
      var bold = /^\s*\*\*(.+?)\*\*\s*\|?\s*(.*)$/.exec(l[i]), under = l[i + 1] !== undefined && bare(l[i + 1]) && !bullet(l[i + 1]) && !/^\s*\*\*/.test(l[i + 1]) ? bare(l[i + 1]) : '', here = WHEN.exec(t), two = !here && under && WHEN.exec(under), m = here || two; if (!m || t.length > 160 || (two && under.length > 160)) continue;
      var rest = (bold ? bold[2] || (two ? under : '') : two ? under : t).replace(WHEN, '|').split(/\s*[|\t]\s*|\s{3,}/).map(function (x) { return bare(x).replace(/^[\s,()\u2013-]+|[\s,()\u2013-]+$/g, ''); }).filter(Boolean), company = rest[0] || '';
      if (!bold) { if (two && !rest.length) company = t; else if (rest.length > 1 && !two && !/^[A-Z][\w .]+, [A-Z]{2}$/.test(rest[1])) company = rest[1]; var c = /^(.{3,60}?)(?:,| at | - | \u2013 )\s*(.{2,60})$/.exec(company); if (c && !/^(?:inc|llc|ltd|co|corp|[A-Z]{2})\.?$/i.test(c[2])) company = c[2]; }
      if (!company || company.length > 90) continue; var a = m[1], b = m[3] ? 'now' : m[2] || '', years = !b || a === b ? a : b === 'now' ? 'since ' + a : a + ' to ' + b, end = i + (two ? 1 : 0), last = end;
      for (var k = end + 1; k < l.length; k++) { if (!l[k].trim()) { if (last > end && l[k + 1] !== undefined && !bullet(l[k + 1])) break; continue; } if (bullet(l[k])) last = k; else if (/^\s*\*\*/.test(l[k]) || WHEN.test(l[k]) && l[k].length < 120 || NEXT.test(bare(l[k]).replace(/:$/, ''))) break; else if (l[k + 1] !== undefined && !bullet(l[k + 1]) && WHEN.test(l[k + 1]) && l[k + 1].length < 120 && l[k].length < 90) break; else last = k; }
      out.push({ company: company, years: years, at: company + ', ' + years, from: i, to: last }); i = end;
    }
    return out;
  }

  /** The resume text with the facts in it: under the job they picked, as one more line of it; without a job of the resume, in the skills. Nothing is added to what they said: no number, no duty. */
  function put(text, facts) {
    text = String(text || ''); if (!facts.length) return text; var l = text.split('\n'), jobs = jobsIn(text), under = {}, loose = [];
    facts.forEach(function (x) { var k = low(x.at), i = -1; if (k) jobs.forEach(function (j, n) { var c = low(j.company); if (k === low(j.at)) i = n; else if (i < 0 && c.length > 2 && (' ' + k + ' ').indexOf(' ' + c + ' ') >= 0) i = n; }); if (i >= 0 && !PAPER.test(x.label)) (under[i] = under[i] || []).push(x.label); else loose.push(x); });
    Object.keys(under).map(Number).sort(function (a, b) { return b - a; }).forEach(function (i) { var j = jobs[i], m = /^\s*[-*\u2022\u25AA\u25CF\u2013]\s+/.exec(l[j.to]), dot = m ? m[0] : '- '; l.splice.apply(l, [j.to + 1, 0].concat(under[i].map(function (t) { return dot + t; }))); });
    if (!loose.length) return l.join('\n'); var line = 'Also: ' + loose.map(function (x) { return x.label.replace(/^an? /i, '') + (x.at ? ' (' + x.at + ')' : ''); }).join('; ');
    for (var i = 0; i < l.length; i++) if (/^(?:[\w&]+ ){0,3}(?:skills?|competencies|expertise)(?: .{0,24})?$/i.test(bare(l[i]).replace(/:$/, ''))) { l.splice(i + 1, 0, line); return l.join('\n'); }
    return l.join('\n').replace(/\s+$/, '') + '\n\n' + (/^\s*\*\*/m.test(text) ? '**SKILLS**' : 'SKILLS') + '\n' + line;
  }
  root.ATSSkills = { make: make, jobsIn: jobsIn, put: put, asked: asked, low: low, isOurs: isOurs, never: function (t) { return YEARS.test(t); }, paper: function (t) { return PAPER.test(t); }, ASK: ASK };
})(typeof window === 'undefined' ? globalThis : window);
