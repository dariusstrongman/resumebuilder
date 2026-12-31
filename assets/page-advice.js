// PAGE_ADVICE (12-29): "1 page or 2?" read from the customer's own resume, in the browser. No network, no AI, nothing stored but the pick.
// judgeResumeLength(text) -> null (not a resume, or nothing to judge) or { level: 'one' | 'between' | 'two', words, years, jobs }.
// It counts what a finished resume would keep, not raw length: repeated lines, headings, contact and personal lines, references,
// hobbies, soft-skill filler and the tail of long skill lists do not count. years and jobs are null unless they were read with confidence.
// The limits come from the finished layout: see tests/page-advice.test.mjs.
(function (root) {
  var LIMITS = { between: 750, two: 1150 };   // 12-31: the writer shortens. A resume with 751 counted words came out at 417 and left page 2 almost empty, so 2 pages is only suggested when a lot is left after that
  var SUMMARY_CAP = 50, SKILLS_CAP = 80, COURSES_CAP = 60;

  var HEADS = {
    job: 'experience|work experience|professional experience|relevant experience|employment|employment history|work history|career history|professional background|career summary and experience|industry experience|clinical experience|teaching experience|military service|military experience|work|jobs|' +
      'experiencia|experiencia laboral|experiencia profesional|historial laboral|trayectoria profesional|expérience|expériences|expérience professionnelle|expériences professionnelles|parcours professionnel|berufserfahrung|beruflicher werdegang|berufspraxis|berufliche erfahrung|werdegang|' +
      'experiência|experiência profissional|experiências profissionais|histórico profissional|esperienza|esperienze|esperienza professionale|esperienze professionali|esperienza lavorativa|esperienze lavorative|werkervaring|arbeidsverleden|doświadczenie|doświadczenie zawodowe|przebieg kariery|' +
      'pengalaman|pengalaman kerja|riwayat pekerjaan|kinh nghiệm|kinh nghiệm làm việc|iş deneyimi|iş tecrübesi|deneyim|arbetslivserfarenhet|erhvervserfaring|arbeidserfaring|työkokemus|pracovní zkušenosti|munkatapasztalat|опыт работы|профессиональный опыт|досвід роботи|εργασιακή εμπειρία|الخبرة|الخبرات العملية|الخبرة العملية|कार्य अनुभव|工作经历|工作经验|工作經歷|工作經驗|職歴|職務経歴|경력|경력사항',
    old: 'earlier experience|additional experience|previous experience|other experience|earlier career|earlier roles|prior experience|other employment|previous employment|additional work history|earlier work history|weitere berufserfahrung|otras experiencias|autres expériences',
    study: 'education|education and training|education and certifications|academic background|academic qualifications|educational background|educational qualification|educational qualifications|qualifications académiques|academic history|training and education|' +
      'educación|formación|formación académica|estudios|formation|formations|études|diplômes|ausbildung|bildung|bildungsweg|studium|schulbildung|ausbildung und studium|educação|formação|formação acadêmica|formação académica|istruzione|istruzione e formazione|formazione|opleiding|opleidingen|wykształcenie|edukacja|pendidikan|riwayat pendidikan|học vấn|trình độ học vấn|eğitim|utbildning|uddannelse|utdanning|koulutus|образование|освіта|εκπαίδευση|التعليم|المؤهلات|शिक्षा|教育背景|教育经历|學歷|学歴|학력',
    summary: 'summary|professional summary|career summary|executive summary|profile|professional profile|personal profile|about|about me|objective|career objective|personal statement|summary of qualifications|resumen|resumen profesional|perfil|perfil profesional|objetivo|profil|profil professionnel|à propos|objectif|kurzprofil|über mich|perfil profissional|resumo|resumo profissional|sobre mim|profilo|profilo professionale|obiettivo|profiel|podsumowanie|podsumowanie zawodowe|profil zawodowy|o mnie|tentang saya|ringkasan|mục tiêu nghề nghiệp|özet|hakkımda|о себе|个人简介|自我评价|自己pr|자기소개',
    skills: 'skills|technical skills|key skills|core skills|core competencies|competencies|areas of expertise|expertise|technologies|tools|software|computer skills|it skills|skills and tools|skills summary|additional skills|professional skills|languages|language skills|habilidades|competencias|aptitudes|conocimientos|idiomas|compétences|compétences techniques|langues|kenntnisse|fähigkeiten|edv-kenntnisse|sprachen|sprachkenntnisse|it-kenntnisse|kompetenzen|competências|habilidades técnicas|conhecimentos|competenze|competenze tecniche|lingue|vaardigheden|talen|umiejętności|języki|języki obce|keahlian|keterampilan|kemampuan|bahasa|kỹ năng|ngoại ngữ|beceriler|yetenekler|yabancı dil|навыки|языки|навички|المهارات|اللغات|कौशल|技能|专业技能|語言能力|スキル|資格・スキル|기술',
    course: 'certifications|certificates|certification|licenses|licences|licenses and certifications|certifications and licenses|training|courses|professional development|awards|honors|honors and awards|awards and honors|achievements|key achievements|publications|affiliations|memberships|professional memberships|certificaciones|certificados|cursos|premios|certificats|formations complémentaires|zertifikate|weiterbildung|weiterbildungen|certificações|cursos e certificações|certificazioni|corsi|certificaten|cursussen|certyfikaty|kursy|kursy i certyfikaty|sertifikat|pelatihan|sertifikasi|chứng chỉ|sertifikalar|сертификаты|курсы|证书|資格|자격증',
    keep: 'projects|key projects|selected projects|personal projects|academic projects|volunteer|volunteering|volunteer experience|volunteer work|community involvement|community service|leadership|leadership experience|activities|extracurricular activities|internships|internship|internship experience|proyectos|voluntariado|projets|bénévolat|projekte|ehrenamt|praktika|projetos|voluntariado|progetti|volontariato|projecten|vrijwilligerswerk|projekty|wolontariat|proyek|organisasi|pengalaman organisasi|dự án|hoạt động|projeler|проекты|项目经历|프로젝트',
    drop: 'references|referees|reference|hobbies|interests|hobbies and interests|interests and hobbies|personal interests|personal details|personal information|personal data|personal|bio data|declaration|contact|contact details|contact information|additional information|referencias|intereses|datos personales|aficiones|contacto|références|centres d\'intérêt|loisirs|coordonnées|referenzen|interessen|hobbys|persönliche daten|kontakt|referências|interesses|dados pessoais|contato|referenze|interessi|dati personali|contatti|referenties|interesses|persoonlijke gegevens|zainteresowania|dane osobowe|referencje|hobi|data pribadi|data diri|referensi|sở thích|thông tin cá nhân|người tham chiếu|hobiler|kişisel bilgiler|referanslar|хобби|личные данные|兴趣爱好|个人信息|趣味'
  };
  // Lists asked with a person's own words have no built-in names: "constructor" is a word like any other (12-30)
  var MONTHS = Object.create(null);
  ('jan january januar janvier enero ene janeiro gennaio januari styczeń stycznia ocak tháng|feb february februar février fév fevrier febrero fevereiro fev febbraio februari luty lutego şubat|mar march märz maerz mär mrz mars marzo março marco maart maret marzec marca mart|apr april avril avr abril abr aprile kwiecień kwietnia nisan|may mai mayo maio maggio mag mei maj maja mayıs|jun june juni juin junio junho giugno giu czerwiec czerwca haziran|jul july juli juillet juil julio julho luglio lug lipiec lipca temmuz|aug august août aout agosto ago augustus agustus sierpień sierpnia ağustos|sep sept september septembre septiembre setembro set settembre wrzesień września eylül|oct okt october oktober octobre octubre outubro out ottobre ott październik października ekim|nov november novembre noviembre novembro listopad listopada kasım|dec dez des december dezember décembre decembre diciembre dic dezembro dicembre desember grudzień grudnia aralık|')
    .split('|').forEach(function (names, i) { names.split(' ').forEach(function (n) { if (n) MONTHS[n] = i + 1; }); });
  delete MONTHS['tháng'];

  var NOW_WORDS = 'present|current|currently|now|today|ongoing|to date|till date|till now|actualidad|actual|actualmente|presente|hoy|heute|jetzt|laufend|aujourd\'hui|aujourd’hui|présent|ce jour|en cours|atual|atualmente|o momento|oggi|attuale|in corso|heden|nu|obecnie|teraz|nadal|sekarang|saat ini|hiện tại|nay|halen|günümüz|devam|настоящее время|по настоящее время|н\\.в\\.|сейчас|至今|现在|現在|현재|الآن|حتى الآن|वर्तमान';
  var MONTH = '(?:(\\p{L}{3,11})\\.?,?[ /-]?(?:de |del |of )?|(?:\\d{1,2}[./-])?(\\d{1,2})[./-]|tháng (\\d{1,2})[ ,/]*)?';
  var DAY = '(?:\\d{1,2}(?:st|nd|rd|th|\\.)?[ ](?=\\p{L}{3}))?';
  var YEAR = '((?:19|20)\\d\\d|[\'’]\\d\\d)(?:[年./-](\\d{1,2})(?!\\d)(?:[./-]\\d{1,2}(?!\\d))?月?)?年?';
  var DATE = DAY + MONTH + YEAR;
  var SEP = '\\s*(?:-+|–|—|−|~|→|\\bto\\b|\\buntil\\b|\\btill\\b|\\bbis\\b|\\bà\\b|\\bau\\b|\\bal\\b|\\baté\\b|\\bhasta\\b|\\ba\\b|\\bdo\\b|\\btot\\b|\\bsampai\\b|\\bđến\\b|\\bpo\\b|по|до|至|から)\\s*';
  var RANGE = new RegExp('(?:^|[^\\p{L}\\d/.-])' + DATE + SEP + '(?:(?:the |la |l\'|le )?(' + NOW_WORDS + ')(?!\\p{L})|' + DATE + ')', 'iu');
  var SINCE = new RegExp('(?:^|[^\\p{L}])(?:since|seit|depuis|desde|dal|od|sejak|sinds|с)\\s+' + DATE + '(?!\\d)', 'iu');
  var BULLET = /^\s*(?:[•●▪▫■□◦‣⁃∙·►▶➢➤✓✔★☆♦◆❖*○]|[-–—](?=\s)|(?=\s)|(?=\s)|o(?=\s+[A-Z])|\d{1,2}[.)](?=\s))\s*/;
  var EMAIL = /[^\s@|]+@[^\s@|]+\.[a-z]{2,}/i;
  var PHONE = /(?:\+?\d[\d ().-]{7,}\d)/;
  var LINK = /(?:https?:\/\/|www\.|linkedin\.com|github\.com)\S*/ig;
  var PERSONAL = /^(?:date of birth|d\.?o\.?b\b|birth|place of birth|nationality|marital status|civil status|gender|sex|religion|father|mother|spouse|passport|id no|age|height|weight|address|phone|mobile|tel|email|e-mail|geburts|geboren|familienstand|staatsangeh|nacionalidad|fecha de nacimiento|estado civil|date de naissance|nationalité|situation|data de nascimento|nacionalidade|data di nascita|nazionalità|data urodzenia|tempat|agama|status|jenis kelamin|ngày sinh|giới tính|doğum|medeni)(?![\p{L}])[^.]{0,80}$/iu;
  var FILLER = /references? (?:are |is )?(?:available|furnished|provided)|available (?:up)?on request|i hereby declare|the above (?:information|particulars)|true (?:and correct )?to the best of my|page \d+ of \d+|^page \d+$|curriculum vitae|^r[ée]sum[ée]$/i;
  var SOFT = /^(?:excellent |strong |good |great |effective |highly |very |self[- ]?|a )?(?:team[- ]?player|hard[- ]?work\w*|motivat\w+|punctual\w*|reliab\w+|dependab\w+|communicat\w+(?: skills?)?|interpersonal(?: skills?)?|organi[sz]ed|detail[- ]oriented|fast learner|quick learner|multi[- ]?task\w*|problem[- ]solv\w*|time management|leadership|positive attitude|work(?:s|ing)? (?:well )?under pressure|flexib\w+|adaptab\w+|honest\w*|results?[- ](?:driven|oriented)|go[- ]getter)[.,]?$/i;
  var SCHOOL = /universi|college|\bschool\b|bachelor|master'?s|\bb\.?sc?\b|\bm\.?sc?\b|\bb\.?a\b|\bmba\b|diploma|degree|instituto? tecnol|gymnasium|hochschule|lycée|escuela|colegio|escola|faculdade|szkoła|sekolah|\bged\b|\bgpa\b/i;
  var STATED = /(\d{1,2})\s*\+?\s*(?:years|yrs|años|ans d|jahre|anos|anni|jaar|lat|tahun|năm|yıl)/ig;
  var CJK = /[぀-ヿ㐀-鿿가-힯]/g;

  var headOf = Object.create(null);
  Object.keys(HEADS).forEach(function (kind) { HEADS[kind].split('|').forEach(function (name) { headOf[name] = headOf[name] || kind; }); });

  function wordsIn(text) {
    var cjk = (text.match(CJK) || []).length;
    return (text.replace(CJK, ' ').match(/[\p{L}\p{N}$€£%][\p{L}\p{N}\p{M}.,'’%$€£/+&#-]*/gu) || []).length + Math.round(cjk / 1.8);
  }
  function headingKind(line) {
    var raw = line.replace(BULLET, '').replace(/[:：\s_=|.·•*#▪■●◆♦~<>-]+$/u, '').replace(/^[\s_=|*#\d.)-]+/u, '').trim();
    if (!raw || raw.length > 48 || /[.;,]$/.test(line.trim())) return null;
    if (/^(?:\p{L} )+\p{L}$/u.test(raw)) raw = raw.replace(/ /g, '');           // S K I L L S
    var name = raw.toLowerCase().replace(/\s*[&/+]\s*/g, ' and ').replace(/\s+/g, ' ');
    if (headOf[name]) return headOf[name];
    if (/^(?:projects|publications)\b/.test(name) || line.split(/\s+/).length > 5) return null;
    // "WORK EXPERIENCE (12 YEARS)", "Employment / Erfahrung": the first half decides, only when the line looks like a heading
    var half = name.split(/ and | und | et | y | e | i | dan | - | \(/)[0].trim();
    return raw === raw.toUpperCase() || /:$/.test(line.trim()) ? headOf[half] || null : null;
  }
  // "EXPERIENCE: Marketing Coordinator at ...": a heading with its text on the same line -> [kind, rest]
  function inlineHeading(line) {
    var m = /^\s*([\p{L}][\p{L} &/'-]{2,40}):\s+(\S.*)$/u.exec(line);
    var kind = m && headOf[m[1].toLowerCase().replace(/\s*[&/]\s*/g, ' and ').replace(/\s+/g, ' ').trim()];
    return kind && (m[1] === m[1].toUpperCase() || wordsIn(m[2]) > 25) ? [kind, m[2]] : null;
  }
  // A short line in capitals, or closed by a colon, that we do not know: a new part of the resume all the same.
  function newPart(line) {
    var t = line.trim(), w = t.split(/\s+/).length;
    return !BULLET.test(t) && w <= 5 && t.length >= 5 && !/\d/.test(t) && /\p{L}{3}/u.test(t) && (t === t.toUpperCase() && t !== t.toLowerCase() && !/[.,;]$/.test(t));
  }
  function monthOf(name, first, second) {
    if (name) return MONTHS[name.toLowerCase()] || -1;
    var n = Number(first || second || 0);
    return n >= 1 && n <= 12 ? n : 0;
  }
  function yearOf(text, thisYear) {
    var n = Number(text.replace(/\D/g, ''));
    return n > 99 ? n : n + (n + 2000 > thisYear ? 1900 : 2000);
  }
  // One dated stretch in a line: start and end in years, sure = both months known (or still open).
  function rangeIn(line, now) {
    var clean = line.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ');
    // "Jul - Sep 2017" is "Jul 2017 - Sep 2017"
    clean = clean.replace(/(^|[^\p{L}])(\p{L}{3,10})\.?( ?[-–—] ?)(\p{L}{3,10})\.? ((?:19|20)\d\d)/u, function (all, lead, a, dash, b, y) {
      return MONTHS[a.toLowerCase()] && MONTHS[b.toLowerCase()] ? lead + a + ' ' + y + dash + b + ' ' + y : all;
    });
    var m = RANGE.exec(clean), since = m ? null : SINCE.exec(clean);
    var g = m || since;
    if (!g) return null;
    // no lookbehind anywhere (Safari before 16.4 cannot read it): the character before the date is part of the match, so step over it
    var found = g[0].replace(/^[^\p{L}\d'’]/u, ''), at = g.index + g[0].length - found.length;
    // "no injuries since 2021" is a duty; "Cashier, Target, since 2021" is a job
    if (since && (/[.;]$/.test(clean.trim()) || at && !/[,|(–-]\s*$/.test(clean.slice(0, at)))) return null;
    var thisYear = Math.floor(now), word = monthOf(g[1]);
    var from = yearOf(g[4], thisYear), fromMonth = word > 0 ? word : monthOf('', g[2] || g[3], g[5]);
    // a year with no month counts from its middle, so "2015 - 2020" is 5 years and never 6
    var start = from + (fromMonth ? (fromMonth - 1) / 12 : 0.5), end = now, endMonth = 1;
    if (m && !m[6]) {
      var w = monthOf(m[7]);
      endMonth = w > 0 ? w : monthOf('', m[8] || m[9], m[11]);
      end = yearOf(m[10], thisYear) + (endMonth ? endMonth / 12 : 0.5);
    }
    if (from < 1955 || from > thisYear || end > now + 1.1 || end < start && from !== Math.floor(end)) return null;
    end = Math.max(start, end); start = Math.min(start, now);
    return { start: start, end: Math.min(end, now), sure: !!fromMonth && !!endMonth, text: found, at: at };
  }
  function linesOf(text) {
    var t = String(text || '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ')
      .replace(/[\u200b-\u200f\u00ad\ufeff\u2060]/g, '').replace(/(\p{Ll})-\n(\p{Ll})/gu, '$1$2')
      .replace(/((?:19|20)\d\d\s*[-–—])[ ]*\n(?=\s*[\p{L}\d])/gu, '$1 ').replace(/((?:19|20)\d\d\s*[-–—]\s*\p{L}{3,10}\.?)[ ]*\n(?=(?:19|20)\d\d)/gu, '$1 ')
      .replace(/([ ,]\p{L}{3,10}\.?)\n(?=(?:19|20)\d\d\s*[-–—])/gu, '$1 ');   // dates cut by a line end
    var lines = t.split('\n');
    // a flat paste (no line breaks): break at the bullets and at known all-capital headings
    if (lines.filter(function (l) { return l.trim(); }).length <= 4 && t.length > 700) {
      t = t.replace(/\s+(?=[•●▪■◦‣►➢✓])/g, '\n').replace(/([.;:])\s+(?=[A-Z][A-Z &]{5,}(?:\s|$))/g, '$1\n');
      t = t.replace(/(^|\s)((?:[A-ZÀ-Þ]{4,}(?: (?:AND|&|[A-ZÀ-Þ]{4,})){0,3}):?)(?=\s)/g, function (all, before, name) { return headingKind(name) ? '\n' + name + '\n' : all; });
      lines = t.split('\n');
    }
    // two columns read side by side: a wide gap is a column edge
    var out = [];
    lines.forEach(function (line) {
      var parts = line.split(/\t+|\s{4,}/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (!parts.length) out.push('');
      if (parts.length === 2 && RANGE.test(parts[1]) && wordsIn(parts[1]) < 8) parts = [parts.join('  ')];   // title ......... dates
      parts.forEach(function (p, i) { out.push(p); if (i) out.columns = (out.columns || 0) + 1; });
    });
    return out;
  }

  function judgeResumeLength(text, today) {
    var raw = String(text || '').slice(0, 60000);
    if (wordsIn(raw) < 25) return null;
    if (typeof root.looksLikeJobPosting === 'function' && root.looksLikeJobPosting(raw)) return null;
    var date = today ? new Date(today) : new Date(), now = date.getFullYear() + date.getMonth() / 12;
    var lines = linesOf(raw), section = 'top', heads = 0, kinds = {}, seen = [], ranges = [], allRanges = 0;
    var used = { summary: 0, skills: 0, course: 0, other: 0 }, stated = 0, unsure = false, item = null, groups = 0, plain = [], bulletBefore = false, endedWell = true;
    var skillSeen = Object.create(null), blank = true;

    function close() {
      if (!item) return;
      var it = item; item = null;
      var body = it.text.replace(LINK, ' ').replace(EMAIL, ' ').trim();
      if (!body || FILLER.test(body) || PERSONAL.test(body) || SOFT.test(body)) return;
      if (it.kind === 'drop') return;
      if (it.kind === 'top' && (EMAIL.test(it.text) || PHONE.test(it.text) || wordsIn(body) < 14)) return;   // name, title, address
      var tokens = body.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [], set = Object.create(null), size = 0;
      tokens.forEach(function (w) { if (!set[w]) { set[w] = 1; size++; } });
      if (it.kind === 'skills') {
        body.split(/[,;|•·/\n]+/).forEach(function (part) {
          var key = part.replace(/^[^:]*:/, '').toLowerCase().trim();
          if (!key || skillSeen[key] || SOFT.test(part.trim())) return;
          skillSeen[key] = 1; used.skills += wordsIn(part);
        });
        return;
      }
      if (size >= 5) {                                         // the same duty again, word for word or nearly
        for (var i = 0; i < seen.length; i++) {
          var both = 0;
          for (var w in set) if (seen[i].set[w]) both++;
          if (both / (size + seen[i].size - both) >= 0.7) return;
        }
        seen.push({ set: set, size: size });
      }
      var n = wordsIn(body);
      if (it.kind === 'summary' || it.kind === 'top') used.summary += n;
      else if (it.kind === 'course') used.course += n;
      else used.other += n;
    }

    var columns = lines.columns || 0;
    lines = [].concat.apply([], lines.map(function (line) {
      var split = inlineHeading(line);
      return split ? ['', line.slice(0, line.indexOf(':') + 1), split[1]] : [line];
    }));
    lines.forEach(function (line) {
      if (!line.trim()) { close(); blank = true; return; }
      var kind = headingKind(line);
      if (kind) {
        close(); heads++; kinds[kind] = 1; section = kind === 'old' ? 'job' : kind;
        if (kind === 'old') unsure = true;
        bulletBefore = false; blank = true; endedWell = true; plain = [];
        return;
      }
      if (section !== 'job' && section !== 'top' && newPart(line)) { close(); section = 'keep'; blank = true; return; }
      var bullet = BULLET.test(line), body = line.replace(BULLET, '').trim();
      if (!body) return;
      var range = rangeIn(body, now);
      if (range && (section === 'drop' || section === 'skills' || section === 'summary') && !bullet) { close(); section = 'keep'; unsure = true; }
      if (range && section === 'top' && !heads && !SCHOOL.test(body)) { close(); section = 'job'; }   // no headings at all: the jobs start here
      if (range && wordsIn(body.replace(range.text, '')) <= 16) {
        allRanges++;
        if (!bullet || range.at === 0 && wordsIn(body) < 14) {
          if (section === 'job' && !SCHOOL.test(body)) { ranges.push(range); plain = []; }
        }
      }
      if (/\d/.test(body)) { STATED.lastIndex = 0; for (var s; (s = STATED.exec(body));) if ((section === 'summary' || section === 'top' || /experien|expérien|erfahrung|esperien|ervaring|doświad|pengalaman|kinh nghi|deneyim/i.test(body)) && Number(s[1]) < 60) stated = Math.max(stated, Number(s[1])); }
      if (section === 'job') {
        if (!range && !bullet && /(?:19|20)\d\d/.test(body) && wordsIn(body) < 14 && !/[.;]$/.test(body) && !/^\p{Ll}/u.test(body)) unsure = true;   // a date we could not read
        if (bullet) {
          if (!bulletBefore && plain.length) groups++;         // bullets under a plain line that held no dates
          plain = []; 
        } else if (!range && (blank || endedWell) && /^\p{Lu}/u.test(body) && wordsIn(body) <= 12 && !/[.;:]$/.test(body)) plain.push(body);
        bulletBefore = bullet;
        endedWell = /[.!?;]$/.test(body);
      }
      // a wrapped line belongs to the item before it
      var joins = item && !bullet && !range && !blank && (/^[\p{Ll}\d(&,$€£%]/u.test(body) || !/[.!?:;]$/.test(item.text) && wordsIn(item.last) >= 8);
      if (joins) { item.text += ' ' + body; item.last = body; }
      else { close(); item = { text: body, last: body, kind: section }; }
      blank = false;
    });
    close();

    if (!heads && /(?:^|\n)\s*(?:dear\s+\p{L}|to whom it may concern|sehr geehrte|estimad[oa]s? |madame, monsieur)/iu.test(raw)) return null;   // a cover letter
    var contact = EMAIL.test(raw) || PHONE.test(raw);
    var signs = (contact ? 1 : 0) + Math.min(heads, 3) + Math.min(allRanges, 2) + (/linkedin\.com/i.test(raw) ? 1 : 0);
    var years4 = (raw.match(/\b(?:19|20)\d\d\b/g) || []).length;
    if (signs < 2 && !(contact && years4)) return null;        // a letter, an article, a recipe: nothing to say
    if (!kinds.job && !kinds.keep && !kinds.study && !allRanges && !contact) return null;

    var words = used.other + Math.min(used.summary, SUMMARY_CAP) + Math.min(used.skills, SKILLS_CAP) + Math.min(used.course, COURSES_CAP);
    var career = careerOf(ranges, stated, unsure || groups > 0 || !kinds.job || columns > 3);
    var level = words >= LIMITS.two ? 'two' : words >= LIMITS.between ? 'between' : 'one';
    if (level === 'between' && ranges.length === 1) level = 'one';   // one job: there are no older jobs to keep
    // "older" is only said to somebody with older jobs; a posting that got past the detector has no dates and no contact: say nothing
    if (!allRanges && !contact && !(kinds.job && kinds.study)) return null;
    return { level: level, words: words, years: career.years, jobs: career.jobs, older: career.span >= 5 && ranges.length >= 3 };
  }

  // Years actually worked (overlaps once) and the number of dated jobs. Any doubt leaves both out.
  function careerOf(ranges, stated, unsure) {
    var none = { years: null, jobs: null, span: 0 };
    if (!ranges.length) return none;
    var sorted = ranges.slice().sort(function (a, b) { return a.start - b.start || b.end - a.end; });
    var total = 0, from = sorted[0].start, to = sorted[0].end, gaps = 0;
    sorted.slice(1).forEach(function (r) {
      if (r.start > to + 0.01) { if (r.start - to > (r.sure ? 0.09 : 0.6)) gaps++; total += to - from; from = r.start; to = r.end; }
      else to = Math.max(to, r.end);
    });
    total += to - from;
    var span = to - sorted[0].start, sure = ranges.every(function (r) { return r.sure; });
    var out = { years: null, jobs: null, span: span };
    // a company's own dates around the dates of its positions would count one job twice
    var nested = sorted.some(function (r) { return sorted.filter(function (o) { return o !== r && o.start >= r.start - 0.01 && o.end <= r.end + 0.01; }).length >= 2; });
    var twins = sorted.some(function (r, i) { return i && r.start === sorted[i - 1].start && r.end === sorted[i - 1].end; });
    var years = Math.floor(total + 0.09);
    if (unsure || nested || twins || !sure && (gaps || span - total > 0.5) || years < 2 || ranges.length < 2 || stated && Math.abs(stated - years) > 1) return out;
    out.years = years; out.jobs = ranges.length;
    return out;
  }

  function adviceText(advice) {
    if (!advice) return '';
    if (advice.level === 'one') return 'Your experience fits well on 1 page.';
    return '1 page is highly recommended. Pick 2 only if this job needs your ' + (advice.older ? 'older jobs too.' : 'extra detail.');
  }

  // PAGE_CHOICE: what the person picked, never what we recommend. The tab's own pick wins; a link opened in a new tab
  // (cart email, 10-pack email, sign-in email) finds the last pick made in this browser for 24 hours, until an order is finished.
  // What this tab already shows (own) comes before a pick made in another tab.
  var KEY = 'atshack:page-choice', KEEP = 24 * 60 * 60 * 1000;
  var choice = {
    get: function (own) {
      try {
        var asked = new URLSearchParams(location.search).get('pages');
        var mine = sessionStorage.getItem(KEY);
        if (mine === '1' || mine === '2') return mine;
        if (asked === '1' || asked === '2') return asked;
        if (own === '1' || own === '2') return own;
        var kept = JSON.parse(localStorage.getItem(KEY));
        if (kept && (kept.pages === '1' || kept.pages === '2') && Date.now() - kept.at < KEEP) return kept.pages;
      } catch (_) {}
      return null;
    },
    done: function () { try { localStorage.removeItem(KEY); } catch (_) {} },
    set: function (pages) {
      pages = pages === '2' ? '2' : '1';
      try { sessionStorage.setItem(KEY, pages); } catch (_) {}
      try { localStorage.setItem(KEY, JSON.stringify({ pages: pages, at: Date.now() })); } catch (_) {}
    }
  };

  // A long resume we could not read (odd headings, columns, no dates) still gets the 2-page link. Counts each different line once.
  function longAnyway(text, advice) {
    if (!text || typeof root.looksLikeJobPosting === 'function' && root.looksLikeJobPosting(text)) return false;
    var seen = {}, words = 0;
    String(text).split(/\r?\n/).forEach(function (l) {
      l = l.trim().toLowerCase();
      if (!l || Object.prototype.hasOwnProperty.call(seen, l)) return;
      seen[l] = 1;
      var cjk = (l.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length;
      words += cjk > l.length / 3 ? cjk / 1.7 : l.split(/\s+/).length;
    });
    return words >= (advice ? 1600 : 1000);
  }

  // The one message under the length options. Its space is kept from the first paint, so nothing below it moves.
  function pageAdvice(box, options) {
    var line = box.querySelector('[data-advice-text]'), take = box.querySelector('[data-advice-take]'), timer, last = null, advice = null;
    function show() {
      if (options.long) options.long(!!advice && advice.level !== 'one' || longAnyway(last, advice), !!advice);      // 12-31, Darius: when it fits on 1 page, 2 is not offered
      var words = options.long ? '' : adviceText(advice);      // then the box itself says it
      if (line.textContent !== words) line.textContent = words;
      take.hidden = true;      // 12-31, Darius: we push 1 page; 2 is only in the list
    }
    function read() {
      var text = options.text() || '';
      if (text !== last) {
        last = text;
        try { advice = judgeResumeLength(text); } catch (_) { advice = null; }
      }
      show();
    }
    take.addEventListener('click', function () { options.choose('2'); show(); options.focus(); });
    return { now: read, soon: function () { clearTimeout(timer); timer = setTimeout(read, 350); }, show: show };
  }

  root.judgeResumeLength = judgeResumeLength;
  root.ATSPageAdvice = { judge: judgeResumeLength, longAnyway: longAnyway, text: adviceText, choice: choice, attach: pageAdvice };
})(typeof window !== 'undefined' ? window : globalThis);
