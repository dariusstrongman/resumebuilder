import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resumeToEditorText } from "../src/editor-text.mjs";
const require = createRequire(import.meta.url);
const { textToResume } = require("../../assets/editor/resume-core.js");
const fixture = {
  basics: {
    name: "Jordan Avery",
    email: "jordan@example.com",
    phone: "312-555-0100",
    location: "Chicago, IL",
    website: { url: "https://example.com" },
  },
  summary: { content: "<p>Operations specialist &amp; team coordinator.</p>" },
  sections: {
    experience: {
      items: [
        {
          position: "Coordinator",
          company: "Example Company",
          location: "Chicago, IL",
          period: "Jan 2022 - Present",
          description:
            "<ul><li><p>Tracked requests.</p></li><li><p>Prepared weekly reports.</p></li></ul>",
        },
        {
          position: "Associate",
          company: "Earlier Company",
          location: "Madison, WI",
          period: "2019 - 2021",
          description: "<p>Maintained records.</p>",
        },
      ],
    },
    education: {
      items: [
        {
          degree: "BA",
          school: "Example School",
          area: "Operations",
          period: "2015 - 2019",
          description: "<p>Coursework detail.</p>",
        },
      ],
    },
    skills: {
      items: [{ name: "Skills", keywords: ["Planning", "Reporting", "SQL"] }],
    },
  },
  customSections: [
    {
      id: "custom",
      title: "Community projects",
      type: "projects",
      items: [
        {
          name: "Community project",
          description: "<ul><li><p>Project detail &lt;kept&gt;.</p></li></ul>",
        },
      ],
    },
  ],
  metadata: {
    layout: {
      pages: [
        {
          main: ["summary", "experience", "education", "skills", "custom"],
          sidebar: [],
        },
      ],
    },
  },
};
const text = resumeToEditorText(fixture);
const result = textToResume(text);
assert.equal(result.name, fixture.basics.name);
assert.deepEqual(result.contact, [
  "jordan@example.com",
  "312-555-0100",
  "Chicago, IL",
  "https://example.com",
]);
assert.equal(result.summary, "Operations specialist & team coordinator.");
assert.equal(result.experience.length, 2);
for (let i = 0; i < 2; i++) {
  const job = fixture.sections.experience.items[i],
    parsed = result.experience[i];
  assert.equal(parsed.title, job.position);
  assert.equal(parsed.company, job.company);
  assert.equal(parsed.location, job.location);
  assert.equal(parsed.dates, job.period);
}
assert.deepEqual(
  result.experience.map((j) => j.bullets),
  [["Tracked requests.", "Prepared weekly reports."], ["Maintained records."]],
);
assert.equal(result.education[0].degree, "BA");
assert.equal(result.education[0].school, "Example School");
assert.equal(result.education[0].dates, "2015 - 2019");
// the dashboard editor keeps the lines under a school as its own lines, in order
assert.deepEqual(result.notes, ["Operations", "Coursework detail."]);
assert.deepEqual(result.competencies, ["Skills: Planning, Reporting, SQL"]);
assert.deepEqual(result.additional, [
  {
    heading: "COMMUNITY PROJECTS",
    bullets: ["Community project", "Project detail <kept>."],
  },
]);
const noJobs = structuredClone(fixture);
noJobs.sections.experience.items = [];
noJobs.metadata.layout.pages[0].main = [
  "summary",
  "education",
  "skills",
  "custom",
];
const noJobResult = textToResume(resumeToEditorText(noJobs));
assert.equal(noJobResult.experience.length, 0);
assert.deepEqual(noJobResult.education, result.education);
assert.deepEqual(noJobResult.competencies, result.competencies);
assert.deepEqual(noJobResult.additional, result.additional);
const grouped = structuredClone(fixture);
grouped.sections.experience.items = [
  {
    company: "Group Company",
    location: "Remote",
    roles: [
      {
        position: "Lead",
        period: "2023 - Present",
        description: "<p>Led planning.</p>",
      },
      {
        position: "Analyst",
        period: "2020 - 2023",
        description: "<p>Reviewed data.</p>",
      },
    ],
  },
];
assert.deepEqual(
  textToResume(resumeToEditorText(grouped)).experience.map((j) => [
    j.title,
    j.company,
    j.dates,
    ...j.bullets,
  ]),
  [
    ["Lead", "Group Company", "2023 - Present", "Led planning."],
    ["Analyst", "Group Company", "2020 - 2023", "Reviewed data."],
  ],
);
console.log(
  "PASS editor text: contact, ordered sections, every job/date/bullet, education, skills, custom section, grouped roles and no-job resume.",
);
const twice = structuredClone(fixture);
Object.assign(twice.sections.education.items[0], { degree: "B.A. Operations", area: "Operations" });
assert.deepEqual(textToResume(resumeToEditorText(twice)).notes, ["Coursework detail."]);
