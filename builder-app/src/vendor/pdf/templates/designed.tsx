import { houseLayouts } from "../../../house-layouts";
import { fitContactText } from "./shared/contact";
import type { TemplatePageProps } from "../document";
import type { TemplateStyleSlots } from "./shared/types";
import { Page, Text, View, Svg } from "#react-pdf-renderer";
import { useRender } from "../context";
import { semanticNodeKeys } from "../semantic/node-keys";
import { TemplateProvider } from "./shared/context";
import { filterSections } from "./shared/filtering";
import { Section } from "./shared/sections";
import { useTemplateBase } from "./shared/template-base";

// Four original compositions share the same sequential section renderer.
// Decorative vectors contain no text and produce no image or font glyphs.
const contactPaths = [
  '<rect x="2" y="4" width="16" height="12" rx="1"/><path d="m2 4 8 6 8-6"/>',
  '<path d="M5 2 2 5c0 7 6 13 13 13l3-3-4-3-2 2a12 12 0 0 1-6-6l2-2Z"/>',
  '<path d="M10 18s6-6 6-10a6 6 0 0 0-12 0c0 4 6 10 6 10Z"/><circle cx="10" cy="8" r="2"/>',
  '<path d="m8 6 3-3a4 4 0 0 1 6 6l-3 3M6 8l-3 3a4 4 0 0 0 6 6l3-3M7 13l6-6"/>',
];

