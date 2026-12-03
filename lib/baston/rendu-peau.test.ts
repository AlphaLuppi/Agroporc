import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { describe, expect, it } from "vitest";
import { JOINTS, type Joint, type P2, type Pose } from "./anim";
import { PEAUX } from "./peaux";
import { Peau, type EtatAffiche } from "./rendu-persos";

async function charger(id: string): Promise<THREE.Object3D> {
  const d = readFileSync(join(process.cwd(), "public/baston", `${id}.glb`));
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder);
  await MeshoptDecoder.ready;
  const g = await l.parseAsync(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength), "");
  return g.scene;
}
const H = 15;
/** Pose accroupie : cuisses relevées à l'horizontale, tibias verticaux. */
function accroupi(): Pose {
  const j = Object.fromEntries(JOINTS.map((n) => [n, { x: 0, y: 0.5 * H }])) as Record<Joint, P2>;
  Object.assign(j, {
    bassin: { x: 0, y: 0.3 * H }, torse: { x: 0, y: 0.5 * H }, cou: { x: 0, y: 0.7 * H }, tete: { x: 0, y: 0.8 * H },
    hancheD: { x: 0, y: 0.3 * H }, genouD: { x: 0.25 * H, y: 0.3 * H }, piedD: { x: 0.25 * H, y: 0 },
    hancheG: { x: 0, y: 0.3 * H }, genouG: { x: 0.25 * H, y: 0.3 * H }, piedG: { x: 0.25 * H, y: 0 },
    epauleD: { x: 0, y: 0.65 * H }, coudeD: { x: 0.1 * H, y: 0.5 * H }, mainD: { x: 0.2 * H, y: 0.5 * H },
    epauleG: { x: 0, y: 0.65 * H }, coudeG: { x: 0.1 * H, y: 0.5 * H }, mainG: { x: 0.2 * H, y: 0.5 * H },
  });
  return { j, arme: null };
}
const etat = (dir: 1 | -1): EtatAffiche => ({ x: 0, y: 0, dir, frame: 0, hauteur: H, intangible: false, visible: true, flash: 0 });
const monde = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(o.matrixWorld); };

describe("Peau du pack : genou plié", () => {
  it("les os des chaînes sont trouvés malgré les points retirés par three", async () => {
    const parent = new THREE.Group();
    const peau = new Peau(PEAUX.kirk!, parent, 0xff5a5a, charger("kirk"));
    await peau.charge;
    const noms = new Set<string>(); parent.traverse((o) => noms.add(o.name));
    expect(noms.has("LowerLegR")).toBe(true);
    const avant = new Map<string, THREE.Quaternion>(); parent.traverse((o) => avant.set(o.name, o.quaternion.clone()));
    peau.poser(accroupi(), etat(1), H);
    let tibia: THREE.Object3D | undefined; parent.traverse((o) => { if (o.name === "UpperLegR") tibia = o; });
    expect(tibia!.quaternion.angleTo(avant.get("UpperLegR")!)).toBeGreaterThan(0.1);
  });
  for (const dir of [1, -1] as const) {
    it(`le tibia pointe vers le pied (dir ${dir})`, async () => {
      const parent = new THREE.Group();
      const peau = new Peau(PEAUX.kirk!, parent, 0xff5a5a, charger("kirk"));
      await peau.charge;
      expect(peau.pret).toBe(true);
      peau.poser(accroupi(), etat(dir), H);
      for (const c of ["R", "L"]) {
        let tibia: THREE.Object3D | undefined, pied: THREE.Object3D | undefined;
        parent.traverse((o) => { if (o.name === `LowerLeg${c}`) tibia = o; if (o.name === `Foot${c}`) pied = o; });
        const axe = new THREE.Vector3(0, 1, 0).transformDirection(tibia!.matrixWorld);
        const vers = monde(pied!).sub(monde(tibia!)).normalize();
        expect(THREE.MathUtils.radToDeg(axe.angleTo(vers)), `tibia ${c}`).toBeLessThan(5);
        expect(monde(pied!).y, `pied ${c} au-dessus du sol`).toBeGreaterThan(-0.05);
      }
    });
  }
});
