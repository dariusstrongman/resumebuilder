import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { parse } from "node-html-parser";

const { sampleResume } = await import("../src/sample-resume.ts");
const { resumeToPlainText, sendToTailor } =
  await import("../src/tailor-handoff.ts");

globalThis.DOMParser = class {
  parseFromString(html) {
    const body = parse(html);
    return {
      body,
      querySelectorAll: (selector) => body.querySelectorAll(selector),
    };
  }
};

test("the sample handoff includes contact details, work, bullets and skills as text", () => {
  const text = resumeToPlainText(sampleResume());
  assert.match(text, /^Alex Morgan\nalex\.morgan@example\.test/);
  assert.match(text, /^Administrative Assistant · Prairie Community Services/m);
  assert.match(text, /^- Coordinate weekly schedules/m);
  assert.match(text, /Microsoft Excel/);
  assert.doesNotMatch(text, /<\/?[a-z][^>]*>/i);
});

test("the handoff follows section order and skips hidden or empty content", () => {
  const data = sampleResume();
  data.summary.hidden = true;
  data.sections.education.hidden = true;
  data.sections.experience.items[0].hidden = true;
  data.sections.experience.showHeading = false;
  data.metadata.layout.pages[0].main = [
    "summary",
    "skills",
    "education",
    "projects",
    "experience",
  ];

  const text = resumeToPlainText(data);
  assert.match(
    text,
    /Skills\n[\s\S]+Microsoft Excel[\s\S]+Administrative Assistant/,
  );
  assert.doesNotMatch(
    text,
    /^Summary$|^Education$|^Projects$|^Experience$|Great Lakes College|Lakeview Service Group/m,
  );
});

test("the session fallback stores the same handoff before navigating", async (t) => {
  const calls = [];
  globalThis.indexedDB = {
    open() {
      throw new Error("IndexedDB unavailable");
    },
  };
  globalThis.sessionStorage = { setItem: (...args) => calls.push(args) };
  globalThis.location = { assign: (path) => calls.push(path) };
  t.after(() => {
    delete globalThis.indexedDB;
    delete globalThis.sessionStorage;
    delete globalThis.location;
  });

  const data = sampleResume();
  const before = Date.now();
  await sendToTailor(data);
  const [[key, raw], path] = calls;
  assert.equal(key, "atshack-handoff");
  assert.equal(path, "/tailor/");
  const { at, ...value } = JSON.parse(raw);
  assert.ok(at >= before && at <= Date.now());
  assert.deepEqual(value, {
    source: "builder",
    mode: "tailor",
    resumeText: resumeToPlainText(data),
  });
});

test("IndexedDB commits the latest handoff before navigating", async (t) => {
  let saved;
  let transaction;
  const navigations = [];
  const request = {
    result: {
      createObjectStore(name) {
        assert.equal(name, "h");
      },
      transaction(store, mode) {
        assert.equal(store, "h");
        assert.equal(mode, "readwrite");
        return (transaction = {
          objectStore(name) {
            assert.equal(name, "h");
            return {
              put: (value, key) => {
                saved = { value, key };
              },
            };
          },
        });
      },
      close() {},
    },
  };
  globalThis.indexedDB = {
    open(name, version) {
      assert.equal(name, "atshack-handoff");
      assert.equal(version, 1);
      return request;
    },
  };
  globalThis.location = { assign: (path) => navigations.push(path) };
  t.after(() => {
    delete globalThis.indexedDB;
    delete globalThis.location;
  });

  const data = sampleResume();
  const sending = sendToTailor(data);
  request.onupgradeneeded();
  request.onsuccess();
  assert.deepEqual(navigations, []);
  assert.equal(saved.key, "latest");
  assert.equal(saved.value.resumeText, resumeToPlainText(data));
  transaction.oncomplete();
  await sending;
  assert.deepEqual(navigations, ["/tailor/"]);
});
