import { pageChoiceNote, type PageChoiceValue } from "./page-choice";

export function PageChoice({
  choice,
  onChange,
  renderedPages,
}: {
  choice: PageChoiceValue;
  onChange: (choice: PageChoiceValue) => void;
  renderedPages?: number;
}) {
  const note =
    renderedPages === undefined ? "" : pageChoiceNote(choice, renderedPages);
  return (
    <div style={{ padding: "var(--bx-2) var(--bx-gutter)" }}>
      <div className="zoom" role="group" aria-label="Resume length">
        {([1, 2] as const).map((pages) => (
          <button
            key={pages}
            type="button"
            aria-pressed={choice === pages}
            onClick={() => onChange(pages)}
          >
            {pages === 1 ? "1 page" : "2 pages"}
          </button>
        ))}
      </div>
      {note && <div role="status">{note}</div>}
    </div>
  );
}