export function DesignedPage({
  page,
  pageSize,
  showHeader,
  pageNumber,
}: TemplatePageProps) {
  const data = useRender();
  const { metadata, basics, renderOptions } = data;
  const { base, metrics } = useTemplateBase();
  const look = metadata.template;
  const house = look === "atshack";
  const modern = look === "modern";
  const executive = look === "executive";
  const bold = look === "bold";
  const a = houseLayouts[renderOptions.houseLayout ?? 2];
  const accent = house ? "#000000" : metadata.design.colors.primary;
  const ink = house ? "#000000" : "#111111";
  const faded = (section: string) =>
    renderOptions.previewSampleSections?.includes(section) ? 0.38 : 1;
  const styles: TemplateStyleSlots = {
    ...base,
    heading: {
      ...base.heading,
      fontFamily: executive ? "Newsreader" : metadata.typography.body.fontFamily,
      fontSize: house ? a.body : 11.5,
      lineHeight: house ? a.lh : 1.25,
      color: executive || house ? ink : accent,
    },
    section: { rowGap: house ? a.h2a : 7 },
    sectionHeading: {
      fontSize: house ? a.body : executive ? 11.5 : bold ? 14 : 11.5,
      letterSpacing: executive ? 1.1 : house ? 0 : 0.4,
      textTransform: house || executive ? "uppercase" : "none",
    },
    sectionHeadingContainer:
      modern || house
        ? {
            borderBottomWidth: house ? 0.6 : 0.7,
            borderBottomColor: house ? "#9a9a9a" : accent,
            paddingBottom: house ? 2 : 3,
            marginBottom: 0,
          }
        : executive ? {borderBottomWidth: 0.5, borderBottomColor: accent, paddingBottom: 4} : {borderLeftWidth: 4, borderLeftColor: accent, borderBottomWidth: 0.5, borderBottomColor: accent, paddingLeft: 8, paddingVertical: 2},
    sectionItems: { rowGap: house ? a.job : executive ? 18 : 14 },
    item: { rowGap: house ? 0 : 4 },
    small: { fontSize: metadata.typography.body.fontSize },
    ...(house ? {
      text: { ...base.text, fontSize: a.body, lineHeight: a.lh },
      richParagraph: { ...base.richParagraph, fontSize: a.body, lineHeight: a.lh },
      // Carlito's advances differ slightly from the engine's Calibri. Match its
      // ragged-right bullet breaks without changing the measured content gutter.
      richListItemContent: { ...base.richListItemContent, fontSize: a.body, lineHeight: a.lh, letterSpacing: -0.03 },
      richListItemMarker: { ...base.richListItemMarker, fontSize: a.body, lineHeight: a.lh, width: 10 },
      richListItemRow: { ...base.richListItemRow, columnGap: 4 },
    } : {}),
    ...(!house ? {
      richListItemMarker: { ...base.richListItemMarker, fontFamily: bold ? "Arimo" : modern ? "Carlito" : metadata.typography.body.fontFamily, width: 8, fontSize: metadata.typography.body.fontSize, lineHeight: 1.35, color: ink },
      richListItemRow: { ...base.richListItemRow, columnGap: 4.96 },
    } : {}),
    // Titles precede dates, organizations, descriptions, then the next entry.
    splitRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "nowrap",
      alignItems: "baseline",
      columnGap: 12,
    },
    div: { rowGap: house ? 0 : 2 },
  };
  const contact = [
    basics.email,
    basics.phone,
    basics.location,
    fitContactText(basics.website.label || basics.website.url),
    ...basics.customFields.map((f) => fitContactText(f.text)),
  ]
    .map((value, icon) => ({ value, icon }))
    .filter((c) => c.value);
  return (
    <Page
      size={pageSize}
      style={{
        ...base.page,
        color: ink,
        paddingHorizontal: metrics.page.paddingHorizontal,
        paddingVertical: metrics.page.paddingVertical,
        rowGap: house ? a.h2b : (executive ? metrics.sectionGap + 14 : bold ? metrics.sectionGap + 8 : metrics.sectionGap + 2) + (metadata.page.format === "a4" ? 8 : 0),
      }}
    >
      <TemplateProvider
        pageNodeKey={semanticNodeKeys.page(pageNumber)}
        styles={styles}
        colors={{ foreground: ink, background: "#ffffff", primary: accent }}
      >
        {showHeader && (
          <View
            wrap={false}
            data-resume-node={semanticNodeKeys.header(
              semanticNodeKeys.page(pageNumber),
            )}
            style={{
              opacity: faded("basics"),
              
              ...(modern
                ? {
                    backgroundColor: accent,
                    paddingHorizontal: metrics.page.paddingHorizontal,
                    paddingTop: metrics.page.paddingVertical,
                    paddingBottom: 18,
                    marginLeft: -metrics.page.paddingHorizontal,
                    marginRight: -metrics.page.paddingHorizontal,
                    marginTop: -metrics.page.paddingVertical,
                  }
                : {}),
              ...(bold
                ? {
                    borderLeftColor: accent,
                    borderLeftWidth: 7,
                    paddingLeft: 17,
                    paddingVertical: 5,
                  }
                : {}),
              ...(house ? { alignItems: "center", paddingBottom: a.top, marginBottom: 0, textAlign: "center" } : {}),
              rowGap: house ? 0 : 6,
            }}
          >
            <Text
              style={{
                fontFamily: house ? "Gelasio" : executive ? "Newsreader" : metadata.typography.body.fontFamily,
                fontWeight: 700,
                fontSize: house ? a.h1 : executive ? 34 : bold ? 30 : 28,
                lineHeight: house ? 1.1 : 1.12,
                // Gelasio/Georgia share advances; compensate their different ascender metrics.
                marginTop: house ? a.h1 * 0.05 : 0,
                marginBottom: house ? 4 - a.h1 * 0.05 : 0,
                letterSpacing: 0,
                color: modern ? "#ffffff" : ink,
              }}
            >
              {basics.name}
            </Text>
            {basics.headline && (
              <Text
                style={{
                  fontSize: house ? a.body : 11,
                  lineHeight: house ? a.lh : 1.35,
                  marginBottom: house ? 4 : 0,
                  textTransform: house ? "uppercase" : "none",
                  fontWeight: 400,
                  color: house ? "#444444" : modern ? "#ffffff" : ink,
                }}
              >
                {basics.headline}
              </Text>
            )}
            {house ? (
              <View
                style={{
                  alignSelf: "stretch",
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  marginBottom: 1,
                }}
              >
                {contact.map(({ value }, index) => (
                  <Text
                    key={index}
                    wrap={false}
                    style={{ flexShrink: 0, fontSize: a.body, lineHeight: a.lh }}
                  >
                    {index < contact.length - 1 ? value + " | " : value}
                  </Text>
                ))}
              </View>
            ) : <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 0,
                rowGap: 5,
              }}
            >
              {contact.map(({ value, icon }, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    flexShrink: 0,
                    alignItems: "center",
                    columnGap: 0,
                  }}
                >
                  <View style={{ flexDirection: "row", flexShrink: 0, alignItems: "center", columnGap: 5 }}>
                  {bold && (
                    <Svg
                      aria-hidden="true"
                      width={10}
                      height={10}
                      viewBox="0 0 20 20"
                      content={`<g fill="none" stroke="${accent}" stroke-width="1.6" stroke-linejoin="round">${contactPaths[icon] || contactPaths[3]}</g>`}
                    />
                  )}
                  <Text
                    wrap={false}
                    style={{
                      flexShrink: 0,
                      fontSize: 10,
                      fontWeight: 400,
                      color: modern ? "#ffffff" : ink,
                    }}
                  >
                    {value}
                  </Text>
                  </View>
                  {index < contact.length - 1 && <>
                    <View style={{ width: 8 }} />
                    <Text style={{ fontSize: 10, color: modern ? "#ffffff" : ink }}>{"\u00b7"}</Text>
                    <View style={{ width: 8 }} />
                  </>}
                </View>
              ))}
            </View>
            }
            {modern && <Svg width={32} height={2} viewBox="0 0 32 2" content={'<rect width="32" height="2" fill="#FFB547"/>'} style={{ marginTop: 2 }} />}
            {executive && (
              <View
                style={{
                  width: 42,
                  borderBottomWidth: 2,
                  borderBottomColor: accent,
                  marginTop: 8,
                  marginBottom: 1,
                }}
              />
            )}
          </View>
        )}
        {filterSections(page.main, data).map((section) => (
          <View key={section} style={{ opacity: faded(section) }}>
            <Section section={section} placement="main" />
          </View>
        ))}
      </TemplateProvider>
    </Page>
  );
}
