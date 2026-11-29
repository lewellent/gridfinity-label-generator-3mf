import {
  Box3,
  ExtrudeGeometry,
  Mesh,
  MeshNormalMaterial,
  Shape,
  ShapeGeometry,
  ShapePath,
  type BufferGeometry,
} from "three";
import { STLLoader } from "three/examples/jsm/loaders/STLLoader.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { FontLoader, type Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TTFLoader } from "three/examples/jsm/loaders/TTFLoader.js";
import { DEFAULT_FONT, LABEL_FONTS } from "../data/fonts";
import { PRINT_SETTINGS } from "../data/printSettings";
import type { LabelInput } from "../types/label";
import type { ThreeMfObject } from "./threemf";

const EMBOSS_HEIGHT = 0.4;

// Tighter letter spacing: each glyph's horizontal advance is reduced by this
// factor. Glyphs themselves are unchanged (no squishing), only the gaps between
// them shrink. The smaller total width lets chooseTextSizeForBox pick a larger
// font size, making strokes proportionally thicker — important for sliceability.
const TRACKING = 0.95;

// Content area in label coordinates (mm). x = 0 is 1.5 mm in from the label's
// left end, and FRAME_WIDTH_1U is the matching span that stops 1.5 mm short of
// the right end, so equal margins inside this frame are equal on the label.
// Wider labels add 42 mm per extra unit.
const CONTENT_LEFT = 2.0;
// Margin at each end; 2- and 3-unit labels get three times as much
const CONTENT_LEFT_WIDE = CONTENT_LEFT * 3;
const FRAME_WIDTH_1U = 37.8 - 2 * 1.5;
const CONTENT_BOTTOM = 0.5;
const CONTENT_TOP = 10;
const ICON_SIZE = 9.5;
// Vertical gap between text line 1 and line 2
const LINE_GAP = 0.6;

// Bit size caption height in mm. Bold strokes are roughly 0.2x the text
// height, so this keeps strokes near 0.6-0.7 mm for a 0.4 mm nozzle.
// 1-unit labels: caption under the symbol; the icon column widens to fit it.
const CAPTION_HEIGHT = 3.4;
const CAPTION_MAX_COLUMN = 12.5;
const CAPTION_GAP = 0.6;
// 2- and 3-unit labels: caption beside the symbol, full-size symbol.
const CAPTION_HEIGHT_WIDE = 5.5;
const CAPTION_MAX_WIDTH_WIDE = 20;
const CAPTION_SIDE_GAP = 1.2;

type Rect = { x1: number; y1: number; x2: number; y2: number };

const material = new MeshNormalMaterial();
const stlLoader = new STLLoader();
const svgLoader = new SVGLoader();

// Lazy-initialized state
let _init: Promise<void> | null = null;
let baseGeometry: BufferGeometry;
let topZ: number;
let CONTENT_ORIGIN_X: number;
let CONTENT_ORIGIN_Y: number;
let font: Font;
const fonts = new Map<string, Promise<Font>>();

function loadFont(id: string | undefined): Promise<Font> {
  const def = LABEL_FONTS.find((f) => f.id === id) ?? LABEL_FONTS.find((f) => f.id === DEFAULT_FONT)!;
  let p = fonts.get(def.id);
  if (!p) {
    p = (async () => {
      const resp = await fetch(`${import.meta.env.BASE_URL}${def.file}`);
      if (!resp.ok) throw new Error(`Failed to load font ${def.name}`);
      const json = def.file.endsWith(".json")
        ? await resp.json()
        : new TTFLoader().parse(await resp.arrayBuffer());
      return new FontLoader().parse(json);
    })();
    p.catch(() => fonts.delete(def.id));
    fonts.set(def.id, p);
  }
  return p;
}

function ensureInitialized(): Promise<void> {
  if (_init) return _init;
  const base = import.meta.env.BASE_URL;
  _init = (async () => {
    const stlResp = await fetch(`${base}GridfinityBinLabel.stl`);
    if (!stlResp.ok) {
      throw new Error("Failed to load label assets");
    }
    baseGeometry = stlLoader.parse(await stlResp.arrayBuffer());
    baseGeometry.computeBoundingBox();
    const bounds = baseGeometry.boundingBox ?? new Box3();
    topZ = bounds.max.z;
    CONTENT_ORIGIN_X = bounds.min.x + 1.5;
    CONTENT_ORIGIN_Y = bounds.min.y + 0.5;
  })();
  return _init;
}

