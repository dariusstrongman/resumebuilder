import { fileDetails } from "../file-details";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  LineRuleType,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { toSafeLink } from "@reactive-resume/utils/link";
import type { PageMap } from "../vendor/pdf/page-map";
import {
  contactRows,
  entryFits,
  groupGap,
  houseModel,
  skillColumn,
  type HouseBlock,
} from "./blocks";
import { house, houseLayouts, noLoneWord, type HouseChoice } from "./spec";

const twips = (points: number) => Math.round(points * 20);
const hex = (color: string) => color.replace("#", "");

/** The group that opens page 2 in the PDF ("section" or "section/item"); the Word file starts its page 2 at the same one. */
export function secondPageStart(pageMap: PageMap | undefined) {
  if (!pageMap || pageMap.pages.length !== 2) return undefined;
  const on = (page: number) =>
    pageMap.nodes.filter((node) => node.page === page && node.kind !== "header");
  const name = (node: PageMap["nodes"][number]) =>
    node.kind === "item" ? `${node.sectionId}/${node.itemId}` : node.kind === "section" ? node.sectionId : "";
  const before = new Set(on(0).map(name));
  const opening = on(1)
    .toSorted((a, b) => a.y - b.y || b.height - a.height)
    .find((node) => !before.has(name(node)));
  // A section that already started on page 1 only counts with its item; one long job may stand on both pages.
  const top = Math.min(...on(1).map((node) => node.y));
  return opening && opening.y - top < 40 ? name(opening) : undefined;
}

