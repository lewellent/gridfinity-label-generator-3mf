import { strToU8, zipSync } from "fflate";

/**
 * Minimal 3MF writer that produces a Bambu Studio / OrcaSlicer style file:
 * every label is one object made of two parts (base + marking), and each part
 * is assigned its own filament slot (base = 1, marking = 2).
 *
 * Filament colours are deliberately NOT written. Bambu Studio only reads them
 * from Metadata/project_settings.config, and any partial project config makes
 * it replace the user's printer/filament/process presets with blank custom
 * ones. Without it, the file loads as geometry + part assignments and keeps
 * the user's current presets and AMS colours.
 *
 * The core 3MF spec parts (model, mesh, build items) are also valid for any
 * other 3MF reader; those simply ignore the slicer-specific metadata.
 */

export interface ThreeMfPart {
  name: string;
  /** Non-indexed triangle soup in millimetres: [x0,y0,z0, x1,y1,z1, x2,y2,z2, ...] */
  positions: Float32Array;
  /** 1-based filament slot */
  filament: number;
}

export interface ThreeMfObject {
  name: string;
  parts: ThreeMfPart[];
  /**
   * Per-object print setting overrides (Bambu Studio / OrcaSlicer keys).
   * They apply to this object only and leave the user's presets alone.
   */
  settings?: Record<string, string>;
}

export interface ThreeMfOptions {
  /** Plate size used to centre / lay out the objects */
  plateSize?: number;
}

interface IndexedMesh {
  vertices: Float64Array;
  triangles: Uint32Array;
}

