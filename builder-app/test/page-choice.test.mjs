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

test("page notes report measured overflow when it is available", () => {
  assert.equal(
    pageChoiceNote(1, 2, 1.2),
    "Even at the tightest spacing this is about 1 line too long for 1 page. Cut that line or pick 2 pages.",
  );
  assert.equal(
    pageChoiceNote(2, 3, 4.6),
    "Even at the tightest spacing this is about 5 lines too long for 2 pages. Cut a few lines.",
  );
  assert.equal(
    pageChoiceNote(2, 3, null),
    "This runs onto 3 pages. Cut a few lines to fit 2 pages.",
  );
  assert.equal(pageChoiceNote(2, 2, 3), "");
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
