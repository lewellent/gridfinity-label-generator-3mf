import { useEffect, useState } from "react";
import type { LabelInput } from "../types/label";
import { generateLabelPreview, type LabelPreviewData } from "../services/labelGenerator";

interface LabelPreviewProps {
  label: LabelInput | null;
  baseColor?: string;
  markColor?: string;
  /** Display scale; the preview never grows wider than its container. */
  pxPerMm?: number;
}

/** Mix `hex` toward white (dark colors) or black (light colors) by `amount`. */
function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return hex;
  const rgb = [1, 2, 3].map((i) => parseInt(m[i], 16));
  const light = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 140;
  const target = light ? 0 : 255;
  return `rgb(${rgb.map((c) => Math.round(c + (target - c) * amount)).join(",")})`;
}

/**
 * Top-down render of the actual generated geometry, so text sizes and
 * positions match the exported file.
 */
export function LabelPreview({ label, baseColor = "#1E1E1E", markColor = "#FFFFFF", pxPerMm = 14 }: LabelPreviewProps) {
  const [data, setData] = useState<LabelPreviewData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!label) {
      setData(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      generateLabelPreview(label)
        .then((d) => {
          if (cancelled) return;
          setData(d);
          setError(null);
        })
        .catch((e: unknown) => {
          if (!cancelled) setError(e instanceof Error ? e.message : String(e));
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [label]);

  if (error) return <p className="preview-error">{error}</p>;
  if (!data) return <div className="preview-placeholder" />;

  // A hairline stroke in the fill color hides antialiasing seams between triangles
  const seam = { strokeWidth: 0.03, strokeLinejoin: "round" as const };
  const rimColor = shade(baseColor, 0.12);
  // Wider labels show wider, until the container is full
  const widthMm = Number(data.viewBox.split(" ")[2]);
  return (
    <svg
      className="preview-svg"
      viewBox={data.viewBox}
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: `min(100%, ${Math.round(widthMm * pxPerMm)}px)` }}
      role="img"
      aria-label={label ? `Label preview: ${label.title}` : "Label preview"}
    >
      <g style={{ filter: "drop-shadow(0 0.6px 0 rgba(10, 14, 60, 0.45))" }}>
        <path d={data.floor} fill={baseColor} stroke={baseColor} {...seam} />
        <path d={data.rim} fill={rimColor} stroke={rimColor} {...seam} />
      </g>
      <path d={data.marks} fill={markColor} stroke={markColor} {...seam} />
    </svg>
  );
}
