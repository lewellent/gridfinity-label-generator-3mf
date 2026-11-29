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
