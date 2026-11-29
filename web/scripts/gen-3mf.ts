// Dev check: runs the real generator in Node and writes a 3MF per font.
// Usage: npx vite-node scripts/gen-3mf.ts -- out.3mf
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DOMParser } from "linkedom";
(globalThis as any).DOMParser = DOMParser;
globalThis.fetch = (async (url: any) => {
  const path = String(url).replace(/^\/+/, "");
  return new Response(readFileSync(resolve("public", path)));
}) as typeof fetch;

const { downloadLabel } = await import("../src/services/api");
const { LABEL_FONTS } = await import("../src/data/fonts");
const out = process.argv[process.argv.length - 1];
for (const f of LABEL_FONTS) {
  const blob = await downloadLabel({ title: "t", line1: "M3x10", line2: "Socket Head", iconSvg: "", font: f.id, labelWidth: 2 });
  const file = out.replace(/\.3mf$/, `-${f.id}.3mf`);
  writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
  console.log("wrote", file, blob.size);
}
