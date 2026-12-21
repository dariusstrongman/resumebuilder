import "../e2e/source-loader.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inflateBox,
  nodesForTarget,
  overflowLines,
  sameBlock,
  scrollTopToReveal,
  targetForNode,
} from "../src/block-target.ts";

const header = { kind: "header", page: 0 };
const section = { kind: "section", sectionId: "experience", page: 0 };
const item = { kind: "item", sectionId: "experience", itemId: "job", page: 0 };
const continued = { ...item, page: 1 };
const anotherSection = { ...section, sectionId: "custom" };
const pageMap = {
  pages: [
    { contentBounds: { top: 48, bottom: 740 } },
    { contentBounds: { top: 10, bottom: 30 } },
    { contentBounds: { top: 20, bottom: 31 } },
  ],
  nodes: [
    header,
    section,
    item,
    continued,
    anotherSection,
    { ...item, sectionId: "custom" },
  ],
};

test("PDF blocks identify Basics, a section, or an individual entry", () => {
  assert.deepEqual(targetForNode(header), { sectionId: "basics" });
  assert.deepEqual(targetForNode(section), { sectionId: "experience" });
  assert.deepEqual(targetForNode(item), {
    sectionId: "experience",
    itemId: "job",
  });
  assert(sameBlock(null, null));
  assert(!sameBlock(targetForNode(section), targetForNode(item)));
});

test("highlights follow a split entry and fall back to its section if needed", () => {
  assert.deepEqual(nodesForTarget(pageMap, targetForNode(header)), [header]);
  assert.deepEqual(nodesForTarget(pageMap, targetForNode(section)), [section]);
  assert.deepEqual(nodesForTarget(pageMap, targetForNode(item)), [
    item,
    continued,
  ]);
  assert.deepEqual(
    nodesForTarget(pageMap, { sectionId: "custom", itemId: "missing" }),
    [anotherSection],
  );
});

test("highlight boxes expand by the padding and stay within the page", () => {
  const page = { width: 100, height: 80 };
  assert.deepEqual(
    inflateBox({ left: 20, top: 15, width: 30, height: 10 }, page, 8, 6),
    { left: 12, top: 9, width: 46, height: 22 },
  );
  assert.deepEqual(
    inflateBox({ left: 3, top: 2, width: 30, height: 10 }, page, 8, 6),
    { left: 0, top: 0, width: 41, height: 18 },
  );
  assert.deepEqual(
    inflateBox({ left: 68, top: 67, width: 30, height: 10 }, page, 8, 6),
    { left: 60, top: 61, width: 40, height: 19 },
  );
});

test("a fully visible block leaves the scroll position alone", () => {
  assert.equal(scrollTopToReveal(104, 40, 100, 200, 16), null);
  assert.equal(scrollTopToReveal(100, 200, 100, 200, 16), null);
});

test("clipped blocks scroll up or down with a margin", () => {
  assert.equal(scrollTopToReveal(90, 40, 100, 200, 16), 74);
  assert.equal(scrollTopToReveal(290, 40, 100, 200, 16), 146);
  assert.equal(scrollTopToReveal(8, 40, 100, 200, 16), 0);
});

test("large blocks fit when possible or reveal their start", () => {
  assert.equal(scrollTopToReveal(250, 190, 100, 200, 16), 245);
  assert.equal(scrollTopToReveal(250, 300, 100, 200, 16), 234);
  assert.equal(scrollTopToReveal(250, 300, 234, 200, 16), null);
});

test("overflow measures content only on physical pages beyond the page choice", () => {
  assert.equal(overflowLines(pageMap, 1, 10), 3.1);
  assert.equal(overflowLines(pageMap, 2, 10), 1.1);
  assert.equal(overflowLines(pageMap, 3, 10), 0);
  assert.equal(overflowLines(undefined, 1, 10), null);
  assert.equal(overflowLines(pageMap, 1, 0), null);
  assert.equal(overflowLines({ pages: [pageMap.pages[0], {}] }, 1, 10), null);
});
