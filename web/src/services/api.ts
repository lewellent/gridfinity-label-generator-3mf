import type { LabelInput } from "../types/label";
import { generateLabelParts } from "./labelGenerator";
import { build3mf } from "./threemf";

/**
 * Two-color 3MF: base on filament 1, text and symbols on filament 2.
 * Several labels are laid out together on one plate.
 */
export async function downloadLabels(labels: LabelInput[]): Promise<Blob> {
  const objects = [];
  for (const label of labels) objects.push(await generateLabelParts(label));
  const bytes = build3mf(objects);
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buf], { type: "model/3mf" });
}

export function downloadLabel(label: LabelInput): Promise<Blob> {
  return downloadLabels([label]);
}

/** Approximate footprint of a label on the plate, in mm. */
export function labelFootprint(label: LabelInput): { w: number; h: number } {
  return { w: 37.8 + ((label.labelWidth ?? 1) - 1) * 42, h: 11.5 };
}
