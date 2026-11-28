// Dev check: builds a 3MF from the base STL plus a dummy marking box.
// Usage: npx tsx scripts/test-3mf.ts public/GridfinityBinLabel.stl out.3mf
import { readFileSync, writeFileSync } from "node:fs";
import { build3mf } from "../src/services/threemf";
const [stlPath, out] = process.argv.slice(2);
const b = readFileSync(stlPath); const n = b.readUInt32LE(80);
const base = new Float32Array(n * 9);
for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) base[i * 9 + k] = b.readFloatLE(84 + i * 50 + 12 + k * 4);
const box = (x0:number,y0:number,x1:number,y1:number,z0:number,z1:number) => {
  const v=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const f=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  return new Float32Array(f.flatMap(t=>t.flatMap(i=>v[i])));
};
const obj = (name:string) => ({ name, parts: [
  { name: "Base", positions: base, filament: 1 },
  { name: "Text & Symbols", positions: box(12, 2, 30, 8, 0, 0.4), filament: 2 } ] });
writeFileSync(out, build3mf([obj("A"), obj("B"), obj("C")]));
