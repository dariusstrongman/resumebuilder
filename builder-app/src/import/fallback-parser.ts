import { emptyParsedResume, type ParsedResume } from "./types";

type HeadingKind = "summary" | "experience" | "education" | "skills" | "other";

export const headingKinds: Readonly<Record<string, HeadingKind>> = {
  summary: "summary",
  profile: "summary",
  "professional summary": "summary",
  "professional profile": "summary",
  "summary of qualifications": "summary",
  objective: "summary",
  "career objective": "summary",
  "career summary": "summary",
  experience: "experience",
  "work experience": "experience",
  "professional experience": "experience",
  "work history": "experience",
  employment: "experience",
  "employment history": "experience",
  "career history": "experience",
  "relevant experience": "experience",
  "relevant work experience": "experience",
  education: "education",
  "education and training": "education",
  "education & training": "education",
  "academic background": "education",
  "academic qualifications": "education",
  skills: "skills",
  "technical skills": "skills",
  "key skills": "skills",
  "professional skills": "skills",
  "skills and competencies": "skills",
  competencies: "skills",
  "core competencies": "skills",
  certifications: "other",
  certification: "other",
  "licenses and certifications": "other",
  "licenses & certifications": "other",
  projects: "other",
  "personal projects": "other",
  volunteer: "other",
  volunteering: "other",
  "volunteer experience": "other",
  "volunteer work": "other",
  awards: "other",
  "honors and awards": "other",
  "honors & awards": "other",
  "achievements": "other",
  languages: "other",
  interests: "other",
  "additional information": "other",
  references: "other",
  publications: "other",
  other: "other",
};

export function getHeadingKind(line: string): HeadingKind | undefined {
  const heading = line
    .replace(/:\s*$/, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
  return Object.hasOwn(headingKinds, heading) ? headingKinds[heading] : undefined;
}

const month =
  /(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?/;
const year = /(?:19|20)\d{2}/;
const date = "(?:" + month.source + "\\s+)?" + year.source + "(?:-\\d{2})?";
const dateRange = new RegExp(
  "\\b" + date + "\\s*(?:to|[-–—])\\s*(?:" + date + "|Present|Current|Now)\\b",
  "i",
);
const graduationYear = /^(?:19|20)\d{2}\b|\b(?:19|20)\d{2}(?=\s*[).]?\s*$)/;
const bullet = /^\s*(?:[-*•●▪◦‣–—]|\d+[.)])\s+/;
const headerSeparator = /(\s*\|\s*|\s+at\s+|\s+[-—–]\s+|,\s*|\t+| {2,}|\n)/i;
const cityAndState = /^[\p{L} .'-]+,\s*[A-Z]{2}$/u;
const schoolName =
  /\b(college|university|school|institute|academy|polytechnic|conservatory)\b/i;
const degreeName =
  /^(?:bachelor|master|doctor|associate|diploma|certificate|high school diploma)\b/i;
const abbreviatedDegree =
  /^(?:A\.?A\.?S\.?|A\.?A\.?|A\.?S\.?|B\.?S\.?c?\.?|B\.?A\.?|BBA|BEng|M\.?S\.?c?\.?|M\.?A\.?|MBA|MEng|Ph\.?D\.?)(?=$|\s)/i;

function datedLine(line: string, allowSingleYear = false) {
  const match =
    dateRange.exec(line) || (allowSingleYear ? graduationYear.exec(line) : null);
  if (!match) return { content: line, dates: "" };
  const before = line.slice(0, match.index).replace(/[\s,|(\-–—]+$/, "");
  const after = line.slice(match.index + match[0].length);
  // Date ranges inside a sentence can belong to an accomplishment.
  if (match.index > 0 && !/^(?:\s*[).]?\s*$|\s*[,|)\-–—]|\t| {2,})/.test(after))
    return { content: line, dates: "" };
  const remainder = after.replace(/^[\s,|).\-–—]+/, "");
  return {
    content: [before, remainder].filter(Boolean).join(" | "),
    dates: match[0],
  };
}

function jobHeader(header: string) {
  const [title, , company = "", , ...location] = header.split(headerSeparator);
  return {
    title: title.trim(),
    company: company.trim(),
    location: location.join("").trim(),
  };
}

