import assert from "node:assert/strict";
import { test } from "node:test";
import {
  bulletStarters,
  hasBlanks,
  resumeSkillEvidence,
  suggestedSkills,
} from "../src/writing-help.ts";

test("Nadia's accessibility work does not establish code review or version control", () => {
  const groups = suggestedSkills("Accessibility Engineer", [
    "Accessibility engineer who builds test tooling and helps designers and developers make web forms usable with a keyboard.",
    "Built a Playwright accessibility suite covering 42 checkout flows and reduced manual regression testing from 6 hours to 90 minutes.",
    "Fixed keyboard focus order in 18 account screens.",
    "Helped design the internal accessibility review checklist.",
    "B.S. Computer Science",
  ]);
  assert.deepEqual(
    new Set(groups.fromResume),
    new Set(["Testing", "Accessibility", "Playwright"]),
  );
  assert(groups.commonForRole.includes("Code review"));
  assert(groups.commonForRole.includes("Version control"));
  assert(!groups.commonForRole.includes("Testing"));
});

test("Owen's filing experience leaves office suggestions unconfirmed", () => {
  const groups = suggestedSkills("Office Assistant", [
    "Answered front-desk calls and filed signed forms.",
    "High School Diploma",
  ]);
  assert.deepEqual(groups.fromResume, ["Filing"]);
  for (const skill of [
    "Data entry",
    "Scheduling",
    "Spreadsheets",
    "Written communication",
  ])
    assert(groups.commonForRole.includes(skill));
});

test("matches whole phrases across case and inflection, with no cross-field or placeholder matches", () => {
  assert.deepEqual(
    new Set(
      suggestedSkills("", [
        "I SCHEDULED shipments and helped with CODE-REVIEWS.",
        "Pythonic; Job SchedulingTool; JavaScript",
        "Worked on spreadsheets using ___",
        "data",
        "entry",
        "No experience with VERSION CONTROL.",
      ]).fromResume,
    ),
    new Set(["Scheduling", "Code review", "JavaScript"]),
  );
  assert.deepEqual(suggestedSkills("Data Analyst", []).fromResume, []);
});

test("reads editable text and imported free text without recycling selected chips or titles", () => {
  const data = {
    basics: { headline: "Customer service" },
    summary: { content: "Cash handling" },
    sections: {
      experience: {
        items: [
          {
            position: "Data entry",
            description: "Code reviews",
            roles: [{ description: "Scheduled shifts" }],
          },
        ],
      },
      education: {
        items: [
          {
            degree: "B.S.",
            area: "Digital marketing",
            description: "Market research",
          },
        ],
      },
      skills: { items: [{ keywords: ["Spreadsheets"] }] },
    },
    customSections: [{ type: "summary", items: [{ content: "Used SQL" }] }],
  };
  assert.deepEqual(
    new Set(
      suggestedSkills(
        data.basics.headline,
        resumeSkillEvidence(data, (text) => text),
      ).fromResume,
    ),
    new Set([
      "Scheduling",
      "Research",
      "Code review",
      "Cash handling",
      "Digital marketing",
      "Market research",
      "SQL",
    ]),
  );
});

test("each starter requires the writer's details", () => {
  assert.equal(bulletStarters.length, 3);
  assert(
    bulletStarters.every(
      (starter) => hasBlanks(starter) && !/\d/.test(starter),
    ),
  );
});
