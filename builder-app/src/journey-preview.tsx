import { ReadingPage } from "./reading-page";
import { useMemo, useState, type ReactNode } from "react";
import type { ResumeData } from "./vendor/schema/resume/data";
import { journeyPreview } from "./sample-resume";
import { Preview } from "./preview";
import { PreviewDialog } from "./preview-dialog";
import type { PageChoiceValue } from "./page-choice";

export function JourneyPreview({
  data,
  lookStep,
  showSamples = true,
  onPageFill,
  barNote,
  barLine,
  onPageChoiceChange,
}: {
  data: ResumeData;
  lookStep: boolean;
  showSamples?: boolean;
  onPageFill?: (fill: number) => void;
  /** Phone strip: a line that replaces the caption (step 9 blocked-download reason, next to the sticky Download). */
  barNote?: string;
  /** Phone strip: a calm line with its own link that takes the caption's place. */
  barLine?: ReactNode;
  onPageChoiceChange?: (choice: PageChoiceValue) => void;
}) {
  const preview = useMemo(
    () => (showSamples ? journeyPreview(data) : { data, sampleSections: [] }),
    [data, showSamples],
  );
  const options = useMemo(
    () => preview.sampleSections.length
      ? { previewSampleSections: preview.sampleSections }
      : undefined,
    [preview.sampleSections],
  );
  // Drop the old PDF immediately when the draft replaces its sample content.
  const previewKey = preview.sampleSections.length ? "sample" : "draft";
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"page" | "reading">("page");
  const caption = preview.sampleSections.length
    ? "Grey text is a sample to replace."
    : "Looks like this when downloaded";
  const show = () => {
    setView("page");
    setOpen(true);
  };
  return (
    <>
      <aside
        className={`journey-live ${lookStep ? "look-step-preview" : ""}`}
        aria-label="Live resume preview"
      >
        <div className="live-preview-heading">
          <h2>Your resume</h2>
          <p>{caption}</p>
        </div>
        <Preview
          key={previewKey}
          data={preview.data}
          options={options}
          onPageFill={onPageFill}
          onPageChoiceChange={onPageChoiceChange}
        />
        {preview.sampleSections.length > 0 && (
          <p className="preview-note">
            Grey sections are Sample content. They stay out of your downloads.
          </p>
        )}
      </aside>
      <div className="journey-preview-bar">
        {barNote ? (
          <svg className="bar-note-icon" viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="10" cy="10" r="10" />
            <path d="M10 5v6.2" fill="none" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="10" cy="14.6" r="1.3" className="bar-note-dot" />
          </svg>
        ) : (
          <div className="page-peek" aria-hidden="true" onClick={show}>
            <Preview
              key={previewKey}
              data={preview.data}
              options={options}
              decorative
            />
          </div>
        )}
        <span className={barNote ? "bar-note" : undefined} role={barNote ? "status" : undefined}>
          {barNote || barLine || caption}
        </span>
        <button type="button" onClick={show}>
          Preview
        </button>
      </div>
      {open && (
        <PreviewDialog
          title="Resume preview"
          sheet
          onClose={() => setOpen(false)}
        >
          <p className="sheet-caption">{caption}</p>
          <div
            className="sheet-view-tabs"
            role="group"
            aria-label="Preview view"
          >
            <button
              type="button"
              aria-pressed={view === "page"}
              onClick={() => setView("page")}
            >
              Page
            </button>
            <button
              type="button"
              aria-pressed={view === "reading"}
              onClick={() => setView("reading")}
            >
              Reading
            </button>
          </div>
          {view === "reading" ? (
            <>
              <p className="reading-label">
                Reading view · text wraps to your screen
              </p>
              <ReadingPage
                data={preview.data}
                samples={preview.sampleSections}
              />
            </>
          ) : (
            <div className="sheet-pdf">
              <Preview
                key={previewKey}
                data={preview.data}
                options={options}
                onPageChoiceChange={onPageChoiceChange}
              />
            </div>
          )}
        </PreviewDialog>
      )}
    </>
  );
}
