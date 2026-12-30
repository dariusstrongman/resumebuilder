import {
  parsePeriod,
  type PeriodEndpoint,
} from "../vendor/schema/resume/period";
import {
  earlierJobsLabel,
  getHeadingKind,
  joinWrappedText,
  parseResumeText,
  sourceSections,
  splitTopLevel,
  startsContinuation,
} from "./fallback-parser";
import {
  emptyParsedResume,
  parsedResumeSchema,
  type ParsedResume,
} from "./types";

/** Only comparison changes case, punctuation and whitespace; retained values stay verbatim. */
export const normalizeImport = (text: string) =>
  text
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/(?:^|\n)\s*(?:[-*•●▪◦‣–—]|\d+[.)])\s+/g, " ")
    .replace(/(\p{L}-)[ \t]*\r?\n\s*(?=\p{L})/gu, "$1")
    .replace(/[•●▪◦‣]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function importStrings(value: unknown): string[] {
  if (typeof value === "string") return value.trim() ? [value] : [];
  if (Array.isArray(value)) return value.flatMap(importStrings);
  if (value && typeof value === "object")
    return Object.values(value).flatMap(importStrings);
  return [];
}
const tokens = (s: string) =>
  normalizeImport(s).match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
const contactLabels = new Set(["email", "e", "mail", "phone", "mobile", "cell", "tel", "contact", "linkedin", "github", "portfolio", "website", "address", "location"]);
export function sourceLineCovered(line: string, values: string[]) {
  const normalized = normalizeImport(line.trim().replace(earlierJobsLabel, ""));
  if (!normalized || getHeadingKind(line)) return true;
  if (values.some((v) => normalizeImport(v).includes(normalized))) return true;
  // Split headers, contact and date rows may live in several separate fields.
  const fragments = values
    .map(normalizeImport)
    .filter((v) => v && normalized.includes(v));
  const coveredTokens = new Set(fragments.flatMap(tokens));
  // "Title at Company" rows: "at" only joins the fields it sits between; contact labels ("Email: a@b.com") only name a field.
  const required = tokens(normalized).filter((t) => t !== "at" && !contactLabels.has(t));
  return required.length > 0 && required.every((t) => coveredTokens.has(t));
}

/**
 * Rule (12-15): a skills label line ("Languages: Python, JavaScript", "Tools  Figma  Jira") whose every item is
 * already in Skills is covered; the label is not put back as a duplicate line in Other. Any label word works.
 */
export function skillsLabelLineCovered(line: string, skills: string[]) {
  const match = /^([^:\t|]+?)(?:[ \t]*[:|][ \t]*| {2,}|\t+)(.+)$/.exec(line.trim());
  if (!match || match[1].trim().split(/\s+/).length > 4) return false;
  const have = new Set(skills.map(normalizeImport));
  const parts = splitTopLevel(match[2], /[,;|•●▪◦‣·]/);
  const items = (parts.length > 1 ? parts : match[2].split(/\t+| {2,}/))
    .map(normalizeImport)
    .filter(Boolean);
  return items.length > 0 && items.every((item) => have.has(item));
}

/**
 * J05: a bare skills label that ends in a colon ("Regulatory Submissions:") is not content. When the resume already has
 * Skills, the label is not put back in Other, because the items it named were sorted into Skills.
 */
export function skillsLabelOnlyCovered(line: string, skills: string[], inSkillsBlock = true) {
  const text = line.trim();
  return (
    inSkillsBlock &&
    skills.length > 0 &&
    /^[^:\t|]+:$/.test(text) &&
    text.slice(0, -1).trim().split(/\s+/).length <= 4 &&
    !getHeadingKind(text)
  );
}

function monthIndex(date: PeriodEndpoint | undefined, defaultMonth: number) {
  return date ? date.year * 12 + (date.month ?? defaultMonth) : 0;
}

function sortJobsNewestFirst(jobs: ParsedResume["experience"]) {
  return jobs
    .map((job) => {
      const period = parsePeriod(job.dates);
      const ongoing =
        period?.ongoing || /^(present|current|now)$/i.test(job.dates.trim());
      return {
        job,
        ongoing: Number(ongoing),
        end: ongoing ? 0 : monthIndex(period?.end ?? period?.start, 12),
        start: monthIndex(period?.start, 1),
      };
    })
    .sort((a, b) => b.ongoing - a.ongoing || b.end - a.end || b.start - a.start)
    .map(({ job }) => job);
}

type Bucket = "summary" | "experience" | "education" | "skills";
const bucketFilled = (resume: ParsedResume, kind: Bucket) =>
  kind === "summary" ? Boolean(resume.summary.trim()) : resume[kind].length > 0;

/**
 * Rule (12-21, NO_LOST_SECTION): every summary, experience, education or skills section of the source comes out as that
 * section, whichever sorter ran. Returns the source sections the sorted resume is missing (empty = nothing lost).
 */
export function lostSections(sourceText: string, resume: ParsedResume) {
  return sourceSections(sourceText)
    .filter((s): s is typeof s & { kind: Bucket } => s.kind !== "other")
    .filter((s) => !bucketFilled(resume, s.kind));
}

/** A section the sorter missed is sorted again on its own from the source text; its lines leave Skills if they landed there. */
function restoreLostSections(sourceText: string, resume: ParsedResume) {
  for (const lost of lostSections(sourceText, resume)) {
    if (bucketFilled(resume, lost.kind)) continue;
    const block = parseResumeText(["-", lost.heading, ...lost.lines].join("\n"));
    const heading = getHeadingKind(lost.heading) ? lost.heading : lost.kind;
    const again = block[lost.kind].length
      ? block
      : parseResumeText(["-", heading, ...lost.lines].join("\n"));
    // NO_LOST_SECTION (12-21): a section neither sort can read ("**Degree** | School | Town", a prose Experience) is kept
    // as one entry of its own section, its source lines verbatim.
    if (!bucketFilled(again, lost.kind) && lost.lines.length) {
      const [first, ...rest] = lost.lines.map((line) => line.trim()).filter(Boolean);
      if (lost.kind === "summary") again.summary = [first, ...rest].join(" ");
      else if (lost.kind === "skills") again.skills = [first, ...rest];
      else if (lost.kind === "education")
        again.education = [{ degree: first, school: "", field: "", dates: "", details: rest }];
      else again.experience = [{ title: first, company: "", location: "", dates: "", bullets: rest }];
    }
    if (lost.kind === "summary") resume.summary = again.summary;
    else if (lost.kind === "skills") resume.skills = again.skills;
    else if (lost.kind === "education") resume.education = again.education;
    else resume.experience = again.experience;
    if (lost.kind !== "skills") {
      const blockText = normalizeImport(lost.lines.join("\n"));
      const skillsText = normalizeImport(
        sourceSections(sourceText)
          .filter((s) => s.kind === "skills")
          .flatMap((s) => s.lines)
          .join("\n"),
      );
      resume.skills = resume.skills.filter((item) => {
        const n = normalizeImport(item);
        return !n || !blockText.includes(n) || skillsText.includes(n);
      });
    }
  }
}

const certificationLine =
  /\b(?:certified|certification|certificate|comptia|itil|licen[cs]ed?|licen[cs]e|pmp|cissp|ccna|ccnp|cpa)\b/i;
const degreeLine = /^(?:bachelor|master|doctor|associate|diploma|high school|[ABM]\.?[AS]\.?c?\b|BBA|MBA|Ph\.?D)/i;
/**
 * Rule (12-21, CERTS_OWN_SECTION): certification lines that a sorter hung under a degree ("AWS Certified ..., ITIL 4" as a
 * detail of a B.S.) go to their own Certifications section, in source order. Nothing is reworded.
 */
function moveCertifications(resume: ParsedResume) {
  const certs: string[] = [];
  for (const school of resume.education)
    school.details = school.details.filter((line) => {
      if (!certificationLine.test(line) || degreeLine.test(line.trim())) return true;
      certs.push(line);
      return false;
    });
  if (!certs.length) return;
  const existing = resume.other.find((s) => /certif|licen/i.test(s.heading));
  if (existing) existing.lines.unshift(...certs);
  else resume.other.push({ heading: "Certifications", lines: certs });
}

/**
 * Rule (12-21, NO_ADDED_LENGTH): a sorter may move the person's lines, never repeat them. A line, bullet or skill that comes out
 * more often than the source has it is dropped after its first places (the AI read had put a skills line in Skills and Other).
 */
/** NO_ADDED_LENGTH (12-21): a contact row kept in Other loses the email, phone and links the header already holds. */
function withoutContact(line: string, resume: ParsedResume) {
  let out = line;
  for (const value of [resume.email, resume.phone, ...resume.links]) {
    if (!value || value.trim().length < 6) continue;
    const at = out.toLowerCase().indexOf(value.trim().toLowerCase());
    if (at >= 0) out = out.slice(0, at) + out.slice(at + value.trim().length);
  }
  if (out === line) return line;
  return out
    .replace(/\s*([|\u2022\u00b7])\s*(?:[|\u2022\u00b7]\s*)+/g, " $1 ")
    .replace(/^[\s|\u2022\u00b7,]+|[\s|\u2022\u00b7,]+$/g, "");
}

function dropRepeats(source: string, resume: ParsedResume) {
  const seen = new Map<string, number>();
  const keep = (value: string) => {
    const n = normalizeImport(value);
    if (n.length < 12) return true; // short items ("SQL") legitimately repeat inside longer lines
    const used = (seen.get(n) ?? 0) + 1;
    seen.set(n, used);
    return used <= source.split(n).length - 1;
  };
  for (const job of resume.experience) job.bullets = job.bullets.filter(keep);
  for (const school of resume.education) school.details = school.details.filter(keep);
  resume.skills = resume.skills.filter(keep);
  // A line put in Other that the rest of the resume already holds is a repeat (unless the source has it twice).
  const rest = importStrings({ ...resume, other: [] });
  for (const section of resume.other)
    section.lines = section.lines
      .filter(
        (line) =>
          keep(line) &&
          !(source.split(normalizeImport(line)).length - 1 <= 1 && sourceLineCovered(line, rest)),
      )
      .map((line) => [line, withoutContact(line, resume)])
      .filter(([line, left]) => left && (left === line || !sourceLineCovered(left, rest)))
      .map(([, left]) => left);
  resume.other = resume.other.filter((section) => section.lines.length > 0);
}

/** Reject unsupported model strings, then retain every uncovered line in original order. */
export function reconcileImport(sourceText: string, parsed: unknown) {
  const source = normalizeImport(sourceText);
  const dropped: string[] = [];
  const clean = (value: unknown): unknown => {
    if (typeof value === "string") {
      if (!value.trim()) return "";
      if (source.includes(normalizeImport(value))) return value;
      dropped.push(value);
      return "";
    }
    if (Array.isArray(value)) return value.map(clean).filter((v) => v !== "");
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, clean(v)]),
      );
    return value;
  };
  const checked = parsedResumeSchema.safeParse(clean(parsed));
  const resume: ParsedResume = checked.success
    ? checked.data
    : emptyParsedResume();
  const joinAdjacent = (lines: string[]) => {
    const joined: string[] = [];
    for (const line of lines) {
      const previous = joined.at(-1);
      if (previous && startsContinuation(line.trimStart())) {
        const combined = joinWrappedText(previous.trimEnd(), line.trimStart());
        if (source.includes(normalizeImport(combined))) {
          joined[joined.length - 1] = combined;
          continue;
        }
      }
      joined.push(line);
    }
    return joined;
  };
  restoreLostSections(sourceText, resume);
  moveCertifications(resume);
  dropRepeats(source, resume);
  for (const job of resume.experience) job.bullets = joinAdjacent(job.bullets);
  for (const school of resume.education) school.details = joinAdjacent(school.details);
  resume.experience = sortJobsNewestFirst(resume.experience);
  // Rule (12-15): the headline is only a title from the header block (above the first section heading).
  // A sentence a sorter lifted from under SUMMARY goes back to the start of the summary, verbatim.
  if (resume.headline) {
    const sourceLines = sourceText.split(/\r?\n/);
    const firstHeading = sourceLines.findIndex((line) => getHeadingKind(line));
    const headerBlock = normalizeImport(
      (firstHeading < 0 ? sourceLines : sourceLines.slice(0, firstHeading)).join("\n"),
    );
    if (!headerBlock.includes(normalizeImport(resume.headline))) {
      resume.summary = resume.summary
        ? resume.headline.trimEnd() + " " + resume.summary.trimStart()
        : resume.headline;
      resume.headline = "";
    }
  }
  resume.other = resume.other.flatMap(({ heading, lines }) => {
    const kind = getHeadingKind(heading);
    const content = lines.filter((line) => !getHeadingKind(line));
    if (!content.length && (kind || !heading)) return [];
    return [
      { heading: kind && kind !== "other" ? "Other" : heading, lines: content },
    ];
  });
  // J05: a bare label such as "Regulatory Submissions:" is not a skill; the items under it are.
  resume.skills = resume.skills.filter((skill) => !/^[^:|,]{1,40}:$/.test(skill.trim()));
  const kept = importStrings(resume);
  const lines = sourceText.split(/\r?\n/).filter((line) => line.trim());
  // A bare colon label is only dropped when it sits inside the source's own Skills block; a label from any other section stays.
  const skillsBlockLines = new Set(
    sourceSections(sourceText)
      .filter((section) => section.kind === "skills")
      .flatMap((section) => section.lines.map((l) => l.trim())),
  );
  const covered = (line: string) =>
    sourceLineCovered(line, kept) ||
    skillsLabelLineCovered(line, resume.skills) ||
    skillsLabelOnlyCovered(line, resume.skills, skillsBlockLines.has(line.trim()));
  // NO_ADDED_LENGTH (12-21): a resume pasted as one long line is sorted piece by piece; only its uncovered pieces
  // go to Other, never the whole line again (a real one-line upload came out twice as long). Pieces split on bullets,
  // runs of 2+ spaces and " | ".
  const pieces = (line: string) =>
    line.split(/\s*[\u2022\u25aa\u25cf]\s*|\s{2,}|\s\|\s/).filter((p) => p.trim());
  // A piece of a long line is covered when every word in it is already in the sorted resume.
  const keptWords = new Set(kept.flatMap(tokens));
  const pieceCovered = (piece: string) =>
    covered(piece) || tokens(piece).every((t) => keptWords.has(t));
  // A partly covered row ("Town, Region | +91 ... | a@b.com" with the email already kept) keeps only its uncovered pieces.
  const missing = lines.flatMap((line) => {
    if (covered(line)) return [];
    const all = pieces(line);
    const left = all.filter((piece) => !pieceCovered(piece));
    return (line.length > 200 || left.length < all.length ? left : [line])
      .map((piece) => withoutContact(piece, resume))
      .filter((piece) => piece && !pieceCovered(piece));
  });
  if (missing.length) {
    const existing = resume.other.find(
      (s) => normalizeImport(s.heading) === "other",
    );
    if (existing) existing.lines.push(...missing);
    else resume.other.push({ heading: "Other", lines: missing });
  }
  for (const section of resume.other) section.lines = joinAdjacent(section.lines);
  return {
    resume,
    dropped,
    coverage: {
      lines: lines.length,
      covered: lines.length - missing.length,
      placedInOther: missing.length,
    },
  };
}
