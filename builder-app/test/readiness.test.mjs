import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
const { addSection, blankResume, createEntry } = await import("../src/model.ts");
const { downloadReadiness, trackDownloadBlocked } = await import("../src/readiness.ts");
const { createCheckout } = await import("../src/paywall.ts");

function namedResume() {
  const data = blankResume();
  data.basics.name = "Avery Sample";
  return data;
}

function contactResume() {
  const data = namedResume();
  data.basics.email = "avery@example.test";
  return data;
}

test("blank, name only, and name plus email stay blocked", () => {
  assert.deepEqual(downloadReadiness(blankResume()), {
    ready: false,
    missing: ["your name", "email or phone", "a section"],
    content: { name: false, contact: false, sections: 0 },
  });
  assert.deepEqual(downloadReadiness(namedResume()).missing, [
    "email or phone",
    "a section",
  ]);
  const contact = downloadReadiness(contactResume());
  assert.equal(contact.ready, false);
  assert.deepEqual(contact.missing, ["a section"]);
});

test("name and email with a job, or name and phone with a summary, are ready", () => {
  const jobResume = contactResume();
  jobResume.sections.experience.items.push({
    ...createEntry("experience"),
    position: "Sales associate",
  });
  assert.equal(downloadReadiness(jobResume).ready, true);
  jobResume.basics.name = " ";
  assert.equal(downloadReadiness(jobResume).ready, false);
  jobResume.basics.name = "Avery Sample";
  jobResume.basics.email = "";
  assert.equal(downloadReadiness(jobResume).ready, false);
  const summaryResume = namedResume();
  summaryResume.basics.phone = "555-0100";
  summaryResume.summary.content = "<p>Managed a shop.</p>";
  assert.deepEqual(downloadReadiness(summaryResume), {
    ready: true,
    missing: [],
    content: { name: true, contact: true, sections: 1 },
  });
});

test("a blocked attempt reports only the number of missing items", (t) => {
  const events = [];
  globalThis.window = { ATSAnalytics: { track: (...event) => events.push(event) } };
  t.after(() => delete globalThis.window);
  trackDownloadBlocked(downloadReadiness(blankResume()).missing);
  assert.deepEqual(events, [["download_blocked", { tool: "builder", missing: 3 }]]);
});

test("empty rich text, draft entries, and hidden content stay blocked", () => {
  const data = contactResume();
  data.summary.content = "<p>&nbsp;<br>🙂</p><script>hidden</script>";
  data.sections.experience.items.push({
    ...createEntry("experience"),
    description: "<ul><li>&#32;</li></ul>",
  });
  data.sections.education.items.push(
    createEntry("education"),
    { ...createEntry("education"), degree: "B.A.", hidden: true },
  );
  data.sections.skills.items.push({ ...createEntry("skills"), name: "Skills" });
  const custom = addSection(data, "custom", "Personal projects");
  data.customSections.find(({ id }) => id === custom).items.push(createEntry("projects"));
  assert.equal(downloadReadiness(data).ready, false);
});

test("skills, education and a custom section each count once", () => {
  const data = contactResume();
  data.sections.skills.items.push({
    ...createEntry("skills"),
    name: "Skills",
    keywords: ["SQL"],
  });
  assert.equal(downloadReadiness(data).content.sections, 1);
  data.sections.education.items.push(
    { ...createEntry("education"), degree: "B.A." },
    { ...createEntry("education"), degree: "M.A." },
  );
  const custom = addSection(data, "custom", "Other");
  const section = data.customSections.find(({ id }) => id === custom);
  section.type = "summary";
  section.items = [{ ...createEntry("summary"), content: "<p>Community tutoring.</p>" }];
  assert.equal(downloadReadiness(data).content.sections, 3);
  section.hidden = true;
  assert.equal(downloadReadiness(data).content.sections, 2);
});

test("checkout blocks incomplete data and sends only the readiness flags and count", async (t) => {
  let body;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    body = JSON.parse(init.body);
    return new Response(JSON.stringify({ ok: false, error: "empty_resume" }), {
      status: 400,
    });
  });
  const expected = { message: "Add your name, one contact and at least one section before you download." };
  await assert.rejects(createCheckout("draft", contactResume()), expected);
  assert.equal(body, undefined);

  globalThis.location = { origin: "https://builder.example.test" };
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => null },
  });
  t.after(() => {
    delete globalThis.location;
    if (previousStorage)
      Object.defineProperty(globalThis, "localStorage", previousStorage);
    else delete globalThis.localStorage;
  });
  const data = contactResume();
  data.summary.content = "<p>Private summary text.</p>";
  await assert.rejects(createCheckout("draft", data), expected);
  assert.deepEqual(body, {
    action: "create_session",
    resume_id: "draft",
    return_origin: "https://builder.example.test",
    content: { name: true, contact: true, sections: 1 },
  });
});

test("a resume whose only content is a built-in section like projects is ready", () => {
  const data = contactResume();
  const ids = Object.keys(data.sections).filter(
    (id) => !["experience", "education", "skills"].includes(id),
  );
  const id = ids.find((k) => k === "projects") ?? ids[0];
  const placed = data.metadata.layout.pages.flatMap(({ main, sidebar }) => [...main, ...sidebar]);
  if (!placed.includes(id)) data.metadata.layout.pages[0].main.push(id);
  data.sections[id].items.push({ ...createEntry(id), name: "Route planner app" });
  assert.equal(downloadReadiness(data).ready, true, id);
});
