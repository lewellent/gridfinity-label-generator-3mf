import type { CrossSection, Manifold, ManifoldToplevel } from "manifold-3d";
import type { BinInput } from "../types/bin";
import { BIN_PRINT_SETTINGS } from "../data/printSettings";
import type { ThreeMfObject } from "./threemf";

/*
 * Gridfinity bin geometry, written from the public Gridfinity spec
 * (42 mm grid, 7 mm height units). Nothing here is taken from Pred's model.
 *
 * Coordinates: millimetres, bin centred on X/Y, bottom at z = 0, front = -Y.
 */

export const GRID = 42;
export const HEIGHT_UNIT = 7;
const CLEARANCE = 0.25; // per side, so a 1x1 bin is 41.5 mm
const OUTER_RADIUS = 3.75;

// Base profile of each grid cell, bottom to top (spec values)
const BASE_BOTTOM_CHAMFER = 0.8;
const BASE_VERTICAL = 1.8;
const BASE_TOP_CHAMFER = 2.15;
export const BASE_HEIGHT = BASE_BOTTOM_CHAMFER + BASE_VERTICAL + BASE_TOP_CHAMFER; // 4.75

// Body
const WALL = 1.2; // 3 lines with a 0.4 mm nozzle
const FLOOR_TOP = 6.0; // inside floor height

// Stacking lip (sits on top of the 7u wall height and takes the base of the bin above)
const LIP_BOTTOM_CHAMFER = 0.7;
const LIP_VERTICAL = 1.8;
const LIP_TOP_CHAMFER = 1.9;
const LIP_DEPTH = LIP_BOTTOM_CHAMFER + LIP_TOP_CHAMFER; // 2.6, inset at the lip's base
const LIP_TOP_FLAT = 0.4; // keeps the top edge printable instead of a knife edge
export const LIP_HEIGHT = LIP_BOTTOM_CHAMFER + LIP_VERTICAL + LIP_TOP_CHAMFER - LIP_TOP_FLAT;

const SEGMENTS = 48;
const EPS = 0.01;

let modulePromise: Promise<ManifoldToplevel> | null = null;

/** Loads the manifold WebAssembly module once, on first use. */
export function loadManifold(): Promise<ManifoldToplevel> {
  if (!modulePromise) {
    modulePromise = (async () => {
      const { default: Module } = await import("manifold-3d");
      let config: { locateFile: () => string } | undefined;
      if (typeof window !== "undefined") {
        const { default: wasmUrl } = await import("manifold-3d/manifold.wasm?url");
        config = { locateFile: () => wasmUrl };
      }
      const wasm = await Module(config);
      wasm.setup();
      return wasm;
    })();
  }
  return modulePromise;
}

export function binOuterSize(bin: BinInput) {
  return {
    width: bin.widthUnits * GRID - 2 * CLEARANCE,
    depth: bin.depthUnits * GRID - 2 * CLEARANCE,
    height: bin.heightUnits * HEIGHT_UNIT + (bin.stackingLip === false ? 0 : LIP_HEIGHT),
  };
}

interface Kit {
  wasm: ManifoldToplevel;
  /** Rounded rectangle centred on the origin. */
  rect: (w: number, d: number, r: number) => CrossSection;
  /** A thin slab of a cross-section at height z, for building chamfers with hull(). */
  slab: (cs: CrossSection, z: number) => Manifold;
  /** A prism of a cross-section from z0 to z1. */
  prism: (cs: CrossSection, z0: number, z1: number) => Manifold;
  /** A frustum between two cross-sections, as the convex hull of two slabs. */
  loft: (a: CrossSection, za: number, b: CrossSection, zb: number) => Manifold;
}

function kit(wasm: ManifoldToplevel): Kit {
  const { CrossSection, Manifold } = wasm;
  const rect = (w: number, d: number, r: number) => {
    const rr = Math.max(0.2, Math.min(r, w / 2 - EPS, d / 2 - EPS));
    return CrossSection.square([w - 2 * rr, d - 2 * rr], true).offset(rr, "Round", 2, SEGMENTS);
  };
  const slab = (cs: CrossSection, z: number) => Manifold.extrude(cs, EPS).translate([0, 0, z]);
  const prism = (cs: CrossSection, z0: number, z1: number) => Manifold.extrude(cs, z1 - z0).translate([0, 0, z0]);
  const loft = (a: CrossSection, za: number, b: CrossSection, zb: number) =>
    Manifold.hull([slab(a, za), slab(b, zb - EPS)]);
  return { wasm, rect, slab, prism, loft };
}

