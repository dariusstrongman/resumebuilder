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
  const classic = look === "classic";
  const modern = look === "modern";
  const executive = look === "executive";
  const bold = look === "bold";
  const accent = classic ? "#000000" : metadata.design.colors.primary;
  const ink = classic ? "#000000" : "#111111";
  const faded = (section: string) =>
    renderOptions.previewSampleSections?.includes(section) ? 0.38 : 1;
  const styles: TemplateStyleSlots = {
    ...base,
    heading: {
      ...base.heading,
      fontFamily: metadata.typography.body.fontFamily,
      fontSize: 11.5,
      lineHeight: 1.25,
      color: executive || classic ? ink : accent,
    },
    section: { rowGap: 7 },
    sectionHeading: {
      fontSize: executive ? 10.5 : 11.5,
      letterSpacing: executive ? 0.8 : classic ? 0.8 : 0.4,
      textTransform: executive ? "uppercase" : "none",
    },
    sectionHeadingContainer:
      modern || classic
        ? {
            borderBottomWidth: classic ? 0.5 : 0.7,
            borderBottomColor: accent,
            paddingBottom: 5,
            marginBottom: 2,
          }
        : {},
    sectionItems: { rowGap: executive ? 18 : 14 },
    item: { rowGap: 5 },
    small: { fontSize: metadata.typography.body.fontSize },
    // Titles precede dates, organizations, descriptions, then the next entry.
    splitRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      flexWrap: "wrap",
      alignItems: "baseline",
      columnGap: 12,
    },
    div: { rowGap: 4 },
  };
  const contact = [
    basics.email,
    basics.phone,
    basics.location,
    basics.website.label || basics.website.url,
    ...basics.customFields.map((f) => f.text),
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
        rowGap: executive ? metrics.sectionGap + 7 : metrics.sectionGap + 2,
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
              ...(executive ? { paddingTop: 22 } : {}),
              ...(modern
                ? {
                    backgroundColor: accent,
                    padding: 22,
                    marginLeft: 0,
                    marginRight: 0,
                    marginTop: 0,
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
              ...(classic
                ? {
                    borderBottomColor: "#000000",
                    borderBottomWidth: 1,
                    paddingBottom: 15,
                  }
                : {}),
              rowGap: 8,
            }}
          >
            <Text
              style={{
                fontFamily: executive
                  ? "Tinos"
                  : metadata.typography.body.fontFamily,
                fontWeight: 700,
                fontSize: executive ? 34 : bold ? 30 : 28,
                lineHeight: 1.12,
                letterSpacing: classic ? 0.3 : 0,
                color: modern ? "#ffffff" : ink,
              }}
            >
              {basics.name}
            </Text>
            {basics.headline && (
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: 400,
                  color: modern ? "#ffffff" : ink,
                }}
              >
                {basics.headline}
              </Text>
            )}
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 13,
                rowGap: 5,
              }}
            >
              {contact.map(({ value, icon }, index) => (
                <View
                  key={index}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    columnGap: 5,
                  }}
                >
                  {bold && (
                    <Svg
                      width={10}
                      height={10}
                      viewBox="0 0 20 20"
                      content={`<g fill="none" stroke="${accent}" stroke-width="1.6" stroke-linejoin="round">${contactPaths[icon] || contactPaths[3]}</g>`}
                    />
                  )}
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: 400,
                      color: modern ? "#ffffff" : ink,
                    }}
                  >
                    {value}
                  </Text>
                </View>
              ))}
            </View>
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
