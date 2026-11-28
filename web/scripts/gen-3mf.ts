// Dev check: runs the real generator in Node and writes a 3MF.
// Usage: npx vite-node scripts/gen-3mf.ts -- out.3mf
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { DOMParser } from "linkedom";
(globalThis as any).DOMParser = DOMParser;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: any) => {
  const name = String(url).split("/").pop()!;
  try {
    const buf = readFileSync(resolve("public", name));
    return new Response(buf);
  } catch {
    return realFetch(url);
  }
}) as typeof fetch;

const { fetchPredefined, downloadBatch, downloadSingle } = await import("../src/services/api");
const out = process.argv[process.argv.length - 1];
const opts = { format: "3mf" as const, baseColor: "#1E1E1E", markColor: "#FFFFFF" };
const all = await fetchPredefined();
const picks = [all.find((l) => l.title.includes("M3x10"))!, all[0], { ...all[5], labelWidth: 2 as const }];
const single = await downloadSingle({ ...picks[0], line2Svg: undefined }, opts);
writeFileSync(out, Buffer.from(await single.arrayBuffer()));
const batch = await downloadBatch(picks, opts);
writeFileSync(out.replace(/\.3mf$/, "-batch.3mf"), Buffer.from(await batch.blob.arrayBuffer()));
console.log("wrote", out, picks.map((p) => p.title));
