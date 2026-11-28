import type { ExportOptions } from "../services/api";

const SWATCHES = ["#FFFFFF", "#1E1E1E", "#F2C200", "#E03C31", "#1F6FD1", "#2E9E4F", "#F47B20", "#8A8D91"];

interface ColorFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ label, hint, value, onChange }: ColorFieldProps) {
  return (
    <div className="color-field">
      <div className="color-field-head">
        <span>{label}</span>
        <small>{hint}</small>
      </div>
      <div className="color-field-row">
        <input
          type="color"
          value={value.toLowerCase()}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          aria-label={`${label} color`}
        />
        <code>{value.toUpperCase()}</code>
        <div className="swatches">
          {SWATCHES.map((s) => (
            <button
              key={s}
              type="button"
              className={`swatch${s === value.toUpperCase() ? " selected" : ""}`}
              style={{ background: s }}
              title={s}
              aria-label={`${label} ${s}`}
              onClick={() => onChange(s)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ExportSettingsProps {
  value: ExportOptions;
  onChange: (next: ExportOptions) => void;
}

export function ExportSettings({ value, onChange }: ExportSettingsProps) {
  const set = (patch: Partial<ExportOptions>) => onChange({ ...value, ...patch });
  const is3mf = value.format === "3mf";

  return (
    <section className="panel export-panel">
      <div className="export-format">
        <span>File format</span>
        <div className="mode-toggle">
          <button type="button" className={is3mf ? "active" : ""} onClick={() => set({ format: "3mf" })}>
            3MF · two colors
          </button>
          <button type="button" className={!is3mf ? "active" : ""} onClick={() => set({ format: "stl" })}>
            STL · single body
          </button>
        </div>
        <p className="export-note">
          {is3mf
            ? "Base prints with filament 1, text and symbols with filament 2 — set slot 2 to white (or any color) in Bambu Studio / OrcaSlicer. Your printer and process presets are left untouched."
            : "One merged mesh. Use a color change at layer 3 (0.2 mm layers) to get two colors."}
        </p>
      </div>
      <div className="export-colors">
        <span className="export-colors-title">Preview colors</span>
        <ColorField label="Base" hint="filament 1" value={value.baseColor} onChange={(c) => set({ baseColor: c })} />
        <ColorField label="Text & symbols" hint="filament 2" value={value.markColor} onChange={(c) => set({ markColor: c })} />
      </div>
    </section>
  );
}