/** One grid cell's foot, centred on the origin. */
function cellFoot(k: Kit): Manifold {
  const size = GRID - 2 * CLEARANCE; // 41.5
  const top = k.rect(size, size, OUTER_RADIUS);
  const midInset = BASE_TOP_CHAMFER;
  const mid = k.rect(size - 2 * midInset, size - 2 * midInset, OUTER_RADIUS - midInset);
  const botInset = BASE_TOP_CHAMFER + BASE_BOTTOM_CHAMFER;
  const bottom = k.rect(size - 2 * botInset, size - 2 * botInset, OUTER_RADIUS - botInset);
  const z1 = BASE_BOTTOM_CHAMFER;
  const z2 = z1 + BASE_VERTICAL;
  return k.wasm.Manifold.union([
    k.loft(bottom, 0, mid, z1),
    k.prism(mid, z1 - EPS, z2),
    k.loft(mid, z2 - EPS, top, BASE_HEIGHT),
  ]);
}

/** Builds the bin as one manifold solid. */
export async function buildBinManifold(bin: BinInput): Promise<Manifold> {
  const wasm = await loadManifold();
  const k = kit(wasm);
  const { Manifold } = wasm;
  const { width: W, depth: D } = binOuterSize(bin);
  const wallTop = bin.heightUnits * HEIGHT_UNIT;
  const lip = bin.stackingLip !== false;
  const top = wallTop + (lip ? LIP_HEIGHT : 0);

  // Feet: one per grid cell
  const foot = cellFoot(k);
  const feet: Manifold[] = [];
  for (let ix = 0; ix < bin.widthUnits; ix++) {
    for (let iy = 0; iy < bin.depthUnits; iy++) {
      feet.push(
        foot.translate([
          (ix - (bin.widthUnits - 1) / 2) * GRID,
          (iy - (bin.depthUnits - 1) / 2) * GRID,
          0,
        ]),
      );
    }
  }

  // Body block from the top of the feet to the top of the bin
  const outer = k.rect(W, D, OUTER_RADIUS);
  const body = k.prism(outer, BASE_HEIGHT - EPS * 5, top);

  // Cavity: straight walls, then (with a lip) a 45° shelf under the lip and the lip's socket
  const inset = (d: number) => k.rect(W - 2 * d, D - 2 * d, OUTER_RADIUS - d);
  const cavityParts: Manifold[] = [];
  if (lip) {
    const shelfStart = wallTop - (LIP_DEPTH - WALL); // 45°: rise equals the extra inset
    cavityParts.push(k.prism(inset(WALL), FLOOR_TOP - 1, shelfStart + EPS));
    cavityParts.push(k.loft(inset(WALL), shelfStart, inset(LIP_DEPTH), wallTop));
    const zA = wallTop + LIP_BOTTOM_CHAMFER;
    const zB = zA + LIP_VERTICAL;
    const lipInset = LIP_DEPTH - LIP_BOTTOM_CHAMFER; // 1.9
    cavityParts.push(k.loft(inset(LIP_DEPTH), wallTop - EPS, inset(lipInset), zA));
    cavityParts.push(k.prism(inset(lipInset), zA - EPS, zB));
    // Top chamfer runs past the top so the cut is clean; the flat is what remains
    const over = 1;
    cavityParts.push(k.loft(inset(lipInset), zB - EPS, inset(LIP_TOP_FLAT - over), top + over));
  } else {
    cavityParts.push(k.prism(inset(WALL), FLOOR_TOP - 1, top + 1));
  }
  // Keep the floor: trim anything the cavity puts below FLOOR_TOP
  const cavity = Manifold.union(cavityParts).subtract(
    k.prism(k.rect(W + 10, D + 10, 1), -1, FLOOR_TOP),
  );

  return Manifold.union([...feet, body]).subtract(cavity);
}

/** Non-indexed triangle soup, as the 3MF writer and the preview expect. */
export function manifoldToTriangles(m: Manifold): Float32Array {
  const mesh = m.getMesh();
  const { vertProperties: v, triVerts: t, numProp } = mesh;
  const out = new Float32Array(t.length * 3);
  for (let i = 0; i < t.length; i++) {
    const o = t[i] * numProp;
    out[i * 3] = v[o];
    out[i * 3 + 1] = v[o + 1];
    out[i * 3 + 2] = v[o + 2];
  }
  return out;
}

export function binTitle(bin: BinInput): string {
  return `Bin ${bin.widthUnits}x${bin.depthUnits}x${bin.heightUnits}`;
}

/** The bin as a single-color 3MF object on filament 1, with its own print settings. */
export async function generateBinParts(bin: BinInput): Promise<ThreeMfObject> {
  const m = await buildBinManifold(bin);
  const positions = manifoldToTriangles(m);
  m.delete();
  return {
    name: binTitle(bin),
    parts: [{ name: "Bin", positions, filament: 1 }],
    settings: BIN_PRINT_SETTINGS,
  };
}