/** The ATSHack look as a Word file: the same lines, sizes and gaps as the PDF. */
export function houseDocument(
  data: ResumeData,
  { index = house.start, air = 0 }: Partial<HouseChoice> = {},
  pageMap?: PageMap,
) {
  const a = houseLayouts[index],
    a4 = data.metadata.page.format === "a4";
  const wide = a4 ? 595.28 : house.page.w,
    high = a4 ? 841.89 : house.page.h,
    room = wide - 2 * a.margin;
  const model = houseModel(
    data,
    data.metadata.layout.pages.flatMap((page) => page.main),
  );
  const column = skillColumn(model, a, room, house.shareOfSkillColumn, house.skillColumnGap);
  const opens = secondPageStart(pageMap);
  const run = (text: string, size: number, more: { bold?: boolean; second?: boolean } = {}) =>
    new TextRun({
      text,
      size: Math.round(size * 2),
      font: house.font,
      bold: Boolean(more.bold),
      color: hex(more.second ? house.second : house.ink),
    });
  const prose = (lead: string, value: string, width: number) => {
    const [head, tail] = noLoneWord(value, a.body, width);
    return tail === undefined
      ? [run(lead + value, a.body)]
      : [run(`${lead}${head} `, a.body), new TextRun({ break: 1, text: tail, size: Math.round(a.body * 2), font: house.font, color: hex(house.ink) })];
  };
  const line = (heading = false) => {
    const multiple = heading ? a.headMultiple : a.multiple;
    return multiple
      ? { line: Math.round(multiple * 240), lineRule: LineRuleType.AUTO }
      : { line: twips(a.line), lineRule: LineRuleType.EXACT };
  };
  const out: Paragraph[] = [];
  const add = (
    children: ConstructorParameters<typeof Paragraph>[0] extends infer P
      ? P extends { children?: infer C }
        ? C
        : never
      : never,
    { before = 0, after = 0, heading = false, ...more }: Record<string, unknown> & { before?: number; after?: number; heading?: boolean } = {},
  ) =>
    out.push(
      new Paragraph({
        children,
        keepLines: true,
        widowControl: true,
        spacing: { before: twips(before), after: twips(after), ...line(heading) },
        ...more,
      }),
    );
  const centered = { alignment: AlignmentType.CENTER, keepNext: true, heading: true };
  add([run(model.name, a.nameSize, { bold: true })], { ...centered, after: a.nameAfter });
  if (model.headline) add([run(model.headline, a.titleSize, { bold: true })], { ...centered, after: a.titleAfter });
  for (const row of contactRows(model.contact, a.contactSize, room - 9))
    add(
      row.flatMap((item, at) => {
        const text = run(item.text, a.contactSize, { second: true }),
          url = item.url && (item.url.startsWith("mailto:") ? item.url : toSafeLink(item.url));
        return [
          ...(at ? [run(" | ", a.contactSize, { second: true })] : []),
          url ? new ExternalHyperlink({ link: url, children: [text] }) : text,
        ];
      }),
      { ...centered, after: 2 },
    );

  const gap = a.bulletGap + air;
  // Word keeps the larger of two gaps that meet, so the gap above a job or a section is given to the line below it.
  const draw = (block: HouseBlock, above: number, next: boolean, breaks: boolean) => {
    const start = breaks ? { pageBreakBefore: true } : { before: above };
    if (block.kind === "entry") {
      const fits = entryFits(block, a, room),
        detail = block.detail && run((fits ? " | " : "") + block.detail, a.meta, { second: true });
      add(
        [
          run(block.title, a.body, { bold: true }),
          ...(fits && detail ? [detail] : []),
          ...(block.dates ? [run(`\t${block.dates}`, a.meta, { bold: true, second: true })] : []),
        ],
        { ...start, after: fits || !detail ? a.headingToText : 0, keepNext: next || Boolean(!fits && detail), tabStops: [{ type: TabStopType.RIGHT, position: twips(room) }] },
      );
      if (!fits && detail) add([detail], { after: a.headingToText, keepNext: next });
    } else if (block.kind === "bullet")
      add(prose("\u2022\t", block.text, room - house.bulletIndent), {
        ...start,
        after: gap,
        indent: { left: twips(house.bulletIndent), hanging: twips(house.bulletIndent) },
        tabStops: [{ type: TabStopType.LEFT, position: twips(house.bulletIndent) }],
      });
    else if (block.kind === "skill")
      add(
        [
          ...(block.label ? [run(block.label, a.body, { second: true }), run("\t", a.body)] : []),
          ...prose("", block.text, room - (block.label ? column : 0)),
        ],
        {
          ...start,
          after: gap,
          ...(block.label
            ? {
                indent: { left: twips(column), hanging: twips(column) },
                tabStops: [{ type: TabStopType.LEFT, position: twips(column) }],
              }
            : {}),
        },
      );
    else add(prose("", block.text, room), { ...start, after: gap });
  };
  for (const section of model.sections) {
    const first = section.groups[0];
    const breaks = opens === section.id || opens === `${section.id}/${first.itemId}`;
    if (section.title)
      add([run(section.title, a.headingSize, { bold: true })], {
        ...(breaks ? { pageBreakBefore: true } : { before: a.sectionGap + 4 * air }),
        after: a.headingAfter + 0.7 * air,
        heading: true,
        keepNext: true,
        border: { bottom: { style: BorderStyle.SINGLE, size: Math.round(a.rule * 8), space: a.rulePad, color: hex(house.ruleColor) } },
      });
    section.groups.forEach((group, at) =>
      group.blocks.forEach((block, n) => {
        const opening = !n && at > 0 && opens === `${section.id}/${group.itemId}`;
        const above = n
          ? block.kind === "entry"
            ? a.jobGap * house.plainRowGapShare
            : 0
          : at
            ? groupGap(section.groups[at - 1], a, house.plainRowGapShare) + 2.6 * air
            : section.title
              ? 0
              : a.sectionGap;
        draw(block, above, n + 1 < group.blocks.length, opening || (breaks && !section.title && !at && !n));
      }),
    );
  }
  // Word sets the same lines a touch taller: full pages may use the bottom edge every printer can print (as the live file does).
  const full = (pageMap?.pages ?? []).some((page) => (page.contentBounds?.bottom ?? 0) / page.height >= 0.9);
  return new Document({
    ...fileDetails(data.basics.name),
    styles: { default: { document: { run: { font: house.font, size: Math.round(a.body * 2) } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: twips(wide), height: twips(high) },
            margin: {
              top: twips(full ? Math.max(18, a.top - 4) : a.top),
              bottom: twips(full ? 18 : a.bottom),
              left: twips(a.margin),
              right: twips(a.margin),
              header: 0,
              footer: 0,
            },
          },
        },
        children: out,
      },
    ],
  });
}
