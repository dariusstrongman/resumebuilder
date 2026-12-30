// link-reader/read.ts: one link in, one posting (or a plain reason) out.
import type { Element, HTMLDocument } from "@b-fuze/deno-dom";
import { type BrowserReader, browserReader } from "./browser.ts";
import { type Job, micro, pay, published, toJob } from "./jobdata.ts";
import type { Limits } from "./limits.ts";
import { checkUrl, type Reply, type Send, Stop } from "./net.ts";
import { mayRead } from "./robots.ts";
import { isBoard, systemFor } from "./systems.ts";
import { jobness, line, mainText, meta, parse, textOf } from "./text.ts";

export type Kind = "job" | "closed" | "list" | "refused" | "notjob" | "empty" | "badlink" | "slow" | "down" | "busy";
export type Answer = { ok: boolean; kind: Kind; say: string; read?: "full" | "partly"; from?: "page data" | "hiring system" | "page text"; missing?: string[]; job?: Job };

const PASTE = "Open it, copy the text and paste it here.";
export const SAY: Record<Exclude<Kind, "job">, string> = {
  closed: "This job is no longer open. If you still want to use it, paste its text here.",
  list: "This link opens a list of jobs. Open the one you want and paste its link, or its text.",
  refused: `This site does not let us read its postings. ${PASTE}`,
  notjob: "We did not find a job posting at this link. Open the posting, copy its text and paste it here.",
  empty: `We could not read the posting on this page. ${PASTE}`,
  badlink: "We can\u2019t open this link. Check it, or paste the posting\u2019s text here.",
  slow: `The site took too long to answer. ${PASTE}`,
  down: `The site did not answer. ${PASTE}`,
  busy: "Many links are being read right now. Try again in a few minutes, or paste the posting\u2019s text here.",
};
const no = (kind: Exclude<Kind, "job">): Answer => ({ ok: false, kind, say: SAY[kind] });

export const LIMIT = { page: 3 * 1024 * 1024, data: 8 * 1024 * 1024, hop: 8000, all: 20_000, hops: 5, site: 40, siteSeconds: 60, text: 40_000 };

// These sites ask not to be read. They are never contacted, not even for robots.txt, whichever hop leads there.
const CLOSED_SITES = /(^|\.)(?:(?:linkedin|indeed|ziprecruiter|glassdoor)\.(?:com?\.)?[a-z]{2,4}|lnkd\.in|indeedcareers\.com)$/;
// What follows a person around in a link, and says nothing about the posting.
const TRACK = /^(utm_.*|gclid|fbclid|msclkid|mc_[ce]id|_ga|_gl|gh_src|lever-(source|origin)(\[\])?|ref|refid|referrer|src|source|trk|trackingid|jobsite|ittk|__jv.*|recruiter_?id|share_?id|sid|session_?id)$/i;
const PERSONAL = /(token|auth|secret|session|signature|password|email|invite|candidate|applicant|(^|_)key)$/i;

export function tidyLink(u: URL): URL {
  const v = new URL(u);
  for (const k of [...v.searchParams.keys()]) if (TRACK.test(k)) v.searchParams.delete(k);
  return v;
}
const siteOf = (h: string) => { const p = h.split("."); return p.slice(p.length > 2 && p[p.length - 1].length === 2 && p[p.length - 2].length <= 3 ? -3 : -2).join("."); };

