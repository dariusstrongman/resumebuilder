import assert from "node:assert/strict";
import { test } from "node:test";
import { mendBullets, splitBullet } from "../src/bullet-lines.ts";

test("Enter starts a new bullet with the cursor in it", () => {
  assert.deepEqual(splitBullet("Ran shifts\n"), { lines: ["Ran shifts", ""], row: 1, at: 0 });
  assert.deepEqual(splitBullet("Ran \nshifts", 5), { lines: ["Ran ", "shifts"], row: 1, at: 0 });
  assert.deepEqual(splitBullet("\nRan shifts", 1), { lines: ["", "Ran shifts"], row: 1, at: 0 });
  assert.deepEqual(splitBullet("Ran shifts", 4), { lines: ["Ran shifts"], row: 0, at: 4 });
  assert.deepEqual(splitBullet("\n"), { lines: [""], row: 0, at: 0 });
});

test("pasted lines become bullets without their own dots, dashes and numbers", () => {
  const pasted = splitBullet("\u2022 Ran shifts\r\n- Trained 4 people\r\n\r\n\u2013 Fixed late loads\r\n2) Kept 98% on time\r\n");
  assert.deepEqual(pasted.lines.filter(Boolean), ["Ran shifts", "Trained 4 people", "Fixed late loads", "Kept 98% on time"]);
  assert.deepEqual(splitBullet("401k plans\n3.5 tons a day").lines, ["401k plans", "3.5 tons a day"]);
  const end = splitBullet("- one\n- two");
  assert.deepEqual([end.row, end.at], [1, 3]);
});

test("a saved bullet with line breaks prints every line as its own bullet, and nothing else changes", () => {
  assert.equal(
    mendBullets("<ul><li><p>Ran shifts</p></li></ul><p>Trained &amp; led 4</p><p></p><p>Fixed late loads</p>"),
    "<ul><li><p>Ran shifts</p></li><li><p>Trained &amp; led 4</p></li><li><p>Fixed late loads</p></li></ul>",
  );
  for (const same of ["", "<p>Intro</p><ul><li><p>One</p></li></ul>", "<ul><li><p>One</p></li></ul>", "<ul><li><p><strong>One</strong></p></li></ul><p>Two</p>", "<p>One</p><p>Two</p>"])
    assert.equal(mendBullets(same), same);
});
