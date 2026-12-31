// fast.mjs (12-30): assets/posting-match.js for reading a million postings in a row: the same answers, less work. The page's own file is not changed.
// Four spots in it do again, for every line, what never changes. Each is swapped here by its exact text; when that text changes this stops with a clear
// message. Proof that the answers are the same: scripts/job_feed/fast_same.mjs
export function fast(js) {
  const swap = (what, from, to) => { if (js.split(from).length !== 2) throw new Error(`fast.mjs: "${what}" is not in assets/posting-match.js any more. Look at it, or load the file as it is`); js = js.replace(from, () => to); };
  // a pattern that is nowhere in the line has no matches to list
  swap('conditions', "Array.from(line.matchAll(new RegExp(re.source, 'gi'))).forEach(", "(re.test(line) ? Array.from(line.matchAll(new RegExp(re.source, 'gi'))) : []).forEach(");
  // flat() of the same few skill names, asked for every pair of them
  swap('flat', "  function flat(s) {\n    return ", "  var FLAT = new Map();\n  function flat(s) {\n    if (typeof s !== 'string' || s.length > 60) return flat1(s); var v = FLAT.get(s); if (v === undefined) { if (FLAT.size > 20000) FLAT.clear(); FLAT.set(s, v = flat1(s)); } return v;\n  }\n  function flat1(s) {\n    return ");
  swap('papers', "(line.match(PAPER) || [])", "(/certificat|licen[cs]e|permit|credential|endorsement|clearance/i.test(line) && line.match(PAPER) || [])");
  // the long list of names: only the names that start with the two letters at hand are tried, in the list's own order
  swap('names', "    while ((m = FINDER.exec(body)) !== null) {\n      var word = BY_FORM", "    while ((m = FASTFIND(FINDER, body)) !== null) {\n      var word = BY_FORM");
  swap('names, the finder', "  function skillsIn(", "  var FASTFIND = globalThis.ATSFastFinder(FINDER);\n  function skillsIn(");
  return js;
}
/** A stand-in for FINDER.exec(text): (start or a sign)(one of many names)(what may follow). Same hits, same order, same lastIndex. */
globalThis.ATSFastFinder = (re) => {
  const src = re.source, open = '(^|[^A-Za-z0-9])('; if (!src.startsWith(open) || re.flags !== 'gi') throw new Error('fast.mjs: the finder has another shape now');
  const parts = []; let depth = 0, from = open.length, end = -1;                            // the names between the outer brackets
  for (let i = from, set = false; i < src.length; i++) { const c = src[i]; if (c === '\\') i++; else if (set) set = c !== ']'; else if (c === '[') set = true; else if (c === '(') depth++; else if (c === ')') { if (!depth) { parts.push(src.slice(from, i)); end = i; break; } depth--; } else if (c === '|' && !depth) { parts.push(src.slice(from, i)); from = i + 1; } }
  const after = src.slice(end + 1), first = new Map(), always = [];
  // the first letter or sign of a name, in small letters; a name that starts with anything but a plain character is tried everywhere
  parts.forEach((p, i) => { const a = /^(?:\\([^A-Za-z0-9])|([A-Za-z0-9]))/.exec(p), rest = a && p.slice(a[0].length), b = rest && /^(?:\\([^A-Za-z0-9])|([A-Za-z0-9]))(?![?*{])/.exec(rest); if (!a || /^[?*+{]/.test(rest)) return always.push(i); const k = (a[1] || a[2]).toLowerCase(); if (!first.has(k)) first.set(k, []); first.get(k).push([i, b ? (b[1] || b[2]).toLowerCase() : '']); });
  const ready = new Map(), pick = (x, y) => { const k = x + y; let r = ready.get(k); if (r === undefined) { const list = always.concat((first.get(x) || []).filter(([, z]) => !z || z === y).map(([i]) => i)).sort((a, b) => a - b); r = list.length ? new RegExp('(' + list.map((i) => parts[i]).join('|') + ')' + after, 'iy') : null; ready.set(k, r); } return r; };
  const plain = (c) => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122), low = (s, i) => { const c = s[i]; return c === undefined ? '' : c >= 'A' && c <= 'Z' ? c.toLowerCase() : c; };
  return (_, text) => {
    for (let at = re.lastIndex; at <= text.length; at++) {
      for (const skip of at === 0 ? [0, 1] : [1]) {                                         // the start of the line, or one sign before the name
        if (skip && (at >= text.length || plain(text.charCodeAt(at)))) continue;
        const r = pick(low(text, at + skip), low(text, at + skip + 1)); if (!r) continue; r.lastIndex = at + skip; const m = r.exec(text); if (!m) continue;
        re.lastIndex = r.lastIndex; const hit = [text.slice(at, at + skip) + m[0], text.slice(at, at + skip), m[1]]; hit.index = at; return hit;
      }
    }
    re.lastIndex = 0; return null;
  };
};
/** For answering people on our own server (server/job-feed/worker.mjs): fast(), and one resume against hundreds of jobs is taken apart once, a skill that
 *  400 jobs ask for is looked up once. What is remembered about a resume is dropped by ATSForgetResumes(), which the worker calls after every answer. */
export function serve(js) {
  js = fast(js);
  const swap = (what, from, to) => { if (js.split(from).length !== 2) throw new Error(`fast.mjs: "${what}" is not in assets/posting-match.js any more. Look at it`); js = js.replace(from, () => to); };
  swap('short forms', "  function shortForms(text) {\n    var out = [],", "  function shortForms(text) {\n    if (!/\\([A-Z]/.test(text)) return [];\n    var out = [],");      // the pattern below needs exactly that
  swap('the resume', 'var R = new Resume(cv), names', 'var R = RESUMES.get(cv); if (!R) { if (RESUMES.size > 24) RESUMES.clear(); RESUMES.set(cv, R = new Resume(cv)); R.memo = new Map(); } var names');
  swap('the skill', ': R.find(s.label, names, named);', ": once(R, names.length ? '' : 'f' + named + s.label, function () { return R.find(s.label, names, named); });");
  swap('the condition', "var got = R.condition(c.label, c.line, now || new Date()), low", "var got = once(R, now ? '' : 'c' + c.label + '\\n' + c.line, function () { return R.condition(c.label, c.line, now || new Date()); }), low");
  swap('names met so far', '    return (CACHE[s + asIs] = T);', '    if (++CACHED > 20000) { CACHE = Object.create(null); CACHED = 0; }\n    return (CACHE[s + asIs] = T);');      // the page never fills it, a server that runs for weeks would
  swap('the list of one job', 'var text = clean(posting), r = read(text), cv', 'var text = clean(posting), r = readOnce(text), cv');
  swap('the check', '  function check(posting, resume, now) {', "  var CACHED = 0, RESUMES = new Map(); globalThis.ATSForgetResumes = function () { RESUMES.clear(); };\n  function once(R, k, f) { if (!k) return f(); var v = R.memo.get(k); if (!v) R.memo.set(k, v = f()); return Object.assign({}, v, { hits: (v.hits || []).map(function (h) { return h.slice(); }) }); }\n  var READ = new Map();\n  function readOnce(text) {      // a job's own list, for the next resume or the next person: nothing personal in it\n    var r = READ.get(text); if (!r) { if (READ.size > 3000) READ.clear(); READ.set(text, r = read(text)); }\n    var copy = function (x) { return Object.assign({}, x); }; return Object.assign({}, r, { skills: r.skills.map(copy), words: r.words.map(copy), asks: r.asks.slice(), own: r.own.slice() });\n  }\n  function check(posting, resume, now) {");
  return js;
}
