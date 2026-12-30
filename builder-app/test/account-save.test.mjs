// Saving to the account (12-29, "Account save failed; retry." forever): a made-up account server with the same rules as the real one.
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { lookTools } from "../scripts/draw-node.mjs";
const storage = new Map();
const local = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => void storage.set(k, String(v)), removeItem: (k) => void storage.delete(k), key: (n) => [...storage.keys()][n] ?? null, get length() { return storage.size; } };
Object.assign(globalThis, { window: { localStorage: local }, localStorage: local, addEventListener() {}, document: { visibilityState: "visible" } });
const tools = await lookTools();
after(() => tools.close());
const { SupabaseResumeStore } = await tools.load("/src/supabase-store.ts"),
  { LocalResumeStore } = await tools.load("/src/store.ts"),
  { blankResume } = await tools.load("/src/model.ts");
const ME = "11111111-1111-4111-8111-111111111111", OTHER = "22222222-2222-4222-8222-222222222222", ID = "33333333-3333-4333-8333-333333333333";
let rows, calls, broken;
const at = (row, column) => (column === "builder_json->>savedAt" ? (row.builder_json?.savedAt ?? null) : row[column]);
/** Rows of other people are invisible, as with the real table's rules; an update that matches nothing answers an empty list. */
const server = (who) => ({
  auth: { getSession: async () => ({ data: { session: who.user ? { user: { id: who.user }, access_token: "t" } : null } }) },
  from: () => {
    const query = { filters: [], verb: "select" };
    const run = async () => {
      calls.push(query.verb);
      if (broken) return { data: null, error: broken };
      const seen = rows.filter((row) => row.user_id === who.user && query.filters.every(([c, v]) => at(row, c) === v));
      if (query.verb === "insert") {
        if (rows.some((row) => row.id === query.values.id)) return { data: null, error: { code: "23505" } };
        assert.equal(query.values.user_id, who.user, "never an insert for somebody else");
        rows.push(structuredClone(query.values));
        return { data: [{ id: query.values.id }], error: null };
      }
      if (query.verb === "update") seen.forEach((row) => Object.assign(row, structuredClone(query.values)));
      return { data: seen.map((row) => structuredClone(row)), error: null };
    };
    const chain = { select: () => chain, order: () => chain, eq: (c, v) => (query.filters.push([c, v]), chain), is: (c, v) => (query.filters.push([c, v]), chain), update: (values) => (Object.assign(query, { verb: "update", values }), chain), insert: (values) => (Object.assign(query, { verb: "insert", values }), chain), then: (ok, no) => run().then(ok, no) };
    return chain;
  },
});
const open = (who) => {
  const store = new SupabaseResumeStore(new LocalResumeStore(local));
  store.client = server(who);
  store.userId = who.user;
  return store;
};
const draft = (name) => Object.assign(blankResume(), { basics: { ...blankResume().basics, name } });
const record = () => JSON.parse(storage.get("atshack.builder." + ID));
const save = async (store, name) => {
  await store.save(ID, { name, data: draft(name) });
  await store.flush().catch(() => undefined);
};
beforeEach(() => {
  storage.clear();
  rows = [];
  calls = [];
  broken = null;
});

test("a draft is saved once and later edits go to the same row", async () => {
  const store = open({ user: ME });
  await save(store, "One");
  await save(store, "Two");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].title, "Two");
  assert.equal(store.status(), "Saved to your account");
  assert.equal(record().syncPending, false);
});

test("the account copy was deleted: saved again once, under a new id that is remembered", async () => {
  const store = open({ user: ME });
  await save(store, "One");
  const gone = rows.pop().id;
  await save(store, "Two");
  assert.equal(rows.length, 1);
  assert.notEqual(rows[0].id, gone);
  assert.equal(record().remoteId, rows[0].id);
  await save(store, "Three");
  assert.equal(rows.length, 1);
  assert.equal(store.issue(ID), undefined);
});

