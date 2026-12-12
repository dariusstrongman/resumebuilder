// Unit checks for Start over / Delete / Undo storage rules. No browser, no network.
import assert from "node:assert/strict";
import { createServer } from "vite";
// store.ts uses TypeScript parameter properties, so load it through Vite's own transform.
const vite = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
});
const { LocalResumeStore, resumeKeys } =
  await vite.ssrLoadModule("/src/store.ts");
const { blankResume } = await vite.ssrLoadModule("/src/model.ts");
class MemoryStorage {
  map = new Map();
  get length() {
    return this.map.size;
  }
  key(i) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}
const storage = new MemoryStorage();
const store = new LocalResumeStore(storage);
const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const data = (name) => {
  const d = blankResume();
  d.basics.name = name;
  return d;
};
await store.save(A, {
  name: "Alpha",
  data: data("Ann Able"),
  hasSavedChanges: true,
});
await store.save(B, {
  name: "Beta",
  data: data("Ben Baker"),
  hasSavedChanges: true,
});
// a paid unlock for each, an autosave and a backup for A, and unrelated keys
storage.setItem(`atshack.pay.${A}`, "cs_test_A");
storage.setItem(`atshack.pay.${B}`, "cs_test_B");
storage.setItem(`atshack.builder.${A}.autosave`, '{"x":1}');
storage.setItem(`atshack.builder.${A}.backup-2`, '{"y":2}');
storage.setItem("atshack.other.setting", "keep");
const before = new Map(storage.map);

// 1. delete removes every storage key of that resume id, and nothing else
const snap = await store.remove(A);
assert.deepEqual(
  snap.entries.map(([k]) => k).sort(),
  [
    `atshack.builder.${A}`,
    `atshack.builder.${A}.autosave`,
    `atshack.builder.${A}.backup-2`,
    `atshack.pay.${A}`,
  ].sort(),
);
assert.deepEqual(resumeKeys(storage, A), []);
assert(
  ![...storage.map.keys()].some((k) => k.includes(A)),
  "a key of A is left",
);
// 2. another resume's data and its paid unlock are untouched
assert.equal(storage.getItem(`atshack.pay.${B}`), "cs_test_B");
assert.equal(
  storage.getItem(`atshack.builder.${B}`),
  before.get(`atshack.builder.${B}`),
);
assert.equal(storage.getItem("atshack.other.setting"), "keep");
// 3. switching resumes after a delete: the list holds only B and B loads
const listed = await store.list();
assert.deepEqual(
  listed.map((r) => r.id),
  [B],
);
assert.equal((await store.load(B)).data.basics.name, "Ben Baker");
assert.equal(await store.load(A), null);
// 4. undo restores every key byte for byte
await store.restore(snap);
assert.deepEqual(
  [...storage.map.entries()].sort(),
  [...before.entries()].sort(),
);
assert.deepEqual((await store.list()).map((r) => r.id).sort(), [A, B].sort());
// an id that equals an area name must not match other resumes' keys
storage.setItem("atshack.builder.builder", "{}");
assert.deepEqual(resumeKeys(storage, "builder"), ["atshack.builder.builder"]);
assert.deepEqual(resumeKeys(storage, "pay"), []);
console.log("PASS delete-undo storage: 4 checks");
await vite.close();
