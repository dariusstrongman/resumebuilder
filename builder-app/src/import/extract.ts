import { unzipSync, strFromU8 } from "fflate";
import { isBulletLine, joinWrappedText } from "./fallback-parser";

// J04: word joiners, zero-width spaces, byte-order marks and soft hyphens are invisible in Word but the PDF font cannot
// draw them (dates read "Mar 2021 ?-? Present"), so they are removed before the text is read.
export const normalizeSourceWhitespace = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u2060\u200b\ufeff\u00ad]/g, "");

export async function extractPdf(bytes: Uint8Array) {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  const { default: worker } =
    await import("pdfjs-dist/build/pdf.worker.mjs?url");
  GlobalWorkerOptions.workerSrc = worker;
  const task = getDocument({ data: bytes, useSystemFonts: false });
  try {
    const pdf = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.filter(
        (item) => "str" in item && item.str.trim(),
      );
      const rows: {
        y: number;
        height: number;
        items: { x: number; end: number; text: string }[];
      }[] = [];
      for (const item of items) {
        if (!("str" in item)) continue;
        const [, , , , x, y] = item.transform;
        const height = Math.abs(item.height) || 10;
        let row = rows.find(
          (r) => Math.abs(r.y - y) <= Math.min(2.5, height * 0.22),
        );
        if (!row) {
          row = { y, height, items: [] };
          rows.push(row);
        }
        row.height = Math.max(row.height, height);
        row.items.push({ x, end: x + item.width, text: item.str });
      }
      rows.sort((a, b) => b.y - a.y);
      const lines: string[] = [];
      rows.forEach((row, i) => {
        if (
          i &&
          rows[i - 1].y - row.y >
            Math.max(rows[i - 1].height, row.height) * 1.65
        )
          lines.push("");
        row.items.sort((a, b) => a.x - b.x);
        let line = "";
        row.items.forEach((item, j) => {
          const previous = row.items[j - 1];
          const gap = previous ? item.x - previous.end : 0;
          const separator =
            previous && !/\s$/.test(line) && !/^\s/.test(item.text)
              ? gap > row.height * 1.5
                ? "  "
                : gap > row.height * 0.08
                  ? " "
                  : ""
              : "";
          line += separator + item.text;
        });
        lines.push(line);
      });
      pages.push(lines.join("\n"));
    }
    const text = normalizeSourceWhitespace(pages.join("\n\n"));
    if (!text.trim())
      throw new Error(
        "This PDF has no readable text layer. It may be scanned. Please paste your resume text instead.",
      );
    return text;
  } finally {
    await task.destroy();
  }
}

export function extractDocx(bytes: Uint8Array) {
  // Only XML is read. Relationships, external URLs and embedded files are never opened.
  const files = unzipSync(bytes, {
    filter: (entry) =>
      /^word\/(?:document|header\d*|footer\d*)\.xml$/.test(entry.name),
  });
  if (!files["word/document.xml"])
    throw new Error(
      "This Word file could not be read. Save it as .docx again, or paste your text.",
    );
  const readPart = (bytes: Uint8Array) => {
    const doc = new DOMParser().parseFromString(
      strFromU8(bytes),
      "application/xml",
    );
    if (doc.getElementsByTagName("parsererror").length)
      throw new Error(
        "This Word file could not be read. Please paste your text instead.",
      );
    const paragraph = (p: Element) => {
      const walk = (node: Node): string => {
        if (node.nodeType !== Node.ELEMENT_NODE) return "";
        const el = node as Element;
        if (el.localName === "t") return el.textContent || "";
        if (el.localName === "tab") return "  ";
        if (["br", "cr"].includes(el.localName)) return "\n";
        return Array.from(el.childNodes).map(walk).join("");
      };
      const text = walk(p);
      const numbered = p.getElementsByTagNameNS("*", "numPr").length > 0;
      if (!numbered && !isBulletLine(text)) return text;
      const parts = text.split("\n").map((part) => part.trim()).filter(Boolean);
      return parts.length ? (numbered ? "- " : "") + parts.reduce(joinWrappedText) : "";
    };
    const blocks = (el: Element): string[] => {
      if (el.localName === "p") return [paragraph(el)];
      if (el.localName === "tr")
        return [
          Array.from(el.children)
            .filter((c) => c.localName === "tc")
            .map((c) => Array.from(c.children).flatMap(blocks).join("\n"))
            .join(" | "),
        ];
      return Array.from(el.children).flatMap(blocks);
    };
    return blocks(doc.documentElement).join("\n");
  };
  const parts = [
    "word/document.xml",
    ...Object.keys(files)
      .filter((p) => p !== "word/document.xml")
      .sort(),
  ];
  return normalizeSourceWhitespace(
    parts.map((part) => readPart(files[part])).join("\n\n"),
  );
}

export async function extractResumeFile(file: File) {
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  if (extension === "doc")
    throw new Error(
      "Please save your .doc file as .docx or PDF, or paste your text.",
    );
  if (extension !== "pdf" && extension !== "docx")
    throw new Error("Choose a PDF or Word (.docx) file, or paste your text.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  try {
    return extension === "pdf" ? await extractPdf(bytes) : extractDocx(bytes);
  } catch (e) {
    if (e instanceof Error && /paste|scanned|save/i.test(e.message)) throw e;
    throw new Error(
      "We could not read this file. Try saving it again, or paste your resume text.",
    );
  }
}
