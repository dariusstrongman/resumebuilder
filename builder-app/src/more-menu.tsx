import { useEffect, useRef, useState, type ReactNode } from "react";
export function MoreMenu({
  onBackup,
  onRestore,
  onStartOver,
  onDelete,
  children,
}: {
  onBackup: () => void;
  onRestore: () => void;
  onStartOver?: () => void;
  onDelete?: () => void;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open)
      host.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    const outside = (e: PointerEvent) => {
      if (!host.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div
      className="more-menu"
      ref={host}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          close();
        }
        if (e.key === "Tab") setOpen(false);
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          if (!open) {
            setOpen(true);
            return;
          }
          const items = [
            ...host.current!.querySelectorAll<HTMLElement>('[role="menuitem"]'),
          ];
          const i = items.indexOf(document.activeElement as HTMLElement);
          items[
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? items.length - 1
                : (i + (e.key === "ArrowDown" ? 1 : -1) + items.length) %
                  items.length
          ]?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        More
      </button>
      {open && (
        <div role="menu" aria-label="More resume actions">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              onBackup();
            }}
          >
            Save a copy to a file
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              onRestore();
            }}
          >
            Load from a file
          </button>
          {children}
          {onStartOver && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onStartOver();
              }}
            >
              Start over
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              role="menuitem"
              className="danger"
              onClick={() => {
                close();
                onDelete();
              }}
            >
              Delete this resume
            </button>
          )}
        </div>
      )}
    </div>
  );
}