/** Welds identical vertices so the exported mesh is watertight. */
function toIndexed(positions: Float32Array, ox: number, oy: number, oz: number): IndexedMesh {
  const map = new Map<string, number>();
  const verts: number[] = [];
  const tris: number[] = [];
  const triCount = Math.floor(positions.length / 9);
  const idx = [0, 0, 0];
  for (let t = 0; t < triCount; t++) {
    for (let k = 0; k < 3; k++) {
      const o = t * 9 + k * 3;
      const x = positions[o] - ox;
      const y = positions[o + 1] - oy;
      const z = positions[o + 2] - oz;
      const key = `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      let i = map.get(key);
      if (i === undefined) {
        i = verts.length / 3;
        map.set(key, i);
        verts.push(x, y, z);
      }
      idx[k] = i;
    }
    // Drop triangles that collapsed after welding
    if (idx[0] === idx[1] || idx[1] === idx[2] || idx[0] === idx[2]) continue;
    tris.push(idx[0], idx[1], idx[2]);
  }
  return { vertices: Float64Array.from(verts), triangles: Uint32Array.from(tris) };
}

function fmt(n: number): string {
  // Compact but precise enough (0.1 µm)
  return String(Math.round(n * 1e5) / 1e5);
}

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function uuid(seed: number, tag: number): string {
  // Deterministic, format-valid UUIDs (slicers only need uniqueness)
  const hex = (v: number, len: number) => v.toString(16).padStart(len, "0").slice(-len);
  return `${hex(tag, 8)}-${hex(seed, 4)}-4000-8000-${hex(seed * 7919 + tag, 12)}`;
}

function meshXml(mesh: IndexedMesh): string {
  const out: string[] = [];
  out.push("   <mesh>\n    <vertices>\n");
  const v = mesh.vertices;
  for (let i = 0; i < v.length; i += 3) {
    out.push(`     <vertex x="${fmt(v[i])}" y="${fmt(v[i + 1])}" z="${fmt(v[i + 2])}"/>\n`);
  }
  out.push("    </vertices>\n    <triangles>\n");
  const t = mesh.triangles;
  for (let i = 0; i < t.length; i += 3) {
    out.push(`     <triangle v1="${t[i]}" v2="${t[i + 1]}" v3="${t[i + 2]}"/>\n`);
  }
  out.push("    </triangles>\n   </mesh>\n");
  return out.join("");
}

function bounds(parts: ThreeMfPart[]) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const p of parts) {
    const a = p.positions;
    for (let i = 0; i < a.length; i += 3) {
      if (a[i] < minX) minX = a[i];
      if (a[i] > maxX) maxX = a[i];
      if (a[i + 1] < minY) minY = a[i + 1];
      if (a[i + 1] > maxY) maxY = a[i + 1];
      if (a[i + 2] < minZ) minZ = a[i + 2];
      if (a[i + 2] > maxZ) maxZ = a[i + 2];
    }
  }
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

// Where labels may go on the plate (plate y = 0 is the front edge):
// - 3 mm clear at the left and right edges, enough for a 6-unit label (247.8 mm)
// - the front 30 mm stays clear of the X1-series excluded corner (18 x 28 mm, front left)
// - the back 45 mm stays free for the prime tower (about 35 mm square) on two-color prints
const PLATE_SIDE_MARGIN = 3;
const PLATE_FRONT_RESERVE = 30;
const PLATE_BACK_RESERVE = 45;
const LABEL_GAP = 3;

function usableArea(plate: number) {
  return {
    width: plate - 2 * PLATE_SIDE_MARGIN,
    height: plate - PLATE_FRONT_RESERVE - PLATE_BACK_RESERVE,
    centreY: PLATE_FRONT_RESERVE + (plate - PLATE_FRONT_RESERVE - PLATE_BACK_RESERVE) / 2,
  };
}

function shelfRows(sizes: { w: number; h: number }[], usable: number, gap: number) {
  const rows: { items: number[]; width: number; height: number }[] = [];
  let row = { items: [] as number[], width: 0, height: 0 };
  sizes.forEach((s, i) => {
    const add = (row.items.length ? gap : 0) + s.w;
    if (row.items.length && row.width + add > usable) {
      rows.push(row);
      row = { items: [], width: 0, height: 0 };
    }
    row.width += (row.items.length ? gap : 0) + s.w;
    row.height = Math.max(row.height, s.h);
    row.items.push(i);
  });
  if (row.items.length) rows.push(row);
  return rows;
}

function plateRowsHeight(rows: { height: number }[], gap: number): number {
  return rows.reduce((acc, r) => acc + r.height, 0) + gap * Math.max(0, rows.length - 1);
}

/** Whether objects of these footprints (mm) fit on one plate with the shelf layout. */
export function fitsOnPlate(sizes: { w: number; h: number }[], plate = 256): boolean {
  const area = usableArea(plate);
  return plateRowsHeight(shelfRows(sizes, area.width, LABEL_GAP), LABEL_GAP) <= area.height;
}

/** Simple row-major shelf layout, centred in the usable area of the plate. */
function layout(sizes: { w: number; h: number }[], plate: number, gap = LABEL_GAP): { x: number; y: number }[] {
  const area = usableArea(plate);
  const rows = shelfRows(sizes, area.width, gap);
  const totalH = plateRowsHeight(rows, gap);
  const centres: { x: number; y: number }[] = new Array(sizes.length);
  // Fill from the back of the usable area forward so the first label is furthest back
  let y = area.centreY + totalH / 2;
  for (const r of rows) {
    let x = plate / 2 - r.width / 2;
    for (const i of r.items) {
      centres[i] = { x: x + sizes[i].w / 2, y: y - r.height / 2 };
      x += sizes[i].w + gap;
    }
    y -= r.height + gap;
  }
  return centres;
}

export function build3mf(objects: ThreeMfObject[], options: ThreeMfOptions = {}): Uint8Array {
  const plate = options.plateSize ?? 256;
  const now = new Date().toISOString().slice(0, 10);

  // Per-object local meshes (x/y centred, sitting on z = 0)
  const prepared = objects.map((obj) => {
    const b = bounds(obj.parts);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    return {
      obj,
      size: { w: b.maxX - b.minX, h: b.maxY - b.minY },
      meshes: obj.parts.map((p) => toIndexed(p.positions, cx, cy, b.minZ)),
    };
  });
  const positions = layout(prepared.map((p) => p.size), plate);

  // ── 3D/Objects/object_N.model : one file per label holding its part meshes
  // ── 3D/3dmodel.model           : assembly objects referencing those parts
  const files: Record<string, Uint8Array> = {};
  const modelRels: string[] = [];
  const assemblies: string[] = [];
  const buildItems: string[] = [];
  const settingsObjects: string[] = [];
  const plateInstances: string[] = [];

  let nextId = 1;
  prepared.forEach((p, objIndex) => {
    const fileName = `/3D/Objects/object_${objIndex + 1}.model`;
    const partIds: number[] = [];
    const partXml: string[] = [];
    p.meshes.forEach((mesh, partIndex) => {
      const id = nextId++;
      partIds.push(id);
      partXml.push(
        `  <object id="${id}" p:UUID="${uuid(id, 0x10000 + partIndex)}" type="model">\n${meshXml(mesh)}  </object>\n`
      );
    });

    files[fileName.slice(1)] = strToU8(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n` +
        ` <metadata name="BambuStudio:3mfVersion">1</metadata>\n` +
        ` <resources>\n${partXml.join("")} </resources>\n <build/>\n</model>\n`
    );
    modelRels.push(
      ` <Relationship Target="${fileName}" Id="rel-${objIndex + 1}" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n`
    );

    const assemblyId = nextId++;
    const components = partIds
      .map(
        (pid, i) =>
          `    <component p:path="${fileName}" objectid="${pid}" p:UUID="${uuid(pid, 0x20000 + i)}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n`
      )
      .join("");
    assemblies.push(
      `  <object id="${assemblyId}" p:UUID="${uuid(assemblyId, 1)}" type="model">\n   <components>\n${components}   </components>\n  </object>\n`
    );
    const pos = positions[objIndex];
    buildItems.push(
      `  <item objectid="${assemblyId}" p:UUID="${uuid(assemblyId, 2)}" transform="1 0 0 0 1 0 0 0 1 ${fmt(pos.x)} ${fmt(pos.y)} 0" printable="1"/>\n`
    );

    const partSettings = p.obj.parts
      .map((part, i) => {
        const faces = p.meshes[i].triangles.length / 3;
        return (
          `    <part id="${partIds[i]}" subtype="normal_part">\n` +
          `      <metadata key="name" value="${xmlEscape(part.name)}"/>\n` +
          `      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n` +
          `      <metadata key="extruder" value="${part.filament}"/>\n` +
          `      <mesh_stat face_count="${faces}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n` +
          `    </part>\n`
        );
      })
      .join("");
    const faceTotal = p.meshes.reduce((acc, m) => acc + m.triangles.length / 3, 0);
    settingsObjects.push(
      `  <object id="${assemblyId}">\n` +
        `    <metadata key="name" value="${xmlEscape(p.obj.name)}"/>\n` +
        `    <metadata key="extruder" value="${p.obj.parts[0]?.filament ?? 1}"/>\n` +
        Object.entries(p.obj.settings ?? {})
          .map(([k, v]) => `    <metadata key="${xmlEscape(k)}" value="${xmlEscape(v)}"/>\n`)
          .join("") +
        `    <metadata face_count="${faceTotal}"/>\n` +
        partSettings +
        `  </object>\n`
    );
    plateInstances.push(
      `    <model_instance>\n      <metadata key="object_id" value="${assemblyId}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${100 + objIndex}"/>\n    </model_instance>\n`
    );
  });

  files["[Content_Types].xml"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n` +
      ` <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n` +
      ` <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n` +
      ` <Default Extension="png" ContentType="image/png"/>\n` +
      ` <Default Extension="config" ContentType="text/xml"/>\n` +
      `</Types>\n`
  );
  files["_rels/.rels"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n` +
      ` <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n` +
      `</Relationships>\n`
  );
  files["3D/_rels/3dmodel.model.rels"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n${modelRels.join("")}</Relationships>\n`
  );
  files["3D/3dmodel.model"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n` +
      ` <metadata name="Application">BambuStudio-02.00.00.00</metadata>\n` +
      ` <metadata name="BambuStudio:3mfVersion">1</metadata>\n` +
      ` <metadata name="CreationDate">${now}</metadata>\n` +
      ` <metadata name="ModificationDate">${now}</metadata>\n` +
      ` <metadata name="Title">Gridfinity Labels</metadata>\n` +
      ` <resources>\n${assemblies.join("")} </resources>\n` +
      ` <build p:UUID="${uuid(0, 3)}">\n${buildItems.join("")} </build>\n</model>\n`
  );
  files["Metadata/model_settings.config"] = strToU8(
    `<?xml version="1.0" encoding="UTF-8"?>\n<config>\n${settingsObjects.join("")}` +
      `  <plate>\n    <metadata key="plater_id" value="1"/>\n    <metadata key="plater_name" value=""/>\n    <metadata key="locked" value="false"/>\n` +
      plateInstances.join("") +
      `  </plate>\n  <assemble>\n  </assemble>\n</config>\n`
  );

  return zipSync(files, { level: 6 });
}
