import { ATSFriendlyError } from "./friendly-error";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  getDocument,
  TextLayer,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import { pdfReader } from "./pdf-reader";
import type { ResumeData } from "@reactive-resume/schema/resume/data";
import { pageMapOf, resumePdf } from "./pdf";
import {
  inflateBox,
  nodesForTarget,
  overflowLines,
  sameBlock,
  scrollTopToReveal,
  targetForNode,
  type BlockTarget,
} from "./block-target";
import { entriesOf, entryTitle, titleOf } from "./model";
import { PageChoice } from "./page-choice-control";
import { pageChoiceNote, type PageChoiceValue } from "./page-choice";
import type { ResumeRenderOptions } from "./vendor/pdf/context";
import type { PageMap, PageMapNode } from "./vendor/pdf/page-map";
/** A page drawn out of sight. The visible page takes it over in one step, so nothing flashes while it is drawn. */
type DrawnPage = { canvas: HTMLCanvasElement; layer: HTMLDivElement; text: string; fill: number; width: number };

async function drawPage(doc: PDFDocumentProxy, pageNumber: number, width: number): Promise<DrawnPage> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width * ratio);
  canvas.height = Math.round(viewport.height * ratio);
  const [content] = await Promise.all([
    page.getTextContent(),
    page.render({ canvas, viewport, transform: [ratio, 0, 0, ratio, 0, 0] }).promise,
  ]);
  const layer = document.createElement("div");
  layer.style.setProperty("--scale-factor", String(viewport.scale));
  layer.style.setProperty("--total-scale-factor", String(viewport.scale));
  await new TextLayer({ container: layer, textContentSource: content, viewport }).render();
  const words = content.items.filter((item) => "str" in item && item.str.trim());
  const bottom = Math.min(
    page.view[3],
    ...words.map((item) => ("transform" in item ? item.transform[5] : page.view[3])),
  );
  return {
    canvas,
    layer,
    width,
    text: content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
    fill: words.length ? (page.view[3] - bottom) / (page.view[3] - page.view[1]) : 0,
  };
}

/** Work shorter than this is not announced: a word that comes and goes reads as a fault. */
const QUIET_MS = 400;

