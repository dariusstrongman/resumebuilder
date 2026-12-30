import type { ParsedResume } from "./import/types";
import type { ResumeData } from "./vendor/schema/resume/data";
import { parsePeriod } from "./vendor/schema/resume/period";

export const REVIEW_HEADING = "Review your resume";

export const careerStages = [
  "Student",
  "Starting my career",
  "Some experience",
  "Experienced professional",
  "Changing careers",
] as const;
type CareerStage = (typeof careerStages)[number];

export function inferCareerStage(
  resume: ParsedResume,
  now = new Date(),
): CareerStage | "" {
  const year = now.getUTCFullYear();
  if (!resume.experience.length &&
      resume.education.some(({ dates }) => {
        const period = parsePeriod(dates.replace(/\bExpected\s+/i, ""));
        const end = period?.end ?? period?.start;
        return period?.ongoing || (end !== undefined && end.year >= year);
      })) return "Student";

  const ranges = resume.experience
    .flatMap(({ dates }) => {
      const period = parsePeriod(dates);
      if (!period?.start || (!period.end && !period.ongoing)) return [];
      const start = period.start.year * 12 + (period.start.month ?? 1) - 1;
      // Count a named end month. Year-only ranges use the difference between years.
      const endMonth = period.ongoing ? now.getUTCMonth() + 1 : period.end?.month;
      const end = (period.end?.year ?? year) * 12 + (endMonth ?? 0);
      if (end < start || (end === start && endMonth)) return [];
      return [{ start, end }];
    })
    .sort((a, b) => a.start - b.start);
  if (!ranges.length) return "";

  let months = 0;
  let coveredUntil = ranges[0].start;
  for (const { start, end } of ranges) {
    months += Math.max(0, end - Math.max(start, coveredUntil));
    coveredUntil = Math.max(coveredUntil, end);
  }
  if (months < 24) return "Starting my career";
  if (months < 60) return "Some experience";
  return "Experienced professional";
}

export function applyCareerStage(data: ResumeData, stage: CareerStage) {
  const page = data.metadata.layout.pages[0];
  const order = page.main.filter((key) => key !== "education" && key !== "experience");
  const educationFirst = stage === "Student" || stage === "Starting my career";
  order.splice(
    order.indexOf("summary") + 1,
    0,
    ...(educationFirst ? ["education", "experience"] : ["experience", "education"]),
  );
  page.main = order;
}

/** What the counter shows: adding jobs (3) and writing about them (4) are one step, so it is always "of 8". */
export const JOURNEY_STEPS = 8;
export const journeyStepNumber = (step: number) => (step <= 3 ? step + 1 : step);

export function journeyStepOrder(jobCount: number): number[] {
  const steps = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return jobCount > 0 ? steps : steps.filter((step) => step !== 4);
}

export function contactRequirements({
  name,
  email,
  phone,
}: {
  name: string;
  email: string;
  phone: string;
}) {
  return {
    hasName: Boolean(name.trim()),
    hasContact: Boolean(email.trim() || phone.trim()),
  };
}
