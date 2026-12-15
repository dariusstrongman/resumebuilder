import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";

const { blankResume, createEntry, textToHtml } = await import("../src/model.ts");
const { journeyPreview, sampleResume } = await import("../src/sample-resume.ts");

test("F7 shows the full sample for an empty draft and keeps its selected look", () => {
  const data = blankResume();
  data.metadata.template = "executive";
  data.basics.name = "  ";
  data.summary.content = "<p>&nbsp;</p><ul><li><p></p></li></ul>";
  data.sections.experience.items.push(createEntry("experience"));
  data.sections.education.items.push(createEntry("education"));
  data.sections.skills.items.push(createEntry("skills"));
  const original = structuredClone(data);

  const preview = journeyPreview(data);
  const sample = sampleResume();
  assert.deepEqual(preview.sampleSections, ["basics", "summary", "experience", "education", "skills"]);
  assert.deepEqual(preview.data.basics, sample.basics);
  assert.equal(preview.data.summary.content, sample.summary.content);
  assert.deepEqual(preview.data.sections.experience.items, sample.sections.experience.items);
  assert.deepEqual(preview.data.sections.education.items, sample.sections.education.items);
  assert.deepEqual(preview.data.sections.skills.items, sample.sections.skills.items);
  assert.deepEqual(preview.data.metadata, original.metadata);
  assert.deepEqual(data, original);
});

function assertNoSamples(makePreview) {
  const edits = {
    name: (d) => { d.basics.name = "Nadia Park"; },
    headline: (d) => { d.basics.headline = "Engineer"; },
    email: (d) => { d.basics.email = "nadia@example.test"; },
    phone: (d) => { d.basics.phone = "312-555-0123"; },
    location: (d) => { d.basics.location = "Chicago, IL"; },
    website: (d) => { d.basics.website.url = "https://nadia.example.test"; },
    link: (d) => d.basics.customFields.push({ id: "link", icon: "", text: "", link: "https://nadia.example.test" }),
    job: (d) => d.sections.experience.items.push({ ...createEntry("experience"), company: "Prairie Park" }),
    jobRole: (d) => d.sections.experience.items.push({ ...createEntry("experience"), roles: [{ position: "Assistant" }] }),
    jobDate: (d) => d.sections.experience.items.push({ ...createEntry("experience"), period: "2021" }),
    education: (d) => d.sections.education.items.push({ ...createEntry("education"), school: "City College" }),
    skill: (d) => d.sections.skills.items.push({ ...createEntry("skills"), keywords: ["Playwright"] }),
    summary: (d) => { d.summary.content = textToHtml("Builds accessible websites."); },
    certification: (d) => d.sections.certifications.items.push({ ...createEntry("certifications"), title: "First Aid" }),
  };
  for (const [field, edit] of Object.entries(edits)) {
    const data = blankResume();
    edit(data);
    const original = structuredClone(data);
    const preview = makePreview(data);
    assert.deepEqual(preview.sampleSections, [], `${field} must turn off every sample section`);
    assert.deepEqual(preview.data, original, `${field} must show only draft content`);
    assert.deepEqual(data, original, `${field} must leave the draft untouched`);
  }
}

test("F7 any real field removes all sample content", () => {
  assertNoSamples(journeyPreview);
});

test("F7 rejects a planted sample section and unmarked sample text", () => {
  assert.throws(
    () => assertNoSamples((data) => ({ data, sampleSections: ["education"] })),
    /turn off every sample section/,
  );
  assert.throws(
    () => assertNoSamples((data) => ({
      data: { ...data, summary: sampleResume().summary },
      sampleSections: [],
    })),
    /show only draft content/,
  );
});
