import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  TextLayer,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import pdfjsWorkerUrl from "pdfjs-dist/build/pdf.worker.mjs?url";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { resumePdf } from "./pdf";
import type { ResumeRenderOptions } from "./vendor/pdf/context";
GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export function Preview({
  data,
  options,
}: {
  data: ResumeData;
  options?: ResumeRenderOptions;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState<{
    doc: PDFDocumentProxy;
    task: ReturnType<typeof getDocument>;
  }>();
  const doc = rendered?.doc;
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(100);
  const [width, setWidth] = useState(600);
  const [retry, setRetry] = useState(0);
  useEffect(
    () => () => {
      if (rendered) void rendered.task.destroy();
    },
    [rendered],
  );
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) =>
      setWidth(
        Math.max(
          1,
          entries[0].contentRect.width -
            (element.closest(".page-peek, .preview-sheet") ? 0 : 16),
        ),
      ),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | undefined;
    let task: ReturnType<typeof getDocument> | undefined;
    let published = false;
    setLoading(true);
    setError("");
    const timer = setTimeout(
      async () => {
        try {
          const blob = await resumePdf(data, options);
          if (cancelled) return;
          task = getDocument({
            data: new Uint8Array(await blob.arrayBuffer()),
            disableFontFace: true,
          });
          loaded = await task.promise;
          if (cancelled) {
            await task.destroy();
            return;
          }
          published = true;
          setRendered({ doc: loaded, task });
          setLoading(false);
        } catch (e) {
          if (!cancelled) {
            setError(e instanceof Error ? e.message : String(e));
            setLoading(false);
          }
        }
      },
      rendered ? 150 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (task && !published) void task.destroy();
    };
  }, [data, options, retry]);
  return (
    <section className="preview-panel" aria-label="Resume preview">
      <div className="preview-toolbar">
        <span role="status" aria-live="polite" data-testid="preview-status">
          {error
            ? "Preview failed"
            : loading
              ? "Updating preview..."
              : `${doc?.numPages ?? 1} page${doc?.numPages === 1 ? "" : "s"} · ${data.metadata.page.format === "letter" ? "Letter" : "A4"}`}
        </span>
        <div className="zoom">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(50, z - 10))}
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom(100)}
            aria-label="Fit page"
          >
            {zoom === 100
              ? "Fit"
              : `${Math.round((width / (data.metadata.page.format === "letter" ? 816 : 794)) * zoom)}%`}
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(200, z + 10))}
            aria-label="Zoom in"
          >
            +
          </button>
        </div>
      </div>
      {error && (
        <div role="alert" className="error">
          {error}{" "}
          <button type="button" onClick={() => setRetry((n) => n + 1)}>
            Retry preview
          </button>
        </div>
      )}
      <div
        ref={host}
        className="artboards"
        aria-busy={loading}
        data-testid="artboards"
      >
        {!doc &&
          !error &&
          (options?.previewSampleSections?.length === 5 ? (
            <img
              className="initial-sample"
              style={{ width }}
              src={`${import.meta.env.BASE_URL}samples/${data.metadata.template}.png`}
              alt="Sample resume: Alex Morgan"
            />
          ) : (
            <p className="preview-loading">Rendering your resume...</p>
          ))}
        {doc &&
          Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage
              key={`${doc.fingerprints[0]}-${i}`}
              doc={doc}
              pageNumber={i + 1}
              width={(width * zoom) / 100}
            />
          ))}
      </div>
    </section>
  );
}

function PdfPage({
  doc,
  pageNumber,
  width,
}: {
  doc: PDFDocumentProxy;
  pageNumber: number;
  width: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width, height: width * 1.414 });
  const [text, setText] = useState("");
  useEffect(() => {
    let cancelled = false;
    let task:
      | ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>
      | undefined;
    let textLayer: TextLayer | undefined;
    async function draw() {
      const page = await doc.getPage(pageNumber);
      if (cancelled || !canvas.current || !layer.current) return;
      const viewport = page.getViewport({
        scale: width / page.getViewport({ scale: 1 }).width,
      });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const element = canvas.current;
      element.width = Math.round(viewport.width * ratio);
      element.height = Math.round(viewport.height * ratio);
      setSize({ width: viewport.width, height: viewport.height });
      task = page.render({
        canvas: element,
        viewport,
        transform: [ratio, 0, 0, ratio, 0, 0],
      });
      await task.promise;
      if (cancelled) return;
      const content = await page.getTextContent();
      if (cancelled) return;
      setText(
        content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
      );
      layer.current.replaceChildren();
      layer.current.style.setProperty("--scale-factor", String(viewport.scale));
      layer.current.style.setProperty(
        "--total-scale-factor",
        String(viewport.scale),
      );
      textLayer = new TextLayer({
        container: layer.current,
        textContentSource: content,
        viewport,
      });
      await textLayer.render();
    }
    draw().catch((e) => {
      if (!cancelled)
        console.error(
          "PDF page failed",
          e instanceof Error ? e.message : String(e),
        );
    });
    return () => {
      cancelled = true;
      task?.cancel();
      textLayer?.cancel();
    };
  }, [doc, pageNumber, width]);
  return (
    <figure
      className="pdf-page"
      style={size}
      aria-label={`Resume page ${pageNumber}`}
    >
      <canvas
        ref={canvas}
        style={size}
        aria-label={`Resume page ${pageNumber} canvas`}
      />
      <div ref={layer} className="textLayer" />
      <figcaption className="sr-only" data-testid="preview-text">
        {text}
      </figcaption>
    </figure>
  );
}
