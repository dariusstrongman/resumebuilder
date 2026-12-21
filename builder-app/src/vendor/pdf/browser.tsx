import { housePageTarget } from "../../page-choice";
import { normalizeRenderDates } from "../../render-dates";
import { houseLayouts, housePresetOrder } from "../../house-layouts";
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
	onLostCharacters,
	...input
}: CreateResumePdfBlobOptions): Promise<Blob> => {
	const data = normalizeRenderDates(enforceResumeStyle(parseResumeData(input.data)));
	const ready = Promise.all([loadEngine(), loadFontPreparer()]);
	// A failed engine download surfaces from the render; this only keeps it from being reported unhandled.
	ready.catch(() => undefined);
	let result = await renderResume(
		{
			renderSerializedDocWithLayout: async (document) => {
				await ready;
				return forme.renderSerializedDocWithLayout(document);
			},
			prepareFont: async (bytes, text) => (await ready)[1](bytes, text),
		},
		{ ...input, data },
	);
    if (data.metadata.template === "atshack") {
      // The same nine house presets as resume-core. Fitting never cuts the user's writing.
      const extent = (r: typeof result) => {
        const pages = r.layout.pages;
        const p = pages[pages.length - 1];
        let bottom = 0;
        const visit = (e: (typeof p.elements)[number]) => {
          if (e.kind === "Text") bottom = Math.max(bottom, e.y + e.height);
          for (const c of e.children) visit(c);
        };
        for (const e of p.elements) visit(e);
        return { pages: pages.length, fill: (bottom - 54) / (p.height - 108) };
      };
      // PAGE_CHOICE (12-10 rule, 12-21 fix): the person's page pick decides the target, 1 page unless 2 pages was picked.
      // It used to be "however many pages the first render took", so a long import was spread out to 2 pages on a 1-page pick.
      const wanted = housePageTarget(input.data);
      let thin: typeof result | undefined;
      for (const index of housePresetOrder(wanted)) {
        const preset = houseLayouts[index];
        data.metadata.typography.body.fontSize = preset.body;
        data.metadata.typography.body.lineHeight = preset.lh;
        const candidate = await renderResume({
          renderSerializedDocWithLayout: async document => { await ready; return forme.renderSerializedDocWithLayout(document); },
          prepareFont: async (bytes, text) => (await ready)[1](bytes, text),
        }, { ...input, data, renderOptions: { ...input.renderOptions, houseLayout: index } });
        const e = extent(candidate);
        // 2 pages picked: a second page with only a few lines on it reads worse than one full page, so it is kept only as
        // the fallback while tighter presets are tried for a clean 1 page (the page note then says there is not enough for two).
        if (wanted === 2 && e.pages === 2 && e.fill < 0.15) { thin ??= candidate; continue; }
        if (e.pages <= wanted) { result = candidate; thin = undefined; break; }
        if (index === 8) result = candidate; // nothing fit: the tightest one, and the page note says how far over it is
      }
      if (thin) result = thin;
    }

	assertPdfFonts(result, input.fontMirrorUrl);
	const { pdf, pageMap, warnings } = result;
	onPageMap?.(pageMap);
	const lost = lostCharacters(warnings);
	if (lost) onLostCharacters?.(lost);
	return new Blob([pdf as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
};
