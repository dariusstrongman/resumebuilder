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
  if (Object.hasOwn(headingKinds, heading)) return headingKinds[heading];
  return compoundHeadingKind(heading);
}

/** Words that only ever name a section, used for joined headings such as "Education & Certifications". */
const headingWords: Readonly<Record<string, HeadingKind>> = {
  ...headingKinds,
  training: "education",
  coursework: "education",
  "relevant coursework": "education",
  degrees: "education",
  licenses: "other",
  licences: "other",
  honors: "other",
  honours: "other",
  activities: "other",
  leadership: "other",
  affiliations: "other",
  memberships: "other",
  tools: "skills",
  technologies: "skills",
  "technical proficiencies": "skills",
  proficiencies: "skills",
  qualifications: "summary",
  "professional development": "education",
};

/**
 * Rule (12-21, a real upload lost its Education under "EDUCATION & CERTIFICATIONS"): a heading made of known section names
 * joined by "&", "and", "/", "+" or "," is that section heading, named by its first part. Every part must be a section word,
 * so a skills line such as "Python & SQL" never becomes a heading.
 */
function compoundHeadingKind(heading: string): HeadingKind | undefined {
  if (heading.length > 60 || /\d/.test(heading)) return undefined;
  const parts = heading.split(/\s*(?:&|\+|\/|,|\band\b)\s*/).filter(Boolean);
  if (parts.length < 2 || !parts.every((part) => Object.hasOwn(headingWords, part)))
    return undefined;
  return headingWords[parts[0]];
}

const month =
  /(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?/;
const year = /(?:19|20)\d{2}/;
const date = "(?:" + month.source + "\\s+)?" + year.source + "(?:-\\d{2})?";
const dateRange = new RegExp(
  "\\b" + date + "\\s*(?:to|[-–—])\\s*(?:" + date + "|Present|Current|Now)\\b",
  "i",
);
const graduationDate = new RegExp(
  "\\b(?:Expected\\s+)?" + date + "(?=\\s*[).]?\\s*$)|^" + year.source + "\\b",
  "i",
);
const bullet = /^\s*(?:[-*•●▪◦‣–—]|\d+[.)])\s+/;
export const isBulletLine = (line: string) => bullet.test(line);
const headerSeparator = /(\s*\|\s*|\s+at\s+|\s+[-—–]\s+|,\s*|\t+| {2,}|\n)/i;
// School names hold " at " ("University of Texas at Dallas"), so education rows never split on it.
const educationSeparator = /(\s*\|\s*|\s+[-—–]\s+|,\s*|\t+| {2,}|\n)/i;
const cityAndState = /^[\p{L} .'-]+,\s*[A-Z]{2}$/u;
const schoolName =
  /\b(college|university|school|institute|academy|polytechnic|conservatory)\b/i;
const degreeName =
  /^(?:bachelor|master|doctor|associate|diploma|certificate|high school diploma)\b/i;
const abbreviatedDegree =
  /^(?:A\.?A\.?S\.?|A\.?A\.?|A\.?S\.?|B\.?S\.?c?\.?|B\.?A\.?|BBA|BEng|M\.?S\.?c?\.?|M\.?A\.?|MBA|MEng|Ph\.?D\.?)(?=$|\s)/i;
const emailPattern = /[\w.+-]+@[\w.-]+\.[a-z]{2,}/i;
const phonePattern = /(?:\+\d{1,3}[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/;
const linkPattern = /(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)[^\s|]+/gi;
const continuationWord = /^(?:(?:and|or|to|with|for|of|in|by|while|including|across|from)\b|&)/i;

export const startsContinuation = (line: string) =>
  /^\p{Ll}/u.test(line) || continuationWord.test(line);

export const joinWrappedText = (previous: string, next: string) =>
  /\p{L}-$/u.test(previous) ? previous + next : previous + " " + next;

/** Splits a list on separators that are not inside brackets: "AWS (EC2, S3), Git" -> ["AWS (EC2, S3)", "Git"]. */
export function splitTopLevel(line: string, separators: RegExp) {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of line) {
    if ("([{".includes(char)) depth++;
    else if (")]}".includes(char)) depth = Math.max(0, depth - 1);
    if (depth === 0 && separators.test(char)) {
      parts.push(current);
      current = "";
    } else current += char;
  }
  parts.push(current);
  return parts.map((part) => part.trim()).filter(Boolean);
}

/** An all-capitals short line that names a section ("EDUCATION HISTORY", "TECHNICAL SKILLS & TOOLS") starts it in any section. */
function capsHeadingKind(line: string): HeadingKind | undefined {
  const text = line.replace(/:\s*$/, "").trim();
  if (text.length > 55 || !/^[\p{Lu}\s/&+,-]+$/u.test(text) || !/\p{Lu}{3}/u.test(text)) return undefined;
  const words = text.toLowerCase().split(/[\s/&+,-]+/).filter(Boolean);
  if (words.length > 6) return undefined;
  const known = words.find((word) => Object.hasOwn(headingWords, word));
  return known ? headingWords[known] : undefined;
}

function headingKind(line: string, section: HeadingKind | "header") {
  return getHeadingKind(line) || capsHeadingKind(line) ||
    (line.length < 55 &&
      /^[\p{Lu}\s/&:-]+$/u.test(line) &&
      /\p{Lu}/u.test(line) &&
      (section === "header" || section === "summary" ||
        section === "other" || line.endsWith(":"))
      ? "other"
      : undefined);
}

function datedLine(line: string, allowSingleYear = false) {
  const match =
    dateRange.exec(line) || (allowSingleYear ? graduationDate.exec(line) : null);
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

function isContactLine(line: string) {
  return cityAndState.test(line) ||
    [emailPattern, phonePattern, /^(?:https?:\/\/|www\.|linkedin\.com\/|github\.com\/)/i]
      .some((pattern) => line.search(pattern) === 0);
}

function joinWrappedLines(lines: string[]) {
  const joined: string[] = [];
  let section: HeadingKind | "header" = "header";
  let blank = false;
  let previousWasStructure = false;
  for (const line of lines) {
    if (!line) {
      blank = true;
      continue;
    }
    const heading = headingKind(line, section);
    if (heading) section = heading;
    const structure =
      Boolean(heading || datedLine(line, section === "education").dates) ||
      isContactLine(line);
    const previous = joined.at(-1);
    if (
      section !== "skills" &&
      previous &&
      !previousWasStructure &&
      !/[.!?:;]$/.test(previous) &&
      !structure &&
      !isBulletLine(line) &&
      (startsContinuation(line) || /^[,.)\]}»”’]/u.test(line) ||
        (!blank && isBulletLine(previous)))
    ) {
      joined[joined.length - 1] = joinWrappedText(previous, line);
    } else {
      joined.push(line);
    }
    blank = false;
    previousWasStructure = structure;
  }
  return joined;
}

