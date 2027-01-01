import {
  defaultResumeData,
  sectionDefaults,
} from "@reactive-resume/schema/resume/default";
import {
  parseResumeData,
  type CustomSectionItem,
  type CustomSectionType,
  type ResumeData,
  type SectionType,
} from "@reactive-resume/schema/resume/data";
import {
  enforceResumeStyle,
  sectionTitles,
} from "@reactive-resume/schema/resume/policy";
export { createEntry } from "@reactive-resume/resume/entries";
export type Entry = CustomSectionItem;
export type EntryRecord = Record<string, unknown>;
export type Section = ReturnType<typeof getSection>;
export const standardSections = Object.keys(sectionTitles);
export const customTypes = standardSections as Exclude<
  CustomSectionType,
  "cover-letter"
>[];
export const id = () => crypto.randomUUID();

export function blankResume(): ResumeData {
  const data = structuredClone(defaultResumeData);
  data.metadata.page.format = "letter";
  data.metadata.layout.pages = [
    {
      fullWidth: true,
      main: ["summary", "experience", "skills", "education"],
      sidebar: [],
    },
  ];
  data.metadata.typography.body = {
    fontFamily: "Arimo",
    fontWeights: ["400", "700"],
    fontSize: 10.5,
    lineHeight: 1.35,
  };
  data.metadata.typography.heading = {
    fontFamily: "Arimo",
    fontWeights: ["700"],
    fontSize: 13,
    lineHeight: 1.25,
  };
  data.metadata.design.colors.primary = "#0B1F3A";
  data.metadata.page.marginX = 48;
  data.metadata.page.marginY = 48;
  data.metadata.page.gapY = 16;
  return enforceResumeStyle(parseResumeData(data));
}
export const sectionOrder = (data: ResumeData) =>
  data.metadata.layout.pages[0].main;
export function getSection(data: ResumeData, sectionId: string) {
  if (sectionId === "summary") return data.summary;
  if (Object.hasOwn(data.sections, sectionId))
    return data.sections[sectionId as SectionType];
  const section = data.customSections.find((s) => s.id === sectionId);
  if (!section) throw new Error("Section no longer exists.");
  return section;
}
export const sectionType = (
  data: ResumeData,
  sectionId: string,
): CustomSectionType => {
  const section = getSection(data, sectionId);
  return "type" in section ? section.type : (sectionId as CustomSectionType);
};
export const titleOf = (data: ResumeData, sectionId: string) =>
  getSection(data, sectionId).title ||
  sectionTitles[sectionType(data, sectionId)] ||
  "Custom section";
export function entriesOf(data: ResumeData, sectionId: string): Entry[] {
  const section = getSection(data, sectionId);
  return "items" in section ? (section.items as Entry[]) : [];
}
export function addSection(data: ResumeData, type: string, title: string) {
  if (type === "custom") {
    const sectionId = id();
    data.customSections.push({
      ...sectionDefaults(""),
      id: sectionId,
      type: "projects",
      title: title.trim() || "Custom section",
      items: [],
    });
    sectionOrder(data).push(sectionId);
    return sectionId;
  }
  if (!standardSections.includes(type) || sectionOrder(data).includes(type))
    return type;
  getSection(data, type).hidden = false;
  sectionOrder(data).push(type);
  return type;
}
export function removeSection(data: ResumeData, sectionId: string) {
  data.metadata.layout.pages[0].main = sectionOrder(data).filter(
    (item) => item !== sectionId,
  );
  if (standardSections.includes(sectionId))
    getSection(data, sectionId).hidden = true;
  else
    data.customSections = data.customSections.filter((s) => s.id !== sectionId);
}
export function entryTitle(entry: Entry) {
  const e = entry as EntryRecord;
  return String(
    e.position ||
      e.degree ||
      e.name ||
      e.title ||
      e.language ||
      e.network ||
      e.company ||
      e.school ||
      e.organization ||
      "Untitled item",
  );
}
export const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function textToHtml(text: string) {
  let list = false;
  return (
    text
      .split("\n")
      .map((line) => {
        const bullet = /^\s*[-*]\s/.test(line);
        const prefix =
          bullet && !list ? "<ul>" : !bullet && list ? "</ul>" : "";
        list = bullet;
        return (
          prefix +
          (bullet
            ? `<li><p>${escapeHtml(line.replace(/^\s*[-*]\s/, ""))}</p></li>`
            : `<p>${escapeHtml(line)}</p>`)
        );
      })
      .join("") + (list ? "</ul>" : "")
  );
}
export function htmlToText(html: string) {
  // The inert document never attaches imported content to the page or requests its URLs.
  const doc = new DOMParser().parseFromString(
    html.replace(/<(img|iframe|object|embed|svg)\b[^>]*>/gi, ""),
    "text/html",
  );
  doc.querySelectorAll("script,style").forEach((e) => e.remove());
  doc.querySelectorAll("li").forEach((li) => li.prepend("- "));
  doc.querySelectorAll("p").forEach((p) => {
    if (!p.closest("li")) p.append("\n");
  });
  doc.querySelectorAll("li,br").forEach((el) => el.append("\n"));
  return (doc.body.textContent || "").trimEnd();
}

export const hasRichTextContent = (html: string) =>
  Boolean(html.replace(/<[^>]*>|&nbsp;|&#0*160;|&#x0*a0;/gi, "").trim());

/** Entry IDs, formatting and empty nested fields do not make a draft resume entry. */
export function hasResumeItemContent(item: object): boolean {
  return Object.entries(item).some(([field, value]) => {
    if (["id", "icon", "iconColor"].includes(field)) return false;
    if (typeof value === "string") {
      return field === "description" || field === "content"
        ? hasRichTextContent(value)
        : Boolean(value.trim());
    }
    if (field === "present") return value === true;
    return Boolean(
      value && typeof value === "object" && hasResumeItemContent(value),
    );
  });
}

/** Has the person written or added anything? A look, a career stage, a name for the resume or an empty entry is not writing.
 * The one rule for what is saved and what is listed (src/store.ts, src/supabase-store.ts). */
export const hasWriting = (data: ResumeData) =>
  hasResumeItemContent(data.basics) ||
  hasRichTextContent(data.summary.content) ||
  Boolean(data.picture?.url?.trim()) ||
  hasRichTextContent(data.metadata.notes ?? "") ||
  Object.values(data.sections).some((section) =>
    section.items.some(hasResumeItemContent),
  ) ||
  data.customSections.some(
    (section) =>
      Boolean(section.title.trim()) || section.items.some(hasResumeItemContent),
  );
