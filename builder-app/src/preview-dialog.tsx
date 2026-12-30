import { pressedOutside } from "./outside-click";
import { useEffect, useRef, type ReactNode } from "react";

/** Native modal provides inert background, a focus trap and Escape handling. */
export function PreviewDialog({
  title,
  children,
  onClose,
  sheet = false,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  sheet?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const returnTo = useRef(document.activeElement as HTMLElement | null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      returnTo.current?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`preview-dialog ${sheet ? "preview-sheet" : ""}`}
      aria-label={title}
      onMouseDown={(e) => {
        if (pressedOutside(e)) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-top">
        <h2>{title}</h2>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          aria-label={`Close ${title}`}
        >
          Close
        </button>
      </div>
      {children}
    </dialog>
  );
}
