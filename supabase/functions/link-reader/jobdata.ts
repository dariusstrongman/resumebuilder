// link-reader/jobdata.ts: the JobPosting data a page publishes for search engines, as JSON-LD or as microdata.
import type { Element, HTMLDocument } from "@b-fuze/deno-dom";
import { htmlText, line, textOf } from "./text.ts";

export type Job = { title: string; company: string; place: string; pay: string; type: string; text: string; closed?: string };
// deno-lint-ignore no-explicit-any
type Any = any;
const list = (v: Any): Any[] => v == null ? [] : Array.isArray(v) ? v.slice(0, 50) : [v];
const nameOf = (v: Any): string => line(typeof v === "string" ? v : v?.name || v?.legalName || v?.["@id"]?.replace?.(/^https?:.*/, "") || "");
const isJob = (o: Any) => list(o?.["@type"]).some((t) => /(^|[/:])JobPosting$/i.test(String(t)));

function loads(s: string): Any {
  const t = s.replace(/^\s*(?:<!--|\/\*\s*<!\[CDATA\[\s*\*\/|\/\/\s*<!\[CDATA\[|<!\[CDATA\[)/, "").replace(/(?:-->|\/\*\s*\]\]>\s*\*\/|\/\/\s*\]\]>|\]\]>)\s*$/, "").trim().replace(/;$/, "");
  // the usual slips: a raw line break or tab inside a string, a comma too many, a backslash that escapes nothing
  // deno-lint-ignore no-control-regex
  const soft = t.replace(/[\u0000-\u001f]+/g, " ");
  for (const v of [t, soft, soft.replace(/,\s*([}\]])/g, "$1"), soft.replace(/\\(?!["\\/bfnrtu])/g, "\\\\")]) try { return JSON.parse(v); } catch { /* next */ }
  return null;
}

export function published(doc: HTMLDocument): Any[] {
  const found: Any[] = [];
  let steps = 0;
  const walk = (o: Any, deep: number) => {
    if (!o || typeof o !== "object" || deep > 8 || ++steps > 5000) return;
    if (Array.isArray(o)) { for (const x of o) walk(x, deep + 1); return; }
    if (isJob(o)) { found.push(o); return; }
    for (const k of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement", "item", "about", "hasPart"]) if (o[k]) walk(o[k], deep + 1);
  };
  for (const s of Array.from(doc.querySelectorAll("script")) as Element[]) {
    if (/ld\+json/i.test(s.getAttribute("type") || "")) walk(loads(s.textContent || ""), 0);
  }
  return found;
}

const CODES: Record<string, string> = { USA: "US", GBR: "GB", CAN: "CA", "UNITED STATES OF AMERICA": "US", "UNITED STATES": "US" };
function placeOf(o: Any): string {
  const spots = list(o.jobLocation).map((l) => {
    if (typeof l === "string") return line(l);
    const a = l?.address ?? l;
    if (typeof a === "string") return line(a);
    const parts = [a?.addressLocality, a?.addressRegion, a?.addressCountry].map((x) => list(x).map(nameOf).filter((v) => v && !/^(null|undefined|n\/?a|none|-+)$/i.test(v)).join(" / "));
    if (parts[2]) parts[2] = CODES[parts[2].toUpperCase()] || parts[2];
    const seen: string[] = [];
    for (const p of parts) if (p && !seen.some((s) => s.toLowerCase().split(/,\s*/).includes(p.toLowerCase()))) seen.push(p);
    return seen.join(", ") || nameOf(l);
  }).filter(Boolean);
  let some = [...new Set(spots)];
  const far = /TELECOMMUTE|remote/i.test(String(list(o.jobLocationType).join(" ")));
  const from = far ? [...new Set(list(o.applicantLocationRequirements).map(nameOf).filter(Boolean))].slice(0, 4).join(", ") : "";
  if (some.length > 6) some = [...some.slice(0, 5), `and ${some.length - 5} more places`];
  if (far) return some.length ? `${some.join("; ")} (remote possible)` : from ? `Remote (${from})` : "Remote";
  return some.join("; ");
}

const UNIT: Record<string, string> = { HOUR: "an hour", DAY: "a day", WEEK: "a week", MONTH: "a month", YEAR: "a year", ANNUAL: "a year", ANNUALLY: "a year", YEARLY: "a year", HOURLY: "an hour", MONTHLY: "a month", WEEKLY: "a week", DAILY: "a day" };
export function pay(min: Any, max: Any, currency: Any, unit: Any): string {
  const num = (v: Any) => { const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^\d.]/g, "")); return n > 0 && n < 1e10 ? n : 0; };
  let a = num(min), b = num(max);
  if (!a && !b) return "";
  if (a && b && a > b) [a, b] = [b, a];
  const cur = /^[A-Z]{3}$/.test(String(currency || "").toUpperCase()) ? String(currency).toUpperCase() : "";
  const say = (n: number) => {
    const digits = Number.isInteger(n) ? 0 : 2;
    try { return cur ? new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n) : n.toLocaleString("en-US"); } catch { return `${n} ${cur}`; }
  };
  let per = UNIT[String(unit || "").toUpperCase().replace(/^PER[-_ ]/, "").replace(/[-_ ](?:SALARY|WAGE)$/, "")] || "";
  const top = Math.max(a, b);
  if ((per === "a year" && top < 1000) || (per === "an hour" && top > 3000)) per = "";      // "$36 a year": the site's own slip, so the period is left out
  return ((a && b && a !== b ? `${say(a)} to ${say(b)}` : !a ? `Up to ${say(b)}` : say(a)) + (per ? " " + per : "")).trim();
}
function payOf(o: Any): string {
  for (const s of [...list(o.baseSalary), ...list(o.estimatedSalary)]) {
    if (typeof s === "string" || typeof s === "number") { if (/\d/.test(String(s)) && !/^0+(\.0+)?$/.test(String(s))) return line(s, 120); continue; }
    const v = s?.value ?? s, cur = s?.currency || v?.currency || o.salaryCurrency;
    if (v && typeof v === "object") {
      const got = pay(v.minValue ?? v.value ?? s.minValue, v.maxValue ?? v.value ?? s.maxValue, cur, v.unitText || s.unitText);
      if (got) return got;
    } else {
      const got = pay(v, v, cur, s?.unitText);
      if (got) return got;
    }
  }
  return "";
}
const TYPES: Record<string, string> = { FULL_TIME: "Full-time", PART_TIME: "Part-time", CONTRACTOR: "Contract", CONTRACT: "Contract", TEMPORARY: "Temporary", INTERN: "Internship", INTERNSHIP: "Internship", PER_DIEM: "Per diem", VOLUNTEER: "Volunteer", FULLTIME: "Full-time", PARTTIME: "Part-time" };
export const typeOf = (v: Any): string => [...new Set(list(v).flatMap((x) => String(x ?? "").split(",")).map((x) => TYPES[x.trim().replace(/^-\s*/, "").toUpperCase().replace(/[- ]/g, "_")] || line(x.trim().replace(/^-\s*/, ""), 40)).filter((x) => x && !/^other$/i.test(x)))].slice(0, 3).join(", ");

