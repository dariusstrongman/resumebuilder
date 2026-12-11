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
import { blankResume, id, titleOf } from "./model";
import { DesignPanel, WritePanel, type Update } from "./editor";
import { MobileTabBar, type EditorView } from "./mobile-tab-bar";
import { Preview } from "./preview";
import { resumePdf } from "./pdf";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
export function App({ store }: { store: ResumeStore }) {
  const [record, setRecord] = useState<SavedResume>();
  const [list, setList] = useState<Awaited<ReturnType<ResumeStore["list"]>>>(
    [],
  );
  const [error, setError] = useState("");
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const listener = () => setRoute(location.hash);
    addEventListener("hashchange", listener);
    return () => removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    let stopped = false;
    async function load() {
      setError("");
      const resumes = await store.list();
      if (stopped) return;
      setList(resumes);
      const match = route.match(/^#\/r\/([a-zA-Z0-9-]{1,80})$/);
      if (match) {
        const saved = await store.load(match[1]);
        if (stopped) return;
        if (saved) {
          setRecord(saved);
          return;
        }
        const data = blankResume();
        await store.save(match[1], { name: "Untitled resume", data });
        if (!stopped)
          setRecord({
            id: match[1],
            name: "Untitled resume",
            data,
            updatedAt: new Date().toISOString(),
          });
      } else {
        location.replace(`#/r/${resumes[0]?.id ?? id()}`);
      }
    }
    load().catch((e) => {
      if (!stopped) setError(errorText(e));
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
            location.hash = `/r/${id()}`;
          }}
        >
          Create a new resume
        </button>
      </main>
    );
  if (!record)
    return (
      <main className="startup" role="status">
        Opening resume...
      </main>
    );
  return (
    <Workspace key={record.id} initial={record} store={store} resumes={list} />
  );
}
function Workspace({
  initial,
  store,
  resumes,
}: {
  initial: SavedResume;
  store: ResumeStore;
  resumes: Awaited<ReturnType<ResumeStore["list"]>>;
}) {
  const [data, setData] = useState(initial.data);
  const current = useRef(data);
  const [name, setName] = useState(initial.name);
  const [save, setSave] = useState("Saved on this device");
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");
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
    const at = ++version.current;
    setSave("Saving...");
    setSaveError("");
    return store.save(initial.id, { name, data: current.current }).then(
      () => {
        if (at === version.current) setSave("Saved on this device");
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
      void persist().catch(() => undefined);
    };
    addEventListener("pagehide", flush);
    return () => removeEventListener("pagehide", flush);
  }, [persist]);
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
        .slice(0, 100) || "Resume";
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filename}.${extension}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  async function exportFile(kind: "PDF" | "DOCX" | "JSON") {
    setBusy(kind);
    setMessage("");
    try {
      if (kind === "PDF") download(await resumePdf(data), "pdf");
      else if (kind === "DOCX") {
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
        incoming.metadata.template = "onyx";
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
      <header className="editor-bar">
        <a className="site-link" href="/">
          atshack.com
        </a>
        <div className="document-title">
          <input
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
            Undo
          </button>
          <button
            type="button"
            aria-label="Redo"
            disabled={!future.current.length}
            onClick={redo}
          >
            Redo
          </button>
        </div>
      </header>
      <div className="document-actions">
        <div>
          <button type="button" onClick={newResume}>
            New resume
          </button>
          <select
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
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => exportFile("PDF")}
          >
            Download PDF
          </button>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => exportFile("DOCX")}
          >
            Download DOCX
          </button>
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() => exportFile("JSON")}
          >
            Export JSON
          </button>
          <button type="button" onClick={() => file.current?.click()}>
            Import JSON
          </button>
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
            <footer>
              <a href="/builder/licenses/" target="_blank" rel="noreferrer">
                Credits and licenses
              </a>
            </footer>
          </div>
        </aside>
        <Preview data={data} />
      </main>
      <MobileTabBar view={view} onModeChange={choose} />
    </div>
  );
}
