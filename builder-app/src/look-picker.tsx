import { useEffect, useMemo, useState } from "react";
import { getDocument } from "pdfjs-dist";
import type { ResumeData } from "./vendor/schema/resume/data";
import { builderTemplates, templateLayouts, type Template } from "./vendor/schema/templates";
import { AccentPicker } from "./accent-picker";
import { sampleResume } from "./sample-resume";
import { resumePdf } from "./pdf";
import { lookPrice, pdfIsFree } from "./offer";
import { PreviewDialog } from "./preview-dialog";
import { pdfReader } from "./pdf-reader";

type Thumbnail = { src: string; text: string };
const thumbnails = new Map<string, Promise<Thumbnail>>();
function sampleThumbnail(look: Template, accent: string) {
  const key = `${look}:${look === "atshack" ? "black" : accent}`;
  const existing = thumbnails.get(key);
  if (existing) return existing;
  const render = (async () => {
    const sample = sampleResume();
    sample.metadata.template = look;
    sample.metadata.design.colors.primary = accent;
    const blob = await resumePdf(sample);
    const task = getDocument({
      data: new Uint8Array(await blob.arrayBuffer()),
      disableFontFace: true,
      worker: pdfReader(),
    });
    try {
      const doc = await task.promise;
      const page = await doc.getPage(1);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, viewport }).promise;
      const text = (await page.getTextContent()).items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
      return { src: canvas.toDataURL("image/png"), text };
    } finally {
      await task.destroy();
    }
  })();
  thumbnails.set(key, render);
  render.catch(() => thumbnails.delete(key));
  return render;
}

/** What we can say about a look: only looks that pass test/read-back.test.mjs carry the line, and only one look is recommended. */
export function LookFacts({ look, price = true }: { look: Template; price?: boolean }) {
  const cost = price ? lookPrice(look) : "";
  return (
    <span className="look-facts">
      {templateLayouts[look].atsSafe && (
        <span className="ats-line">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m3 8.5 3.2 3.2L13 5" />
          </svg>
          ATS-friendly: one column, real text
        </span>
      )}
      {cost && <span className="look-price" data-free={pdfIsFree(look) || undefined}>{cost}</span>}
      {look === "atshack" && <strong className="recommended">Recommended <span>by ATSHack</span></strong>}
    </span>
  );
}

export function SamplePage({
  look,
  accent,
  still = false,
}: {
  look: Template;
  accent: string;
  /** The landing page: the saved picture (public/samples) is already the real output, so the PDF engine (4 MB) is not loaded to redraw it. */
  still?: boolean;
}) {
  const [result, setResult] = useState<Thumbnail>();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (still) return;
    let current = true;
    setResult(undefined);
    setError(false);
    sampleThumbnail(look, accent).then(
      (value) => {
        if (current) setResult(value);
      },
      () => {
        if (current) setError(true);
      },
    );
    return () => {
      current = false;
    };
  }, [look, accent, still]);
  return (
    <div
      className={`sample-page ${result || still ? "" : "skeleton"}`}
      aria-busy={!result && !error && !still}
    >
      {result ? (
        <img
          src={result.src}
          alt={`Sample ${look} resume: ${result.text}`}
          data-sample-look={look}
        />
      ) : !error ? (
        <img
          src={`${import.meta.env.BASE_URL}samples/${look}.png`}
          alt={`Sample ${look} resume: Alex Morgan`}
          data-sample-look={look}
        />
      ) : (
        <span role="status">
          {error
            ? "Sample unavailable. You can still choose this look."
            : "Preparing sample..."}
        </span>
      )}
    </div>
  );
}

export function LookPicker({
  data,
  onChange,
  compact = false,
  price = true,
}: {
  data: ResumeData;
  compact?: boolean;
  /** False once this resume is paid for or covered: then no card names a price. */
  price?: boolean;
  onChange: (look: Template, accent: string) => void;
}) {
  const accent = data.metadata.design.colors.primary;
  const [colors, setColors] = useState<Record<string, string>>({});
  const [bigger, setBigger] = useState<Template>();
  const [position, setPosition] = useState(0);
  const names = useMemo(
    () => Object.fromEntries(builderTemplates.map((t) => [t.id, t.name])),
    [],
  );
  const colorFor = (look: Template) => colors[look] || accent;
  return (
    <>
      {!compact && (
        <div className="look-position" aria-live="polite">
          {position + 1} of 4{" "}
          <span aria-hidden="true">
            {builderTemplates.map((t, i) => (
              <i key={t.id} data-active={i === position} />
            ))}
          </span>
        </div>
      )}
      <div
        className="journey-templates"
        role="group"
        aria-label="Resume looks"
        onScroll={(e) => {
          const host = e.currentTarget;
          const cards = [...host.children] as HTMLElement[];
          let nearest = 0;
          cards.forEach((card, i) => {
            if (
              Math.abs(
                card.offsetLeft - cards[0].offsetLeft - host.scrollLeft,
              ) <
              Math.abs(
                cards[nearest].offsetLeft -
                  cards[0].offsetLeft -
                  host.scrollLeft,
              )
            )
              nearest = i;
          });
          setPosition(nearest);
        }}
      >
        {builderTemplates.map((look) => (
          <article
            key={look.id}
            className="template-card"
            data-selected={data.metadata.template === look.id}
          >
            <div className="look-card-top">
              <h2>{look.name}</h2>
              {data.metadata.template === look.id && (
                <span className="selected-tick" aria-label="Selected">
                  ✓
                </span>
              )}
            </div>
            <p>{look.description}</p>
            <LookFacts look={look.id} price={price} />
            <span className="sample-label">Sample</span>
            <button
              type="button"
              className="select-look"
              aria-label={compact ? look.name : `Use ${look.name} look`}
              aria-pressed={data.metadata.template === look.id}
              onClick={() => onChange(look.id, colorFor(look.id))}
            >
              <div className="thumbnail">
                <SamplePage look={look.id} accent={colorFor(look.id)} />
              </div>
            </button>
            <div className="swatch-space">
              {!compact && look.id === "atshack" && (
                <p className="monochrome-note">Black and white only.</p>
              )}
              {!compact && look.id !== "atshack" && (
                <AccentPicker
                  label={`${look.name} accent`}
                  value={colorFor(look.id)}
                  onChange={(hex) => {
                    setColors((c) => ({ ...c, [look.id]: hex }));
                    onChange(look.id, hex);
                  }}
                />
              )}
            </div>
            <div className="look-card-actions">
              {!compact && (
                <button
                  type="button"
                  className="use-look"
                  aria-pressed={data.metadata.template === look.id}
                  onClick={() => onChange(look.id, colorFor(look.id))}
                >
                  {data.metadata.template === look.id
                    ? "Selected"
                    : "Use this look"}
                </button>
              )}
              <button
                type="button"
                className="see-bigger"
                aria-label={`See ${look.name} bigger`}
                onClick={() => setBigger(look.id)}
              >
                See it bigger
              </button>
            </div>
          </article>
        ))}
      </div>
      {bigger && (
        <PreviewDialog
          title={`${names[bigger]} - Sample`}
          onClose={() => setBigger(undefined)}
        >
          <div className="large-sample">
            <SamplePage look={bigger} accent={colorFor(bigger)} />
          </div>
          <div className="dialog-actions">
            <span>Sample · Alex Morgan is a fictional person.</span>
            <button
              type="button"
              className="primary"
              onClick={() => {
                onChange(bigger, colorFor(bigger));
                setBigger(undefined);
              }}
            >
              Use this look
            </button>
          </div>
        </PreviewDialog>
      )}
    </>
  );
}