/** The label of the one-line list of older jobs that a finished ATSHack resume ends its jobs with. */
export const earlierJobsLabel = /^(?:earlier|additional|other|previous|prior)\s+(?:work\s+)?experience:\s+(?=\S)/i;

/** "Earlier experience: Clerk, Oakline Grocers (2004 - 2006): note; Cashier, Penrow (2002)" = one job each, word for word. */
function earlierJobs(line: string): ParsedResume["experience"] {
  return splitTopLevel(line.replace(earlierJobsLabel, ""), /;/).map((entry) => {
    const [, head = entry, dates = "", note = ""] =
      /^(.*?)\s*\(([^()]*\b(?:19|20)\d{2}\b[^()]*)\)\s*(?::\s*(.+))?$/.exec(entry) ?? [];
    const comma = head.indexOf(",");
    return {
      title: (comma < 0 ? head : head.slice(0, comma)).trim(),
      company: comma < 0 ? "" : head.slice(comma + 1).trim(),
      location: "",
      dates: dates.trim(),
      bullets: note ? [note.trim()] : [],
    };
  });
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
    .split(educationSeparator)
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
  // "Degree | School | Hayward, CA": the town and state stay with the school (the comma split them into a field and a lost "CA").
  const place = afterDegree.slice(-2).join(", ");
  const town = afterDegree.length >= 2 && cityAndState.test(place) ? afterDegree.splice(-2).join(", ") : "";
  const named = inlineSchool || pendingSchool?.content || afterDegree.pop() || "";
  // Kept verbatim from the row ("Heald College | Hayward, CA"): the import only keeps text that is in the source.
  const at = town && named ? content.indexOf(named) : -1;
  const school = at >= 0 && content.trimEnd().endsWith(town) ? content.slice(at).trim() : named;
  const study = qualification.slice(degree.length).trim();
  return {
    degree,
    school,
    field: study || afterDegree[0] || "",
    dates: dates || (inlineSchool ? "" : pendingSchool?.dates || ""),
    // "B.S. in Statistics, minor in Economics | School | GPA 3.6": what no field holds stays with the degree.
    details: afterDegree.slice(study ? 0 : 1).filter((part) => /^(?:minor|major|gpa|concentration|specialization|honou?rs|cum laude|magna|summa|dean)\b/i.test(part)),
  };
}

