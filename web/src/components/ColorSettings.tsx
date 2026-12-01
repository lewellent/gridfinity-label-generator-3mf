const SWATCHES = ["#FFFFFF", "#1E1E1E", "#F2C200", "#E03C31", "#1F6FD1", "#2E9E4F", "#F47B20", "#7A4A2A", "#8A8D91"];

export interface LabelColors {
  baseColor: string;
  markColor: string;
}

interface ColorFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ label, hint, value, onChange }: ColorFieldProps) {
  return (
    <div className="color-field">
      <div className="field-head">
        <span>{label}</span>
        <small>{hint}</small>
      </div>
      <div className="color-row">
        <label className="color-well" style={{ background: value }}>
          <input
            type="color"
            value={value.toLowerCase()}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            aria-label={`${label}: custom color`}
          />
        </label>
        <div className="swatches">
          {SWATCHES.map((s) => (
            <button
              key={s}
              type="button"
              className="swatch"
              aria-pressed={s === value.toUpperCase()}
              style={{ background: s }}
              title={s}
              aria-label={`${label}: ${s}`}
              onClick={() => onChange(s)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ColorSettingsProps {
  value: LabelColors;
  onChange: (next: LabelColors) => void;
  /** Bin mode has one part, so only the filament 1 color applies. */
  binOnly?: boolean;
}

/** Preview colors. The 3MF stores which filament each part uses, not the color itself. */
export function ColorSettings({ value, onChange, binOnly = false }: ColorSettingsProps) {
  const set = (patch: Partial<LabelColors>) => onChange({ ...value, ...patch });
  return (
    <section className="card">
      <h2>Colors</h2>
      {binOnly ? (
        <>
          <ColorField label="Bin" hint="Filament 1" value={value.baseColor} onChange={(c) => set({ baseColor: c })} />
          <p className="hint">This color is for the preview. The bin prints with filament 1.</p>
        </>
      ) : (
        <>
          <ColorField label="Label" hint="Filament 1" value={value.baseColor} onChange={(c) => set({ baseColor: c })} />
          <ColorField label="Text and symbols" hint="Filament 2" value={value.markColor} onChange={(c) => set({ markColor: c })} />
          <p className="hint">
            These colors are for the preview. In Bambu Studio or OrcaSlicer, load the text color into filament slot 2.
          </p>
        </>
      )}
    </section>
  );
}
