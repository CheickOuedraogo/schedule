import type { ColorKey } from "../lib/types";
import { COLORS, COLOR_KEYS } from "../lib/types";

export function ColorPicker({ value, onChange }: { value: ColorKey; onChange(c: ColorKey): void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Couleur">
      {COLOR_KEYS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          aria-label={c}
          className={`swatch${c === value ? " is-on" : ""}`}
          style={{ ["--c" as string]: COLORS[c] }}
          onClick={() => onChange(c)}
        />
      ))}
    </div>
  );
}
