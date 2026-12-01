import { useEffect, useState } from "react";
import type { LabelInput, LabelWidth } from "../types/label";
import { BIT_SIZES } from "../data/bitSizes";
import hexSvg from "../assets/hex.svg?raw";
import insertSvg from "../assets/insert.svg?raw";
import lockwasherSvg from "../assets/lockwasher.svg?raw";
import nutSvg from "../assets/nut.svg?raw";
import squareNutSvg from "../assets/square_nut.svg?raw";
import nylockSvg from "../assets/nylock.svg?raw";
import phillipsSvg from "../assets/phillips.svg?raw";
import slotSvg from "../assets/slot.svg?raw";
import torxSvg from "../assets/torx.svg?raw";
import washerSvg from "../assets/washer.svg?raw";
import washerLargeSvg from "../assets/washer_large.svg?raw";
import tNutSvg from "../assets/tnut.svg?raw";
import rollInTNutSvg from "../assets/roll-in-tnut.svg?raw";
import robertsonSvg from "../assets/robertson.svg?raw";
import wingnutSvg from "../assets/wingnut.svg?raw";

import trpButtonHeadSvg from "../assets/TRP_ButtonHead.svg?raw";
import trpCountersunkSvg from "../assets/TRP_countersunkHead.svg?raw";
import trpCskSelfTapSvg from "../assets/TRP_countersunk_selfTapping.svg?raw";
import trpCylinderSvg from "../assets/TRP_cylinderHeadScrew.svg?raw";
import trpCylSelfTapSvg from "../assets/TRP_cylinderHead_selfTapping.svg?raw";
import trpGrubSvg from "../assets/TRP_grubscrew.svg?raw";
import trpHexagonSvg from "../assets/TRP_hexagonHead.svg?raw";
import trpLowHeadSvg from "../assets/TRP_lowHeadScrew.svg?raw";
import trpPanHeadSvg from "../assets/TRP_PanHead.svg?raw";
import trpPanSelfTapSvg from "../assets/TRP_panHead_selfTapping.svg?raw";

const CLIPARTS = [
  { id: "hex",          label: "Hex",         svg: hexSvg,         viewBox: "299 276 111 111" },
  { id: "insert",       label: "Insert",      svg: insertSvg,      viewBox: "292 294 116 132" },
  { id: "lockwasher",   label: "Lock Washer", svg: lockwasherSvg,  viewBox: "38 564 111 111" },
  { id: "nut",          label: "Nut",         svg: nutSvg,         viewBox: "307 549 137 120" },
  { id: "square_nut",   label: "Square nut",  svg: squareNutSvg,   viewBox: "-11 -11 130 130" },
  { id: "nylock",       label: "Nylock",      svg: nylockSvg,      viewBox: "477 549 137 120" },
  { id: "wingnut",      label: "Wingnut",     svg: wingnutSvg,     viewBox: "16 16 168 102" },
  { id: "phillips",     label: "Phillips",    svg: phillipsSvg,    viewBox: "81 51 112 112" },
  { id: "robertson",    label: "Robertson",   svg: robertsonSvg,   viewBox: "47 47 120 120" },
  { id: "slot",         label: "Slot",        svg: slotSvg,        viewBox: "35 125 125 113" },
  { id: "torx",         label: "Torx",        svg: torxSvg,        viewBox: "541 127 112 112" },
  { id: "washer",       label: "Washer",      svg: washerSvg,      viewBox: "38 280 112 112" },
  { id: "washer_large", label: "Washer L",    svg: washerLargeSvg, viewBox: "48 421 112 112" },
  { id: "t_nut",        label: "T-Nut",       svg: tNutSvg,        viewBox: "15 -35 80 120" },
  { id: "roll-in_t_nut",label: "Roll Nut",    svg: rollInTNutSvg,  viewBox: "-10 -10 100 170" },
];

// TRP screw-profile images for the line-2 box.
// viewBox crops each A4-canvas SVG (793×1122) to the actual drawing area.
const LINE2_IMAGES = [
  { id: "btn",     label: "Button Head",   svg: trpButtonHeadSvg,  viewBox: "25 1070 93 29"  },
  { id: "csk",     label: "Countersunk",   svg: trpCountersunkSvg, viewBox: "82 924 91 37"  },
  { id: "csk-st",  label: "Csk Self-Tap",  svg: trpCskSelfTapSvg,  viewBox: "136 255 98 38"  },
  { id: "cyl",     label: "Cylinder Head", svg: trpCylinderSvg,    viewBox: "19 1080 96 31"  },
  { id: "cyl-st",  label: "Cyl Self-Tap",  svg: trpCylSelfTapSvg,  viewBox: "133 400 103 35" },
  { id: "grub",    label: "Grub Screw",    svg: trpGrubSvg,        viewBox: "84 265 44 22"  },
  { id: "hex",     label: "Hex Head",      svg: trpHexagonSvg,     viewBox: "12 1000 93 33"  },
  { id: "low",     label: "Low Head",      svg: trpLowHeadSvg,     viewBox: "28 1042 93 32"  },
  { id: "pan",     label: "Pan Head",      svg: trpPanHeadSvg,     viewBox: "72 977 107 31"  },
  { id: "pan-st",  label: "Pan Self-Tap",  svg: trpPanSelfTapSvg,  viewBox: "134 329 97 33" },
];

