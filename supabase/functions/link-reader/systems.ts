// link-reader/systems.ts: the public posting data of known hiring systems. Each entry says which links it knows, the one public address
// that holds that posting, and how to read the answer. An address is only asked if that host's robots.txt allows it (read.ts checks),
// which today rules out SmartRecruiters' data; its page itself carries the same facts and is read instead.
import { type Job, pay, typeOf, withParts } from "./jobdata.ts";
import { htmlText, line } from "./text.ts";

// deno-lint-ignore no-explicit-any
type Any = any;
export type Ask = { url: string; accept?: string; read: (body: string) => Job | "closed" | null };
const json = (f: (d: Any) => Job | "closed" | null) => (body: string) => { try { return f(JSON.parse(body)); } catch { return null; } };
const join = (...a: Any[]) => [...new Set(a.flat().map((x) => line(x)).filter(Boolean))].join(", ");
const job = (j: Partial<Job>): Job => ({ title: "", company: "", place: "", pay: "", type: "", text: "", ...j });
const enc = encodeURIComponent;
const ID = /^[\w.-]{1,120}$/;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function greenhouse(board: string, id: string): Ask | null {
  if (!ID.test(board) || !/^\d{4,20}$/.test(id)) return null;
  return {
    url: `https://boards-api.greenhouse.io/v1/boards/${enc(board)}/jobs/${id}?pay_transparency=true`,
    read: json((d) => job({
      title: line(d.title), company: line(d.company_name), place: line(d.location?.name, 300), text: htmlText(d.content),
      pay: (Array.isArray(d.pay_input_ranges) ? d.pay_input_ranges : []).slice(0, 3).map((r: Any) => pay(r.min_cents / 100, r.max_cents / 100, r.currency_type, "")).filter(Boolean).join("; "),
    })),
  };
}
function ashby(org: string, id: string): Ask | null {
  if (!UUID.test(id) || !org || org.length > 120) return null;
  return {
    url: `https://api.ashbyhq.com/posting-api/job-board/${enc(org)}?includeCompensation=true`,
    read: json((d) => {
      const x = (d.jobs || []).find((o: Any) => String(o.id).toLowerCase() === id.toLowerCase());
      if (!x) return d.jobs ? "closed" : null;
      return job({ title: line(x.title), place: join(x.location, (x.secondaryLocations || []).slice(0, 5).map((l: Any) => l.location)) + (x.isRemote ? " (remote possible)" : ""),
        pay: line(x.compensation?.compensationTierSummary, 120), type: line(x.employmentType).replace(/([a-z])([A-Z])/, "$1-$2").replace(/-T/, "-t"), text: htmlText(x.descriptionHtml || x.descriptionPlain) });
    }),
  };
}

