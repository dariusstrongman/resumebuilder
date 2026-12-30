import { GlobalWorkerOptions, PDFWorker } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.mjs?url";
GlobalWorkerOptions.workerSrc = workerUrl;

/** One PDF reader for every preview and card on the page: its file is fetched once, not again at each change. */
let reader: PDFWorker | undefined;
export const pdfReader = () =>
  !reader || reader.destroyed ? (reader = new PDFWorker()) : reader;