const WALL = /<title>\s*(?:just a moment|attention required|access denied|access to this page has been denied|pardon our interruption|are you a robot|robot check|security check|human verification|request unsuccessful|verify(?:ing)? you are human|captcha)|challenges\.cloudflare\.com\/turnstile\/[^"']*["'][^>]*><\/script>\s*<\/head>\s*<body[^>]*>\s*<div[^>]*class="main-wrapper|captcha-delivery\.com\/captcha|id="px-captcha"|_Incapsula_Resource\?[^"']*incident_id/i;
const GONE = /\b(?:(?:this|the) (?:job|position|role|posting|vacancy|requisition|opportunity|opening|job posting|page|job offer)(?: you(?:'re| are|\u2019re| were)? (?:looking for|trying to (?:view|access|reach)|requested|applying (?:to|for)))? (?:is|has|was|may)(?: been| have been)? ?(?:no longer|now closed|closed|expired|been (?:filled|closed|removed|taken down)|filled|unavailable|not (?:available|found))|not currently active|listing has been unpublished|no longer (?:accepting applications|accepting candidates|available|open for applications|active)|(?:job|position|posting|vacancy) (?:has )?(?:expired|not found|closed|filled)|applications? (?:for this (?:job|position|role) )?(?:are|is) (?:now )?closed|(?:diese stelle|stellenanzeige) ist nicht mehr|n'est plus (?:disponible|en ligne)|ya no est[aá] disponible)/i;

type Ctx = { send: Send; limits: Limits; signal: AbortSignal; browser: BrowserReader | null };

async function follow(ctx: Ctx, from: URL, accept: string, maxBytes: number, robots: boolean): Promise<{ url: URL; r: Reply }> {
  let url = from;
  for (let i = 0; i <= LIMIT.hops; i++) {
    url = checkUrl(url);
    if (CLOSED_SITES.test(url.hostname)) throw new Stop("refused", "asks not to be read");
    if (robots && !await mayRead(url, async (u) => (await follow(ctx, u, "text/plain,*/*;q=0.5", LIMIT.page, false)).r)) throw new Stop("refused", "robots");
    if (!await ctx.limits.take(`site ${siteOf(url.hostname)}`, LIMIT.site, LIMIT.siteSeconds)) throw new Error("busy");
    const r = await ctx.send(url, { accept, maxBytes, signal: AbortSignal.any([ctx.signal, AbortSignal.timeout(LIMIT.hop)]) });
    const to = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
    if (!to) return { url, r };
    let next: URL;
    try { next = new URL(to, url); } catch { throw new Stop("badlink"); }
    if (next.href.split("#")[0] === url.href) throw new Stop("down", "goes round");
    url = next;
  }
  throw new Stop("down", "too many redirects");
}

function decode(r: Reply): string {
  const head = new TextDecoder("latin1").decode(r.body.subarray(0, 2048));
  const name = /charset=["']?([\w-]+)/i.exec(r.headers.get("content-type") || "")?.[1] || /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] || "utf-8";
  try { return new TextDecoder(name).decode(r.body); } catch { return new TextDecoder().decode(r.body); }
}

// More than one posting on the page: ours is the one that names this address, otherwise the page is a list.
// deno-lint-ignore no-explicit-any
function pick(all: any[], url: URL): any | "list" | null {
  if (all.length < 2) return all[0] || null;
  const titles = new Set(all.map((o) => `${line(o.title)}|${JSON.stringify(o.identifier?.value ?? "")}|${String(o.description || "").slice(0, 200)}`));
  if (titles.size === 1) return all[0];
  const path = url.pathname.replace(/\/$/, "");
  const mine = path.length < 2 ? [] : all.filter((o) => [o.url, o["@id"], o.mainEntityOfPage?.["@id"] ?? o.mainEntityOfPage].some((x) => { try { return new URL(String(x), url).pathname.replace(/\/$/, "") === path; } catch { return false; } }));
  return mine.length === 1 ? mine[0] : "list";
}

function jobLinks(doc: HTMLDocument, url: URL): number {
  const seen = new Set<string>();
  for (const a of (Array.from(doc.querySelectorAll("a[href]")) as Element[]).slice(0, 3000)) {
    try {
      const u = new URL(a.getAttribute("href")!, url);
      if (/\/(?:jobs?|careers?|positions?|vacanc(?:y|ies)|openings?|postings?|requisitions?|stellen\w*|o|j)\/(?:[^/]+\/)*[^/]*[\w-]{4,}/i.test(u.pathname) || /gh_jid|jobid|job_id/i.test(u.search)) seen.add(u.pathname + u.search);
    } catch { /* not a link */ }
  }
  return seen.size;
}

// Some pages publish a shortened posting for search engines: the duties but not the requirements, say. Sections the page itself shows
// under a plain heading, and the data leaves out, are added at the end.
const HEAD = /^(?:(?:basic|minimum|preferred|required|key|desired|additional|main|major|your|core|essential|job)\s+)*(?:(?:job )?qualifications?|requirements?|responsibilit(?:y|ies)|duties|education|skills|experience|conditions of employment|what you(?:.ll| will)? (?:do|need|bring)|compensation|benefits|in-office expectations|pay and benefits|ihr profil|ihre aufgaben)(?:\s*(?:and|&|\/)\s*[\w ]{3,24})?\s*[:*]?$/i;
const STOP = /^(?:similar|related|recommended|more|other|share|apply|how to apply|how you will be evaluated|required documents|back to|report this|create (?:a )?(?:job )?alert|sign (?:in|up)|about us|contact|submit)\b.{0,60}$/i;
const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
export function addLeftOut(text: string, page: string): string {
  const rows = page.split("\n").slice(0, 3000), have = new Set<string>(), whole = flat(text);
  let out = "";
  for (let i = 0; i < rows.length; i++) {
    if (!HEAD.test(rows[i])) continue;
    const add: string[] = [];
    let known = 0, k = i + 1;
    for (; k < rows.length && k < i + 60 && !HEAD.test(rows[k]) && !STOP.test(rows[k]); k++) {
      const f = flat(rows[k]);
      if (f.length < 12) continue;
      if (whole.includes(f)) known++;
      else if (!have.has(f)) { add.push(rows[k]); have.add(f); }
    }
    if (add.length > known && add.join("").length > 60 && out.length < 8000) out += `\n\n${rows[i]}\n${add.join("\n")}`;
    i = k - 1;
  }
  return text + out;
}

const better = (a: Job, b: Job): Job => ({ ...a, title: a.title || b.title, company: a.company || b.company, place: a.place || b.place, pay: a.pay || b.pay, type: a.type || b.type, text: b.text.length > a.text.length * 1.2 || (runOn(a.text) && b.text.length > a.text.length * 0.7) ? b.text : a.text });
// a long posting run together into a line or two has lost its headings and lists on the way
const runOn = (t: string) => t.length > 1200 && t.split("\n").length < 4 + t.length / 2500;
const enough = (j: Job) => !!j.title && !!j.company && j.text.length >= 500 && !runOn(j.text);

// "7505 Caremark, L.L.C." and "Candidate Experience Site - Lateral" are how the system files the company, not its name
function companyName(s: string, host: string): string {
  if (/\.myworkday(jobs|site)\.com$/.test(host)) s = s.replace(/^(?=\S*\d)[A-Z\d][A-Z\d-]{2,9}\s+(?:-\s+)?(?=\p{L})/u, "").replace(/^\((?:\d+)\)\s*/, "");
  if (/\.oraclecloud\.com$/.test(host)) s = s.replace(/\s*\bcandidate experience\b.*$/i, "").replace(/^(careers?|external|jobs?)$/i, "");
  return s.trim();
}

// Many postings give the pay only in their text. Taken when it reads as one clear amount for one clear period; otherwise left out.
export function payIn(text: string): string {
  const m = /(?:US|CA|AU|C|A)?([$\u00a3\u20ac]) ?(\d[\d,]*(?:\.\d+)?)( ?k\b)?(?:\s*(?:-|\u2013|\u2014|to|and)\s*(?:US|CA|AU|C|A)?[$\u00a3\u20ac]? ?(\d[\d,]*(?:\.\d+)?)( ?k\b)?)?\+?(?:\s*(?:USD|CAD|AUD|GBP|EUR))?\s*(?:(?:\/|per|an|a|each)\s*(hour|hr|year|yr|annum|week|month)\b|(hourly|annually|yearly|weekly|monthly)\b)/i.exec(text.slice(0, 40_000));
  if (!m) return "";
  const n = (v?: string, k?: string) => v ? parseFloat(v.replace(/,/g, "")) * (k ? 1000 : 1) : 0;
  const unit = (m[6] || m[7]).toLowerCase(), per = /^h/.test(unit) ? "HOUR" : /^(y|an)/.test(unit) ? "YEAR" : /^w/.test(unit) ? "WEEK" : "MONTH";
  const hi = n(m[4], m[5]), lo = n(m[2], m[3] || (hi > 1000 && n(m[2]) < 1000 ? "k" : undefined)), [min, max] = { HOUR: [5, 500], WEEK: [150, 20_000], MONTH: [500, 60_000], YEAR: [10_000, 2_000_000] }[per]!;
  if (lo < min || lo > max || (hi && (hi < lo || hi > max))) return "";
  const cur = m[1] === "\u00a3" ? "GBP" : m[1] === "\u20ac" ? "EUR" : /^(CA|C)\$/i.test(m[0]) || /CAD/.test(m[0]) ? "CAD" : /^(AU|A)\$/i.test(m[0]) || /AUD/.test(m[0]) ? "AUD" : "USD";
  return pay(lo, hi || lo, cur, per);
}

function finish(j: Job, from: Answer["from"], host: string): Answer {
  j = { ...j, company: companyName(j.company, host), pay: j.pay || payIn(`${j.title}\n${j.text}`) };
  const missing = (["title", "company", "place", "pay"] as const).filter((k) => !j[k]);
  const cut = j.text.length > LIMIT.text;
  const full = !missing.includes("title") && !missing.includes("company") && j.text.length >= 500 && !cut;
  const ended = j.closed;
  const out: Answer = { ok: !ended, kind: ended ? "closed" : "job", say: ended ? `The end date on this posting has passed (${ended}). Check that it is still open.` : "", read: full ? "full" : "partly", from, missing, job: { ...j, text: j.text.slice(0, LIMIT.text) } };
  delete out.job!.closed;
  return out;
}

async function look(ctx: Ctx, asked: URL): Promise<Answer> {
  if (isBoard(asked)) return no("list");
  const { url, r } = await follow(ctx, asked, "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5", LIMIT.page, true);
  if (r.status === 404 || r.status === 410) return no("closed");
  if ([401, 403, 407, 429, 451, 999].includes(r.status)) return no("refused");
  const html = /html|xml|^$/i.test((r.headers.get("content-type") || "").split(";")[0]) ? decode(r) : null;
  if (html !== null && (WALL.test(html.slice(0, 200_000)) || (html.length < 3000 && html.includes("_Incapsula_Resource")))) return no("refused");
  if (r.status >= 500) return no("down");
  if (r.status >= 400) return no("notjob");
  if (html === null) return no("empty");
  if (isBoard(url) || (systemFor(asked) && url.hostname === asked.hostname && !systemFor(url) && url.pathname.length < asked.pathname.length)) return no("closed");  // a posting's own link that now leads to the board

  // 1. what the page publishes for search engines
  const doc = parse(html);
  const all = published(doc), found = pick(all.length ? all : micro(doc), url);
  if (found === "list") return no("list");
  let job = found ? toJob(found) : null, from: Answer["from"] = "page data";

  // 2. the hiring system's own public data, when the page's data is not enough
  const sys = job && enough(job) ? null : systemFor(url, html);
  if (sys) {
    try {
      const got = await follow(ctx, new URL(sys.url), sys.accept || "application/json", LIMIT.data, true);
      if (got.r.status === 404 || got.r.status === 410) { if (!job) return no("closed"); }
      else if (got.r.status < 300) {
        const body = decode(got.r);
        let more = sys.read(body);
        if (!more && sys.accept === "text/html") {
          const d = parse(body), o = pick(published(d), got.url);
          more = o && o !== "list" ? toJob(o) : null;
        }
        if (more === "closed") return no("closed");
        if (more?.text) { const had = job?.text; job = job ? better(job, more) : more; from = job.text === had ? from : "hiring system"; }
      }
    } catch (e) { if (ctx.signal.aborted || (e as Error).message === "busy") throw e; /* not offered or not allowed: go on with the page itself */ }
  }
  const site = meta(doc, "og:site_name", "application-name");
  const heads = (Array.from(doc.querySelectorAll("h1")) as Element[]).map((h) => line(textOf(h))).filter(Boolean);
  if (job && job.text.length >= 200) {
    if (!job.title || !job.company) { const n = nameFrom(doc, site, heads, job.title); job.title ||= n.title; job.company ||= n.company; }
    const top = textOf(doc.body!).slice(0, 1500);
    if (!job.closed && /no longer accepting applications|(?:job|position|posting) (?:has expired|has been filled|is closed|is no longer (?:available|open|active))/i.test(top)) return no("closed");
    if (from === "page data") job.text = addLeftOut(job.text, mainText(html));
    return finish(job, from, url.hostname);
  }

  // 3. the page's readable main text
  const seen = textOf(doc.body!), gone = GONE.test(seen.length < 6000 ? seen : seen.slice(0, 1500));
  let text = mainText(html), marks = jobness(text);
  if (gone && marks < 6) return no("closed");
  const links = jobLinks(doc, url), named = /\b(?:jobs|careers|openings|vacancies|opportunities|positions|search results|stellenangebote)\b/i.test(line(doc.title) + " " + (heads[0] || ""));
  const single = /\d{5,}|[0-9a-f]{8}-[0-9a-f]{4}-|[0-9a-f]{24,}/i.test(url.pathname) || /(?:job|jid|req|posting)\w*=[\w-]{4,}/i.test(url.search);     // the address names one posting
  if (links >= 8 && !single && (marks < 5 || named && marks < 7)) return no("list");
  if (text.length < 500 && ctx.browser) {
    const late = await ctx.browser(url, ctx.signal);
    if (late) { text = mainText(late); marks = jobness(text); }
  }
  if (single && marks < 4) return no("empty");
  if (text.length < 300) return seen.length < 1500 && !/\/$|^$/.test(url.pathname) ? no("empty") : no("notjob");
  if (marks < 4) return no(named && links >= 3 ? "list" : "notjob");
  const name = nameFrom(doc, site, heads, job?.title);
  const plain: Job = { title: job?.title || name.title, company: job?.company || name.company, place: job?.place || "", pay: job?.pay || "", type: job?.type || "", text };
  const out = finish(plain, "page text", url.hostname);
  out.read = "partly";       // read by its look, not from data: always one to check
  return out;
}

// "Shift Lead at Juniper Freight | Careers": the page's own title names both; the heading that opens it is the job's name.
const FILLER = /^(?:careers?|jobs?|job (?:details|board|openings?|opportunities)|career (?:page|site|center|portal)|current openings?|home|join us|apply(?: now)?|work (?:with|for) us|stellenangebote|karriere|.*\.(?:com|org|net|io|co))$/i;
function nameFrom(doc: HTMLDocument, site: string, heads: string[], known = ""): { title: string; company: string } {
  const whole = line(meta(doc, "og:title", "twitter:title") || doc.title).replace(/^(?:job|career|stelle)\s*:\s*/i, ""), low = whole.toLowerCase();
  const head = known && low.startsWith(known.toLowerCase()) ? whole.slice(0, known.length) : heads.filter((h) => h.length > 3 && h.length < 150 && low.startsWith(h.toLowerCase())).sort((a, b) => b.length - a.length)[0];
  const cut = (s: string) => s.split(/\s+[|\u2013\u2014\u00b7-]\s+|\s+[|]|[|]\s+/).map((x) => x.trim().replace(/^(?:careers?|jobs?) (?:at|bei|with) /i, "")).filter((x) => x && !FILLER.test(x));
  let title = head || "", company = "";
  const rest = head ? whole.slice(head.length) : whole, at = /(?:^|\s)(?:at|@|bei|chez)\s+(.{2,80})$/i.exec(cut(rest).find((x) => /(?:^|\s)(?:at|@|bei|chez)\s/i.test(x)) || "");
  if (at) company = at[1];
  if (!title) { const p = cut(rest); title = (p[0] || heads.find((h) => h.length > 3 && h.length < 150) || "").replace(at ? /\s+(?:at|@|bei|chez)\s+.*$/i : /$^/, ""); company ||= p.length > 1 ? p[p.length - 1] : ""; }
  else company ||= cut(rest).pop() || "";
  company = (company || site).replace(/\s*(?:\||-|\u2013)?\s*\b(?:careers?|jobs?|job board|career site)\b.*$/i, "").trim();
  return { title, company: FILLER.test(company) || company.length > 80 ? "" : company };
}

export async function readLink(raw: string, dep: { send: Send; limits: Limits; browser?: BrowserReader | null }): Promise<Answer> {
  try {
    const url = tidyLink(checkUrl(raw)), key = `page ${url.href}`, open = ![...url.searchParams.keys()].some((k) => PERSONAL.test(k));
    if (CLOSED_SITES.test(url.hostname)) return no("refused");
    const had = open ? await dep.limits.get(key) as Answer | null : null;
    if (had) return had;
    const out = await look({ send: dep.send, limits: dep.limits, signal: AbortSignal.timeout(LIMIT.all), browser: dep.browser ?? browserReader }, url);
    if (open && out.job) await dep.limits.put(key, out);
    return out;
  } catch (e) {
    if (e instanceof Stop) return no(e.why === "big" ? "empty" : e.why);
    return no((e as Error)?.message === "busy" ? "busy" : (e as Error)?.name === "TimeoutError" ? "slow" : "empty");
  }
}
