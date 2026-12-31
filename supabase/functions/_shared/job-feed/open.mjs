// open.mjs (12-30): is this one job still open? One request to the employer's own page or its public feed, when a person opens the job.
// 'open', 'closed' or 'unknown'. It says 'closed' only on a clear sign, never on a guess. Measured with scripts/job_feed/check_links.mjs.
export const GONE = /(no longer (available|accepting|open|active|posted)|(job|position|posting|requisition|opening|role) (you (are|were) looking for )?(has been|was|is|has) (now )?(filled|closed|removed|expired|taken down|unavailable|deactivated|no longer)|job (not found|posting not found|has expired)|this (job|position|posting) (is|has) (closed|expired|not available)|not currently accepting applications|we can('|’|&#39;)?t find (that|this|the) (job|page)|page (you requested )?(was )?not found)/i;
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; job-link-check/1.0)', Accept: 'application/json, text/html;q=0.9' };
const word = (v) => /^[\w.~-]{1,120}$/.test(v || '') && !/^\.+$/.test(v);

/** A public feed that answers for one job, when the hiring system has one. */
export function feed(u) {
  const p = u.pathname.split('/').filter(Boolean), h = u.hostname, uid = /^[\da-f]{8}-[\da-f-]{27}$/i;
  if (/^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(h) && p[1] === 'jobs' && word(p[0]) && /^\d+$/.test(p[2] || '')) return { url: `https://boards-api.greenhouse.io/v1/boards/${p[0]}/jobs/${p[2]}` };
  if (h === 'jobs.lever.co' && word(p[0]) && uid.test(p[1] || '')) return { url: `https://api.lever.co/v0/postings/${p[0]}/${p[1]}` };
  if (h === 'jobs.ashbyhq.com' && word(p[0]) && uid.test(p[1] || '')) return { url: `https://api.ashbyhq.com/posting-api/job-board/${p[0]}`, list: p[1].toLowerCase() };
  if (/^(jobs|careers)\.smartrecruiters\.com$/.test(h) && word(p[0]) && /^\d+/.test(p[1] || '')) return { url: `https://api.smartrecruiters.com/v1/companies/${p[0]}/postings/${/^\d+/.exec(p[1])[0]}` };
  const w = /^([\w-]+)\.(wd\d+)\.myworkdayjobs\.com$/.exec(h), at = p.indexOf('job');
  if (w && at > 0 && word(p[at - 1])) return { url: `https://${h}/wday/cxs/${w[1]}/${p[at - 1]}/${p.slice(at).filter((x) => x !== 'apply').map(encodeURIComponent).join('/').replace(/%25/g, '%')}`, json: true };
  return null;
}
/** Only a named https site on its usual port: never an address inside a network. */
export function outside(v) { try { const u = new URL(v); return u.protocol === 'https:' && !u.port && !u.username && /\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost|lan|home|arpa)$/i.test(u.hostname) ? u : null; } catch { return null; } }

// Some job pages (Phenom) only show the job: the application is on another system, and the page says where. That address is the one a person applies at.
const SYSTEMS = [['workday', /\.myworkday(jobs|site)\.com$/], ['greenhouse', /(^|\.)greenhouse\.io$/], ['lever', /^jobs(\.eu)?\.lever\.co$/], ['icims', /\.icims\.com$/], ['taleo', /\.taleo\.net$/], ['oracle', /\.oraclecloud\.com$/], ['smartrecruiters', /\.smartrecruiters\.com$/], ['ultipro', /\.(ultipro|ukg)\.com$/], ['paylocity', /\.paylocity\.com$/], ['paycom', /\.paycomonline\.net$/], ['jobvite', /\.jobvite\.com$/], ['adp', /\.adp\.com$/], ['ashby', /^jobs\.ashbyhq\.com$/]];
export const systemAt = (url) => { const u = outside(url), hit = u && SYSTEMS.find(([, h]) => h.test(u.hostname)); return hit ? hit[0] : ''; };
function elsewhere(page, from) {
  if (!/"externalApply"\s*:\s*true/.test(page)) return ''; const m = /"applyUrl"\s*:\s*"((?:[^"\\]|\\.){10,1500})"/.exec(page); if (!m) return '';
  try { const u = outside(JSON.parse('"' + m[1] + '"').replace(/&amp;/g, '&')); return u && u.hostname !== from.hostname ? u.href : ''; } catch { return ''; }
}
export const stillOpen = async (...a) => (await look(...a)).state;
/** { state, apply }: apply is '' or the address of the application on another system. */
export async function look(url, title = '', get = fetch, ms = 4500) { const found = { apply: '' }; const state = await read(url, title, get, ms, found); return { state, apply: found.apply }; }
async function read(url, title, get, ms, found) {
  let u = outside(url); if (!u) return 'unknown';
  const f = feed(u), stop = AbortSignal.timeout(ms);
  try {
    if (f) {
      const r = await get(f.url, { signal: stop, headers: UA, redirect: 'error' });
      if (f.list) { const d = r.ok ? await r.json() : null; return d && Array.isArray(d.jobs) ? (d.jobs.some((j) => String(j.id).toLowerCase() === f.list) ? 'open' : 'closed') : 'unknown'; }
      if (r.status === 404 || r.status === 410) return 'closed';
      if (r.ok && f.json) { const d = await r.json().catch(() => null); return d && d.jobPostingInfo ? (d.jobPostingInfo.canApply === false ? 'closed' : 'open') : 'unknown'; }
      return r.ok ? 'open' : 'unknown';
    }
    for (let hop = 0; hop < 5; hop++) {
      const r = await get(u.href, { signal: stop, headers: UA, redirect: 'manual' });
      if (r.status === 404 || r.status === 410) return 'closed';
      if (r.status >= 300 && r.status < 400) { const to = outside(new URL(r.headers.get('location') || '', u).href); if (!to) return 'unknown'; if (hop && to.pathname === '/' && u.pathname !== '/') return 'closed'; u = to; continue; }
      if (!r.ok) return 'unknown';                                       // busy, or it does not talk to programs
      const reader = r.body.getReader(), text = new TextDecoder(); let page = '', size = 0;
      while (size < 400000) { const { done, value } = await reader.read(); if (done) break; size += value.length; page += text.decode(value, { stream: true }); }
      reader.cancel().catch(() => {}); found.apply = elsewhere(page, u);
      const seen = page.replace(/<(script|style|noscript|template)[\s\S]*?(?:<\/\1>|$)/gi, ' ').replace(/<[^>]+(?:>|$)/g, ' ').replace(/\s+/g, ' ');
      if (/"@type"\s*:\s*"JobPosting"/.test(page)) return 'open';
      if (GONE.test(seen) && seen.length < 20000) return 'closed';
      const w = (v) => v.toLowerCase().replace(/&amp;/g, '&').replace(/[^a-z0-9]+/g, ' ').trim();
      return seen.length > 400 && title && w(page.replace(/<[^>]+(?:>|$)/g, ' ')).includes(w(title)) ? 'open' : 'unknown';   // open only when the page names the job; a page drawn by script tells us nothing
    }
    return 'unknown';
  } catch { return 'unknown'; }
}
