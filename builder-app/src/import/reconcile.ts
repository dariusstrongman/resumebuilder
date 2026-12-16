import {
  parsePeriod,
  type PeriodEndpoint,
} from "../vendor/schema/resume/period";
import { getHeadingKind, joinWrappedText, startsContinuation } from "./fallback-parser";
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
export function sourceLineCovered(line: string, values: string[]) {
  const normalized = normalizeImport(line);
  if (!normalized || getHeadingKind(line)) return true;
  if (values.some((v) => normalizeImport(v).includes(normalized))) return true;
  // Split headers, contact and date rows may live in several separate fields.
  const fragments = values
    .map(normalizeImport)
    .filter((v) => v && normalized.includes(v));
  const coveredTokens = new Set(fragments.flatMap(tokens));
  const required = tokens(normalized);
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
  const parts = match[2].split(/[,;|•●▪◦‣·]/);
  const items = (parts.length > 1 ? parts : match[2].split(/\t+| {2,}/))
    .map(normalizeImport)
    .filter(Boolean);
  return items.length > 0 && items.every((item) => have.has(item));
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
  const kept = importStrings(resume);
  const lines = sourceText.split(/\r?\n/).filter((line) => line.trim());
  const missing = lines.filter(
    (line) =>
      !sourceLineCovered(line, kept) && !skillsLabelLineCovered(line, resume.skills),
  );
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
