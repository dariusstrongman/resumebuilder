import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const src = join(root, "src");
const read = (name) => readFileSync(join(src, name), "utf8");
const journey = read("journey.tsx");
const journeyRules = read("journey-rules.ts");
const preview = read("journey-preview.tsx");
const sourceFiles = readdirSync(src, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => readFileSync(join(entry.parentPath, entry.name), "utf8"));

function checkNavigation(source) {
  const nav = source.match(/<div className="journey-navigation">([\s\S]*?)<\/form>/)?.[1] ?? "";
  const withoutReview = nav.replace(/<div className="review-actions">[\s\S]*?<\/div>\s*\)\s*:\s*\(/, "");
  const buttons = [...withoutReview.matchAll(/<button\b([\s\S]*?)<\/button>/g)].map((match) => match[1]);
  assert.equal(buttons.length, 3, "F5 navigation needs Back, Skip and one forward button");
  assert.equal([...source.matchAll(/type="submit"/g)].length, 1, "F5 the form needs only one forward button");
  const forward = buttons.filter((button) => !/className="(?:nav-back|quiet)"/.test(button));
  assert.equal(forward.length, 1, "F5 needs one main forward button");
  assert.match(forward[0], /type="submit"\s+className="primary"[^>]*>\s*\{nextJob\s*\?\s*"Next job"\s*:\s*"Next"\}\s*$/, "F5 forward labels must be Next or Next job");
  assert.match(source, /const nextJob = journey\.step === 4 && journey\.bulletIndex < jobs\.length - 1;/, "F5 Next job is limited to the bullets step with more jobs");
  assert.match(source, /const stepOrder = journeyStepOrder\(jobs\.length\);\s*const position = stepOrder\.indexOf\(journey\.step\);\s*const nextStep = stepOrder\[position \+ 1\];\s*const previousStep = stepOrder\[position - 1\];/, "F5 must use the visible step order for Next and Back");
  assert.match(nav, /void move\(previousStep\)/, "F5 Back must use the previous visible step");
  assert.match(source, /onSubmit=\{[\s\S]*?void move\(nextStep\)/, "F5 Next must use the next visible step");
  assert.match(source, /Step \{visibleStep\} of \{stepTotal\}/, "F5 must count visible steps");
  assert.match(source, /const visibleStep = journeyStepNumber\(journey\.step\);\s*const stepTotal = JOURNEY_STEPS;/, "B-013 the step total must be the same with and without work history");
  assert.match(source, /\{jobs\.length \? "Add another job" : "Add a job"\}/, "the first job is not 'another' job");
  assert.match(source, /text: "No work history yet",\s*step: 3,\s*complete: false,\s*optional: true/, "skipped work history must show on the review step");
  assert.match(source, /const canSkip =[^;]+&&\s*!stepHasData;/, "F5 must hide Skip when the step has data");
  assert.equal(buttons.filter((button) => /Skip this step/.test(button)).length, 1, "F5 needs one Skip button");
  assert.match(nav, /\{canSkip && \(\s*<button\b[\s\S]*?Skip this step\s*<\/button>/, "F5 must guard the Skip button");
}

function checkContact(source) {
  assert.match(source, /const \{ hasName, hasContact \} = contactRequirements\(data\.basics\);\s*const readyToDownload = hasName && hasContact;\s*const contactBlocked = journey\.step === 2 && !readyToDownload;/, "F6 must require name and contact on the contact step");
  assert.match(source, /const nextBlocked\s*=[^;]+\bcontactBlocked\b/, "F6 must use the contact guard on Next");
  assert.match(source, /<button\s+type="submit"[^>]*disabled=\{nextBlocked\}/, "F6 must disable Next while contact is incomplete");
  assert.match(source, /onSubmit=\{\(e\) => \{\s*e\.preventDefault\(\);\s*if \(nextBlocked \|\| nextStep === undefined\) return;/, "F6 must block Enter when Next is disabled");
  assert.match(source, /const canSkip =[^;]+\bjourney\.step !== 2\b/, "F6 must omit Skip on the contact step");
  assert.match(source, /label="Full name"\s+error=\{hasName \? undefined : "[^"]+"\}/, "F6 must explain a missing name");
  assert.match(source, /label="Email"\s+errorId=\{contactErrorId\}\s+error=\{hasContact \? undefined : "[^"]+"\}/, "F6 must explain missing contact details");
}

function checkDates(source) {
  const fields = [...source.matchAll(/<DateField\b[\s\S]*?\/>/g)].map((match) => match[0]);
  for (const [label, value] of [["Start date", "jobStart"], ["End date", "jobEnd"], ["Education dates", "school.period"]]) {
    assert(fields.some((field) => field.includes(`label="${label}"`) && field.includes(`value={${value}}`)), `F8 ${label} must use DateField`);
  }
  const presentFields = fields.filter((field) => /\ballowPresent\b/.test(field));
  assert(presentFields.length === 1 && presentFields[0].includes('label="End date"'), "F8 standalone Present is reserved for an end date");
  assert.match(source, /function DateField\([\s\S]*?const valid = isValidJourneyDate\(value, allowPresent\);[\s\S]*?error=\{valid \? undefined : "[^"]+"\}/, "F8 DateField must validate and explain invalid dates");
  assert.match(source, /error && \{ "aria-invalid": true, "aria-describedby": id \}/, "F8 invalid dates must be accessible");
  assert.match(source, /!isValidJourneyDate\(start\) \|\| !isValidJourneyDate\(end, true\)/, "F8 job date validation must check both dates");
  assert.match(source, /journey\.step === 3 && jobs\.some\(jobDatesInvalid\)/, "F8 any invalid job date must block the work step");
  assert.match(source, /journey\.step === 5 &&\s*education\.some\(\(item\) => !isValidJourneyDate\(item\.period\)\)/, "F8 any invalid education date must block the education step");
  assert.match(source, /const nextBlocked\s*=[^;]+\bworkDatesBlocked\b[^;]+\beducationDatesBlocked\b/, "F8 invalid dates must block Next");
  assert.doesNotMatch(source, /<Field\b\s+label="[^"]*\bdates?\b[^"]*"/i, "F8 date fields must use DateField");
  for (const [input] of source.matchAll(/<input\b[\s\S]*?\/>/g)) {
    assert.doesNotMatch(input, /type="(?:date|datetime-local|month|week)"|(?:name|aria-label)="[^"]*date[^"]*"|value=\{[^}]*(?:\bperiod\b|\bjobStart\b|\bjobEnd\b)/i, "F8 a date input bypasses DateField");
  }
}

function checkReview(source, rules, files) {
  assert.match(rules, /export const REVIEW_HEADING = "Review your resume";/, "F9 needs the shared Review title");
  assert.match(source, /const headings = \[[^\]]*,\s*REVIEW_HEADING,?\s*\];/, "F9 the Review heading must use the shared title");
  assert.match(source, /<h1\b[^>]*>\s*\{headings\[journey\.step\]\}\s*<\/h1>/, "F9 every path must use the same heading array");
  assert(!files.some((file) => /Your resume is ready to review/i.test(file)), "F9 found the retired Review title in src");
}

function checkAnalytics(source) {
  assert.match(source, /const trackedStep = useRef<number>\(undefined\);/, "F10 analytics must remember the previously shown step in a ref");
  assert.equal([...source.matchAll(/\.track\("builder_step"/g)].length, 1, "F10 needs one builder_step call");
  assert.match(source, /useEffect\(\(\) => \{\s*if \(trackedStep\.current === journey\.step\) return;\s*trackedStep\.current = journey\.step;\s*window\.ATSAnalytics\?\.track\("builder_step", \{\s*step: visibleStep,\s*step_name: stepNames\[journey\.step\],\s*source: journey\.source \?\? "scratch",?\s*\}\);\s*\}, \[journey\.step, journey\.source, visibleStep\]\);/, "F10 track the visible step once per visit, with its slug and source");
}

function checkPreviewRefresh(source) {
  assert.match(source, /const previewKey = preview\.sampleSections\.length \? "sample" : "draft";/, "F7 must discard the previous sample PDF when real data arrives");
  for (const [view] of source.matchAll(/<Preview\s[\s\S]*?\/>/g)) {
    assert.match(view, /key=\{previewKey\}/, "F7 all PDF previews must reset when sample mode changes");
  }
}

const checks = [
  ["F5 Next labels, Skip, and visible step navigation", () => checkNavigation(journey)],
  ["F6 name and contact guard for Next and Enter", () => checkContact(journey)],
  ["F7 new PDF preview when sample mode changes", () => checkPreviewRefresh(preview)],
  ["F8 shared date fields and Next guard", () => checkDates(journey)],
  ["F9 shared Review title on every path", () => checkReview(journey, journeyRules, sourceFiles)],
  ["F10 one analytics event per shown step", () => checkAnalytics(journey)],
];
for (const [label, check] of checks) {
  check();
  console.log(`PASS ${label}`);
}

if (process.argv.includes("--selftest")) {
  const plants = [
    ["F5 old forward label", () => checkNavigation(journey.replace(': "Next"}', ': "No jobs yet"}'))],
    ["F5 extra forward button", () => checkNavigation(journey.replace('<div className="journey-navigation">', '<div className="journey-navigation"><button type="button" className="quiet">Continue</button>'))],
    ["F5 Skip with data", () => checkNavigation(journey.replace(/(const canSkip =[^;]+) && !stepHasData;/, "$1;"))],
    ["F6 removed contact guard", () => checkContact(journey.replace("hasName && hasContact;", "hasName;"))],
    ["F6 unguarded Enter", () => checkContact(journey.replace("nextBlocked || nextStep", "nextStep"))],
    ["F7 stale sample PDF", () => checkPreviewRefresh(preview.replace("key={previewKey}", ""))],
    ["F8 unvalidated date field", () => checkDates(journey.replace(/<DateField\s+label="Education dates"/, '<input aria-label="Education dates"'))],
    ["F8 new date input bypassing DateField", () => checkDates(journey + '\n<input type="month" />')],
    ["F8 removed shared validation", () => checkDates(journey.replace("const valid = isValidJourneyDate(value, allowPresent);", "const valid = true;"))],
    ["F9 hard-coded heading", () => checkReview(journey.replace(/("Write your summary",\s*)REVIEW_HEADING,/, '$1"Review your resume",'), journeyRules, sourceFiles)],
    ["F9 wrong shared heading", () => checkReview(journey, journeyRules.replace("Review your resume", "Check your resume"), sourceFiles)],
    ["F9 retired heading elsewhere in src", () => checkReview(journey, journeyRules, [...sourceFiles, "Your resume is ready to review"])],
    ["F10 removed tracking", () => checkAnalytics(journey.replace('track("builder_step"', 'track("other_event"'))],
    ["F10 duplicate tracking in StrictMode", () => checkAnalytics(journey.replace("if (trackedStep.current === journey.step) return;", ""))],
  ];
  for (const [label, plant] of plants) {
    const item = label.split(" ")[0];
    assert.throws(plant, (error) => error instanceof assert.AssertionError && error.message.startsWith(`${item} `));
    console.log(`PASS rejected planted ${label}`);
  }
}

const result = spawnSync(process.execPath, ["--test", "test/journey-rules.test.mjs", "test/journey-preview.test.mjs"], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
