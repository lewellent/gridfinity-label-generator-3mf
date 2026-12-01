// Dev check: builds bins in Node, reports manifold status, and writes a 3MF.
// Usage: npx vite-node scripts/gen-bin.ts -- out.3mf
import { writeFileSync } from "node:fs";
const { buildBinManifold, binOuterSize } = await import("../src/services/binGenerator");
const { downloadBin } = await import("../src/services/api");

const cases = [
  { widthUnits: 1, depthUnits: 1, heightUnits: 1 },
  { widthUnits: 1, depthUnits: 1, heightUnits: 3 },
  { widthUnits: 2, depthUnits: 3, heightUnits: 6 },
  { widthUnits: 6, depthUnits: 6, heightUnits: 12 },
  { widthUnits: 2, depthUnits: 1, heightUnits: 6, stackingLip: false },
] as const;
for (const c of cases) {
  const t = performance.now();
  const m = await buildBinManifold(c as any);
  const bb = m.boundingBox();
  console.log(
    JSON.stringify(c),
    "status", m.status(), "genus", m.genus(), "tris", m.numTri(),
    "vol", m.volume().toFixed(0),
    "bbox", bb.min.map((n) => n.toFixed(2)).join(","), "→", bb.max.map((n) => n.toFixed(2)).join(","),
    "expect", JSON.stringify(binOuterSize(c as any)),
    `${(performance.now() - t).toFixed(0)}ms`,
  );
  m.delete();
}
const out = process.argv[process.argv.length - 1];
const blob = await downloadBin({ widthUnits: 2, depthUnits: 2, heightUnits: 6 });
writeFileSync(out, Buffer.from(await blob.arrayBuffer()));
console.log("wrote", out, blob.size);
