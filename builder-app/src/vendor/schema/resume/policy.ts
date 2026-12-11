import type { ResumeData } from "./data";
import { accents } from "../../../accents";

export const builderFonts = ["Figtree", "Carlito"] as const;
export const sectionTitles: Record<string, string> = {
  summary: "Summary", experience: "Experience", education: "Education", projects: "Projects",
  skills: "Skills", languages: "Languages", interests: "Interests", awards: "Awards",
  certifications: "Certifications", publications: "Publications", volunteer: "Volunteer",
  references: "References", profiles: "Profiles",
};

/** Enforced for every load, import and render, including documents with upstream style overrides. */
export function enforceResumeStyle(input: ResumeData): ResumeData {
  const data = structuredClone(input);
  data.picture.url = "";
  data.picture.hidden = true;
  delete data.metadata.stylesheet;
  delete data.metadata.web;
  data.metadata.styleRules = [];
  data.metadata.page.locale = "en-US";
  data.metadata.page.hideIcons = true;
  data.metadata.page.hideSectionIcons = true;
  data.metadata.page.hideLinkUnderline = true;
  data.metadata.page.format = data.metadata.page.format === "letter" ? "letter" : "a4";
  data.metadata.layout.pages = [{ fullWidth: true, main: [...new Set(data.metadata.layout.pages.flatMap(p => [...p.main, ...p.sidebar]))].filter(id => id !== "cover-letter"), sidebar: [] }];
  data.metadata.design.colors.text = data.metadata.template === "atshack" ? "#000000" : "#111111";
  if (!accents.some(a => a.hex === data.metadata.design.colors.primary)) data.metadata.design.colors.primary = accents[0].hex;
  const house = data.metadata.template === "atshack";
  data.metadata.design.colors.background = "rgba(255, 255, 255, 1)";
  data.metadata.design.level.type = "hidden" as typeof data.metadata.design.level.type;
  data.metadata.design.entry = { layout: "stacked", lead: "role", accent: "none" };
  data.metadata.page.marginX = house ? 54 : 50.4;
  data.metadata.page.marginY = house ? 54 : 50.4;
  const family = data.metadata.template === "bold" ? "Arimo" : house || data.metadata.template === "executive" ? "Carlito" : "Figtree";
  data.metadata.typography.body = { ...data.metadata.typography.body, fontFamily: family, fontWeights: ["400", "700"], fontSize: house ? Math.max(9.5, data.metadata.typography.body.fontSize) : 10.5, lineHeight: house ? data.metadata.typography.body.lineHeight : 1.35 };
  data.metadata.typography.heading = { ...data.metadata.typography.heading, fontFamily: house ? "Gelasio" : data.metadata.template === "executive" ? "Newsreader" : family, fontWeights: ["400", "700"] };
  for (const section of [data.summary, ...Object.values(data.sections), ...data.customSections]) {
    section.columns = 1;
    section.icon = "";
    if ("items" in section) for (const entry of section.items) {
      if ("level" in entry) entry.level = 0;
      if ("icon" in entry) entry.icon = "";
    }
  }
  data.customSections = data.customSections.filter(section => section.type !== "cover-letter");
  // Rich text keeps paragraphs, lists and links. Visual marks cannot override the resume text policy.
  const scrub = (value: unknown, key = ""): unknown => {
    if (typeof value === "string") {
      let text = value.replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\uFE0F|\u200D/gu, "");
      if (["description", "content", "recipient"].includes(key)) {
        text = text.replace(/<\/?(?:strong|b|em|i|mark|font|span|h[1-6])\b[^>]*>/gi, "").replace(/\s(?:style|class)=(?:"[^"]*"|'[^']*')/gi, "");
        text = text.replace(/<(?:img|svg|script|iframe|object|embed)\b[^>]*>[\s\S]*?<\/(?:svg|script|iframe|object)>/gi, "").replace(/<(?:img|embed)\b[^>]*\/?\s*>/gi, "");
      }
      return text;
    }
    if (Array.isArray(value)) return value.map(item => scrub(item, key));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k,v]) => [k, scrub(v,k)]));
    return value;
  };
  return scrub(data) as ResumeData;
}
