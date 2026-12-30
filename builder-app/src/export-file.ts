import { titleOf } from "./model";
import type { ResumeData } from "./vendor/schema/resume/data";

/** Draws the PDF or Word file in this browser. The drawing code loads only when a file is asked for. */
export async function resumeFile(
  kind: "PDF" | "DOCX",
  data: ResumeData,
): Promise<Blob> {
  const { resumePdf, pageMapOf, houseOf } = await import("./pdf");
  // The Word file takes its size and page break from the PDF of the same resume.
  const pdf = await resumePdf(data);
  if (kind === "PDF") return pdf;
  const { buildDocx } = await import("./vendor/docx");
  return buildDocx(data, (sectionId) => titleOf(data, sectionId), undefined, {
    house: houseOf(pdf),
    pageMap: pageMapOf(pdf),
  });
}

export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

/** One count per file: which kind, which look, and whether it was the free PDF. No name, no text, no resume id. */
export function countDownload(
  kind: "PDF" | "DOCX",
  look: string,
  free: boolean,
) {
  window.ATSAnalytics?.track("download", {
    tool: "builder",
    file_extension: kind.toLowerCase(),
    price: free ? "free" : "paid",
    look,
  });
}
