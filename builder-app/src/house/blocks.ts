import type {
  CustomSection,
  ResumeData,
  SectionType,
} from "@reactive-resume/schema/resume/data";
import { NodeType, parse, type HTMLElement } from "node-html-parser";
import { fitContactText } from "../vendor/pdf/templates/shared/contact";
import {
  filterItems,
  filterSections,
} from "../vendor/pdf/templates/shared/filtering";
import { getResumeSectionTitle } from "../vendor/pdf/section-title";
import { skillRows } from "../vendor/utils/skill-rows";
import { areaBeside } from "../education-line";
import { textWidth, type HouseLayout } from "./spec";

/** One line of the ATSHack look. The PDF, the preview, the thumbnail and the Word file are all drawn from these. */
export type HouseBlock =
  | { kind: "entry"; title: string; detail: string; dates: string; url?: string }
  | { kind: "bullet"; text: string }
  | { kind: "body"; text: string }
  | { kind: "skill"; label: string; text: string };
/** What stays together on a page: a job with its bullets, one school, the skills list. */
export type HouseGroup = { itemId?: string; blocks: HouseBlock[] };
export type HouseSection = { id: string; title: string; groups: HouseGroup[] };
export type HouseContact = { text: string; url?: string };
export type HouseModel = {
  name: string;
  headline: string;
  contact: HouseContact[];
  sections: HouseSection[];
};

const flat = (text: unknown) =>
  String(text ?? "")
    .replace(/[\u00a0\s]+/g, " ")
    .trim();
const join = (values: unknown[], separator = " | ") =>
  values.map(flat).filter(Boolean).join(separator);

/** Paragraphs and list items of a description, as plain lines. */
export function richLines(html: string): HouseBlock[] {
  const out: HouseBlock[] = [];
  const body = (text: string) => {
    for (const line of text.split("\n"))
      if (flat(line)) out.push({ kind: "body", text: flat(line) });
  };
  const textOf = (node: HTMLElement): string =>
    node.childNodes
      .map((child) => {
        if (child.nodeType === NodeType.TEXT_NODE) return child.text;
        const element = child as HTMLElement;
        const tag = element.rawTagName?.toLowerCase();
        return tag === "br" ? "\n" : tag === "ul" || tag === "ol" ? "" : textOf(element);
      })
      .join("");
  const visit = (node: HTMLElement) => {
    let loose = "";
    const close = () => {
      body(loose);
      loose = "";
    };
    node.childNodes.forEach((child) => {
      if (child.nodeType === NodeType.TEXT_NODE) {
        loose += child.text;
        return;
      }
      const element = child as HTMLElement;
      const tag = element.rawTagName?.toLowerCase();
      if (tag === "ul" || tag === "ol") {
        close();
        let number = 0;
        for (const item of element.childNodes) {
          const entry = item as HTMLElement;
          if (entry.rawTagName?.toLowerCase() !== "li") {
            if (entry.rawTagName) visit(entry);
            continue;
          }
          number += 1;
          const text = flat(textOf(entry));
          if (text)
            out.push(
              tag === "ol"
                ? { kind: "body", text: `${number}. ${text}` }
                : { kind: "bullet", text },
            );
          for (const nested of entry.querySelectorAll(":scope > ul, :scope > ol"))
            visit(parse(nested.outerHTML));
        }
      } else if (/^(?:p|div|blockquote|h[1-6]|pre)$/.test(tag ?? "")) {
        close();
        if (element.querySelector("ul, ol, p, div")) visit(element);
        else body(textOf(element));
      } else if (tag === "br") loose += "\n";
      else loose += textOf(element);
    });
    close();
  };
  visit(parse(html || ""));
  return out;
}

type Entry = Record<string, unknown> & { id: string; hidden: boolean };
type Site = { url?: string; label?: string } | undefined;

const entry = (title: string, detail: string, dates: unknown, url?: string): HouseBlock =>
  title
    ? { kind: "entry", title, detail, dates: flat(dates), ...(url ? { url } : {}) }
    : { kind: "entry", title: detail, detail: "", dates: flat(dates) };

function itemBlocks(type: string, item: Entry): HouseBlock[] {
  const site = item.website as Site;
  const link = site?.url
    ? [{ kind: "body", text: fitContactText(flat(site.label) || site.url) } as HouseBlock]
    : [];
  const more = [...richLines(String(item.description ?? "")), ...link];
  switch (type) {
    case "experience": {
      const roles = (item.roles ?? []) as { position: string; period: string; description: string }[];
      if (!roles.length)
        return [entry(flat(item.position), join([item.company, item.location]), item.period), ...more];
      return [
        entry(flat(item.company), join([item.position, item.location]), item.period),
        ...roles.flatMap((role) => [
          entry(flat(role.position), "", role.period),
          ...richLines(role.description),
        ]),
        ...more,
      ];
    }
    case "education":
      return [
        entry(
          join([item.degree, areaBeside(item.degree, item.area)], ", "),
          join([item.school, item.location, item.grade]),
          item.period,
        ),
        ...more,
      ];
    case "projects":
      return [entry(flat(item.name), "", item.period), ...more];
    case "awards":
      return [entry(flat(item.title), flat(item.awarder), item.date), ...more];
    case "certifications":
      return [entry(flat(item.title), flat(item.issuer), item.date), ...more];
    case "publications":
      return [entry(flat(item.title), flat(item.publisher), item.date), ...more];
    case "volunteer":
      return [entry(flat(item.organization), flat(item.location), item.period), ...more];
    case "references":
      return [entry(flat(item.name), join([item.position, item.phone]), ""), ...more];
    case "profiles":
      return [
        entry(flat(item.network), flat(item.username), ""),
        ...link,
      ];
    default:
      return more;
  }
}

