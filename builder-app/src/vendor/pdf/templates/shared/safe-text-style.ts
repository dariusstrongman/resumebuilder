import type { Style } from "../../forme/style-types";

export const safeTextStyle = {
	fontWeight: 400,
	fontStyle: "normal",
	minWidth: 0,
	maxWidth: "100%",
	flexShrink: 1,
} satisfies Style;
