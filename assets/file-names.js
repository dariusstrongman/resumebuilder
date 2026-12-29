// FILE_NAMES (12-29): every resume and letter saves as "First-Last-Resume.pdf", like the files in the email.
// The order's own file_names win when they pass the same check the email step uses; otherwise the name comes from the resume's
// name line by the engine's rule (fileNames in the resume engine: accents folded, titles and suffixes dropped, particles kept).
// A name with no Latin letters, or no name at all, gives "Resume.pdf".
(function (root) {
  var SUFFIX = /^(?:jr|sr|ii|iii|iv|v|rn|bsn|msn|dnp|md|do|dds|dmd|phd|edd|jd|mba|cpa|pe|pmp|cfa|esq)\.?$/i;
  var PARTICLE = /^(?:da|das|de|del|della|den|der|di|dos|du|la|le|van|von)$/i;
  var FOLD = { 'Æ': 'AE', 'æ': 'ae', 'Ð': 'D', 'ð': 'd', 'Ø': 'O', 'ø': 'o', 'Ł': 'L', 'ł': 'l', 'Œ': 'OE', 'œ': 'oe', 'ß': 'ss', 'Þ': 'Th', 'þ': 'th' };
  // First lines that are a job title or a heading, on a resume saved without a name
  var NOT_NAME = /\b(?:manager|supervisor|engineer|assistant|specialist|coordinator|technician|analyst|developer|director|associate|representative|administrator|officer|consultant|designer|teacher|nurse|driver|accountant|intern|operator|clerk|lead)s?$|^(?:professional |career |executive )?(?:summary|profile|objective|experience|education|skills|contact|about me)$|^(?:work|professional) experience$|^(?:r[ée]sum[ée]|cv|curriculum vitae)\b/i;

  function nameParts(value) {
    if (typeof value !== 'string' || !value.trim() || /@|^(?:resume|curriculum vitae)$/i.test(value.trim())) return [];
    var clean = value.trim().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[ÆæÐðØøŁłŒœßÞþ]/g, function (c) { return FOLD[c]; })
      .replace(/[‐‑‒–—−]/g, '-').replace(/[^A-Za-z,\s-]/g, '');
    var fields = clean.split(',').map(function (f) { return f.trim(); }).filter(Boolean), first = fields[0] || '';
    var names = fields.length === 2 && !/\s/.test(first) && !SUFFIX.test(fields[1]) ? [fields[1], first] : [first];
    var words = names.join(' ').split(/\s+/).map(function (w) { return w.replace(/^-+|-+$/g, '').replace(/-+/g, '-'); }).filter(Boolean);
    while (words.length > 1 && SUFFIX.test(words[words.length - 1])) words.pop();
    if (words.length < 2) return words;
    var surname = words.length - 1;
    while (surname > 1 && PARTICLE.test(words[surname - 1])) surname--;
    return [words[0]].concat(words.slice(surname));
  }
  function fromName(name) {
    var prefix = nameParts(name).map(function (p) {
      return p.toUpperCase() === p ? p.toLowerCase().replace(/(^|-)[a-z]/g, function (m) { return m.toUpperCase(); }) : p;
    }).join('-');
    if (prefix.length > 100) prefix = '';                      // the email step takes names up to 128 characters
    var resume = prefix ? prefix + '-Resume' : 'Resume', cover = prefix ? prefix + '-Cover-Letter' : 'Cover-Letter';
    return { resume: { pdf: resume + '.pdf', docx: resume + '.docx' }, cover_letter: { pdf: cover + '.pdf', docx: cover + '.docx' } };
  }
  // The name line is the first line of a finished resume. Anything that cannot be a person's name gives ''.
  function nameLine(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.replace(/^[#*\s]+|[*\s]+$/g, ''); }).filter(Boolean), first = lines[0] || '';
    if (!first || first.length > 60 || /[@|:;•/]|\d/.test(first) || first.split(/\s+/).length > 7 || NOT_NAME.test(first)) return '';
    var again = lines.slice(1).some(function (l) { return l.toLowerCase().indexOf(first.toLowerCase()) === 0; });   // a title that also heads a job
    return again ? '' : first;
  }
  function forOrder(result, text) {
    var given = (result && result.file_names) || {}, own = fromName(nameLine(text || (result && result.resume_text)));
    function pick(group, ext) {
      var name = given[group] && given[group][ext];
      return typeof name === 'string' && name.length <= 128 && /^[A-Za-z0-9][A-Za-z0-9-]*\.(?:pdf|docx)$/.test(name) && name.slice(-ext.length - 1) === '.' + ext ? name : own[group][ext];
    }
    return { resume: { pdf: pick('resume', 'pdf'), docx: pick('resume', 'docx') }, cover_letter: { pdf: pick('cover_letter', 'pdf'), docx: pick('cover_letter', 'docx') } };
  }
  // A stored file opens under its storage name unless the link asks for another one.
  function storedLink(url, name) {
    try {
      var u = new URL(url);
      if (!/\.supabase\.co$/.test(u.hostname) || u.pathname.indexOf('/storage/v1/object/') !== 0) return url;
      u.searchParams.set('download', name);
      return u.href;
    } catch (_) { return url; }
  }
  root.ATSFileNames = { fromName: fromName, nameLine: nameLine, forOrder: forOrder, storedLink: storedLink };
})(typeof window !== 'undefined' ? window : globalThis);
