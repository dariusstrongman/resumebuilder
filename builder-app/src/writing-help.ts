import type { ResumeData } from "./vendor/schema/resume/data";

export const bulletStarters = [
  "Handled ___ for ___",
  "Reduced ___ by ___",
  "Coordinated ___ with ___",
];

const skillGroups: [RegExp, string[]][] = [
  [
    /dispatch|logistic|transport/i,
    [
      "Scheduling",
      "Route planning",
      "Radio communication",
      "Record keeping",
      "Customer service",
      "Problem solving",
      "Data entry",
      "Team coordination",
    ],
  ],
  [
    /analyst|data|finance/i,
    [
      "Data analysis",
      "Spreadsheets",
      "Research",
      "Report writing",
      "Data validation",
      "Problem solving",
      "Presentation",
      "Attention to detail",
    ],
  ],
  [
    /clerk|admin|office|reception/i,
    [
      "Data entry",
      "Filing",
      "Scheduling",
      "Record keeping",
      "Customer service",
      "Spreadsheets",
      "Written communication",
      "Organization",
    ],
  ],
  [
    /engineer|developer|software/i,
    [
      "Programming",
      "Testing",
      "Debugging",
      "Code review",
      "Documentation",
      "Problem solving",
      "Version control",
      "Teamwork",
    ],
  ],
  [
    /sales|retail|service/i,
    [
      "Customer service",
      "Communication",
      "Product knowledge",
      "Problem solving",
      "Order processing",
      "Record keeping",
      "Teamwork",
      "Organization",
    ],
  ],
];
export const suggestedSkills = (title: string) =>
  skillGroups.find(([pattern]) => pattern.test(title))?.[1] ?? [
    "Communication",
    "Organization",
    "Teamwork",
    "Problem solving",
    "Time management",
    "Record keeping",
    "Customer service",
    "Attention to detail",
  ];

export const hasBlanks = (text: string) => /_{3,}/.test(text);

/** Keep unfinished starters editable in saved data, but omit them from every rendered/exported resume. */
export function omitUnfilledStarters(input: ResumeData): ResumeData {
  const data = structuredClone(input);
  const clean = (html: string) =>
    html
      .replace(/<li\b[^>]*>[\s\S]*?<\/li>/gi, (item) =>
        hasBlanks(item) ? "" : item,
      )
      .replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi, (item) =>
        hasBlanks(item) ? "" : item,
      )
      .split("\n")
      .filter((line) => !hasBlanks(line))
      .join("\n");
  for (const item of data.sections.experience.items) {
    item.description = clean(item.description);
    for (const role of item.roles) role.description = clean(role.description);
  }
  return data;
}
