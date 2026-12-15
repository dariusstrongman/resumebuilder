import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { pageChoiceNote } from "../src/page-choice.ts";
const { blankResume } = await import("../src/model.ts");
const { parseResumeData } = await import("../src/vendor/schema/resume/data.ts");
const { enforceResumeStyle } = await import("../src/vendor/schema/resume/policy.ts");

test("page notes use the actual export length", () => {
  assert.equal(pageChoiceNote(1, 1), "");
  assert.equal(pageChoiceNote(2, 2), "");
  assert.equal(pageChoiceNote(2, 1), "You don't have enough for two pages yet");
  assert.equal(pageChoiceNote(1, 2), "This runs onto 2 pages. Cut a few lines or pick 2 pages.");
  assert.equal(pageChoiceNote(2, 3), "This runs onto 3 pages. Cut a few lines to fit 2 pages.");
});

test("page choice survives the resume parser and style checks on save and load", () => {
  const validate = (data) => enforceResumeStyle(parseResumeData(data));
  const data = blankResume();
  assert.equal(validate(data).pageChoice, undefined);
  for (const pageChoice of [1, 2]) {
    const saved = validate({ ...data, pageChoice });
    const loaded = validate(JSON.parse(JSON.stringify(saved)));
    assert.equal(loaded.pageChoice, pageChoice);
  }
});
