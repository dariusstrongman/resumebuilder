import type {
  EducationItem,
  ExperienceItem,
  ResumeData,
  SkillItem,
} from "./vendor/schema/resume/data";
import { blankResume, createEntry, htmlToText, textToHtml } from "./model";
import {
  resumeRoleTitle,
  resumeSkillEvidence,
  suggestedSkills,
} from "./writing-help";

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
      name: "Core skills",
      keywords: [
        "Scheduling",
        "Customer service",
        "Record keeping",
        "Microsoft Excel",
        "Google Workspace",
        "Written communication",
        "Team coordination",
        "Process documentation",
      ],
    } as SkillItem,
  ];
  return data;
}

const sample = buildSample();
export const sampleResume = () => structuredClone(sample);

/** Section replacement happens on a detached render copy, never on the user's resume. */
export function journeyPreview(data: ResumeData, toText = htmlToText) {
  const preview = structuredClone(data);
  const sampleSections: string[] = [];
  if (
    ![
      data.basics.name,
      data.basics.headline,
      data.basics.email,
      data.basics.phone,
      data.basics.location,
      data.basics.website.url,
      ...data.basics.customFields.map((f) => f.text),
    ].some((v) => v?.trim())
  ) {
    preview.basics = structuredClone(sample.basics);
    sampleSections.push("basics");
  }
  if (!data.summary.content.replace(/<[^>]+>/g, "").trim()) {
    preview.summary = structuredClone(sample.summary);
    sampleSections.push("summary");
  }
  for (const key of ["experience", "education"] as const) {
    const hasContent = data.sections[key].items.some((item) =>
      Object.entries(item).some(
        ([field, value]) =>
          !["id", "hidden", "level", "icon", "website", "dates"].includes(
            field,
          ) &&
          (typeof value === "string"
            ? value.replace(/<[^>]+>/g, "").trim()
            : Array.isArray(value)
              ? value.length
              : false),
      ),
    );
    if (!hasContent) {
      // Whole sections are swapped so sample details never appear inside a user's entry.
      Object.assign(
        preview.sections[key],
        structuredClone(sample.sections[key]),
      );
      sampleSections.push(key);
    }
  }
  const skills = data.sections.skills;
  const title = resumeRoleTitle(data);
  if (
    title &&
    !skills.hidden &&
    !skills.items.some((item) => item.keywords.some((skill) => skill.trim()))
  ) {
    const { commonForRole } = suggestedSkills(
      title,
      resumeSkillEvidence(data, toText),
    );
    if (commonForRole.length) {
      preview.sections.skills.items = [
        { ...sample.sections.skills.items[0], keywords: commonForRole },
      ];
      sampleSections.push("skills");
    }
  }
  return { data: preview, sampleSections };
}
