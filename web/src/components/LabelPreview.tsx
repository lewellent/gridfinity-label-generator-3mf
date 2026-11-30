import { useEffect, useId, useState } from "react";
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
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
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
  const floorTop = shade(baseColor, 0.07);
  // Wider labels show wider, until the container is full
  const [vx, vy, vw, vh] = data.viewBox.split(" ").map(Number);
  // Room around the label for its shadow
  const pad = 0.8;
  const viewBox = `${vx - pad} ${vy - pad} ${vw + 2 * pad} ${vh + 2 * pad}`;
  const ids = { label: `${uid}-label`, rim: `${uid}-rim`, marks: `${uid}-marks`, floor: `${uid}-floor` };
  return (
    <svg
      className="preview-svg"
      viewBox={viewBox}
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: `min(100%, ${Math.round((vw + 2 * pad) * pxPerMm)}px)` }}
      role="img"
      aria-label={label ? `Label preview: ${label.title}` : "Label preview"}
    >
      <defs>
        {/* Light comes from the top left. Sizes are in mm. */}
        <linearGradient id={ids.floor} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={floorTop} />
          <stop offset="1" stopColor={baseColor} />
        </linearGradient>
        {/* The whole label sits on the tray: soft shadow below and to the right */}
        <filter id={ids.label} x="-5%" y="-20%" width="110%" height="150%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="0.35" />
          <feOffset dx="0.25" dy="0.45" result="blur" />
          <feFlood floodColor="#0a0e3c" floodOpacity="0.5" />
          <feComposite in2="blur" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Raised parts: lit top-left edges, shaded bottom-right edges, and a short cast shadow */}
        {[
          { id: ids.rim, edge: 0.18, light: 0.22, dark: 0.45, cast: 0.18 },
          { id: ids.marks, edge: 0.11, light: 0.5, dark: 0.4, cast: 0.14 },
        ].map((f) => (
          <filter key={f.id} id={f.id} x="-5%" y="-20%" width="110%" height="140%" colorInterpolationFilters="sRGB">
            <feOffset in="SourceAlpha" dx={-f.edge} dy={-f.edge} result="up" />
            <feComposite in="SourceAlpha" in2="up" operator="out" result="lowEdge" />
            <feOffset in="SourceAlpha" dx={f.edge} dy={f.edge} result="down" />
            <feComposite in="SourceAlpha" in2="down" operator="out" result="highEdge" />
            <feFlood floodColor="#000000" floodOpacity={f.dark} />
            <feComposite in2="lowEdge" operator="in" result="shade" />
            <feFlood floodColor="#ffffff" floodOpacity={f.light} />
            <feComposite in2="highEdge" operator="in" result="light" />
            <feGaussianBlur in="SourceAlpha" stdDeviation={f.cast * 0.6} />
            <feOffset dx={f.cast} dy={f.cast * 1.4} result="castBlur" />
            <feFlood floodColor="#000000" floodOpacity="0.55" />
            <feComposite in2="castBlur" operator="in" result="cast" />
            <feMerge>
              <feMergeNode in="cast" />
              <feMergeNode in="SourceGraphic" />
              <feMergeNode in="light" />
              <feMergeNode in="shade" />
            </feMerge>
          </filter>
        ))}
      </defs>
      <g filter={`url(#${ids.label})`}>
        <path d={data.floor} fill={`url(#${ids.floor})`} stroke={`url(#${ids.floor})`} {...seam} />
        <path d={data.rim} fill={rimColor} stroke={rimColor} {...seam} filter={`url(#${ids.rim})`} />
      </g>
      <path d={data.marks} fill={markColor} stroke={markColor} {...seam} filter={`url(#${ids.marks})`} />
    </svg>
  );
}
