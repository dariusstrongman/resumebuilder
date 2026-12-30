// FILE_NAMES (12-29): every resume and letter saves as "First-Last-Resume.pdf", like the files in the email.
// The order's own file_names win when they pass the same check the email step uses; otherwise the name comes from the resume's
// name line by the engine's rule (fileNames in the resume engine: accents folded, titles and suffixes dropped, particles kept).
// A name with no Latin letters, or no name at all, gives "Resume.pdf".
(function (root) {
  var SUFFIX = /^(?:jr|sr|ii|iii|iv|v|rn|bsn|msn|dnp|md|do|dds|dmd|phd|edd|jd|mba|cpa|pe|pmp|cfa|esq)\.?$/i;
  var TITLE = /^(?:dr|mr|mrs|ms|miss|mx|prof|professor|sir|dame|rev|herr|frau|ing|dipl)$/i;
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
    while (words.length > 1 && TITLE.test(words[0])) words.shift();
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
  // A finished order without its resume PDF (12-30): what is true, in one place. '' when the PDF is there. The server's own sentence (pdf_notice) wins,
  // because only the server knows that the PDF comes by email; without it nothing is promised. No page makes a PDF of its own.
  function lateNote(result) {
    var r = result || {}, said = typeof r.pdf_notice === 'string' ? r.pdf_notice.trim().slice(0, 400) : '', word = !!r.resume_docx_base64;
    var letter = r.cover_docx_base64 && !r.cover_pdf_base64 ? 'Your cover letter is here as a Word file' + (r.resume_pdf_base64 ? ', without a PDF for now.' : '.') : '';
    if (r.resume_pdf_base64) return letter;
    if (!word) return 'Your files aren\u2019t ready yet. All the words of your resume are on this page. Need the files? Write to contact@atshack.com.';
    return [said || 'The PDF can\u2019t be made right now. Your Word file is ready. Try again in a few minutes for the PDF.', letter].filter(Boolean).join(' ');
  }
  root.ATSFileNames = { fromName: fromName, nameLine: nameLine, forOrder: forOrder, lateNote: lateNote };
})(typeof window !== 'undefined' ? window : globalThis);