function cloneBaseMesh(): Mesh<BufferGeometry> {
  return new Mesh(baseGeometry.clone(), material);
}

// Generates Three.js shapes for `text` at `size` with reduced letter spacing.
// Replicates Three.js FontLoader's internal createPaths logic so we can apply
// a custom tracking multiplier to each glyph's horizontal advance (ha).
function generateShapesWithTracking(text: string, size: number): Shape[] {
  const data = (font as any).data as {
    resolution: number;
    glyphs: Record<string, { ha: number; o?: string; _cachedOutline?: string[] }>;
  };
  const scale = size / data.resolution;
  const shapes: Shape[] = [];
  let offsetX = 0;

  for (const char of text) {
    const glyph = data.glyphs[char] ?? data.glyphs["?"];
    if (!glyph) continue;

    if (glyph.o) {
      const path = new ShapePath();
      const outline = glyph._cachedOutline ?? (glyph._cachedOutline = glyph.o.split(" "));
      let i = 0;
      while (i < outline.length) {
        const action = outline[i++];
        if (action === "m") {
          path.moveTo(+outline[i++] * scale + offsetX, +outline[i++] * scale);
        } else if (action === "l") {
          path.lineTo(+outline[i++] * scale + offsetX, +outline[i++] * scale);
        } else if (action === "q") {
          // typeface.json order: end x/y then control x/y
          const ex = +outline[i++] * scale + offsetX, ey = +outline[i++] * scale;
          const cx = +outline[i++] * scale + offsetX, cy = +outline[i++] * scale;
          path.quadraticCurveTo(cx, cy, ex, ey);
        } else if (action === "b") {
          const ex  = +outline[i++] * scale + offsetX, ey  = +outline[i++] * scale;
          const c1x = +outline[i++] * scale + offsetX, c1y = +outline[i++] * scale;
          const c2x = +outline[i++] * scale + offsetX, c2y = +outline[i++] * scale;
          path.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
        }
      }
      shapes.push(...path.toShapes(false));
    }

    offsetX += glyph.ha * scale * TRACKING;
  }

  return shapes;
}

function toExtrudedMesh(shapes: Shape[], depth: number): Mesh {
  const geometry = new ExtrudeGeometry(shapes, {
    depth,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

function getTextBounds(text: string, size: number): Box3 | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const shapes = generateShapesWithTracking(trimmed, size);
  if (shapes.length === 0) return null;
  const geometry = new ShapeGeometry(shapes);
  geometry.computeBoundingBox();
  return geometry.boundingBox;
}

function getMeshBounds(mesh: Mesh): Box3 {
  mesh.updateMatrixWorld(true);
  return new Box3().setFromObject(mesh);
}

function getBoxSize(box: Rect): { width: number; height: number } {
  return { width: box.x2 - box.x1, height: box.y2 - box.y1 };
}

function toWorldBox(box: Rect): Rect {
  return {
    x1: CONTENT_ORIGIN_X + box.x1,
    y1: CONTENT_ORIGIN_Y + box.y1,
    x2: CONTENT_ORIGIN_X + box.x2,
    y2: CONTENT_ORIGIN_Y + box.y2,
  };
}

/**
 * Widens a cloned base geometry by shifting all vertices whose X coordinate
 * is right of the geometric midpoint. This extends the flat centre area while
 * keeping both snap-edge profiles intact.
 */
function widenGeometry(geometry: BufferGeometry, extraWidth: number): void {
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox!;
  const threshold = (bounds.min.x + bounds.max.x) / 2;
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) > threshold) {
      pos.setX(i, pos.getX(i) + extraWidth);
    }
  }
  pos.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeVertexNormals();
}

