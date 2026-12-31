import { pressedOutside } from "./outside-click";
import { ATSFriendlyError } from "./friendly-error";
import { useCallback, useEffect, useRef, useState } from "react";
import { FREE_PDF, pdfIsFree } from "./offer";
import {
  DOWNLOAD_FORMAT,
  PRICE_LABEL,
  PRO_LABEL,
  TRUST_LINE,
  CODE_REASON,
  createCheckout,
  looksCovered,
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
import { sendToTailor } from "./tailor-handoff";
import type { ResumeData } from "./vendor/schema/resume/data";

export function DownloadButton({
  data,
  readiness = downloadReadiness(data),
  busy = false,
  className,
  describedBy,
  label,
  onBlocked,
  onOpen,
}: {
  data: ResumeData;
  readiness?: ReturnType<typeof downloadReadiness>;
  busy?: boolean;
  className?: string;
  describedBy?: string;
  /** Names the file and its price where the price is known before the click. */
  label?: string;
  /** Pressed too early: say what is missing at the button and go to the empty box. */
  onBlocked?: (missing: string[]) => void;
  onOpen: () => void;
}) {
  const disabled = !readiness.ready || busy;
  const click = () => {
    const { ready, missing } = downloadReadiness(data);
    if (!ready) {
      trackDownloadBlocked(missing);
      onBlocked?.(missing);
      return;
    }
    if (!busy) onOpen();
  };
  return (
    <span style={{ display: "grid", flex: label ? "1 1 auto" : 1 }}>
      <button
        type="button"
        className={className}
        /* Not ready is not off: a press, or Enter, answers with what is missing. */
        disabled={busy}
        aria-disabled={disabled}
        data-blocked={!readiness.ready || undefined}
        aria-describedby={!readiness.ready ? describedBy : undefined}
        onClick={click}
      >
        {label ?? "Download"}
      </button>
    </span>
  );
}

const [stripeTrust, refundTrust, supportTrust] = TRUST_LINE.split(" · ");
const supportEmail = supportTrust.replace("Questions? ", "");
const checkoutTrust = (
  <>
    <span>{stripeTrust} ·</span>{" "}
    <span>{refundTrust}</span>
  </>
);
const downloadFormats = [
  { kind: "PDF", label: "Download PDF" },
  { kind: "DOCX", label: "Download Word" },
] as const;

type State =
  | { kind: "checking"; credits: number }
  | { kind: "locked"; credits: number }
  | { kind: "unlocked"; via: "pro" | "paid"; source?: "tailor" | "pack" }
  | { kind: "redirecting"; credits: number }
  /** quiet: the check on opening failed. It never stands between a person and the free PDF. */
  | { kind: "error"; message: string; quiet?: boolean };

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
  onUseFreeLook,
}: {
  data: ResumeData;
  name: string;
  format: "PDF" | "DOCX";
  resumeId: string;
  store: ResumeStore;
  note?: string;
  /** Saves the resume (and flushes the account copy) before leaving the builder. */
  onBeforePay: () => Promise<void>;
  onClose: () => void;
  /** free: the free PDF, which no payment check stands in front of. Resolves to false when the file could not be made. */
  onDownload: (kind: "PDF" | "DOCX", free: boolean) => Promise<boolean>;
  /** Changes the look only; every word stays. */
  onUseFreeLook: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef(document.activeElement as HTMLElement | null);
  const trackedOpen = useRef(false);
  const latestData = useRef(data);
  latestData.current = data;
  const { ready, missing } = downloadReadiness(data);
  const [accessState, setState] = useState<State>({
    kind: "checking",
    credits: 0,
  });
  const state = ready ? accessState : { kind: "blocked" as const };
  const [restoreNote, setRestoreNote] = useState("");
  const [tailorBusy, setTailorBusy] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const [freeResult, setFreeResult] = useState<"" | "done" | "failed">("");
  const [covered] = useState(() => looksCovered(resumeId));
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
      setState((previous) => ({
        kind: "checking",
        credits: "credits" in previous ? previous.credits : 0,
      }));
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
            setRestoreNote("No payment found for this resume yet.");
        },
        (e: unknown) =>
          setState({
            kind: "error",
            message: ATSFriendlyError(e, "pay"),
            quiet: !restoring,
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
    if (state.kind !== "locked" || !downloadReadiness(latestData.current).ready)
      return;
    setState({ kind: "redirecting", credits: state.credits });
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
    if (state.kind !== "locked" || !downloadReadiness(latestData.current).ready)
      return;
    setState({ kind: "checking", credits: state.credits });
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
            ? "You have no pack credits left."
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
    if (!/^[A-Z0-9-]{4,64}$/.test(value))
      return setCodeNote(CODE_REASON.bad_code);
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
    requestAnimationFrame(() =>
      codeToggle.current?.focus({ preventScroll: true }),
    );
  };
  const download = async (kind: "PDF" | "DOCX") => {
    if (downloadBusy || !downloadReadiness(latestData.current).ready) return;
    setDownloadBusy(true);
    // The server is asked again at the moment of download, not just when the dialog opened.
    try {
      const a = await check();
      if (!dialog.current?.open || !downloadReadiness(latestData.current).ready)
        return;
      if (!a.unlocked) return run();
      onClose();
      void onDownload(kind, false);
    } catch (e) {
      fail(e, "paymentReturn");
    } finally {
      setDownloadBusy(false);
    }
  };
  /** The free PDF: drawn in this browser, so nothing is asked of the payment service. */
  const downloadFree = async () => {
    const now = latestData.current;
    if (downloadBusy || !downloadReadiness(now).ready || !pdfIsFree(now.metadata.template))
      return;
    setDownloadBusy(true);
    setFreeResult("");
    const made = await onDownload("PDF", true).catch(() => false);
    setFreeResult(made ? "done" : "failed");
    setDownloadBusy(false);
  };
  const unlocked = state.kind === "unlocked";
  const locked = state.kind === "locked";
  const checkout = "credits" in state;
  const checking = state.kind === "checking";
  const redirecting = state.kind === "redirecting";
  // Someone who already paid sees no price while we look that up, nor when the payment service can't answer.
  const failed = state.kind === "error";
  const priced = ready && !unlocked && !((checking || failed) && covered);
  const free = priced && pdfIsFree(data.metadata.template);
  const offerFreeLook = priced && FREE_PDF.on && !free;
  const quietError = state.kind === "error" && Boolean(state.quiet);
  // Paid before, service down: the PDF of the free look needs no answer, so it is still there, without a price.
  const pdfAnyway = ready && failed && covered && pdfIsFree(data.metadata.template);
  const wordFirst = format === "DOCX";
  const hasCredits = checkout && state.credits > 0;
  const showCode = codeOpen && !hasCredits;
  const status = unlocked
    ? state.via === "pro"
      ? `${PRO_LABEL}. PDF and Word are covered.`
      : state.source === "pack"
        ? "Pack credit used. PDF and Word are unlocked for this resume."
        : note || "Paid. PDF and Word are unlocked for this resume."
    : "";
  const statusLead = status.match(/^[^.]+\./)?.[0] ?? status;
  const actionNote = unlocked
    ? restoreNote
    : checkout
      ? showCode
        ? codeNote
        : restoreNote
      : "";
  const tailorDisabled = tailorBusy || redirecting || state.kind === "blocked";
  const tailor = async () => {
    if (tailorDisabled || !downloadReadiness(latestData.current).ready) return;
    setTailorBusy(true);
    try {
      await onBeforePay();
      await sendToTailor(latestData.current);
    } catch {
      setState({
        kind: "error",
        message: "The Tailor couldn’t open your resume. Try again.",
      });
    } finally {
      setTailorBusy(false);
    }
  };
  return (
    <dialog
      ref={dialog}
      className="download-dialog"
      data-paywall="pay"
      data-state={state.kind}
      aria-labelledby="paywall-heading"
      onMouseDown={(e) => {
        if (!tailorBusy && pressedOutside(e)) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!tailorBusy) onClose();
      }}
    >
      <button
        className="payment-close"
        type="button"
        aria-label="Cancel"
        disabled={tailorBusy}
        onClick={onClose}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
      <h2 id="paywall-heading">Download your resume</h2>
      <dl>
        <div>
          <dt>File name</dt>
          <dd title={`${name}.${format.toLowerCase()}`}>
            {name}.{format.toLowerCase()}
          </dd>
        </div>
        <div>
          <dt>Format</dt>
          <dd>{free ? "PDF free, Word $1" : DOWNLOAD_FORMAT}</dd>
        </div>
      </dl>
      <ul className="dl-perks" aria-label="What you get" role="list">
        <li>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 2h5l3 3v9H4zM9 2v3h3M6 9l1.5 1.5L10 8" />
          </svg>
          ATS-safe PDF
        </li>
        <li>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 2h5l3 3v9H4zM9 2v3h3M6 8h4m-4 2.5h4" />
          </svg>
          {free ? "No watermark" : "Word file"}
        </li>
        <li>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M13 8a5 5 0 1 1-1.5-3.6L13 6m0-3v3h-3" />
          </svg>
          {free ? "No account" : "Re-download free"}
        </li>
      </ul>
      <div className="payment-group">
        <div className="payment-summary">
          {state.kind === "blocked" && (
            <p role="status">{downloadMissingText(missing)}</p>
          )}
          {checking && !free && <span className="price-placeholder" aria-hidden="true" />}
          {free && freeResult === "" && (checkout || quietError) && (
            <p className="price-line">
              <strong>PDF free.</strong> Word is $1, one time.
            </p>
          )}
          {(free || pdfAnyway) && freeResult === "done" && (
            <p className="payment-status" role="status">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m3 8 3 3 7-7" />
              </svg>
              <strong>Your PDF is downloaded.</strong>
            </p>
          )}
          {(free || pdfAnyway) && freeResult === "failed" && (
            <p className="payment-alert" role="alert">
              The PDF could not be made. Your resume is saved. Try again.
            </p>
          )}
          {(locked || redirecting) && !free && (
            <p className="price-line">
              <strong>{PRICE_LABEL}</strong>
              {offerFreeLook
                ? ", or a free PDF in the ATSHack look."
                : ", one time. No subscription."}
            </p>
          )}
          {unlocked && (
            <p className="payment-status" role="status">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m3 8 3 3 7-7" />
              </svg>
              <span>
                <strong>{statusLead}</strong>
                {status.slice(statusLead.length)}
              </span>
            </p>
          )}
          {state.kind === "error" && !(free && quietError) && (
            <p className="payment-alert" role="alert">
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="8" cy="8" r="6" />
                <path d="M8 5v3m0 2.5h.01" />
              </svg>
              {state.message}
            </p>
          )}
        </div>
        {ready && (
          <div className="payment-controls">
            <div
              className="payment-actions"
              data-free={free || undefined}
              data-word-first={wordFirst || undefined}
              inert={tailorBusy || undefined}
            >
              {free && (
                <button
                  autoFocus={!wordFirst}
                  type="button"
                  className={wordFirst ? "payment-free" : "primary payment-free"}
                  data-paywall="free"
                  disabled={downloadBusy}
                  aria-disabled={downloadBusy}
                  onClick={() => void downloadFree()}
                >
                  Download PDF, free
                </button>
              )}
              {checkout && (
                <button
                  autoFocus={locked && !free}
                  type="button"
                  className={free && !wordFirst ? "payment-checkout" : "primary payment-checkout"}
                  data-paywall="pay"
                  disabled={!locked}
                  aria-disabled={!locked}
                  onClick={() => void pay()}
                >
                  {checking ? (
                    <span className="payment-progress" role="status">
                      <span className="payment-spinner" aria-hidden="true" />
                      {free ? "Checking..." : "Checking your download..."}
                    </span>
                  ) : redirecting ? (
                    <span className="payment-progress">
                      <span className="payment-spinner" aria-hidden="true" />
                      {free ? "Opening checkout..." : "Opening secure checkout..."}
                    </span>
                  ) : (
                    free ? "Word, $1" : "Pay $1 and download"
                  )}
                </button>
              )}
              {hasCredits && (
                <button
                  type="button"
                  data-paywall="pack"
                  disabled={!locked}
                  onClick={() => void spendCredit()}
                >
                  Use 1 pack credit ({state.credits} left)
                </button>
              )}
              {offerFreeLook && (
                <button
                  type="button"
                  className="payment-free-look"
                  data-paywall="free-look"
                  disabled={redirecting}
                  aria-describedby="free-look-note"
                  onClick={onUseFreeLook}
                >
                  Switch to the ATSHack look, PDF free
                </button>
              )}
              {offerFreeLook && (
                <small id="free-look-note" className="payment-note">
                  Only the look changes. Every word stays.
                </small>
              )}
              {unlocked && (
                <div className="payment-downloads">
                  {downloadFormats.map(({ kind, label }) => {
                    const selected = kind === format;
                    return (
                      <button
                        key={kind}
                        autoFocus={selected}
                        type="button"
                        className={kind === "PDF" ? "primary" : undefined}
                        data-paywall={selected ? "download" : "download-other"}
                        disabled={!ready || downloadBusy}
                        aria-disabled={!ready || downloadBusy}
                        onClick={() => void download(kind)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
              {pdfAnyway && (
                <button
                  autoFocus
                  type="button"
                  className="primary"
                  data-paywall="free"
                  disabled={downloadBusy}
                  aria-disabled={downloadBusy}
                  onClick={() => void downloadFree()}
                >
                  Download PDF
                </button>
              )}
              {state.kind === "error" && (
                <button
                  type="button"
                  className={free || pdfAnyway ? "payment-retry" : "primary payment-retry"}
                  onClick={() => run()}
                >
                  {free ? "Try Word again" : "Try again"}
                </button>
              )}
            </div>
            <div className="payment-trust">
              {unlocked && (
                <small className="trust-line trust-size" aria-hidden="true">
                  {checkoutTrust}
                </small>
              )}
              <small className="trust-line" data-trust-line>
                {unlocked ? <span>{refundTrust}</span> : checkoutTrust}
              </small>
            </div>
          </div>
        )}
        {checkout && (
          <div
            className="payment-link-slot code-slot"
            data-paywall="code"
            data-open={showCode}
            inert={!locked || tailorBusy || undefined}
          >
            <div className="payment-links" hidden={showCode}>
              <button
                type="button"
                className="link-button"
                data-paywall="restore"
                disabled={!locked}
                onClick={() => run(true)}
              >
                Already paid? Restore my download
              </button>
              {!hasCredits && (
                <button
                  ref={codeToggle}
                  type="button"
                  className="link-button code-toggle"
                  aria-expanded={showCode}
                  aria-controls="download-code-row"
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
              )}
            </div>
            <form
              id="download-code-row"
              className="code-row"
              hidden={!showCode}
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
          </div>
        )}
        {ready && !checkout && (
          <div className="payment-link-slot payment-links">
            <a className="link-button" href={`mailto:${supportEmail}`}>
              <span className="support-ask">Questions?</span>{" "}
              <span className="support-mail">{supportEmail}</span>
            </a>
          </div>
        )}
        <small id="download-code-note" className="payment-note" role="status">
          {actionNote}
        </small>
      </div>
      <section className="tailor-card" aria-labelledby="tailor-card-title">
        <div>
          <p id="tailor-card-title">
            {FREE_PDF.on ? "Applying to a certain job?" : "Applying to a specific job?"}
          </p>
          <p className="muted">
            {FREE_PDF.on
              ? "We match this resume to the posting."
              : "We tailor this resume to the posting. $1."}
          </p>
        </div>
        <button
          type="button"
          data-paywall="tailor"
          disabled={tailorDisabled}
          aria-disabled={tailorDisabled}
          onClick={() => void tailor()}
        >
          {FREE_PDF.on ? "Tailor it for $1" : "Tailor it"}
        </button>
      </section>
    </dialog>
  );
}
