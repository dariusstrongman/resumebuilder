import type { ReactNode } from "react";

/** Shared navigation and heading for every guided repeatable section. */
export function RepeatableEntry({
  noun,
  entries,
  index,
  onSelect,
  onRemove,
  children,
}: {
  noun: string;
  entries: { id: string; title: string; empty?: boolean }[];
  index: number;
  onSelect: (index: number) => void;
  onRemove: () => void;
  children: ReactNode;
}) {
  const current = entries[index];
  return (
    <>
      {entries.length > 1 && (
        <div className="item-tabs" aria-label={`${noun} entries`}>
          {entries.map((entry, i) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={i === index}
              onClick={() => onSelect(i)}
            >
              {entry.title || `${noun} ${i + 1}`}
            </button>
          ))}
        </div>
      )}
      {current && (
        <>
          <div className="repeatable-heading">
            <h2>
              {noun} {index + 1}
              {current.title ? `: ${current.title}` : ""}
            </h2>
            {!(entries.length === 1 && current.empty) && (
              <button type="button" className="remove-entry" onClick={onRemove}>
                Remove this {noun.toLowerCase()}
              </button>
            )}
          </div>
          {children}
        </>
      )}
    </>
  );
}
