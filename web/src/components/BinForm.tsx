import { BIN_DEPTHS, BIN_HEIGHT_MAX, BIN_HEIGHT_MIN, type BinInput } from "../types/bin";
import { GRID, HEIGHT_UNIT, binOuterSize } from "../services/binGenerator";

interface BinFormProps {
  value: BinInput;
  onChange: (next: BinInput) => void;
}

export function BinForm({ value, onChange }: BinFormProps) {
  const set = (patch: Partial<BinInput>) => onChange({ ...value, ...patch });
  const size = binOuterSize(value);
  const heights = Array.from({ length: BIN_HEIGHT_MAX - BIN_HEIGHT_MIN + 1 }, (_, i) => BIN_HEIGHT_MIN + i);

  return (
    <section className="card">
      <h2>Bin</h2>
      <div className="field">
        <div className="field-head">
          <span id="bin-depth-label">Depth</span>
          <small>{value.depthUnits * GRID} mm front to back</small>
        </div>
        <div className="seg seg-small seg-units" role="group" aria-labelledby="bin-depth-label">
          {BIN_DEPTHS.map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={value.depthUnits === d}
              aria-label={`${d} ${d === 1 ? "unit" : "units"} deep`}
              onClick={() => set({ depthUnits: d })}
            >
              {d}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <div className="field-head">
          <span id="bin-height-label">Height</span>
          <small>{value.heightUnits * HEIGHT_UNIT} mm{value.stackingLip !== false ? " + lip" : ""}</small>
        </div>
        <div className="seg seg-small seg-units seg-heights" role="group" aria-labelledby="bin-height-label">
          {heights.map((h) => (
            <button
              key={h}
              type="button"
              aria-pressed={value.heightUnits === h}
              aria-label={`${h} ${h === 1 ? "unit" : "units"} high, ${h * HEIGHT_UNIT} mm`}
              onClick={() => set({ heightUnits: h })}
            >
              {h}
            </button>
          ))}
        </div>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={value.stackingLip !== false}
          onChange={(e) => set({ stackingLip: e.target.checked })}
        />
        <span>Stacking lip</span>
        <small>Lets another bin sit on top</small>
      </label>
      <p className="hint">
        Outside size {size.width.toFixed(1)} × {size.depth.toFixed(1)} × {size.height.toFixed(1)} mm. Width
        comes from “Units wide” above, so a label of the same width fits.
      </p>
    </section>
  );
}
