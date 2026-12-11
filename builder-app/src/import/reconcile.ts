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
  if (!normalized) return true;
  if (values.some((v) => normalizeImport(v).includes(normalized))) return true;
  // Split headers, contact and date rows may live in several separate fields.
  const fragments = values
    .map(normalizeImport)
    .filter((v) => v && normalized.includes(v));
  const coveredTokens = new Set(fragments.flatMap(tokens));
  const required = tokens(normalized);
  return required.length > 0 && required.every((t) => coveredTokens.has(t));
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
  const kept = importStrings(resume);
  const lines = sourceText.split(/\r?\n/).filter((line) => line.trim());
  const missing = lines.filter((line) => !sourceLineCovered(line, kept));
  if (missing.length) {
    const existing = resume.other.find(
      (s) => normalizeImport(s.heading) === "other",
    );
    if (existing) existing.lines.push(...missing);
    else resume.other.push({ heading: "Other", lines: missing });
  }
  resume.other = resume.other.filter((s) => s.heading || s.lines.length);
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
