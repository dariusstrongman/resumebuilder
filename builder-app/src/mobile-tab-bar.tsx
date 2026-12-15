import type { ReactNode } from "react";

// Adapted from upstream editor/chrome/shell.tsx MobileTabBar. Only local editor modes remain.
export type EditorView = "write" | "design" | "page";
export function MobileTabBar({
  view,
  onModeChange,
  download,
}: {
  view: EditorView;
  onModeChange: (view: EditorView) => void;
  download: ReactNode;
}) {
  return (
    <nav aria-label="Editor actions" className="mobile-tab-bar">
      <div
        role="tablist"
        aria-label="Editor views"
        style={{ display: "flex", flex: 3 }}
      >
        {(
          [
            { view: "write", label: "Write" },
            { view: "design", label: "Design" },
            { view: "page", label: "Preview" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.view}
            type="button"
            role="tab"
            aria-selected={view === tab.view}
            onClick={() => onModeChange(tab.view)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {download}
    </nav>
  );
}
