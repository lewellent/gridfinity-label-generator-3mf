# Spec: Gridfinity bin generation

Status: accepted
Date: 2026-11-30

## Goal

Let people make a Gridfinity bin, a label, or a bin and label together, in the
same page, with the two guaranteed to fit. Label-only use must look and work
exactly as it does today.

## Non-goals

- Replacing full bin generators (gridfinity-rebuilt-openscad, Pred's Fusion
  model). We cover the common bin with a label slot, not every variant.
- Baseplates, lids, or non-Gridfinity storage.
- Managing plate layout or capacity. As with labels, the slicer handles that.

## Geometry approach

- Write our own bin geometry from the public Gridfinity spec:
  - 42 mm grid pitch.
  - 7 mm height units.
  - 41.5 mm bin footprint (0.5 mm clearance).
  - The standard stepped base profile and stacking lip.
- Do not copy geometry from Pred's model. It is licensed CC BY-NC 4.0, which
  conflicts with this repo's MIT license (MIT permits commercial use). We only
  measure its label slot so that Pred-style labels fit our bins. Credit Pred
  for the label format in the README and page footer.
- Use **manifold-3d** (WebAssembly, Apache 2.0) for boolean operations, because
  three.js has no robust union or subtract.
- Load manifold-3d lazily, only when the user switches to Bin or Both mode, so
  label-only users download nothing extra.
- Fallback if writing our own geometry proves too costly: OpenSCAD compiled to
  WebAssembly running gridfinity-rebuilt-openscad. It is exact, but it is a much
  larger download and slower.

### Label slot (main risk)

- Measure the label slot on Pred's bin.
- Build our slot from our label's outline plus about 0.2 mm clearance.
- Test-print before release. Our bins must accept Pred-style labels, and our
  labels must keep fitting Pred's bins.
- Store the slot dimensions as named constants next to the label constants in
  `web/src/services/labelGenerator.ts` (or a shared module), so label and slot
  cannot drift apart.

## Options

| Tier | Option | Notes |
|---|---|---|
| Must have | Width (units) | Shared with the label's "Units wide". 1–6. |
| Must have | Depth (units) | 1–6. |
| Must have | Height (7 mm units) | 1–12 (7–84 mm). Default 6. |
| Must have | Label slot | On by default. Forced on in Both mode. Needs a minimum height (about 3 units; measured in build step 2). |
| Next | Dividers across the width | Count. Splits the bin into equal compartments. |
| Next | Finger scoop | Curved front-bottom inside edge. |
| Next | Magnet holes | 6 × 2 mm, in the base corners. |
| Next | Stacking lip | On by default. |
| Later | Front-to-back dividers, custom compartments, half-grid sizes, wall thickness | Out of scope for the first releases. |

Width is the link between the two parts. The label width already sets the bin
width, so a label and bin made together always match.

## UI

### Mode switch

Add one segmented control to the stage bar, next to "Units wide":
**Label | Bin | Both**. Width stays shared across all three modes.

| Mode | Cards shown | Notes |
|---|---|---|
| Label | Text, Symbol, Font, Colors | Identical to today. Default. |
| Bin | Bin, Colors | Text, Symbol and Font cards are hidden. |
| Both | Text, Symbol, Font, Bin, Colors | Label slot is turned on automatically. |

### Bin card

- Depth, height and dividers are always visible.
- Magnets, scoop and stacking lip sit under a collapsed "More" section.

### Heights below the label-slot minimum

- **Bin mode:** all heights 1–12 are available. Below the minimum, the label
  slot switch turns off and reads "Needs 3+ units" (using the measured minimum).
- **Both mode:** heights below the minimum are disabled. Switching to Both from
  a shorter bin raises the height to the minimum.

### Preview

- The flat label preview stays as it is.
- In Bin and Both modes, add a small three.js view of the bin that can be
  rotated.
- In Both mode, show the label seated in its slot. This is the main way the
  page shows that the two parts fit.

### Buttons

- Download button text follows the mode: "Download label", "Download bin",
  "Download bin + label".
- "Add to bundle" works the same in every mode.

### Bundle

- Each bundle item records its kind: `label`, `bin`, or `pair`.
- A bin line shows a small bin mockup and a size line such as
  "2 × 3 units, 6 high".
- A pair is one item with one quantity, so bin and label counts cannot get out
  of step.
- Existing saved bundles (localStorage key `bin-label-maker.batch`) load as
  `label` items, with no migration step for the user.

## 3MF output

- The bin is a single-color part on filament 1, with its own per-object print
  settings, stored the same way the label's settings are:
  - 0.2 mm layers.
  - Walls modeled at 1.2 mm (3 lines with a 0.4 mm nozzle), so they print
    solid without infill gaps.
  - 15% sparse infill (affects only the base).
  - No brim, no supports. The base chamfers are 45° and print unsupported.
- The label stays two-color (filament 1 body, filament 2 text and symbols).
- Bins and labels go in the same 3MF as separate objects. The slicer handles
  arrangement.

## Data model sketch

```ts
type ItemKind = "label" | "bin" | "pair";

interface BinInput {
  widthUnits: LabelWidth;   // shared with LabelInput.labelWidth
  depthUnits: number;
  heightUnits: number;
  labelSlot: boolean;
  dividers?: number;
  scoop?: boolean;
  magnets?: boolean;
  stackingLip?: boolean;
}

interface BundleItem {
  id: string;
  kind: ItemKind;
  label?: LabelInput;
  bin?: BinInput;
  quantity: number;
}
```

## Build order

1. **Bin generator and Bin mode.**
   - Base, walls and stacking lip, built with manifold-3d.
   - Bin-only download.
2. **Label slot.** Measure Pred's slot, match it, and test-print with existing
   labels.
3. **Both mode.**
   - Shared width.
   - 3D preview with the label seated in its slot.
   - Bundle support for `bin` and `pair` items.
4. **Extras.** Dividers, magnet holes, finger scoop.

## Decisions

- **Geometry source:** our own, from the Gridfinity spec. Pred's model is
  CC BY-NC 4.0, so none of its files or geometry go in this MIT repo. Bins must
  accept Pred-style labels; we match the slot by measurement only.
- **Print settings:** bins get their own settings (see 3MF output). Labels keep
  theirs.
- **Heights:** 1–12 units, default 6. The label slot needs a minimum height,
  handled as described under UI.
