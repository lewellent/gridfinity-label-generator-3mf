import { LABEL_FONTS } from "../data/fonts";

interface FontPickerProps {
  value: string;
  sample: string;
  onChange: (id: string) => void;
}

export function FontPicker({ value, sample, onChange }: FontPickerProps) {
  return (
    <section className="card">
      <h2>Font</h2>
      <div className="fonts" role="radiogroup" aria-label="Label font">
        {LABEL_FONTS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={value === f.id}
            className="font-option"
            onClick={() => onChange(f.id)}
          >
            <span className="font-sample" style={{ fontFamily: f.css, fontWeight: f.weight }}>
              {sample.trim() || "M3x10"}
            </span>
            <span className="font-name">{f.name}</span>
            <span className="font-note">{f.note}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