function buildSvgMeshInBox(svgString: string, box: Rect): Mesh | null {
  if (!svgString) return null;
  const parsed = svgLoader.parse(svgString);
  const shapes: Shape[] = [];
  for (const p of parsed.paths) {
    shapes.push(...SVGLoader.createShapes(p));
  }
  if (shapes.length === 0) return null;

  const extruded = toExtrudedMesh(shapes, EMBOSS_HEIGHT);
  const sourceBounds = getMeshBounds(extruded);
  const sourceWidth = sourceBounds.max.x - sourceBounds.min.x;
  const sourceHeight = sourceBounds.max.y - sourceBounds.min.y;
  if (sourceWidth <= 0 || sourceHeight <= 0) return null;

  const target = toWorldBox(box);
  const targetSize = getBoxSize(target);
  const scale = Math.min(targetSize.width / sourceWidth, targetSize.height / sourceHeight);

  // SVG assets use screen coordinates where Y grows downward. Rotate the
  // geometry around X instead of using a negative scale so triangle winding
  // stays outward-facing in the export.
  extruded.geometry.rotateX(Math.PI);
  extruded.geometry.scale(scale, scale, 1);
  extruded.geometry.computeVertexNormals();

  const scaledBounds = getMeshBounds(extruded);
  const scaledWidth = scaledBounds.max.x - scaledBounds.min.x;
  const scaledHeight = scaledBounds.max.y - scaledBounds.min.y;
  const tx = target.x1 + (targetSize.width - scaledWidth) / 2 - scaledBounds.min.x;
  const ty = target.y1 + (targetSize.height - scaledHeight) / 2 - scaledBounds.min.y;

  extruded.position.set(tx, ty, topZ);
  return extruded;
}

function textExtent(text: string, size: number): { w: number; h: number } {
  const b = getTextBounds(text, size);
  return b ? { w: b.max.x - b.min.x, h: b.max.y - b.min.y } : { w: 0, h: 0 };
}

/** Text mesh at a fixed font size, centred in `box` (label coordinates). */
function textInBox(text: string, size: number, box: Rect): Mesh | null {
  const world = toWorldBox(box);
  const { width, height } = getBoxSize(world);
  return createTextLineMesh(text, size, world.x1, world.y1, width, height);
}

/**
 * Symbol (plus optional bit size caption) or icon text at the left of the
 * label. Returns the meshes and the x where the text lines may start.
 */
function buildIconArea(label: LabelInput, wide: boolean, left: number): { meshes: Mesh[]; textLeft: number } {
  const iconBox: Rect = {
    x1: left,
    y1: CONTENT_BOTTOM,
    x2: left + ICON_SIZE,
    y2: CONTENT_TOP,
  };
  const meshes: Mesh[] = [];
  const push = (m: Mesh | null) => m && meshes.push(m);

  if (label.iconText) {
    meshes.push(...buildIconTextMeshes(label.iconText, iconBox));
    return { meshes, textLeft: iconBox.x2 };
  }
  if (!label.iconSvg) return { meshes, textLeft: left };

  const cap = label.iconCaption?.trim();
  if (!cap) {
    push(buildSvgMeshInBox(label.iconSvg, iconBox));
    return { meshes, textLeft: iconBox.x2 };
  }

  const unit = textExtent(cap, 1);
  if (wide) {
    // Full-size symbol, caption beside it
    const size = Math.min(CAPTION_HEIGHT_WIDE / unit.h, ICON_SIZE / unit.h, CAPTION_MAX_WIDTH_WIDE / unit.w);
    const x1 = iconBox.x2 + CAPTION_SIDE_GAP;
    const captionBox: Rect = { x1, y1: CONTENT_BOTTOM, x2: x1 + unit.w * size, y2: CONTENT_TOP };
    push(buildSvgMeshInBox(label.iconSvg, iconBox));
    push(textInBox(cap, size, captionBox));
    return { meshes, textLeft: captionBox.x2 + CAPTION_SIDE_GAP };
  }

  // Caption under the symbol; the column widens (up to a limit) so the
  // caption keeps a printable size, and the symbol shrinks to fit above it.
  const size = Math.min(CAPTION_HEIGHT / unit.h, CAPTION_MAX_COLUMN / unit.w);
  const colRight = left + Math.max(ICON_SIZE, unit.w * size);
  const captionBox: Rect = { x1: left, y1: CONTENT_BOTTOM, x2: colRight, y2: CONTENT_BOTTOM + unit.h * size };
  const symbolBox: Rect = { x1: left, y1: captionBox.y2 + CAPTION_GAP, x2: colRight, y2: CONTENT_TOP };
  push(buildSvgMeshInBox(label.iconSvg, symbolBox));
  push(textInBox(cap, size, captionBox));
  return { meshes, textLeft: colRight + (colRight > iconBox.x2 ? 0.5 : 0) };
}

