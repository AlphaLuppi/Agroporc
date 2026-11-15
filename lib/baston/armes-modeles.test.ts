import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { creerModeleArme, NOMS_ARMES } from "./armes-modeles";
import { creerFigure } from "./rendu-persos";
import { JOINTS, type Joint, type P2 } from "./anim";

describe("armes en main", () => {
  it("poignée à l'origine, longueur 1 le long de +x, facettes éclairées", () => {
    for (const nom of NOMS_ARMES) {
      const g = creerModeleArme(nom);
      const b = new THREE.Box3().setFromObject(g);
      expect(b.min.x, nom).toBeGreaterThanOrEqual(-0.08); expect(b.min.x, nom).toBeLessThanOrEqual(0.02);
      expect(b.max.x, nom).toBeGreaterThanOrEqual(0.97); expect(b.max.x, nom).toBeLessThanOrEqual(1.03);
      const meshes: THREE.Mesh[] = [];
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
      expect(meshes.length, nom).toBeGreaterThan(1);
      for (const m of meshes) expect((m.material as THREE.MeshStandardMaterial).flatShading, nom).toBe(true);
    }
  });

  it("la figure d'Elsa tient sa louche à l'angle et à la longueur de la pose", () => {
    const parent = new THREE.Group();
    const f = creerFigure("elsa", 0xff0000, parent, true);
    const j = Object.fromEntries(JOINTS.map((n) => [n, { x: 0, y: 5 }])) as Record<Joint, P2>;
    f.poser({ j, arme: { x: 3, y: 6, angle: 0.7, longueur: 5 } }, { x: 0, y: 0, dir: 1, frame: 0, hauteur: 14, intangible: false, visible: true, flash: 0 });
    const arme = f.groupe.getObjectByName("arme")!;
    expect(arme).toBeDefined();
    expect(arme.visible).toBe(true);
    expect(arme.position.x).toBeCloseTo(3); expect(arme.position.y).toBeCloseTo(6);
    expect(arme.rotation.z).toBeCloseTo(0.7);
    expect(arme.scale.x).toBeCloseTo(5);
    f.poser({ j, arme: null }, { x: 0, y: 0, dir: 1, frame: 0, hauteur: 14, intangible: false, visible: true, flash: 0 });
    expect(arme.visible).toBe(false);
    f.dispose();
  });
});
