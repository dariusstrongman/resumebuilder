import type { PageMap } from "@reactive-resume/pdf/page-map";
import type { HouseChoice } from "../house/spec";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { createResumePdfBlob } from "@reactive-resume/pdf/browser";

export type RenderInput = {
  data: ResumeData;
  renderOptions?:
    import("../vendor/pdf/context").ResumeRenderOptions | undefined;
  fontMirrorUrl?: string | undefined;
};
export type Rendered = {
  blob: Blob;
  pageMap: PageMap | undefined;
  house: HouseChoice | undefined;
  lostCharacters: string[] | undefined;
};

/** One render with its page map and lost characters; runs in the PDF worker, or on the main thread without one. */
export async function renderResumePdf({
  data,
  renderOptions,
  fontMirrorUrl,
}: RenderInput): Promise<Rendered> {
  let pageMap: PageMap | undefined;
  let house: HouseChoice | undefined;
  let lostCharacters: string[] | undefined;
  const blob = await createResumePdfBlob({
    data,
    renderOptions,
    fontMirrorUrl,
    onPageMap: (map) => {
      pageMap = map;
    },
    onHouse: (choice) => {
      house = choice;
    },
    onLostCharacters: (characters) => {
      lostCharacters = characters;
    },
  });
  return { blob, pageMap, house, lostCharacters };
}
