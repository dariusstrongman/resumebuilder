type WebsiteDisplay = {
	url: string;
	label?: string | undefined;
};

type CustomFieldLink = {
	link?: string | undefined;
};

const MAX_CONTACT_TEXT = 90;

/**
 * B-007: one unbroken word (a pasted tracking link) cannot wrap, so it ran off the page. A printed link longer than
 * the line (about 90 characters) is shown without "https://www." and, if still too long, cut with "..."; the link itself is unchanged.
 */
export const fitContactText = (text: string): string => {
	if (text.length <= MAX_CONTACT_TEXT || /\s/.test(text)) return text;
	const short = text.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
	return short.length <= MAX_CONTACT_TEXT ? short : `${short.slice(0, MAX_CONTACT_TEXT - 3)}...`;
};

export const getWebsiteDisplayText = (website: WebsiteDisplay): string => {
	const label = website.label?.trim();

	return fitContactText(label || website.url);
};

export const getCustomFieldLinkUrl = (field: CustomFieldLink): string | undefined => {
	const link = field.link?.trim();

	return link || undefined;
};
