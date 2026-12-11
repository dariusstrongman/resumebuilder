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
    <nav aria-label="Editor views" className="mobile-tab-bar">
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
          aria-current={view === tab.view ? "page" : undefined}
          onClick={() => onModeChange(tab.view)}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
