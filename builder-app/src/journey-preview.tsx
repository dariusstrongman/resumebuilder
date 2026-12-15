import { ReadingPage } from "./reading-page";
import { useMemo, useState } from "react";
import type { ResumeData } from "./vendor/schema/resume/data";
import { journeyPreview } from "./sample-resume";
import { Preview } from "./preview";
import { PreviewDialog } from "./preview-dialog";
import type { PageChoiceValue } from "./page-choice";

export function JourneyPreview({
  data,
  lookStep,
  imported = false,
  onPageFill,
  barNote,
  onPageChoiceChange,
}: {
  data: ResumeData;
  lookStep: boolean;
  imported?: boolean;
  onPageFill?: (fill: number) => void;
  /** Phone strip: a line that replaces the caption (step 9 blocked-download reason, next to the sticky Download). */
  barNote?: string;
  onPageChoiceChange?: (choice: PageChoiceValue) => void;
}) {
  const preview = useMemo(
    () => (imported ? { data, sampleSections: [] } : journeyPreview(data)),
    [data, imported],
  );
  const options = useMemo(
    () => preview.sampleSections.length
      ? { previewSampleSections: preview.sampleSections }
      : undefined,
    [preview.sampleSections],
  );
  // Drop the previous PDF immediately when its sample skills no longer apply.
  const sampleSkillsKey = preview.sampleSections.includes("skills")
    ? preview.data.sections.skills.items[0].keywords.join("|")
    : "";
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
          key={sampleSkillsKey}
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
              key={sampleSkillsKey}
              data={preview.data}
              options={options}
            />
          </div>
        )}
        <span className={barNote ? "bar-note" : undefined} role={barNote ? "status" : undefined}>
          {barNote || caption}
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
                key={sampleSkillsKey}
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
