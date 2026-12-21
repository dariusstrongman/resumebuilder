import { ATSFriendlyError } from "./friendly-error";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  DOWNLOAD_FORMAT,
  PRICE_LABEL,
  PRO_LABEL,
  TRUST_LINE,
  CODE_REASON,
  createCheckout,
  normalizeCode,
  packCredits,
  useCode,
  usePackCredit,
  verifyAccess,
  type Access,
} from "./paywall";
import {
  downloadMissingText,
  downloadReadiness,
  trackDownloadBlocked,
} from "./readiness";
import type { ResumeStore } from "./store";
import type { ResumeData } from "./vendor/schema/resume/data";

export function DownloadButton({
  data,
  readiness = downloadReadiness(data),
  busy = false,
  className,
  describedBy,
  onOpen,
}: {
  data: ResumeData;
  readiness?: ReturnType<typeof downloadReadiness>;
  busy?: boolean;
  className?: string;
  describedBy?: string;
  onOpen: () => void;
}) {
  const disabled = !readiness.ready || busy;
  const click = () => {
    const { ready, missing } = downloadReadiness(data);
    if (!ready) {
      trackDownloadBlocked(missing);
      return;
    }
    if (!busy) onOpen();
  };
  return (
    <span
      style={{ display: "grid", flex: 1 }}
      onClick={!readiness.ready ? click : undefined}
    >
      <button
        type="button"
        className={className}
        disabled={disabled}
        aria-disabled={disabled}
        aria-describedby={!readiness.ready ? describedBy : undefined}
        style={!readiness.ready ? { pointerEvents: "none" } : undefined}
        onClick={click}
      >
        Download
      </button>
    </span>
  );
}

type State =
  | { kind: "checking" }
  | { kind: "locked"; credits: number }
  | { kind: "unlocked"; via: "pro" | "paid"; source?: "tailor" | "pack" }
  | { kind: "redirecting" }
  | { kind: "error"; message: string };

/** The site bar's Tailor button shows the credits left; after a spend it gets the new number so every screen agrees. */
function tellMenubar(packCredits: number) {
  try {
    let plan: Record<string, unknown> = {};
    try {
      plan = JSON.parse(localStorage.getItem("atsPlan") || "{}") ?? {};
    } catch {
      plan = {};
    }
    document.dispatchEvent(
      new CustomEvent("atshack:plan", {
        detail: { pro: plan.pro === true, proLeft: plan.proLeft, packCredits },
      }),
    );
  } catch {
    /* the bar is decoration; a missing event never blocks the download */
  }
}

