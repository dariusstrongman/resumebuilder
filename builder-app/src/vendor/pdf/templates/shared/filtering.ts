import type { CustomSectionType, Summary } from "@reactive-resume/schema/resume/data";

type HiddenItem = {
	hidden: boolean;
	[key: string]: unknown;
};

type TitleBackedSectionType = Exclude<CustomSectionType, "summary" | "cover-letter">;

type ItemSectionLike<T extends HiddenItem = HiddenItem> = {
	hidden: boolean;
	items: T[];
};

type CustomSectionLike = ItemSectionLike & {
	id: string;
	type?: string;
};

type FilterableData = {
	summary: Pick<Summary, "hidden" | "content">;
	sections: Partial<Record<string, ItemSectionLike>>;
	customSections: CustomSectionLike[];
};

const primaryTitleFields = {
	profiles: "network",
	experience: "company",
	education: "school",
	projects: "name",
	skills: "name",
	languages: "language",
	interests: "name",
	awards: "title",
	certifications: "title",
	publications: "title",
	volunteer: "organization",
	references: "name",
} satisfies Record<TitleBackedSectionType, string>;

const isItemSection = (section: unknown): section is ItemSectionLike => {
	return typeof section === "object" && section !== null && "items" in section;
};

const isSummarySection = (section: unknown): section is Summary => {
	return typeof section === "object" && section !== null && "content" in section;
};

const hasText = (value: unknown): value is string => {
	return typeof value === "string" && value.trim().length > 0;
};

const getPrimaryTitleField = (sectionType?: string): string | undefined => {
	return primaryTitleFields[sectionType as TitleBackedSectionType];
};

const hasValidPrimaryTitle = (item: HiddenItem, sectionType?: string): boolean => {
	if (sectionType === "experience") return hasText(item.company) || hasText(item.position) || hasText(item.description);
	if (sectionType === "education") return hasText(item.school) || hasText(item.degree) || hasText(item.area);
	if (sectionType === "skills") return hasText(item.name) || (Array.isArray(item.keywords) && item.keywords.some(hasText));
	const titleField = getPrimaryTitleField(sectionType);

	if (!titleField) return true;

	return hasText((item as Record<string, unknown>)[titleField]);
};

const hasVisibleExperienceRole = (role: unknown): boolean => {
	return typeof role === "object" && role !== null && hasText((role as { position?: unknown }).position);
};

const filterExperienceRoles = <T extends HiddenItem>(item: T, sectionType?: string): T => {
	if (sectionType !== "experience") return item;

	const roles = (item as { roles?: unknown }).roles;

	if (!Array.isArray(roles)) return item;

	const visibleRoles = roles.filter(hasVisibleExperienceRole);
	const position = (item as { position?: unknown }).position;
	const repeatsRole = hasText(position) && visibleRoles.some((role) => role.position.trim() === position.trim());

	if (visibleRoles.length === roles.length && !repeatsRole) return item;

	return { ...item, roles: visibleRoles, ...(repeatsRole ? { position: "" } : {}) } as T;
};

export const filterItems = <T extends HiddenItem>(items: T[], sectionType?: string): T[] => {
	const visibleItems: T[] = [];

	for (const item of items) {
		if (item.hidden || !hasValidPrimaryTitle(item, sectionType)) continue;
		visibleItems.push(filterExperienceRoles(item, sectionType));
	}

	return visibleItems;
};

export const hasVisibleItems = (section: ItemSectionLike, sectionType?: string): boolean => {
	return !section.hidden && filterItems(section.items, sectionType).length > 0;
};

/** Rich text that shows at least one character once tags and spaces are gone. */
export const hasRichText = (html: string): boolean =>
	html.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/gi, " ").trim().length > 0;

export const isVisibleSummary = (summary: Pick<Summary, "hidden" | "content">): boolean => {
	// 12-21: "<p></p>" (an import with no summary) has no text, so no empty Summary heading is drawn.
	return !summary.hidden && hasRichText(summary.content);
};

const getSectionForFiltering = (sectionId: string, data: FilterableData) => {
	if (sectionId === "summary") return data.summary;

	return data.sections[sectionId] ?? data.customSections.find((section) => section.id === sectionId);
};

const getSectionTypeForFiltering = (sectionId: string, section: unknown): string | undefined => {
	if (sectionId === "summary") return "summary";

	if (typeof section === "object" && section !== null && "type" in section) {
		const type = (section as { type?: unknown }).type;

		if (typeof type === "string") return type;
	}

	return sectionId;
};

export const isSectionVisible = (sectionId: string, data: FilterableData): boolean => {
	const section = getSectionForFiltering(sectionId, data);
	const sectionType = getSectionTypeForFiltering(sectionId, section);

	if (!section) return false;
	if (isSummarySection(section)) return isVisibleSummary(section);
	if (isItemSection(section)) return hasVisibleItems(section, sectionType);

	return false;
};

export const filterSections = (sectionIds: string[], data: FilterableData): string[] => {
	return sectionIds.filter((sectionId) => isSectionVisible(sectionId, data));
};
