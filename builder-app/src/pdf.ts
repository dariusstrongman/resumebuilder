import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { createResumePdfBlob } from "./export/pdf-document";
import type { ResumeRenderOptions } from "./vendor/pdf/context";

const cache = new Map<string, Promise<Blob>>();
let serial = Promise.resolve();
/** Preview and download share the exact same rendered PDF. Only one Forme job runs at a time. */
export function resumePdf(data: ResumeData, options?: ResumeRenderOptions) {
  const key = JSON.stringify([data, options]);
  const hit = cache.get(key);
  if (hit) return hit;
  const result = serial.then(() => createResumePdfBlob(data, options));
  cache.set(key, result);
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  serial = result.then(
    () => undefined,
    () => undefined,
  );
  result.catch(() => {
    cache.delete(key);
  });
  return result;
}
