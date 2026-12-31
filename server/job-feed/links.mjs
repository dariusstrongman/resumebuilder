// links.mjs (12-31): one job link in, the posting out: { title, company, place, pay, text, closed, cut, system }. A field the posting does not have stays ''.
// Where it may look: the public posting address of a hiring system it knows; else the page itself, only when its robots.txt allows it, it answers normally
// and it holds schema.org JobPosting data. One request to each, never a second try, never a way around a "no". Sites that forbid it are not asked at all.
// What comes back is a stranger's text: it goes into the person's own box as plain text, for them to read, exactly as if they had pasted it.
import { away, mayRead } from './away.mjs';
import { feed, outside } from '../../supabase/functions/_shared/job-feed/open.mjs';

export const NEVER = /(^|\.)((linkedin|indeed|ziprecruiter|glassdoor)\.[a-z.]+|lnkd\.in|indeedhi\.re|indeedjobs\.com)$/i, MOST = 19000;
const lower = (s) => s.replace(/[A-Z]+/g, (c) => c.toLowerCase());      // letters of other alphabets can grow when they are made small, and every position after them would be wrong
const no = (why, more) => ({ why, ...more }), word = (v) => /^[\w.~-]{1,120}$/.test(v || '') && !/^\.+$/.test(v), str = (v) => (typeof v === 'string' || typeof v === 'number' ? line(String(v)) : '');

