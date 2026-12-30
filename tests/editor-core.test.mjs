// The editor's saved text is the live resume engine's own text: what the engine wrote comes back letter for letter, and older saved
// forms become that text without losing a word. (_tools/n8n_v2/editor_text_check.py runs the engine's reader over many more.)
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";

const core = createRequire(import.meta.url)("../assets/editor/resume-core.js").setLook(JSON.parse(readFileSync(new URL("../assets/editor/look-spec.json", import.meta.url), "utf8")));
const once = (text) => core.resumeToText(core.cleanData(core.textToResume(text)).data);
const engine = ["AVERY SAMPLE", "SHIFT LEAD", "Dayton, OH | 312-555-0142 | avery@example.test", "", "", "PROFESSIONAL SUMMARY", "Shift lead with 9 years in distribution.", "", "PROFESSIONAL EXPERIENCE", "**Shift Lead** | Made Up Freight | Dayton, OH\tJan 2020 - Present", "* Runs an evening team of 14.", "**Picker** | Sample Storage | Dayton, OH\t2017 - 2019", "* Picked 140 lines an hour.", "Earlier experience: **Clerk**, Oakline Grocers (2010 - 2012); **Cashier**, Penrow (2008)", "", "PROJECTS", "**Pallet Tracker**\t2023", "* Built it in Excel.", "", "SKILLS & CERTIFICATIONS", "Training Delivery: Coaching, Webinars", "Tools: SAP, Excel (Pivot Tables, XLOOKUP)", "Certifications: Forklift License (2022); First Aid", "", "ACHIEVEMENTS", "Best shift of 2024.", "", "EDUCATION", "**Associate of Applied Science** | Made Up College | Dayton, OH | GPA 3.6\t2016"].join("\n");

test("a resume the engine saved comes back letter for letter", () => assert.equal(once(engine), engine));

test("the same in Spanish: headings and fixed labels stay Spanish", () => {
  const spanish = engine.replace("PROFESSIONAL SUMMARY", "PERFIL PROFESIONAL").replace("PROFESSIONAL EXPERIENCE", "EXPERIENCIA PROFESIONAL").replace("PROJECTS", "PROYECTOS").replace("SKILLS & CERTIFICATIONS", "COMPETENCIAS Y CERTIFICACIONES").replace("ACHIEVEMENTS", "LOGROS").replace("EDUCATION", "FORMACI\u00d3N ACAD\u00c9MICA").replace("Certifications:", "Certificaciones:").replace("Earlier experience:", "Experiencia anterior:");
  assert.equal(once(spanish), spanish);
});

test("older saved forms lose nothing and take the engine's form", () => {
  const old = "Avery Sample\nDayton, OH | 312-555-0142\n\nExperience\n**Shift Lead**\nMade Up Freight | Dayton, OH | Jan 2020 to Present\n- Runs a team of 14.\n\nTECHNICAL SKILLS & CERTIFICATIONS\n**Systems:** SAP, Excel\n**Certifications:** Security+, CySA+\n\nHOBBIES\nChess\n\nEducation\nDiploma\nMade Up High School | 2012";
  const text = once(old);
  for (const word of old.match(/[A-Za-z0-9+]+/g)) if (!/^(Technical|TECHNICAL)$/.test(word)) assert.ok(text.toLowerCase().includes(word.toLowerCase()), word);
  assert.match(text, /\*\*Shift Lead\*\* \| Made Up Freight \| Dayton, OH\tJan 2020 to Present/);
  assert.match(text, /Systems: SAP, Excel\nCertifications: Security\+, CySA\+/);
  assert.equal(once(text), text);
});

test("one field at a time: dates, a skills row, an earlier job", () => {
  const d = core.textToResume(engine);
  core.setRef(d, "job:1:dates", "2016 - 2019"); core.setRef(d, "skill:0:items", "Coaching"); core.setRef(d, "edu:0:org", "Other College | Tulsa, OK");
  const text = core.resumeToText(d);
  assert.match(text, /Sample Storage \| Dayton, OH\t2016 - 2019/); assert.match(text, /Training Delivery: Coaching\n/); assert.match(text, /\| Other College \| Tulsa, OK\t2016/);
  core.setRef(d, "earlier", core.getRef(d, "earlier")); assert.match(core.resumeToText(d), /Earlier experience: \*\*Clerk\*\*, Oakline/);
});

test("the page on screen shows every word and marks every field", () => {
  const d = core.textToResume(engine), html = core.resumeHtml(d, 4);
  for (const ref of ["name", "job:0:title", "job:0:org", "job:0:dates", "job:0:b:0", "skill:0:label", "skill:0:items", "certs", "earlier", "edu:0:degree"]) assert.ok(html.includes(`data-ref="${ref}"`), ref);
  assert.ok(html.replace(/<[^>]+>/g, " ").includes("Coaching, Webinars"));
});
