import { SiteFooter } from "./site-footer";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import {
  parseResumeData,
  type ResumeData,
} from "@reactive-resume/schema/resume/data";
import { enforceResumeStyle } from "@reactive-resume/schema/resume/policy";
import { builderTemplates } from "@reactive-resume/schema/templates";
import type { ResumeStore, SavedResume } from "./store";
import { Journey, SignInNudge } from "./journey";
import { DownloadDialog } from "./download-dialog";
import { ConfirmDialog, UndoToast } from "./confirm-dialog";
import { paidSession, takePayReturn, verifyAccess } from "./paywall";
import { MoreMenu } from "./more-menu";
import { SamplePage } from "./look-picker";
import { blankResume, id, titleOf } from "./model";
import { DesignPanel, WritePanel, type Update } from "./editor";
import { MobileTabBar, type EditorView } from "./mobile-tab-bar";
import { Preview } from "./preview";
import { ImportScreen } from "./import-screen";
import type { Template } from "./vendor/schema/templates";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
type Notify = (message: string, undo: () => Promise<void>) => void;
const UNDO_MS = 8000;
export function App({ store }: { store: ResumeStore }) {
  const [toast, setToast] = useState<{
    message: string;
    undo: () => Promise<void>;
  } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notify = useCallback<Notify>((message, undo) => {
    clearTimeout(timer.current);
    setToast({ message, undo });
    timer.current = setTimeout(() => setToast(null), UNDO_MS);
  }, []);
  return (
    <>
      <AppBody store={store} notify={notify} />
      {toast && (
        <UndoToast
          message={toast.message}
          onUndo={() => {
            clearTimeout(timer.current);
            setToast(null);
            void toast.undo().catch(() => undefined);
          }}
        />
      )}
    </>
  );
}
function AppBody({ store, notify }: { store: ResumeStore; notify: Notify }) {
  const [record, setRecord] = useState<SavedResume>();
  const [list, setList] = useState<Awaited<ReturnType<ResumeStore["list"]>>>(
    [],
  );
  const [error, setError] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [looks, setLooks] = useState<Record<string, string>>({});
  const [route, setRoute] = useState(location.hash);
  const [loading, setLoading] = useState(true);
  const [loadedRoute, setLoadedRoute] = useState<string>();
  const startLook = async (look: Template) => {
    const newId = id();
    const data = blankResume();
    data.metadata.template = look;
    try {
      await store.save(newId, {
        hasSavedChanges: true,
        name: "My resume",
        data,
        journey: {
          step: 0,
          experience: "",
          jobIndex: 0,
          educationIndex: 0,
          bulletIndex: 0,
        },
      });
      location.hash = `/start/${newId}`;
    } catch (error) {
      setError(errorText(error));
    }
  };
  useEffect(() => {
    const listener = () => setRoute(location.hash);
    addEventListener("hashchange", listener);
    return () => removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    let stopped = false;
    async function load() {
      setLoading(true);
      setError("");
      const resumes = await store.list();
      if (stopped) return;
      setList(resumes);
      const savedLooks: Record<string, string> = {};
      for (const item of resumes.filter((r) => !r.editorUrl)) {
        const saved = await store.load(item.id);
        if (saved)
          savedLooks[item.id] =
            builderTemplates.find(
              (look) => look.id === saved.data.metadata.template,
            )?.name || "ATSHack";
      }
      if (!stopped) setLooks(savedLooks);
      const match = route.match(/^#\/r\/([a-zA-Z0-9-]{1,80})$/);
      const start = route.match(/^#\/start(?:\/([a-zA-Z0-9-]{1,80}))?$/);
      if (start) {
        let saved: SavedResume | null = null;
        for (const r of resumes.filter(
          (r) => !r.editorUrl && (!start[1] || r.id === start[1]),
        )) {
          const candidate = await store.load(r.id);
          if (candidate?.journey && !candidate.journey.complete) {
            saved = candidate;
            break;
          }
        }
        if (!saved) {
          const newId = id();
          await store.save(newId, {
            name: "My resume",
            data: blankResume(),
            journey: {
              step: 0,
              experience: "",
              jobIndex: 0,
              educationIndex: 0,
              bulletIndex: 0,
            },
          });
          saved = await store.load(newId);
        }
        if (!stopped) setRecord(saved!);
      } else if (match || route === "#/") {
        const resumeId = match?.[1] || resumes.find((r) => !r.editorUrl)?.id;
        if (route === "#/" && resumeId) {
          location.replace(`#/r/${resumeId}`);
          return;
        }
        if (!resumeId) {
          location.hash = "/start";
          return;
        }
        const legacy = resumes.find((r) => r.id === resumeId && r.editorUrl);
        if (legacy) {
          setRecord(undefined);
        } else {
          let saved = await store.load(resumeId);
          if (!saved) {
            await store.save(resumeId, {
              name: "My resume",
              data: blankResume(),
            });
            saved = await store.load(resumeId);
          }
          if (!stopped) setRecord(saved!);
        }
      } else setRecord(undefined);
      if (!stopped) {
        setLoadedRoute(route);
        setLoading(false);
      }
    }
    load().catch((e) => {
      if (!stopped) {
        setError(errorText(e));
        setLoading(false);
      }
    });
    return () => {
      stopped = true;
    };
  }, [route, store]);
  if (error)
    return (
      <main className="startup">
        <h1>Unable to open resume</h1>
        <p role="alert">{error}</p>
        <button
          type="button"
          onClick={() => {
            location.hash = "/start";
          }}
        >
          Create a new resume
        </button>
      </main>
    );
  if (loading || loadedRoute !== route)
    return (
      <main className="startup" role="status">
        Opening resume...
      </main>
    );
  if (route === "#/import") return <ImportScreen store={store} />;
  if (/^#\/start(?:\/|$)/.test(route) && record)
    return (
      <Journey
        key={record.id}
        initial={record}
        store={store}
        onFinish={() => {
          location.hash = `/r/${record.id}`;
        }}
      />
    );
  if (record)
    return (
      <Workspace
        key={record.id}
        initial={record}
        store={store}
        notify={notify}
        resumes={list.filter((r) => !r.editorUrl)}
      />
    );
  // Every listed resume gets a distinct name: unnamed ones are "Untitled resume N", repeated names get " (2)", " (3)".
  const continueNames = new Map<string, string>();
  {
    const seen = new Map<string, number>();
    let untitled = 0;
    for (const r of list) {
      const named = r.name && !/^(My resume|Untitled resume)$/i.test(r.name);
      let label = named ? r.name : `Untitled resume ${++untitled}`;
      if (named) {
        const n = (seen.get(label) || 0) + 1;
        seen.set(label, n);
        if (n > 1) label = `${label} (${n})`;
      }
      continueNames.set(r.id, label);
    }
  }
  return (
    <div className="landing">
      <main className="landing-main">
        <div className="landing-hero">
          <div className="hero-copy">
            <p className="eyebrow">ATSHack resume builder</p>
            <h1>A clear resume, built around your experience.</h1>
            <p>
              Choose a look, write your story, and see your resume take shape.
            </p>
            <div className="landing-actions">
              <a className="bx-link-btn primary" href="#/start">
                Build my resume
              </a>
              <a className="bx-link-btn import-start" href="#/import">
                Upload my resume
              </a>
            </div>
            <p className="price-note">
              Single-column, text-based PDF. Free to build.{" "}
              <span className="nowrap">$1 to download.</span>{" "}
              <span className="nowrap">No subscription.</span>
            </p>
          </div>
          <figure className="hero-resume">
            <figcaption>Sample</figcaption>
            <SamplePage look="atshack" accent="#0B1F3A" />
          </figure>
        </div>
        <ol className="landing-steps">
          <li>
            <span className="step-number">1</span>
            <strong>Choose a look</strong>
            <p>Choose from four single-column resume layouts.</p>
          </li>
          <li>
            <span className="step-number">2</span>
            <strong>Add your details</strong>
            <p>Add your contact details, experience, education, and skills.</p>
          </li>
          <li>
            <span className="step-number">3</span>
            <strong>Download your resume</strong>
            <p>Review your resume and download a text-based PDF.</p>
          </li>
        </ol>
        <h2 className="landing-looks-heading">Four looks, one column</h2>
        <div className="landing-looks" aria-label="Four resume looks">
          {builderTemplates.map((look) => (
            <figure key={look.id}>
              <button
                type="button"
                aria-label={`Build with ${look.name}`}
                onClick={() => void startLook(look.id)}
              >
                <SamplePage look={look.id} accent="#0B1F3A" />
              </button>
              <figcaption>{look.name}</figcaption>
            </figure>
          ))}
        </div>
        {list.length > 0 && (
          <section className="continue-card" id="continue-resumes">
            <h2>Continue where you left off</h2>
            <SignInNudge store={store} />
            {!list.length && <p>Your saved resumes will appear here.</p>}
            <ul className="continue-list">
              {(showAll ? list : list.slice(0, 3)).map((r) => {
                const label = continueNames.get(r.id)!;
                return (
                  <li key={r.id}>
                    <a
                      className="continue-row"
                      aria-label={`${label}${r.editorUrl ? ", open in the editor" : ""}`}
                      href={
                        r.editorUrl ||
                        (r.journey && !r.journey.complete
                          ? `#/start/${r.id}`
                          : `#/r/${r.id}`)
                      }
                    >
                      <span className="continue-thumb" aria-hidden="true" />
                      <span className="continue-text">
                        <strong>{label}</strong>
                        <span>
                          {looks[r.id] || "Saved resume"} · edited{" "}
                          {new Date(r.updatedAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </span>
                      <span className="continue-open">Open</span>
                    </a>
                  </li>
                );
              })}
            </ul>
            <div className="continue-actions">
              {list.length > 3 && !showAll && (
                <button type="button" onClick={() => setShowAll(true)}>
                  See all
                </button>
              )}
              {list.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const newId = id();
                    await store.save(newId, {
                      name: "My resume",
                      data: blankResume(),
                      journey: {
                        step: 0,
                        experience: "",
                        jobIndex: 0,
                        educationIndex: 0,
                        bulletIndex: 0,
                      },
                    });
                    location.hash = `/start/${newId}`;
                  }}
                >
                  Start a new one
                </button>
              )}
            </div>
          </section>
        )}
        <section className="landing-closing">
          <h2>Put your experience on the page.</h2>
          <p>Start fresh or bring the resume you already have.</p>
          <div className="landing-actions">
            <a className="bx-link-btn primary" href="#/start">
              Build my resume
            </a>
            <a className="bx-link-btn on-dark" href="#/import">
              Upload my resume
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

function Workspace({
  initial,
  store,
  notify,
  resumes,
}: {
  initial: SavedResume;
  store: ResumeStore;
  notify: Notify;
  resumes: Awaited<ReturnType<ResumeStore["list"]>>;
}) {
  const [data, setData] = useState(initial.data);
  const current = useRef(data);
  const [name, setName] = useState(initial.name);
  const savedChange = useRef(
    Boolean(
      initial.hasSavedChanges ||
      initial.journey?.experience ||
      initial.journey?.source ||
      initial.data.basics.name ||
      initial.data.summary.content,
    ),
  );
  const [save, setSave] = useState(
    savedChange.current ? "Saved on this device" : "",
  );
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
  const [exportKind, setExportKind] = useState<"PDF" | "DOCX">("PDF");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [payNote, setPayNote] = useState("");
  const [confirm, setConfirm] = useState<"start" | "delete" | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const deleted = useRef(false);
  const persisted = useRef({ data: initial.data, name: initial.name });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    // Back from Stripe: ask the server (never trust the URL) whether this resume's session is paid.
    const back = takePayReturn();
    if (!back) return;
    if (back.cancelled) {
      setMessage("Checkout cancelled. Your resume is unchanged.");
      return;
    }
    if (!back.session) return;
    setPayNote("Checking your payment...");
    void (async () => {
      try {
        const token = await store.accessToken?.();
        const access = await verifyAccess(initial.id, token, back.session);
        if (access.unlocked) {
          setPayNote("Payment confirmed. Your resume is ready to download.");
          setDownloadOpen(true);
        } else {
          setPayNote("");
          setMessage(
            "We could not confirm that payment for this resume. Your resume is saved. If you were charged, keep your Stripe receipt and contact support.",
          );
        }
      } catch (e) {
        setPayNote("");
        setMessage(errorText(e));
      }
    })();
  }, [initial.id, store]);
  const [view, setView] = useState<EditorView>("page");
  const [mode, setMode] = useState<"write" | "design">("write");
  const file = useRef<HTMLInputElement>(null);
  const past = useRef<ResumeData[]>([]);
  const future = useRef<ResumeData[]>([]);
  const stamp = useRef(0);
  const [, refreshHistory] = useState(0);
  const version = useRef(0);
  const update: Update = useCallback((change, boundary = false) => {
    const previous = current.current;
    const next = structuredClone(previous);
    change(next);
    if (JSON.stringify(previous) === JSON.stringify(next)) return;
    if (boundary || Date.now() - stamp.current > 750 || future.current.length) {
      past.current = [...past.current.slice(-79), previous];
    }
    stamp.current = boundary ? 0 : Date.now();
    future.current = [];
    current.current = enforceResumeStyle(next);
    setData(current.current);
    refreshHistory((n) => n + 1);
  }, []);
  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (!previous) return;
    future.current.push(current.current);
    current.current = previous;
    setData(previous);
    stamp.current = 0;
    refreshHistory((n) => n + 1);
  }, []);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(current.current);
    current.current = next;
    setData(next);
    stamp.current = 0;
    refreshHistory((n) => n + 1);
  }, []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    addEventListener("keydown", keys);
    return () => removeEventListener("keydown", keys);
  }, [undo, redo]);
  const persist = useCallback(() => {
    if (deleted.current) return Promise.resolve();
    if (
      !savedChange.current &&
      current.current === initial.data &&
      name === initial.name
    )
      return Promise.resolve();
    const at = ++version.current;
    persisted.current = { data: current.current, name };
    setSave("Saving...");
    setSaveError("");
    return store
      .save(initial.id, { name, data: current.current, hasSavedChanges: true })
      .then(
        () => {
          savedChange.current = true;
          if (at === version.current)
            setSave(store.status?.() || "Saved on this device");
        },
        (e) => {
          if (at === version.current) {
            setSave("Changes not saved");
            setSaveError(
              `Could not save on this device: ${errorText(e)}. Download JSON to keep a backup.`,
            );
          }
          throw e;
        },
      );
  }, [initial.id, name, store]);
  useEffect(() => {
    void persist().catch(() => undefined);
  }, [data, persist]);
  useEffect(() => {
    const flush = () => {
      void persist()
        .then(() => store.flush?.())
        .catch(() => undefined);
    };
    addEventListener("pagehide", flush);
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    addEventListener("visibilitychange", visibility);
    return () => {
      removeEventListener("pagehide", flush);
      removeEventListener("visibilitychange", visibility);
    };
  }, [persist]);
  useEffect(
    () =>
      store.subscribe?.(
        () =>
          savedChange.current &&
          setSave(store.status?.() || "Saved on this device"),
      ),
    [store],
  );
  const choose = (next: EditorView) => {
    setView(next);
    if (next !== "page") setMode(next);
  };
  async function newResume() {
    try {
      await persist();
      location.hash = `/r/${id()}`;
    } catch {
      /* Keep this document open until the save or a backup succeeds. */
    }
  }
  const download = (blob: Blob, extension: string) => {
    const filename =
      (data.basics.name || name || "Resume")
        .replace(/[^\p{L}\p{N} ._-]/gu, "")
        .trim()
        .replace(/\s+/g, "-")
        .slice(0, 100) || "Resume";
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filename}-resume.${extension}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  async function exportFile(kind: "PDF" | "DOCX" | "JSON") {
    setBusy(kind);
    setMessage("");
    try {
      if (kind === "PDF") {
        // Loaded only now, after the pay dialog got its "unlocked" answer from the server.
        const { resumePdf } = await import("./pdf");
        download(await resumePdf(data), "pdf");
      } else if (kind === "DOCX") {
        const { buildDocx } = await import("./vendor/docx");
        download(
          await buildDocx(data, (sectionId) => titleOf(data, sectionId)),
          "docx",
        );
      } else
        download(
          new Blob(
            [
              JSON.stringify(
                { name, data: enforceResumeStyle(parseResumeData(data)) },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
          "json",
        );
      setMessage(`${kind} downloaded.`);
    } catch (e) {
      setMessage(`Download failed: ${errorText(e)}`);
    } finally {
      setBusy("");
    }
  }
  function startOver() {
    const before = structuredClone(current.current);
    update((d) => {
      const look = d.metadata;
      Object.assign(d, blankResume());
      d.metadata = look;
    }, true);
    setConfirm(null);
    notify(
      `Started over. "${name || "Untitled resume"}" is cleared.`,
      async () => {
        if (mounted.current)
          update((d) => {
            Object.assign(d, structuredClone(before));
          }, true);
        else {
          await store.save(initial.id, { data: before });
          location.hash = `/r/${initial.id}`;
        }
      },
    );
  }
  async function deleteResume() {
    if (!store.remove || !store.restore) {
      setConfirmError("Deleting is not available here.");
      return;
    }
    setConfirmBusy(true);
    setConfirmError("");
    try {
      // The undo copy must hold the latest text. Saving again with nothing new would only change the timestamp.
      if (
        current.current !== persisted.current.data ||
        name !== persisted.current.name
      )
        await persist().catch(() => undefined);
      const snapshot = await store.remove(initial.id);
      deleted.current = true;
      const others = resumes.filter((r) => r.id !== initial.id);
      let fresh: string | undefined;
      if (!others.length) {
        fresh = id();
        await store.save(fresh, {
          name: "My resume",
          data: blankResume(),
          journey: {
            step: 0,
            experience: "",
            jobIndex: 0,
            educationIndex: 0,
            bulletIndex: 0,
          },
        });
      }
      const label = name || "Untitled resume";
      notify(`"${label}" deleted.`, async () => {
        await store.restore!(snapshot);
        if (fresh) {
          // The empty resume opened only because this was the last one; drop it if it is still untouched.
          const f = await store.load(fresh);
          if (f && !f.hasSavedChanges && !f.data.basics.name)
            await store.remove!(fresh);
        }
        location.hash = `/r/${initial.id}`;
      });
      setConfirm(null);
      location.hash = fresh ? `/start/${fresh}` : `/r/${others[0].id}`;
    } catch (e) {
      setConfirmError(errorText(e));
    } finally {
      setConfirmBusy(false);
    }
  }
  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;
    setMessage("");
    try {
      if (selected.size > 5_000_000)
        throw new Error("JSON files must be smaller than 5 MB.");
      const json = JSON.parse(await selected.text());
      const incoming = json.data ?? json;
      if (
        incoming.metadata &&
        !builderTemplates.some((t) => t.id === incoming.metadata.template)
      )
        incoming.metadata.template = "atshack";
      const imported = enforceResumeStyle(parseResumeData(incoming));
      // Import into a new local resume so the current document stays available.
      await persist();
      const newId = id();
      await store.save(newId, {
        name:
          typeof json.name === "string"
            ? json.name.slice(0, 100)
            : "Imported resume",
        data: imported,
      });
      location.hash = `/r/${newId}`;
    } catch (e) {
      setMessage(`Import failed: ${errorText(e)}`);
    }
  }
  return (
    <div className={`workspace mobile-${view}`}>
      <div className="document-actions">
        <div className="document-title">
          <label htmlFor="resume-name">Resume name</label>
          <input
            id="resume-name"
            aria-label="Resume name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
          <span role="status" data-testid="save-status">
            {save}
          </span>
        </div>
        <div className="history">
          <button
            type="button"
            aria-label="Undo"
            disabled={!past.current.length}
            onClick={undo}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!future.current.length}
            onClick={redo}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path
                d="m15 5 6 6-6 6m5-6H10a6 6 0 0 0-6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
        <div className="resume-switcher">
          <button type="button" onClick={newResume}>
            New resume
          </button>
          <label htmlFor="resume-switcher">Switch resume</label>
          <select
            id="resume-switcher"
            aria-label="Open saved resume"
            value={initial.id}
            onChange={(e) => {
              const nextId = e.target.value;
              void persist()
                .then(() => {
                  location.hash = `/r/${nextId}`;
                })
                .catch(() => undefined);
            }}
          >
            {[
              ...resumes.filter((r) => r.id !== initial.id),
              { id: initial.id, name, updatedAt: "" },
            ].map((r) => (
              <option key={r.id} value={r.id}>
                {r.name || "Untitled resume"}
              </option>
            ))}
          </select>
        </div>
        <div className="exports">
          <label className="download-format">
            <span className="sr-only">Download format</span>
            <select
              aria-label="Download format"
              value={exportKind}
              onChange={(e) => setExportKind(e.target.value as "PDF" | "DOCX")}
            >
              <option>PDF</option>
              <option>DOCX</option>
            </select>
          </label>
          <button
            type="button"
            className="primary"
            disabled={Boolean(busy)}
            onClick={() => {
              setDownloadOpen(true);
            }}
          >
            Download
          </button>
          <MoreMenu
            onBackup={() => void exportFile("JSON")}
            onRestore={() => file.current?.click()}
            onStartOver={() => {
              setConfirmError("");
              setConfirm("start");
            }}
            onDelete={() => {
              setConfirmError("");
              setConfirm("delete");
            }}
          >
            <div className="phone-resume-links">
              <button
                type="button"
                role="menuitem"
                onClick={() => void newResume()}
              >
                New resume
              </button>
              <label>
                Switch resume
                <select
                  aria-label="Switch resume"
                  value={initial.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    void persist()
                      .then(() => {
                        location.hash = `/r/${nextId}`;
                      })
                      .catch(() => undefined);
                  }}
                >
                  {[
                    ...resumes.filter((r) => r.id !== initial.id),
                    { id: initial.id, name },
                  ].map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name || "Untitled resume"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="menu-format">
              Download format
              <select
                aria-label="Mobile download format"
                value={exportKind}
                onChange={(e) =>
                  setExportKind(e.target.value as "PDF" | "DOCX")
                }
              >
                <option>PDF</option>
                <option>DOCX</option>
              </select>
            </label>
          </MoreMenu>
          <input
            hidden
            ref={file}
            type="file"
            accept=".json,application/json"
            aria-label="Import resume JSON"
            onChange={importFile}
          />
        </div>
      </div>
      {save.includes("failed") && (
        <div className="download-note">
          <button
            type="button"
            onClick={() => void store.flush?.().catch(() => undefined)}
          >
            Retry account save
          </button>
        </div>
      )}
      {downloadOpen && (
        <DownloadDialog
          name={name}
          format={exportKind}
          resumeId={initial.id}
          store={store}
          note={payNote}
          onBeforePay={async () => {
            await persist();
            await store.flush?.();
          }}
          onClose={() => setDownloadOpen(false)}
          onDownload={() => exportFile(exportKind)}
        />
      )}
      {confirm === "start" && (
        <ConfirmDialog
          title="Start over?"
          confirm="Start over"
          onConfirm={startOver}
          onCancel={() => setConfirm(null)}
        >
          <p>
            This clears everything you wrote in &ldquo;
            {name || "Untitled resume"}&rdquo;: contact details, experience,
            education, skills and summary. The resume keeps its name and look,
            and any download you already paid for stays unlocked. You can undo
            for 8 seconds.
          </p>
        </ConfirmDialog>
      )}
      {confirm === "delete" && (
        <ConfirmDialog
          title="Delete this resume?"
          confirm="Delete resume"
          busy={confirmBusy}
          error={confirmError}
          onConfirm={() => void deleteResume()}
          onCancel={() => setConfirm(null)}
        >
          <p>
            This deletes &ldquo;{name || "Untitled resume"}&rdquo; from this
            device
            {store.signedIn?.() ? " and from your account" : ""}, including its
            saved text
            {paidSession(initial.id)
              ? " and the download you paid for (the $1 is not refunded)"
              : ""}
            . You can undo for 8 seconds. After that it cannot be recovered. To
            keep a copy, choose More, then Save a copy to a file, first.
          </p>
        </ConfirmDialog>
      )}
      {saveError && (
        <div className="error" role="alert">
          {saveError}{" "}
          <button
            type="button"
            onClick={() => {
              void persist().catch(() => undefined);
            }}
          >
            Retry save
          </button>
        </div>
      )}
      {(busy || message) && (
        <div className="message" role="status">
          {busy ? `Preparing ${busy}...` : message}
        </div>
      )}
      <main className="editor-layout">
        <aside className="editor-panel" aria-label="Resume editor">
          <nav className="desktop-modes" aria-label="Editor mode">
            <button
              type="button"
              aria-pressed={mode === "write"}
              onClick={() => choose("write")}
            >
              Write
            </button>
            <button
              type="button"
              aria-pressed={mode === "design"}
              onClick={() => choose("design")}
            >
              Design
            </button>
          </nav>
          <div className="panel-scroll">
            {mode === "write" ? (
              <WritePanel data={data} update={update} />
            ) : (
              <DesignPanel data={data} update={update} />
            )}
          </div>
        </aside>
        <Preview data={data} />
      </main>
      <MobileTabBar view={view} onModeChange={choose} />
    </div>
  );
}