// ---- text out of a page: letters only. One walk from left to right, so a page made to be slow is not slow
const DROP = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'object', 'svg', 'head', 'title', 'select', 'textarea', 'button']), BLOCK = /^(p|div|br|hr|ul|ol|li|h[1-6]|tr|table|section|article|header|footer|dl|dt|dd|blockquote|pre)$/;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', bull: '\u2022', middot: '\u00b7', hellip: '\u2026', reg: '\u00ae', trade: '\u2122', copy: '\u00a9', deg: '\u00b0', eacute: '\u00e9', egrave: '\u00e8', aacute: '\u00e1', iacute: '\u00ed', oacute: '\u00f3', uacute: '\u00fa', ntilde: '\u00f1', ouml: '\u00f6', uuml: '\u00fc', auml: '\u00e4', szlig: '\u00df', ccedil: '\u00e7', frac12: '\u00bd', euro: '\u20ac', pound: '\u00a3', sect: '\u00a7', zwnj: '', zwj: '', shy: '' };
export const plain = (s) => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,9}));/gi, (all, d, x, n) => { if (n) return NAMED[n] ?? NAMED[n.toLowerCase()] ?? all; const c = d ? +d : parseInt(x, 16); try { return c < 32 && c !== 10 && c !== 9 ? ' ' : String.fromCodePoint(c); } catch { return ''; } });
// letters nobody can see (zero width, turned direction, the "tag" letters): a person must be able to read everything that is in their box
const unseen = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff0-\ufffb]|[\u{e0000}-\u{e0fff}]|[\ud800-\udfff](?![\udc00-\udfff])(?<![\ud800-\udbff][\udc00-\udfff])/gu, '');
const line = (s) => unseen(plain(s).replace(/<[^<>]{1,400}>/g, ' ')).replace(/\s+/g, ' ').trim();
const ALONE = /^(br|hr|img|input|meta|link|wbr|source|area|col|embed|track)$/, SHORT = /^(p|dt|dd|td|th|tr|option)$/;      // the second: the next one of its kind ends it
/** Is this opening tag one that a browser does not show? */
function unshown(tag) {
  if (!/hidden|style/i.test(tag)) return false; const css = /\sstyle\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i.exec(tag)?.[1] || '';
  return /\shidden(?=[\s=>\/]|$)/i.test(tag.replace(/"[^"]*"|'[^']*'/g, '""')) || /(^|[;"'\s])(display\s*:\s*none|visibility\s*:\s*(hidden|collapse)|opacity\s*:\s*[0.]+(?![.\d])|font-size\s*:\s*[0.]+(?![.\d]))/i.test(plain(css).replace(/\/\*.*?(\*\/|$)/gs, ''));
}
/** Where the element that opened before `at` ends: its own closing tag, those of the same name inside it counted. One walk, never back */
function past(low, name, at) {
  const tags = new RegExp('<(/?)' + name + '(?![a-z\\d-])', 'g'); tags.lastIndex = at; let deep = 1, m;
  while ((m = tags.exec(low))) { if (!m[1]) { if (SHORT.test(name)) return m.index; deep++; } else if (!--deep) { const e = low.indexOf('>', m.index); return e < 0 ? low.length : e + 1; } }
  return low.length;
}
function strip(html) {
  let out = '', at = 0; const low = lower(html);
  while (at < html.length) {
    const lt = html.indexOf('<', at); if (lt < 0) { out += html.slice(at); break; } out += html.slice(at, lt);
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); if (e < 0) break; at = e + 3; continue; }
    const m = /^<(\/?)([a-z][a-z\d]*)/.exec(low.slice(lt, lt + 24)); if (!m) { if (/^<[!?]/.test(low.slice(lt, lt + 2))) { const e = html.indexOf('>', lt); if (e < 0) break; at = e + 1; } else { out += '<'; at = lt + 1; } continue; }
    const e = html.indexOf('>', lt); if (e < 0) break; at = e + 1;                      // a tag that never ends: the rest is not text
    if (!m[1] && DROP.has(m[2]) && html[e - 1] !== '/') { const c = low.indexOf('</' + m[2], at); if (c < 0) break; const f = html.indexOf('>', c); at = f < 0 ? html.length : f + 1; out += ' '; }
    else if (!m[1] && !ALONE.test(m[2]) && e - lt < 5000 && unshown(html.slice(lt, e + 1))) { at = past(low, m[2], at); out += ' '; }      // a person who copies the page does not get it either
    else if (m[2] === 'li' && !m[1]) out += '\n\u2022 '; else if (BLOCK.test(m[2])) out += /^(p|h\d|ul|ol|table|section)$/.test(m[2]) ? '\n\n' : '\n'; else if (m[2] === 'td' || m[2] === 'th') out += ' ';
  }
  return out;
}
/** Plain lines out of HTML, also when it was packed twice ("&lt;p&gt;"). Text that is no HTML comes out as it is. */
export function words(html) {
  let t = String(html ?? ''); if (/<\/?[a-z][^<>]{0,200}>/i.test(t)) t = strip(t.replace(/\r?\n/g, /<(p|br|li|div)\b/i.test(t) ? ' ' : '\n')); t = plain(t);
  for (let i = 0; i < 2 && /<\/?(p|br|li|ul|ol|div|span|strong|b|em|i|u|a|h[1-6]|table|script|style|iframe|img|svg|font)\b[^<>]{0,2000}>/i.test(t); i++) t = plain(strip(t));
  return unseen(t.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ')).split('\n').map((l) => l.trim()).join('\n').replace(/\u2022 ?\n+(?=[^\n\u2022])/g, '\u2022 ').replace(/^\u2022$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/(\n\u2022 [^\n]*)\n\n(?=\u2022 )/g, '$1\n').trim();
}

// ---- the facts beside the text
const UNIT = { hour: 'an hour', hourly: 'an hour', day: 'a day', daily: 'a day', week: 'a week', weekly: 'a week', month: 'a month', monthly: 'a month', year: 'a year', yearly: 'a year', annual: 'a year', annually: 'a year' };
/** "$22 to $26 an hour". Nothing stated, or no money named: ''. The unit only when the posting gives it. */
export function payOf(min, max, money, unit) {
  const n = (v) => { const x = typeof v === 'string' ? +v.replace(/[,\s$]/g, '') : +v; return Number.isFinite(x) && x > 0 ? x : 0; }; let a = n(min), b = n(max); if ((!a && !b) || !/^[A-Z]{3}$/.test(money || '')) return ''; if (a && b && a > b) [a, b] = [b, a];
  const f = (v) => (money === 'USD' ? '$' : money + ' ') + v.toLocaleString('en-US', v % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}), per = UNIT[String(unit || '').toLowerCase().replace(/^per[- ]|[- ](salary|wage|pay)$/g, '')];
  return (a && b && a !== b ? f(a) + ' to ' + f(b) : (a ? (b ? '' : 'From ') : 'Up to ') + f(a || b)) + (per ? ' ' + per : '');
}
const EMPTY = /^(unavailable|n\/?a|null|undefined|none|unknown|not specified|-+)$/i, some = (...a) => [...new Set(a.map(str).filter((x) => /[a-z\d]/i.test(x) && !EMPTY.test(x)))].join(', ');
const places = (list, far) => { const l = [...new Set(list.filter(Boolean))], t = l.slice(0, 3).join('; ') + (l.length > 3 ? ` and ${l.length - 3} more` : ''); return far && !/\bremote\b/i.test(t) ? (t ? `Remote, ${t}` : 'Remote') : t; };
const parts = (list) => list.map(([head, body]) => { const t = words(body); return t ? (head ? line(head) + '\n' : '') + t : ''; }).filter(Boolean).join('\n\n');
function done(system, j) {
  let text = (j.text || '').trim(); const title = str(j.title).slice(0, 200), cut = text.length > MOST; if (cut) text = text.slice(0, text.lastIndexOf('\n', MOST) > MOST - 2000 ? text.lastIndexOf('\n', MOST) : MOST).trim();
  if (!title || text.length < 80) return no(j.closed ? 'closed' : 'no-job'); return { title, company: str(j.company).slice(0, 200), place: str(j.place).slice(0, 200), pay: str(j.pay).slice(0, 120), text, closed: !!j.closed, cut, system };
}

