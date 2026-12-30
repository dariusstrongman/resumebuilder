import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidJourneyDate, splitJourneyDateRange } from "../src/edit-dates.ts";
const { contactRequirements, journeyStepNumber, journeyStepOrder, JOURNEY_STEPS } = await import("../src/journey-rules.ts");

function assertStepOrder(order) {
  for (const [jobs, expected] of [
    [0, [0, 1, 2, 3, 5, 6, 7, 8]],
    [2, [0, 1, 2, 3, 4, 5, 6, 7, 8]],
  ]) {
    const steps = order(jobs);
    assert.deepEqual(steps, expected, `wrong visible step order with ${jobs} jobs`);
    assert.equal(steps[steps.indexOf(3) + 1], jobs ? 4 : 5);
    assert.equal(steps[steps.indexOf(5) - 1], jobs ? 4 : 3);
  }
}

function assertContactGuard(requirements) {
  for (const [name, email, phone, hasName, hasContact] of [
    ["", "", "", false, false],
    ["Nadia", " ", " ", true, false],
    [" ", "nadia@example.test", "", false, true],
    ["", "", "312-555-0123", false, true],
    ["Nadia", " nadia@example.test ", "", true, true],
    ["Nadia", "", " 312-555-0123 ", true, true],
    ["Nadia", "nadia@example.test", "312-555-0123", true, true],
  ]) {
    assert.deepEqual(requirements({ name, email, phone }), { hasName, hasContact });
  }
}

function assertValidDates(validate) {
  for (const date of [
    "", "  ", "2021", "Jan 2022", "January 2022", "mAr 2021", " 03/2021 ",
    "2021-2022", "2021 - 2022", "Jan 2021 to March 2023", "03/2021-12/2023",
    "2021 - Present", "Jan 2021 to Current",
  ]) {
    assert.equal(validate(date), true, `should accept ${JSON.stringify(date)}`);
  }
  for (const date of ["Present", "Current", " current "]) {
    assert.equal(validate(date), false, `should reject ${date} outside an end date`);
    assert.equal(validate(date, true), true, `should accept ${date} for an end date`);
  }
  for (const date of [
    "last spring", "Mar. 2021", "March 1, 2021", "JAN2021", "13/2021", "00/2021",
    "3/2021", "2021/03", "2021-03", "Jan 21", "Jan 20210", "2021 -", "- 2021",
    "2021 to 2022 to 2023", "Present - 2022", "2021 - Now", "2021/2022", "Now",
    "2021 – 2022", "2021 — 2022",
  ]) {
    assert.equal(validate(date), false, `should reject ${date}`);
    assert.equal(validate(date, true), false, `should reject ${date} for an end date`);
  }
}

test("F5 uses eight steps without jobs and nine steps with two jobs", () => {
  assertStepOrder(journeyStepOrder);
});

test("F5 rejects the planted nine-step order without jobs", () => {
  assert.throws(() => assertStepOrder(() => journeyStepOrder(2)), /with 0 jobs/);
});

test("the counter ends at the same total with and without work history, and never goes back", () => {
  for (const jobs of [0, 2]) {
    const shown = journeyStepOrder(jobs).map(journeyStepNumber);
    assert.equal(shown[0], 1);
    assert.equal(shown.at(-1), JOURNEY_STEPS);
    assert(shown.every((n, i) => i === 0 || (n >= shown[i - 1] && n <= shown[i - 1] + 1)));
  }
});

test("F6 requires a name and either email or phone", () => {
  assertContactGuard(contactRequirements);
});

test("F6 rejects a planted contact guard that only checks the name", () => {
  assert.throws(() => assertContactGuard(({ name }) => ({
    hasName: Boolean(name.trim()),
    hasContact: Boolean(name.trim()),
  })), assert.AssertionError);
});

test("F8 accepts only the supported date formats and optional empty fields", () => {
  assertValidDates(isValidJourneyDate);
  assert.deepEqual(splitJourneyDateRange("03/2021-12/2023"), ["03/2021", "12/2023"]);
  assert.deepEqual(splitJourneyDateRange("January 2021 to Current"), ["January 2021", "Current"]);
  assert.deepEqual(splitJourneyDateRange("03/2021 – 12/2023"), ["03/2021", "12/2023"]);
  assert.equal(splitJourneyDateRange("2021-03"), undefined);
});

test("F8 rejects a planted validator that allows unsupported date text", () => {
  assert.throws(() => assertValidDates((date, allowPresent) =>
    date === "last spring" || isValidJourneyDate(date, allowPresent),
  ), /should reject last spring/);
});