export type SourceSection = { kind: HeadingKind; heading: string; lines: string[] };
/** The source's own sections, as the person wrote them: every heading and the lines under it (rule 12-21: none may be lost). */
export function sourceSections(sourceText: string): SourceSection[] {
  const lines = sourceText.split(/\r?\n/).map((s) => s.trim());
  while (lines.length && !lines[0]) lines.shift();
  lines.shift(); // the name line
  const sections: SourceSection[] = [];
  let section: HeadingKind | "header" = "header";
  for (const line of joinWrappedLines(lines)) {
    const kind = headingKind(line, section);
    if (kind) {
      section = kind;
      sections.push({ kind, heading: line, lines: [] });
    } else if (section !== "header") sections.at(-1)?.lines.push(line);
  }
  return sections.filter((s) => s.lines.length > 0);
}

/** Conservative placement only. Reconciliation preserves anything this parser cannot identify. */
export function parseResumeText(sourceText: string): ParsedResume {
  const result = emptyParsedResume();
  try {
    if (typeof sourceText !== "string") return result;
    const lines = sourceText
      .split(/\r?\n/)
      .map((s) => s.trim());
    while (lines.length && !lines[0]) lines.shift();
    result.name = lines.shift() || "";
    // J06: a long name wrapped by the file ("FEATHERSTONEHAUGH-" then "VANDERMEULEN") is one name.
    if (/\p{L}-$/u.test(result.name) && /^\p{L}[\p{L}'.\- ]{0,30}$/u.test(lines[0] ?? "") && !Object.hasOwn(headingKinds, lines[0].toLowerCase()))
      result.name = joinWrappedText(result.name, lines.shift() as string);
    let section: HeadingKind | "header" = "header";
    let other: ParsedResume["other"][number] | undefined;
    let pending: string[] = [];
    let job: ParsedResume["experience"][number] | undefined;
    let education: ParsedResume["education"][number] | undefined;
    let pendingSchool: ReturnType<typeof datedLine> | undefined;
    const flushPending = () => {
      job?.bullets.push(...pending);
      pending = [];
    };
    for (const line of joinWrappedLines(lines)) {
      const heading = headingKind(line, section);
      if (heading) {
        section = heading;
        flushPending();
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
        const email = line.match(emailPattern)?.[0];
        const phone = line.match(phonePattern)?.[0];
        const links = line.match(linkPattern) || [];
        // "Henderson, NV 89014": the ZIP stays with the city, so the contact line is not repeated in Other.
        const city = line.match(/[\p{L} .'-]+,\s*[A-Z]{2}\b(?:\s+\d{5}(?:-\d{4})?\b)?/u)?.[0]?.trim();
        if (email && !result.email) result.email = email;
        if (phone && !result.phone) result.phone = phone;
        if (city && !result.location) result.location = city;
        result.links.push(...links);
        if (!email && !phone && !links.length && !city && !result.headline)
          result.headline = line;
      } else if (section === "summary") {
        result.summary += (result.summary ? "\n" : "") + line;
      } else if (section === "skills") {
        // "Languages: Python, SQL" keeps the items; the short label before the colon names a group, not a skill.
        const item = line.replace(bullet, "").replace(/^[^:,;|]{1,40}:\s*(?=\S)/, (label) =>
          label.trim().split(/\s+/).length <= 4 ? "" : label);
        result.skills.push(...splitTopLevel(item, /[,;|•●▪◦‣\t]/));
      } else if (section === "experience") {
        if (job && isBulletLine(line)) {
          flushPending();
          job.bullets.push(line.replace(bullet, ""));
          continue;
        }
        if (earlierJobsLabel.test(line)) {
          flushPending();
          result.experience.push(...earlierJobs(line));
          job = undefined;
          continue;
        }
        const { content, dates } = datedLine(line);
        if (dates) {
          const header = jobHeader(content);
          const next = header.company
            ? header
            : jobHeader([...pending.splice(job ? -2 : 0), content].filter(Boolean).join("\n"));
          flushPending();
          job = {
            ...next,
            dates,
            bullets: [],
          };
          result.experience.push(job);
        } else if (job && (/[.!?]$/.test(line) || line.split(/\s+/).length >= 6)) {
          flushPending();
          job.bullets.push(line);
        } else if (job && !job.bullets.length && !job.company) {
          const [company, , ...location] = line.split(/(\s*\|\s*|\t+| {2,})/);
          job.company = company;
          job.location = location.join("");
        } else if (
          job && !job.bullets.length && !job.location && cityAndState.test(line)
        ) {
          job.location = line;
        } else pending.push(line);
      } else if (section === "education") {
        if (education && isBulletLine(line)) {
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
    flushPending();
  } catch {
    /* Malformed input still returns a usable empty or partial parse. */
  }
  return result;
}