// ---- the hiring systems. at(u, path): the public address of this one posting; read(answer): the job
const uid = /^[\da-f]{8}-[\da-f-]{27}$/i, path = (u) => u.pathname.split('/').filter(Boolean), gh = (board, id) => `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}?pay_transparency=true`;
const GREENHOUSE = (d) => { const r = Array.isArray(d.pay_input_ranges) && d.pay_input_ranges.length === 1 ? d.pay_input_ranges[0] : null; return { title: d.title, company: d.company_name, place: d.location?.name, pay: r ? payOf(r.min_cents / 100, r.max_cents / 100, r.currency_type) : '', text: words(d.content) }; };
export const SYSTEMS = {
  greenhouse: { at(u, p) { if (!/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(u.hostname)) return ''; if (p[0] === 'embed') { const b = u.searchParams.get('for'), t = u.searchParams.get('token') || u.searchParams.get('gh_jid'); return word(b) && /^\d+$/.test(t || '') ? gh(b, t) : ''; } const f = feed(u); return f ? f.url + '?pay_transparency=true' : ''; }, read: GREENHOUSE },
  lever: {
    at(u, p) { const eu = u.hostname === 'jobs.eu.lever.co'; return (eu || u.hostname === 'jobs.lever.co') && word(p[0]) && uid.test(p[1] || '') ? `https://api.${eu ? 'eu.' : ''}lever.co/v0/postings/${p[0]}/${p[1]}` : ''; },
    read(d) { const s = d.salaryRange || {}, c = d.categories || {}; return { title: d.text, company: '', place: places(Array.isArray(c.allLocations) && c.allLocations.length ? c.allLocations.map(str) : [str(c.location)], d.workplaceType === 'remote'), pay: payOf(s.min, s.max, s.currency, s.interval), text: parts([['', d.description || d.descriptionPlain], ...(Array.isArray(d.lists) ? d.lists : []).map((l) => [l?.text, l?.content]), ['', d.salaryDescription], ['', d.additional || d.additionalPlain]]) }; }
  },
  smartrecruiters: {
    at(u, p) { if (!/^(jobs|careers)\.smartrecruiters\.com$/.test(u.hostname) || !word(p[0])) return ''; const id = /^\d+/.exec(p[1] || '')?.[0] || (uid.test(p[1] || '') ? p[1] : ''); return id ? `https://api.smartrecruiters.com/v1/companies/${p[0]}/postings/${id}` : ''; },
    read(d) { const s = d.jobAd?.sections || {}, l = d.location || {}; return { title: d.name, company: d.company?.name, place: places([some(l.city, l.region) || str(l.fullLocation)], l.remote === true), pay: '', closed: d.active === false, text: parts(['companyDescription', 'jobDescription', 'qualifications', 'additionalInformation'].map((k) => [s[k]?.title, s[k]?.text])) }; }
  },
  workday: {
    at(u, p) {
      const a = /^([\w-]+)\.wd\d+\.myworkdayjobs\.com$/.exec(u.hostname), b = /^wd\d+\.myworkdaysite\.com$/.test(u.hostname), i = p.findIndex((x) => x === 'job' || x === 'details'); if (i < 1 || !p[i + 1] || !word(p[i - 1])) return '';
      const firm = a ? a[1] : b && i > 1 ? p[i - 2] : '', rest = p.slice(i + 1).filter((x) => !/^(apply|autofillWithResume|applyManually|useMyLastApplication)$/.test(x)); if (!word(firm) || !rest.length || rest.some((x) => /^(\.|%2e)+$/i.test(x))) return '';
      return `https://${u.hostname}/wday/cxs/${firm}/${p[i - 1]}/job/${rest.join('/')}`;
    },
    read(d) { const j = d.jobPostingInfo; return j ? { title: j.title, company: d.hiringOrganization?.name, place: places([str(j.location), ...(Array.isArray(j.additionalLocations) ? j.additionalLocations.map(str) : [])], /^(fully )?remote$/i.test(str(j.remoteType))), pay: '', closed: j.canApply === false, text: words(j.jobDescription) } : null; }
  },
  workable: {
    at(u, p) { const i = p.indexOf('j'); return u.hostname === 'apply.workable.com' && i === 1 && word(p[0]) && /^[A-Z\d]{6,16}$/i.test(p[2] || '') ? `https://apply.workable.com/api/v2/accounts/${p[0]}/jobs/${p[2].toUpperCase()}` : ''; },
    read(d) { const l = Array.isArray(d.locations) && d.locations.length ? d.locations : [d.location || {}]; return { title: d.title, company: d.account?.name || d.company, place: places(l.map((x) => (x?.hidden ? '' : some(x?.city, x?.region) || str(x?.country))), d.remote === true || d.workplace === 'remote'), pay: '', closed: !!d.state && d.state !== 'published', text: parts([['', d.description], ['Requirements', d.requirements], ['Benefits', d.benefits]]) }; }
  },
  recruitee: {
    at(u, p) { const i = p.indexOf('o'); return /^[\w-]+\.recruitee\.com$/.test(u.hostname) && i >= 0 && i < 2 && word(p[i + 1]) ? `https://${u.hostname}/api/offers/${p[i + 1]}` : ''; },
    read(d) { const o = d.offer, s = o?.salary || {}; return o ? { title: o.title, company: o.company_name, place: places((Array.isArray(o.locations) && o.locations.length ? o.locations : [o]).map((x) => some(x.city, x.state_code || x.state || x.state_name) || str(x.location || x.name)), o.remote === true), pay: payOf(s.min, s.max, s.currency, s.period), closed: !!o.status && o.status !== 'published', text: parts([['', o.description], ['Requirements', o.requirements]]) } : null; }
  },
  bamboohr: {
    at(u, p) { return /^[\w-]+\.bamboohr\.com$/.test(u.hostname) && (p[0] === 'careers' || p[0] === 'jobs') && /^\d+$/.test(p[1] || u.searchParams.get('id') || '') ? `https://${u.hostname}/careers/${p[1] || u.searchParams.get('id')}/detail` : ''; },
    read(d) { const j = d.result?.jobOpening, l = j?.location || {}, a = j?.atsLocation || {}; return j ? { title: j.jobOpeningName, company: '', place: places([some(l.city, l.state) || some(a.city, a.state)], String(j.locationType) === '1'), pay: str(j.compensation), closed: !!j.jobOpeningStatus && !/^open$/i.test(j.jobOpeningStatus), text: words(j.description) } : null; }
  }
};

