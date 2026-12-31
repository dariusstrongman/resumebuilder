import assert from "node:assert/strict";
import { test } from "node:test";
import { areaBeside } from "../src/education-line.ts";
import { FREE_PDF, lookPrice, pdfIsFree } from "../src/offer.ts";

test("one switch: only the ATSHack look's PDF is free, and off means today's $1 everywhere", () => {
  const was = FREE_PDF.on;
  FREE_PDF.on = true;
  assert.equal(pdfIsFree("atshack"), true);
  for (const look of ["modern", "executive", "minimal", "", "ATSHACK"]) assert.equal(pdfIsFree(look), false);
  assert.match(lookPrice("atshack"), /PDF free/);
  assert.match(lookPrice("modern"), /^\$1/);
  FREE_PDF.on = false;
  assert.equal(pdfIsFree("atshack"), false);
  assert.equal(lookPrice("atshack"), "");
  FREE_PDF.on = was;
  assert.match(FREE_PDF.since, /^\d{4}-\d\d-\d\d$/);
});

test("a field of study the degree already names is not printed twice", () => {
  assert.equal(areaBeside("B.A. Business Administration", "Business Administration"), "");
  assert.equal(areaBeside("B.A., BUSINESS administration", " Business  Administration "), "");
  assert.equal(areaBeside("Bachelor of Arts", "Art"), "Art");
  assert.equal(areaBeside("B.S.", "Computer Science"), "Computer Science");
  assert.equal(areaBeside("", "Nursing"), "Nursing");
  assert.equal(areaBeside("B.A.", undefined), "");
});
