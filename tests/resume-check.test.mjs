// The resume check's rules, no browser: node --test tests/resume-check.test.mjs      Invented people only.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { TEXT, CHECK } from "../scripts/resume_check_person.mjs";
const require = createRequire(import.meta.url);
const RC = require("../assets/editor/resume-core.js").setLook(JSON.parse(readFileSync(new URL("../assets/editor/look-spec.json", import.meta.url), "utf8")));
const C = require("../assets/editor/resume-check.js"), now = new Date(2026, 11, 31), page = { pages: 1, limit: 1, now };
const read = (text) => RC.cleanData(RC.textToResume(text)).data, swap = (...pairs) => pairs.reduce((t, [a, b]) => { assert.ok(t.includes(a), a); return t.replace(a, b); }, TEXT);
const check = (text, o) => C.review(read(text), RC, { ...page, ...o });
const mend = (text) => { const d = read(text), r = C.review(d, RC, page); r.first.fix.edits.forEach((e) => RC.setRef(d, e.ref, e.to)); return { d: RC.cleanData(d).data, r, after: C.review(d, RC, page) }; };

test("the sample person: all six hold", () => {
  const r = check(TEXT); assert.equal(r.ready, true); assert.equal(r.passed, 6);
  assert.deepEqual(r.items.map((i) => i.label), ["Every word can be read by hiring software", "Usual headings, one column", "Your phone and email are easy to find", "7 years adds up with your job dates", "Dates all look the same", "Fits on one page"]);
});
const WRONG = [
  ["phone", [["214-555-0136 | ", ""]], "Your phone number is missing", "Your phone"], ["phone cut", [["214-555-0136", "555-0136"]], "Phone number looks cut off"], ["email", [[" | marisol.vega@example.com", ""]], "Your email is missing", "Your email"],
  ["email cut", [["@example.com", "@example"]], "Email looks cut off"], ["zip+4 is no phone", [["Dallas, TX | 214-555-0136", "Dallas, TX 75201-1234"]], "Your phone number is missing", "Your phone"],
  ["heading", [["\nSKILLS\nScheduling", "\nMY STORY\nA line.\n\nSKILLS\nScheduling"]], "Unusual heading \u201cMy story\u201d"], ["broken letters", [["Supervise 14", "Supervise\ufffd 14"]], "Some letters are broken"], ["mixed-up letters", [["registers and make", "register\u00e2\u20ac\u2122s and make"]], "Some letters are broken"],
  ["letters the file cannot print", [["Supervise 14", "\u4f60\u597d Supervise 14"]], "Some letters may not print"],
  ["spaced letters", [["STORE SUPERVISOR", "S T O R E SUPERVISOR"]], "Some letters are broken"], ["left over words", [["Set up window and floor displays for each season.", "New bullet point"]], "One line is not finished"], ["bracket", [["Set up window", "Set up [number] window"]], "One line is not finished"],
  ["no dates", [["Irving, TX\tJan 2019 - Feb 2021", "Irving, TX"]], "One job has no dates", "Start - End"], ["one without months", [["with 7 years in", "in"], ["Jan 2019 - Feb 2021", "2019 - 2021"]], "One job shows no months"], ["backwards", [["Jan 2019 - Feb 2021", "Feb 2021 - Jan 2019"]], "One job has odd dates"],
  ["not yet", [["Mar 2021 - Present", "Mar 2028 - Present"]], "One job has odd dates"], ["a season", [["with 7 years in", "in"], ["Jan 2019 - Feb 2021", "Summer 2019"]], "One job has unusual dates"], ["name", [["MARISOL VEGA", "YOUR NAME"]], "Your name is missing"],
];
for (const [name, pairs, label, hold] of WRONG) test("not ready: " + name, () => { const r = check(swap(...pairs)); assert.equal(r.ready, false); assert.equal(r.first.label, label); assert.ok(r.first.fix && r.first.fix.say); assert.equal(r.first.fix.hold, hold ?? (name === "name" ? "Your Name" : undefined)); });
test("too long: two pages are offered on one, never cut", () => {
  const r = check(TEXT, { pages: 2, over: 3 }); assert.equal(r.first.label, "About 3 lines over one page"); assert.equal(r.first.fix.kind, "pages"); assert.equal(check(TEXT, { pages: 2, limit: 2 }).ready, true); assert.equal(check(TEXT, { pages: 3, limit: 2 }).first.fix.kind, "go"); assert.equal(check(TEXT, { pages: 0 }).ready, false);
});
test("fixes that are made for them end ready", () => {
  let m = mend(swap(["with 7 years", "with 12 years"])); assert.equal(m.r.first.label, "It says 12 years, dates show 8"); assert.match(m.d.summary, /with 8 years in retail/); assert.equal(m.after.ready, true);
  m = mend(swap(["with 7 years", "with more than a decade"])); assert.match(m.d.summary, /with more than 8 years in retail/); assert.equal(m.after.ready, true);
  m = mend(swap(["STORE SUPERVISOR", "15-YEAR RETAIL VETERAN"])); assert.equal(m.d.headline, "8-year RETAIL VETERAN"); assert.equal(m.after.ready, true);
  m = mend(swap(["Jan 2019 - Feb 2021", "January 2019 \u2013 02/2021"])); assert.equal(m.d.experience[1].dates, "Jan 2019 - Feb 2021"); assert.equal(m.after.ready, true);
  m = mend(swap(["Trained 6", "\u2605 Trained 6"], ["Set up window", "\ud83d\udecd\ufe0f Set up window"])); assert.ok(m.d.experience[1].bullets.includes("Set up window and floor displays for each season.")); assert.equal(m.after.ready, true);
});
test("years: claims, rounding and what is no claim", () => {
  const n = (t) => C.claims(t).map((c) => c.n); assert.deepEqual(n("7 years in retail, over ten years of sales, a decade of cooking"), [7, 10, 10]);
  for (const t of ["patients 65 years and older", "ages 2 to 5 years", "a 5-year plan", "5 years ago", "in 2019 years"]) assert.deepEqual(n(t), [], t);
  assert.deepEqual(n("7 a\u00f1os de experiencia"), [7]);
  assert.equal(C.claims("7 years")[0].need, 79); assert.equal(C.claims("7+ years")[0].need, 84); assert.equal(C.claims("over 7 years")[0].need, 84);
  assert.equal(C.monthsWorked(["May 2018 - Oct 2023", "May 2025 - Dec 2026"], now), 86); assert.equal(C.monthsWorked(["Jan 2020 - Dec 2020", "Jun 2020 - Jun 2021"], now), 18); assert.equal(C.monthsWorked(["Jan 2026 - Present"], now), 12);
  const early = swap(["with 7 years", "with 14 years"], ["\n\nSKILLS", "\nEarlier experience: **Clerk**, Oakline Grocers (2012 - 2018)\n\nSKILLS"]); assert.equal(check(early).ready, true, "the Earlier experience line counts");
});
test("a line with a number", () => {
  for (const t of ["Trained 6 new hires", "saved $2,000", "in 2021 cut 18%", "a 14-person team", "over 30k calls", "3x growth", "from 2.4% to 1.6%", "Led six people", "Team of 14."]) assert.equal(C.hasNumber(t), true, t);
  for (const t of ["supported 24/7 desk", "Used Office 365", "since 2019", "B2B sales", "two-way radio", "COVID-19 desk", "401k plans", "open at 6 am", "2nd shift lead", "ISO 9001 audits", "Jan 2019 to Feb 2021"]) assert.equal(C.hasNumber(t), false, t);
});
test("another language: its own headings and months", () => {
  const es = "ANA RUIZ\nCAJERA\nMadrid | +34 612 345 678 | ana@example.com\n\nPERFIL PROFESIONAL\nCajera con 3 a\u00f1os de experiencia.\n\nEXPERIENCIA PROFESIONAL\n**Cajera** | Tienda | Madrid\tene 2022 - actualidad\n* Atiende a 90 clientes al d\u00eda.\n\nCOMPETENCIAS\nCaja, Inventario"; const r = check(es); assert.equal(r.ready, true, JSON.stringify(r.first));
  assert.equal(check(TEXT.replace("MARISOL VEGA", "MARISOL NGUY\u1ec4N")).ready, true);
});
test("the number box takes whole numbers only", () => { assert.deepEqual(["40", " 40 ", "007", "1200", "1,200", "2.5", "10-12", "12a", "", "0", "-4", "12,34", "\u00bd"].map(C.number), ["40", "40", "7", "1,200", "1,200", "", "", "", "", "", "", "", ""]); });
test("the numbers: counts follow the words", () => {
  const f = C.readField(CHECK, RC), d = read(TEXT), s = () => { const n = C.numbers(d, f); return [n.own, n.green, n.lines, n.added.map((a) => a.on), n.ask.map((a) => a.n)]; }; assert.deepEqual(s(), [3, 1, 8, [true], ["", ""]]);
  RC.setRef(d, "job:0:b:3", CHECK.ask[0].with.replace("{n}", "1,200")); assert.deepEqual(s(), [3, 2, 8, [true], ["1,200", ""]]); RC.setRef(d, "job:1:b:1", CHECK.added[0].was); assert.deepEqual(s(), [3, 1, 8, [false], ["1,200", ""]]);
  RC.setRef(d, "job:1:b:1", "Trained new people."); RC.setRef(d, "job:0:b:3", "Hired 9 people."); assert.deepEqual(s(), [4, 0, 8, [], [""]], "a line in their own words is theirs");
  assert.equal(C.source(f.added, now), "Taken from the resume you saved in May."); assert.equal(C.source([{ from: "x", date: { y: 2025, m: 4 } }], now), "Taken from the resume you saved in May 2025."); assert.equal(C.source([{ from: "x", date: null }], now), "Taken from an older resume you saved.");
});
test("missing or odd data hides both parts, never an error", () => {
  const none = { added: [], ask: [] }; for (const v of [undefined, null, 0, "", "{", "[]", [], {}, { v: 2, added: CHECK.added }, { v: 1 }, { v: 1, added: "x", ask: 4 }, { v: 1, added: [null, 1, {}, { line: 5, was: {} }], ask: [[], { line: "a", short: "b", with: "no place" }] }]) assert.deepEqual(C.readField(v, RC), none, JSON.stringify(v));
  assert.equal(C.readField(JSON.stringify(CHECK), RC).ask.length, 2); assert.equal(C.readField({ v: 1, added: [CHECK.added[0], null] }, RC).added.length, 1);
  assert.deepEqual(C.numbers(read("X"), C.readField(CHECK, RC)).marks, []);
});
