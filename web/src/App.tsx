import { useEffect, useMemo, useState } from "react";
import { LabelForm } from "./components/LabelForm";
import { LabelPreview } from "./components/LabelPreview";
import { ColorSettings, type LabelColors } from "./components/ColorSettings";
import { FontPicker } from "./components/FontPicker";
import { BatchCart, type BatchItem } from "./components/BatchCart";
import { downloadLabel, downloadLabels, labelFootprint } from "./services/api";
import { fitsOnPlate } from "./services/threemf";
import { saveBlob } from "./services/download";
import { DEFAULT_FONT } from "./data/fonts";
import type { LabelInput, LabelWidth } from "./types/label";

const FORM_ID = "label-form";
const WIDTHS = [1, 2, 3, 4, 5, 6] as const;

function slugifyTitle(value: string): string {
  return (
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "label"
  );
}

const BATCH_KEY = "bin-label-maker.batch";

function loadBatch(): BatchItem[] {
  try {
    const raw = localStorage.getItem(BATCH_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function expand(items: BatchItem[]): LabelInput[] {
  return items.flatMap((i) =>
    Array.from({ length: i.quantity }, () => i.label),
  );
}

function hasText(label: LabelInput | null): label is LabelInput {
  return (
    !!label &&
    (!!label.line1.trim() || !!label.line2.trim() || !!label.line2Svg)
  );
}

export function App() {
  const [previewLabel, setPreviewLabel] = useState<LabelInput | null>(null);
  const [font, setFont] = useState(DEFAULT_FONT);
  const [labelWidth, setLabelWidth] = useState<LabelWidth>(1);
  const [colors, setColors] = useState<LabelColors>({
    baseColor: "#1E1E1E",
    markColor: "#FFFFFF",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [batch, setBatch] = useState<BatchItem[]>(loadBatch);
  const [newestId, setNewestId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BATCH_KEY, JSON.stringify(batch));
    } catch {
      // Storage unavailable (private window etc.): the batch just won't survive a reload
    }
  }, [batch]);

  // How many more copies of the label being edited still fit on one plate
  const roomLeft = useMemo(() => {
    if (!previewLabel) return 0;
    const sizes = expand(batch).map(labelFootprint);
    const next = labelFootprint(previewLabel);
    let n = 0;
    while (n < 200 && fitsOnPlate([...sizes, ...Array(n + 1).fill(next)])) n++;
    return n;
  }, [batch, previewLabel]);

  const addToBatch = () => {
    if (!hasText(previewLabel) || roomLeft <= 0) return;
    const key = JSON.stringify(previewLabel);
    const same = batch.find((i) => JSON.stringify(i.label) === key);
    if (same) {
      setBatch(
        batch.map((i) =>
          i.id === same.id ? { ...i, quantity: i.quantity + 1 } : i,
        ),
      );
      setNewestId(same.id);
    } else {
      const id = newId();
      setBatch([...batch, { id, label: previewLabel, quantity: 1 }]);
      setNewestId(id);
    }
  };

  const downloadBatch = async () => {
    setError("");
    setBusy(true);
    try {
      const labels = expand(batch);
      saveBlob(await downloadLabels(labels), `bin-labels-${labels.length}.3mf`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The 3MF could not be created.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (label: LabelInput) => {
    setError("");
    setBusy(true);
    try {
      saveBlob(await downloadLabel(label), `${slugifyTitle(label.title)}.3mf`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "The 3MF could not be created.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shell">
      <div className="page">
        <header className="masthead">
          <h1>Gridfinity Label Studio</h1>
          <p>
            Design two-color labels for{" "}
            <a
              href="https://www.printables.com/model/592545-gridfinity-bin-with-printable-label-by-pred-parame"
              target="_blank"
              rel="noopener noreferrer"
            >
              Pred's Gridfinity bins with printable labels
            </a>
            . Add a symbol, bit size and font, collect a batch, and download one
            3MF that's ready to slice.
          </p>
        </header>

        <section className="stage" aria-label="Label preview">
          <div className="tray">
            <LabelPreview
              label={previewLabel}
              baseColor={colors.baseColor}
              markColor={colors.markColor}
            />
          </div>
          <div className="stage-bar">
            <div className="seg seg-width" role="group" aria-labelledby="width-label">
              <span id="width-label" className="seg-label">
                Units wide
              </span>
              {WIDTHS.map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={labelWidth === w}
                  aria-label={`${w} ${w === 1 ? "unit" : "units"}, ${(37.8 + (w - 1) * 42).toFixed(1)} mm`}
                  onClick={() => setLabelWidth(w)}
                >
                  {w}
                  <small>{(37.8 + (w - 1) * 42).toFixed(1)} mm</small>
                </button>
              ))}
            </div>
            <div className="stage-actions">
              <button
                type="submit"
                form={FORM_ID}
                className="download-one"
                disabled={busy}
              >
                Download this label
              </button>
              <button
                type="button"
                className="add-batch"
                disabled={!hasText(previewLabel) || roomLeft <= 0}
                title={roomLeft <= 0 ? "The plate is full" : undefined}
                onClick={addToBatch}
              >
                Add to batch
              </button>
            </div>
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
            <FontPicker
              value={font}
              sample={previewLabel?.line1 ?? ""}
              onChange={setFont}
            />
            <ColorSettings value={colors} onChange={setColors} />
          </div>
        </div>

        <footer className="footer">
          <p>
            The 3MF sets 0.2 mm layers, Arachne walls and no brim on the label
            itself.
          </p>
          <p>
            Based on CNC Kitchen's{" "}
            <a
              href="https://github.com/CNCKitchen/gridfinityLabelGenerator"
              target="_blank"
              rel="noopener noreferrer"
            >
              Gridfinity Label Generator
            </a>
            . Fonts are licensed under the SIL Open Font License.
          </p>
        </footer>
      </div>
      <BatchCart
        items={batch}
        roomLeft={roomLeft}
        newestId={newestId}
        baseColor={colors.baseColor}
        markColor={colors.markColor}
        busy={busy}
        onQuantity={(id, quantity) =>
          setBatch(batch.map((i) => (i.id === id ? { ...i, quantity } : i)))
        }
        onRemove={(id) => setBatch(batch.filter((i) => i.id !== id))}
        onClear={() => setBatch([])}
        onDownload={downloadBatch}
      />
    </div>
  );
}
