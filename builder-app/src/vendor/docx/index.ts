import { normalizeRenderDates } from "../../render-dates";
import type { DocxRenderOptions, SectionTitleResolver } from "./builder";
import type { HouseChoice } from "../../house/spec";
import type { PageMap } from "../pdf/page-map";
import { houseDocument, secondPageStart } from "../../house/docx";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { enforceResumeStyle } from "@reactive-resume/schema/resume/policy";
import { Packer } from "docx";
import { parseResumeData } from "@reactive-resume/schema/resume/data";
import { buildDocument } from "./builder";

/**
 * Builds a DOCX file from resume data and returns it as a Blob. Pass `resolveTitle` to fill in
 * locale-aware section headings (titles are stored empty and resolved at render time).
 */
// oxlint-disable-next-line require-await -- keep synchronous renderer errors on the public Promise rejection path.
export async function buildDocx(
	data: ResumeData,
	resolveTitle?: SectionTitleResolver,
	options?: DocxRenderOptions,
	drawn?: { house?: HouseChoice | undefined; pageMap?: PageMap | undefined },
): Promise<Blob> {
	const ready = normalizeRenderDates(enforceResumeStyle(parseResumeData(data)));
	const doc =
		ready.metadata.template === "atshack"
			? houseDocument(ready, drawn?.house, drawn?.pageMap)
			: buildDocument(ready, resolveTitle, { ...options, opensPageTwo: secondPageStart(drawn?.pageMap) });
	return Packer.toBlob(doc);
}
