import { parse } from "node-html-parser";
import type { ResumeData } from "./vendor/schema/resume/data";
import { enforceResumeStyle } from "./vendor/schema/resume/policy";
import { hasVisibleItems } from "./vendor/pdf/templates/shared/filtering";

export const EMPTY_RESUME_MESSAGE =
  "Add your name, one contact and at least one section before you download.";

const visibleText = (text: string) => text.replace(/\p{Cf}/gu, "").trim();
const hasText = (text: string) => Boolean(visibleText(text));
function richText(html: string) {
  if (!html.trim()) return "";
  const root = parse(html);
  for (const element of root.querySelectorAll("script, style, template")) {
    element.remove();
  }
  return visibleText(root.text);
}

// B-014: a gentle format hint for the contact fields. It only warns; it never blocks Next or Download.
export function contactHint(kind: "email" | "phone", value: string) {
  const text = visibleText(value);
  if (!text) return undefined;
  if (kind === "email")
    return /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(text)
      ? undefined
      : "This does not look like an email address. Check it before you send your resume.";
  return (text.match(/\d/g) ?? []).length >= 7
    ? undefined
    : "This does not look like a phone number. Check it before you send your resume.";
}

export function downloadReadiness(input: ResumeData) {
  const data = enforceResumeStyle(input);
  const name = hasText(data.basics.name);
  const contact = hasText(data.basics.email) || hasText(data.basics.phone);
  const placed = new Set(
    data.metadata.layout.pages.flatMap(({ main, sidebar }) => [
      ...main,
      ...sidebar,
    ]),
  );
  // Every built-in section (projects, certifications, languages, ...) counts, not only the guided ones (money review P2).
  const itemSections = [
    ...Object.entries(data.sections).map(([id, section]) => ({
      ...section,
      id,
      type: id,
    })),
    ...data.customSections,
  ];
  let sections = Number(
    placed.has("summary") &&
      !data.summary.hidden &&
      Boolean(richText(data.summary.content)),
  );
  for (const section of itemSections) {
    if (
      !placed.has(section.id) ||
      section.hidden ||
      section.type === "cover-letter"
    ) continue;
    const items = section.items.map((item) => {
      // The guided builder names the keyword group "Skills" even after its last keyword is removed.
      if (section.id === "skills" && "name" in item && item.name === "Skills")
        return { ...item, name: "" };
      if ("content" in item && typeof item.content === "string")
        return { ...item, hidden: item.hidden || !richText(item.content) };
      if ("description" in item && typeof item.description === "string")
        return { ...item, description: richText(item.description) };
      return item;
    });
    if (hasVisibleItems({ ...section, items }, section.type)) sections++;
  }
  const missing = [
    ...(!name ? ["your name"] : []),
    ...(!contact ? ["email or phone"] : []),
    ...(!sections ? ["a section"] : []),
  ];
  return {
    ready: missing.length === 0,
    missing,
    content: { name, contact, sections },
  };
}

const list = new Intl.ListFormat("en", { type: "conjunction" });
export const downloadMissingText = (missing: string[]) =>
  `Add ${list.format(missing)}.`;

export function trackDownloadBlocked(missing: string[]) {
  window.ATSAnalytics?.track("download_blocked", {
    tool: "builder",
    missing: missing.length,
  });
}