const flat = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
// Sections some sites publish beside the description, added only when the description does not already say them.
export function withParts(text: string, parts: [string, Any][]): string {
  let all = text, seen = flat(text);
  for (const [head, v] of parts) {
    const t = Array.isArray(v) ? v.map((x) => typeof x === "string" ? htmlText(x) : nameOf(x)).filter(Boolean).join("\n") : htmlText(v), f = flat(t);
    if (f.length < 3 || seen.includes(f.slice(0, 200))) continue;
    all += `${all ? "\n\n" : ""}${head ? head + "\n" : ""}${t}`; seen += f;
  }
  return all.trim();
}

export function toJob(o: Any, now = Date.now()): Job {
  const until = Date.parse(String(o.validThrough || "").replace(/^(\d{4}-\d\d-\d\d) (?=\d)/, "$1T"));
  return {
    title: line(htmlText(o.title || o.name)), company: line(htmlText(nameOf(list(o.hiringOrganization)[0]))), place: line(htmlText(placeOf(o)), 300), pay: payOf(o), type: typeOf(o.employmentType),
    text: withParts(htmlText(o.description), [["Responsibilities", o.responsibilities], ["Qualifications", o.qualifications], ["Experience", typeof o.experienceRequirements === "object" ? o.experienceRequirements?.description : o.experienceRequirements],
      ["Education", typeof o.educationRequirements === "object" ? "" : o.educationRequirements], ["Skills", o.skills], ["Benefits", o.jobBenefits || o.benefits]]),
    // a full day of grace, because many sites give a date without a time zone
    ...(until && until + 86_400_000 < now ? { closed: new Date(until).toISOString().slice(0, 10) } : {}),
  };
}

// The same vocabulary written as attributes. Only the parts we use.
export function micro(doc: HTMLDocument): Any[] {
  return (Array.from(doc.querySelectorAll("[itemtype]")) as Element[]).filter((e) => /schema\.org\/JobPosting\/?$/i.test(e.getAttribute("itemtype") || "")).slice(0, 60).map((e) => {
    const all = (n: string, r: Element = e) => Array.from(r.querySelectorAll(`[itemprop~="${n}"]`)) as Element[];
    const val = (n: string, r: Element = e) => { const x = all(n, r)[0]; return x ? x.getAttribute("content") || x.getAttribute("datetime") || textOf(x) : ""; };
    const org = all("hiringOrganization")[0], loc = all("jobLocation").concat(all("address")).filter((l, i, a) => !a.slice(0, i).some((b) => b.contains(l)));
    const spot = (l: Element) => {
      const a = { addressLocality: val("addressLocality", l), addressRegion: val("addressRegion", l), addressCountry: val("addressCountry", l) };
      return { address: a.addressLocality || a.addressRegion || a.addressCountry ? a : l.getAttribute("content") || textOf(l) };
    };
    const parts = all("description").concat(all("responsibilities"), all("qualifications"), all("incentives"), all("jobBenefits")).filter((x, i, a) => !a.some((b, k) => k !== i && b !== x && b.contains(x)));
    return {
      title: val("title") || (org ? "" : val("name")), hiringOrganization: org ? org.getAttribute("content") || val("name", org) || textOf(org) : "", jobLocation: loc.slice(0, 8).map(spot),
      employmentType: val("employmentType"), validThrough: val("validThrough"), datePosted: val("datePosted"),
      baseSalary: val("minValue") || val("maxValue") ? { currency: val("currency") || val("salaryCurrency"), value: { minValue: val("minValue"), maxValue: val("maxValue"), unitText: val("unitText") } } : val("baseSalary"),
      description: parts.map((x) => x.tagName === "META" ? x.getAttribute("content") || "" : `<div>${x.innerHTML}</div>`).join("\n"), url: val("url"),
    };
  });
}
