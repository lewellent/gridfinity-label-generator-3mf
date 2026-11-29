import { useState } from "react";
import { LabelForm } from "./components/LabelForm";
import { LabelPreview } from "./components/LabelPreview";
import { ColorSettings, type LabelColors } from "./components/ColorSettings";
import { FontPicker } from "./components/FontPicker";
import { downloadLabel } from "./services/api";
import { saveBlob } from "./services/download";
import { DEFAULT_FONT } from "./data/fonts";
import type { LabelInput } from "./types/label";

const FORM_ID = "label-form";
const WIDTHS = [1, 2, 3] as const;

function slugifyTitle(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "label"
  );
}

export function App() {
  const [previewLabel, setPreviewLabel] = useState<LabelInput | null>(null);
  const [font, setFont] = useState(DEFAULT_FONT);
  const [labelWidth, setLabelWidth] = useState<1 | 2 | 3>(1);
  const [colors, setColors] = useState<LabelColors>({ baseColor: "#1E1E1E", markColor: "#FFFFFF" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleDownload = async (label: LabelInput) => {
    setError("");
    setBusy(true);
    try {
      saveBlob(await downloadLabel(label), `${slugifyTitle(label.title)}.3mf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The 3MF could not be created.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <header className="masthead">
        <h1>Bin Label Maker</h1>
        <p>Two-color labels for Gridfinity bins, downloaded as a 3MF that's ready to slice.</p>
      </header>

      <section className="stage" aria-label="Label preview">
        <div className="tray">
          <LabelPreview label={previewLabel} baseColor={colors.baseColor} markColor={colors.markColor} />
        </div>
        <div className="stage-bar">
          <div className="seg" role="group" aria-label="Label width">
            {WIDTHS.map((w) => (
              <button key={w} type="button" aria-pressed={labelWidth === w} onClick={() => setLabelWidth(w)}>
                {w} {w === 1 ? "unit" : "units"}
                <small>{(37.8 + (w - 1) * 42).toFixed(1)} mm</small>
              </button>
            ))}
          </div>
          <button type="submit" form={FORM_ID} className="download" disabled={busy}>
            {busy ? "Building 3MF…" : "Download 3MF"}
          </button>
        </div>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
      </section>

      <div className="controls">
        <LabelForm
          id={FORM_ID}
          font={font}
          labelWidth={labelWidth}
          onGenerate={handleDownload}
          onPreviewChange={setPreviewLabel}
        />
        <div className="side">
          <FontPicker value={font} sample={previewLabel?.line1 ?? ""} onChange={setFont} />
          <ColorSettings value={colors} onChange={setColors} />
        </div>
      </div>

      <footer className="footer">
        <p>
          Fits the{" "}
          <a href="https://www.printables.com/model/592545-gridfinity-bin-with-printable-label-by-pred-parame" target="_blank" rel="noopener noreferrer">
            Gridfinity bin with printable label by Pred
          </a>
          . The 3MF sets 0.2 mm layers, Arachne walls and no brim on the label itself; your printer, filament and
          process presets stay as they are.
        </p>
        <p>
          Based on CNC Kitchen's{" "}
          <a href="https://github.com/CNCKitchen/gridfinityLabelGenerator" target="_blank" rel="noopener noreferrer">
            Gridfinity Label Generator
          </a>
          . Fonts are licensed under the SIL Open Font License.
        </p>
      </footer>
    </div>
  );
}
