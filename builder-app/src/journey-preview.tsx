import { ReadingPage } from "./reading-page";
import { useMemo, useState } from "react";
import type { ResumeData } from "./vendor/schema/resume/data";
import { journeyPreview } from "./sample-resume";
import { Preview } from "./preview";
import { PreviewDialog } from "./preview-dialog";

export function JourneyPreview({
  data,
  lookStep,
  imported = false,
}: {
  data: ResumeData;
  lookStep: boolean;
  imported?: boolean;
}) {
  const preview = useMemo(
    () => (imported ? { data, sampleSections: [] } : journeyPreview(data)),
    [data, imported],
  );
  const options = useMemo(
    () => ({ previewSampleSections: preview.sampleSections }),
    [preview],
  );
  const [open, setOpen] = useState(false);
  const caption = preview.sampleSections.length
    ? "Your resume. Grey text is a sample until you fill it in."
    : "Your resume";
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
        <Preview data={preview.data} options={options} />
        {preview.sampleSections.length > 0 && (
          <p className="preview-note">
            Grey sections are Sample content. They stay out of your downloads.
          </p>
        )}
      </aside>
      <div className="journey-preview-bar">
        <div
          className="page-peek"
          aria-hidden="true"
          onClick={() => setOpen(true)}
        >
          <Preview data={preview.data} options={options} />
        </div>
        <span>{caption}</span>
        <button type="button" onClick={() => setOpen(true)}>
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
          <p className="reading-label">
            Reading view · text wraps to your screen
          </p>
          <ReadingPage data={preview.data} samples={preview.sampleSections} />
          <div className="sheet-pdf">
            <Preview data={preview.data} options={options} />
          </div>
        </PreviewDialog>
      )}
    </>
  );
}