export function Preview({
  data,
  options,
  onPageFill,
  onPageChoiceChange,
  highlight,
  flashKey,
  onSelectBlock,
  decorative = false,
}: {
  data: ResumeData;
  options?: ResumeRenderOptions;
  onPageFill?: (fill: number) => void;
  onPageChoiceChange?: (choice: PageChoiceValue) => void;
  highlight?: BlockTarget | null;
  flashKey?: number;
  onSelectBlock?: (target: BlockTarget) => void;
  /** A hidden copy of the preview (the small peek): it must not be a stop for the keyboard. */
  decorative?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const scrollRequest = useRef<
    (BlockTarget & { flashKey?: number; handled: boolean }) | null
  >(null);
  const [rendered, setRendered] = useState<{
    doc: PDFDocumentProxy;
    task: ReturnType<typeof getDocument>;
    pageMap?: PageMap;
    data: ResumeData;
    options?: ResumeRenderOptions;
    pages: DrawnPage[];
  }>();
  const doc = rendered?.doc;
  const [failed, setFailed] = useState<{
    data: ResumeData;
    options?: ResumeRenderOptions;
    message: string;
  }>();
  // Worked out, not set by an effect: an update after every key never got its turn while keys came without a pause, and React
  // stopped the page after 50 of them (error #185) and lost a letter.
  const isNow = (made?: { data: ResumeData; options?: ResumeRenderOptions }) =>
    made?.data === data && made.options === options;
  const error = isNow(failed) ? failed!.message : "";
  const loading = !error && !isNow(rendered);
  const [zoom, setZoom] = useState<number | "fit" | "whole">("fit");
  const [width, setWidth] = useState(600);
  const [height, setHeight] = useState(600);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const pageWidth = data.metadata.page.format === "letter" ? 816 : 794;
  const pageHeight = data.metadata.page.format === "letter" ? 1056 : 1123;
  const scale =
    typeof zoom === "number"
      ? zoom / 100
      : Math.min(
          1,
          width / pageWidth,
          zoom === "whole" ? height / pageHeight : 1,
        );
  const [retry, setRetry] = useState(0);
  const [slow, setSlow] = useState(false);
  const wide = useRef(0);
  wide.current = pageWidth * scale;
  useEffect(
    () => () => {
      if (rendered) void rendered.task.destroy();
    },
    [rendered],
  );
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      setWidth(
        Math.max(
          1,
          entries[0].contentRect.width -
            (element.closest(".page-peek, .preview-sheet") ? 0 : 16),
        ),
      );
      setHeight(Math.max(1, entries[0].contentRect.height - 24));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | undefined;
    let task: ReturnType<typeof getDocument> | undefined;
    let published = false;
    const announce = setTimeout(() => setSlow(true), QUIET_MS);
    const timer = setTimeout(
      async () => {
        try {
          const blob = await resumePdf(data, options);
          if (cancelled) return;
          task = getDocument({
            data: new Uint8Array(await blob.arrayBuffer()),
            disableFontFace: true,
            worker: pdfReader(),
          });
          loaded = await task.promise;
          if (cancelled) {
            await task.destroy();
            return;
          }
          const doc = loaded,
            width = wide.current;
          const pages = await Promise.all(
            Array.from({ length: doc.numPages }, (_, i) => drawPage(doc, i + 1, width)),
          );
          if (cancelled) {
            await task.destroy();
            return;
          }
          published = true;
          setRendered({ doc, task, pageMap: pageMapOf(blob), data, options, pages });
          setFailed(undefined);
          setSlow(false);
          clearTimeout(announce);
        } catch (e) {
          if (!cancelled) {
            setFailed({
              data,
              options,
              message: ATSFriendlyError(e, "preview"),
            });
            setSlow(false);
            clearTimeout(announce);
          }
        }
      },
      rendered ? 150 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
      clearTimeout(announce);
      if (task && !published) void task.destroy();
    };
  }, [data, options, retry]);
  const choice = data.pageChoice === 2 ? 2 : 1;
  // The note belongs to the page that is shown, so it stays while the next one is drawn and changes with it.
  const shownChoice = (rendered?.data ?? data).pageChoice === 2 ? 2 : 1;
  const body = (rendered?.data ?? data).metadata.typography.body;
  const overLines = overflowLines(
    rendered?.pageMap,
    shownChoice,
    body.fontSize * body.lineHeight,
  );
  const choiceNote =
    onPageChoiceChange && !error && doc
      ? pageChoiceNote(shownChoice, doc.numPages, overLines)
      : "";
  const highlighted =
    highlight && rendered?.pageMap
      ? nodesForTarget(rendered.pageMap, highlight)
      : [];
  const [firstNode] = highlighted;
  const firstPage = firstNode && rendered?.pageMap?.pages[firstNode.page];
  const sectionId = highlight?.sectionId;
  const itemId = highlight?.itemId;
  useEffect(() => {
    if (sectionId === undefined) {
      scrollRequest.current = null;
      return;
    }
    const block = { sectionId, itemId };
    let request = scrollRequest.current;
    if (
      !request ||
      !sameBlock(request, block) ||
      request.flashKey !== flashKey
    ) {
      request = { ...block, flashKey, handled: false };
      scrollRequest.current = request;
    }
    if (request.handled) return;

    const scroller = host.current;
    if (!scroller) return;
    if (!scroller.getClientRects().length) {
      request.handled = true;
      return;
    }
    // A new target can arrive before its page map. Scroll once when its box is available.
    if (!firstNode || !firstPage) return;
    const figure = scroller.querySelectorAll(".pdf-page")[firstNode.page];
    if (!figure) return;
    request.handled = true;

    const pageBox = figure.getBoundingClientRect();
    const scaleY = pageBox.height / firstPage.height;
    const viewTop = scroller.scrollTop;
    const viewHeight = scroller.clientHeight;
    const hostTop = scroller.getBoundingClientRect().top + scroller.clientTop;
    const pageTop = viewTop + pageBox.top - hostTop;
    const top = scrollTopToReveal(
      pageTop + firstNode.y * scaleY,
      firstNode.height * scaleY,
      viewTop,
      viewHeight,
      16,
    );
    if (top === null) return;
    const scrollTop = Math.min(top, scroller.scrollHeight - viewHeight);
    if (scrollTop === viewTop) return;
    scroller.scrollTo({
      top: scrollTop,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [sectionId, itemId, flashKey, firstNode, firstPage]);

  return (
    <section className="preview-panel" aria-label="Resume preview">
      <div className="preview-toolbar">
        <div className="preview-toolbar-start">
          <span className="preview-status" role="status" aria-live="polite" data-testid="preview-status">
            {error
              ? "Preview failed"
              : slow || (loading && !doc)
                ? "Updating..."
                : doc
                  ? `${doc.numPages} page${doc.numPages === 1 ? "" : "s"} · ${data.metadata.page.format === "letter" ? "Letter" : "A4"}`
                  : ""}
          </span>
          {onPageChoiceChange && (
            <PageChoice choice={choice} onChange={onPageChoiceChange} />
          )}
        </div>
        <div className="zoom">
          <button
            type="button"
            onClick={() => setZoom(Math.max(20, scale * 100 - 10))}
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setZoom("fit")}
            aria-label="Fit page"
            aria-pressed={zoom === "fit"}
          >
            Fit
          </button>
          <span className="zoom-percent" aria-label="Current zoom">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            aria-label="Whole page"
            aria-pressed={zoom === "whole"}
            onClick={() => setZoom("whole")}
          >
            Whole page
          </button>
          <button
            type="button"
            onClick={() => setZoom(Math.min(200, scale * 100 + 10))}
            aria-label="Zoom in"
          >
            +
          </button>
        </div>
      </div>
      {choiceNote && (
        <div className="page-choice-note" role="status">{choiceNote}</div>
      )}
      {error && (
        <div role="alert" className="error">
          {error}{" "}
          <button type="button" onClick={() => { setFailed(undefined); setRetry((n) => n + 1); }}>
            Retry preview
          </button>
        </div>
      )}
      <div
        ref={host}
        className="artboards"
        {...(decorative
          ? {}
          : {
              tabIndex: 0,
              role: "region",
              "aria-label": "Resume preview pages (arrow keys scroll)",
            })}
        aria-busy={loading}
        data-testid="artboards"
        data-scale={scale}
        onTouchStart={(event) => {
          if (event.touches.length === 2) {
            const a = event.touches[0],
              b = event.touches[1];
            pinch.current = {
              distance: Math.hypot(
                a.clientX - b.clientX,
                a.clientY - b.clientY,
              ),
              zoom: scale * 100,
            };
          }
        }}
        onTouchMove={(event) => {
          if (event.touches.length === 2 && pinch.current) {
            const a = event.touches[0],
              b = event.touches[1];
            const distance = Math.hypot(
              a.clientX - b.clientX,
              a.clientY - b.clientY,
            );
            setZoom(
              Math.min(
                200,
                Math.max(
                  20,
                  (pinch.current.zoom * distance) / pinch.current.distance,
                ),
              ),
            );
          }
        }}
        onTouchEnd={() => {
          pinch.current = null;
        }}
      >
        {!doc && !error && (
          <p className="preview-loading">Rendering your resume...</p>
        )}
        {doc &&
          Array.from({ length: doc.numPages }, (_, i) => (
            <PdfPage
              key={i}
              doc={doc}
              drawn={rendered?.pages[i]}
              pageNumber={i + 1}
              width={pageWidth * scale}
              onPageFill={i === 0 ? onPageFill : undefined}
              page={rendered?.pageMap?.pages[i]}
              blocks={
                onSelectBlock && rendered?.pageMap
                  ? rendered.pageMap.nodes.filter((node) => node.page === i)
                  : []
              }
              data={rendered?.data ?? data}
              highlighted={highlighted.filter((node) => node.page === i)}
              flashKey={flashKey}
              onSelectBlock={onSelectBlock}
            />
          ))}
      </div>
    </section>
  );
}

function PdfPage({
  doc,
  drawn,
  pageNumber,
  width,
  onPageFill,
  page,
  blocks,
  data,
  highlighted,
  flashKey,
  onSelectBlock,
}: {
  doc: PDFDocumentProxy;
  drawn?: DrawnPage;
  pageNumber: number;
  width: number;
  onPageFill?: (fill: number) => void;
  page?: PageMap["pages"][number];
  blocks: PageMapNode[];
  data: ResumeData;
  highlighted: PageMapNode[];
  flashKey?: number;
  onSelectBlock?: (target: BlockTarget) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  // The size follows the zoom at once and never waits for the drawing.
  const size = {
    width,
    height: width * (page ? page.height / page.width : 1.2941),
  };
  const show = (next: DrawnPage) => {
    const element = canvas.current;
    if (!element || !layer.current) return;
    element.width = next.canvas.width;
    element.height = next.canvas.height;
    element.getContext("2d")?.drawImage(next.canvas, 0, 0);
    layer.current.replaceChildren(...[...next.layer.childNodes].map((node) => node.cloneNode(true)));
    layer.current.style.cssText = next.layer.style.cssText;
    onPageFill?.(next.fill);
  };
  useLayoutEffect(() => {
    if (drawn) show(drawn);
  }, [drawn]);
  useEffect(() => {
    // Zoom: the shown page is scaled right away, then replaced by a sharp one.
    if (!drawn || Math.abs(drawn.width - width) < 0.5) return;
    let cancelled = false;
    drawPage(doc, pageNumber, width)
      .then((next) => {
        if (!cancelled) show(next);
      })
      .catch((e) => {
        if (!cancelled)
          console.error("PDF page failed", e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [doc, drawn, pageNumber, width]);
  const scaleX = page ? size.width / page.width : 1;
  const scaleY = page ? size.height / page.height : 1;
  const box = ({ x, y, width, height }: PageMapNode) => ({
    left: x * scaleX,
    top: y * scaleY,
    width: width * scaleX,
    height: height * scaleY,
  });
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
      {/* Tab order follows the page while CSS places items above their sections. */}
      {page &&
        onSelectBlock &&
        blocks
          .toSorted((a, b) => a.y - b.y || a.x - b.x)
          .map((node) => (
            <button
              key={node.key}
              type="button"
              className={`pdf-block-hit pdf-block-${node.kind}`}
              style={box(node)}
              aria-label={blockLabel(data, node)}
              onClick={() => onSelectBlock(targetForNode(node))}
            />
          ))}
      {page &&
        highlighted.map((node) => {
          const block = box(node);
          const padX = 8;
          const padY = 6;
          const highlight = inflateBox(block, size, padX, padY);
          return (
            <div
              key={`${node.key}-${flashKey ?? "active"}`}
              aria-hidden="true"
              className={`pdf-block-highlight ${flashKey === undefined ? "pdf-block-active" : "pdf-block-flash"}`}
              style={highlight}
            >
              {/* Paint with full padding so page-edge clipping cannot move the ring onto the text. */}
              <div
                className="pdf-block-highlight-ring"
                style={{
                  left: block.left - padX - highlight.left,
                  top: block.top - padY - highlight.top,
                  width: block.width + 2 * padX,
                  height: block.height + 2 * padY,
                }}
              />
            </div>
          );
        })}
      <figcaption className="sr-only" data-testid="preview-text">
        {drawn?.text ?? ""}
      </figcaption>
    </figure>
  );
}

function blockLabel(data: ResumeData, node: PageMapNode) {
  if (node.kind === "header") return "Edit contact details";
  const section = titleOf(data, node.sectionId);
  const item =
    node.kind === "item"
      ? entriesOf(data, node.sectionId).find(
          (entry) => entry.id === node.itemId,
        )
      : undefined;
  return item ? `Edit ${section}: ${entryTitle(item)}` : `Edit ${section}`;
}
