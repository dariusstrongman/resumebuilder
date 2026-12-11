import { useEffect, useRef, useState } from "react";
import { BrandHeader } from "./journey";
import { id } from "./model";
import type { ResumeStore } from "./store";
import { IMPORT_LIMIT, LIMIT_MESSAGE, validateSource } from "./import/config";
import { extractResumeFile } from "./import/extract";
import { mapImportedResume } from "./import/map";
import { sortResumeText } from "./import/sort";

export function ImportScreen({ store }: { store: ResumeStore }) {
  const [tab, setTab] = useState<"file" | "text">("file");
  const [file, setFile] = useState<File>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      generation.current++;
      controller.current?.abort();
    },
    [],
  );
  const switchTab = (next: "file" | "text") => {
    generation.current++;
    controller.current?.abort();
    setBusy("");
    setTab(next);
    setError("");
  };
  const chooseFile = (selected?: File) => {
    setError("");
    setFile(undefined);
    if (!selected) return;
    if (/\.doc$/i.test(selected.name)) {
      setError(
        "Please save your .doc file as .docx or PDF, or paste your text.",
      );
      return;
    }
    if (!/\.(pdf|docx)$/i.test(selected.name)) {
      setError("Choose a PDF or Word (.docx) file, or paste your text.");
      return;
    }
    setFile(selected);
  };
  const read = async () => {
    if (busy) return;
    const at = ++generation.current;
    controller.current = new AbortController();
    setError("");
    try {
      let source = text;
      if (tab === "file") {
        if (!file)
          throw new Error(
            "Choose a PDF or Word file first, or switch to Paste text.",
          );
        setBusy("Reading file...");
        source = await extractResumeFile(file);
        if (at !== generation.current) return;
        // Keep extracted text available for trimming or recovery without rereading the file.
        setText(source);
      }
      validateSource(source);
      setBusy("Sorting into sections...");
      const result = await sortResumeText(source, {
        signal: controller.current.signal,
      });
      if (at !== generation.current) return;
      const newId = id();
      await store.save(newId, {
        name: result.resume.name || "My resume",
        data: mapImportedResume(result.resume),
        journey: {
          step: 0,
          experience: "",
          jobIndex: 0,
          educationIndex: 0,
          bulletIndex: 0,
          source: "import",
          sortedOnDevice: result.onDevice,
        },
      });
      if (at === generation.current) location.hash = `/start/${newId}`;
    } catch (e) {
      if (at === generation.current)
        setError(
          e instanceof Error
            ? e.message
            : "Please try again, or paste your text.",
        );
    } finally {
      if (at === generation.current) setBusy("");
    }
  };
  return (
    <div className="journey-shell">
      <BrandHeader store={store} />
      <main className="import-main">
        <a href="#">Back to start</a>
        <section className="journey-card import-card">
          <p className="eyebrow">Start with your own words</p>
          <h1>Upload my resume</h1>
          <p>
            Bring your current resume. Then check each section and choose your
            look.
          </p>
          <div
            className="import-tabs"
            role="tablist"
            aria-label="Resume source"
          >
            {(
              [
                ["file", "Upload PDF or Word"],
                ["text", "Paste text"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                id={`tab-${value}`}
                aria-selected={tab === value}
                aria-controls={`panel-${value}`}
                tabIndex={tab === value ? 0 : -1}
                onClick={() => switchTab(value)}
                onKeyDown={(event) => {
                  if (
                    ["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                      event.key,
                    )
                  ) {
                    event.preventDefault();
                    const next =
                      event.key === "Home"
                        ? "file"
                        : event.key === "End"
                          ? "text"
                          : tab === "file"
                            ? "text"
                            : "file";
                    switchTab(next);
                    document.getElementById(`tab-${next}`)?.focus();
                  }
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "file" ? (
              <>
                <div
                  className={`import-drop ${dragging ? "dragging" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (!busy) chooseFile(e.dataTransfer.files[0]);
                  }}
                >
                  {file ? (
                    <div className="file-chip">
                      <span aria-hidden="true">▤</span>
                      <span>
                        <span>{file.name}</span>
                        <small>{(file.size / 1024).toFixed(1)} KB</small>
                      </span>
                      <button
                        type="button"
                        aria-label="Remove file"
                        disabled={!!busy}
                        onClick={() => chooseFile()}
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <p>Drop your PDF or Word file here</p>
                  )}
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => fileInput.current?.click()}
                  >
                    Choose file
                  </button>
                  <input
                    ref={fileInput}
                    type="file"
                    hidden
                    accept=".pdf,.docx"
                    aria-label="Choose resume file"
                    onChange={(e) => {
                      chooseFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <p className="import-hint">
                    PDF or .docx, up to about 5 pages.
                  </p>
                </div>
                <p className="import-hint">Text limit: 15,000 characters.</p>
                <p className="import-privacy">
                  We read your file in your browser. The text (not the file) is
                  sent to our server once to sort it into sections. We do not
                  keep it.
                </p>
              </>
            ) : (
              <>
                <label className="field">
                  <span>Your resume text</span>
                  <textarea
                    aria-label="Your resume text"
                    aria-describedby="import-count import-text-privacy"
                    rows={12}
                    value={text}
                    disabled={!!busy}
                    onChange={(e) => {
                      setText(e.target.value);
                      setError("");
                    }}
                  />
                </label>
                <p id="import-count" className="import-hint" aria-live="polite">
                  {text.length.toLocaleString("en-US")} / 15,000 characters
                </p>
                {text.length > IMPORT_LIMIT && (
                  <p role="alert">{LIMIT_MESSAGE}</p>
                )}
                <p id="import-text-privacy" className="import-privacy">
                  The text is sent to our server once to sort it into sections.
                  We do not keep it.
                </p>
              </>
            )}
          </div>
          <p className="import-hint">
            We only move your words into fields. Anything else stays in an Other
            section for you to check.
          </p>
          {busy && (
            <p role="status" className="import-progress">
              {busy}
            </p>
          )}
          {error && (
            <div role="alert" className="import-error">
              <p>{error}</p>
              <p>
                Edit your text or choose another file, then try again. You can
                paste the text from your resume to recover.
              </p>
            </div>
          )}
          <div className="import-actions">
            <button
              type="button"
              className="primary"
              disabled={
                !!busy ||
                !!error ||
                (tab === "file"
                  ? !file || !file.size
                  : !text.trim() || text.length > IMPORT_LIMIT)
              }
              onClick={() => void read()}
            >
              Read my resume
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
