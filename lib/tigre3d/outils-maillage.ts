/** Outil de TEST (jamais importé par le site) : un maillage de GLB (le tigre par défaut), décodé sans navigateur. */
import { readFileSync } from "node:fs";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { NOMS_OS, type Role } from "./os";
import { nomThree } from "./extraction.mjs";

/** Autre GLB que celui du tigre : fichier, matériau de la primitive voulue, reconnaissance de l'os de `versOs`. */
export interface SourceGLB { chemin: string; materiau: string; os(nom: string): boolean }

/** Lecture des attributs du maillage du GLB (meshopt + quantification dénormalisée), comme three ; `versOs` : maillage → os `role`. */
export async function maillageGLB(role: Role = "mainD", source?: SourceGLB) {
  await MeshoptDecoder.ready;
  const b = readFileSync(source?.chemin ?? "public/tigre/tigre.glb");
  const L = b.readUInt32LE(12);
  const j = JSON.parse(b.toString("utf8", 20, 20 + L));
  const off = 20 + L;
  const bin = b.subarray(off + 8, off + 8 + b.readUInt32LE(off));
  const vues = j.bufferViews.map((v: { byteOffset?: number; byteLength: number; buffer: number; extensions?: Record<string, { byteOffset: number; byteLength: number; count: number; byteStride: number; mode: string; filter?: string }> }) => {
    const e = v.extensions?.EXT_meshopt_compression;
    if (!e) return v.buffer === 0 ? Buffer.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)) : null;
    const out = new Uint8Array(e.count * e.byteStride);
    MeshoptDecoder.decodeGltfBuffer(out, e.count, e.byteStride, bin.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter ?? "NONE");
    return Buffer.from(out.buffer);
  });
  const lire = (i: number) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], buf: Buffer = vues[a.bufferView];
    const [taille, lecteur, max] = ({
      5126: [4, "readFloatLE", 1], 5121: [1, "readUInt8", 255], 5123: [2, "readUInt16LE", 65535], 5122: [2, "readInt16LE", 32767],
    } as Record<number, [number, "readFloatLE" | "readUInt8" | "readUInt16LE" | "readInt16LE", number]>)[a.componentType];
    const n = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as Record<string, number>)[a.type];
    const pas = v.extensions?.EXT_meshopt_compression?.byteStride ?? v.byteStride ?? taille * n;
    const out = new Float64Array(a.count * n);
    for (let k = 0; k < a.count; k++) for (let q = 0; q < n; q++) {
      const x = buf[lecteur]((a.byteOffset ?? 0) + k * pas + q * taille);
      out[k * n + q] = a.normalized ? Math.max(x / max, -1) : x;
    }
    return out;
  };
  const prim = source
    ? j.meshes.flatMap((m: { primitives: { material: number }[] }) => m.primitives).find((q: { material: number }) => j.materials[q.material].name === source.materiau)
    : j.meshes[0].primitives[0];
  // Un maillage quantifié a ses propres matrices de liaison : la peau du nœud qui porte la primitive.
  const skin = j.skins[j.nodes.find((n: { mesh?: number }) => n.mesh !== undefined && j.meshes[n.mesh].primitives.includes(prim)).skin];
  const osMain = skin.joints.findIndex((n: number) => source ? source.os(nomThree(j.nodes[n].name)) : nomThree(j.nodes[n].name) === NOMS_OS[role]);
  const ibm = lire(skin.inverseBindMatrices);
  return {
    positions: lire(prim.attributes.POSITION),
    normales: lire(prim.attributes.NORMAL),
    uv: lire(prim.attributes.TEXCOORD_0),
    indicesOs: lire(prim.attributes.JOINTS_0),
    poidsOs: lire(prim.attributes.WEIGHTS_0),
    indices: lire(prim.indices),
    osMain,
    versOs: Array.from(ibm.subarray(osMain * 16, osMain * 16 + 16)),
  };
}
