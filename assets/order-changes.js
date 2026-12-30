/* order-changes.js (12-30): what changed between the resume a person sent and the finished one, line by line, and the finished text with some of
   those lines put back. Pure text work, no AI, no network. The server runs this same file (order_changes_patch.py puts it in the workflow), so
   the page and the files can't disagree. Tests: tests/order-changes.test.mjs
     ATSChanges.list(source, finished)          -> [{ id, kind: 'changed' | 'added' | 'left_out', where, before: [lines], after: [lines] }]
     ATSChanges.apply(source, finished, undone) -> the finished text with the changes named in undone put back to the person's own words */
(function (root) {
  var STOP = /^(?:a|an|the|and|or|of|to|in|on|for|with|by|at|as|from|into|per|that|this|which|was|were|is|are|be|been|it|its|their|his|her|my|our|also|using|used|all|other|new|while|up|over|than|then|about|more|each|any|not|including)$/;
  var HEAD = /^(?:professional |work |career |executive |relevant |employment |key |core |technical |additional |volunteer )*(?:summary|profile|objective|experience|history|employment|education|skills?|competenc(?:y|ies)|expertise|certifications?|licen[sc]es?|training|courses?|projects?|awards?|honou?rs?|achievements?|languages?|volunteer(?:ing)?|interests|references|publications|memberships?|affiliations|activities|tools|technologies|strengths|qualifications|about me|contact|internships?)(?: (?:&|and|of) [a-z &]+| summary| history| experience| skills)?:?$/i;
  var BULLET = /^\s*(?:[•●▪◦‣·○■\-–—*]|o(?=\s{1,3}[A-Z]))\s*/;
  var MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?';
  var DATES = new RegExp('(?:' + MONTH + ' ?,? ?)?(?:19|20)\\d\\d ?(?:-|–|—|to) ?(?:(?:' + MONTH + ' ?,? ?)?(?:19|20)\\d\\d|present|current|now|today)|\\d\\d?/\\d{4} ?(?:-|–|—|to)', 'i');

  function squeeze(t) { return String(t || '').replace(/\*\*/g, '').replace(/[\t\u00a0]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function same(t) { return squeeze(t).toLowerCase().replace(/[^a-z0-9%$+#\u00c0-\uffff]+/g, ' ').trim(); }
  function stem(w) { return w.length > 5 ? w.replace(/(?:ations?|ings?|ed|ers?|es|ment|s|e)$/, '') : w.length > 3 ? w.replace(/s$/, '') : w; }
  function words(t) {   // the words that carry meaning, a number counts three times
    var out = {}; (same(t).match(/[a-z0-9%$+#\u00c0-\uffff]+/g) || []).forEach(function (w) { if (!STOP.test(w)) out[stem(w)] = /\d\d|\d[%k]|[$+]/.test(w) ? 3 : 1; }); return out;
  }
  function share(a, b) { var all = 0, hit = 0; for (var k in a) { all += a[k]; if (b[k]) hit += a[k]; } return all ? hit / all : 0; }
  function heading(line) { var t = squeeze(line).replace(/[:\s]+$/, ''); return t.length < 48 && HEAD.test(t) ? t.toLowerCase() : ''; }

  // the finished resume: its own fixed layout (headings in capitals, "**Title** | Company<tab>dates", "* bullet")
  function finished(text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n'), items = [], section = '', job = null, jobs = [];
    lines.forEach(function (line, n) {
      var t = squeeze(line); if (!t) return;
      if (n && !/^\s*[*|]/.test(line) && t === t.toUpperCase() && heading(t)) { section = heading(t); job = null; return; }
      if (!section) return;
      if (/^\*\*/.test(line)) { var p = line.split('\t')[0].split('|').map(squeeze); job = { title: p[0], company: p[1] || '', at: n, section: section }; jobs.push(job); return; }
      if (/^\* /.test(line)) items.push({ n: n, type: 'bullet', text: t.replace(/^\* /, ''), job: job, section: section });
      else if (/summary|profile|objective/.test(section)) items.push({ n: n, type: 'summary', text: t });
      else if (/skill|competenc|expertise/.test(section)) items.push({ n: n, type: 'skills', text: t });
    });
    return { lines: lines, items: items, jobs: jobs };
  }

  // the person's own text, however it was written or copied out of a file: wrapped lines are joined, bullets of any kind are read
  function own(text, jobs) {
    var lines = String(text || '').replace(/\r/g, '').split('\n'), units = [], section = '', job = null, open = null, start = true, names = jobs.map(function (j) { return { job: j, company: same(j.company), title: same(j.title) }; });
    lines.forEach(function (line) {
      var t = squeeze(line); if (!t) { open = null; return; }
      var h = heading(t), inline = !h && /^([^:]{4,40}):\s+(\S.*)$/.exec(t); if (h) { section = h; job = null; open = null; start = false; return; }
      if (inline && !BULLET.test(t) && !job && heading(inline[1])) { section = heading(inline[1]); start = false; open = { text: inline[2], job: null, section: section }; units.push(open); return; }   // "Skills: Excel, SAP"
      if (inline && !BULLET.test(t) && job && /^(?:key |technical |core )?(?:skills|languages|certifications?|education|training)$/i.test(inline[1])) { section = heading(inline[1]); job = null; open = { text: inline[2], job: null, section: section }; units.push(open); return; }
      var plain = t.replace(BULLET, ''), marked = plain !== t && plain.length > 1, key = same(plain);
      if (!marked) {
        // the same company twice (a promotion): the title decides
        var hit = names.find(function (x) { return x.company && x.title && key.indexOf(x.company) >= 0 && key.indexOf(x.title) >= 0 && key.length < x.company.length + x.title.length + 90 && !names.some(function (y) { return y !== x && y.company === x.company && y.title.length > x.title.length && key.indexOf(y.title) >= 0; }); })
          || names.find(function (x) { return x.company && x.company.length > 2 && key.indexOf(x.company) >= 0 && (key.length < x.company.length + 90) && (DATES.test(t) || x.title && key.indexOf(x.title) >= 0 || key.length < x.company.length + 30); })
          || names.find(function (x) { return x.title && key.indexOf(x.title) === 0 && key.length < x.title.length + 60 && (DATES.test(t) || key === x.title); });
        if (hit) { job = hit.job; section = 'experience'; open = null; start = false; return; }
        if (DATES.test(t) && t.length < 90) { open = null; return; }
        if (open && (/^[a-z(&,%]/.test(plain) || /(?:[,&/-]|\b(?:and|or|of|the|a|an|to|with|for|in|on|at|by|from|using|across|between))$/i.test(open.text))) { open.text += (/[a-z]-$/.test(open.text) ? '' : ' ') + plain; return; }
      }
      if (start) return;   // name, title and contact lines above the first heading
      open = { text: plain, job: job, section: section, marked: marked }; units.push(open);
    });
    return units.filter(function (u) { return u.text.length > 2; });
  }

  function id(parts) { var s = parts.join('\u0001'), h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return 'c' + h.toString(36); }

  function read(source, text) {
    var f = finished(text), units = own(source, f.jobs), list = [], everything = words(text);
    function add(kind, where, before, after, at) { list.push({ id: id([kind, where].concat(before, after.map(function (a) { return a.text; }))), kind: kind, where: where, before: before, after: after.map(function (a) { return a.text; }), at: at, rows: after.map(function (a) { return a.n; }) }); }
    // the short paragraph on top
    var sum = f.items.filter(function (i) { return i.type === 'summary'; }), was = units.filter(function (u) { return /summary|profile|objective|about me/.test(u.section) && !u.job; }).map(function (u) { return u.text; });
    if (sum.length && same(was.join(' ')) !== same(sum.map(function (s) { return s.text; }).join(' '))) add(was.length ? 'changed' : 'added', 'Summary', was.length ? [was.join(' ')] : [], sum, sum[0].n);
    // bullets: every own line goes to the finished line that carries most of it; lines that share an origin are one change
    var bullets = f.items.filter(function (i) { return i.type === 'bullet'; }), lines = units.filter(function (u) { return !/summary|profile|objective|about me|skill|competenc|expertise|tools|technolog|education|language|interest|reference|contact/.test(u.section); });
    var bw = bullets.map(function (b) { return words(b.text); }), uw = lines.map(function (u) { return words(u.text); }), group = bullets.map(function (_, i) { return i; }), from = lines.map(function () { return -1; });
    function top(i) { while (group[i] !== i) i = group[i]; return i; }
    function fits(u, b) { return !u.job || !b.job || u.job === b.job; }
    lines.forEach(function (u, i) {
      var best = -1, score = 0; bullets.forEach(function (b, j) { if (!fits(u, b)) return; var s = same(u.text) === same(b.text) ? 9 : share(uw[i], bw[j]) + share(bw[j], uw[i]) * 0.25; if (s > score) { score = s; best = j; } });
      if (score >= 0.5) from[i] = best;
    });
    bullets.forEach(function (b, j) {   // a finished line nobody claimed: the own line it was split from
      if (from.indexOf(j) >= 0) return;
      var best = -1, score = 0; lines.forEach(function (u, i) { if (!fits(u, b)) return; var s = share(bw[j], uw[i]); if (s > score) { score = s; best = i; } });
      if (score >= 0.45) { if (from[best] >= 0) group[top(j)] = top(from[best]); else from[best] = j; }
    });
    var groups = {}; bullets.forEach(function (b, j) { var g = top(j); (groups[g] = groups[g] || { after: [], before: [] }).after.push(b); });
    lines.forEach(function (u, i) { if (from[i] >= 0) groups[top(from[i])].before.push(u.text); });
    function place(b) { return b.job ? [b.job.title, b.job.company].filter(Boolean).join(', ') : b.section.replace(/^./, function (c) { return c.toUpperCase(); }); }
    Object.keys(groups).forEach(function (k) {
      var g = groups[k]; g.after.sort(function (a, b) { return a.n - b.n; });
      if (g.before.length === g.after.length && g.before.every(function (t, i) { return same(t) === same(g.after[i].text); })) return;
      add(g.before.length ? 'changed' : 'added', place(g.after[0]), g.before, g.after, g.after[0].n);
    });
    lines.forEach(function (u, i) {   // own lines that are nowhere in the finished resume
      if (from[i] >= 0 || !u.job || !u.marked && u.text.length < 30 || share(uw[i], everything) >= 0.8) return;
      var last = bullets.filter(function (b) { return b.job === u.job; }).pop();
      add('left_out', place({ job: u.job }), [u.text], [], last ? last.n + 0.5 : u.job.at + 0.5);
    });
    // the skills block is one change: its lines were sorted and named again
    // (certificates, courses and languages can stand in the same block; they came from other places and always stay)
    var skills = f.items.filter(function (i) { return i.type === 'skills' && !/^(?:certif|licen|training|courses?|languages?|education|clearance)/i.test(i.text); }), had = units.filter(function (u) { return /skill|competenc|expertise|tools|technolog/.test(u.section) && !u.job; }).map(function (u) { return u.text; });
    if (skills.length && same(had.join(' ')) !== same(skills.map(function (s) { return s.text; }).join(' '))) add(had.length ? 'changed' : 'added', 'Skills', had, skills, skills[0].n);
    var seen = {}; list.sort(function (a, b) { return a.at - b.at; }).forEach(function (c) { if (seen[c.id]) c.id += '-' + (++seen[c.id]); else seen[c.id] = 1; });
    return { f: f, list: list };
  }

  function list(source, text) { return read(source, text).list.map(function (c) { return { id: c.id, kind: c.kind, where: c.where, before: c.before, after: c.after }; }); }

  function apply(source, text, undone) {
    var r = read(source, text), out = r.f.lines.slice(), late = {}, gone = {};
    r.list.filter(function (c) { return (undone || []).indexOf(c.id) >= 0; }).forEach(function (c) {
      var bullet = c.where !== 'Summary' && c.where !== 'Skills', back = c.before.map(function (t) { return (bullet ? '* ' : '') + squeeze(t); });
      if (c.kind === 'left_out') { var row = Math.floor(c.at); (late[row] = late[row] || []).push(back[0]); return; }
      c.rows.forEach(function (n) { gone[n] = 1; }); if (back.length) { gone[c.rows[0]] = back; }
      if (!back.length && !bullet) {   // an added block goes with its heading, unless certificates or languages still stand under it
        for (var h = c.rows[0] - 1; h > 0 && !(squeeze(out[h]) && heading(out[h])); h--);
        for (var e = h + 1, left = false; e < out.length && !(squeeze(out[e]) && heading(out[e]) && squeeze(out[e]) === squeeze(out[e]).toUpperCase()); e++) if (squeeze(out[e]) && !gone[e]) left = true;
        if (h > 0 && !left) gone[h] = 1;
      }
    });
    var lines = []; out.forEach(function (line, n) { if (!gone[n]) lines.push(line); else if (gone[n] !== 1) lines = lines.concat(gone[n]); if (late[n]) lines = lines.concat(late[n]); });
    return lines.join('\n').replace(/\n{4,}/g, '\n\n\n');
  }
  root.ATSChanges = { list: list, apply: apply };
  if (typeof module === 'object' && module.exports) module.exports = root.ATSChanges;
})(typeof window === 'object' ? window : {});
