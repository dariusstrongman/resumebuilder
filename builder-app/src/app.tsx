import { SaveIssueNote } from "./save-issue";
import { isUntouched } from "./untouched";
import { ATSFriendlyError } from "./friendly-error";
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
import { DownloadButton, DownloadDialog } from "./download-dialog";
import {
  downloadMissingText,
  downloadReadiness,
  trackDownloadBlocked,
} from "./readiness";
import { ConfirmDialog, UndoToast } from "./confirm-dialog";
import {
  looksCovered,
  paidSession,
  tailorSession,
  takePayReturn,
  verifyAccess,
} from "./paywall";
import { MoreMenu } from "./more-menu";
import { Landing } from "./landing";
import { EditorShell } from "./editor-shell";
import { countDownload, resumeFile } from "./export-file";
import { SamplePage } from "./look-picker";
import { blankResume, entriesOf, id, sectionOrder, titleOf } from "./model";
import { mendBullets } from "./bullet-lines";
import { DesignPanel, WritePanel, type Update } from "./editor";
import { MobileTabBar, type EditorView } from "./mobile-tab-bar";
import { FREE_LOOK } from "./offer";
import { Preview } from "./preview";
import { blockFlashMs, sameBlock, type BlockTarget } from "./block-target";
import { ImportScreen } from "./import-screen";
import type { Template } from "./vendor/schema/templates";

type Notify = (message: string, undo: () => Promise<void>) => void;
const UNDO_MS = 8000;
/** B-009: the resume switcher never shows two identical names (same numbering rule as the landing list). */
function switchOptions(list: { id: string; name: string }[]) {
  const seen = new Map<string, number>();
  let untitled = 0;
  return list.map((r) => {
    const named = r.name && !/^(My resume|Untitled resume)$/i.test(r.name);
    let label = named ? r.name : `Untitled resume ${++untitled}`;
    if (named) {
      const n = (seen.get(label) || 0) + 1;
      seen.set(label, n);
      if (n > 1) label = `${label} (${n})`;
    }
    return { id: r.id, label };
  });
}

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
/** A draft from before 12-30 whose bullets hold line breaks: each line becomes its own bullet, once, and no text is lost. */
async function mended(store: ResumeStore, saved: SavedResume | null) {
  if (!saved?.journey || saved.journey.bulletsSplit) return saved;
  const data = structuredClone(saved.data);
  let changed = false;
  for (const job of data.sections.experience.items) {
    const html = mendBullets(job.description);
    if (html !== job.description) changed = true;
    job.description = html;
  }
  if (!changed) return saved;
  try {
    await store.save(saved.id, {
      data,
      journey: { ...saved.journey, bulletsSplit: true },
    });
    return (await store.load(saved.id)) ?? saved;
  } catch {
    // the browser's storage is full: the draft still opens, mended on the screen, and saving says so as it always does
    return { ...saved, data };
  }
}
/** Resumes "New resume" just made: their address is new on purpose, so it is not reported as not found. */
const fresh = new Set<string>();
function AppBody({ store, notify }: { store: ResumeStore; notify: Notify }) {
  const [record, setRecord] = useState<SavedResume>();
  const [list, setList] = useState<Awaited<ReturnType<ResumeStore["list"]>>>(
    [],
  );
  const [error, setError] = useState("");
  const [looks, setLooks] = useState<Record<string, string>>({});
  const [route, setRoute] = useState(location.hash);
  const [loading, setLoading] = useState(true);
  const [loadedRoute, setLoadedRoute] = useState<string>();
  const [unknownId, setUnknownId] = useState<string>();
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
          bulletsSplit: true,
          lookChosen: true,
        },
      });
      window.ATSAnalytics?.toolStart("builder");
      location.hash = `/start/${newId}`;
    } catch (error) {
      setError(ATSFriendlyError(error, "newResume"));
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
      const savedLooks: Record<string, string> = {};
      const untouched: string[] = [];
      for (const item of resumes.filter((r) => !r.editorUrl)) {
        const saved = await store.load(item.id);
        if (isUntouched(saved)) untouched.push(item.id);
        if (saved)
          savedLooks[item.id] =
            builderTemplates.find(
              (look) => look.id === saved.data.metadata.template,
            )?.name || "ATSHack";
      }
      if (!stopped) {
        setList(resumes.filter((r) => !untouched.includes(r.id)));
        setLooks(savedLooks);
      }
      const match = route.match(/^#\/r\/([a-zA-Z0-9-]{1,80})$/);
      const start = route.match(/^#\/start(?:\/([a-zA-Z0-9-]{1,80}))?$/);
      if (start) {
        // "Build my resume" (#/start) always starts a new one: a saved draft is only opened by its own link, never in its place.
        const wanted = start[1] ?? untouched[0];
        const candidate =
          wanted && resumes.some((r) => !r.editorUrl && r.id === wanted) ? await store.load(wanted) : null;
        const saved: SavedResume | null = candidate?.journey && !candidate.journey.complete ? candidate : null;
        if (!start[1] && saved) {
          location.replace(`#/start/${saved.id}`);
          return;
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
              bulletsSplit: true,
            },
          });
          if (stopped) return;
          window.ATSAnalytics?.toolStart("builder");
          // the address names the new resume, so a reload comes back to it
          location.replace(`#/start/${newId}`);
          return;
        }
        const opened = await mended(store, saved);
        if (!stopped) setRecord(opened!);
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
            if (!stopped && !fresh.has(resumeId)) setUnknownId(resumeId);
          }
          saved = await mended(store, saved);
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
        setError(ATSFriendlyError(e, "openResume"));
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
  // First paint is the final layout: the landing page itself (empty list) or the editor grid, never a centered loader box.
  if (loading || loadedRoute !== route)
    return /^#\/(r\/|start|import)/.test(route) ? (
      <EditorShell />
    ) : (
      <Landing list={[]} looks={{}} store={store} startLook={startLook} />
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
        unknown={unknownId === record.id}
      />
    );
  return (
    <Landing list={list} looks={looks} store={store} startLook={startLook} />
  );
}

