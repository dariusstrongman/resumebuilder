import type { PageChoiceValue } from "./page-choice";

export function PageChoice({
  choice,
  onChange,
}: {
  choice: PageChoiceValue;
  onChange: (choice: PageChoiceValue) => void;
}) {
  return (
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
  );
}
