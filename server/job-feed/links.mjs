// links.mjs (12-31): one job link in, the posting out: { title, company, place, pay, text, closed, cut, system }. A field the posting does not have stays ''.
// Where it may look: the public posting address of a hiring system it knows; else the page itself, only when its robots.txt allows it, it answers normally
// and it holds schema.org JobPosting data. One request to each, never a second try, never a way around a "no". Sites that forbid it are not asked at all.
// What comes back is a stranger's text: it goes into the person's own box as plain text, for them to read, exactly as if they had pasted it.
import { away, mayRead } from './away.mjs';
import { GONE, feed, outside } from '../../supabase/functions/_shared/job-feed/open.mjs';

export const NEVER = /(^|\.)((linkedin|indeed|ziprecruiter|glassdoor)\.[a-z.]+|lnkd\.in|indeedhi\.re|indeedjobs\.com)$/i, MOST = 19000;
const no = (why, more) => ({ why, ...more }), word = (v) => /^[\w.~-]{1,120}$/.test(v || '') && !/^\.+$/.test(v), str = (v) => (typeof v === 'string' || typeof v === 'number' ? line(String(v)) : '');

// ---- text out of a page: letters only. One walk from left to right, so a page made to be slow is not slow
const DROP = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'object', 'svg', 'head', 'title', 'select', 'textarea', 'button']), BLOCK = /^(p|div|br|hr|ul|ol|li|h[1-6]|tr|table|section|article|header|footer|dl|dt|dd|blockquote|pre)$/;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '\u2013', mdash: '\u2014', rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c', bull: '\u2022', middot: '\u00b7', hellip: '\u2026', reg: '\u00ae', trade: '\u2122', copy: '\u00a9', deg: '\u00b0', eacute: '\u00e9', egrave: '\u00e8', aacute: '\u00e1', iacute: '\u00ed', oacute: '\u00f3', uacute: '\u00fa', ntilde: '\u00f1', ouml: '\u00f6', uuml: '\u00fc', auml: '\u00e4', szlig: '\u00df', ccedil: '\u00e7', frac12: '\u00bd', euro: '\u20ac', pound: '\u00a3', sect: '\u00a7', zwnj: '', zwj: '', shy: '' };
export const plain = (s) => s.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z][a-z\d]{1,9}));/gi, (all, d, x, n) => { if (n) return NAMED[n] ?? NAMED[n.toLowerCase()] ?? all; const c = d ? +d : parseInt(x, 16); try { return c < 32 && c !== 10 && c !== 9 ? ' ' : String.fromCodePoint(c); } catch { return ''; } });
// letters nobody can see (zero width, turned direction, the "tag" letters): a person must be able to read everything that is in their box
const unseen = (s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\ufff0-\ufffb]|[\u{e0000}-\u{e0fff}]|[\ud800-\udfff](?![\udc00-\udfff])(?<![\ud800-\udbff][\udc00-\udfff])/gu, '');
const line = (s) => unseen(plain(s).replace(/<[^<>]{1,400}>/g, ' ')).replace(/\s+/g, ' ').trim();
function strip(html) {
  let out = '', at = 0; const low = html.toLowerCase();
  while (at < html.length) {
    const lt = html.indexOf('<', at); if (lt < 0) { out += html.slice(at); break; } out += html.slice(at, lt);
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); if (e < 0) break; at = e + 3; continue; }
    const m = /^<(\/?)([a-z][a-z\d]*)/.exec(low.slice(lt, lt + 24)); if (!m) { if (/^<[!?]/.test(low.slice(lt, lt + 2))) { const e = html.indexOf('>', lt); if (e < 0) break; at = e + 1; } else { out += '<'; at = lt + 1; } continue; }
    const e = html.indexOf('>', lt); if (e < 0) break; at = e + 1;                      // a tag that never ends: the rest is not text
    if (!m[1] && DROP.has(m[2]) && html[e - 1] !== '/') { const c = low.indexOf('</' + m[2], at); if (c < 0) break; const f = html.indexOf('>', c); at = f < 0 ? html.length : f + 1; out += ' '; }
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
  const low = page.toLowerCase(), found = []; let at = 0;
  const walk = (v, deep) => { if (deep > 6 || found.length > 50) return; for (const o of kids(v)) if (o && typeof o === 'object') { if (is(o)) found.push(o); else for (const k of ['@graph', 'mainEntity', 'itemListElement', 'item', 'mainEntityOfPage']) if (o[k]) walk(o[k], deep + 1); } };
  for (let n = 0; n < 200; n++) {
    const s = low.indexOf('<script', at); if (s < 0) break; const e = low.indexOf('>', s), c = e < 0 ? -1 : low.indexOf('</script', e); if (c < 0) break; at = c + 8;
    if (!/type\s*=\s*["']?application\/ld\+json/.test(low.slice(s, Math.min(e, s + 600)))) continue; const raw = page.slice(e + 1, c).replace(/^\s*(<!--|\/\/<!\[CDATA\[|<!\[CDATA\[)|(-->|\/\/\]\]>|\]\]>)\s*$/g, '');
    try { walk(JSON.parse(raw), 0); } catch { try { walk(JSON.parse(raw.replace(/[\u0000-\u001f]+/g, ' ')), 0); } catch { /* not readable: not guessed at */ } }      // real line ends inside a text are a common mistake
  }
  return found;
}
const name = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' && !Array.isArray(v) ? str(v.name) || str(v.legalName) : Array.isArray(v) ? name(v[0]) : '');
export function fromPage(page, u, now = Date.now()) {
  let all = postings(page); if (all.length > 1) { const same = (v) => { const x = outside(typeof v === 'string' ? v : ''); return !!x && x.hostname === u.hostname && x.pathname.replace(/\/$/, '') === u.pathname.replace(/\/$/, ''); }, mine = all.filter((j) => same(j.url) || same(j['@id'])), one = new Set(all.map((j) => str(j.title) + words(j.description))); all = mine.length ? mine.slice(0, 1) : one.size === 1 ? all.slice(0, 1) : []; }      // a page of many jobs: only the one this link names
  const j = all[0]; if (!j) return null; const text = words(j.description), pay = kids(j.baseSalary)[0] || {}, v = typeof pay.value === 'object' ? kids(pay.value)[0] || {} : { value: pay.value }, till = Date.parse(j.validThrough || '');
  const more = [['Responsibilities', j.responsibilities], ['Qualifications', j.qualifications], ['Skills', j.skills]].filter(([, b]) => typeof b === 'string' && b.length > 40 && !text.includes(words(b).slice(0, 60)));
  return { title: j.title || j.name, company: name(j.hiringOrganization), pay: payOf(v.minValue ?? pay.minValue ?? v.value, v.maxValue ?? pay.maxValue ?? v.value, pay.currency || v.currency, v.unitText || pay.unitText), closed: till < now - 864e5, text: [text, parts(more)].filter(Boolean).join('\n\n'),
    place: places(kids(j.jobLocation).map((l) => { const a = kids(l.address)[0] || {}; return typeof l.address === 'string' ? str(l.address) : some(a.addressLocality, a.addressRegion) || str(name(a.addressCountry)); }), /TELECOMMUTE/i.test(str(j.jobLocationType))) };
}

/** The link as a person pastes it, as an address we may look at. null: not a link. */
export function linkOf(v) { let t = String(v || '').trim(); if (t.length > 2000 || /\s/.test(t)) return null; if (!/^https?:\/\//i.test(t)) t = /^[a-z\d-]+(\.[a-z\d-]+)+(\/|$)/i.test(t) ? 'https://' + t : ''; const u = outside(t.replace(/^http:/i, 'https:')); if (u) u.hash = ''; return u; }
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
  let u = linkOf(link); const end = Date.now() + ms, ask = (url, o) => { const left = end - Date.now(); if (left < 50) throw Object.assign(new Error('slow'), { code: 'slow' }); return get(url, { ...o, ms: Math.min(5000, left) }); };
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
      const r = await ask(u.href); if (r.status >= 300 && r.status < 400) { if (!r.to) return no('link'); const to = new URL(r.to); if (to.pathname === '/' && u.pathname !== '/' && !to.search) return no('closed'); u = to; continue; }
      if (r.status === 404 || r.status === 410) return no('closed'); if ([401, 403, 429, 451, 503].includes(r.status)) return no('refused'); if (r.status !== 200) return no('away');
      const board = jid && /greenhouse\.io\/(?:embed\/job_(?:board|app)(?:\/js)?\?for=|v1\/boards\/)([\w-]{1,80})/.exec(r.text)?.[1]; if (board) { const j = await known('greenhouse', gh(board, jid)); if (!j.why) return j; }
      const j = fromPage(r.text, u, now); if (j) return done('page', j);
      const seen = r.text.length < 400000 ? words(r.text) : ''; return no(seen.length < 20000 && GONE.test(seen) ? 'closed' : 'no-job');
    }
    return no('link');      // sent around more than three times
  } catch (e) { if (OFF[e.code]) return no(OFF[e.code]); throw e; }
}
export const forgetRobots = () => ROBOTS.clear();
