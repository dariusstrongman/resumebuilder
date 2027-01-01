// Nothing is saved before the person has written something, and an empty resume is never listed (01-01).
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { lookTools } from "../scripts/draw-node.mjs";
const box = () => {
  const map = new Map();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: (k) => void map.delete(k), key: (n) => [...map.keys()][n] ?? null, get length() { return map.size; } };
};
const local = box(), tab = box();
Object.assign(globalThis, { window: { localStorage: local, sessionStorage: tab }, localStorage: local, addEventListener() {}, document: { visibilityState: "visible" } });
const tools = await lookTools();
after(() => tools.close());
const { SupabaseResumeStore } = await tools.load("/src/supabase-store.ts"),
  { LocalResumeStore } = await tools.load("/src/store.ts"),
  { blankResume, createEntry, hasWriting, standardSections, addSection } = await tools.load("/src/model.ts"),
  { resumeToEditorText } = await tools.load("/src/editor-text.mjs");
const ME = "11111111-1111-4111-8111-111111111111", ID = "33333333-3333-4333-8333-333333333333";
let rows;
const open = () => {
  const store = new SupabaseResumeStore(new LocalResumeStore());
  store.client = { auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) }, from: () => {
    const q = {}, run = async () => (q.insert && rows.push(structuredClone(q.insert)), q.update && Object.assign(rows[0], structuredClone(q.update)), { data: structuredClone(rows), error: null });
    const c = { select: () => c, eq: () => c, is: () => c, order: () => c, insert: (v) => ((q.insert = v), c), update: (v) => ((q.update = v), c), then: (a, b) => run().then(a, b) };
    return c;
  } };
  store.userId = ME;
  return store;
};
const named = (name) => { const d = blankResume(); d.basics.name = name; return d; };
beforeEach(() => { local.map.clear(); tab.map.clear(); rows = []; });

test("what counts as writing: words, never an empty entry, a look or a stage", () => {
  const data = blankResume();
  assert.equal(hasWriting(data), false);
  for (const type of standardSections.filter((t) => t !== "summary")) { addSection(data, type, ""); data.sections[type].items.push(createEntry(type)); }
  data.metadata.template = "bold";
  assert.equal(hasWriting(data), false, "an empty entry in every section");
  assert.equal(resumeToEditorText(blankResume()).trim(), "", "an empty resume has no words: assets/saved-resumes.js goes by that");
  for (const change of [(d) => (d.basics.name = "A"), (d) => (d.basics.email = "a@example.com"), (d) => (d.summary.content = "<p>Hi</p>"), (d) => d.sections.skills.items.push({ ...createEntry("skills"), name: "Excel" }), (d) => addSection(d, "custom", "Patents")]) { const d = blankResume(); change(d); assert.equal(hasWriting(d), true, String(change)); }
});
test("opened, a look picked, left: nothing in the browser, nothing in the account, not listed; a reload still has it", async () => {
  const store = open(), data = blankResume();
  await store.save(ID, { name: "My resume", data });
  data.metadata.template = "modern";
  await store.save(ID, { name: "My resume", data, hasSavedChanges: true });
  await store.flush();
  assert.deepEqual([local.length, rows.length, (await store.list()).length, store.kept(ID)], [0, 0, 0, false]);
  assert.equal((await open().load(ID)).data.metadata.template, "modern");
});
test("the first letter saves it, here and in the account, once", async () => {
  const store = open();
  await store.save(ID, { name: "My resume", data: blankResume() });
  await store.save(ID, { name: "R", data: named("R") });
  await store.flush();
  assert.deepEqual([local.length, tab.length, rows.length, rows[0].title, store.kept(ID), store.status()], [1, 0, 1, "R", true, "Saved to your account"]);
});
test("typed and emptied again before it was sent: no empty row", async () => {
  const store = open();
  await store.save(ID, { name: "R", data: named("R") });
  await store.save(ID, { name: "My resume", data: blankResume() });
  await store.flush();
  assert.deepEqual([rows.length, (await store.list()).length], [0, 0]);
});
test("empty ones an earlier version left behind: not listed, not sent, not deleted", async () => {
  local.setItem("atshack.builder." + ID, JSON.stringify({ id: ID, name: "My resume", data: blankResume(), updatedAt: "2026-12-30T00:00:00.000Z" }));
  rows = [{ id: "44444444-4444-4444-8444-444444444444", title: "My resume", builder_json: { data: blankResume() }, created_at: "2026-12-30T00:00:00.000Z" }];
  const store = open();
  await store.adopt();
  await store.flush();
  assert.deepEqual([(await store.list()).length, rows.length, local.length], [0, 1, 1]);
});
