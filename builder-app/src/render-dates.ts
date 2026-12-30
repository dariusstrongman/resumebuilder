import { omitUnfilledStarters } from "./writing-help";
import {
  formatResumeDates,
  type ResumeDates,
} from "./vendor/schema/resume/dates";
import type { ResumeData } from "./vendor/schema/resume/data";
import {
  readPeriod,
  readSingleDate,
  type PeriodEndpoint,
} from "./vendor/schema/resume/period";
export function normalizedDate(text: string, dash = " – "): string {
  const reading = readPeriod(text);
  const format = (p: PeriodEndpoint) =>
    p.month
      ? new Intl.DateTimeFormat("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(Date.UTC(p.year, p.month - 1, 1))
      : String(p.year);
  if (reading)
    return [
      reading.start && format(reading.start.endpoint),
      reading.ongoing ? "Present" : reading.end && format(reading.end.endpoint),
    ]
      .filter(Boolean)
      .join(dash);
  const single = readSingleDate(text);
  return single ? format(single.endpoint) : text.replace(/\s+[-–—]\s+/g, dash);
}
export function normalizeRenderDates(input: ResumeData): ResumeData {
  const data = omitUnfilledStarters(input);
  const dash = data.metadata.template === "atshack" ? " - " : " – ";
  for (const section of [
    ...Object.values(data.sections),
    ...data.customSections,
  ])
    for (const item of section.items) {
      const entry = item as unknown as Record<string, unknown>;
      for (const key of ["period", "date"])
        if (typeof entry[key] === "string") {
          const text =
            entry[key] ||
            (entry.dates
              ? formatResumeDates(entry.dates as ResumeDates, {
                  locale: "en-US",
                  format: "short",
                })
              : "");
          entry[key] = normalizedDate(text, dash);
          entry.dates = undefined;
        }
    }
  return data;
}