// The one public address for this link, or null. html is the page as read, for company sites that show a hiring system's posting.
export function systemFor(url: URL, html = ""): Ask | null {
  const h = url.hostname, p = url.pathname.split("/").filter(Boolean).map((x) => { try { return decodeURIComponent(x); } catch { return x; } }), q = url.searchParams;
  let m: RegExpExecArray | null;

  if (/(^|\.)greenhouse\.io$/.test(h)) {
    if (p[0] === "embed") return greenhouse(q.get("for") || "", q.get("token") || "");
    return p[1] === "jobs" && p[2] ? greenhouse(p[0], p[2]) : null;
  }
  if ((m = /^jobs\.(eu\.)?lever\.co$/.exec(h)) && UUID.test(p[1] || "") && ID.test(p[0])) {
    return {
      url: `https://api.${m[1] || ""}lever.co/v0/postings/${enc(p[0])}/${p[1]}?mode=json`,
      read: json((d) => job({
        title: line(d.text), place: join(d.categories?.allLocations?.length ? d.categories.allLocations.slice(0, 6) : d.categories?.location) + (d.workplaceType === "remote" ? " (remote possible)" : ""), type: line(d.categories?.commitment),
        pay: d.salaryRange ? pay(d.salaryRange.min, d.salaryRange.max, d.salaryRange.currency, /hour/.test(d.salaryRange.interval) ? "HOUR" : /year/.test(d.salaryRange.interval) ? "YEAR" : /month/.test(d.salaryRange.interval) ? "MONTH" : "") : "",
        text: withParts(htmlText(d.description), [...(d.lists || []).map((l: Any) => [line(l.text), `<ul>${l.content}</ul>`] as [string, string]), ["", d.salaryDescription], ["", d.additional]]),
      })),
    };
  }
  if (h === "jobs.ashbyhq.com" && p[1]) return ashby(p[0], p[1]);
  if (/\.myworkday(jobs|site)\.com$/.test(h)) {
    const at = p.indexOf("job"), site = /site\.com$/.test(h);
    const tenant = site ? p[at - 2] : h.split(".")[0];
    if (at < 1 || !p[at + 1] || !tenant || !p[at - 1]) return null;
    const rest = p.slice(at + 1).filter((x) => x !== "apply" && !/^(applyManually|autofillWithResume|useMyLastApplication)$/.test(x));
    return {
      url: `https://${h}/wday/cxs/${enc(tenant)}/${enc(p[at - 1])}/job/${rest.map(enc).join("/")}`,
      read: json((d) => {
        const i = d.jobPostingInfo;
        if (!i) return null;
        return job({ title: line(i.title), company: line(d.hiringOrganization?.name), place: join(i.location, (i.additionalLocations || []).slice(0, 5)) + (/remote/i.test(i.remoteType || "") ? ` (${line(i.remoteType)})` : ""), type: line(i.timeType), text: htmlText(i.jobDescription) });
      }),
    };
  }
  if (h === "jobs.smartrecruiters.com" && p[1] && /^\d{6,}/.test(p[1]) && ID.test(p[0])) {
    return {
      url: `https://api.smartrecruiters.com/v1/companies/${enc(p[0])}/postings/${/^\d+/.exec(p[1])![0]}`,
      read: json((d) => {
        if (d.active === false) return "closed";
        const s = d.jobAd?.sections || {};
        return job({ title: line(d.name), company: line(d.company?.name), place: join(d.location?.city, d.location?.region, d.location?.country?.toUpperCase()), type: line(d.typeOfEmployment?.label),
          text: withParts("", ["jobDescription", "qualifications", "additionalInformation", "companyDescription"].map((k) => [line(s[k]?.title), s[k]?.text])) });
      }),
    };
  }
  if (h === "apply.workable.com" && p[1] === "j" && ID.test(p[0]) && ID.test(p[2] || "")) {
    return {
      url: `https://apply.workable.com/api/v2/accounts/${enc(p[0])}/jobs/${enc(p[2])}`,
      read: json((d) => job({ title: line(d.title), place: (d.locations?.length ? d.locations : [d.location]).slice(0, 5).map((l: Any) => join(l?.city, l?.region, l?.country)).filter(Boolean).join("; ") + (d.remote ? " (remote possible)" : ""),
        type: typeOf(d.type === "full" ? "FULL_TIME" : d.type === "part" ? "PART_TIME" : d.type), text: withParts(htmlText(d.description), [["Requirements", d.requirements], ["Benefits", d.benefits]]) })),
    };
  }
  if (/\.recruitee\.com$/.test(h) && p.includes("o") && ID.test(p[p.indexOf("o") + 1] || "")) {
    return {
      url: `https://${h}/api/offers/${enc(p[p.indexOf("o") + 1])}`,
      read: json((d) => {
        const o = d.offer;
        if (!o) return null;
        if (o.status && o.status !== "published") return "closed";
        return job({ title: line(o.title), company: line(o.company_name), place: line(o.location) || join(o.city, o.country), type: line(o.employment_type_code).replace(/_/g, " "), pay: o.salary ? pay(o.salary.min, o.salary.max, o.salary.currency, o.salary.period) : "", text: withParts(htmlText(o.description), [["Requirements", o.requirements]]) });
      }),
    };
  }
  if (/\.bamboohr\.com$/.test(h) && p[0] === "careers" && /^\d+$/.test(p[1] || "")) {
    return {
      url: `https://${h}/careers/${p[1]}/detail`, accept: "application/json",
      read: json((d) => {
        const o = d.result?.jobOpening;
        if (!o) return null;
        if (o.jobOpeningStatus && !/open/i.test(o.jobOpeningStatus)) return "closed";
        return job({ title: line(o.jobOpeningName), place: join(o.location?.city, o.location?.state, o.location?.addressCountry), type: line(o.employmentStatusLabel), pay: line(o.compensation, 120), text: htmlText(o.description) });
      }),
    };
  }
  if ((m = /\/sites\/([\w-]+)\/(?:[\w-]+\/)*job\/(\w+)/.exec(url.pathname)) && /\.oraclecloud\.com$/.test(h)) {
    return {
      url: `https://${h}/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${m[2]}%22,siteNumber=${m[1]}`,
      read: json((d) => {
        const o = d.items?.[0];
        if (!o) return Array.isArray(d.items) ? "closed" : null;
        return job({ title: line(o.Title), place: join(o.PrimaryLocation, (o.secondaryLocations || []).slice(0, 5).map((l: Any) => l.Name)), type: line(o.JobSchedule), text: withParts(htmlText(o.ExternalDescriptionStr), [["Responsibilities", o.ExternalResponsibilitiesStr], ["Qualifications", o.ExternalQualificationsStr], ["", o.CorporateDescriptionStr], ["", o.OrganizationDescriptionStr]]) });
      }),
    };
  }
  if (/\.icims\.com$/.test(h) && /^\/jobs\/\d+\//.test(url.pathname) && !q.has("in_iframe")) {
    const u = new URL(url); u.searchParams.set("in_iframe", "1");     // the frame that holds the posting on the same page
    return { url: u.href, accept: "text/html", read: () => null };
  }
  // a company's own site showing a Greenhouse or Ashby posting
  const gh = q.get("gh_jid") || q.get("gh_id");
  if (gh && (m = /greenhouse\.io\/(?:v1\/boards\/|embed\/job_(?:board|app)(?:\/js)?\?(?:[\w=&;-]*&(?:amp;)?)?for=)?([\w-]{2,80})/i.exec(html)) && !/^(embed|v1|assets)$/i.test(m[1])) return greenhouse(m[1], gh);
  if (q.get("ashby_jid") && (m = /jobs\.ashbyhq\.com\/([\w.%-]{2,120})/i.exec(html))) return ashby(m[1], q.get("ashby_jid")!);
  return null;
}

// Links that are a board, a search or a company's front page by their own shape.
export function isBoard(url: URL): boolean {
  const h = url.hostname, p = url.pathname.split("/").filter(Boolean);
  if (/(^|\.)greenhouse\.io$/.test(h)) return p[0] === "embed" ? p[1] === "job_board" : p.length === 1;
  if (/^jobs\.(eu\.)?lever\.co$/.test(h) || h === "jobs.ashbyhq.com" || h === "jobs.smartrecruiters.com" || h === "careers.smartrecruiters.com") return p.length === 1;
  if (/\.myworkday(jobs|site)\.com$/.test(h)) return !p.includes("job") && !p.includes("details");
  if (h === "apply.workable.com") return p.length === 1;
  if (/\.(recruitee|bamboohr|breezy|teamtailor|applytojob|pinpointhq)\.(com|hr)$/.test(h)) return !p.length || (p.length === 1 && /^(careers|jobs|postings|apply|o)$/.test(p[0]));
  if (/\.icims\.com$/.test(h)) return /^\/jobs\/(search|intro)/.test(url.pathname);
  return false;
}