// ---- a plain page: only its schema.org JobPosting
const kids = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? [v] : []), is = (o) => kids([].concat(o['@type'] || [])).concat([].concat(o['@type'] || [])).some((t) => typeof t === 'string' && /^(https?:\/\/schema\.org\/)?JobPosting$/i.test(t));
export function postings(page) {
  const low = lower(page), found = []; let at = 0;
  const walk = (v, deep) => { if (deep > 6 || found.length > 50) return; for (const o of kids(v)) if (o && typeof o === 'object') { if (is(o)) found.push(o); else for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item', 'mainEntityOfPage']) if (o[k]) walk(o[k], deep + 1); } };
  for (let n = 0; n < 200; n++) {
    const s = low.indexOf('<script', at); if (s < 0) break; const e = low.indexOf('>', s), c = e < 0 ? -1 : low.indexOf('</script', e); if (c < 0) break; at = c + 8;
    if (!/type\s*=\s*["']?application\/ld\+json/.test(low.slice(s, Math.min(e, s + 600)))) continue; const raw = page.slice(e + 1, c).replace(/^\s*(<!--|\/\/<!\[CDATA\[|<!\[CDATA\[)|(-->|\/\/\]\]>|\]\]>)\s*$/g, '');
    try { walk(JSON.parse(raw), 0); } catch { try { walk(JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' ')), 0); } catch { /* not readable: not guessed at */ } }      // real line ends inside a text are a common mistake
  }
  return found;
}
// ---- does the page itself say that it is over? Only a whole sentence that says so and nothing else counts: "until the position is filled", "if this job is closed",
// "not accepting resumes from agencies" use the same words about another time, way or job. Not clear means open: a person sees that for themselves, a wrong "closed" loses them the job
const JOBS = '(?:job|position|posting|vacancy|role|opening|requisition|opportunity|listing|advert|advertisement|ad|recruitment|competition)s?', JOB = `(?:(?:this|the|that|our) )?(?:(?:job|career|employment|vacant) )?${JOBS}(?: (?:you (?:are|were) (?:looking for|trying to (?:view|access|reach|open)|interested in|viewing)|you (?:requested|selected|followed)))?`;
const NOW = '(?: (?:now|already|currently|since|recently|unfortunately))?', TAKES = '(?:any )?(?:(?:new|more|further|additional|online|other) )*(?:applications?|applicants?|candidates?|submissions?|resumes?)', FOR = `(?: (?:for|to) (?:this|the) (?:(?:job|career) )?${JOBS})?`, SHUT = '(?:closed|filled|expired|ended|inactive|unavailable|removed|withdrawn|cancell?ed|deactivated|archived|unpublished|taken down|taken offline)';
const END = `(?: (?:to|for) (?:new |all |further )?(?:applications?|applicants?|candidates?))?(?: (?:at this time|at the moment|right now|now|any ?more|any longer|already))?(?:(?:,|;| -)? (?:but(?! (?:please |you |do |just )*(?:apply|use|submit|send|complete|fill|can|may|should|must))|so|thanks?|please(?! (?:apply|use|submit|send|complete|fill))|and (?:is|are|was|has|have|we|you|can|cannot|no longer))\\b.*)?`;
const OVER = new RegExp('^(?:' + [
  `${JOB} (?:is|are|has|have|was)${NOW}(?: been)?${NOW} ${SHUT}${END}`,
  `${JOB} (?:is|are|has|have)${NOW}(?: been)? no longer (?:available|active|open|live|online|posted|advertised|vacant|being advertised|on offer|valid)${END}`,
  `${JOB} (?:no longer exists?|does not exist|is not active)(?: any ?more)?`,
  `(?:job|position|posting|vacancy|role|opening|requisition|opportunity|listing|recruitment|competition) (?:closed|filled|expired|no longer available)`,
  `(?:(?:we|the (?:company|employer|hiring team)|this (?:company|employer)|${JOB})(?: is| are| has| have|\\'re)? ?)?${NOW} ?(?:(?:is |are )?no longer(?: currently)? (?:accept(?:ing|s)?|tak(?:ing|es?)|receiv(?:ing|es?)|consider(?:ing|s)?|open to)|(?:is |are |has |have )?stopped (?:accepting|taking)|(?:is|are) not (?:(?:currently|presently|now) )?(?:accepting|taking))${NOW} ${TAKES}${FOR}${END}`,
  `applications?${FOR}(?: (?:is|are|has|have))?${NOW}(?: been)?${NOW} closed${FOR}${END}`, `applications?${FOR} (?:is|are) (?:no longer|not)(?: currently)?(?: being)? (?:accepted|taken|considered|possible|open)${FOR}${END}`,
  `(?:the |this )?(?:application|recruitment|hiring|submission)s? (?:window|period|process|deadline|phase)${FOR} (?:is|has|was)${NOW}(?: been)?${NOW} (?:closed|passed|ended|expired|over)${END}`, `(?:the )?(?:closing date|deadline)(?: for applications| to apply)?${FOR} has${NOW} passed${END}`,
  `(?:hiring|recruiting|recruitment)${FOR} (?:is|has)${NOW}(?: been)? (?:closed|ended|finished|completed?)${END}`, `(?:job |posting |position |application |requisition )?status ?:? ?(?:closed|filled|expired|inactive|no longer accepting applications)`
].join('|') + ')$', 'i');
// for a page without a posting: also the sentences of a page that is not there
const LOST = new RegExp(`^(?:(?:error )?404(?: error)?[ :-]*)?(?:(?:the |this )?(?:requested )?(?:page|${JOB})(?: you (?:requested|are looking for|were looking for))? (?:was |is |could |can )?(?:not|n\\'t|cannot)(?: be)? found|we (?:can(?:\\'t|not| not)|could(?:n\\'t| not)) find (?:that|this|the) (?:job|page|posting|position)(?: you (?:are|were) looking for| you requested)?)$`, 'i');
const ELSE = /\b(until|till|once|when|whenever|if|unless|after|before|alerts?|not (yet )?closed)\b/i, POLITE = /^(?:(?:oops|sorry|unfortunately|(?:please )?note|notice|important|update|attention|we are sorry|we're sorry|we apologi[sz]e|thank you for your interest)[,:!. -]*(?:but |that )*)+/i, OTHERS = /^(?:.{0,24}\b)?(?:similar|related|recommended|other|more|recently viewed|nearby|suggested)\b.{0,24}\b(?:jobs?|positions?|openings?|roles?|opportunities|vacancies)\b.{0,24}$|\byou (?:may|might) (?:also )?(?:like|be interested)/i;
/** seen: the page's plain lines; text: the posting's own words, which are no sign, also when they stand there in one long line; lost: is a page that is not there a sign too? */
export function isOver(seen, text = '', lost = false) {
  const flat = (v) => v.replace(/[\u2018\u2019\u02bc`]/g, "'").replace(/[\u2013\u2014]/g, '-').replace(/\s+/g, ' ').trim(), own = flat(text).toLowerCase(), begin = own.slice(0, 40); let inside = !begin;
  for (const raw of seen.slice(0, 200000).split('\n')) {
    const l = flat(raw.slice(0, 2000)); if (!inside && l.length > 20 && (own.startsWith(l.slice(0, 40).toLowerCase()) || l.toLowerCase().includes(begin))) inside = true;
    if (inside && text && l.length < 90 && OTHERS.test(l)) return false;      // from here on the page is about other jobs
    for (const part of l.match(/[^.!?]+[.!?]*/g) || []) {
      if (part.length > 220 || /\?/.test(part)) continue; const s = part.replace(/^[^a-z\d]+|[^a-z\d]+$/gi, '').replace(POLITE, ''); if (s.length < 9 || ELSE.test(s)) continue;
      if ((OVER.test(s) || (lost && LOST.test(s))) && !(own && own.includes(s.toLowerCase()))) return true;
    }
  }
  return false;
}
const name = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' && !Array.isArray(v) ? str(v.name) || str(v.legalName) : Array.isArray(v) ? name(v[0]) : '');
/** The parts of an address that can name one job: numbers, codes with a number in them, long names like shift-lead-dallas. Not years, not languages */
const namesOf = (u) => { const out = new Set(), all = path(u).concat([...u.searchParams.values()]); for (const raw of all) { let p; try { p = decodeURIComponent(raw); } catch { p = raw; } p = p.toLowerCase().replace(/\.(html?|aspx?|php|jsp)$/, ''); if (/^(19|20)\d\d$/.test(p)) continue; if (/\d/.test(p) || /^[^-_ ]+([-_ ][^-_ ]+){2,}$/.test(p)) out.add(p.replace(/[_ ]/g, '-')); for (const d of p.match(/[\da-f]{8}-[\da-f-]{27}|\d{4,}/g) || []) if (!/^(19|20)\d\d$/.test(d)) out.add(d); } return out; };
/** 'same', 'other' or '' (cannot be told): is the address a posting gives for itself the job this link names? One job often has two spellings, so one shared number or name is enough */
export function about(v, u) {
  const x = outside(typeof v === 'string' ? v : ''); if (!x || x.hostname.replace(/^www\./, '') !== u.hostname.replace(/^www\./, '')) return ''; const a = namesOf(x), b = namesOf(u), ends = (y) => y.pathname.replace(/\/$/, '').toLowerCase();
  if ([...a].some((n) => b.has(n))) return 'same'; if (ends(x) === ends(u)) return a.size && b.size ? 'other' : 'same';
  if (a.size) return 'other'; const p = path(x), q = path(u); return p.length === q.length && p.length > 1 && p.slice(0, -1).join() === q.slice(0, -1).join() ? 'other' : '';
}
export function fromPage(page, u, now = Date.now(), first = u) {      // first: the link as it was before it was sent on
  const which = (j) => { const w = [j.url, j['@id']].flatMap((v) => [about(v, u), about(v, first)]); return w.includes('same') ? 'same' : w.includes('other') ? 'other' : ''; };
  let all = postings(page); if (all.length > 1) { const mine = all.filter((j) => which(j) === 'same'), one = new Set(all.map((j) => str(j.title) + words(j.description))); all = mine.length ? mine.slice(0, 1) : one.size === 1 ? all.slice(0, 1) : []; }      // a page of many jobs: only the one this link names
  if (all.length && which(all[0]) === 'other') return null;      // the page of one job that is another one: never tailored for by mistake
  const j = all[0]; if (!j) return null; const text = words(j.description), pay = kids(j.baseSalary)[0] || {}, v = typeof pay.value === 'object' ? kids(pay.value)[0] || {} : { value: pay.value }, till = Date.parse(j.validThrough || '');
  const more = [['Responsibilities', j.responsibilities], ['Qualifications', j.qualifications], ['Skills', j.skills]].filter(([, b]) => typeof b === 'string' && b.length > 40 && !text.includes(words(b).slice(0, 60)));
  return { title: j.title || j.name, company: name(j.hiringOrganization), pay: payOf(v.minValue ?? pay.minValue ?? v.value, v.maxValue ?? pay.maxValue ?? v.value, pay.currency || v.currency, v.unitText || pay.unitText), closed: till < now - 864e5 || isOver(words(page), text), text: [text, parts(more)].filter(Boolean).join('\n\n'),
    place: places(kids(j.jobLocation).map((l) => { const a = kids(l.address)[0] || {}; return typeof l.address === 'string' ? str(l.address) : some(a.addressLocality, a.addressRegion) || str(name(a.addressCountry)); }), /TELECOMMUTE/i.test(str(j.jobLocationType))) };
}

// What a link can carry about the person who got it. SURE goes always. MAYBE is a job's own number on some sites (Greenhouse: token=4001): it goes only when it does not look like one and the rest still names the job
const SURE = /^(e-?mail|mail|user-?e?-?mail|(candidate|applicant|recipient|contact|to)-?e?-?mail|(first|last|full|user|given|family)-?name|user|user-?id|candidate-?id|applicant-?id|recipient-?id|contact-?id|person-?id|profile-?id|subscriber-?id|password|passwd|pwd|secret|otp|jwt|bearer|(access|auth|id|refresh|login|session|user|security|csrf|xsrf|magic|invite|candidate|api|sso)-?(token|key|code)|auth|authorization|sig|signature|hmac|x-amz-.*|session|session-?id|jsessionid|phpsessid|asp\.net-sessionid|mc-eid|mkt-tok|-?hsenc|-?hsmi|vero-id)$/i, MAYBE = /^(token|key|t|k|sid|hash|h|code|pass|ticket|nonce|uid)$/i, MAIL = /[^\s@\/=&?]@[^\s@\/=&?]+\.[a-z]{2,}/i;
/** Takes them off. u.taken says how many: a page that does not open without them is not called closed. */
export function clean(u) {
  let taken = 0; const mail = (v) => { let t = v; for (let i = 0; i < 2; i++) try { t = decodeURIComponent(t); } catch { break; } return MAIL.test(t) || MAIL.test(v); }, drop = (k) => { u.searchParams.delete(k); taken++; };
  if (/;(jsessionid|sessionid|sid|phpsessid)=/i.test(u.pathname)) { u.pathname = u.pathname.replace(/;(jsessionid|sessionid|sid|phpsessid)=[^\/;]*/gi, ''); taken++; }
  const segments = u.pathname.split('/'); if (segments.some(mail)) { u.pathname = segments.filter((x) => !mail(x)).join('/') || '/'; taken++; }
  const all = [...new Set(u.searchParams.keys())]; for (const k of all) if (SURE.test(k.replace(/_/g, '-')) || u.searchParams.getAll(k).some((v) => mail(v) || (/phone|mobile/i.test(k) && v.replace(/\D/g, '').length > 6))) drop(k);
  for (const k of all) if (MAYBE.test(k) && u.searchParams.has(k)) { const v = u.searchParams.get(k), rest = new URL(u.href); rest.searchParams.delete(k); if (!/^\d{1,14}$/.test(v) && (/^token$/i.test(k) || /^[\w.~+\/=%-]{8,}$/.test(v)) && namesOf(rest).size) drop(k); }
  return Object.assign(u, { taken });
}
/** The link as a person pastes it, as an address we may look at, without what is about them. null: not a link. */
export function linkOf(v) { let t = String(v || '').trim(); if (t.length > 2000 || /\s/.test(t)) return null; if (!/^https?:\/\//i.test(t)) t = /^[a-z\d-]+(\.[a-z\d-]+)+(\/|$)/i.test(t) ? 'https://' + t : ''; const u = outside(t.replace(/^http:/i, 'https:')); if (!u) return null; u.hash = ''; return clean(u); }
/** The spellings under which our own list may hold this job: without the marks of an advert, with and without /apply, both names of a Greenhouse board. */
export function spellings(u) {
  const c = new URL(u.href); for (const k of [...c.searchParams.keys()]) if (/^(utm_\w+|gh_src|source|src|ref|refid|lever-\w+|gclid|fbclid|msclkid|trk|iis|iisn|jobboard\w*|oga|mode|sid|bid|tid)$/i.test(k)) c.searchParams.delete(k);
  const bare = new URL(c.href); bare.search = ''; const out = new Set();
  for (const x of [u, c, bare]) { const h = x.href, cut = h.replace(/\/(apply|application)\/?(?=$|\?)/i, ''); for (const y of [h, cut]) { out.add(y); out.add(y.replace(/\/(?=$|\?)/, '')); if (!/\?|\/$/.test(y)) out.add(y + '/'); } }
  for (const x of [...out]) { if (/^https:\/\/job-boards\.(eu\.)?greenhouse/.test(x)) out.add(x.replace('//job-boards.', '//boards.')); else if (/^https:\/\/boards\.(eu\.)?greenhouse/.test(x)) out.add(x.replace('//boards.', '//job-boards.')); }
  if (bare.pathname !== '/') { const b = bare.href.replace(/\/((apply|application)\/?)?$/i, ''); out.add(b + '/apply'); out.add(b + '/application'); }      // for many jobs the list keeps the address of the application
  if (bare.pathname === '/') out.delete(bare.href), out.delete(bare.href.replace(/\/$/, '')); return [...out].slice(0, 32);
}
export const barred = (u) => NEVER.test(u.hostname);

const OFF = { inside: 'link', link: 'link', name: 'link', slow: 'slow', big: 'no-job', type: 'no-job', line: 'away' }, ROBOTS = new Map();
async function allowed(u, get) {      // robots.txt: missing is a yes; not to be had is a no. Remembered for an hour
  const was = ROBOTS.get(u.hostname); let t = was && was.till > Date.now() ? was.t : undefined;
  if (t === undefined) {
    let at = u.origin + '/robots.txt', r; for (let i = 0; i < 4; i++) { try { r = await get(at, { most: 512000, accept: 'text/plain, */*;q=0.1' }); } catch (e) { if (e.code === 'type') { r = { status: 404 }; break; } if (e.code !== 'big') throw e; r = { status: 500 }; } if (!r.to || barred(new URL(r.to))) break; at = r.to; }
    t = r.status === 200 ? r.text : r.status >= 400 && r.status < 500 && r.status !== 429 ? '' : null; ROBOTS.set(u.hostname, { t, till: Date.now() + (t === null ? 60000 : 3600000) }); if (ROBOTS.size > 500) ROBOTS.delete(ROBOTS.keys().next().value);
  }
  return t !== null && mayRead(t, u.pathname + u.search);
}
/** The whole reading. A job as in done(), or { why }: link, never, closed, refused, robots, slow, away, no-job */
export async function readLink(link, { get = away, now = Date.now(), ms = 10000 } = {}) {
  let u = linkOf(link); const first = u, gone = () => no(taken || first.taken ? 'link' : 'closed'); let taken = false; const end = Date.now() + ms, ask = (url, o) => { const left = end - Date.now(); if (left < 50) throw Object.assign(new Error('slow'), { code: 'slow' }); return get(url, { ...o, ms: Math.min(5000, left) }); };
  const known = async (system, url) => {      // one question to the system's own public address
    const r = await ask(url, { accept: 'application/json' }); if (r.status === 404 || r.status === 410) return no('closed'); if ([401, 403, 429, 451, 503].includes(r.status)) return no('refused'); if (r.status !== 200) return no('away');
    let d; try { d = JSON.parse(r.text); } catch { return no('away'); } const j = d && typeof d === 'object' ? SYSTEMS[system].read(d) : null; return j ? done(system, j) : no('no-job');
  };
  try {
    if (!u) return no('link');
    for (let hop = 0; hop <= 3; hop++) {
      if (barred(u)) return no('never'); const p = path(u);
      for (const s in SYSTEMS) { const at = SYSTEMS[s].at(u, p); if (at) return await known(s, at); }
      const jid = /^\d{5,}$/.test(u.searchParams.get('gh_jid') || '') ? u.searchParams.get('gh_jid') : '';      // a company's own page around a Greenhouse board; the number belongs to one board only, so a wrong board has no such job
      if (jid && !hop) { const host = u.hostname.split('.'), b = host.at(-2)?.length > 3 || host.length < 3 ? host.at(-2) : host.at(-3); if (word(b)) { const j = await known('greenhouse', gh(b.toLowerCase(), jid)); if (!j.why) return j; } }
      if (!(await allowed(u, ask))) return no('robots');
      const r = await ask(u.href); if (r.status >= 300 && r.status < 400) { if (!r.to) return no('link'); const to = new URL(r.to); if (to.pathname === '/' && u.pathname !== '/' && !to.search) return gone(); if (to.hostname !== u.hostname) taken = clean(to).taken > 0 || taken; u = to; continue; }
      if (r.status === 404 || r.status === 410) return gone(); if ([401, 403, 429, 451, 503].includes(r.status)) return no('refused'); if (r.status !== 200) return no('away');
      const board = jid && /greenhouse\.io\/(?:embed\/job_(?:board|app)(?:\/js)?\?for=|v1\/boards\/)([\w-]{1,80})/.exec(r.text)?.[1]; if (board) { const j = await known('greenhouse', gh(board, jid)); if (!j.why) return j; }
      const j = fromPage(r.text, u, now, first); if (j) return done('page', j);
      const seen = r.text.length < 400000 ? words(r.text) : ''; return no(seen.length < 20000 && isOver(seen, '', true) ? 'closed' : 'no-job');
    }
    return no('link');      // sent around more than three times
  } catch (e) { if (OFF[e.code]) return no(OFF[e.code]); throw e; }
}
export const forgetRobots = () => ROBOTS.clear();
