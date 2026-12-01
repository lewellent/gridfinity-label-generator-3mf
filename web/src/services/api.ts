import type { LabelInput } from "../types/label";
import type { BinInput } from "../types/bin";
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


/** Single-color bin 3MF (filament 1) with the bin's own print settings. */
export async function downloadBin(bin: BinInput): Promise<Blob> {
  const { generateBinParts } = await import("./binGenerator");
  const bytes = build3mf([await generateBinParts(bin)]);
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return new Blob([buf], { type: "model/3mf" });
}
