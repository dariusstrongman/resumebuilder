import { blankResume, createEntry, id, textToHtml } from "../model";
import { applyCareerStage, inferCareerStage } from "../journey-rules";
import type { ResumePatch } from "../store";
import { sectionDefaults } from "../vendor/schema/resume/default";
import type {
  EducationItem,
  ExperienceItem,
  SkillItem,
} from "../vendor/schema/resume/data";
import type { ParsedResume } from "./types";

/** Avoid splitting the hyphens inside ISO dates. Unreadable ranges remain a single start. */
export function splitImportDates(dates: string): [string, string] {
  const endpoint = "(?:[A-Za-z]+\\s+)?\\d{4}(?:-\\d{2})?";
  const match = dates.match(
    new RegExp(
      `^(${endpoint})\\s*(?:to|[-–—])\\s*(${endpoint}|Present|Current|Now)$`,
      "i",
    ),
  );
  if (match) return [match[1], match[2]];
  // A clearly spaced separator also supports custom dates and in-progress edits.
  const custom = dates.split(/\s+(?:to|[-–—])\s*/i);
  return custom.length === 2 ? [custom[0], custom[1]] : [dates, ""];
}
export function mapImportedResume(parsed: ParsedResume) {
  const data = blankResume();
  Object.assign(data.basics, {
    name: parsed.name,
    headline: parsed.headline,
    email: parsed.email,
    phone: parsed.phone,
    location: parsed.location,
  });
  data.basics.website.url = parsed.links[0] || "";
  data.basics.customFields = parsed.links
    .slice(1)
    .map((link) => ({ id: id(), icon: "", text: link, link }));
  data.summary.content = textToHtml(parsed.summary);
  data.sections.experience.items = parsed.experience.map((job) => ({
    ...(createEntry("experience") as ExperienceItem),
    position: job.title,
    company: job.company,
    location: job.location,
    period: job.dates,
    dates: { start: null, end: null, present: false, raw: job.dates },
    description: textToHtml(job.bullets.map((b) => "- " + b).join("\n")),
  }));
  data.sections.education.items = parsed.education.map((school) => ({
    ...(createEntry("education") as EducationItem),
    degree: school.degree,
    school: school.school,
    area: school.field,
    period: school.dates,
    dates: { start: null, end: null, present: false, raw: school.dates },
    description: textToHtml(school.details.join("\n")),
  }));
  if (parsed.skills.length)
    data.sections.skills.items = [
      { ...(createEntry("skills") as SkillItem), keywords: parsed.skills },
    ];
  data.customSections = parsed.other.map((section) => ({
    ...sectionDefaults(""),
    id: id(),
    type: "summary" as const,
    title: section.heading || "Other",
    items: [
      {
        ...createEntry("summary"),
        content: textToHtml(section.lines.join("\n")),
      },
    ],
  }));
  data.metadata.layout.pages[0].main.push(
    ...data.customSections.map((s) => s.id),
  );
  return data;
}

export function importedResumePatch(parsed: ParsedResume, sortedOnDevice: boolean): ResumePatch {
  const data = mapImportedResume(parsed);
  const experience = inferCareerStage(parsed);
  if (experience) applyCareerStage(data, experience);
  return {
    hasSavedChanges: true,
    name: parsed.name || "My resume",
    data,
    journey: {
      step: 0,
      experience,
      inferredExperience: Boolean(experience),
      jobIndex: 0,
      educationIndex: 0,
      bulletIndex: 0,
      source: "import",
      sortedOnDevice,
    },
  };
}
