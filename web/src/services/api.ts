import type { LabelInput } from "../types/label";
import { generateLabelParts } from "./labelGenerator";
import { build3mf } from "./threemf";

/** Two-color 3MF for one label: base on filament 1, text and symbols on filament 2. */
export async function downloadLabel(label: LabelInput): Promise<Blob> {
  const bytes = build3mf([await generateLabelParts(label)]);
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buf], { type: "model/3mf" });
}
