// Adapted from upstream editor/chrome/shell.tsx MobileTabBar. Only local editor modes remain.
export type EditorView = "write" | "design" | "page";
export function MobileTabBar({
  view,
  onModeChange,
}: {
  view: EditorView;
  onModeChange: (view: EditorView) => void;
}) {
  return (
    <nav aria-label="Editor views" className="mobile-tab-bar" role="tablist">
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
    </nav>
  );
}
