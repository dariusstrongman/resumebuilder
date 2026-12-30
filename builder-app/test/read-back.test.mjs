// The cards say "ATS-friendly: one column, real text" and the page says we read the finished PDF and Word file back as plain
// text. This is that check: every look, PDF and Word, with a short, a two-page and a foreign resume, each read by two outside
// readers. Every word is there once, in reading order; names, contacts, titles, employers and dates are whole; nothing extra
// (a contact icon that turns into a letter) comes out. A look that fails here may not carry the line.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { after, test } from "node:test";
import { lookTools } from "../scripts/draw-node.mjs";

const tools = await lookTools(),
  { blankResume, createEntry, textToHtml } = await tools.load("/src/model.ts"),
  { builderTemplates, templateLayouts } = await tools.load("/src/vendor/schema/templates.ts"),
  dir = await mkdtemp(path.join(tmpdir(), "read-back-"));
after(async () => {
  await tools.close();
  await rm(dir, { recursive: true, force: true });
});

const website = (address) => ({ url: `https://${address}`, label: address });
function resume({ basics, summary, jobs, skills, school, format = "letter", pageChoice = 1 }) {
  const data = blankResume();
  Object.assign(data.basics, basics);
  data.metadata.page.format = format;
  data.pageChoice = pageChoice;
  data.summary.content = textToHtml(summary);
  data.sections.experience.items = jobs.map(([position, company, location, period, bullets]) => ({ ...createEntry("experience"), position, company, location, period, dates: undefined, roles: [], description: textToHtml(bullets.map((b) => `- ${b}`).join("\n")) }));
  data.sections.skills.items = skills.map(([name, ...keywords]) => ({ ...createEntry("skills"), name, keywords }));
  data.sections.education.items = [{ ...createEntry("education"), degree: school[0], area: school[1], school: school[2], location: school[3], period: school[4], dates: undefined }];
  return data;
}
const contact = { name: "Avery Sample", headline: "Warehouse Shift Lead", email: "avery.sample@example.test", phone: "312-555-0142", location: "Dayton, OH", website: website("linkedin.com/in/avery-sample") };
const people = {
  short: () => resume({
    basics: contact,
    summary: "Shift lead with six years in regional distribution.",
    jobs: [["Shift Lead", "Made Up Freight", "Dayton, OH", "Jan 2021 - Present", ["Runs an evening team of 14.", "Cut loading errors by 18% in one year."]], ["Picker", "Sample Storage Co.", "Dayton, OH", "Mar 2018 - Dec 2020", ["Picked 140 lines an hour."]]],
    skills: [["Operations", "Cycle Counting", "Dock Scheduling"], ["Tools", "Microsoft Excel", "SAP"]],
    school: ["Associate of Applied Science", "Logistics", "Made Up College", "Dayton, OH", "2014 - 2016"],
  }),
  "two-page": (look) => resume({
    basics: contact, pageChoice: 2,
    summary: "Warehouse lead with nine years in regional distribution. Runs an evening team of fourteen and trains new drivers.",
    jobs: Array.from({ length: look === "atshack" ? 6 : 4 }, (_, j) => [`Shift Lead ${"ABCDEF"[j]}`, `Made Up Freight ${"ABCDEF"[j]}`, "Dayton, OH", `Jan ${2020 - j} - Dec ${2020 - j}`, Array.from({ length: 4 }, (_, b) => `Planned the weekly stock count for area ${j + 1}${b + 1} with the shift lead and wrote down every difference above two cartons for the site manager.`)]),
    skills: [["Operations", "Cycle Counting", "Dock Scheduling", "Workflow Planning"], ["Training", "Forklift Safety, Made Up Institute (2023)", "Lockout Rules, Made Up College (2021)"]],
    school: ["Associate of Applied Science", "Logistics", "Made Up College", "Dayton, OH", "2014 - 2016"],
  }),
  foreign: () => resume({
    format: "a4",
    basics: { name: "Zoë Müller-Łukasiewicz", headline: "Buchhalterin", email: "zoe.mueller@example.test", phone: "+49 30 555 0142", location: "Köln, Deutschland", website: website("beispiel.example.test/zoë") },
    summary: "Geprüfte Bilanzbuchhalterin mit elf Jahren Erfahrung; fließend in Français, Español und Čeština.",
    jobs: [["Leiterin Buchführung", "Größe & Söhne GmbH", "Köln, Deutschland", "Jan 2019 - Present", ["Führt Monatsabschlüsse für 3 Gesellschaften (Umsatz 4,2 Mio. €).", "Senkte offene Posten um 27 %."]], ["Comptable générale", "Société Exemple S.à r.l.", "Strasbourg, France", "Sep 2013 - Dec 2018", ["Préparé les déclarations de TVA et l’affichage des écarts.", "Coordonné l'équipe de Łódź et İzmir."]]],
    skills: [["Software", "DATEV", "SAP", "Microsoft Excel"], ["Sprachen", "Deutsch", "Français", "Español"]],
    school: ["Diplom", "Betriebswirtschaft", "Universität Beispiel", "Köln, Deutschland", "2009 - 2013"],
  }),
};

