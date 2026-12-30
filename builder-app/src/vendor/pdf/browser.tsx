import { housePageTarget } from "../../page-choice";
import { normalizeRenderDates } from "../../render-dates";
import { fitHouse, pageFills } from "../../house/fit";
import { houseModel, longHeadings } from "../../house/blocks";
import { houseLayouts, type HouseChoice } from "../../house/spec";
import { enforceResumeStyle } from "@reactive-resume/schema/resume/policy";
import type { ResumeRenderOptions } from "./context";
import type { PageMap } from "./page-map";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import type { Template } from "@reactive-resume/schema/templates";
import wasmUrl from "@formepdf/core/pkg-web/forme_bg.wasm?url";
import * as forme from "@formepdf/core/worker";
import subsetWasmUrl from "harfbuzzjs/dist/harfbuzz-subset.wasm?url";
import { parseResumeData } from "@reactive-resume/schema/resume/data";
import { createFontPreparer, createFontSubsetter } from "./forme/font-subset";
import { loadFonts } from "./forme/fonts";
import { assertPdfFonts, lostCharacters, renderResume, resumeFontRequests } from "./forme/render";

export type CreateResumePdfBlobOptions = {
	data: ResumeData;
	fontMirrorUrl?: string | undefined;
	template?: Template | undefined;
	renderOptions?: ResumeRenderOptions | undefined;
	/** Receives the header, section and item boxes of this render (see `page-map.ts`). */
	onPageMap?: ((pageMap: PageMap) => void) | undefined;
	/** The size the ATSHack look was drawn at, so the Word file uses the same one. */
	onHouse?: ((choice: HouseChoice) => void) | undefined;
	/**
	 * Receives the characters no font in the resume could draw (`"₹" (U+20B9)`), which print as "?"; empty when
	 * Forme didn't name them. Not called when every character rendered.
	 */
	onLostCharacters?: ((characters: string[]) => void) | undefined;
};

// Fonts cut to each document's characters and encoded once: whole CJK faces, which Forme encodes byte by byte on
// every render, made each render of a CJK resume take seconds (#3593). If harfbuzz can't load, fonts go whole.
let fontPreparer: Promise<ReturnType<typeof createFontPreparer>> | undefined;
const loadFontPreparer = () =>
	(fontPreparer ??= fetch(subsetWasmUrl)
		.then((response) => response.arrayBuffer())
		.then(createFontSubsetter)
		.catch(() => null)
		.then(createFontPreparer));

// The engine downloads with the first PDF, not with the app, and while that PDF's fonts download.
let engine: Promise<unknown> | undefined;
const loadEngine = () =>
	(engine ??= forme.init(wasmUrl).catch((error: unknown) => {
		// A failed download may succeed next time.
		engine = undefined;
		throw error;
	}));

/**
 * Starts downloading the engine and a resume's fonts, so they arrive while the caller prepares the rest of its
 * render (section titles in its language); the render then finds them cached.
 */
export const preloadResumePdf = (data: ResumeData, fontMirrorUrl?: string) => {
	loadEngine().catch(() => undefined);
	void loadFontPreparer();
	void loadFonts(resumeFontRequests(parseResumeData(data)), undefined, fontMirrorUrl);
};

export const createResumePdfBlob = async ({
	onPageMap,
	onHouse,
	onLostCharacters,
	...input
}: CreateResumePdfBlobOptions): Promise<Blob> => {
	const data = normalizeRenderDates(enforceResumeStyle(parseResumeData(input.data)));
	const ready = Promise.all([loadEngine(), loadFontPreparer()]);
	// A failed engine download surfaces from the render; this only keeps it from being reported unhandled.
	ready.catch(() => undefined);
	const engineOf = {
		renderSerializedDocWithLayout: async (document: Record<string, unknown>) => {
			await ready;
			return forme.renderSerializedDocWithLayout(document);
		},
		prepareFont: async (bytes: Uint8Array, text: string) => (await ready)[1](bytes, text),
	};
	const draw = (more: Partial<ResumeRenderOptions> = {}) =>
		renderResume(engineOf, { ...input, data, renderOptions: { ...input.renderOptions, ...more } });
	let result: Awaited<ReturnType<typeof renderResume>>;
	if (data.metadata.template === "atshack") {
		// Fitting never cuts the user's writing. The Word file is drawn with the same choice (house/docx.ts).
		const model = houseModel(data, data.metadata.layout.pages.flatMap((page) => page.main)),
			wide = data.metadata.page.format === "a4" ? 595.28 : 612;
		const fitted = await fitHouse((house) => draw({ house }), housePageTarget(input.data), (index) => longHeadings(model, houseLayouts[index], wide));
		result = fitted.result;
		onHouse?.(fitted.choice);
	} else {
		result = await draw();
		// A job moves to the next page whole; when that would leave a hole on page 1, it may stand on both pages.
		if (result.pageMap.pages.length > 1 && pageFills(result)[0] < 0.7) result = await draw({ splitEntries: true });
	}

	assertPdfFonts(result, input.fontMirrorUrl);
	const { pdf, pageMap, warnings } = result;
	onPageMap?.(pageMap);
	const lost = lostCharacters(warnings);
	if (lost) onLostCharacters?.(lost);
	return new Blob([pdf as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
};
