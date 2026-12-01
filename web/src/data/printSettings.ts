/**
 * Print settings stored on each label object in the 3MF. Bambu Studio and
 * OrcaSlicer show them as object-level overrides; printer, filament and
 * process presets are untouched.
 *
 * - layer_height 0.2: the text is 0.4 mm tall, so it prints as exactly two layers.
 * - wall_generator arachne: variable-width walls keep thin letter strokes.
 * - brim_type no_brim: a brim would have to be trimmed off before the label
 *   slides into the bin.
 */
export const PRINT_SETTINGS: Record<string, string> = {
  layer_height: "0.2",
  wall_generator: "arachne",
  brim_type: "no_brim",
};

/**
 * Print settings stored on each bin object.
 *
 * - layer_height 0.2: matches the labels.
 * - wall_loops 3: the walls are modeled 1.2 mm thick, three 0.4 mm lines, so
 *   they print solid.
 * - sparse_infill_density 15%: only the base has infill.
 * - no brim, no supports: the base chamfers are 45° and print unsupported.
 */
export const BIN_PRINT_SETTINGS: Record<string, string> = {
  layer_height: "0.2",
  wall_loops: "3",
  sparse_infill_density: "15%",
  enable_support: "0",
  brim_type: "no_brim",
};
