import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { createResumePdfBlob } from "./export/pdf-document";
import type { ResumeRenderOptions } from "./vendor/pdf/context";
import type { PageMap } from "./vendor/pdf/page-map";

const cache = new Map<string, Promise<Blob>>();
const pageMaps = new WeakMap<Blob, PageMap>();
let serial = Promise.resolve();

export function pageMapOf(blob: Blob) {
  return pageMaps.get(blob);
}

/** Preview and download share the exact same rendered PDF. Only one Forme job runs at a time. */
export function resumePdf(data: ResumeData, options?: ResumeRenderOptions) {
  const key = JSON.stringify([data, options]);
  const hit = cache.get(key);
  if (hit) return hit;
  const result = serial.then(async () => {
    let pageMap: PageMap | undefined;
    const blob = await createResumePdfBlob(data, options, {
      onPageMap: (map) => {
        pageMap = map;
      },
    });
    if (pageMap) pageMaps.set(blob, pageMap);
    return blob;
  });
  cache.set(key, result);
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  serial = result.then(
    () => undefined,
    () => undefined,
  );
  result.catch(() => {
    if (cache.get(key) === result) cache.delete(key);
  });
  return result;
}