export function DownloadDialog({
  data,
  name,
  format,
  resumeId,
  store,
  note,
  onBeforePay,
  onClose,
  onDownload,
}: {
  data: ResumeData;
  name: string;
  format: string;
  resumeId: string;
  store: ResumeStore;
  note?: string;
  /** Saves the resume (and flushes the account copy) before the page leaves for Stripe. */
  onBeforePay: () => Promise<void>;
  onClose: () => void;
  onDownload: () => void | Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef(document.activeElement as HTMLElement | null);
  const trackedOpen = useRef(false);
  const latestData = useRef(data);
  latestData.current = data;
  const { ready, missing } = downloadReadiness(data);
  const [accessState, setState] = useState<State>({ kind: "checking" });
  const state = ready ? accessState : { kind: "blocked" as const };
  const [restoreNote, setRestoreNote] = useState("");
  // 12-21 code box: the same "Have a 10-pack code?" the Tailor has. Its slot is always laid out (NO_SHIFT: opening it moves nothing).
  const [codeOpen, setCodeOpen] = useState(false);
  const [code, setCode] = useState("");
  const [codeNote, setCodeNote] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const codeToggle = useRef<HTMLButtonElement>(null);
  const check = useCallback(async (): Promise<Access> => {
    const token = await store.accessToken?.();
    return verifyAccess(resumeId, token);
  }, [resumeId, store]);
  /** 10-pack credits of the signed-in member (0 when signed out): offered next to the $1 button, never spent without a click. */
  const credits = useCallback(async (): Promise<number> => {
    const token = await store.accessToken?.();
    return packCredits(resumeId, token);
  }, [resumeId, store]);
  const run = useCallback(
    (restoring = false) => {
      setState({ kind: "checking" });
      setRestoreNote("");
      check().then(
        async (a) => {
          const left = a.unlocked ? 0 : await credits();
          setState(
            a.unlocked && a.via
              ? { kind: "unlocked", via: a.via, source: a.source }
              : { kind: "locked", credits: left },
          );
          if (restoring && !a.unlocked)
            setRestoreNote(
              "No payment found for this resume yet. If you just paid, wait a minute and try again.",
            );
        },
        (e: unknown) =>
          setState({
            kind: "error",
            message: ATSFriendlyError(e, "pay"),
          }),
      );
    },
    [check, credits],
  );
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    if (!trackedOpen.current) {
      trackedOpen.current = true;
      window.ATSAnalytics?.track("download_open", {
        tool: "builder",
        ready: downloadReadiness(latestData.current).ready ? 1 : 0,
      });
    }
    return () => {
      element?.close();
      returnTo.current?.focus();
    };
  }, []);
  useEffect(() => {
    if (ready) run();
  }, [ready, run]);
  const fail = (e: unknown, context = "pay") =>
    setState({
      kind: "error",
      message: ATSFriendlyError(e, context),
    });
  const pay = async () => {
    if (!downloadReadiness(latestData.current).ready) return;
    setState({ kind: "redirecting" });
    try {
      await onBeforePay();
      const token = await store.accessToken?.();
      const url = await createCheckout(resumeId, latestData.current, token);
      if (url) {
        window.ATSAnalytics?.track("begin_checkout", { tool: "builder" });
        location.assign(url);
      } else run(); // already paid for this resume: straight to download, no second checkout
    } catch (e) {
      fail(e);
    }
  };
  const spendCredit = async () => {
    if (!downloadReadiness(latestData.current).ready) return;
    setState({ kind: "checking" });
    try {
      const token = await store.accessToken?.();
      if (!downloadReadiness(latestData.current).ready) return;
      if (!token) return run();
      const a = await usePackCredit(resumeId, latestData.current, token);
      if (a.unlocked && a.via) {
        setState({ kind: "unlocked", via: a.via, source: a.source ?? "pack" });
        if (a.spent && a.creditsLeft !== undefined) tellMenubar(a.creditsLeft);
      } else {
        setState({ kind: "locked", credits: 0 });
        setRestoreNote(
          a.noCredit
            ? "You have no pack credits left. Pay $1 to download this resume."
            : "We could not use a pack credit. Nothing was spent.",
        );
      }
    } catch (e) {
      fail(e);
    }
  };
  const applyCode = async () => {
    const value = normalizeCode(code);
    if (!value || codeBusy) return;
    if (!/^[A-Z0-9-]{4,64}$/.test(value)) return setCodeNote(CODE_REASON.bad_code);
    if (!downloadReadiness(latestData.current).ready) return;
    setCodeBusy(true);
    setRestoreNote(""); // a Restore result never sits next to a code message
    setCodeNote("Checking your code...");
    try {
      const token = await store.accessToken?.();
      const a = await useCode(resumeId, latestData.current, value, token);
      if (a.unlocked && a.via) {
        setCodeNote("");
        setState({ kind: "unlocked", via: a.via, source: a.source });
        if (a.spent && a.usesLeft !== undefined)
          setRestoreNote(
            `Code used. ${a.usesLeft} ${a.usesLeft === 1 ? "use" : "uses"} left on this code.`,
          );
      } else
        setCodeNote(
          CODE_REASON[a.reason ?? ""] ?? "Code not used. Nothing was spent.",
        );
    } catch (e) {
      setCodeNote(ATSFriendlyError(e, "codeCheck"));
    } finally {
      setCodeBusy(false);
    }
  };
  const closeCode = () => {
    setCodeOpen(false);
    setCode("");
    setCodeNote("");
    // the toggle is shown again on the next render; focus it then
    requestAnimationFrame(() => codeToggle.current?.focus({ preventScroll: true }));
  };
  const download = async () => {
    if (!downloadReadiness(latestData.current).ready) return;
    // The server is asked again at the moment of download, not just when the dialog opened.
    try {
      const a = await check();
      if (!downloadReadiness(latestData.current).ready) return;
      if (!a.unlocked) return run();
      onClose();
      void onDownload();
    } catch (e) {
      fail(e, "paymentReturn");
    }
  };
  const unlocked = state.kind === "unlocked";
  return (
    <dialog
      ref={dialog}
      className="download-dialog"
      data-paywall="pay"
      data-state={state.kind}
      aria-labelledby="paywall-heading"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id="paywall-heading">Download your resume</h2>
      <dl>
        <div>
          <dt>File name</dt>
          <dd>
            {name}.{format.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt>Format</dt>
          <dd>{DOWNLOAD_FORMAT}</dd>
        </div>
      </dl>
      {!ready && <p role="status">{downloadMissingText(missing)}</p>}
      {ready && note && <p role="status">{note}</p>}
      {state.kind === "checking" && (
        <p role="status">Checking your download...</p>
      )}
      {(state.kind === "locked" || state.kind === "redirecting") && (
        <p className="price-line">
          <strong>{PRICE_LABEL}</strong>, one time. No subscription.
        </p>
      )}
      {state.kind === "locked" && state.credits > 0 && (
        <p>
          You have {state.credits} pack{" "}
          {state.credits === 1 ? "credit" : "credits"}. Using one unlocks PDF
          and Word for this resume for good.
        </p>
      )}
      {unlocked && (
        <p className="price-line">
          <strong>
            {state.via === "pro"
              ? PRO_LABEL
              : state.source === "pack"
                ? "Pack credit used"
                : "Paid"}
          </strong>
          {state.via === "pro"
            ? ". Your Pro plan covers PDF and Word."
            : ". PDF and Word are unlocked for this resume."}
        </p>
      )}
      {restoreNote && (unlocked || (state.kind === "locked" && !codeOpen)) && (
        <p role="status">{restoreNote}</p>
      )}
      {state.kind === "error" && <p role="alert">{state.message}</p>}
      <div className="payment-actions">
        {state.kind === "locked" && (
          <button
            autoFocus
            type="button"
            className="primary"
            data-paywall="pay"
            disabled={!ready}
            aria-disabled={!ready}
            onClick={() => void pay()}
          >
            Pay $1 and download
          </button>
        )}
        {unlocked && (
          <button
            autoFocus
            type="button"
            className="primary"
            data-paywall="download"
            disabled={!ready}
            aria-disabled={!ready}
            onClick={() => void download()}
          >
            Download {format}
          </button>
        )}
        {state.kind === "redirecting" && (
          <button type="button" className="primary" disabled>
            Opening secure checkout...
          </button>
        )}
        {state.kind === "error" && (
          <button type="button" className="primary" onClick={() => run()}>
            Try again
          </button>
        )}
        {state.kind === "locked" && state.credits > 0 && (
          <button
            type="button"
            data-paywall="pack"
            onClick={() => void spendCredit()}
          >
            Use 1 pack credit ({state.credits} left)
          </button>
        )}
        {state.kind === "locked" && (
          <div className="code-slot" data-paywall="code" data-open={codeOpen}>
            <button
              ref={codeToggle}
              type="button"
              className="link-button code-toggle"
              aria-expanded={codeOpen}
              aria-controls="download-code-row"
              hidden={codeOpen}
              onClick={() => {
                setCodeOpen(true);
                setRestoreNote("");
                requestAnimationFrame(() =>
                  codeInput.current?.focus({ preventScroll: true }),
                );
              }}
            >
              Have a 10-pack code?
            </button>
            <form
              id="download-code-row"
              className="code-row"
              hidden={!codeOpen}
              onSubmit={(e) => {
                e.preventDefault();
                void applyCode();
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  closeCode();
                }
              }}
            >
              <label className="sr-only" htmlFor="download-code">
                10-pack code
              </label>
              <input
                ref={codeInput}
                id="download-code"
                type="text"
                value={code}
                placeholder="PACK-XXXX-XXXX"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-describedby="download-code-note"
                aria-invalid={Boolean(codeNote) && !codeBusy}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (!codeBusy) setCodeNote("");
                }}
              />
              <button type="submit" disabled={codeBusy || !normalizeCode(code)}>
                {codeBusy ? "Checking..." : "Apply"}
              </button>
              <button
                type="button"
                className="link-button"
                aria-label="Close the code box"
                onClick={closeCode}
              >
                Close
              </button>
            </form>
            <small id="download-code-note" className="code-note" role="status">
              {codeOpen ? codeNote : ""}
            </small>
          </div>
        )}
        {state.kind === "locked" && (
          <button
            type="button"
            className="link-button"
            data-paywall="restore"
            onClick={() => run(true)}
          >
            Already paid? Restore my download
          </button>
        )}
        {state.kind === "locked" && (
          <small className="trust-line" data-trust-line>
            {TRUST_LINE}
          </small>
        )}
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}
