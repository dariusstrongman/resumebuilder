import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";

const { blankResume, createEntry } = await import("../src/model.ts");
const { journeyPreview } = await import("../src/sample-resume.ts");
const { suggestedSkills } = await import("../src/writing-help.ts");

test("the grey skills match the role chips, using the headline before a job title", () => {
  const data = blankResume();
  data.basics.headline = "Accessibility Engineer";
  data.summary.content = "Built a suite for keyboard testing.";
  const job = createEntry("experience");
  job.position = "Office Assistant";
  data.sections.experience.items.push(job);
  const original = structuredClone(data);

  const preview = journeyPreview(data, (text) => text);
  const keywords = preview.data.sections.skills.items[0].keywords;
  assert(preview.sampleSections.includes("skills"));
  assert.deepEqual(
    keywords,
    suggestedSkills(data.basics.headline, [data.summary.content]).commonForRole,
  );
  assert(keywords.includes("Version control"));
  assert(!keywords.includes("Scheduling"));
  assert.deepEqual(data, original);

  data.basics.headline = "   ";
  const withJobTitle = journeyPreview(data, (text) => text);
  assert.deepEqual(
    withJobTitle.data.sections.skills.items[0].keywords,
    suggestedSkills(job.position, []).commonForRole,
  );
});

test("an untitled draft has no sample skills, even with the sample resume header", () => {
  const preview = journeyPreview(blankResume());
  assert(preview.sampleSections.includes("basics"));
  assert(!preview.sampleSections.includes("skills"));
  assert.deepEqual(preview.data.sections.skills.items, []);
});

test("user-entered skills replace all sample skills", () => {
  const data = blankResume();
  data.basics.headline = "Accessibility Engineer";
  data.sections.skills.items.push({
    ...createEntry("skills"),
    keywords: ["Playwright"],
  });

  const preview = journeyPreview(data);
  assert(!preview.sampleSections.includes("skills"));
  assert.deepEqual(
    preview.data.sections.skills.items,
    data.sections.skills.items,
  );
});
