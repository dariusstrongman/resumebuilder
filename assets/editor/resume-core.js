(function (root, factory) { var api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ResumeCore = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';
// resume-core.js: a saved resume as fields the editor can change, as the text we save, and as the page on screen.
// The PDF and Word file come from the live resume renderer (n8n "Resume editor download"), which reads the SAME saved text as every
// other download of that resume: one resume, one look. So resumeToText must write exactly the text that renderer writes
// (tests/editor-core.test.mjs + _tools/n8n_v2/editor_text_check.py). The page on screen takes its sizes from
// /assets/editor/look-spec.json, which is read out of that renderer; nothing about the look is typed by hand here.
let SPEC = null;
function setLook(spec) { SPEC = spec; return api; }

// ---- wording rules: no em dash, en dash or semicolon in written copy. Proper names (company, title, school, certs, contact) are never touched.
const PUNCT_RE = /[\u2013\u2014;]/;
function fixPunct(t) { return String(t == null ? '' : t).replace(/(\d)\s?[\u2013\u2014]\s?(\d)/g, '$1 to $2').replace(/\s?[\u2013\u2014]\s?/g, ', ').replace(/\s?;\s?/g, ', ').replace(/,\s*,/g, ','); }
const flat = t => String(t == null ? '' : t).replace(/\*+/g, '').replace(/[\u2060\ufeff\u200b]/g, '').replace(/\u2011/g, '-').replace(/\s+/g, ' ').trim();
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const splitPipes = s => String(s || '').split('|').map(x => x.trim()).filter(Boolean);
const dateish = s => /\d{4}|present|current|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i.test(s || '');
const isDates = s => dateish(s) && String(s).length <= 40 && !/[a-z]{4,}\s+[a-z]{4,}\s+[a-z]{4,}/i.test(s);
const GRADE = /^(?:(?:CGPA|GPA|Percentage)\b|\d+(?:[./%]|$))/i;

// ---- section headings. Job-like sections hold titled entries; the rest are lines of text.
const JOBS = 'PROFESSIONAL EXPERIENCE', OUTSIDE = ['LEADERSHIP', 'VOLUNTEER EXPERIENCE', 'ACTIVITIES'];
const JOB_HEADS = { 'PROFESSIONAL EXPERIENCE': 1, 'ADDITIONAL EXPERIENCE': 1, 'PROJECTS': 1, 'LEADERSHIP': 1, 'VOLUNTEER EXPERIENCE': 1, 'ACTIVITIES': 1, 'TRAINING & DEVELOPMENT': 1 };
const SAME = {
  'SUMMARY': 'PROFESSIONAL SUMMARY', 'PROFILE': 'PROFESSIONAL SUMMARY', 'OBJECTIVE': 'PROFESSIONAL SUMMARY',
  'EXPERIENCE': JOBS, 'WORK EXPERIENCE': JOBS, 'WORK HISTORY': JOBS, 'EMPLOYMENT HISTORY': JOBS,
  'CORE COMPETENCIES': 'SKILLS', 'COMPETENCIES': 'SKILLS', 'TECHNICAL SKILLS': 'SKILLS', 'KEY SKILLS': 'SKILLS', 'SKILLS & CERTIFICATIONS': 'SKILLS', 'SKILLS AND CERTIFICATIONS': 'SKILLS', 'TECHNICAL SKILLS & CERTIFICATIONS': 'SKILLS', 'TECHNICAL SKILLS AND CERTIFICATIONS': 'SKILLS', 'PROFESSIONAL SKILLS': 'SKILLS',
  'LICENSES': 'CERTIFICATIONS', 'LICENSES & CERTIFICATIONS': 'CERTIFICATIONS', 'LICENSES AND CERTIFICATIONS': 'CERTIFICATIONS', 'CERTIFICATIONS & LICENSES': 'CERTIFICATIONS', 'CERTIFICATIONS AND LICENSES': 'CERTIFICATIONS',
  'EDUCATION & CERTIFICATIONS': 'EDUCATION',
};
const KNOWN = new Set(['PROFESSIONAL SUMMARY', 'SKILLS', 'CERTIFICATIONS', 'EDUCATION', 'ACHIEVEMENTS', ...Object.keys(JOB_HEADS), ...Object.keys(SAME)]);
// A line is a section heading when it is ALL CAPS, or a known heading name in any dress: **EXPERIENCE**, ## Experience, Experience:.
function headOf(l) {
  const h = l.replace(/^#{1,6}\s+/, '').replace(/^\*\*(.+?)\*\*:?$/, '$1').replace(/^__(.+?)__:?$/, '$1').replace(/:$/, '').trim();
  if (!h || h.length > 60 || /[|@\t]/.test(h)) return '';
  const up = h.toUpperCase().replace(/\s+&\s+/g, ' & ');
  if (KNOWN.has(up)) return up;
  return h === l && l.length > 3 && /\p{Lu}/u.test(l) && !/\p{Ll}/u.test(l) && /^[\p{L}\d &\/,'().-]+$/u.test(l) ? l : '';
}
// Headings and the two fixed labels of a page in another language <-> English (the renderer's own table, in look-spec.json).
function toEnglish(lines) {
  let lang = '', best = 0;
  const table = (SPEC && SPEC.headings) || { keys: [], langs: {} };
  for (const [name, titles] of Object.entries(table.langs)) { const n = lines.filter(l => titles.includes(l)).length; if (n > best) { best = n; lang = name; } }
  if (!lang) return { lines, lang };
  const titles = table.langs[lang];
  return { lang, lines: lines.map(l => {
    const at = titles.indexOf(l);
    if (at >= 0) return table.keys[at];
    for (let i = 0; i < titles.length; i++) {
      const own = titles[i], en = table.keys[i], mark = en.endsWith(':') ? own + ' ' : own + ': ';
      if (own !== own.toUpperCase() && l.startsWith(mark)) return (en.endsWith(':') ? en + ' ' : en + ': ') + l.slice(mark.length);
    }
    return l;
  }) };
}
function say(d, title) { const table = SPEC && SPEC.headings, at = d.lang && table && table.langs[d.lang] ? table.keys.indexOf(title) : -1; return at >= 0 ? table.langs[d.lang][at] : title; }

// ---- saved text -> fields
function textToResume(text) {
  const d = { name: '', headline: '', contact: [], summary: '', experience: [], earlier: '', additional: [], competencies: [], certifications: [], education: [], notes: [], achievements: [], lang: '' };
  const read = toEnglish(String(text || '').replace(/\r/g, '').split('\n').map(s => s.trim())), src = read.lines;
  d.lang = read.lang;
  let i = 0;
  while (i < src.length && !src[i]) i++;
  d.name = flat(src[i++] || '');
  for (; i < src.length; i++) {   // header: until the first section heading
    const l = src[i];
    if (!l) continue;
    const h = headOf(l);
    if (h && (KNOWN.has(h) || d.headline || d.contact.length)) break;
    if (/^\*\*.*\*\*\s*\||^[*\-\u2022] /.test(l)) break;
    if (!d.headline && !d.contact.length && !/@|\d{3}[-.\s)]+\d{3}|https?:|\w\.\w+\/|, [A-Z]{2}\b/.test(l)) { d.headline = flat(l); continue; }
    d.contact.push(...splitPipes(flat(l)));
  }
  // NEVER DROP A LINE: what no section can place is kept as a plain line.
  const sections = [];
  let cur = null;
  for (; i < src.length; i++) {
    const l = src[i], h = l && headOf(l);
    if (h) { cur = { name: h, kind: SAME[h] || h, lines: [] }; sections.push(cur); continue; }
    if (!l) continue;
    if (!cur) { cur = { name: 'ADDITIONAL', kind: 'ADDITIONAL', lines: [] }; sections.push(cur); }
    cur.lines.push(l);
  }
  const bul = l => /^[*\-\u2022]\s/.test(l) ? flat(l.replace(/^[*\-\u2022]\s+/, '')) : null;
  const plain = l => { const b = bul(l); return b !== null ? b : flat(l); };
  // "**Title** | Org | Place<tab>Dates", and the older two-line and dotted forms
  const headed = l => {
    if (/^[*\-\u2022]\s/.test(l)) return null;
    const m = l.match(/^\*\*(.+?)\*\*\s*(.*)$/);
    if (!m && !l.includes('\t')) return null;
    let rest = m ? l.slice(l.indexOf('**', 2) + 2).replace(/^ *\| */, '') : l, dates = '';
    const cut = rest.match(/^(.*?)\s*(?:\t|\.{2,}|\s{4,})\s*(\S.*)$/);
    if (cut) { rest = cut[1]; dates = flat(cut[2]); }
    const parts = splitPipes(flat(rest));
    if (!dates && parts.length && isDates(parts[parts.length - 1])) dates = parts.pop();
    return { title: m ? flat(m[1]) : '', parts, dates };
  };
  const popDates = p => p.length && isDates(p[p.length - 1]) ? p.pop() : '';
  const orphans = [], loose = [];
  for (const s of sections) {
    const L = s.lines, titled = L.some(l => headed(l));
    let kind = s.kind;
    if (!KNOWN.has(kind) && titled) kind = /EXPERIENCE|EMPLOYMENT|APPOINTMENT/.test(kind) ? 'ADDITIONAL EXPERIENCE' : /VOLUNTEER/.test(kind) ? 'VOLUNTEER EXPERIENCE' : /PROJECT/.test(kind) ? 'PROJECTS' : /TRAINING|COURSE/.test(kind) ? 'TRAINING & DEVELOPMENT' : 'ACTIVITIES';
    if (kind === 'PROFESSIONAL SUMMARY') d.summary = [d.summary, ...L.map(plain)].filter(Boolean).join(' ');
    else if (kind === 'SKILLS') {
      for (const row of L.map(plain).filter(Boolean)) {
        const cert = row.match(/^Certifications?:\s+(.+)$/i);
        if (cert) d.certifications.push(...cert[1].split(/\s*;\s*/).filter(Boolean).map(name => ({ name })));
        else if (/^[^:|]{1,60}: /.test(row)) d.competencies.push(row.replace(/\s*\|\s*/g, ', '));
        else loose.push(...splitPipes(row));
      }
    } else if (kind === 'CERTIFICATIONS') {
      for (const l of L) {
        const p = splitPipes(plain(l)); if (!p.length) continue;
        const year = p.length > 1 ? popDates(p) : '', names = (p.length === 1 ? p[0].split(/\s*;\s*/) : [p.join(', ')]).filter(Boolean);
        names.forEach((name, n) => d.certifications.push({ name: n === names.length - 1 && year ? name + ' (' + year + ')' : name }));
      }
    } else if (kind === 'ACHIEVEMENTS') d.achievements.push(...L.map(plain).filter(Boolean));
    else if (kind === 'LANGUAGES' && L.length) d.competencies.push('Languages: ' + L.map(plain).filter(Boolean).join(', ').replace(/\s*\|\s*/g, ', '));
    else if (JOB_HEADS[kind] && (titled || kind === JOBS)) {
      let job = null;
      const begin = (title, company, location, dates) => { job = { section: kind, title, company, location, dates, bullets: [] }; d.experience.push(job); };
      for (const l of L) {
        if (kind === JOBS && /^(?:Earlier|Additional) experience: \S/.test(l)) { d.earlier = l.replace(/\s+/g, ' '); job = null; continue; }
        const b = bul(l);
        if (b !== null) { if (job) job.bullets.push(b); else if (b) orphans.push(b); continue; }
        const h = headed(l);
        if (h && (h.title || !job || job.bullets.length || job.company)) { const title = h.title || h.parts.shift() || '', company = h.parts.shift() || ''; begin(title, company, h.parts.join(' | '), h.dates); continue; }
        if (!job) { begin(flat(l), '', '', ''); continue; }   // a plain first line is the job title
        if (!job.company && !job.bullets.length) { const p = splitPipes(flat(l.replace(/\t+/g, ' | '))); job.dates = popDates(p) || job.dates; job.company = p.shift() || ''; job.location = p.join(' | '); continue; }
        job.bullets.push(flat(l));
      }
    } else if (kind === 'EDUCATION') {
      let e = null;
      const begin = (degree, school, dates) => { e = { degree, school, dates }; d.education.push(e); };
      for (const l of L) {
        const h = headed(l), t = plain(l);
        if (h) { const degree = h.title || h.parts.shift() || ''; begin(degree, h.parts.join(' | '), h.dates); continue; }
        if (!t) continue;
        const p = splitPipes(t);
        if (!e) { const degree = p.shift(), dates = popDates(p); begin(degree, p.join(' | '), dates); }
        else if (!e.school && bul(l) === null) { const dates = popDates(p); e.dates = e.dates || dates; e.school = p.join(' | '); }
        else d.notes.push(t);
      }
    } else { const rows = L.map(plain).filter(Boolean); if (rows.length) d.additional.push({ heading: JOB_HEADS[kind] ? 'SELECTED ' + kind : s.name, bullets: rows }); }
  }
  if (loose.length) d.competencies.push(loose.join(', '));   // skills without a label, one per line or parted by "|", are one row
  if (orphans.length) d.additional.push({ heading: 'ADDITIONAL', bullets: orphans });
  d.name = d.name || 'Your Name';
  return d;
}

// ---- the lines of the finished resume, in the renderer's order. Everything below reads this one list.
// k = kind, ref = the field a line edits. "row" lines carry label and text, "head" lines title, detail and dates.
function lines(d) {
  const L = [], add = (k, ref, t) => { t = flat(t); if (t) L.push({ k, ref, t }); };
  const heading = (t, ref) => L.push({ k: 'h', ref: ref || '', t });
  add('name', 'name', d.name.toUpperCase()); add('headline', 'headline', (d.headline || '').toUpperCase()); add('contact', 'contact', (d.contact || []).join(' | '));
  if (flat(d.summary)) { heading(say(d, 'PROFESSIONAL SUMMARY')); add('p', 'summary', d.summary); }
  // Sections of plain lines stand right after the jobs: that is where the renderer reads them back.
  const free = () => (d.additional || []).forEach((s, i) => { if (!(s.bullets || []).some(flat)) return; heading(flat(s.heading).toUpperCase(), 'addh:' + i); s.bullets.forEach((b, n) => add('bullet', 'add:' + i + ':b:' + n, b)); });
  const jobs = d.experience || [], order = [...new Set(jobs.map(j => j.section || JOBS))], early = String(d.earlier || '').match(/^(Earlier experience|Additional experience): (.+)$/);
  if (early && !order.includes(JOBS)) order.unshift(JOBS);
  if (!order.includes(JOBS)) free();
  for (const section of order) {
    heading(say(d, section));
    jobs.forEach((j, i) => {
      if ((j.section || JOBS) !== section) return;
      const title = flat(j.title) || flat(j.company), detail = [flat(j.title) ? j.company : '', j.location].map(flat).filter(Boolean).join(' | ');
      L.push({ k: 'head', ref: 'job:' + i, t: title, detail, dates: flat(j.dates), more: (j.bullets || []).some(flat) });
      (j.bullets || []).forEach((b, n) => add('bullet', 'job:' + i + ':b:' + n, b));
    });
    if (section !== JOBS) continue;
    if (early) L.push({ k: 'earlier', ref: 'earlier', lead: say(d, early[1]) + ': ', t: early[2] });
    free();
  }
  const rows = (d.competencies || []).map((t, i) => [flat(t), i]).filter(([t]) => t), certs = (d.certifications || []).map(c => flat(c.name)).filter(Boolean);
  if (rows.length || certs.length) {
    heading(say(d, certs.length ? 'SKILLS & CERTIFICATIONS' : 'SKILLS'));
    for (const [t, i] of rows) { const at = t.indexOf(': '); L.push({ k: 'row', ref: 'skill:' + i, label: at > 0 ? t.slice(0, at + 1) : '', t: at > 0 ? t.slice(at + 2) : t }); }
    if (certs.length) L.push({ k: 'row', ref: 'certs', label: say(d, 'Certifications:'), t: certs.join('; ') });
  }
  if ((d.achievements || []).some(flat)) { heading(say(d, 'ACHIEVEMENTS')); d.achievements.forEach((t, i) => add('p', 'ach:' + i, t)); }
  if ((d.education || []).some(e => flat(e.degree) || flat(e.school)) || (d.notes || []).some(flat)) {
    heading(say(d, 'EDUCATION'));
    (d.education || []).forEach((e, i) => {
      const degree = flat(e.degree) || flat(e.school); if (!degree) return;
      const parts = splitPipes(flat(e.degree) ? flat(e.school) : '');   // the renderer prints a grade last
      L.push({ k: 'head', ref: 'edu:' + i, t: degree, detail: [...parts.filter(p => !GRADE.test(p)), ...parts.filter(p => GRADE.test(p))].join(' | '), dates: flat(e.dates), more: false });
    });
    (d.notes || []).forEach((t, i) => add('p', 'note:' + i, t));
  }
  return L;
}
/** The text we save: word for word what the live renderer saves, so every later download reads it back. */
function resumeToText(d) {
  const L = lines(d), top = L.filter(l => ['name', 'headline', 'contact'].includes(l.k)).length, out = [...L.slice(0, top).map(l => l.t), ''];
  for (const l of L.slice(top)) {
    if (l.k === 'h') out.push('', l.t);
    else if (l.k === 'head') out.push('**' + l.t + '**' + (l.detail ? ' | ' + l.detail : '') + (l.dates ? '\t' + l.dates : ''));
    else if (l.k === 'bullet') out.push('* ' + l.t);
    else if (l.k === 'row') out.push((l.label ? l.label + ' ' : '') + l.t);
    else if (l.k === 'earlier') out.push(l.lead + l.t);
    else out.push(l.t);
  }
  return out.join('\n');
}
/** Plain words for the grader. */
function plainText(d) {
  return lines(d).map(l => l.k === 'head' ? [[l.t, l.detail].filter(Boolean).join(' | '), l.dates].filter(Boolean).join('  ') : l.k === 'row' ? (l.label ? l.label + ' ' : '') + l.t : l.k === 'earlier' ? l.lead + flat(l.t) : l.t).join('\n');
}

// ---- tidy what was typed. Nothing is ever cut to fit a page.
function cleanData(d0) {
  const d = JSON.parse(JSON.stringify(d0 || {})), fixes = [], A = v => Array.isArray(v) ? v : [], S = (v, max) => flat(v).slice(0, max || 600);
  const list = (v, max, most) => A(v).map(x => S(x, max)).filter(Boolean).slice(0, most);
  d.name = S(d.name, 120); d.headline = S(d.headline, 160); d.summary = S(d.summary, 4000); d.lang = /^[a-z]{2}$/.test(d.lang || '') ? d.lang : '';
  d.contact = list(d.contact, 160, 10);
  d.experience = A(d.experience).map(j => ({ section: JOB_HEADS[j && j.section] ? j.section : JOBS, title: S(j && j.title, 180), company: S(j && j.company, 180), location: S(j && j.location, 120), dates: S(j && j.dates, 60), bullets: list(j && j.bullets, 4000, 60) })).filter(j => j.title || j.company).slice(0, 40);
  // roles outside work share one heading on the page, whichever name it carries
  const role = d.experience.find(j => OUTSIDE.includes(j.section));
  for (const j of d.experience) if (OUTSIDE.includes(j.section)) j.section = role.section;
  d.earlier = /^(?:Earlier|Additional) experience: \S/.test(d.earlier || '') ? String(d.earlier).replace(/\s+/g, ' ').trim().slice(0, 2000) : '';
  d.additional = A(d.additional).map(s => ({ heading: S(s && s.heading, 60), bullets: list(s && s.bullets, 4000, 60) })).filter(s => s.heading).slice(0, 10);
  d.competencies = list(d.competencies, 2000, 40);
  d.certifications = A(d.certifications).map(c => ({ name: S(c && c.name, 2000) })).filter(c => c.name).slice(0, 40);
  d.education = A(d.education).map(e => ({ degree: S(e && e.degree, 200), school: S(e && e.school, 240), dates: S(e && e.dates, 60) })).filter(e => e.degree || e.school).slice(0, 12);
  d.notes = list(d.notes, 400, 12); d.achievements = list(d.achievements, 400, 12);
  const fx = (where, g, s) => { const v = g(); if (PUNCT_RE.test(v)) { const n = fixPunct(v); s(n); fixes.push({ where, before: v, after: n }); } };
  fx('headline', () => d.headline, v => { d.headline = v; }); fx('summary', () => d.summary, v => { d.summary = v; });
  d.competencies.forEach((_, i) => fx('skills row ' + (i + 1), () => d.competencies[i], v => { d.competencies[i] = v; }));
  d.experience.forEach(j => j.bullets.forEach((_, i) => fx(j.title + ' bullet ' + (i + 1), () => j.bullets[i], v => { j.bullets[i] = v; })));
  d.additional.forEach(s => s.bullets.forEach((_, i) => fx(s.heading + ' bullet ' + (i + 1), () => s.bullets[i], v => { s.bullets[i] = v; })));
  return { data: d, fixes };
}

// ---- one field, read and written as text
function getRef(d, ref) {
  const p = ref.split(':');
  if (ref === 'name' || ref === 'headline' || ref === 'summary') return d[ref];
  if (ref === 'contact') return d.contact.join(' | ');
  if (ref === 'certs') return d.certifications.map(c => c.name).join('; ');
  if (ref === 'earlier') return flat(d.earlier.replace(/^[^:]+: /, ''));
  if (p[0] === 'job') { const j = d.experience[+p[1]]; return p[2] === 'title' ? j.title || j.company : p[2] === 'org' ? [j.title ? j.company : '', j.location].filter(Boolean).join(' | ') : p[2] === 'dates' ? j.dates : j.bullets[+p[3]]; }
  if (p[0] === 'edu') { const e = d.education[+p[1]]; return p[2] === 'degree' ? e.degree || e.school : p[2] === 'org' ? (e.degree ? e.school : '') : e.dates; }
  if (p[0] === 'skill') { const t = d.competencies[+p[1]] || '', at = t.indexOf(': '); return p[2] === 'label' ? (at > 0 ? t.slice(0, at) : '') : at > 0 ? t.slice(at + 2) : t; }
  if (p[0] === 'add') return d.additional[+p[1]].bullets[+p[3]];
  if (p[0] === 'addh') return d.additional[+p[1]].heading;
  if (p[0] === 'note') return d.notes[+p[1]];
  if (p[0] === 'ach') return d.achievements[+p[1]];
  return '';
}
function setRef(d, ref, text) {
  const p = ref.split(':'), t = flat(text), endDates = a => a.length > 1 && isDates(a[a.length - 1]) ? a.pop() : '';
  if (ref === 'name' || ref === 'headline' || ref === 'summary') d[ref] = t;
  else if (ref === 'contact') d.contact = splitPipes(t);
  else if (ref === 'certs') d.certifications = t.split(/\s*;\s*/).filter(Boolean).map(name => ({ name }));
  else if (ref === 'earlier') {
    // each entry's title stays bold: "**Clerk**, Employer (2004 - 2006); ..."
    if (t !== getRef(d, ref)) d.earlier = t ? (d.earlier.match(/^[^:]+/) || ['Earlier experience'])[0] + ': ' + t.split(/\s*;\s*/).filter(Boolean).map(e => e.replace(/^[^,(]*[^,(\s]/, '**$&**')).join('; ') : '';
  } else if (p[0] === 'job') {
    const j = d.experience[+p[1]];
    if (p[2] === 'title') { if (j.title || !j.company) j.title = t; else j.company = t; }
    else if (p[2] === 'org') { const a = splitPipes(t); if (!j.dates) j.dates = endDates(a); if (j.title) j.company = a.shift() || ''; j.location = a.join(' | '); }
    else if (p[2] === 'dates') j.dates = t; else j.bullets[+p[3]] = t;
  } else if (p[0] === 'edu') {
    const e = d.education[+p[1]];
    if (p[2] === 'degree') { if (e.degree || !e.school) e.degree = t; else e.school = t; }
    else if (p[2] === 'org') { const a = splitPipes(t); if (!e.dates) e.dates = endDates(a); e.school = a.join(' | '); } else e.dates = t;
  } else if (p[0] === 'skill') {
    const i = +p[1], label = p[2] === 'label' ? t.replace(/:+$/, '') : getRef(d, 'skill:' + i + ':label'), items = p[2] === 'label' ? getRef(d, 'skill:' + i + ':items') : t;
    d.competencies[i] = items ? (label ? label + ': ' : '') + items : '';
  } else if (p[0] === 'add') d.additional[+p[1]].bullets[+p[3]] = t;
  else if (p[0] === 'addh') d.additional[+p[1]].heading = t;
  else if (p[0] === 'note') d.notes[+p[1]] = t;
  else if (p[0] === 'ach') d.achievements[+p[1]] = t;
  return d;
}

// ---- which page choice a resume starts with: the saved one, else 2 pages only from ten years on
function yearsOf(d) { const m = String((d && d.summary) || '').match(/\b(\d+)\+?\s+years/); return m ? +m[1] : 0; }
function pageWant(pref, years) { return +pref === 1 || +pref === 2 ? +pref : years >= 10 ? 2 : 1; }

// ---- the page on screen, drawn with the renderer's numbers
function textWidth(text, size, bold) { const table = SPEC.widths[bold ? 'bold' : 'regular']; let units = 0; for (const c of text) units += table[c] || 600; return units * size / 1000; }
/** One layout of the look file: its sizes from airy to tight, and from 100 on the open ones a short single page gets. */
// From 200 on: the sizes of two pages, and from 300 on: one page instead of a thin second one (pageRule in the look file).
const sizeAt = i => i >= 300 ? SPEC.pageRule.one[i - 300] : i >= 200 ? SPEC.pageRule.two[i - 200] : i >= 100 ? SPEC.onePage.roomy[i - 100] : SPEC.layouts[i];
const roomOf = a => SPEC.page.w - 2 * a.margin;
const headFits = (l, a) => textWidth(l.t, a.body, true) + (l.detail ? textWidth(' | ' + l.detail, a.meta) : 0) + (l.dates ? textWidth(l.dates, a.meta, true) + 14 : 0) + 2 <= roomOf(a);
// No word stands alone on the last line: the renderer ends the line before it one word early, and so does the page on screen (the last
// two words are held together with a hard space, which setRef reads as a plain one). Same rule as builder-app/src/house/spec.ts.
function lineWords(text, size, room) {
  const out = []; let words = 0, used = 0, gap = 0, open = false;
  for (const word of text.split(/( )/)) for (const part of word.replace(/([^\W\d_]-)(?=[^\W\d_])/gu, '$1\u0000').split('\u0000')) {
    if (!part) continue;
    const step = textWidth(part, size);
    if (part === ' ') { gap += step; open = false; continue; }
    if (used && used + gap + step > room) { out.push(words); words = used = gap = 0; open = false; }
    if (!open) words += 1;
    used += gap + step; gap = 0; open = true;
  }
  return [...out, words];
}
function noLone(text, size, room) {
  const rows = lineWords(text, size, room), words = text.split(' ');
  if (rows.length < 2 || rows[rows.length - 1] !== 1 || rows[rows.length - 2] < 3 || words.length < 3) return text;
  const tail = words.slice(-2), head = words.slice(0, -2).join(' ');
  if (!tail.every(w => /[\p{L}\p{N}]/u.test(w)) || textWidth(tail.join(' '), size) > room) return text;
  return [-1, 1].every(slip => lineWords(head, size, room + slip).length === rows.length - 1) ? head + ' ' + tail.join('\u00a0') : text;
}
/** Job and school headings that need a second line at a size. */
function longHeads(d, i) { const a = sizeAt(i); return lines(d).filter(l => l.k === 'head' && !headFits(l, a)).length; }
function resumeHtml(d, index) {
  const a = sizeAt(index == null ? SPEC.start : index), L = lines(d), out = [], open = [];
  const labels = L.filter(l => l.k === 'row' && l.label).map(l => textWidth(l.label, a.body));
  const column = labels.length ? Math.min(roomOf(a) * SPEC.shareOfSkillColumn, Math.max(...labels) + SPEC.skillColumnGap) : 0;
  const start = (tag, cls) => { out.push('<' + tag + ' class="' + cls + '">'); open.push('</' + tag + '>'); }, close = n => { while (open.length > n) out.push(open.pop()); };
  const cell = (cls, ref, t) => '<span class="' + cls + '" data-ref="' + ref + '">' + esc(t) + '</span>';
  // the headings of one section share one shape: when one needs a second line for its company or school, all of them get it
  const tall = new Set(); let group = [];
  [...L, { k: 'h' }].forEach(l => { if (l.k === 'h') { if (group.some(g => !headFits(g, a))) group.forEach(g => tall.add(g)); group = []; } else if (l.k === 'head' && l.detail) group.push(l); });
  start('header', 'top');
  L.forEach((l, n) => {
    if (l.k === 'name' || l.k === 'headline' || l.k === 'contact') out.push('<div class="ln ' + l.k + '" data-ref="' + l.ref + '">' + esc(l.t) + '</div>');
    else if (l.k === 'h') { close(0); start('section', 'sec'); out.push('<h2 class="ln h"' + (l.ref ? ' data-ref="' + l.ref + '"' : '') + '>' + esc(l.t) + '</h2>'); }
    else if (l.k === 'head') {
      close(1); start('div', 'grp' + (l.more ? '' : ' plain'));
      const org = l.detail ? cell('org', l.ref + ':org', l.detail) : '', oneLine = headFits(l, a) && !tall.has(l);
      out.push('<div class="ln head' + (org && !oneLine ? ' tall' : '') + '"><div class="left">' + cell('role', l.ref + (l.ref.startsWith('edu') ? ':degree' : ':title'), l.t) + (org && oneLine ? '<span class="bar"> | </span>' + org : '') + '</div>' + (l.dates ? cell('dates', l.ref + ':dates', l.dates) : '') + '</div>' + (org && !oneLine ? '<div class="ln head2">' + org + '</div>' : ''));
    } else if (l.k === 'row') {
      if (open.length < 2) start('div', 'rows');
      const own = l.ref !== 'certs';
      out.push('<div class="ln row">' + (l.label ? '<span class="lab" style="width:' + column + 'pt"' + (own ? ' data-ref="' + l.ref + ':label">' + esc(l.label.replace(/:$/, '')) : '>' + esc(l.label)) + '</span>' : '') + cell('its', own ? l.ref + ':items' : 'certs', noLone(l.t, a.body, roomOf(a) - (l.label ? column : 0))) + '</div>');
    } else if (l.k === 'earlier') { close(1); start('div', 'grp plain'); out.push('<div class="ln" data-ref="earlier" data-lead="' + esc(l.lead) + '">' + esc(l.t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>') + '</div>'); }
    else if (l.k === 'bullet') { if (open.length < 2) start('div', 'grp'); out.push('<div class="ln li"><span class="dot">\u2022</span>' + cell('tx', l.ref, noLone(l.t, a.body, roomOf(a) - SPEC.bulletIndent)) + '</div>'); }
    else { close(1); start('div', 'grp plain'); out.push('<div class="ln" data-ref="' + l.ref + '">' + esc(noLone(l.t, a.body, roomOf(a))) + '</div>'); }
  });
  close(0);
  return out.join('');
}
/** Sizes and gaps of one layout; `air` opens the page up a little, as the renderer does when a whole job moved to page 2. */
function layoutCss(index, air) {
  const a = sizeAt(index), x = air || 0, second = 'color:' + SPEC.second + ';', size = (s, l) => 'font-size:' + s + 'pt;line-height:' + l + 'pt;', below = v => 'margin-bottom:' + (+v.toFixed(2)) + 'pt';
  return 'body{margin:0;color:' + SPEC.ink + ';font-family:Arial,"Liberation Sans",Helvetica,sans-serif;' + size(a.body, a.line) + 'width:' + roomOf(a) + 'pt;padding:' + a.top + 'pt ' + a.margin + 'pt 0}'
    + '.ln{margin:0;padding:0;overflow-wrap:break-word}.top{text-align:center;' + below(a.sectionGap) + '}.name{font-weight:700;' + size(a.nameSize, a.nameLine) + below(a.nameAfter) + '}.headline{font-weight:700;' + size(a.titleSize, a.titleLine) + below(a.titleAfter) + '}.contact{' + second + size(a.contactSize, a.contactLine) + '}'
    + '.sec{' + below(a.sectionGap + 4 * x) + '}.sec:last-child{margin-bottom:0}.h{font-weight:700;' + size(a.headingSize, a.headingLine) + 'padding-bottom:' + a.rulePad + 'pt;border-bottom:' + a.rule + 'pt solid ' + SPEC.ruleColor + ';' + below(a.headingAfter + 0.7 * x) + '}'
    + '.grp{' + below(a.jobGap + 2.6 * x) + '}.grp.plain{' + below(a.jobGap * SPEC.plainRowGapShare + 2.6 * x) + '}.grp:last-child{margin-bottom:0}.li:not(:last-child),.row:not(:last-child){' + below(a.bulletGap + x) + '}.head:not(:last-child),.head2:not(:last-child){' + below(a.headingToText) + '}.head.tall{margin-bottom:0}'
    + '.head{display:flex;justify-content:space-between;align-items:baseline;column-gap:14pt}.left{flex:1 1 0;min-width:0}.role,b{font-weight:700}.org,.bar{' + second + 'font-size:' + a.meta + 'pt}.bar{white-space:pre}.dates{flex:none;' + second + 'font-weight:700;font-size:' + a.meta + 'pt;text-align:right}'
    + '.li,.row{display:flex}.dot{flex:none;width:' + SPEC.bulletIndent + 'pt}.tx,.its{flex:1 1 0;min-width:0}.lab{flex:none;' + second + 'padding-right:8pt;box-sizing:border-box}.lab[data-ref]::after{content:":"}[data-lead]::before{content:attr(data-lead);font-weight:700}';
}

const api = { setLook, look: () => SPEC, PUNCT_RE, fixPunct, esc, lines, textToResume, resumeToText, plainText, cleanData, getRef, setRef, yearsOf, pageWant, resumeHtml, layoutCss, longHeads, sizeAt };
return api;
});
