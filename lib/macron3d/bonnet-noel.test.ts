/** Bonnet de Noël du coureur, sur le vrai maillage de sa tête : cheveux couverts, visage dégagé, modèle partagé rendu intact. */
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { BORD, creerGeometrieCorps, pointTour } from "../bonnet-noel";
import { extraireSquelette } from "../tigre3d/extraction.mjs";
import { maillageGLB } from "../tigre3d/outils-maillage";
import { BONNET_MACRON as F, creerBonnetNoel, matriceBonnet } from "./bonnet-noel";
import { cleOs } from "./os";
import { creerSquelette } from "./squelette";

const chemin = "public/macron/macron.glb";
const sq = creerSquelette(extraireSquelette(readFileSync(chemin)).os);

describe("bonnet posé sur la tête", () => {
  const tete: THREE.Vector3[] = [];

  beforeAll(async () => {
    const m = await maillageGLB("tete", { chemin, materiau: "AvatarHead", os: (n) => cleOs(n) === "Head" });
    const versModele = matriceBonnet(sq).invert().multiply(new THREE.Matrix4().fromArray(m.versOs));
    for (let i = 0; i < m.positions.length; i += 3) tete.push(new THREE.Vector3().fromArray(m.positions, i).applyMatrix4(versModele));
  });

  it("aucune mèche de cheveux ne traverse le tissu", () => {
    const corps = new THREE.Mesh(creerGeometrieCorps(F), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const rayon = new THREE.Raycaster(), axe = new THREE.Vector3();
    // Au-dessus du bourrelet, qui cache le reste.
    const dessus = tete.filter((p) => p.y > F.hauteur(p.x, p.z) + BORD.hauteur * 1.45);
    expect(dessus.length).toBeGreaterThan(50);
    for (const p of dessus) {
      // Vers l'extérieur depuis un point de la tête : le tissu est encore devant.
      rayon.set(p, axe.set(p.x, 0.02, p.z - F.tour.z).normalize());
      expect(rayon.intersectObject(corps).length, p.toArray().join(" ")).toBeGreaterThan(0);
    }
  });

  it("le bourrelet serre la tête, au-dessus des yeux", () => {
    const yeux = sq.pM[sq.i.oeilG].y;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * 2 * Math.PI, c = pointTour(F, a);
      if (Math.sin(a) >= 0) expect(c.y - BORD.hauteur).toBeGreaterThan(yeux + 0.015);
      // Distance horizontale entre le bourrelet et le point de la tête le plus proche.
      const d = Math.min(...tete.filter((p) => Math.abs(p.y - c.y) < 0.015).map((p) => Math.hypot(p.x - c.x, p.z - c.z)));
      expect(d).toBeLessThan(BORD.largeur + 0.006);
    }
  });
});

it("retire le bonnet du modèle gardé en cache", () => {
  const os = new THREE.Bone(), b = creerBonnetNoel(sq);
  b.maj(os, 0, 0, 0);
  expect(os.children).toHaveLength(1);
  expect(b.sommet(os)?.y).toBeGreaterThan(0.25); // au-dessus de l'os de la tête
  b.cacher(os);
  expect(b.sommet(os)).toBeNull();
  b.dispose();
  expect(os.children).toHaveLength(0);
});