function educationHeader(
  { content, dates }: ReturnType<typeof datedLine>,
  pendingSchool: ReturnType<typeof datedLine> | undefined,
): ParsedResume["education"][number] | undefined {
  const parts = content
    .split(headerSeparator)
    .filter((_, i) => i % 2 === 0)
    .map((part) => part.trim());
  const degreeIndex = parts.findIndex(
    (part) => degreeName.test(part) || abbreviatedDegree.test(part),
  );
  if (degreeIndex < 0) return undefined;

  const qualification = parts[degreeIndex];
  const abbreviation = abbreviatedDegree.exec(qualification)?.[0];
  const degree = abbreviation || qualification;
  const afterDegree = parts.slice(degreeIndex + 1);
  const schoolIndex = afterDegree.findIndex((part) => schoolName.test(part));
  const inlineSchool =
    parts[degreeIndex - 1] ||
    (schoolIndex >= 0 ? afterDegree.splice(schoolIndex, 1)[0] : "");
  const school =
    inlineSchool || pendingSchool?.content || afterDegree.pop() || "";
  return {
    degree,
    school,
    field: qualification.slice(degree.length).trim() || afterDegree[0] || "",
    dates: dates || (inlineSchool ? "" : pendingSchool?.dates || ""),
    details: [],
  };
}

/** Conservative placement only. Reconciliation preserves anything this parser cannot identify. */
export function parseResumeText(sourceText: string): ParsedResume {
  const result = emptyParsedResume();
  try {
    if (typeof sourceText !== "string") return result;
    const lines = sourceText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    result.name = lines.shift() || "";
    let section: HeadingKind | "header" = "header";
    let other: ParsedResume["other"][number] | undefined;
    let pending: string[] = [];
    let job: ParsedResume["experience"][number] | undefined;
    let education: ParsedResume["education"][number] | undefined;
    let pendingSchool: ReturnType<typeof datedLine> | undefined;
    for (const line of lines) {
      const known = getHeadingKind(line);
      if (
        known ||
        (line.length < 55 &&
          /^[\p{Lu}\s/&:-]+$/u.test(line) &&
          /\p{Lu}/u.test(line) &&
          (section === "header" ||
            section === "summary" ||
            section === "other" ||
            line.endsWith(":")))
      ) {
        section = known || "other";
        pending = [];
        job = undefined;
        education = undefined;
        pendingSchool = undefined;
        other = undefined;
        if (section === "other") {
          other = { heading: line, lines: [] };
          result.other.push(other);
        }
        continue;
      }
      if (section === "header") {
        const email = line.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
        const phone = line.match(
          /(?:\+\d{1,3}[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/,
        )?.[0];
        const links =
          line.match(
            /(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)[^\s|]+/gi,
          ) || [];
        const city = line.match(/[\p{L} .'-]+,\s*[A-Z]{2}\b/u)?.[0]?.trim();
        if (email && !result.email) result.email = email;
        if (phone && !result.phone) result.phone = phone;
        if (city && !result.location) result.location = city;
        result.links.push(...links);
        if (!email && !phone && !links.length && !city && !result.headline)
          result.headline = line;
      } else if (section === "summary") {
        result.summary += (result.summary ? "\n" : "") + line;
      } else if (section === "skills") {
        result.skills.push(
          ...line
            .replace(bullet, "")
            .split(/[,;|•●▪◦‣\t]+/)
            .map((s) => s.trim())
            .filter(Boolean),
        );
      } else if (section === "experience") {
        if (job && bullet.test(line)) {
          job.bullets.push(line.replace(bullet, ""));
          continue;
        }
        const { content, dates } = datedLine(line);
        if (dates) {
          const header = jobHeader(content);
          job = {
            ...(header.company
              ? header
              : jobHeader([...pending, content].filter(Boolean).join("\n"))),
            dates,
            bullets: [],
          };
          result.experience.push(job);
          pending = [];
        } else if (job && !job.bullets.length && !job.company) {
          const [company, , ...location] = line.split(/(\s*\|\s*|\t+| {2,})/);
          job.company = company;
          job.location = location.join("");
        } else if (
          job && !job.bullets.length && !job.location && cityAndState.test(line)
        ) {
          job.location = line;
        } else if (job && /\s.*[.!?]$/.test(line)) job.bullets.push(line);
        else pending.push(line);
      } else if (section === "education") {
        if (education && bullet.test(line)) {
          education.details.push(line.replace(bullet, ""));
          continue;
        }
        const header = datedLine(line, true);
        const { content, dates } = header;
        const entry = educationHeader(header, pendingSchool);
        if (entry) {
          education = entry;
          result.education.push(entry);
          pendingSchool = undefined;
        } else if (!education || (education.school && schoolName.test(content))) {
          if (content) pendingSchool = header;
        } else if (!education.school && schoolName.test(content)) {
          education.school = content;
          if (!education.dates) education.dates = dates;
        } else if (!content && !education.dates) education.dates = dates;
        else if (!education.field) education.field = line;
        else education.details.push(line);
      } else other?.lines.push(line);
    }
  } catch {
    /* Malformed input still returns a usable empty or partial parse. */
  }
  return result;
}