function sectionGroups(type: string, items: Entry[]): HouseGroup[] {
  if (type === "skills") {
    const blocks = skillRows(items as never).map(
      ({ label, values }): HouseBlock => ({
        kind: "skill",
        label: label ? `${label}:` : "",
        text: values.map(flat).join(", "),
      }),
    );
    return blocks.length ? [{ blocks }] : [];
  }
  if (type === "languages" || type === "interests") {
    const text = items
      .map((item) =>
        type === "languages"
          ? flat(item.language) + (flat(item.fluency) ? ` (${flat(item.fluency)})` : "")
          : join([item.name, (item.keywords as string[] | undefined)?.join(", ")], ": "),
      )
      .filter(Boolean)
      .join(", ");
    return text ? [{ blocks: [{ kind: "body", text }] }] : [];
  }
  if (type === "summary")
    return items.map((item) => ({
      itemId: item.id,
      blocks: richLines(String(item.content ?? "")),
    }));
  return items.map((item) => ({ itemId: item.id, blocks: itemBlocks(type, item) }));
}

const linkOf = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    ? `mailto:${value}`
    : /^https?:\/\//i.test(value)
      ? value
      : undefined;

export function houseModel(data: ResumeData, main: string[]): HouseModel {
  const { basics } = data;
  // The same order as a tailored resume: place, phone, email, links.
  const contact: HouseContact[] = [
    { text: flat(basics.location) },
    { text: flat(basics.phone) },
    { text: flat(basics.email), url: linkOf(flat(basics.email)) },
    {
      text: fitContactText(flat(basics.website.label || basics.website.url)),
      url: linkOf(flat(basics.website.url)),
    },
    ...basics.customFields.map((field) => ({
      text: fitContactText(flat(field.text)),
      url: linkOf(flat((field as { link?: string }).link)),
    })),
  ].filter((item) => item.text);
  const sections = filterSections(main, data as never).flatMap((id): HouseSection[] => {
    if (id === "summary")
      return [
        {
          id,
          title: getResumeSectionTitle(data, id).toUpperCase(),
          groups: [{ itemId: "content", blocks: richLines(data.summary.content) }],
        },
      ];
    const custom = data.customSections.find((section) => section.id === id);
    const section = custom ?? data.sections[id as SectionType];
    const type = (custom as CustomSection | undefined)?.type ?? id;
    if (!section || type === "cover-letter") return [];
    const groups = sectionGroups(
      type,
      filterItems(section.items as never, type) as unknown as Entry[],
    ).filter((group) => group.blocks.length);
    const title = section.showHeading === false ? "" : getResumeSectionTitle(data, id).toUpperCase();
    return groups.length ? [{ id, title, groups }] : [];
  });
  return {
    name: flat(basics.name).toUpperCase(),
    headline: flat(basics.headline).toUpperCase(),
    contact,
    sections,
  };
}

/** Whole contact items per line; a separator only stands between two items on the same line. */
export function contactRows(contact: HouseContact[], size: number, room: number) {
  const rows: HouseContact[][] = [];
  let used = 0;
  for (const item of contact) {
    const wide = textWidth(item.text, size),
      gap = textWidth(" | ", size);
    if (rows.length && used + gap + wide <= room) {
      rows[rows.length - 1].push(item);
      used += gap + wide;
    } else {
      rows.push([item]);
      used = wide;
    }
  }
  return rows;
}

/** A heading that does not fit on one line prints its date beside the title and the rest below it. */
export const entryFits = (
  block: Extract<HouseBlock, { kind: "entry" }>,
  layout: HouseLayout,
  room: number,
) =>
  textWidth(block.title, layout.body, true) +
    (block.detail ? textWidth(` | ${block.detail}`, layout.meta) : 0) +
    (block.dates ? textWidth(block.dates, layout.meta, true) + 14 : 0) +
    2 <=
  room;

/** How many job and school headings need a second line at this size. */
export function longHeadings(model: HouseModel, layout: HouseLayout, wide: number) {
  return model.sections.reduce(
    (count, section) =>
      count +
      section.groups.reduce(
        (sum, group) =>
          sum + group.blocks.filter((block) => block.kind === "entry" && !entryFits(block, layout, wide - 2 * layout.margin)).length,
        0,
      ),
    0,
  );
}

export const skillColumn = (model: HouseModel, layout: HouseLayout, room: number, share: number, gap: number) => {
  const labels = model.sections.flatMap((section) =>
    section.groups.flatMap((group) =>
      group.blocks.flatMap((block) => (block.kind === "skill" && block.label ? [block.label] : [])),
    ),
  );
  return labels.length
    ? Math.min(room * share, Math.max(...labels.map((label) => textWidth(label, layout.body))) + gap)
    : 0;
};

/** The gap above a group: full before a job, smaller between two plain lines such as two schools. */
export const groupGap = (above: HouseGroup | undefined, layout: HouseLayout, plainShare: number) =>
  above && above.blocks.length === 1 ? layout.jobGap * plainShare : layout.jobGap;
