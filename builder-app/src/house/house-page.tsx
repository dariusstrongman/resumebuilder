import type { ReactNode } from "react";
import { Link, Page, Text, View, type Style } from "#react-pdf-renderer";
import { useRender } from "../vendor/pdf/context";
import type { TemplatePageProps } from "../vendor/pdf/document";
import { semanticNodeKeys as keys } from "../vendor/pdf/semantic/node-keys";
import {
  contactRows,
  entryFits,
  groupGap,
  houseModel,
  skillColumn,
  type HouseBlock,
  type HouseGroup,
} from "./blocks";
import { house, houseLayouts, noLoneWord } from "./spec";

/** Points; see `flow` below. */
const KERN = 1.6;

/** The "ATSHack" look: line for line the resume Tailor makes, from the numbers of the live renderer (look-spec.json). */
export function HousePage({ page, pageSize, showHeader, pageNumber }: TemplatePageProps) {
  const data = useRender();
  const { index = house.start, air = 0 } = data.renderOptions.house ?? {};
  const a = houseLayouts[index];
  const wide = pageSize === "A4" ? 595.28 : house.page.w;
  const room = wide - 2 * a.margin;
  const model = houseModel(data, page.main);
  const pageKey = keys.page(pageNumber);
  const column = skillColumn(model, a, room, house.shareOfSkillColumn, house.skillColumnGap);
  // An opened-up page keeps the order of the gaps: bullet, job, section.
  const bulletGap = a.bulletGap + air,
    headingAfter = a.headingAfter + 0.7 * air;
  const text = (size: number, line: number, more: Style = {}): Style => ({
    fontFamily: "Arimo",
    fontSize: size,
    lineHeight: line / size,
    fontWeight: 400,
    color: house.ink,
    ...more,
  });
  const body = text(a.body, a.line);
  const prose = (value: string, width: number) => noLoneWord(value, a.body, width).join("\n");
  const second = { color: house.second };
  // The live file kerns letter pairs, which saves about a third of a percent per line; the same room here breaks lines at the same words.
  const flow: Style = { ...body, flexGrow: 1, flexShrink: 1, flexBasis: 0, marginRight: -KERN };
  const faded = (section: string) =>
    data.renderOptions.previewSampleSections?.includes(section) ? 0.38 : 1;

  const block = (item: HouseBlock, last: boolean, key: number, gap: number): ReactNode => {
    const after = { marginBottom: last ? 0 : gap };
    if (item.kind === "entry") {
      const fits = entryFits(item, a, room);
      const dates = item.dates ? (
        <Text style={text(a.meta, a.line, { ...second, fontWeight: 700, flexShrink: 0, textAlign: "right" })}>
          {item.dates}
        </Text>
      ) : null;
      const detail = (lead: string) => (
        <Text style={text(a.meta, a.line, second)}>{lead + item.detail}</Text>
      );
      return (
        <View key={key} style={after}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", columnGap: 14 }}>
            <Text style={{ ...body, flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
              <Text style={text(a.body, a.line, { fontWeight: 700 })}>{item.title}</Text>
              {fits && item.detail ? detail(" | ") : ""}
            </Text>
            {dates}
          </View>
          {!fits && item.detail ? detail("") : null}
        </View>
      );
    }
    if (item.kind === "bullet")
      return (
        <View key={key} style={{ ...after, flexDirection: "row" }}>
          <Text style={{ ...body, width: house.bulletIndent, flexShrink: 0 }}>{"\u2022"}</Text>
          <Text style={flow}>{prose(item.text, room - house.bulletIndent)}</Text>
        </View>
      );
    if (item.kind === "skill")
      return (
        <View key={key} style={{ ...after, flexDirection: "row" }}>
          {item.label ? (
            <Text style={{ ...body, ...second, width: column, flexShrink: 0, paddingRight: 8 }}>{item.label}</Text>
          ) : null}
          <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0 }}>
            <Text style={{ ...body, marginRight: -KERN }}>{prose(item.text, room - (item.label ? column : 0))}</Text>
          </View>
        </View>
      );
    return (
      <Text key={key} style={{ ...body, ...after, marginRight: -KERN }}>
        {prose(item.text, room)}
      </Text>
    );
  };
  const draw = (group: HouseGroup) => {
    const { blocks } = group;
    const one = (from: number, to: number) =>
      blocks
        .slice(from, to)
        .map((item, n) => block(item, from + n === blocks.length - 1, from + n, item.kind === "entry" ? a.headingToText : bulletGap));
    // A job is never split, unless it is very long: then two lines of it stay on each side.
    if (blocks.length <= house.longJob + 1) return <View wrap={false}>{one(0, blocks.length)}</View>;
    return (
      <>
        <View wrap={false}>{one(0, 3)}</View>
        {blocks.slice(3, -2).map((_, n) => (
          <View key={n} wrap={false}>
            {one(3 + n, 4 + n)}
          </View>
        ))}
        <View wrap={false}>{one(blocks.length - 2, blocks.length)}</View>
      </>
    );
  };
  const tagged = (sectionKey: string, group: HouseGroup, below: number) => {
    const node = group.itemId ? { "data-resume-node": keys.item(keys.sectionItems(sectionKey), group.itemId) } : {};
    return (
      <View key={group.itemId ?? "rows"} {...node} style={{ marginBottom: below }}>
        {draw(group)}
      </View>
    );
  };
  return (
    <Page
      size={pageSize}
      style={{
        fontFamily: "Arimo",
        color: house.ink,
        backgroundColor: "#ffffff",
        paddingHorizontal: a.margin,
        paddingTop: a.top,
        paddingBottom: a.bottom,
      }}
    >
      {showHeader && (
        <View
          wrap={false}
          data-resume-node={keys.header(pageKey)}
          style={{ opacity: faded("basics"), marginBottom: a.sectionGap, alignItems: "center" }}
        >
          <Text style={text(a.nameSize, a.nameLine, { fontWeight: 700, textAlign: "center", marginBottom: a.nameAfter })}>
            {model.name}
          </Text>
          {model.headline ? (
            <Text
              style={text(
                Math.max(8, Math.min(a.titleSize, a.titleSize * (room / Math.max(room, model.headline.length * a.titleSize * 0.7)))),
                a.titleLine,
                { fontWeight: 700, textAlign: "center", marginBottom: a.titleAfter },
              )}
            >
              {model.headline}
            </Text>
          ) : null}
          {contactRows(model.contact, a.contactSize, room - 9).map((row, n) => (
            <View key={n} style={{ flexDirection: "row", justifyContent: "center", marginBottom: n ? 0 : 2 }}>
              {row.map((item, at) => {
                const style = text(a.contactSize, a.contactLine, { ...second, flexShrink: 0 });
                return (
                  <View key={at} style={{ flexDirection: "row", flexShrink: 0 }}>
                    {at ? <Text style={style}>{"\u00a0|\u00a0"}</Text> : null}
                    {item.url ? (
                      <Link src={item.url} style={{ ...style, textDecoration: "none" }}>
                        {item.text}
                      </Link>
                    ) : (
                      <Text style={style}>{item.text}</Text>
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      )}
      {model.sections.map((section, at) => {
        const sectionKey = keys.section(pageKey, section.id);
        const [first, ...rest] = section.groups;
        const below = (n: number) =>
          n === section.groups.length - 1 ? 0 : groupGap(section.groups[n], a, house.plainRowGapShare) + 2.6 * air;
        const heading = section.title ? (
          <View data-resume-node={keys.sectionHeading(sectionKey)} style={{ marginBottom: headingAfter, paddingBottom: a.rulePad, borderBottomWidth: a.rule, borderBottomColor: house.ruleColor }}>
            <Text style={text(a.headingSize, a.headingLine, { fontWeight: 700 })}>{section.title}</Text>
          </View>
        ) : null;
        const whole = first.blocks.length <= house.longJob + 1;
        return (
          <View
            key={section.id}
            data-resume-node={sectionKey}
            style={{ opacity: faded(section.id), marginBottom: at === model.sections.length - 1 ? 0 : a.sectionGap + 4 * air }}
          >
            {whole ? (
              // A heading never stands alone at the bottom of a page.
              <View wrap={false}>
                {heading}
                {tagged(sectionKey, first, below(0))}
              </View>
            ) : (
              <>
                {heading}
                {tagged(sectionKey, first, below(0))}
              </>
            )}
            {rest.map((group, n) => tagged(sectionKey, group, below(n + 1)))}
          </View>
        );
      })}
    </Page>
  );
}
