import { accents } from "./accents";

export function AccentPicker({
  value,
  onChange,
  label = "Accent color",
}: {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
}) {
  return (
    <fieldset className="accent-picker">
      <legend>{label}</legend>
      <div>
        {accents.map(({ name, hex }) => (
          <button
            type="button"
            key={hex}
            aria-label={`${label}: ${name}`}
            title={name}
            aria-pressed={value === hex}
            style={{ "--swatch": hex } as React.CSSProperties}
            onClick={() => onChange(hex)}
          >
            <span aria-hidden="true">{value === hex ? "✓" : ""}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}
