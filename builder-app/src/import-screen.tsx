import { ATSFriendlyError } from "./friendly-error";
import { useEffect, useRef, useState } from "react";
import { id } from "./model";
import type { ResumeStore } from "./store";
import { IMPORT_LIMIT, LIMIT_MESSAGE, validateSource } from "./import/config";
import { extractResumeFile, normalizeSourceWhitespace } from "./import/extract";
import { importedResumePatch } from "./import/map";
import { sortResumeText } from "./import/sort";
import { takeHomeHandoff } from "./import/home-handoff";
import { rememberTailorSession } from "./paywall";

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
  const reportedFile = useRef<File>(undefined);
  // Reuse the one-time handoff read if React re-runs the effect.
  const handoff = useRef<ReturnType<typeof takeHomeHandoff>>(undefined);
  const [fromHome, setFromHome] = useState(false);
  const autoRead = useRef(false);
  const tailorPaid = useRef("");
  useEffect(() => {
    let live = true;
    handoff.current ??= takeHomeHandoff();
    void handoff.current.then((h) => {
      if (!live || !h) return;
      tailorPaid.current = h.tailorSession ?? "";
      if (h.file) {
        setTab("file");
        chooseFile(h.file);
      } else {
        setTab("text");
        setText(h.text);
      }
      setFromHome(true);
      autoRead.current = true;
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
    setFile(selected);
    if (!selected.size) {
      setError(
        "This file is empty. Choose another file, or paste your resume text.",
      );
      return;
    }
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
  const read = async (local = false) => {
    if (busy) return;
    const at = ++generation.current;
    controller.current = new AbortController();
    setError("");
    try {
      let source = normalizeSourceWhitespace(text);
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
      window.ATSAnalytics?.toolStart("builder");
      if (tab === "file" && file && reportedFile.current !== file) {
        reportedFile.current = file;
        window.ATSAnalytics?.track("resume_uploaded", {
          tool: "builder",
          file_type: file.name.split(".").pop()?.toLowerCase() || "",
          file_size_kb: Math.round(file.size / 1024),
        });
      }
      setBusy("Sorting into sections...");
      const result = await sortResumeText(source, {
        signal: controller.current.signal,
        local,
      });
      if (at !== generation.current) return;
      const newId = id();
      const patch = importedResumePatch(result.resume, result.onDevice);
      // 12-21 ONE_READ: the server read is the default; when it failed or timed out the device sort ran instead, and the
      // next screen says so in plain words (never when the person chose "Keep it on my device").
      if (!local && result.onDevice && patch.journey) patch.journey.readFellBack = true;
      await store.save(newId, patch);
      // A resume that came from a paid Tailor order: remember which Tailor payment to ask about, so it downloads with no second $1.
      if (tailorPaid.current) rememberTailorSession(newId, tailorPaid.current);
      if (at === generation.current) location.hash = `/r/${newId}`;
    } catch (e) {
      if (at === generation.current)
        setError(ATSFriendlyError(e, "import"));
    } finally {
      if (at === generation.current) setBusy("");
    }
  };
  useEffect(() => {
    if (!fromHome || !autoRead.current || busy || error) return;
    if (tab === "file" ? !file : !text.trim()) return;
    autoRead.current = false;
    // From the home page: sorted on this device only. Nothing is sent; the server sort stays the explicit Read my resume click.
    void read(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromHome, tab, file, text]);
  const errorMessage = error && (
    <div role="alert" className="import-error">
      {tab === "file" ? (
        <>
          {file?.size === 0
            ? "This file is empty. Choose another file, or"
            : "We could not read this file. Choose another file, or"}{" "}
          <button
            type="button"
            className="paste-recovery"
            onClick={() => {
              switchTab("text");
              document.getElementById("tab-text")?.focus();
            }}
          >
            paste your resume text
          </button>
          .
        </>
      ) : (
        error
      )}
    </div>
  );
  return (
    <div className="journey-shell">
      <main className="import-main">
        <a href="#">Back to start</a>
        <section className="journey-card import-card">
          <p className="eyebrow">Start from your current resume</p>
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
                ["file", "Upload file"],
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
                  className={`import-drop ${file ? "has-file" : ""} ${dragging ? "dragging" : ""}`}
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
                    <div className={`file-chip ${error ? "file-error" : ""}`}>
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                      >
                        <path d="M14 2H5v20h14V7Z M14 2v6h5 M8 12h8 M8 16h6" />
                      </svg>
                      <span>
                        <span>{file.name}</span>
                        <small>
                          {file.size
                            ? `${(file.size / 1024).toFixed(1)} KB`
                            : "Empty file"}
                        </small>
                      </span>
                      <button
                        type="button"
                        aria-label="Remove file"
                        disabled={!!busy}
                        onClick={() => chooseFile()}
                      >
                        <span aria-hidden="true">×</span>
                      </button>
                    </div>
                  ) : (
                    <p>Drop your PDF or Word file here</p>
                  )}
                  {error && errorMessage}
                  <button
                    type="button"
                    className={file ? "replace-file" : undefined}
                    disabled={!!busy}
                    onClick={() => fileInput.current?.click()}
                  >
                    {file ? "Choose a different file" : "Choose file"}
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
                  {!file && (
                    <p className="import-hint">
                      PDF or .docx, up to about 5 pages.
                    </p>
                  )}
                </div>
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
              </>
            )}
          </div>
          <p id="import-text-privacy" className="import-privacy">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <rect x="5" y="10" width="14" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            Only your text is sent, then discarded. Anything we cannot
            place goes in an Other section.
          </p>
          {tab === "text" && errorMessage}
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
          {/* NO_SHIFT: one line that holds either the device option or the progress, so reading moves nothing. */}
          <p className="import-local" role="status" aria-live="polite">
            {busy ? (
              <span className="import-busy">{busy}</span>
            ) : (
              <>
                <button
                  type="button"
                  className="link-button"
                  data-local-sort
                  disabled={
                    !!error ||
                    (tab === "file"
                      ? !file || !file.size
                      : !text.trim() || text.length > IMPORT_LIMIT)
                  }
                  onClick={() => void read(true)}
                >
                  Keep it on my device
                </button>
                <span>Sorted in your browser. Nothing is sent.</span>
              </>
            )}
          </p>
        </section>
      </main>
    </div>
  );
}