interface LabelFormProps {
  id: string;
  font: string;
  labelWidth: LabelWidth;
  onGenerate: (input: LabelInput) => Promise<void>;
  onPreviewChange: (label: LabelInput) => void;
  /** Hidden rather than unmounted, so the label keeps its state across modes */
  hidden?: boolean;
}

function SvgThumb({ svg, viewBox }: { svg: string; viewBox: string }) {
  return (
    <svg viewBox={viewBox} width="36" height="36" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <image
        href={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
        x="0"
        y="0"
        width="793.70079"
        height="1122.5197"
      />
    </svg>
  );
}

export function LabelForm({ id, font, labelWidth, onGenerate, onPreviewChange, hidden }: LabelFormProps) {
  const [line1, setLine1] = useState("M3x10");
  const [line2, setLine2] = useState("Screw");
  const [line2Mode, setLine2Mode] = useState<"text" | "image">("text");
  const [selectedLine2Image, setSelectedLine2Image] = useState<string | null>(null);
  const [selectedClipart, setSelectedClipart] = useState<string | null>("torx");
  const [bitSize, setBitSize] = useState<string | null>(null);
  const bitOptions = selectedClipart ? BIT_SIZES[selectedClipart] ?? [] : [];

  // A size only makes sense for the symbol it was picked for
  function chooseClipart(id: string | null) {
    setSelectedClipart(id);
    setBitSize(null);
  }

  function buildLabel(): LabelInput {
    const clip = CLIPARTS.find((c) => c.id === selectedClipart);
    const iconSvg = clip?.svg ?? "";
    const iconViewBox = clip?.viewBox;
    const iconCaption = iconSvg && bitSize ? bitSize : undefined;
    const common = { iconSvg, iconViewBox, iconCaption, labelWidth, font };
    if (line2Mode === "image" && selectedLine2Image) {
      const img = LINE2_IMAGES.find((i) => i.id === selectedLine2Image)!;
      return { ...common, title: line1, line1, line2: "", line2Svg: img.svg, line2ViewBox: img.viewBox };
    }
    const title = [line1, line2].filter(Boolean).join(" ");
    return { ...common, title, line1, line2 };
  }

  useEffect(() => {
    onPreviewChange(buildLabel());
  }, [line1, line2, line2Mode, selectedLine2Image, selectedClipart, bitSize, labelWidth, font, onPreviewChange]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    await onGenerate(buildLabel());
  };

  return (
    <form id={id} className="label-form" onSubmit={handleSubmit} hidden={hidden}>
      <section className="card">
        <h2>Text</h2>
        <label className="field">
          <span>First line</span>
          <input value={line1} onChange={(e) => setLine1(e.target.value)} required />
        </label>
        <div className="field">
          <div className="field-head">
            <span>Second line</span>
            <div className="seg seg-small" role="group" aria-label="Second line type">
              <button type="button" aria-pressed={line2Mode === "text"} onClick={() => setLine2Mode("text")}>
                Text
              </button>
              <button type="button" aria-pressed={line2Mode === "image"} onClick={() => setLine2Mode("image")}>
                Screw drawing
              </button>
            </div>
          </div>
          {line2Mode === "text" ? (
            <input value={line2} onChange={(e) => setLine2(e.target.value)} aria-label="Second line" />
          ) : (
            <div className="tiles">
              {LINE2_IMAGES.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  className="tile"
                  aria-pressed={selectedLine2Image === img.id}
                  onClick={() => setSelectedLine2Image((prev) => (prev === img.id ? null : img.id))}
                >
                  <SvgThumb svg={img.svg} viewBox={img.viewBox} />
                  <span>{img.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Symbol</h2>
        <div className="tiles">
          <button
            type="button"
            className="tile"
            aria-pressed={selectedClipart === null}
            onClick={() => chooseClipart(null)}
            title="No symbol: the text uses the full label width"
          >
            <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
              <circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" strokeWidth="3" />
              <line x1="11.5" y1="28.5" x2="28.5" y2="11.5" stroke="currentColor" strokeWidth="3" />
            </svg>
            <span>None</span>
          </button>
          {CLIPARTS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="tile"
              aria-pressed={selectedClipart === c.id}
              onClick={() => chooseClipart(selectedClipart === c.id ? null : c.id)}
            >
              <SvgThumb svg={c.svg} viewBox={c.viewBox} />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
        {bitOptions.length > 0 && (
          <div className="bits">
            <h3>Bit size</h3>
            <p className="hint">Printed under the symbol on 1-unit labels, beside it on wider ones.</p>
            <div className="chips">
              <button type="button" className="chip" aria-pressed={bitSize === null} onClick={() => setBitSize(null)}>
                None
              </button>
              {bitOptions.map((size) => (
                <button
                  key={size}
                  type="button"
                  className="chip"
                  aria-pressed={bitSize === size}
                  onClick={() => setBitSize(bitSize === size ? null : size)}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </form>
  );
}
