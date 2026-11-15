/** Lecture du chunk JSON d'un .glb de `public/` (tests seulement). */
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface JsonGlb {
  nodes: { name?: string }[];
  skins?: { joints: number[] }[];
  materials?: { name?: string }[];
  animations?: unknown[];
}

export function lireGlb(chemin: string): { octets: number; json: JsonGlb } {
  const d = readFileSync(join(process.cwd(), "public", chemin));
  const lj = d.readUInt32LE(12);
  return { octets: d.length, json: JSON.parse(d.subarray(20, 20 + lj).toString("utf8")) as JsonGlb };
}

export const joints = (j: JsonGlb): string[] => (j.skins?.[0]?.joints ?? []).map((i) => j.nodes[i]?.name ?? "");
export const materiaux = (j: JsonGlb): string[] => (j.materials ?? []).map((m) => m.name ?? "");
