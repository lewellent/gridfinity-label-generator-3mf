/**
 * Standard bit / drive sizes offered for each drive symbol. The chosen size is
 * printed as a caption under the symbol.
 */
export const BIT_SIZES: Record<string, string[]> = {
  phillips: ["PH000", "PH00", "PH0", "PH1", "PH2", "PH3", "PH4"],
  torx: ["T-5", "T-6", "T-7", "T-8", "T-9", "T-10", "T-15", "T-20", "T-25", "T-27", "T-30", "T-40", "T-45", "T-50", "T-55"],
  hex: ["H1.5", "H2", "H2.5", "H3", "H4", "H5", "H6", "H8", "H10"],
  robertson: ["SQ0", "SQ1", "SQ2", "SQ3", "SQ4"],
  slot: ["SL2.5", "SL3", "SL4", "SL5.5", "SL6.5", "SL8"],
};