function buildIconTextMeshes(text: string, box: Rect): Mesh[] {
  const target = toWorldBox(box);
  const targetSize = getBoxSize(target);

  // Split e.g. "TX10" → ["TX", "10"] so each part fills its own half and renders larger
  const match = text.match(/^([A-Za-z]+)(\d+.*)$/);
  if (match) {
    const [, prefix, number] = match;
    const GAP = 1.0; // mm gap between the two lines
    const halfHeight = (targetSize.height - GAP) / 2;
    const botY = target.y1;
    const topY = target.y1 + halfHeight + GAP;

    const topSize = chooseTextSizeForBox(prefix, targetSize.width, halfHeight);
    const topMesh = createTextLineMesh(prefix, topSize, target.x1, topY, targetSize.width, halfHeight);

    const botSize = chooseTextSizeForBox(number, targetSize.width, halfHeight);
    const botMesh = createTextLineMesh(number, botSize, target.x1, botY, targetSize.width, halfHeight);

    return [topMesh, botMesh].filter(Boolean) as Mesh[];
  }

  const size = chooseTextSizeForBox(text, targetSize.width, targetSize.height);
  const mesh = createTextLineMesh(text, size, target.x1, target.y1, targetSize.width, targetSize.height);
  return mesh ? [mesh] : [];
}

function chooseTextSizeForBox(text: string, maxWidth: number, maxHeight: number): number {
  // Text bounds scale linearly with font size, so measure once at size 1
  const unit = textExtent(text, 1);
  if (unit.w <= 0 || unit.h <= 0) return 1;
  return Math.min(maxWidth / unit.w, maxHeight / unit.h);
}