test("another person signs in on the same computer: nothing of the first draft reaches their account", async () => {
  await save(open({ user: ME }), "Mine");
  const theirs = open({ user: OTHER });
  await theirs.adopt();
  await theirs.flush();
  assert.equal(rows.length, 1);
  await save(theirs, "Mine, edited here");
  assert.equal(theirs.issue(ID), "other-account");
  assert.deepEqual(rows.map((row) => [row.user_id, row.title]), [[ME, "Mine"]]);
  // Only when they ask for it, as a copy of their own.
  await theirs.resolve(ID, "copy-to-my-account");
  assert.deepEqual(rows.map((row) => row.user_id).sort(), [ME, OTHER]);
  assert.equal(rows.find((row) => row.user_id === ME).title, "Mine");
});

test("signing out and in again goes on with the same row", async () => {
  await save(open({ user: ME }), "One");
  const out = open({ user: undefined });
  await out.save(ID, { name: "Two", data: draft("Two") });
  assert.equal(out.status(), "Saved on this device");
  const back = open({ user: ME });
  await back.adopt();
  await back.flush();
  assert.deepEqual(rows.map((row) => row.title), ["Two"]);
});

test("a newer copy from another device is never overwritten: the person chooses", async () => {
  const store = open({ user: ME });
  await save(store, "One");
  const newer = { ...rows[0].builder_json, data: draft("From my phone"), savedAt: "2027-01-01T00:00:00.000Z" };
  Object.assign(rows[0], { title: "From my phone", builder_json: newer });
  await save(store, "From here");
  assert.equal(store.issue(ID), "newer-copy");
  assert.equal(rows[0].title, "From my phone");
  assert.equal(await store.resolve(ID, "use-account-copy"), true);
  assert.equal(record().data.basics.name, "From my phone");
  await save(store, "Edited after that");
  assert.equal(rows[0].title, "Edited after that");
  Object.assign(rows[0].builder_json, { savedAt: "2027-02-01T00:00:00.000Z" });
  await save(store, "Mine again");
  assert.equal(await store.resolve(ID, "keep-mine"), false);
  assert.equal(rows[0].title, "Mine again");
  assert.equal(rows.length, 1);
});

test("two tabs of one browser do not see each other as another device", async () => {
  const a = open({ user: ME }), b = open({ user: ME });
  await save(a, "Tab A");
  await save(b, "Tab B");
  await save(a, "Tab A again");
  assert.deepEqual([a.issue(ID), b.issue(ID), rows.length, rows[0].title], [undefined, undefined, 1, "Tab A again"]);
});

test("an expired sign-in and a broken server say so, and trying again works", async () => {
  const who = { user: ME }, store = open(who);
  await save(store, "One");
  who.user = undefined;
  await save(store, "Two");
  assert.equal(store.issue(ID), "signed-out");
  who.user = ME;
  broken = { code: "PGRST301", message: "JWT expired" };
  await save(store, "Two");
  assert.equal(store.issue(ID), "signed-out");
  broken = { code: "500", message: "server" };
  await save(store, "Three");
  assert.equal(store.issue(ID), "failed");
  assert.equal(rows[0].title, "One");
  broken = null;
  await store.resolve(ID, "retry");
  assert.deepEqual([store.issue(ID), rows[0].title, rows.length], [undefined, "Three", 1]);
});

test("an insert whose answer was lost is not made twice", async () => {
  const store = open({ user: ME }), real = store.client;
  let lose = true;
  store.client = { ...real, from: () => { const chain = real.from(); const insert = chain.insert; chain.insert = (values) => { const c = insert(values); if (lose) { const then = c.then; c.then = (ok, no) => then(() => { lose = false; c.then = then; return { data: null, error: { code: "network" } }; }).then(ok, no); } return c; }; return chain; } };
  await save(store, "One");
  assert.equal(store.issue(ID), "failed");
  await store.resolve(ID, "retry");
  assert.deepEqual([rows.length, rows[0].title, store.issue(ID)], [1, "One", undefined]);
});

test("one resume that cannot be saved does not stop the others", async () => {
  const store = open({ user: ME }), second = "44444444-4444-4444-8444-444444444444";
  await save(store, "One");
  Object.assign(rows[0].builder_json, { savedAt: "2027-01-01T00:00:00.000Z" });
  await store.save(ID, { name: "Blocked", data: draft("Blocked") });
  await store.save(second, { name: "Free", data: draft("Free") });
  await store.flush().catch(() => undefined);
  assert.equal(store.issue(ID), "newer-copy");
  assert.ok(rows.some((row) => row.title === "Free"));
});
