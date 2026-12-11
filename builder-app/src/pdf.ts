import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { createResumePdfBlob } from "./export/pdf-document";

let lastKey = "";
let last: Promise<Blob> | undefined;
let serial = Promise.resolve();
/** Preview and download share the exact same rendered PDF. Only one Forme job runs at a time. */
export function resumePdf(data: ResumeData) {
  const key = JSON.stringify(data);
  if (key === lastKey && last) return last;
  lastKey = key;
  const result = serial.then(() => createResumePdfBlob(data));
  last = result;
  serial = result.then(
    () => undefined,
    () => undefined,
  );
  result.catch(() => {
    if (last === result) {
      last = undefined;
      lastKey = "";
    }
  });
  return result;
}
