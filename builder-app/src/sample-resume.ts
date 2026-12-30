import type {
  EducationItem,
  ExperienceItem,
  ResumeData,
  SkillItem,
} from "./vendor/schema/resume/data";
import {
  blankResume,
  createEntry,
  hasResumeItemContent,
  hasRichTextContent,
  textToHtml,
} from "./model";

/** Synthetic, display-only content. Never pass this object to a store or download. */
function buildSample(): ResumeData {
  const data = blankResume();
  data.basics.name = "Alex Morgan";
  data.basics.headline = "Operations Coordinator";
  data.basics.email = "alex.morgan@example.test";
  data.basics.phone = "312-555-0148";
  data.basics.location = "Chicago, IL";
  data.basics.website = {
    url: "https://alex.example.test",
    label: "alex.example.test",
  };
  data.summary.content = textToHtml(
    "Operations coordinator with six years of experience supporting busy service teams. Keeps schedules, records, and customer requests organized with clear communication and careful follow-through. Enjoys making everyday processes easier for colleagues and customers.",
  );
  const jobs = [
    {
      position: "Operations Coordinator",
      company: "Lakeview Service Group",
      location: "Chicago, IL",
      period: "Jan 2023 - Present",
      bullets: [
        "Coordinate weekly schedules for a 12-person service team, balancing customer needs and staff availability.",
        "Maintain the shared request tracker and follow up with colleagues to keep open tasks moving toward completion.",
        "Prepare weekly activity reports and check records for accuracy before sharing updates with the team manager.",
      ],
    },
    {
      position: "Administrative Assistant",
      company: "Prairie Community Services",
      location: "Chicago, IL",
      period: "Jun 2020 - Dec 2022",
      bullets: [
        "Managed appointment calendars, meeting notes, and routine correspondence for a small community office.",
        "Organized digital records and introduced a consistent filing system that made common documents easier to find.",
        "Answered customer questions by phone and email, recording requests and directing complex issues to the right colleague.",
      ],
    },
  ];
  data.sections.experience.items = jobs.map(
    ({ bullets, ...fields }) =>
      ({
        ...createEntry("experience"),
        ...fields,
        dates: undefined,
        description: textToHtml(bullets.map((b) => `- ${b}`).join("\n")),
      }) as ExperienceItem,
  );
  data.sections.education.items = [
    {
      ...createEntry("education"),
      degree: "Bachelor of Arts",
      area: "Business Administration",
      school: "Great Lakes College",
      location: "Chicago, IL",
      period: "2016 - 2020",
      dates: undefined,
    } as EducationItem,
  ];
  data.sections.skills.items = [
    {
      ...createEntry("skills"),
      name: "Operations",
      keywords: [
        "Scheduling",
        "Team coordination",
        "Record keeping",
        "Process documentation",
        "Customer service",
      ],
    } as SkillItem,
    {
      ...createEntry("skills"),
      name: "Tools",
      keywords: ["Microsoft Excel", "Google Workspace"],
    } as SkillItem,
  ];
  return data;
}

const sample = buildSample();
export const sampleResume = () => structuredClone(sample);

/** A blank draft shows a sample. Any authored content switches the whole preview to the draft. */
export function journeyPreview(data: ResumeData) {
  if (
    hasResumeItemContent(data.basics) ||
    data.picture.url.trim() ||
    data.summary.title.trim() ||
    hasRichTextContent(data.summary.content) ||
    [...Object.values(data.sections), ...data.customSections].some(
      (section) =>
        section.title.trim() || section.items.some(hasResumeItemContent),
    )
  ) {
    return { data, sampleSections: [] };
  }

  const preview = structuredClone(data);
  const sections = ["experience", "education", "skills"] as const;
  preview.basics = structuredClone(sample.basics);
  preview.summary.content = sample.summary.content;
  for (const key of sections) {
    Object.assign(preview.sections[key], {
      items: structuredClone(sample.sections[key].items),
    });
  }
  return { data: preview, sampleSections: ["basics", "summary", ...sections] };
}
