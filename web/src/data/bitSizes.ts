/**
 * Standard bit / drive sizes offered for each drive symbol. The chosen size is
 * printed as a caption under the symbol.
 */
export const BIT_SIZES: Record<string, string[]> = {
  phillips: ["PH000", "PH00", "PH0", "PH1", "PH2", "PH3", "PH4"],
  torx: ["T5", "T6", "T7", "T8", "T9", "T10", "T15", "T20", "T25", "T27", "T30", "T40", "T45", "T50", "T55"],
  hex: ["H1.5", "H2", "H2.5", "H3", "H4", "H5", "H6", "H8", "H10"],
  robertson: ["SQ0", "SQ1", "SQ2", "SQ3", "SQ4"],
  slot: ["SL2.5", "SL3", "SL4", "SL5.5", "SL6.5", "SL8"],
};

/**
 * Icon-area split when a caption is present, in mm of the 9.5 mm icon box.
 * The caption sits at the bottom, the symbol shrinks into the space above.
 */
export const CAPTION_HEIGHT = 2.6;
export const CAPTION_GAP = 0.5;
