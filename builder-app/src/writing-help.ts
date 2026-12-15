import type { ResumeData } from "./vendor/schema/resume/data";

export const bulletStarters = [
  "Handled ___ for ___",
  "Worked on ___ using ___",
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
const generalSkills = [
  "Communication",
  "Organization",
  "Teamwork",
  "Problem solving",
  "Time management",
  "Record keeping",
  "Customer service",
  "Attention to detail",
];

// Recognize common forms of activities without stemming product names or acronyms.
const wordForms: Record<string, string> = {
  analysis: "analysis|analyze|analyzed|analyzing|analyses",
  communication: "communication|communicate|communicated|communicating",
  coordination: "coordination|coordinate|coordinated|coordinating",
  control: "control|controls|controlled|controlling",
  debugging: "debugging|debug|debugged|debugs",
  filing: "filing|file|files|filed",
  keeping: "keeping|keep|keeps|kept",
  planning: "planning|plan|plans|planned",
  presentation: "presentation|presentations|presented|presenting",
  processing: "processing|process|processes|processed",
  programming: "programming|programmed",
  record: "record|records",
  review: "review|reviews|reviewed|reviewing",
  scheduling: "scheduling|schedule|schedules|scheduled",
  spreadsheets: "spreadsheet|spreadsheets",
  testing: "testing|test|tests|tested",
  training: "training|trained",
  validation: "validation|validate|validated|validating",
  writing: "writing|write|writes|wrote|written",
};

const skillMatchers = [
  ...new Set([
    ...skillGroups.flatMap(([, skills]) => skills),
    ...generalSkills,
    "Cash handling",
    "Inventory management",
    "POS systems",
    "Staff training",
    "Primary care",
    "Triage",
    "Wound care",
    "Patient education",
    "Digital marketing",
    "Market research",
    "Social media",
    "Copywriting",
    "Microsoft Word",
    "Excel",
    "Google Sheets",
    "PowerPoint",
    "Google Analytics",
    "Salesforce",
    "QuickBooks",
    "Canva",
    "Photoshop",
    "Accessibility",
    "Keyboard testing",
    "Playwright",
    "TypeScript",
    "JavaScript",
    "Python",
    "Java",
    "SQL",
    "React",
    "AWS",
    "Docker",
    "Git",
  ]),
].map((skill) => {
  const phrase = skill
    .toLowerCase()
    .split(" ")
    .map((word) => `(?:${wordForms[word] ?? word})`)
    .join("(?:[ \\t]+|[ \\t]*[-‐‑–][ \\t]*)");
  return [
    skill,
    new RegExp(`(?<![\\p{L}\\p{N}_])${phrase}(?![\\p{L}\\p{N}_])`, "iu"),
  ] as const;
});

export function resumeRoleTitle(data: ResumeData): string {
  return (
    data.basics.headline.trim() ||
    data.sections.experience.items
      .find((item) => item.position.trim())
      ?.position.trim() ||
    ""
  );
}

export function resumeSkillEvidence(
  data: ResumeData,
  toText: (html: string) => string,
) {
  return [
    toText(data.summary.content),
    ...data.sections.experience.items.flatMap((item) => [
      toText(item.description),
      ...item.roles.map((role) => toText(role.description)),
    ]),
    ...data.sections.education.items.flatMap((item) => [
      item.degree,
      item.area,
      toText(item.description),
    ]),
    // Import keeps unmatched lines in editable custom text sections.
    ...data.customSections.flatMap((section) =>
      section.type === "summary"
        ? section.items.map((item) => toText(item.content))
        : [],
    ),
  ];
}

export function suggestedSkills(title: string, evidence: readonly string[]) {
  const clauses = evidence
    .flatMap((text) => text.split(/\r?\n/))
    .filter((line) => !hasBlanks(line))
    .flatMap((line) => line.split(/[.!?;](?:\s|$)/))
    .filter(
      (clause) =>
        !/\b(?:no|not|never|without|lack(?:s|ed|ing)?)\b/i.test(clause),
    );
  const fromResume = skillMatchers
    .filter(([, pattern]) => clauses.some((clause) => pattern.test(clause)))
    .map(([skill]) => skill);
  const roleSkills =
    skillGroups.find(([pattern]) => pattern.test(title))?.[1] ?? generalSkills;
  return {
    fromResume,
    commonForRole: roleSkills.filter((skill) => !fromResume.includes(skill)),
  };
}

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
