import type { LabelWidth } from "./label";

export interface BinInput {
  /** Gridfinity units across the front; shared with the label width */
  widthUnits: LabelWidth;
  /** Gridfinity units front to back */
  depthUnits: number;
  /** 7 mm height units, not counting the stacking lip */
  heightUnits: number;
  /** Stacking lip on top (default on) */
  stackingLip?: boolean;
}

export const BIN_DEPTHS = [1, 2, 3, 4, 5, 6] as const;
export const BIN_HEIGHT_MIN = 1;
export const BIN_HEIGHT_MAX = 12;
export const BIN_HEIGHT_DEFAULT = 6;