function Workspace({
  initial,
  store,
  notify,
  resumes,
  unknown,
}: {
  initial: SavedResume;
  store: ResumeStore;
  notify: Notify;
  resumes: Awaited<ReturnType<ResumeStore["list"]>>;
  unknown: boolean;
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
  const journey = initial.journey;
  const journeyHref =
    journey && !journey.complete ? `#/start/${initial.id}` : undefined;
  const importNote =
    journeyHref &&
    journey?.source === "import" &&
    journey.readFellBack &&
    journey.step <= 1
      ? "Our reader did not answer in time, so we sorted your resume in your browser instead."
      : "";
  const [busy, setBusy] = useState("");
  const [exportKind, setExportKind] = useState<"PDF" | "DOCX">("PDF");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const readiness = downloadReadiness(data);
  const downloadReason = readiness.ready
    ? undefined
    : downloadMissingText(readiness.missing);
  function openDownload() {
    const readiness = downloadReadiness(current.current);
    if (!readiness.ready) {
      trackDownloadBlocked(readiness.missing);
      return;
    }
    if (!busy) setDownloadOpen(true);
  }
  const [payNote, setPayNote] = useState("");
  const [confirm, setConfirm] = useState<"start" | "delete" | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState("");
  const deleted = useRef(false);
  const reloading = useRef(false);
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
    if (!back || (!back.cancelled && !back.session)) {
      // No return from Stripe (tab closed, redirect blocked, app switched): still ask the server whether this resume id is already
      // paid, so a buyer who paid is unlocked on reopen and never sees a second checkout.
      void (async () => {
        try {
          const token = await store.accessToken?.();
          const access = await verifyAccess(initial.id, token);
          if (access.unlocked && access.via === "paid" && mounted.current)
            setPayNote(
              "Payment found. PDF and Word are unlocked for this resume.",
            );
        } catch {
          /* offline or busy: the Download dialog asks again */
        }
      })();
      return;
    }
    if (back.cancelled) {
      setMessage("Checkout cancelled. Your resume is unchanged.");
      return;
    }
    setPayNote("Checking your payment...");
    void (async () => {
      try {
        const token = await store.accessToken?.();
        const access = await verifyAccess(initial.id, token, back.session);
        if (access.unlocked) {
          const session = back.session;
          // An unlock can also come from Pro, a Tailor order, or a pack credit.
          // Match this return to a checkout created for this resume.
          if (
            session &&
            access.via === "paid" &&
            !access.source &&
            window.ATSAnalytics?.checkoutDetails(session)?.resumeId ===
              initial.id
          ) {
            void window.ATSAnalytics.trackPurchase(
              session,
              "builder",
              1,
              "builder_download",
              "Resume Builder Download",
            );
          }
          setPayNote("Payment confirmed. Your resume is ready to download.");
          if (downloadReadiness(current.current).ready) setDownloadOpen(true);
          else setMessage("Payment confirmed. Your download is unlocked.");
        } else {
          setPayNote("");
          setMessage(
            "We could not confirm that payment for this resume. Your resume is saved. If you were charged, keep your Stripe receipt and contact support.",
          );
        }
      } catch (e) {
        setPayNote("");
        setMessage(ATSFriendlyError(e, "paymentReturn"));
      }
    })();
  }, [initial.id, store]);
  const [view, setView] = useState<EditorView>("page");
  const [mode, setMode] = useState<"write" | "design">("write");
  const [flash, setFlash] = useState<
    (BlockTarget & { nonce: number; source: "preview" | "editor" }) | null
  >(null);
  const [active, setActive] = useState<BlockTarget | null>(null);
  const flashNonce = useRef(0);
  const target = flash?.source === "preview" ? flash : null;
  const reveal = flash?.source === "editor" ? flash : null;
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => {
      setFlash((current) => (current === flash ? null : current));
    }, blockFlashMs);
    return () => clearTimeout(timer);
  }, [flash]);
  const onActiveChange = useCallback((block: BlockTarget | null) => {
    setActive((previous) => (sameBlock(previous, block) ? previous : block));
    if (block) {
      setFlash((previous) =>
        previous?.source === "editor" && !sameBlock(previous, block)
          ? null
          : previous,
      );
    }
  }, []);
  const onReveal = (block: BlockTarget) => {
    setFlash({ ...block, nonce: ++flashNonce.current, source: "editor" });
  };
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
    if (deleted.current || reloading.current) return Promise.resolve();
    if (
      !savedChange.current &&
      current.current === initial.data &&
      name === initial.name
    )
      return Promise.resolve();
    // Write only what this tab has not yet saved, and count it as saved only after the save worked: an old copy in a
    // hidden or closing tab must never write over a newer edit from another tab, and a failed save is tried again.
    if (
      savedChange.current &&
      current.current === persisted.current.data &&
      name === persisted.current.name
    )
      return Promise.resolve();
    const at = ++version.current;
    const sent = { data: current.current, name };
    setSave("Saving...");
    setSaveError("");
    return store
      .save(initial.id, { name, data: current.current, hasSavedChanges: true })
      .then(
        () => {
          savedChange.current = true;
          persisted.current = sent;
          if (at === version.current)
            setSave(store.status?.() || "Saved on this device");
        },
        (e) => {
          if (at === version.current) {
            setSave("Changes not saved");
            setSaveError(ATSFriendlyError(e, "saveLocal"));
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
  // B-004 (12-24): the same resume open in two tabs. The other tab's save arrives as a storage event; reload at once when
  // this tab has nothing unsaved and nobody is typing, otherwise say so with a button (never silently overwrite).
  const [otherTab, setOtherTab] = useState(false);
  useEffect(() => {
    const key = `atshack.builder.${initial.id}`;
    let lastTyped = 0;
    const typed = () => {
      lastTyped = Date.now();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== key || !event.newValue || deleted.current) return;
      try {
        const record = JSON.parse(event.newValue) as { data?: unknown };
        if (JSON.stringify(record.data) === JSON.stringify(current.current))
          return;
      } catch {
        return;
      }
      const stamp = Number(sessionStorage.getItem("atshack.tabsync") || 0);
      const quiet =
        Date.now() - lastTyped > 2500 &&
        current.current === persisted.current.data &&
        Date.now() - stamp > 10000;
      if (quiet) {
        sessionStorage.setItem("atshack.tabsync", String(Date.now()));
        reloading.current = true;
        location.reload();
      } else setOtherTab(true);
    };
    addEventListener("storage", onStorage);
    addEventListener("input", typed, true);
    return () => {
      removeEventListener("storage", onStorage);
      removeEventListener("input", typed, true);
    };
  }, [initial.id]);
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
    if (next !== "write") setActive(null);
    if (next === "design" || (next === "page" && reveal)) setFlash(null);
  };
  const selectBlock = ({ sectionId, itemId, field }: BlockTarget) => {
    if (sectionId !== "basics" && !sectionOrder(data).includes(sectionId))
      return;
    if (
      itemId &&
      !entriesOf(data, sectionId).some((entry) => entry.id === itemId)
    )
      itemId = undefined;
    choose("write");
    setFlash({
      sectionId,
      itemId,
      field,
      nonce: ++flashNonce.current,
      source: "preview",
    });
  };
  // Download pressed too early: the reason beside the button lights up and is read out, and the cursor goes to the empty box.
  const [blockedPress, setBlockedPress] = useState(0);
  const downloadBlocked = (missing: string[]) => {
    setBlockedPress((n) => n + 1);
    if (missing.includes("your name"))
      selectBlock({ sectionId: "basics", field: "name" });
    else if (missing.includes("email or phone"))
      selectBlock({ sectionId: "basics", field: "email" });
    else {
      const order = sectionOrder(data);
      const first = order.includes("summary") ? "summary" : order[0];
      if (first) selectBlock({ sectionId: first });
    }
  };
  async function newResume() {
    try {
      await persist();
      window.ATSAnalytics?.toolStart("builder");
      const next = id();
      fresh.add(next);
      location.hash = `/r/${next}`;
    } catch {
      /* Keep this document open until the save or a backup succeeds. */
    }
  }
  // B-005: the dialog shows the same file name the browser will save.
  const fileBase =
    (data.basics.name || name || "Resume")
      .replace(/[^\p{L}\p{N} ._-]/gu, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 100) || "Resume";
  const download = (blob: Blob, extension: string) => {
    const filename = fileBase;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filename}-resume.${extension}`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  /** False when the file could not be made. `free` is the free PDF, for the count only. */
  async function exportFile(kind: "PDF" | "DOCX" | "JSON", free = false) {
    setBusy(kind);
    setMessage("");
    try {
      if (kind !== "JSON")
        download(await resumeFile(kind, data), kind.toLowerCase());
      else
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
      if (kind !== "JSON")
        countDownload(kind, data.metadata.template, free);
      setMessage(`${kind} downloaded.`);
      return true;
    } catch (e) {
      setMessage(ATSFriendlyError(e, "download"));
      return false;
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
            bulletsSplit: true,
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
      setConfirmError(ATSFriendlyError(e, "delete"));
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
      setMessage(ATSFriendlyError(e, "import"));
    }
  }
  return (
    <div className={`workspace mobile-${view}`}>
      <style>{`
        .workspace-download { display: flex; align-items: center; gap: var(--bx-2); }
        .workspace-download button { padding-inline: var(--bx-5); }
        .workspace-mobile-download-note { display: none; }
        @media (max-width: 767px) {
          .workspace .document-actions {
            grid-template-columns: auto minmax(0, 1fr);
            grid-template-areas: "title title" "history more";
          }
          .workspace .exports > .more-menu { justify-self: end; }
          .workspace-download { display: none; }
          .workspace-mobile-download-note { display: block; }
        }
      `}</style>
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
            {switchOptions([
              ...resumes.filter((r) => r.id !== initial.id),
              { id: initial.id, name },
            ]).map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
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
          <div className="workspace-download">
            {downloadReason && (
              <span
                key={blockedPress}
                id="workspace-download-reason"
                className={blockedPress ? "is-pressed" : undefined}
                role={blockedPress ? "alert" : undefined}
              >
                {downloadReason}
              </span>
            )}
            <DownloadButton
              data={data}
              readiness={readiness}
              busy={Boolean(busy)}
              className="primary"
              describedBy="workspace-download-reason"
              onBlocked={downloadBlocked}
              onOpen={openDownload}
            />
          </div>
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
                  {switchOptions([
                    ...resumes.filter((r) => r.id !== initial.id),
                    { id: initial.id, name },
                  ]).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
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
      <SaveIssueNote store={store} id={initial.id} beforeRetry={() => persist().catch(() => undefined)} />
      {unknown && (
        <div className="save-issue" role="status" data-testid="unknown-resume">
          <span>We couldn't find that resume on this device, so this one is blank.</span>
          <button type="button" onClick={() => (location.hash = "/start")}>
            Start over
          </button>
        </div>
      )}
      {downloadOpen && (
        <DownloadDialog
          data={data}
          name={`${fileBase}-resume`}
          format={exportKind}
          resumeId={initial.id}
          store={store}
          note={payNote}
          onBeforePay={async () => {
            await persist();
            await store.flush?.();
          }}
          onClose={() => setDownloadOpen(false)}
          onDownload={exportFile}
          onUseFreeLook={() =>
            update((draft) => {
              draft.metadata.template = FREE_LOOK;
            }, true)
          }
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
            {paidSession(initial.id) || tailorSession(initial.id)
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
      {otherTab && (
        <div className="error" role="alert">
          This resume was changed in another tab. Your changes in this tab will
          replace them when they save.{" "}
          <button
            type="button"
            onClick={() => {
              reloading.current = true;
              location.reload();
            }}
          >
            Load the other tab&apos;s version
          </button>
        </div>
      )}
      {(busy || message || importNote) && (
        <div className="message" role="status">
          {busy ? `Preparing ${busy}...` : message || importNote}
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
              <WritePanel
                data={data}
                update={update}
                journeyHref={journeyHref}
                target={target}
                onActiveChange={onActiveChange}
                onReveal={onReveal}
              />
            ) : (
              <DesignPanel
                data={data}
                update={update}
                price={!looksCovered(initial.id)}
              />
            )}
          </div>
        </aside>
        <Preview
          data={data}
          highlight={reveal ?? active ?? target}
          flashKey={reveal?.nonce ?? (active ? undefined : target?.nonce)}
          onSelectBlock={selectBlock}
          onPageChoiceChange={(choice) =>
            update((draft) => {
              draft.pageChoice = choice;
            }, true)
          }
        />
      </main>
      {downloadReason && (
        <div
          key={`note-${blockedPress}`}
          id="mobile-download-reason"
          className={`download-note workspace-mobile-download-note${blockedPress ? " is-pressed" : ""}`}
          role={blockedPress ? "alert" : undefined}
        >
          {downloadReason}
        </div>
      )}
      <MobileTabBar
        view={view}
        onModeChange={choose}
        download={
          <DownloadButton
            data={data}
            readiness={readiness}
            busy={Boolean(busy)}
            describedBy="mobile-download-reason"
            onBlocked={downloadBlocked}
            onOpen={openDownload}
          />
        }
      />
    </div>
  );
}