function createTextLineMesh(
  text: string,
  size: number,
  x: number,
  y: number,
  width: number,
  height: number
): Mesh | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const shapes = generateShapesWithTracking(trimmed, size);
  if (shapes.length === 0) return null;

  const geometry = new ExtrudeGeometry(shapes, {
    depth: EMBOSS_HEIGHT,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  if (!bounds) return null;

  const textWidth = bounds.max.x - bounds.min.x;
  const textHeight = bounds.max.y - bounds.min.y;
  if (textWidth <= 0 || textHeight <= 0) return null;

  const scale = Math.min(1, width / textWidth, height / textHeight);
  const scaledWidth = textWidth * scale;
  const scaledHeight = textHeight * scale;

  const mesh = new Mesh(geometry, material);
  mesh.scale.set(scale, scale, 1);

  const tx = x + (width - scaledWidth) / 2 - bounds.min.x * scale;
  const ty = y + (height - scaledHeight) / 2 - bounds.min.y * scale;
  mesh.position.set(tx, ty, topZ - 0.4);
  return mesh;
}

function buildTextMeshes(label: LabelInput, textLeft: number, right: number): Mesh[] {
  const hasLine1 = !!label.line1.trim();
  const hasLine2 = !!label.line2Svg || !!label.line2.trim();

  const mid = (CONTENT_BOTTOM + CONTENT_TOP) / 2;
  const fullRect: Rect = { x1: textLeft, y1: CONTENT_BOTTOM, x2: right, y2: CONTENT_TOP };
  // The only present line gets the label's full height
  const topRect: Rect = hasLine2 ? { ...fullRect, y1: mid + LINE_GAP / 2 } : fullRect;
  const bottomRect: Rect = hasLine1 ? { ...fullRect, y2: mid - LINE_GAP / 2 } : fullRect;

  const topBox = toWorldBox(topRect);
  const bottomBox = toWorldBox(bottomRect);
  const topSize = getBoxSize(topBox);
  const bottomSize = getBoxSize(bottomBox);

  const meshes: Mesh[] = [];

  const topFontSize = chooseTextSizeForBox(label.line1, topSize.width, topSize.height);
  const line1Mesh = createTextLineMesh(label.line1, topFontSize, topBox.x1, topBox.y1, topSize.width, topSize.height);
  if (line1Mesh) meshes.push(line1Mesh);

  if (label.line2Svg) {
    const line2Mesh = buildSvgMeshInBox(label.line2Svg, bottomRect);
    if (line2Mesh) meshes.push(line2Mesh);
  } else {
    const bottomFontSize = chooseTextSizeForBox(label.line2, bottomSize.width, bottomSize.height);
    const line2Mesh = createTextLineMesh(label.line2, bottomFontSize, bottomBox.x1, bottomBox.y1, bottomSize.width, bottomSize.height);
    if (line2Mesh) meshes.push(line2Mesh);
  }

  return meshes;
}

interface LabelScene {
  base: Mesh;
  markings: Mesh[];
}

async function buildLabelScene(label: LabelInput): Promise<LabelScene> {
  const [, labelFont] = await Promise.all([ensureInitialized(), loadFont(label.font)]);
  font = labelFont;

  if (!label.line1.trim() && !label.line2.trim()) {
    throw new Error("At least one text line is required.");
  }

  const width = label.labelWidth ?? 1;
  const extraWidth = (width - 1) * 42;

  const baseMesh = cloneBaseMesh();
  if (extraWidth > 0) widenGeometry(baseMesh.geometry, extraWidth);

  // Right margin matches the left one
  const margin = width > 1 ? CONTENT_LEFT_WIDE : CONTENT_LEFT;
  const icon = buildIconArea(label, width > 1, margin);
  const markings: Mesh[] = [
    ...icon.meshes,
    ...buildTextMeshes(label, icon.textLeft, FRAME_WIDTH_1U + extraWidth - margin),
  ];

  baseMesh.updateMatrixWorld(true);
  for (const m of markings) m.updateMatrixWorld(true);
  return { base: baseMesh, markings };
}

/** World-space, non-indexed triangle positions for a set of meshes. */
function collectPositions(meshes: Mesh[]): Float32Array {
  const chunks: Float32Array[] = [];
  let total = 0;
  for (const mesh of meshes) {
    const src = mesh.geometry as BufferGeometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    const arr = geo.attributes.position.array as Float32Array;
    // A mirroring transform flips triangle winding; undo it so normals face out
    if (mesh.matrixWorld.determinant() < 0) {
      for (let i = 0; i < arr.length; i += 9) {
        for (let k = 0; k < 3; k++) {
          const t = arr[i + 3 + k];
          arr[i + 3 + k] = arr[i + 6 + k];
          arr[i + 6 + k] = t;
        }
      }
    }
    chunks.push(arr);
    total += arr.length;
  }
  const out = new Float32Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** Base and marking geometry as two separate parts, ready for a 3MF. */
export async function generateLabelParts(label: LabelInput): Promise<ThreeMfObject> {
  const { base, markings } = await buildLabelScene(label);
  const parts: ThreeMfObject["parts"] = [
    { name: "Base", positions: collectPositions([base]), filament: 1 },
  ];
  if (markings.length) {
    parts.push({ name: "Text & Symbols", positions: collectPositions(markings), filament: 2 });
  }
  return { name: label.title || "Label", parts, settings: PRINT_SETTINGS };
}

export interface LabelPreviewData {
  /** SVG viewBox covering the label, in mm. */
  viewBox: string;
  /** Recessed label floor, as SVG path data. */
  floor: string;
  /** Raised rim and snap features. */
  rim: string;
  /** Text and symbols, exactly as they will print. */
  marks: string;
}

/**
 * Top-down view of the generated geometry: the upward-facing triangles of each
 * part, projected to 2D. Because it comes from the same meshes as the export,
 * sizes and positions match the printed label.
 */
export async function generateLabelPreview(label: LabelInput): Promise<LabelPreviewData> {
  const { base, markings } = await buildLabelScene(label);
  const basePos = collectPositions([base]);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < basePos.length; i += 3) {
    minX = Math.min(minX, basePos[i]); maxX = Math.max(maxX, basePos[i]);
    minY = Math.min(minY, basePos[i + 1]); maxY = Math.max(maxY, basePos[i + 1]);
    minZ = Math.min(minZ, basePos[i + 2]); maxZ = Math.max(maxZ, basePos[i + 2]);
  }
  const zSplit = (minZ + maxZ) / 2 + (maxZ - minZ) / 4;
  const f = (v: number) => (Math.round(v * 100) / 100).toString();

  function paths(arr: Float32Array, pick: (zAvg: number) => number): string[] {
    const out: string[] = ["", ""];
    for (let i = 0; i < arr.length; i += 9) {
      const ax = arr[i], ay = arr[i + 1], bx = arr[i + 3], by = arr[i + 4], cx = arr[i + 6], cy = arr[i + 7];
      const nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (nz <= 1e-9) continue; // keep upward-facing triangles only
      const k = pick((arr[i + 2] + arr[i + 5] + arr[i + 8]) / 3);
      out[k] += `M${f(ax)} ${f(maxY - ay)}L${f(bx)} ${f(maxY - by)}L${f(cx)} ${f(maxY - cy)}Z`;
    }
    return out;
  }

  const [floor, rim] = paths(basePos, (z) => (z > zSplit ? 1 : 0));
  const [marks] = paths(collectPositions(markings), () => 0);
  return { viewBox: `${f(minX)} 0 ${f(maxX - minX)} ${f(maxY - minY)}`, floor, rim, marks };
}
