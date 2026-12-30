import { pressedOutside } from "./outside-click";
import { useEffect, useRef, type ReactNode } from "react";

/** A modal that says exactly what will happen. Cancel is focused first so Enter never confirms by accident. */
export function ConfirmDialog({
  title,
  children,
  confirm,
  busy,
  error,
  onConfirm,
  onCancel,
}: {
  title: string;
  children: ReactNode;
  confirm: string;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    dialog.current?.showModal();
    return () => {
      returnTo.current?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="download-dialog confirm-dialog"
      aria-labelledby="confirm-heading"
      onMouseDown={(e) => {
        if (!busy && pressedOutside(e)) onCancel();
      }}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id="confirm-heading">{title}</h2>
      {children}
      {error && <p role="alert">{error}</p>}
      <div className="payment-actions confirm-actions">
        <button autoFocus type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="primary danger"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Working..." : confirm}
        </button>
      </div>
    </dialog>
  );
}

/** The 8-second Undo toast. */
export function UndoToast({
  message,
  onUndo,
}: {
  message: string;
  onUndo: () => void;
}) {
  return (
    <div className="undo-toast" role="status" data-testid="undo-toast">
      <span>{message}</span>
      <button type="button" onClick={onUndo}>
        Undo
      </button>
    </div>
  );
}