const strip = (html) => html.replace(/<\/(p|li|div)>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&#39;/g, "'");
const squash = (text) => text.replace(/[\s\u00a0\u200b\ufeff]+/g, " ");
const dash = (text) => text.replace(/[–—]/g, "-");
/** The facts in the order a person reads them, and the ones that must stand unbroken. */
function facts(data) {
  const s = data.sections, whole = [data.basics.name, data.basics.headline, data.basics.email, data.basics.phone, data.basics.location, data.basics.website.label];
  const order = [strip(data.summary.content).trim()];
  for (const job of s.experience.items) {
    whole.push(job.position, job.company, job.location, job.period);
    order.push(job.position, ...strip(job.description).split("\n").map((l) => l.trim()).filter(Boolean));
  }
  for (const row of s.skills.items) order.push(row.name, ...row.keywords);
  const edu = s.education.items[0];
  whole.push(edu.degree, edu.area, edu.school, edu.location, edu.period);
  order.push(edu.degree, edu.school);
  return { whole, order };
}
const words = (text) => dash(text).split(/[\s,;:|·•]+/).filter((w) => w && w !== "-");
const headings = ["professional", "summary", "experience", "skills", "education", "in"];
const signs = /[\s|·•\-–—,;:]/;

export function problems(data, text) {
  const { whole, order } = facts(data), found = [], flat = dash(squash(text)), low = flat.toLowerCase();
  for (const fact of whole) if (!low.includes(dash(fact).toLowerCase())) found.push(`broken or missing: ${fact}`);
  let at = Math.max(low.indexOf(data.basics.email.toLowerCase()), 0);
  for (const fact of [data.basics.name, data.basics.headline]) if (low.indexOf(fact.toLowerCase()) > at) found.push(`${fact} comes after the contact line`);
  for (const fact of order) {
    const next = low.indexOf(dash(squash(fact)).toLowerCase(), at);
    if (next < 0) { found.push(`missing or out of order: ${fact}`); continue; }
    at = next + 1;
  }
  const left = new Map();
  for (const word of words(low)) left.set(word, (left.get(word) ?? 0) + 1);
  for (const word of words([...whole, ...order].join(" ").toLowerCase())) if (left.has(word)) left.set(word, left.get(word) - 1);
  // a fact named in both lists (title, degree, school) was counted twice above, so only words left over matter here
  const extra = [...left].filter(([word, n]) => n > 0 && !headings.includes(word)).map(([word]) => word);
  if (extra.length) found.push(`extra text: ${extra.join(" ")}`);
  const known = new Set([...whole, ...order, ...headings, ...headings.map((h) => h.toUpperCase())].join("") + [...whole, ...order].join("").toUpperCase());
  const stray = [...new Set(flat)].filter((c) => !known.has(c) && !signs.test(c) && !known.has(c.toLowerCase()));
  if (stray.length) found.push(`stray characters: ${stray.map((c) => `${c} U+${c.codePointAt(0).toString(16)}`).join(", ")}`);
  return found;
}

const files = [];
for (const { id: look } of builderTemplates)
  for (const [who, make] of Object.entries(people)) {
    const data = make(look);
    data.metadata.template = look;
    const drawn = await tools.draw(data);
    for (const kind of ["pdf", "docx"]) {
      const file = path.join(dir, `${look}-${who}.${kind}`);
      await writeFile(file, drawn[kind]);
      files.push({ look, who, kind, file, data, pages: drawn.fills.length });
    }
  }
const local = fileURLToPath(new URL("../local-builds/python/", import.meta.url));
const python = (args) => [process.platform === "win32" ? "python" : "python3", [fileURLToPath(new URL("read_back.py", import.meta.url)), ...args], { encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, PYTHONPATH: local, PYTHONIOENCODING: "utf-8" } }];
const run = spawnSync(...python(files.map((f) => f.file)));
const texts = run.status === 0 ? JSON.parse(run.stdout) : null;

test("the two readers ran (python with e2e/requirements.txt)", () => assert.ok(texts, run.stderr || String(run.error)));
for (const { look, who, kind, file, data, pages } of files)
  test(`${look}, ${who} resume: the ${kind === "pdf" ? "PDF" : "Word file"} reads back whole and in order`, () => {
    assert.equal(pages, who === "two-page" ? 2 : 1);
    assert.equal(Object.keys(texts[file]).length, 2);
    for (const [reader, text] of Object.entries(texts[file])) assert.deepEqual(problems(data, text), [], reader);
  });

test("the file details name the person and the paper, and no tool", () => {
  const seen = spawnSync(...python(["--details", ...files.map((f) => f.file)]));
  const details = JSON.parse(seen.stdout);
  for (const { file, kind, data } of files) {
    const { title, author, year, all } = details[file];
    assert.deepEqual([title, author], [`${data.basics.name} Resume`, data.basics.name], file);
    if (kind === "docx") assert.equal(year, new Date().getUTCFullYear());
    assert.doesNotMatch(all, /un-named|python|office|atshack|reactive/i, file);
  }
});

test("the check itself catches a lost word, a swapped order, a cut phone number and an icon letter", () => {
  const { data, file } = files.find((f) => f.look === "bold" && f.who === "short" && f.kind === "pdf"), text = texts[file].mupdf;
  const broken = [text.replace("errors", ""), text.replace("555", "55 5"), `\ue0be ${text}`, `q ${text}`, text.replace("Shift Lead\n", "").concat("\nShift Lead")];
  for (const [n, bad] of broken.entries()) assert.ok(problems(data, bad).length, `broken text ${n + 1}`);
});

test("only looks read back here say they are ATS-friendly", () => {
  for (const { id } of builderTemplates) assert.equal(templateLayouts[id].atsSafe, true);
  assert.deepEqual([...new Set(files.map((f) => f.look))], builderTemplates.map((t) => t.id));
});
